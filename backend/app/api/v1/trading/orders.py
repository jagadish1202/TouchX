import asyncio
from datetime import datetime, timezone, timedelta
from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import delete, or_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.db.session import get_db, async_session_maker
from app.api.deps import get_current_user
from app.db.models import User, Broker, Order, Position, BasketOrder, AutoTrade, generate_order_id
from app.services.broker_gateway import BrokerGateway, BrokerGatewayException

from .helpers import log_trading_error, resolve_latest_price_from_cache

from .router import router


class OrderPayload(BaseModel):
    broker_id: str
    trading_symbol: str
    exchange: str
    transaction_type: str  # BUY, SELL
    order_type: str  # MARKET, LIMIT, SL
    quantity: int
    price: float = 0.0
    trigger_price: float = 0.0
    entry_zone: Optional[str] = None
    product: Optional[str] = "MARGIN"
    # Paper trading options
    is_paper: Optional[bool] = False
    sl: Optional[float] = 0.0
    target: Optional[float] = 0.0
    tsl: Optional[float] = 0.0
    sl_limit: Optional[float] = 0.0
    sl_value: Optional[float] = 0.0
    is_rat: Optional[bool] = False
    security_id: Optional[str] = None
    expiry: Optional[str] = None


class BasketOrderPayload(BaseModel):
    name: str
    orders: List[Dict[str, Any]]


class BasketExecutePayload(BaseModel):
    broker_id: str
    is_paper: Optional[bool] = False



async def persist_order_background(
    user_id: int,
    broker_id: str,
    symbol: str,
    exchange: str,
    transaction_type: str,
    qty: int,
    price: float,
    status: str,
    time_str: str,
    message: str = "",
    order_id: str = None,
    security_id: str = "",
    order_type: str = "LIMIT",
    filled_qty: int = 0,
    remaining_qty: int = 0,
    traded_price: float = 0.0,
    trigger_price: float = 0.0,
    product: str = "MARGIN",
):
    async with async_session_maker() as session:
        try:
            db_order = Order(
                id=order_id if order_id else generate_order_id(),
                user_id=user_id,
                broker_id=broker_id,
                symbol=symbol,
                exchange=exchange,
                product=product,
                type=transaction_type,
                qty=qty,
                price=price if price > 0.0 else 100.0,
                status=status,
                time=time_str,
                message=message,
                security_id=security_id,
                order_type=order_type,
                filled_qty=filled_qty,
                remaining_qty=remaining_qty,
                traded_price=traded_price,
                trigger_price=trigger_price,
            )
            session.add(db_order)
            await session.commit()
            print(
                f"[BACKGROUND_DB] Successfully saved order {symbol} (ID: {db_order.id}) to database."
            )
        except Exception as e:
            await session.rollback()
            print(f"[BACKGROUND_DB] Error writing order to database: {e}")


