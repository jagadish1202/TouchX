from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import List, Dict, Any
from datetime import datetime, timezone
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import delete, or_

from app.services.broker_gateway import BrokerGateway, BrokerGatewayException
from app.db.session import get_db, async_session_maker
from app.api.deps import get_current_user
from app.db.models import User, Broker, Order, Position, Holding, Fund, BasketOrder
import asyncio
from app.services.redis_service import RedisService

router = APIRouter()


# --- Pydantic API Models ---
class OrderPayload(BaseModel):
    broker_id: str
    trading_symbol: str
    exchange: str
    transaction_type: str  # BUY, SELL
    order_type: str  # MARKET, LIMIT, SL, SL-M
    quantity: int
    price: float = 0.0
    trigger_price: float = 0.0


class BasketOrderPayload(BaseModel):
    name: str
    orders: List[Dict[str, Any]]


class BasketExecutePayload(BaseModel):
    broker_id: str


@router.get("/funds")
async def get_funds(
    broker_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(status_code=404, detail="Broker configuration not found.")

    try:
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
    except BrokerGatewayException as e:
        raise HTTPException(status_code=e.status_code, detail=e.message)


async def resolve_latest_price_from_redis(
    symbol: str, security_id: str, default_price: float
) -> float:
    # 1. Try resolving by security_id
    if security_id:
        tick = await RedisService.get_cached_tick(security_id)
        if tick and "last_price" in tick:
            return float(tick["last_price"])

    # 2. Try resolving by symbol name
    if symbol:
        tick = await RedisService.get_cached_tick(symbol)
        if tick and "last_price" in tick:
            return float(tick["last_price"])

    return default_price


@router.get("/positions")
async def get_positions(
    broker_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(status_code=404, detail="Broker configuration not found.")

    try:
        session_valid = await BrokerGateway.validate_session(
            broker.broker_name.upper(), broker.client_id, broker.access_token or ""
        )

        if not session_valid:
            raise HTTPException(
                status_code=400,
                detail="Invalid or expired broker session. Please reconnect your live broker token.",
            )

        gateway_positions = await BrokerGateway.fetch_positions(
            broker.broker_name.upper(), broker.client_id, broker.access_token or ""
        )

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

        for gp in gateway_positions:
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
                ):
                    pos.exchange = gp["exchange"]
                    pos.type = gp["type"]
                    pos.qty = gp["qty"]
                    pos.avg_price = gp["avg_price"]
                    pos.current_price = gp["avg_price"]  # safe default in DB
                    pos.pnl = 0.0  # safe default in DB
                    pos.realized_pnl = 0.0  # safe default in DB
                    pos.unrealized_pnl = 0.0  # safe default in DB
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
                    current_price=gp["avg_price"],  # safe default in DB
                    pnl=0.0,  # safe default in DB
                    realized_pnl=0.0,  # safe default in DB
                    unrealized_pnl=0.0,  # safe default in DB
                    buy_qty=gp.get("buy_qty", 0),
                    sell_qty=gp.get("sell_qty", 0),
                    buy_avg=gp.get("buy_avg", 0.0),
                    sell_avg=gp.get("sell_avg", 0.0),
                    product=prod,
                )
                db.add(pos)
                any_changed = True
            db_positions.append(pos)

        # Remove positions no longer reported by gateway
        for key, pos in existing_positions.items():
            if key not in gateway_keys:
                await db.delete(pos)
                any_changed = True

        if any_changed:
            await db.commit()

        # Create a mapping of symbol -> gateway data (security_id, multiplier, current_price, pnl)
        sec_id_map = {}
        multiplier_map = {}
        gateway_data_map = {}
        for gp in gateway_positions:
            if "symbol" in gp:
                sec_id_map[gp["symbol"]] = gp.get("security_id", "")
                multiplier_map[gp["symbol"]] = gp.get("multiplier", 1)
                gateway_data_map[gp["symbol"]] = {
                    "current_price": gp.get("current_price", 0.0),
                    "realized_pnl": gp.get("realized_pnl", 0.0),
                    "unrealized_pnl": gp.get("unrealized_pnl", 0.0),
                    "pnl": gp.get("pnl", 0.0),
                }

        # Resolve prices dynamically from Redis and format response
        positions_res = []
        for p in db_positions:
            sec_id = sec_id_map.get(p.symbol, "")
            gw = gateway_data_map.get(p.symbol, {})

            # Use broker's lastPrice as fallback when Redis has no live price
            gw_current_price = gw.get("current_price", 0.0) or 0.0
            redis_fallback = gw_current_price if gw_current_price > 0 else p.avg_price

            current_price = await resolve_latest_price_from_redis(
                p.symbol, sec_id, redis_fallback
            )

            # Compute realized and unrealized P&L in memory using live price
            multiplier = multiplier_map.get(p.symbol, 1)
            buy_qty = (
                p.buy_qty
                if p.buy_qty is not None
                else (p.qty if p.type == "BUY" else 0)
            )
            sell_qty = (
                p.sell_qty
                if p.sell_qty is not None
                else (p.qty if p.type == "SELL" else 0)
            )
            buy_avg = (
                p.buy_avg
                if p.buy_avg is not None
                else (p.avg_price if p.type == "BUY" else 0.0)
            )
            sell_avg = (
                p.sell_avg
                if p.sell_avg is not None
                else (p.avg_price if p.type == "SELL" else 0.0)
            )

            net_qty = buy_qty - sell_qty
            closed_qty = min(buy_qty, sell_qty)

            realized_pnl = 0.0
            if closed_qty > 0 and buy_avg > 0 and sell_avg > 0:
                realized_pnl = (sell_avg - buy_avg) * closed_qty * multiplier

            unrealized_pnl = 0.0
            if net_qty > 0 and buy_avg > 0:
                unrealized_pnl = (current_price - buy_avg) * net_qty * multiplier
            elif net_qty < 0 and sell_avg > 0:
                unrealized_pnl = (sell_avg - current_price) * abs(net_qty) * multiplier

            pnl = realized_pnl + unrealized_pnl

            # If computed P&L is still 0 for open position (e.g. current_price == avg_price
            # because Redis had no live data and broker lastPrice was also not available),
            # fall back to gateway pre-computed values from Dhan API response
            if pnl == 0.0 and net_qty != 0 and gw.get("pnl", 0.0) != 0.0:
                realized_pnl = gw.get("realized_pnl", 0.0)
                unrealized_pnl = gw.get("unrealized_pnl", 0.0)
                pnl = gw.get("pnl", 0.0)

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
                    "dayPnl": pnl,
                    "pnl": pnl,
                    "realizedPnl": realized_pnl,
                    "unrealizedPnl": unrealized_pnl,
                    "securityId": sec_id,
                    "multiplier": multiplier,
                    "buyQty": p.buy_qty,
                    "sellQty": p.sell_qty,
                    "buyAvg": p.buy_avg,
                    "sellAvg": p.sell_avg,
                    "product": p.product or "MARGIN",
                }
            )

        return {
            "success": True,
            "positions": positions_res,
        }
    except BrokerGatewayException as e:
        raise HTTPException(status_code=e.status_code, detail=e.message)


