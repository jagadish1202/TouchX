from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.db.session import get_db
from app.db.models import User, Broker
from app.api.deps import get_current_user
from app.services.dhan_instruments import DhanInstrumentManager

from .router import router


@router.get("/instruments/exchanges")
async def get_dhan_exchanges(
    current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    """Retrieve available exchanges from Dhan master scrip cached in SQLite."""
    exchanges = await DhanInstrumentManager.get_exchanges(db)
    return {"success": True, "exchanges": exchanges}


@router.get("/instruments/symbols")
async def get_dhan_symbols(
    exchange: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve available symbol names for a given exchange from Dhan master scrip."""
    symbols = await DhanInstrumentManager.get_symbols(db, exchange)
    return {"success": True, "symbols": symbols}


@router.get("/instruments/info")
async def get_dhan_symbol_info(
    exchange: str,
    symbol: str,
    broker_id: str = Query(None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve dynamic lot size and security ID info for a given symbol and exchange."""
    if broker_id:
        result = await db.execute(
            select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
        )
        broker = result.scalars().first()
        if broker and broker.broker_name.upper() == "ZERODHA":
            from app.services.zerodha_instruments import ZerodhaInstrumentManager
            token, lot_size, resolved_symbol = await ZerodhaInstrumentManager.resolve_symbol_to_token_and_lot(symbol)
            info = {
                "security_id": str(token) if token else "",
                "lot_size": lot_size,
                "trading_symbol": resolved_symbol
            }
            return {"success": True, "info": info}
        elif broker and broker.broker_name.upper() == "UPSTOX":
            from app.services.upstox_service import UpstoxService
            token, lot_size, resolved_symbol = await UpstoxService.resolve_instrument_token(symbol, broker.access_token or "")
            info = {
                "security_id": str(token) if token else "",
                "lot_size": lot_size,
                "trading_symbol": resolved_symbol
            }
            return {"success": True, "info": info}
        elif broker and broker.broker_name.upper() == "ZEBU":
            from app.services.broker_gateway import BrokerGateway
            resolved_symbol, token = await BrokerGateway.resolve_zebu_symbol_and_token(
                symbol, exchange, broker.access_token or "", broker.client_id, db
            )
            lot_size = DhanInstrumentManager.get_fallback_lot_size(resolved_symbol)
            info = {
                "security_id": str(token) if token else "",
                "lot_size": lot_size,
                "trading_symbol": resolved_symbol
            }
            return {"success": True, "info": info}
        elif broker and broker.broker_name.upper() == "ANGELONE":
            from app.services.angelone_instruments import AngelOneInstrumentManager
            from datetime import datetime
            
            resolved_symbol = symbol.upper().strip()
            if resolved_symbol in ["CRUDEOIL", "GOLD"]:
                await AngelOneInstrumentManager.ensure_instruments()
                today_str = datetime.now().strftime("%Y-%m-%d")
                candidates = []
                for inst_info in AngelOneInstrumentManager._instruments_by_symbol.values():
                    if inst_info.get("name") == resolved_symbol and inst_info.get("exch_seg") == "MCX":
                        inst_type = inst_info.get("instrumenttype", "")
                        if "FUT" in inst_type and inst_info.get("expiry") >= today_str:
                            candidates.append(inst_info)
                
                if candidates:
                    candidates.sort(key=lambda x: x["expiry"])
                    near_month = candidates[0]
                    info = {
                        "security_id": str(near_month["token"]),
                        "lot_size": near_month["lotsize"],
                        "trading_symbol": near_month["symbol"]
                    }
                    return {"success": True, "info": info}
                    
            token, lot_size, resolved_symbol, _ = await AngelOneInstrumentManager.resolve_symbol_to_token_and_lot(symbol)
            info = {
                "security_id": str(token) if token else "",
                "lot_size": lot_size,
                "trading_symbol": resolved_symbol
            }
            return {"success": True, "info": info}

    from app.db.models import get_instrument_model
    model_class = get_instrument_model(broker.broker_name if (broker_id and 'broker' in locals() and broker) else "DHAN")
    info = await DhanInstrumentManager.get_symbol_info(db, exchange, symbol, model_class=model_class)
    return {"success": True, "info": info}


@router.get("/instruments/qty-options")
async def get_dhan_qty_options(
    exchange: str,
    symbol: str,
    broker_id: str = Query(None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve quantity dropdown options dynamically resolved from Dhan/Zerodha lot size."""
    lot_size = 1
    broker = None
    if broker_id:
        result = await db.execute(
            select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
        )
        broker = result.scalars().first()
        if broker and broker.broker_name.upper() == "ZERODHA":
            from app.services.zerodha_instruments import ZerodhaInstrumentManager
            _, lot_size, _ = await ZerodhaInstrumentManager.resolve_symbol_to_token_and_lot(symbol)
        elif broker and broker.broker_name.upper() == "UPSTOX":
            from app.services.upstox_service import UpstoxService
            _, lot_size, _ = await UpstoxService.resolve_instrument_token(symbol, broker.access_token or "")
        elif broker and broker.broker_name.upper() == "ANGELONE":
            from app.services.angelone_instruments import AngelOneInstrumentManager
            _, lot_size, _, _ = await AngelOneInstrumentManager.resolve_symbol_to_token_and_lot(symbol)
        elif broker and broker.broker_name.upper() == "ZEBU":
            lot_size = DhanInstrumentManager.get_fallback_lot_size(symbol)

    if not broker_id or not broker or broker.broker_name.upper() not in ["ZERODHA", "UPSTOX", "ANGELONE", "ZEBU"]:
        from app.db.models import get_instrument_model
        model_class = get_instrument_model(broker.broker_name if broker else "DHAN")
        info = await DhanInstrumentManager.get_symbol_info(db, exchange, symbol, model_class=model_class)
        lot_size = info.get("lot_size", 1)

    # Generate dynamic lot quantity options exactly matching the lot size multipliers
    lot_multipliers = list(range(1, 21))

    qty_options = []
    for mult in lot_multipliers:
        val = mult * lot_size
        if lot_size == 1:
            label = f"{mult} Share{'s' if mult > 1 else ''} ({val})"
        else:
            label = f"{mult} Lot{'s' if mult > 1 else ''} ({val})"
        qty_options.append({"value": str(val), "label": label})

    return {"success": True, "qty_options": qty_options, "lot_size": lot_size}


@router.get("/instruments/equities")
async def get_broker_equities(
    broker_id: str,
    exchange: str = "NSE",
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve available equities for a given broker and exchange."""
    from fastapi import HTTPException
    
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(
            status_code=404,
            detail="Broker not found or does not belong to this account.",
        )

    broker_name = broker.broker_name.upper()
    equities = []

    if broker_name == "ZERODHA":
        from app.services.zerodha_instruments import ZerodhaInstrumentManager
        await ZerodhaInstrumentManager.ensure_instruments()
        equities = [
            info["tradingsymbol"] for info in ZerodhaInstrumentManager._instruments_by_symbol.values()
            if info["exchange"] == exchange.upper() and info.get("instrument_type") == "EQ"
        ]
        equities = sorted(list(set(equities)))

    elif broker_name == "ANGELONE":
        from app.services.angelone_instruments import AngelOneInstrumentManager
        await AngelOneInstrumentManager.ensure_instruments()
        equities = [
            info["symbol"] for info in AngelOneInstrumentManager._instruments_by_symbol.values()
            if info["exch_seg"] == exchange.upper() 
            and not info.get("expiry") 
            and info.get("strike") == 0
            and info.get("instrumenttype") not in ("FUTIDX", "FUTSTK", "OPTIDX", "OPTSTK", "FUTCOM", "OPTCOM", "OPTFUT")
        ]
        equities = sorted(list(set(equities)))

    elif broker_name == "UPSTOX":
        from app.services.upstox_instruments import UpstoxInstrumentManager
        equities = await UpstoxInstrumentManager.get_equities(exchange)

    else:
        equities = await DhanInstrumentManager.get_cached_equities(exchange)

    return {"success": True, "equities": equities}
