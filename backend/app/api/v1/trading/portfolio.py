from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.db.session import get_db
from app.api.deps import get_current_user
from app.db.models import User, Broker, Fund, Holding
from app.services.broker_gateway import BrokerGateway, BrokerGatewayException

from .helpers import log_trading_error, resolve_latest_price_from_cache

from .router import router


@router.get("/funds")
async def get_funds(
    broker_id: str,
    is_paper: bool = False,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Intercept funds retrieval if paper trading mode is active
    if is_paper:
        try:
            from app.services.paper_trading_service import PaperTradingService
            uid = str(current_user.id)
            funds = await PaperTradingService.get_funds(uid, db)
            return {
                "success": True,
                "funds": {
                    "cash": float(funds.get("totalBalance", 3000000.0)),
                    "collateral": float(funds.get("totalBalance", 3000000.0)),
                    "utilised": float(funds.get("usedMargin", 0.0)),
                    "available": float(funds.get("available", 3000000.0)),
                    "realizedPnL": float(funds.get("realizedPnL", 0.0)),
                    "unrealizedPnL": float(funds.get("unrealizedPnL", 0.0)),
                    "netPnL": float(funds.get("netPnL", 0.0)),
                }
            }
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Failed to fetch paper funds: {str(e)}")

    broker = None
    try:
        result = await db.execute(
            select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
        )
        broker = result.scalars().first()
        if not broker:
            raise HTTPException(status_code=404, detail="Broker configuration not found.")

        session_valid = await BrokerGateway.validate_session(
            broker.broker_name.upper(), broker.client_id, broker.access_token or ""
        )

        print(f"[TRADING FUNDS] Broker {broker.id} session valid: {session_valid}")

        if not session_valid:
            raise HTTPException(
                status_code=400,
                detail="Invalid or expired broker session. Please reconnect your live broker token.",
            )

        # Fetch dynamic funds balance via BrokerGateway
        print(f"[TRADING FUNDS] Using live mode for broker {broker.id}")
        from app.core.http_client import bind_outgoing_ip
        with bind_outgoing_ip(broker.bind_ip):
            gateway_funds = await BrokerGateway.fetch_funds(
                broker.broker_name.upper(), broker.client_id, broker.access_token or ""
            )

        # Upsert in the Fund database table
        fund_result = await db.execute(
            select(Fund).filter(
                Fund.user_id == current_user.id, Fund.broker_id == broker.id
            )
        )
        fund = fund_result.scalars().first()

        if not fund:
            fund = Fund(
                user_id=current_user.id,
                broker_id=broker.id,
                cash=gateway_funds["cash"],
                collateral=gateway_funds["collateral"],
                utilised=gateway_funds["utilised"],
                available=gateway_funds["available"],
            )
            db.add(fund)
        else:
            fund.cash = gateway_funds["cash"]
            fund.collateral = gateway_funds["collateral"]
            fund.utilised = gateway_funds["utilised"]
            fund.available = gateway_funds["available"]

        await db.commit()
        await db.refresh(fund)

        return {
            "success": True,
            "funds": {
                "cash": fund.cash,
                "collateral": fund.collateral,
                "utilised": fund.utilised,
                "available": fund.available,
            },
        }
    except HTTPException as e:
        raise e
    except BrokerGatewayException as e:
        log_trading_error("get_funds", broker, e)
        raise HTTPException(status_code=e.status_code, detail=e.message)
    except Exception as e:
        log_trading_error("get_funds", broker, e)
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/holdings")
async def get_holdings(
    broker_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    broker = None
    try:
        result = await db.execute(
            select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
        )
        broker = result.scalars().first()
        if not broker:
            raise HTTPException(status_code=404, detail="Broker configuration not found.")

        session_valid = await BrokerGateway.validate_session(
            broker.broker_name.upper(), broker.client_id, broker.access_token or ""
        )

        if not session_valid:
            raise HTTPException(
                status_code=400,
                detail="Invalid or expired broker session. Please reconnect your live broker token.",
            )

        from app.core.http_client import bind_outgoing_ip
        with bind_outgoing_ip(broker.bind_ip):
            gateway_holdings = await BrokerGateway.fetch_holdings(
                broker.broker_name.upper(), broker.client_id, broker.access_token or ""
            )

        # Efficient delta sync instead of destructive delete + insert
        existing_result = await db.execute(
            select(Holding).filter(
                Holding.user_id == current_user.id, Holding.broker_id == broker.id
            )
        )
        existing_holdings = {h.symbol: h for h in existing_result.scalars().all()}

        db_holdings = []
        gateway_symbols = set()

        for gh in gateway_holdings:
            sym = gh["symbol"]
            gateway_symbols.add(sym)

            if sym in existing_holdings:
                hold = existing_holdings[sym]
                hold.exchange = gh["exchange"]
                hold.qty = gh["qty"]
                hold.avg_price = gh["avg_price"]
                hold.current_price = gh.get("current_price", gh["avg_price"])
                hold.pnl = 0.0  # safe default in DB
                hold.security_id = gh.get("security_id", "")
            else:
                hold = Holding(
                    user_id=current_user.id,
                    broker_id=broker.id,
                    symbol=sym,
                    exchange=gh["exchange"],
                    qty=gh["qty"],
                    avg_price=gh["avg_price"],
                    current_price=gh.get("current_price", gh["avg_price"]),
                    pnl=0.0,  # safe default in DB
                    security_id=gh.get("security_id", ""),
                )
                db.add(hold)
            db_holdings.append(hold)

        # Remove holdings no longer reported by gateway (Disabled deletion)
        # for sym, hold in existing_holdings.items():
        #     if sym not in gateway_symbols:
        #         await db.delete(hold)

        await db.commit()

        # Resolve dynamic prices from Redis and format response
        holdings_res = []
        is_zerodha = (broker.broker_name.upper() == "ZERODHA")

        for h in db_holdings:
            sec_id = h.security_id
            if not sec_id:
                if is_zerodha:
                    sec_id = await BrokerGateway.resolve_zerodha_instrument_token(h.symbol)
                elif broker.broker_name.upper() == "ZEBU":
                    _, sec_id = await BrokerGateway.resolve_zebu_symbol_and_token(
                        h.symbol, h.exchange, broker.access_token or "", broker.client_id, db
                    )
                else:
                    from app.services.broker_gateway import DHAN_SECURITY_ID_CACHE
                    sec_id = DHAN_SECURITY_ID_CACHE.get(h.symbol.upper(), "")
                    if not sec_id:
                        try:
                            scrip_id, segment = BrokerGateway.map_symbol_to_dhan_info(h.symbol)
                            sec_id = str(scrip_id)
                        except Exception:
                            sec_id = ""

            current_price = await resolve_latest_price_from_cache(
                h.symbol, sec_id, h.exchange, h.current_price or h.avg_price
            )
            pnl = round((current_price - h.avg_price) * h.qty, 2)

            holdings_res.append(
                {
                    "id": h.id,
                    "symbol": h.symbol,
                    "exchange": h.exchange,
                    "qty": h.qty,
                    "avgPrice": h.avg_price,
                    "currentPrice": current_price,
                    "ltp": current_price,
                    "pnl": pnl,
                    "securityId": sec_id,
                }
            )

        return {
            "success": True,
            "holdings": holdings_res,
        }
    except HTTPException as e:
        raise e
    except BrokerGatewayException as e:
        log_trading_error("get_holdings", broker, e)
        raise HTTPException(status_code=e.status_code, detail=e.message)
    except Exception as e:
        log_trading_error("get_holdings", broker, e)
        raise HTTPException(status_code=500, detail=str(e))