@router.get("/holdings")
async def get_holdings(
    broker_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(status_code=404, detail="Broker configuration not found.")

    try:
        session_valid = await BrokerGateway.validate_session(
            broker.broker_name.upper(), broker.client_id, broker.access_token or ""
        )

        if not session_valid:
            raise HTTPException(
                status_code=400,
                detail="Invalid or expired broker session. Please reconnect your live broker token.",
            )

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
                hold.current_price = gh["avg_price"]  # safe default in DB
                hold.pnl = 0.0  # safe default in DB
            else:
                hold = Holding(
                    user_id=current_user.id,
                    broker_id=broker.id,
                    symbol=sym,
                    exchange=gh["exchange"],
                    qty=gh["qty"],
                    avg_price=gh["avg_price"],
                    current_price=gh["avg_price"],  # safe default in DB
                    pnl=0.0,  # safe default in DB
                )
                db.add(hold)
            db_holdings.append(hold)

        # Remove holdings no longer reported by gateway
        for sym, hold in existing_holdings.items():
            if sym not in gateway_symbols:
                await db.delete(hold)

        await db.commit()

        # Resolve dynamic prices from Redis and format response
        holdings_res = []
        from app.services.broker_gateway import DHAN_SECURITY_ID_CACHE

        for h in db_holdings:
            sec_id = DHAN_SECURITY_ID_CACHE.get(h.symbol.upper(), "")
            if not sec_id:
                scrip_id, segment = BrokerGateway.map_symbol_to_dhan_info(h.symbol)
                sec_id = str(scrip_id)

            current_price = await resolve_latest_price_from_redis(
                h.symbol, sec_id, h.avg_price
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
                    "pnl": pnl,
                }
            )

        return {
            "success": True,
            "holdings": holdings_res,
        }
    except BrokerGatewayException as e:
        raise HTTPException(status_code=e.status_code, detail=e.message)