@router.get("/orders")
async def get_orders(
    broker_id: str,
    is_paper: Optional[bool] = False,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if is_paper:
        try:
            from app.services.paper_trading_service import PaperTradingService
            uid = str(current_user.id)
            orders = await PaperTradingService.get_orders(uid, db)
            return {
                "success": True,
                "orders": orders,
            }
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Failed to fetch paper orders: {str(e)}")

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

        # Live mode: fetch dynamic orders from BrokerGateway and sync to DB
        from app.core.http_client import bind_outgoing_ip
        with bind_outgoing_ip(broker.bind_ip):
            gateway_orders = await BrokerGateway.fetch_orders(
                broker.broker_name.upper(), broker.client_id, broker.access_token or ""
            )

        # Scope DB query to today's orders only (IST timezone: UTC+5:30)
        # NOTE: SQLite stores naive datetimes, so we must use naive UTC for comparison
        now_utc = datetime.now(timezone.utc)
        ist_offset = timedelta(hours=5, minutes=30)
        now_ist = now_utc + ist_offset
        today_start_ist = now_ist.replace(hour=0, minute=0, second=0, microsecond=0)
        today_start_utc = (today_start_ist - ist_offset).replace(tzinfo=None)  # naive UTC for SQLite comparison

        # Clean up old orders from the database (Disabled: keep historical orders in DB)
        # await db.execute(
        #     delete(Order).filter(
        #         Order.user_id == current_user.id,
        #         Order.broker_id == broker.id,
        #         Order.created_at < today_start_utc
        #     )
        # )
        # await db.commit()

        # Efficient delta sync instead of destructive delete + insert (Scoped to today's orders)
        existing_result = await db.execute(
            select(Order).filter(
                Order.user_id == current_user.id,
                Order.broker_id == broker.id,
                Order.created_at >= today_start_utc
            )
        )
        existing_orders = {o.id: o for o in existing_result.scalars().all()}

        db_orders = []
        gateway_order_ids = set()
        any_changed = False

        for go in gateway_orders:
            ord_id = go["id"]
            gateway_order_ids.add(ord_id)

            if ord_id in existing_orders:
                order = existing_orders[ord_id]
                if (
                    order.symbol != go["symbol"]
                    or order.exchange != go["exchange"]
                    or order.product != go["product"]
                    or order.type != go["type"]
                    or order.qty != go["qty"]
                    or order.price != go["price"]
                    or order.status != go["status"]
                    or order.time != go["time"]
                    or order.message != go.get("message", "")
                    or getattr(order, "security_id", None) != go.get("security_id", "")
                    or getattr(order, "order_type", None) != go.get("order_type", "")
                    or getattr(order, "filled_qty", None) != go.get("filled_qty", 0)
                    or getattr(order, "remaining_qty", None) != go.get("remaining_qty", 0)
                    or getattr(order, "traded_price", None) != go.get("traded_price", 0.0)
                    or getattr(order, "trigger_price", None) != go.get("trigger_price", 0.0)
                ):
                    order.symbol = go["symbol"]
                    order.exchange = go["exchange"]
                    order.product = go["product"]
                    order.type = go["type"]
                    order.qty = go["qty"]
                    order.price = go["price"]
                    order.status = go["status"]
                    order.time = go["time"]
                    order.message = go.get("message", "")
                    order.security_id = go.get("security_id", "")
                    order.order_type = go.get("order_type", "")
                    order.filled_qty = go.get("filled_qty", 0)
                    order.remaining_qty = go.get("remaining_qty", 0)
                    order.traded_price = go.get("traded_price", 0.0)
                    order.trigger_price = go.get("trigger_price", 0.0)
                    any_changed = True
            else:
                order = Order(
                    id=ord_id,  # keep broker order ID to prevent duplicates/conflicts
                    user_id=current_user.id,
                    broker_id=broker.id,
                    symbol=go["symbol"],
                    exchange=go["exchange"],
                    product=go["product"],
                    type=go["type"],
                    qty=go["qty"],
                    price=go["price"],
                    status=go["status"],
                    time=go["time"],
                    message=go.get("message", ""),
                    security_id=go.get("security_id", ""),
                    order_type=go.get("order_type", ""),
                    filled_qty=go.get("filled_qty", 0),
                    remaining_qty=go.get("remaining_qty", 0),
                    traded_price=go.get("traded_price", 0.0),
                    trigger_price=go.get("trigger_price", 0.0),
                )
                db.add(order)
                any_changed = True
            db_orders.append(order)

        # Helper: safely compare created_at (may be naive or aware) with naive today_start_utc
        def _is_today(created_at):
            if not created_at:
                return False
            ca = created_at.replace(tzinfo=None) if created_at.tzinfo else created_at
            return ca >= today_start_utc

        # Keep orders no longer reported by gateway and clean up previous-day orders (Disabled deletion)
        for ord_id, order in existing_orders.items():
            if ord_id not in gateway_order_ids:
                # Disabled: Delete previous-day orders and stale gateway orders
                # Instead, we just append today's local orders to db_orders
                if _is_today(order.created_at):
                    db_orders.append(order)

        if any_changed:
            await db.commit()

        # Filter to only include today's orders in the response
        db_orders = [o for o in db_orders if _is_today(o.created_at)]

        # Sort the orders so latest is first
        db_orders.sort(
            key=lambda o: (o.created_at.replace(tzinfo=None) if o.created_at and o.created_at.tzinfo else o.created_at) or datetime(2000, 1, 1), reverse=True
        )

        # Bulk fetch latest prices for today's orders to populate cache (especially when market is closed)
        is_zerodha = (broker.broker_name.upper() == "ZERODHA")
        is_zebu = (broker.broker_name.upper() == "ZEBU")
        symbols_info = []
        for o in db_orders:
            sec_id = getattr(o, "security_id", "") or ""
            if not sec_id:
                if is_zerodha:
                    sec_id = await BrokerGateway.resolve_zerodha_instrument_token(o.symbol)
                elif is_zebu:
                    _, sec_id = await BrokerGateway.resolve_zebu_symbol_and_token(
                        o.symbol, o.exchange, broker.access_token or "", broker.client_id, db
                    )
            if sec_id:
                symbols_info.append((sec_id, o.exchange, o.symbol))
        if symbols_info:
            try:
                await BrokerGateway.bulk_fetch_prices(
                    broker_name=broker.broker_name,
                    client_id=broker.client_id,
                    access_token=broker.access_token,
                    symbols_info=symbols_info,
                    bind_ip=broker.bind_ip
                )
            except Exception as bf_err:
                print(f"[GET_ORDERS] Error bulk fetching prices: {bf_err}")

        orders_res_list = []
        for o in db_orders:
            sec_id = getattr(o, "security_id", "") or ""
            ltp = await resolve_latest_price_from_cache(
                o.symbol, sec_id, o.exchange, o.price or 0.0
            )
            orders_res_list.append(
                {
                    "id": o.id,
                    "symbol": o.symbol,
                    "exchange": o.exchange,
                    "product": o.product,
                    "type": o.type,
                    "qty": o.qty,
                    "price": o.price,
                    "ltp": ltp,
                    "status": o.status,
                    "time": o.time,
                    "message": o.message or "",
                    "security_id": sec_id,
                    "order_type": getattr(o, "order_type", "") or "",
                    "filled_qty": getattr(o, "filled_qty", 0) or 0,
                    "remaining_qty": getattr(o, "remaining_qty", 0) or 0,
                    "traded_price": getattr(o, "traded_price", 0.0) or 0.0,
                    "trigger_price": getattr(o, "trigger_price", 0.0) or 0.0,
                }
            )

        return {
            "success": True,
            "orders": orders_res_list,
        }
    except HTTPException as e:
        raise e
    except BrokerGatewayException as e:
        log_trading_error("get_orders", broker, e)
        raise HTTPException(status_code=e.status_code, detail=e.message)
    except Exception as e:
        log_trading_error("get_orders", broker, e)
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/order")
async def route_order(
    payload: OrderPayload,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Intercept order placement if paper trading mode is active
    if payload.is_paper:
        try:
            from app.services.paper_trading_service import PaperTradingService
            uid = str(current_user.id)
            paper_payload = {
                "symbol": payload.trading_symbol,
                "side": payload.transaction_type,
                "qty": payload.quantity,
                "price": payload.price,
                "order_type": payload.order_type,
                "sl_trigger": payload.trigger_price,
                "security_id": "",
                "sl": payload.sl,
                "target": payload.target,
                "tsl": payload.tsl,
                "sl_limit": payload.sl_limit,
                "sl_value": payload.sl_value,
                "is_rat": payload.is_rat,
                "product_type": payload.product or "MARGIN",
            }
            res = await PaperTradingService.place_order(
                user_id=uid,
                current_user_db_id=uid,
                payload=paper_payload,
                db=db
            )
            if not res.get("success", False):
                return {
                    "success": False,
                    "message": res.get("message") or res.get("error_type") or "Failed to place paper order."
                }
            return {
                "success": True,
                "result": {
                    "success": True,
                    "broker": "PAPER_TRADING",
                    "client_id": "SANDBOX",
                    "broker_order_id": res.get("order", {}).get("id", ""),
                    "status": res.get("order", {}).get("status", "COMPLETE"),
                    "message": "Paper order placed successfully."
                }
            }
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Paper order failed: {str(e)}")

    if payload.order_type and payload.order_type.upper() == "ENTRY-ZONE":
        if not payload.entry_zone or payload.entry_zone.strip() == "%":
            raise HTTPException(
                status_code=400,
                detail="Order execution failed: Entry Zone must be selected for ENTRY-ZONE orders.",
            )

    if payload.is_rat:
        now_utc = datetime.now(timezone.utc)
        ist_offset = timedelta(hours=5, minutes=30)
        now_ist = now_utc + ist_offset
        today_start_ist = now_ist.replace(hour=0, minute=0, second=0, microsecond=0)
        today_start_utc = (today_start_ist - ist_offset).replace(tzinfo=None)

        rat_result = await db.execute(
            select(Order).filter(
                Order.user_id == current_user.id,
                Order.created_at >= today_start_utc,
                Order.product.like("%(RAT)%"),
                Order.status.in_(["COMPLETE", "PENDING", "OPEN", "SUBMITTED", "TRIGGER_PENDING"])
            )
        )
        rat_orders_today = rat_result.scalars().all()
        if len(rat_orders_today) >= 2:
            raise HTTPException(
                status_code=400,
                detail="RAT order limit reached: Maximum 2 RAT trades allowed per day.",
            )

    result = await db.execute(
        select(Broker).filter(
            Broker.id == payload.broker_id, Broker.user_id == current_user.id
        )
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(status_code=404, detail="Broker configuration not found.")

    try:
        from app.core.monitoring import ORDERS_RECEIVED_TOTAL, PROMETHEUS_AVAILABLE
        from app.core.config import settings
        if settings.ENABLE_PROMETHEUS and PROMETHEUS_AVAILABLE and ORDERS_RECEIVED_TOTAL:
            ORDERS_RECEIVED_TOTAL.inc()
    except Exception:
        pass

    from app.core.http_client import bind_outgoing_ip
    with bind_outgoing_ip(broker.bind_ip):
        order_data = {
            "trading_symbol": payload.trading_symbol,
            "exchange": payload.exchange,
            "transaction_type": payload.transaction_type,
            "order_type": payload.order_type,
            "quantity": payload.quantity,
            "price": payload.price,
            "trigger_price": payload.trigger_price,
            "entry_zone": payload.entry_zone,
            "product": payload.product,
            "security_id": payload.security_id,
            "expiry": payload.expiry,
        }

        try:
            session_valid = await BrokerGateway.validate_session(
                broker.broker_name.upper(), broker.client_id, broker.access_token or ""
            )

            if not session_valid:
                raise HTTPException(
                    status_code=400,
                    detail="Invalid or expired broker session. Please reconnect your live broker token.",
                )

            # Route execution to gateway
            exec_result = await BrokerGateway.execute_order(
                broker_name=broker.broker_name.upper(),
                client_id=broker.client_id,
                access_token=broker.access_token or "",
                order_data=order_data,
            )

            if not exec_result or not exec_result.get("success", False):
                msg_str = exec_result.get("message", "Order execution failed.") if exec_result else "Order execution failed."
                if any(x in msg_str.upper() for x in ["RMS", "MARGIN"]):
                    try:
                        from app.core.monitoring import RMS_REJECTIONS_TOTAL, PROMETHEUS_AVAILABLE
                        if settings.ENABLE_PROMETHEUS and PROMETHEUS_AVAILABLE and RMS_REJECTIONS_TOTAL:
                            RMS_REJECTIONS_TOTAL.inc()
                    except Exception:
                        pass
                raise BrokerGatewayException(
                    message=msg_str,
                    status_code=400
                )

            # Save Order to DB synchronously to prevent frontend race conditions during polling
            time_str = datetime.now(timezone(timedelta(hours=5, minutes=30))).strftime("%I:%M:%S %p")
            resolved_sym = exec_result.get("trading_symbol", payload.trading_symbol)
            display_product = payload.product or "MARGIN"
            if payload.is_rat:
                display_product = f"{display_product} (RAT)"
            elif payload.order_type == "ENTRY-ZONE":
                display_product = f"{display_product} (EZ)"

            await persist_order_background(
                user_id=current_user.id,
                broker_id=broker.id,
                symbol=resolved_sym,
                exchange=payload.exchange,
                transaction_type=payload.transaction_type,
                qty=payload.quantity,
                price=payload.price,
                status=exec_result.get("status", "COMPLETE"),
                time_str=time_str,
                message=exec_result.get("message", ""),
                order_id=exec_result.get("broker_order_id"),
                security_id=exec_result.get("security_id", ""),
                order_type=payload.order_type,
                filled_qty=0,
                remaining_qty=payload.quantity,
                traded_price=0.0,
                trigger_price=payload.trigger_price,
                product=display_product,
            )

            return {"success": True, "result": exec_result}
        except BrokerGatewayException as e:
            if any(x in str(e.message).upper() for x in ["RMS", "MARGIN"]):
                try:
                    from app.core.monitoring import RMS_REJECTIONS_TOTAL, PROMETHEUS_AVAILABLE
                    if settings.ENABLE_PROMETHEUS and PROMETHEUS_AVAILABLE and RMS_REJECTIONS_TOTAL:
                        RMS_REJECTIONS_TOTAL.inc()
                except Exception:
                    pass
            time_str = datetime.now(timezone(timedelta(hours=5, minutes=30))).strftime("%I:%M:%S %p")
            resolved_sym = payload.trading_symbol
            try:
                if broker.broker_name.upper() == "ZERODHA":
                    from app.services.zerodha_instruments import ZerodhaInstrumentManager
                    token, _, resolved_trading_symbol = await ZerodhaInstrumentManager.resolve_symbol_to_token_and_lot(payload.trading_symbol)
                    sec_id = str(token) if token else ""
                    if resolved_trading_symbol:
                        resolved_sym = resolved_trading_symbol
                elif broker.broker_name.upper() == "ZEBU":
                    async with async_session_maker() as session:
                        resolved_sym, sec_id = await BrokerGateway.resolve_zebu_symbol_and_token(
                            payload.trading_symbol, payload.exchange, broker.access_token or "", broker.client_id, session
                        )
                else:
                    sec_id = await BrokerGateway.resolve_dhan_security_id(
                        payload.trading_symbol, broker.access_token or "", broker.client_id
                    )
                    if sec_id:
                        from app.db.models import get_instrument_model
                        Instrument = get_instrument_model(broker.broker_name)
                        async with async_session_maker() as session:
                            res_inst = await session.execute(
                                select(Instrument).filter(Instrument.security_id == sec_id).limit(1)
                            )
                            inst = res_inst.scalar_one_or_none()
                            if inst:
                                resolved_sym = inst.trading_symbol
            except Exception:
                pass

            await persist_order_background(
                user_id=current_user.id,
                broker_id=broker.id,
                symbol=resolved_sym,
                exchange=payload.exchange,
                transaction_type=payload.transaction_type,
                qty=payload.quantity,
                price=payload.price,
                status="REJECTED",
                time_str=time_str,
                message=e.message,
                security_id=str(sec_id) if 'sec_id' in locals() and sec_id else "",
                order_type=payload.order_type,
                filled_qty=0,
                remaining_qty=payload.quantity,
                traded_price=0.0,
                trigger_price=payload.trigger_price,
                product=payload.product or "MARGIN",
            )
            raise HTTPException(status_code=e.status_code, detail=e.message)
        except Exception as e:
            if any(x in str(e).upper() for x in ["RMS", "MARGIN"]):
                try:
                    from app.core.monitoring import RMS_REJECTIONS_TOTAL, PROMETHEUS_AVAILABLE
                    if settings.ENABLE_PROMETHEUS and PROMETHEUS_AVAILABLE and RMS_REJECTIONS_TOTAL:
                        RMS_REJECTIONS_TOTAL.inc()
                except Exception:
                    pass
            time_str = datetime.now(timezone(timedelta(hours=5, minutes=30))).strftime("%I:%M:%S %p")
            log_trading_error("route_order", broker, e)
            resolved_sym = payload.trading_symbol
            sec_id = None
            try:
                if broker.broker_name.upper() == "ZERODHA":
                    from app.services.zerodha_instruments import ZerodhaInstrumentManager
                    token, _, resolved_trading_symbol = await ZerodhaInstrumentManager.resolve_symbol_to_token_and_lot(payload.trading_symbol)
                    sec_id = str(token) if token else ""
                    if resolved_trading_symbol:
                        resolved_sym = resolved_trading_symbol
                elif broker.broker_name.upper() == "ZEBU":
                    async with async_session_maker() as session:
                        resolved_sym, sec_id = await BrokerGateway.resolve_zebu_symbol_and_token(
                            payload.trading_symbol, payload.exchange, broker.access_token or "", broker.client_id, session
                        )
                else:
                    sec_id = await BrokerGateway.resolve_dhan_security_id(
                        payload.trading_symbol, broker.access_token or "", broker.client_id
                    )
                    if sec_id:
                        from app.db.models import get_instrument_model
                        Instrument = get_instrument_model(broker.broker_name)
                        async with async_session_maker() as session:
                            res_inst = await session.execute(
                                select(Instrument).filter(Instrument.security_id == sec_id).limit(1)
                            )
                            inst = res_inst.scalar_one_or_none()
                            if inst:
                                resolved_sym = inst.trading_symbol
            except Exception:
                pass

            await persist_order_background(
                user_id=current_user.id,
                broker_id=broker.id,
                symbol=resolved_sym,
                exchange=payload.exchange,
                transaction_type=payload.transaction_type,
                qty=payload.quantity,
                price=payload.price,
                status="REJECTED",
                time_str=time_str,
                message=f"Order execution failed: {str(e)}",
                security_id=str(sec_id) if sec_id else "",
                order_type=payload.order_type,
                filled_qty=0,
                remaining_qty=payload.quantity,
                traded_price=0.0,
                trigger_price=payload.trigger_price,
                product=payload.product or "MARGIN",
            )
            raise HTTPException(status_code=400, detail=f"Order execution failed: {str(e)}")


@router.post("/orders/cancel-all")
async def cancel_all_orders(
    broker_id: str,
    is_paper: bool = False,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Intercept cancel-all orders request if paper trading mode is active
    if is_paper:
        try:
            from app.services.paper_trading_service import PaperTradingService
            uid = str(current_user.id)
            res = await PaperTradingService.cancel_all_orders(uid, uid, db)
            return res
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Paper cancel-all failed: {str(e)}")
    try:
        from app.core.monitoring import set_kill_switch_active
        set_kill_switch_active(True)
    except Exception:
        pass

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

    # Invalidate cache
    BrokerGateway.clear_cache(broker.client_id)

    # Fetch all pending/submitted orders from database
    orders_result = await db.execute(
        select(Order).filter(
            Order.user_id == current_user.id,
            Order.broker_id == broker_id,
            or_(Order.status == "PENDING", Order.status == "SUBMITTED"),
        )
    )
    pending_orders = orders_result.scalars().all()

    # Cancel each order on the broker concurrently to improve performance and avoid timeouts
    async def cancel_single(order_id):
        try:
            from app.core.http_client import bind_outgoing_ip
            with bind_outgoing_ip(broker.bind_ip):
                await BrokerGateway.cancel_order(
                    broker_name=broker.broker_name.upper(),
                    client_id=broker.client_id,
                    access_token=broker.access_token or "",
                    order_id=order_id,
                )
            return order_id, True, None
        except Exception as ex:
            return order_id, False, ex

    tasks = [cancel_single(order.id) for order in pending_orders]
    from app.core.http_client import bind_outgoing_ip
    with bind_outgoing_ip(broker.bind_ip):
        gather_results = await asyncio.gather(*tasks)

    # Map the gathered results back to the database models
    results_map = {res[0]: (res[1], res[2]) for res in gather_results}
    cancelled_count = 0

    for order in pending_orders:
        success, err = results_map.get(order.id, (False, None))
        if success:
            order.status = "CANCELLED"
            order.message = "Cancelled via Cancel All Orders request"
            cancelled_count += 1
        else:
            print(f"[CANCEL_ALL] Failed to cancel order {order.id} on broker: {err}")
            # If it failed because it was already cancelled or filled, still set local status
            order.status = "CANCELLED"

    await db.commit()
    return {"success": True, "message": f"Successfully cancelled {cancelled_count} pending orders."}


@router.post("/orders/{order_id}/cancel")
async def cancel_single_order(
    order_id: str,
    broker_id: str,
    is_paper: bool = False,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Intercept cancel single order request if paper trading mode is active
    if is_paper:
        try:
            from app.services.paper_trading_service import PaperTradingService
            uid = str(current_user.id)
            res = await PaperTradingService.cancel_order(
                user_id=uid,
                current_user_db_id=uid,
                order_id=order_id,
                db=db
            )
            return res
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Paper cancel-order failed: {str(e)}")
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(status_code=404, detail="Broker configuration not found.")

    try:
        from app.core.http_client import bind_outgoing_ip
        with bind_outgoing_ip(broker.bind_ip):
            await BrokerGateway.cancel_order(
                broker_name=broker.broker_name.upper(),
                client_id=broker.client_id,
                access_token=broker.access_token or "",
                order_id=order_id,
            )

        order_res = await db.execute(
            select(Order).filter(
                Order.id == order_id,
                Order.user_id == current_user.id,
            )
        )
        db_order = order_res.scalars().first()
        if db_order:
            db_order.status = "CANCELLED"
            await db.commit()

        return {"success": True, "message": f"Order {order_id} cancelled successfully."}
    except BrokerGatewayException as e:
        raise HTTPException(status_code=e.status_code, detail=e.message)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/basket-orders")
async def get_basket_orders(
    db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)
):
    result = await db.execute(
        select(BasketOrder).filter(BasketOrder.user_id == current_user.id)
    )
    baskets = result.scalars().all()
    return {
        "success": True,
        "baskets": [
            {
                "id": b.id,
                "name": b.name,
                "orders": b.orders,
                "created_at": f"{b.created_at.isoformat()}Z" if b.created_at else None,
            }
            for b in baskets
        ],
    }


@router.post("/basket-orders")
async def create_basket_order(
    payload: BasketOrderPayload,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    basket = BasketOrder(
        user_id=current_user.id, name=payload.name, orders=payload.orders
    )
    db.add(basket)
    await db.commit()
    await db.refresh(basket)
    return {
        "success": True,
        "basket": {
            "id": basket.id,
            "name": basket.name,
            "orders": basket.orders,
            "created_at": f"{basket.created_at.isoformat()}Z" if basket.created_at else None,
        },
    }


@router.delete("/basket-orders/{id}")
async def delete_basket_order(
    id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    await db.execute(
        delete(BasketOrder).filter(
            BasketOrder.id == id, BasketOrder.user_id == current_user.id
        )
    )
    await db.commit()
    return {"success": True, "message": "Basket order deleted successfully."}


@router.post("/basket-orders/{id}/execute")
async def execute_basket_order(
    id: str,
    payload: BasketExecutePayload,
    is_paper: bool = False,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if is_paper or getattr(payload, "is_paper", False):
        from app.services.paper_trading_service import PaperTradingService
        uid = str(current_user.id)
        return await PaperTradingService.execute_basket_orders(
            user_id=uid,
            current_user_db_id=uid,
            basket_id=id,
            db=db
        )

    basket_result = await db.execute(
        select(BasketOrder).filter(
            BasketOrder.id == id, BasketOrder.user_id == current_user.id
        )
    )
    basket = basket_result.scalars().first()
    if not basket:
        raise HTTPException(status_code=404, detail="Basket order not found.")


    broker_result = await db.execute(
        select(Broker).filter(
            Broker.id == payload.broker_id, Broker.user_id == current_user.id
        )
    )
    broker = broker_result.scalars().first()
    if not broker:
        raise HTTPException(status_code=404, detail="Broker configuration not found.")

    time_str = datetime.now(timezone(timedelta(hours=5, minutes=30))).strftime("%I:%M:%S %p")

    executed_count = 0
    for order_info in basket.orders:
        symbol = order_info.get("symbol")
        qty = int(order_info.get("qty", 10))
        transaction_type = order_info.get("type", "BUY")

        exec_payload = {
            "trading_symbol": symbol,
            "exchange": "NSE",
            "transaction_type": transaction_type,
            "order_type": "MARKET",
            "quantity": qty,
            "price": 100.0,
            "trigger_price": 0.0,
        }

        from app.core.http_client import bind_outgoing_ip
        with bind_outgoing_ip(broker.bind_ip):
            await BrokerGateway.execute_order(
                broker_name=broker.broker_name.upper(),
                client_id=broker.client_id,
                access_token=broker.access_token or "",
                order_data=exec_payload,
            )

        db_order = Order(
            user_id=current_user.id,
            broker_id=broker.id,
            symbol=symbol,
            exchange="NSE",
            product="MARGIN",
            type=transaction_type,
            qty=qty,
            price=100.0,
            status="COMPLETE",
            time=time_str,
            order_type="MARKET",
            filled_qty=qty,
            remaining_qty=0,
            traded_price=100.0,
            trigger_price=0.0,
        )
        db.add(db_order)

        pos_result = await db.execute(
            select(Position).filter(
                Position.user_id == current_user.id,
                Position.broker_id == broker.id,
                Position.symbol == symbol,
                Position.type == transaction_type,
            )
        )
        existing_pos = pos_result.scalars().first()

        if existing_pos:
            total_qty = existing_pos.qty + qty
            avg_price = (
                (existing_pos.avg_price * existing_pos.qty) + (100.0 * qty)
            ) / total_qty
            existing_pos.qty = total_qty
            existing_pos.avg_price = avg_price
            existing_pos.current_price = 100.0
            if transaction_type == "BUY":
                existing_pos.buy_qty = (existing_pos.buy_qty or 0) + qty
                existing_pos.buy_avg = (
                    (existing_pos.buy_avg or 0.0) * ((existing_pos.buy_qty or 0) - qty)
                    + (100.0 * qty)
                ) / existing_pos.buy_qty
            else:
                existing_pos.sell_qty = (existing_pos.sell_qty or 0) + qty
                existing_pos.sell_avg = (
                    (existing_pos.sell_avg or 0.0)
                    * ((existing_pos.sell_qty or 0) - qty)
                    + (100.0 * qty)
                ) / existing_pos.sell_qty
        else:
            new_pos = Position(
                user_id=current_user.id,
                broker_id=broker.id,
                symbol=symbol,
                exchange="NSE",
                type=transaction_type,
                qty=qty,
                avg_price=100.0,
                current_price=100.0,
                pnl=0.0,
                buy_qty=qty if transaction_type == "BUY" else 0,
                sell_qty=qty if transaction_type == "SELL" else 0,
                buy_avg=100.0 if transaction_type == "BUY" else 0.0,
                sell_avg=100.0 if transaction_type == "SELL" else 0.0,
            )
            db.add(new_pos)

        executed_count += 1

    await db.commit()
    return {
        "success": True,
        "message": f"Successfully executed {executed_count} legs from basket: {basket.name}",
    }
@router.get("/history")
async def get_trade_history(
    mode: str = "all",
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Retrieve database order history filtered by mode (all, paper, real, auto)."""
    import logging
    logger = logging.getLogger("app.api.v1.trading.orders")
    try:
        history_list = []
        uid_str = str(current_user.id)
        
        # 1. Fetch Paper Trades if mode is 'all' or 'paper'
        if mode in ("all", "paper"):
            try:
                from app.services.paper_trading_service import PaperTradingService
                paper_orders = await PaperTradingService.get_orders(uid_str, db)
                for o in paper_orders:
                    c_at = o.get("created_at")
                    c_at_str = c_at.isoformat() if hasattr(c_at, "isoformat") else str(c_at)
                    
                    history_list.append({
                        "id": o.get("id"),
                        "symbol": o.get("symbol"),
                        "exchange": o.get("exchange", "NSE"),
                        "product": o.get("product", "MARGIN"),
                        "type": o.get("type"),
                        "qty": o.get("qty", 0),
                        "price": o.get("price", 0.0),
                        "status": o.get("status", "COMPLETE"),
                        "time": o.get("time"),
                        "message": o.get("message", "Paper Trade Order"),
                        "security_id": o.get("security_id"),
                        "order_type": o.get("order_type", "MARKET"),
                        "filled_qty": o.get("filled_qty", 0),
                        "traded_price": o.get("traded_price", 0.0),
                        "created_at": c_at_str,
                        "mode": "paper"
                    })
            except Exception as e:
                logger.warning(f"Could not load paper orders: {e}")

        # 2. Fetch Database Trades (real/auto) if mode is 'all', 'real', or 'auto'
        if mode in ("all", "real", "auto"):
            result = await db.execute(
                select(Order)
                .filter(Order.user_id == uid_str)
                .order_by(Order.created_at.desc())
            )
            db_orders = result.scalars().all()
            
            for o in db_orders:
                is_auto = o.message and "Auto-strategy" in o.message
                
                if mode == "real" and is_auto:
                    continue
                if mode == "auto" and not is_auto:
                    continue
                    
                history_list.append({
                    "id": o.id,
                    "symbol": o.symbol,
                    "exchange": o.exchange,
                    "product": o.product,
                    "type": o.type,
                    "qty": o.qty,
                    "price": o.price,
                    "status": o.status,
                    "time": o.time,
                    "message": o.message,
                    "security_id": o.security_id,
                    "order_type": o.order_type,
                    "filled_qty": o.filled_qty,
                    "traded_price": o.traded_price,
                    "created_at": o.created_at.isoformat() if o.created_at else None,
                    "mode": "auto" if is_auto else "real"
                })
        
        # Sort combined history list by created_at desc
        history_list.sort(key=lambda x: x.get("created_at") or "", reverse=True)
            
        return {
            "success": True,
            "data": history_list
        }
    except Exception as e:
        logger.error(f"Error fetching trade history: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to load trade history: {str(e)}")


# ── Nifty Straddle XD Strategy Trigger ──────────────────────────────────────

_running_straddle_task: Optional[asyncio.Task] = None


async def _persist_auto_trade(
    user_id: str,
    broker_id: str,
    status: str,
    message: str,
    symbol: str = "NIFTY-STRADDLE",
    transaction_type: str = "BUY",
    qty: int = 0,
    price: float = 0.0,
    trade_mode: str = "LIVE",
):
    """Persist an auto-trade event to both the orders table and the dedicated auto_trades table."""
    ist = timezone(timedelta(hours=5, minutes=30))
    time_str = datetime.now(ist).strftime("%I:%M:%S %p")
    mode_tag = " (Paper)" if trade_mode == "PAPER" else ""

    # 1. Write to the existing orders table (for backwards compatibility)
    await persist_order_background(
        user_id=user_id,
        broker_id=broker_id,
        symbol=symbol,
        exchange="NSE",
        transaction_type=transaction_type,
        qty=qty,
        price=price,
        status=status,
        time_str=time_str,
        message=f"Auto-strategy Straddle{mode_tag}: {message}",
        order_type="ENTRY-ZONE",
        product="INTRADAY (EZ)",
    )

    # 2. Write to the dedicated auto_trades table
    async with async_session_maker() as session:
        try:
            auto_trade = AutoTrade(
                user_id=user_id,
                broker_id=broker_id or None,
                strategy_name="Nifty Straddle",
                symbol=symbol,
                exchange="NSE",
                transaction_type=transaction_type,
                order_type="ENTRY-ZONE",
                product="INTRADAY (EZ)",
                qty=qty,
                price=price,
                status=status,
                message=message,
                time=time_str,
                trade_mode=trade_mode,
            )
            session.add(auto_trade)
            await session.commit()
        except Exception:
            await session.rollback()


@router.post("/execute-xd")
async def execute_xd_strategy(
    is_paper: bool = False,
    force: bool = False,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Launch the Nifty Straddle strategy after pre-flight validation."""
    import logging
    logger = logging.getLogger("app.api.v1.trading.orders")

    trade_mode = "PAPER" if is_paper else "LIVE"
    mode_label = "Paper" if is_paper else "Live"

    global _running_straddle_task

    # Guard: prevent duplicate runs
    if _running_straddle_task is not None and not _running_straddle_task.done():
        return {
            "success": False,
            "message": "Nifty Straddle strategy is already running. Please wait for it to complete.",
        }

    # ── Pre-flight check: Already executed today ──
    from sqlalchemy import and_
    from zoneinfo import ZoneInfo
    from datetime import time

    ist = ZoneInfo("Asia/Kolkata")
    now_ist = datetime.now(ist)
    today_start = datetime.combine(now_ist.date(), time.min, tzinfo=ist)
    today_end = datetime.combine(now_ist.date(), time.max, tzinfo=ist)

    today_start_utc = today_start.astimezone(timezone.utc).replace(tzinfo=None)
    today_end_utc = today_end.astimezone(timezone.utc).replace(tzinfo=None)

    # Check for completed BUY orders with order_type "ENTRY-ZONE" today
    stmt = select(Order).filter(
        and_(
            Order.user_id == current_user.id,
            Order.order_type == "ENTRY-ZONE",
            Order.type == "BUY",
            Order.status == "COMPLETE",
            Order.created_at >= today_start_utc,
            Order.created_at <= today_end_utc
        )
    )
    res = await db.execute(stmt)
    existing_orders = res.scalars().all()

    # Differentiate paper vs live based on "(Paper)" in order message
    already_executed = False
    for order in existing_orders:
        msg = order.message or ""
        is_order_paper = "(Paper)" in msg
        if is_order_paper == is_paper:
            already_executed = True
            break

    if not force and already_executed:
        reason = f"A Nifty Straddle {mode_label} trade has already been executed today. Strategy can only execute once per day."
        await _persist_auto_trade(current_user.id, "", "REJECTED", reason, trade_mode=trade_mode)
        return {
            "success": False,
            "message": reason,
        }

    # ── Pre-flight check 1: Market hours ──
    from strategies.nifty_straddle import is_market_hours, get_active_broker_and_user, verify_capital, run_strategy

    if not is_paper and not is_market_hours():
        now_ist = datetime.now(timezone(timedelta(hours=5, minutes=30)))
        reason = f"Market is closed ({now_ist.strftime('%I:%M %p')} IST). Strategy requires 9:15 AM – 3:30 PM IST."
        await _persist_auto_trade(current_user.id, "", "REJECTED", reason, trade_mode=trade_mode)
        return {
            "success": False,
            "message": reason,
        }

    # ── Pre-flight check 2: Active broker & session ──
    try:
        broker_data = await get_active_broker_and_user()
    except ValueError as e:
        reason = str(e)
        await _persist_auto_trade(current_user.id, "", "REJECTED", reason, trade_mode=trade_mode)
        return {
            "success": False,
            "message": reason,
        }

    # Skip broker session validation for paper trading
    if not is_paper:
        session_valid = await BrokerGateway.validate_session(
            broker_name=broker_data["broker_name"],
            client_id=broker_data["client_id"],
            access_token=broker_data["access_token"],
        )
        if not session_valid:
            reason = "Broker session is invalid or expired. Please reconnect your broker token."
            await _persist_auto_trade(current_user.id, broker_data["broker_id"], "REJECTED", reason, trade_mode=trade_mode)
            return {
                "success": False,
                "message": reason,
            }

    # ── Pre-flight check 3: Capital ──
    try:
        capital = await verify_capital(broker_data)
    except ValueError as e:
        if is_paper:
            capital = 100000.0
            logger.info(f"Paper mode — using default capital: Rs.{capital:.2f}")
        else:
            reason = str(e)
            await _persist_auto_trade(current_user.id, broker_data["broker_id"], "REJECTED", reason, trade_mode=trade_mode)
            return {
                "success": False,
                "message": reason,
            }

    # ── All checks passed – persist STARTED and launch strategy ──
    await _persist_auto_trade(
        current_user.id, broker_data["broker_id"], "STARTED",
        f"Strategy launched ({mode_label}) with Rs.{capital:,.2f} capital.",
        trade_mode=trade_mode,
    )

    async def _run_wrapper():
        try:
            await run_strategy(override_capital=capital, is_paper=is_paper, force_run=force)
        except Exception as exc:
            logger.error(f"Nifty Straddle strategy error: {exc}", exc_info=True)
            await _persist_auto_trade(
                current_user.id, broker_data["broker_id"], "FAILED", str(exc),
                trade_mode=trade_mode,
            )

    _running_straddle_task = asyncio.create_task(_run_wrapper())
    logger.info(f"Nifty Straddle strategy ({mode_label}) started by user {current_user.id} with capital Rs.{capital:.2f}")

    return {
        "success": True,
        "message": f"Nifty Straddle strategy ({mode_label}) started with Rs.{capital:,.2f} capital.",
    }


@router.post("/deactivate-xd")
async def deactivate_xd_strategy(
    current_user: User = Depends(get_current_user),
):
    """Deactivate (cancel) the running Nifty Straddle strategy."""
    import logging
    logger = logging.getLogger("app.api.v1.trading.orders")

    global _running_straddle_task

    if _running_straddle_task is not None and not _running_straddle_task.done():
        logger.info(f"Deactivating Nifty Straddle strategy task for user {current_user.id}...")
        _running_straddle_task.cancel()
        try:
            await _running_straddle_task
        except asyncio.CancelledError:
            logger.info("Nifty Straddle strategy task successfully cancelled.")
        except Exception as e:
            logger.error(f"Error while cancelling Nifty Straddle strategy task: {e}")
        
        _running_straddle_task = None
        return {
            "success": True,
            "message": "Nifty Straddle strategy has been deactivated.",
        }
    
    return {
        "success": False,
        "message": "No running Nifty Straddle strategy found.",
    }



@router.get("/auto-trades")
async def get_auto_trades(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Retrieve all auto-trade records for the current user from the auto_trades table."""
    try:
        result = await db.execute(
            select(AutoTrade)
            .filter(AutoTrade.user_id == current_user.id)
            .order_by(AutoTrade.created_at.desc())
        )
        records = result.scalars().all()

        return {
            "success": True,
            "data": [
                {
                    "id": r.id,
                    "strategy_name": r.strategy_name,
                    "symbol": r.symbol,
                    "exchange": r.exchange,
                    "type": r.transaction_type,
                    "order_type": r.order_type,
                    "product": r.product,
                    "qty": r.qty,
                    "price": r.price,
                    "status": r.status,
                    "message": r.message,
                    "time": r.time,
                    "trade_mode": r.trade_mode,
                    "created_at": r.created_at.isoformat() if r.created_at else None,
                }
                for r in records
            ],
        }
    except Exception as e:
        import logging
        logging.getLogger("app.api.v1.trading.orders").error(f"Error fetching auto trades: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch auto trades: {str(e)}")
