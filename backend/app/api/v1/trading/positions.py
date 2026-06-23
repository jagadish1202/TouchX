import asyncio
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.db.session import get_db
from app.api.deps import get_current_user
from app.db.models import User, Broker, Position
from app.services.broker_gateway import BrokerGateway, BrokerGatewayException

from .helpers import log_trading_error, resolve_latest_price_from_cache

from .router import router


class UpdatePositionSlTargetPayload(BaseModel):
    sl_price: Optional[float] = None
    target_price: Optional[float] = None
    trailing_sl: Optional[float] = None
    is_paper: Optional[bool] = False


@router.get("/positions")
async def get_positions(
    broker_id: str,
    is_paper: Optional[bool] = False,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Intercept positions retrieval if paper trading mode is active
    if is_paper:
        try:
            from app.services.paper_trading_service import PaperTradingService
            uid = str(current_user.id)
            positions = await PaperTradingService.get_positions(uid, uid, db, broker_id=broker_id)
            positions_res = []
            for p in positions:
                positions_res.append({
                    "id": p.get("id"),
                    "symbol": p.get("symbol"),
                    "is_closed": p.get("qty", 0) == 0,
                    "exchange": p.get("exchange", "NSE"),
                    "type": p.get("type", "BUY"),
                    "qty": p.get("qty", 0),
                    "avgPrice": p.get("avgPrice", 0.0),
                    "currentPrice": p.get("currentPrice", 0.0),
                    "ltp": p.get("currentPrice", 0.0),
                    "dayPnl": p.get("pnl", 0.0),
                    "pnl": p.get("pnl", 0.0),
                    "realizedPnl": p.get("realizedPnl", 0.0),
                    "unrealizedPnl": p.get("unrealizedPnl", 0.0),
                    "securityId": p.get("securityId", ""),
                    "multiplier": 1.0,
                    "buyQty": p.get("buyQty", 0),
                    "sellQty": p.get("sellQty", 0),
                    "buyAvg": p.get("buyAvg", 0.0),
                    "sellAvg": p.get("sellAvg", 0.0),
                    "product": p.get("product", "MARGIN"),
                    "slPrice": p.get("sl", 0.0),
                    "targetPrice": p.get("target", 0.0),
                    "trailingSL": p.get("tsl", 0.0),
                })
            return {
                "success": True,
                "positions": positions_res,
            }
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Failed to fetch paper positions: {str(e)}")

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
            gateway_positions = await BrokerGateway.fetch_positions(
                broker.broker_name.upper(), broker.client_id, broker.access_token or ""
            )

        # Virtually split gateway positions based on completed order products
        from collections import defaultdict
        from app.db.models import Order
        from datetime import datetime, timezone, timedelta
        from zoneinfo import ZoneInfo

        ist = ZoneInfo('Asia/Kolkata')
        today_start = datetime.now(ist).replace(hour=0, minute=0, second=0, microsecond=0)
        
        order_result = await db.execute(
            select(Order).filter(
                Order.user_id == current_user.id,
                Order.broker_id == broker.id,
                Order.status == "COMPLETE",
                Order.created_at >= today_start.astimezone(timezone.utc).replace(tzinfo=None)
            )
        )
        completed_orders = order_result.scalars().all()
        
        # Calculate net quantity for each (symbol, display_product) from today's orders
        order_net_qtys = defaultdict(int)
        for o in completed_orders:
            multiplier = 1 if o.type == "BUY" else -1
            order_net_qtys[(o.symbol, o.product)] += o.qty * multiplier
            
        split_gateway_positions = []
        for gp in gateway_positions:
            sym = gp["symbol"]
            base_prod = gp.get("product", "MARGIN")
            total_qty = gp["qty"]
            
            if total_qty == 0:
                split_gateway_positions.append(gp)
                continue
                
            # Find matching products from order history starting with this base product (e.g. MARGIN (RAT), MARGIN (EZ))
            matching_products = []
            for (order_sym, order_prod), net_qty in order_net_qtys.items():
                if order_sym == sym and net_qty != 0:
                    if order_prod == base_prod or order_prod.startswith(f"{base_prod} ("):
                        matching_products.append((order_prod, net_qty))
                        
            if not matching_products:
                split_gateway_positions.append(gp)
                continue
                
            # Distribute total_qty among matching products
            broker_sign = 1 if gp["type"] == "BUY" else -1
            valid_products = [(prod, qty) for prod, qty in matching_products if (qty > 0) == (gp["type"] == "BUY")]
            sum_valid_qty = sum(abs(qty) for _, qty in valid_products)
            
            if sum_valid_qty == abs(total_qty):
                for prod, qty in valid_products:
                    gp_copy = gp.copy()
                    gp_copy["product"] = prod
                    gp_copy["qty"] = abs(qty)
                    ratio = abs(qty) / abs(total_qty)
                    gp_copy["pnl"] = round(gp.get("pnl", 0.0) * ratio, 2)
                    gp_copy["realized_pnl"] = round(gp.get("realized_pnl", 0.0) * ratio, 2)
                    gp_copy["unrealized_pnl"] = round(gp.get("unrealized_pnl", 0.0) * ratio, 2)
                    split_gateway_positions.append(gp_copy)
            else:
                remaining_qty = abs(total_qty)
                for prod, qty in valid_products:
                    allocated = min(abs(qty), remaining_qty)
                    if allocated > 0:
                        gp_copy = gp.copy()
                        gp_copy["product"] = prod
                        gp_copy["qty"] = allocated
                        ratio = allocated / abs(total_qty)
                        gp_copy["pnl"] = round(gp.get("pnl", 0.0) * ratio, 2)
                        gp_copy["realized_pnl"] = round(gp.get("realized_pnl", 0.0) * ratio, 2)
                        gp_copy["unrealized_pnl"] = round(gp.get("unrealized_pnl", 0.0) * ratio, 2)
                        split_gateway_positions.append(gp_copy)
                        remaining_qty -= allocated
                        
                if remaining_qty > 0:
                    gp_copy = gp.copy()
                    gp_copy["product"] = base_prod
                    gp_copy["qty"] = remaining_qty
                    ratio = remaining_qty / abs(total_qty)
                    gp_copy["pnl"] = round(gp.get("pnl", 0.0) * ratio, 2)
                    gp_copy["realized_pnl"] = round(gp.get("realized_pnl", 0.0) * ratio, 2)
                    gp_copy["unrealized_pnl"] = round(gp.get("unrealized_pnl", 0.0) * ratio, 2)
                    split_gateway_positions.append(gp_copy)

        # Efficient delta sync instead of destructive delete + insert
        existing_result = await db.execute(
            select(Position).filter(
                Position.user_id == current_user.id, Position.broker_id == broker.id
            )
        )
        existing_positions = {
            f"{p.symbol}_{p.product or 'MARGIN'}": p
            for p in existing_result.scalars().all()
        }

        db_positions = []
        gateway_keys = set()
        any_changed = False

        for gp in split_gateway_positions:
            sym = gp["symbol"]
            prod = gp.get("product", "MARGIN")
            sync_key = f"{sym}_{prod}"
            gateway_keys.add(sync_key)

            if sync_key in existing_positions:
                pos = existing_positions[sync_key]
                if (
                    pos.exchange != gp["exchange"]
                    or pos.type != gp["type"]
                    or pos.qty != gp["qty"]
                    or pos.avg_price != gp["avg_price"]
                    or pos.buy_qty != gp.get("buy_qty", 0)
                    or pos.sell_qty != gp.get("sell_qty", 0)
                    or pos.buy_avg != gp.get("buy_avg", 0.0)
                    or pos.sell_avg != gp.get("sell_avg", 0.0)
                    or pos.product != prod
                    or pos.realized_pnl != gp.get("realized_pnl", 0.0)
                    or pos.unrealized_pnl != gp.get("unrealized_pnl", 0.0)
                    or pos.pnl != gp.get("pnl", 0.0)
                ):
                    pos.exchange = gp["exchange"]
                    pos.type = gp["type"]
                    pos.qty = gp["qty"]
                    pos.avg_price = gp["avg_price"]
                    pos.current_price = gp.get("current_price", gp["avg_price"])
                    pos.pnl = gp.get("pnl", 0.0)
                    pos.realized_pnl = gp.get("realized_pnl", 0.0)
                    pos.unrealized_pnl = gp.get("unrealized_pnl", 0.0)
                    pos.buy_qty = gp.get("buy_qty", 0)
                    pos.sell_qty = gp.get("sell_qty", 0)
                    pos.buy_avg = gp.get("buy_avg", 0.0)
                    pos.sell_avg = gp.get("sell_avg", 0.0)
                    pos.product = prod
                    any_changed = True
            else:
                pos = Position(
                    user_id=current_user.id,
                    broker_id=broker.id,
                    symbol=sym,
                    exchange=gp["exchange"],
                    type=gp["type"],
                    qty=gp["qty"],
                    avg_price=gp["avg_price"],
                    current_price=gp.get("current_price", gp["avg_price"]),
                    pnl=gp.get("pnl", 0.0),
                    realized_pnl=gp.get("realized_pnl", 0.0),
                    unrealized_pnl=gp.get("unrealized_pnl", 0.0),
                    buy_qty=gp.get("buy_qty", 0),
                    sell_qty=gp.get("sell_qty", 0),
                    buy_avg=gp.get("buy_avg", 0.0),
                    sell_avg=gp.get("sell_avg", 0.0),
                    product=prod,
                )
                db.add(pos)
                any_changed = True
            db_positions.append(pos)

        # Remove positions no longer reported by gateway (Disabled deletion)
        # for key, pos in existing_positions.items():
        #     if key not in gateway_keys:
        #         await db.delete(pos)
        #         any_changed = True

        if any_changed:
            await db.commit()

        # Create a mapping of symbol and product -> gateway data (security_id, multiplier, current_price, pnl)
        sec_id_map = {}
        multiplier_map = {}
        gateway_data_map = {}
        for gp in gateway_positions:
            if "symbol" in gp:
                sec_id_map[gp["symbol"]] = gp.get("security_id", "")
                multiplier_map[gp["symbol"]] = gp.get("multiplier", 1)
                prod = gp.get("product", "MARGIN")
                gateway_key = f"{gp['symbol']}_{prod}"
                gateway_data_map[gateway_key] = {
                    "current_price": gp.get("current_price", 0.0),
                    "realized_pnl": gp.get("realized_pnl", 0.0),
                    "unrealized_pnl": gp.get("unrealized_pnl", 0.0),
                    "pnl": gp.get("pnl", 0.0),
                }

        # Resolve prices dynamically from Redis and format response
        positions_res = []
        for p in db_positions:
            sec_id = sec_id_map.get(p.symbol, "")
            gateway_key = f"{p.symbol}_{p.product or 'MARGIN'}"
            gw = gateway_data_map.get(gateway_key)
            if not gw:
                symbol_prefix = f"{p.symbol}_"
                gw = next((v for k, v in gateway_data_map.items() if k.startswith(symbol_prefix)), {})

            # Use broker's lastPrice as fallback when Redis has no live price
            gw_current_price = gw.get("current_price", 0.0) or 0.0
            redis_fallback = gw_current_price if gw_current_price > 0 else (p.current_price or 0.0)

            current_price = await resolve_latest_price_from_cache(
                p.symbol, sec_id, p.exchange, redis_fallback
            )

            # Compute realized and unrealized P&L in memory using live price
            multiplier = multiplier_map.get(p.symbol, 1)
            buy_qty = p.buy_qty
            sell_qty = p.sell_qty
            buy_avg = p.buy_avg
            sell_avg = p.sell_avg

            # Robust fallback: if cumulative buy/sell quantities are zero or missing, fallback to net qty
            if p.qty > 0 and (buy_qty is None or buy_qty < p.qty):
                buy_qty = p.qty
                buy_avg = p.avg_price
            if p.qty < 0 and (sell_qty is None or sell_qty < abs(p.qty)):
                sell_qty = abs(p.qty)
                sell_avg = p.avg_price

            buy_qty = buy_qty or 0
            sell_qty = sell_qty or 0
            buy_avg = buy_avg or 0.0
            sell_avg = sell_avg or 0.0

            net_qty = buy_qty - sell_qty

            # Get original realized P&L directly from gateway
            realized_pnl = gw.get("realized_pnl", 0.0)

            # Compute unrealized P&L dynamically based on the latest cache price
            unrealized_pnl = 0.0
            if net_qty > 0 and buy_avg > 0:
                unrealized_pnl = (current_price - buy_avg) * net_qty * multiplier
            elif net_qty < 0 and sell_avg > 0:
                unrealized_pnl = (sell_avg - current_price) * abs(net_qty) * multiplier
            else:
                unrealized_pnl = gw.get("unrealized_pnl", 0.0)

            pnl = realized_pnl + unrealized_pnl

            positions_res.append(
                {
                    "id": p.id,
                    "symbol": p.symbol,
                    "is_closed": p.qty == 0,
                    "exchange": p.exchange,
                    "type": p.type,
                    "qty": p.qty,
                    "avgPrice": p.avg_price,
                    "currentPrice": current_price,
                    "ltp": current_price,
                    "dayPnl": pnl,
                    "pnl": pnl,
                    "realizedPnl": realized_pnl,
                    "unrealizedPnl": unrealized_pnl,
                    "securityId": sec_id,
                    "multiplier": multiplier,
                    "buyQty": buy_qty,
                    "sellQty": sell_qty,
                    "buyAvg": buy_avg,
                    "sellAvg": sell_avg,
                    "product": p.product or "MARGIN",
                    "slPrice": p.sl_price or 0.0,
                    "targetPrice": p.target_price or 0.0,
                    "trailingSL": p.trailing_sl or 0.0,
                }
            )

        return {
            "success": True,
            "positions": positions_res,
        }
    except HTTPException as e:
        raise e
    except BrokerGatewayException as e:
        log_trading_error("get_positions", broker, e)
        raise HTTPException(status_code=e.status_code, detail=e.message)
    except Exception as e:
        log_trading_error("get_positions", broker, e)
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/positions/{id}/sl-target")
async def update_position_sl_target(
    id: str,
    payload: UpdatePositionSlTargetPayload,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Intercept limit updates if paper trading mode is active
    if payload.is_paper:
        try:
            from app.services.paper_trading_service import PaperTradingService
            uid = str(current_user.id)
            res = await PaperTradingService.update_position_limits(
                user_id=uid,
                current_user_db_id=uid,
                position_id=id,
                sl=payload.sl_price,
                target=payload.target_price,
                tsl=payload.trailing_sl,
                db=db
            )
            if not res.get("success"):
                if res.get("error_type") == "NOT_FOUND":
                    raise HTTPException(status_code=404, detail=res.get("message"))
                else:
                    raise HTTPException(status_code=400, detail=res.get("message"))
            return {
                "success": True,
                "message": "Paper Stop Loss and Target updated successfully.",
                "position": {
                    "id": id,
                    "slPrice": payload.sl_price or 0.0,
                    "targetPrice": payload.target_price or 0.0,
                    "trailingSL": payload.trailing_sl or 0.0,
                }
            }
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Paper update-limits failed: {str(e)}")

    try:
        result = await db.execute(
            select(Position).filter(Position.id == id, Position.user_id == current_user.id)
        )
        position = result.scalars().first()
        if not position:
            raise HTTPException(status_code=404, detail="Position not found.")

        if payload.sl_price is not None:
            position.sl_price = payload.sl_price
        if payload.target_price is not None:
            position.target_price = payload.target_price
        if payload.trailing_sl is not None:
            position.trailing_sl = payload.trailing_sl

        await db.commit()

        # Broadcast the updated positions list via WebSockets immediately
        try:
            from app.api.v1.ws import ws_manager
            asyncio.create_task(ws_manager.broadcast_positions(position.broker_id))
        except Exception as ws_err:
            print(f"[WS_BROADCAST_ERROR] Failed to broadcast positions update: {ws_err}")
        return {
            "success": True,
            "message": "Stop Loss and Target updated successfully.",
            "position": {
                "id": position.id,
                "slPrice": position.sl_price or 0.0,
                "targetPrice": position.target_price or 0.0,
                "trailingSL": position.trailing_sl or 0.0,
            }
        }
    except HTTPException as e:
        raise e
    except Exception as e:
        await db.rollback()
        raise HTTPException(status_code=500, detail=f"Database update failed: {str(e)}")


@router.post("/positions/exit-all")
async def exit_all_positions(
    broker_id: str,
    is_paper: bool = False,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Intercept exit-all request if paper trading mode is active
    if is_paper:
        try:
            from app.services.paper_trading_service import PaperTradingService
            uid = str(current_user.id)
            res = await PaperTradingService.exit_all_positions(
                user_id=uid,
                current_user_db_id=uid,
                prices=None,
                db=db
            )
            return res
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Paper exit-all failed: {str(e)}")

    broker = None
    try:
        try:
            from app.core.monitoring import set_kill_switch_active
            set_kill_switch_active(True)
        except Exception:
            pass

        # Retrieve broker and validate session
        broker_result = await db.execute(
            select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
        )
        broker = broker_result.scalars().first()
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

        # Invalidate cache
        BrokerGateway.clear_cache(broker.client_id)

        # 1. Attempt native exit-all first (e.g. Dhan native DELETE /positions)
        try:
            from app.core.http_client import bind_outgoing_ip
            with bind_outgoing_ip(broker.bind_ip):
                native_res = await BrokerGateway.exit_all_positions(
                    broker_name=broker.broker_name.upper(),
                    client_id=broker.client_id,
                    access_token=broker.access_token or ""
                )
            if native_res.get("success"):
                # Update local active positions to closed state instead of deleting them
                positions_result = await db.execute(
                    select(Position).filter(
                        Position.user_id == current_user.id, Position.broker_id == broker_id
                    )
                )
                for pos in positions_result.scalars().all():
                    pos.qty = 0
                    pos.sl_price = 0.0
                    pos.target_price = 0.0
                    pos.trailing_sl = 0.0
                    pos.unrealized_pnl = 0.0
                    pos.pnl = pos.realized_pnl or 0.0

                # Mark all pending orders for this broker as CANCELLED in DB, since native exit-all cancels open orders
                from sqlalchemy import update
                from app.db.models import Order
                await db.execute(
                    update(Order)
                    .filter(Order.user_id == current_user.id, Order.broker_id == broker_id, Order.status == "PENDING")
                    .values(status="CANCELLED", message="Cancelled via Exit All positions request")
                )
                await db.commit()
                return {"success": True, "message": native_res.get("message")}
        except Exception as e:
            print(f"[EXIT_ALL] Native exit-all failed: {e}. Falling back to manual square-off.")

        # 2. Fallback to manual square-off if native exit-all fails or is not supported
        # Fetch all open positions to square off
        positions_result = await db.execute(
            select(Position).filter(
                Position.user_id == current_user.id,
                Position.broker_id == broker_id,
                Position.qty != 0
            )
        )
        positions_list = positions_result.scalars().all()

        # Place squaring off market orders for all open positions concurrently
        async def do_exit(pos):
            try:
                opp_type = "SELL" if pos.type == "BUY" else "BUY"
                clean_product = pos.product
                if clean_product and " (" in clean_product:
                    clean_product = clean_product.split(" (")[0]

                order_data = {
                    "quantity": abs(pos.qty),
                    "price": 0.0,
                    "trading_symbol": pos.symbol,
                    "transaction_type": opp_type,
                    "exchange": pos.exchange or "NSE",
                    "order_type": "MARKET",
                    "trigger_price": 0.0,
                    "product": clean_product or "MARGIN",
                }
                from app.core.http_client import bind_outgoing_ip
                with bind_outgoing_ip(broker.bind_ip):
                    await BrokerGateway.execute_order(
                        broker_name=broker.broker_name.upper(),
                        client_id=broker.client_id,
                        access_token=broker.access_token or "",
                        order_data=order_data
                    )
                return pos.id, True, None
            except Exception as ex:
                return pos.id, False, ex

        tasks = [do_exit(pos) for pos in positions_list]
        from app.core.http_client import bind_outgoing_ip
        with bind_outgoing_ip(broker.bind_ip):
            await asyncio.gather(*tasks)

        # Set qty = 0 and clear SL/Target fields for all positions
        for pos in positions_list:
            pos.qty = 0
            pos.sl_price = 0.0
            pos.target_price = 0.0
            pos.trailing_sl = 0.0
            pos.unrealized_pnl = 0.0
            pos.pnl = pos.realized_pnl or 0.0

        await db.commit()
        return {"success": True, "message": "All open positions squared off and exited."}
    except HTTPException as e:
        raise e
    except BrokerGatewayException as e:
        await db.rollback()
        log_trading_error("exit_all_positions", broker, e)
        raise HTTPException(status_code=e.status_code, detail=e.message)
    except Exception as e:
        await db.rollback()
        log_trading_error("exit_all_positions", broker, e)
        raise HTTPException(status_code=500, detail=f"Failed to exit all positions: {str(e)}")


@router.delete("/positions/{id}")
async def exit_single_position(
    id: str,
    exit_percentage: float = 100.0,
    is_paper: bool = False,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Intercept exit single position request if paper trading mode is active
    if is_paper:
        try:
            from app.services.paper_trading_service import PaperTradingService
            uid = str(current_user.id)
            positions = PaperTradingService.get_user_positions(uid)
            pos = next((p for p in positions if p["id"] == id), None)
            if not pos:
                raise HTTPException(status_code=404, detail="Paper position not found.")
            res = await PaperTradingService.exit_position(
                user_id=uid,
                current_user_db_id=uid,
                symbol=pos["symbol"],
                price=None,
                db=db,
                product=pos.get("product")
            )
            return res
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Paper exit position failed: {str(e)}")

    broker = None
    try:
        # Find position first to know details
        pos_result = await db.execute(
            select(Position).filter(Position.id == id, Position.user_id == current_user.id)
        )
        pos = pos_result.scalars().first()
        if not pos:
            raise HTTPException(status_code=404, detail="Position not found.")

        broker_id = pos.broker_id

        # Look up broker for cache invalidation
        broker_result = await db.execute(
            select(Broker).filter(
                Broker.id == broker_id, Broker.user_id == current_user.id
            )
        )
        broker = broker_result.scalars().first()
        if not broker:
            raise HTTPException(
                status_code=404, detail="Broker configuration not found."
            )

        BrokerGateway.clear_cache(broker.client_id)

        session_valid = await BrokerGateway.validate_session(
            broker.broker_name.upper(), broker.client_id, broker.access_token or ""
        )

        if not session_valid:
            raise HTTPException(
                status_code=400,
                detail="Invalid or expired broker session. Please reconnect your live broker token.",
            )

        # Place squaring off market order
        if pos.qty != 0:
            opp_type = "SELL" if pos.type == "BUY" else "BUY"
            
            # Calculate partial qty based on exit_percentage
            full_qty = abs(pos.qty)
            exit_qty = max(1, int(round((full_qty * exit_percentage) / 100.0)))
            
            if exit_percentage >= 100.0:
                exit_qty = full_qty

            clean_product = pos.product
            if clean_product and " (" in clean_product:
                clean_product = clean_product.split(" (")[0]

            order_data = {
                "quantity": exit_qty,
                "price": 0.0,
                "trading_symbol": pos.symbol,
                "transaction_type": opp_type,
                "exchange": pos.exchange or "NSE",
                "order_type": "MARKET",
                "trigger_price": 0.0,
                "product": clean_product or "MARGIN",
            }
            from app.core.http_client import bind_outgoing_ip
            with bind_outgoing_ip(broker.bind_ip):
                await BrokerGateway.execute_order(
                    broker_name=broker.broker_name.upper(),
                    client_id=broker.client_id,
                    access_token=broker.access_token or "",
                    order_data=order_data
                )

            # Set quantity and limits based on full or partial exit
            if exit_percentage >= 100.0 or exit_qty >= full_qty:
                pos.qty = 0
                pos.sl_price = 0.0
                pos.target_price = 0.0
                pos.trailing_sl = 0.0
                pos.unrealized_pnl = 0.0
                pos.pnl = pos.realized_pnl or 0.0
            else:
                # Deduct partial quantity
                signed_exit_qty = exit_qty if pos.qty > 0 else -exit_qty
                pos.qty = pos.qty - signed_exit_qty

        await db.commit()
        return {"success": True, "message": "Position exited successfully."}
    except HTTPException as e:
        raise e
    except BrokerGatewayException as e:
        await db.rollback()
        log_trading_error("exit_single_position", broker, e)
        raise HTTPException(status_code=e.status_code, detail=e.message)
    except Exception as e:
        await db.rollback()
        log_trading_error("exit_single_position", broker, e)
        raise HTTPException(status_code=500, detail=f"Failed to exit position: {str(e)}")