@router.get("/orders")
async def get_orders(
    broker_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(status_code=404, detail="Broker configuration not found.")

    try:
        session_valid = await BrokerGateway.validate_session(
            broker.broker_name.upper(), broker.client_id, broker.access_token or ""
        )

        if not session_valid:
            raise HTTPException(
                status_code=400,
                detail="Invalid or expired broker session. Please reconnect your live broker token.",
            )

        # Live mode: fetch dynamic orders from BrokerGateway and sync to DB
        gateway_orders = await BrokerGateway.fetch_orders(
            broker.broker_name.upper(), broker.client_id, broker.access_token or ""
        )

        # Efficient delta sync instead of destructive delete + insert
        existing_result = await db.execute(
            select(Order).filter(
                Order.user_id == current_user.id, Order.broker_id == broker.id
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
                ):
                    order.symbol = go["symbol"]
                    order.exchange = go["exchange"]
                    order.product = go["product"]
                    order.type = go["type"]
                    order.qty = go["qty"]
                    order.price = go["price"]
                    order.status = go["status"]
                    order.time = go["time"]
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
                )
                db.add(order)
                any_changed = True
            db_orders.append(order)

        # Remove orders no longer reported by gateway
        for ord_id, order in existing_orders.items():
            if ord_id not in gateway_order_ids:
                await db.delete(order)
                any_changed = True

        if any_changed:
            await db.commit()

        # Sort the orders so latest is first
        db_orders.sort(
            key=lambda o: o.created_at or datetime.now(timezone.utc), reverse=True
        )

        return {
            "success": True,
            "orders": [
                {
                    "id": o.id,
                    "symbol": o.symbol,
                    "exchange": o.exchange,
                    "product": o.product,
                    "type": o.type,
                    "qty": o.qty,
                    "price": o.price,
                    "status": o.status,
                    "time": o.time,
                }
                for o in db_orders
            ],
        }
    except BrokerGatewayException as e:
        raise HTTPException(status_code=e.status_code, detail=e.message)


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
):
    async with async_session_maker() as session:
        try:
            db_order = Order(
                user_id=user_id,
                broker_id=broker_id,
                symbol=symbol,
                exchange=exchange,
                product="MARGIN",
                type=transaction_type,
                qty=qty,
                price=price if price > 0.0 else 100.0,
                status=status,
                time=time_str,
            )
            session.add(db_order)
            await session.commit()
            print(
                f"[BACKGROUND_DB] Successfully saved order {symbol} to database asynchronously."
            )
        except Exception as e:
            await session.rollback()
            print(f"[BACKGROUND_DB] Error writing order to database: {e}")


@router.post("/order")
async def route_order(
    payload: OrderPayload,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Broker).filter(
            Broker.id == payload.broker_id, Broker.user_id == current_user.id
        )
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(status_code=404, detail="Broker configuration not found.")

    order_data = {
        "trading_symbol": payload.trading_symbol,
        "exchange": payload.exchange,
        "transaction_type": payload.transaction_type,
        "order_type": payload.order_type,
        "quantity": payload.quantity,
        "price": payload.price,
        "trigger_price": payload.trigger_price,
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

        # Save Order to DB asynchronously to decouple database disk write times from order receipt times
        time_str = datetime.now().strftime("%I:%M:%S %p")
        asyncio.create_task(
            persist_order_background(
                user_id=current_user.id,
                broker_id=broker.id,
                symbol=payload.trading_symbol,
                exchange=payload.exchange,
                transaction_type=payload.transaction_type,
                qty=payload.quantity,
                price=payload.price,
                status=exec_result.get("status", "COMPLETE"),
                time_str=time_str,
            )
        )

        return {"success": True, "result": exec_result}
    except BrokerGatewayException as e:
        raise HTTPException(status_code=e.status_code, detail=e.message)


@router.post("/orders/cancel-all")
async def cancel_all_orders(
    broker_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if broker:
        BrokerGateway.clear_cache(broker.client_id)

    await db.execute(
        delete(Order).filter(
            Order.user_id == current_user.id,
            Order.broker_id == broker_id,
            or_(Order.status == "PENDING", Order.status == "SUBMITTED"),
        )
    )
    await db.commit()
    return {"success": True, "message": "All pending orders cancelled successfully."}


@router.post("/positions/exit-all")
async def exit_all_positions(
    broker_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Retrieve broker to verify if it is Sandbox/Demo mode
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

    # Sync with the mock live gateway
    BrokerGateway.exit_all_mock_positions(broker.broker_name.upper(), broker.client_id)

    BrokerGateway.clear_cache(broker.client_id)

    await db.execute(
        delete(Position).filter(
            Position.user_id == current_user.id, Position.broker_id == broker_id
        )
    )
    await db.commit()
    return {"success": True, "message": "All open positions squared off and exited."}


@router.delete("/positions/{id}")
async def exit_single_position(
    id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Find position first to know details for refunding funds in Sandbox mode
    pos_result = await db.execute(
        select(Position).filter(Position.id == id, Position.user_id == current_user.id)
    )
    pos = pos_result.scalars().first()
    if pos:
        broker_id = pos.broker_id
        qty = pos.qty
        avg_price = pos.avg_price
        symbol = pos.symbol

        # Check if broker is sandbox to refund funds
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

        # Sync with the mock live gateway
        BrokerGateway.exit_single_mock_position(
            broker.broker_name.upper(), broker.client_id, symbol
        )

        # Delete the position
        await db.execute(
            delete(Position).filter(
                Position.id == id, Position.user_id == current_user.id
            )
        )

    await db.commit()
    return {"success": True, "message": "Position exited successfully."}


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
                "created_at": b.created_at.isoformat(),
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
            "created_at": basket.created_at.isoformat(),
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
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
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

    time_str = datetime.now().strftime("%I:%M:%S %p")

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
