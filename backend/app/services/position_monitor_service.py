import asyncio
import logging
from datetime import datetime
from sqlalchemy import select, or_
from app.db.session import async_session_maker
from app.db.models import Position, Broker
from app.services.feed_handler_service import InMemoryTickStore
from app.services.redis_service import RedisService
from app.services.broker_gateway import BrokerGateway

logger = logging.getLogger("[POSITION_MONITOR]")

class PositionMonitorService:
    _monitor_task = None

    @classmethod
    def start(cls):
        if cls._monitor_task is None or cls._monitor_task.done():
            cls._monitor_task = asyncio.create_task(cls._run_loop())
            logger.info("Position SL/Target monitor service task spawned.")

    @classmethod
    async def _run_loop(cls):
        logger.info("Starting automated Stop Loss and Target position monitor loop...")
        
        # Trigger an initial subscription sync
        try:
            from app.api.v1.ws import ws_manager
            await ws_manager.update_global_subscriptions()
        except Exception as e:
            logger.error(f"Failed initial subscription sync: {e}")
            
        loop_counter = 0
        while True:
            try:
                await cls.check_positions()
                
                # Periodically sync subscriptions every 10 seconds to keep symbols active
                loop_counter += 1
                if loop_counter >= 10:
                    loop_counter = 0
                    from app.api.v1.ws import ws_manager
                    await ws_manager.update_global_subscriptions()
            except Exception as e:
                logger.error(f"Error in PositionMonitorService check loop: {e}", exc_info=True)
            await asyncio.sleep(1.0)  # Check every 1 second

    @classmethod
    async def check_positions(cls):
        import time
        start_time = time.perf_counter()
        try:
            await cls._check_positions_impl()
        finally:
            duration_ms = (time.perf_counter() - start_time) * 1000.0
            try:
                from app.core.monitoring import STRATEGY_EXECUTION_MS, PROMETHEUS_AVAILABLE
                from app.core.config import settings
                if settings.ENABLE_PROMETHEUS and PROMETHEUS_AVAILABLE and STRATEGY_EXECUTION_MS:
                    STRATEGY_EXECUTION_MS.labels(strategy_id="SL_Target_Monitor").observe(duration_ms)
            except Exception:
                pass

    @classmethod
    async def _check_positions_impl(cls):
        async with async_session_maker() as db:
            # Fetch all active open positions (qty != 0) that have non-zero SL, Target, or Trailing SL prices
            result = await db.execute(
                select(Position).filter(
                    Position.qty != 0,
                    or_(
                        Position.sl_price > 0.0,
                        Position.target_price > 0.0,
                        Position.trailing_sl > 0.0
                    )
                )
            )
            positions = result.scalars().all()
            if not positions:
                return

            # Batch fetch broker configurations to avoid N+1 query pattern
            broker_ids = {p.broker_id for p in positions if p.broker_id}
            brokers = {}
            if broker_ids:
                broker_result = await db.execute(
                    select(Broker).filter(Broker.id.in_(broker_ids))
                )
                brokers = {b.id: b for b in broker_result.scalars().all()}

            for pos in positions:
                broker = brokers.get(pos.broker_id)
                
                # Resolve security ID dynamically to lookup ticks efficiently using unified resolver
                sec_id = None
                if broker:
                    try:
                        sec_id = await BrokerGateway.resolve_security_id(
                            broker_name=broker.broker_name,
                            symbol=pos.symbol,
                            exchange=pos.exchange,
                            access_token=broker.access_token or "",
                            client_id=broker.client_id,
                            db=db,
                        )
                    except Exception as res_err:
                        logger.error(f"Error resolving security ID for {pos.symbol}: {res_err}")

                # Resolve current Last Traded Price (LTP) using cache helper (matches security ID first, then symbol)
                from app.api.v1.trading.helpers import resolve_latest_price_from_cache
                ltp = await resolve_latest_price_from_cache(
                    symbol=pos.symbol,
                    security_id=sec_id,
                    exchange=pos.exchange,
                    default_price=0.0
                )

                if not ltp or ltp <= 0.0:
                    ltp = pos.current_price

                if not ltp or ltp <= 0.0:
                    continue

                # 1.5 Update trailing stop loss if applicable
                trailing_sl = pos.trailing_sl or 0.0
                sl_price = pos.sl_price or 0.0
                pos_type = str(pos.type).upper().strip() if pos.type else ""

                if trailing_sl > 0.0 and pos_type in ("BUY", "SELL"):
                    updated_sl = False
                    if pos_type == "BUY":
                        if sl_price <= 0.0:
                            sl_price = ltp - trailing_sl
                            updated_sl = True
                        elif ltp - trailing_sl > sl_price:
                            sl_price = ltp - trailing_sl
                            updated_sl = True
                    elif pos_type == "SELL":
                        if sl_price <= 0.0:
                            sl_price = ltp + trailing_sl
                            updated_sl = True
                        elif ltp + trailing_sl < sl_price:
                            sl_price = ltp + trailing_sl
                            updated_sl = True

                    if updated_sl:
                        pos.sl_price = sl_price
                        await db.commit()
                        logger.info(f"Trailing SL updated for {pos.symbol} ({pos_type}) to {sl_price} (LTP: {ltp})")
                        try:
                            from app.api.v1.ws import ws_manager
                            asyncio.create_task(ws_manager.broadcast_positions(pos.broker_id))
                        except Exception as ws_err:
                            logger.error(f"Failed to broadcast trailing SL update: {ws_err}")

                # 2. Check if trigger condition is met
                trigger_hit = False
                trigger_reason = ""

                target_price = pos.target_price or 0.0

                if pos_type == "BUY":
                    if sl_price > 0.0 and ltp <= sl_price:
                        trigger_hit = True
                        trigger_reason = f"SL hit (LTP {ltp} <= SL {sl_price})"
                    elif target_price > 0.0 and ltp >= target_price:
                        trigger_hit = True
                        trigger_reason = f"Target hit (LTP {ltp} >= Target {target_price})"
                elif pos_type == "SELL":
                    if sl_price > 0.0 and ltp >= sl_price:
                        trigger_hit = True
                        trigger_reason = f"SL hit (LTP {ltp} >= SL {sl_price})"
                    elif target_price > 0.0 and ltp <= target_price:
                        trigger_hit = True
                        trigger_reason = f"Target hit (LTP {ltp} <= Target {target_price})"

                # 3. If trigger condition is met, place square-off order and clean up position record
                if trigger_hit:
                    if not broker:
                        logger.error(f"Cannot exit position: Broker configuration {pos.broker_id} not found.")
                        continue

                    # Validate session
                    session_valid = await BrokerGateway.validate_session(
                        broker.broker_name.upper(), broker.client_id, broker.access_token or ""
                    )
                    if not session_valid:
                        logger.error(f"Cannot exit position for {pos.symbol}: Broker session invalid or expired.")
                        continue

                    # Prep square-off market order (opposite direction)
                    opp_type = "SELL" if pos.type == "BUY" else "BUY"
                    order_qty = abs(pos.qty)

                    clean_product = pos.product
                    if clean_product and " (" in clean_product:
                        clean_product = clean_product.split(" (")[0]

                    order_data = {
                        "quantity": order_qty,
                        "price": 0.0,
                        "trading_symbol": pos.symbol,
                        "transaction_type": opp_type,
                        "exchange": pos.exchange or "NSE",
                        "order_type": "MARKET",
                        "trigger_price": 0.0,
                        "product": clean_product or "MARGIN",
                    }

                    try:
                        logger.info(f"Triggering automated exit for {pos.symbol} (Qty: {pos.qty}): {trigger_reason}")
                        # Clear gateway cache
                        BrokerGateway.clear_cache(broker.client_id)

                        # Send exit order to broker gateway
                        from app.core.http_client import bind_outgoing_ip
                        with bind_outgoing_ip(broker.bind_ip):
                            exec_res = await BrokerGateway.execute_order(
                                broker_name=broker.broker_name.upper(),
                                client_id=broker.client_id,
                                access_token=broker.access_token or "",
                                order_data=order_data
                            )
                        
                        # Resolve order ID from broker response
                        order_id = None
                        if exec_res and isinstance(exec_res, dict):
                            order_id = exec_res.get("broker_order_id") or exec_res.get("orderId") or exec_res.get("id")

                        # Write completed order record to database order history in background
                        from app.api.v1.trading import persist_order_background
                        asyncio.create_task(
                            persist_order_background(
                                user_id=pos.user_id,
                                broker_id=broker.id,
                                symbol=pos.symbol,
                                exchange=pos.exchange,
                                transaction_type=opp_type,
                                qty=order_qty,
                                price=ltp,
                                status="COMPLETE",
                                time_str=datetime.now().strftime("%I:%M:%S %p"),
                                message=f"Automated exit: {trigger_reason}",
                                order_id=order_id,
                                order_type="MARKET",
                                filled_qty=order_qty,
                                remaining_qty=0,
                                traded_price=ltp,
                                product=pos.product or "MARGIN"
                            )
                        )

                        # Set qty = 0 and clear target/stop loss fields in the database
                        pos.qty = 0
                        pos.sl_price = 0.0
                        pos.target_price = 0.0
                        pos.trailing_sl = 0.0
                        await db.commit()
                        logger.info(f"Automated exit executed successfully for {pos.symbol}.")

                    except Exception as order_err:
                        logger.error(f"Failed to execute automated exit order for {pos.symbol}: {order_err}")

