import asyncio
import json
import logging
import time
from typing import Set, Dict, List, Any
from datetime import datetime, timezone
from fastapi import WebSocket
from sqlalchemy.future import select

from app.core.config import settings
from app.db.session import async_session_maker
from app.db.models import Broker, Order, Position, Holding, Fund
from app.services.feed_handler_service import FeedHandlerService, InMemoryTickStore
from app.services.market_data_service import MarketDataService
from app.services.broker_gateway import BrokerGateway
from app.core.monitoring import WEBSOCKET_CONNECTIONS, PROMETHEUS_AVAILABLE

logger = logging.getLogger("[WS_GATEWAY]")


class WebSocketConnectionManager:
    """
    Manages active client WebSocket connections, tracks subscriptions,
    and runs a high-performance single Pub/Sub reader multiplexing to matching connections.
    """

    def __init__(self):
        self.active_connections: Set[WebSocket] = set()
        self.subscriptions: Dict[WebSocket, Set[str]] = {}
        self.subscriptions_map: Dict[str, Set[WebSocket]] = {}
        self.queues: Dict[WebSocket, asyncio.Queue] = {}
        self.writer_tasks: Dict[WebSocket, asyncio.Task] = {}
        self.broadcaster_task: asyncio.Task = None
        self.websocket_brokers: Dict[WebSocket, Broker] = {}
        self.poller_task: asyncio.Task = None
        self.stale_connection_reaper_task: asyncio.Task = None
        self.last_send_time: Dict[WebSocket, float] = {}
        self.last_sync_orders: Dict[str, List[Dict[str, Any]]] = {}
        self.last_sync_positions: Dict[str, List[Dict[str, Any]]] = {}
        self.poll_counter: int = 0

    def safe_put_payload(self, websocket, payload):
        """Mechanism to push data into client queues."""
        queue = self.queues.get(websocket)
        if queue:
            try:
                queue.put_nowait(payload)
            except Exception as e:
                logger.error(f"Error pushing payload to client queue: {e}")

    async def send_user_fund_update(self, user_id: str, fund_data: dict):
        """Sends a FUNDS_UPDATE message to all active WebSocket connections for a user."""
        uid = str(user_id)
        for ws, broker in list(self.websocket_brokers.items()):
            if ws in self.active_connections and str(broker.user_id) == uid:
                self.safe_put_payload(ws, {
                    "type": "FUNDS_UPDATE",
                    "isPaper": True,
                    "funds": {
                        "cash": float(fund_data.get("totalBalance", 3000000.0)),
                        "collateral": float(fund_data.get("totalBalance", 3000000.0)),
                        "utilised": float(fund_data.get("usedMargin", 0.0)),
                        "available": float(fund_data.get("available", 3000000.0)),
                        "realizedPnL": float(fund_data.get("realizedPnL", 0.0)),
                        "unrealizedPnL": float(fund_data.get("unrealizedPnL", 0.0)),
                        "netPnL": float(fund_data.get("netPnL", 0.0)),
                    }
                })

    async def send_user_orders_update(self, user_id: str, orders: list):
        """Sends an ORDER_UPDATE message to all active WebSocket connections for a user."""
        uid = str(user_id)
        for ws, broker in list(self.websocket_brokers.items()):
            if ws in self.active_connections and str(broker.user_id) == uid:
                self.safe_put_payload(ws, {
                    "type": "ORDER_UPDATE",
                    "isPaper": True,
                    "orders": orders
                })

    async def send_user_positions_update(self, user_id: str, positions: list):
        """Sends a POSITION_UPDATE message to all active WebSocket connections for a user."""
        uid = str(user_id)
        for ws, broker in list(self.websocket_brokers.items()):
            if ws in self.active_connections and str(broker.user_id) == uid:
                self.safe_put_payload(ws, {
                    "type": "POSITION_UPDATE",
                    "isPaper": True,
                    "positions": positions
                })

    async def broadcast_positions(self, broker_id: str):
        """
        Manually triggers a positions DB query and broadcasts it to all active sockets for a broker.
        """
        sockets = []
        broker = None
        for ws, b in list(self.websocket_brokers.items()):
            if ws in self.active_connections and b.id == broker_id:
                sockets.append(ws)
                broker = b
                
        if not sockets or not broker:
            return
            
        try:
            async with async_session_maker() as db:
                db_positions_res = await db.execute(
                    select(Position).filter(
                        Position.user_id == broker.user_id, Position.broker_id == broker.id
                    )
                )
                db_positions = list(db_positions_res.scalars().all())
                
                positions_res = []
                for p in db_positions:
                    sec_id = await BrokerGateway.resolve_security_id(
                        broker_name=broker.broker_name,
                        symbol=p.symbol,
                        exchange=p.exchange,
                        access_token=broker.access_token or "",
                        client_id=broker.client_id,
                        db=db,
                    )
                    current_price = await self.resolve_latest_price_from_cache_local(
                        p.symbol, sec_id, p.exchange, p.current_price or p.avg_price
                    )
                    
                    buy_qty = p.buy_qty
                    sell_qty = p.sell_qty
                    buy_avg = p.buy_avg
                    sell_avg = p.sell_avg
                    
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
                    realized_pnl = p.realized_pnl or 0.0
                    
                    unrealized_pnl = 0.0
                    if p.qty == 0 or net_qty == 0:
                        unrealized_pnl = 0.0
                    elif net_qty > 0 and buy_avg > 0:
                        unrealized_pnl = (current_price - buy_avg) * net_qty
                    elif net_qty < 0 and sell_avg > 0:
                        unrealized_pnl = (sell_avg - current_price) * abs(net_qty)
                    else:
                        unrealized_pnl = p.unrealized_pnl or 0.0
                        
                    pnl = realized_pnl + unrealized_pnl
                    
                    positions_res.append({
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
                        "multiplier": 1,
                        "buyQty": buy_qty,
                        "sellQty": sell_qty,
                        "buyAvg": buy_avg,
                        "sellAvg": sell_avg,
                        "product": p.product or "MARGIN",
                        "slPrice": p.sl_price or 0.0,
                        "targetPrice": p.target_price or 0.0,
                        "trailingSL": getattr(p, 'trailing_sl', 0.0) or 0.0,
                    })
                    
                self.last_sync_positions[broker.id] = positions_res
                positions_payload = {
                    "type": "POSITION_UPDATE",
                    "positions": positions_res
                }
                for ws in sockets:
                    self.safe_put_payload(ws, positions_payload)
        except Exception as err:
            logger.error(f"Error manually broadcasting positions for broker {broker_id}: {err}")

    async def client_writer_loop(self, websocket: WebSocket, queue: asyncio.Queue):
        """
        Throttled, deduplicated writer for a single WebSocket client.
        Collects ticks, throttles updates to 50ms windows,
        deduplicates by symbol/securityId to send only the latest tick,
        keeping the UI smooth and reducing browser lag.
        Also measures E2E WebSocket transit latency.
        """
        try:
            throttle_interval = 0.016  # 16ms throttle window (~60fps, down from 50ms)
            while True:
                # Block until at least one tick is available
                first_tick = await queue.get()
                
                ticks_to_process = [first_tick]
                queue.task_done()
 
                # Sleep to collect more ticks in this 100ms window
                await asyncio.sleep(throttle_interval)
 
                # Drain all ticks currently in the queue
                while not queue.empty():
                    try:
                        tick = queue.get_nowait()
                        ticks_to_process.append(tick)
                        queue.task_done()
                    except asyncio.QueueEmpty:
                        break
 
                # Deduplicate ticks in the batch by securityId, keeping the latest one
                deduped_feeds = {}
                other_events = []
                
                t_send = int(time.time() * 1000)
 
                for item in ticks_to_process:
                    if isinstance(item, dict):
                        if item.get("action") == "feed" or "ltp" in item:
                            sec_id = item.get("securityId")
                            if sec_id:
                                deduped_feeds[sec_id] = item
                        else:
                            other_events.append(item)
                    else:
                        other_events.append(item)
 
                # Format and record latency metrics for deduplicated feed items
                final_batch = []
                for sec_id, feed_item in deduped_feeds.items():
                    feed_item["t_send"] = t_send
                    final_batch.append(feed_item)
 
                    t_recv = feed_item.get("t_recv")
                    if t_recv:
                        transit_latency_ms = t_send - t_recv
                        symbol = feed_item.get("symbol", sec_id)
                        try:
                            from app.core.monitoring import CloudWatchMonitoringService
                            CloudWatchMonitoringService.record_metric(
                                name="WebsocketGatewayLatency",
                                value=float(transit_latency_ms),
                                unit="Milliseconds",
                                dimensions={"Symbol": symbol}
                            )
                        except Exception as metric_err:
                            logger.debug(f"Failed to log WebsocketGatewayLatency metric: {metric_err}")
 
                # Add other updates (orders, positions, etc.)
                final_batch.extend(other_events)
 
                if final_batch:
                    try:
                        await websocket.send_json(final_batch)
                        self.last_send_time[websocket] = time.time()
                        try:
                            from app.core.monitoring import WEBSOCKET_MESSAGES_TOTAL, PROMETHEUS_AVAILABLE
                            if settings.ENABLE_PROMETHEUS and PROMETHEUS_AVAILABLE and WEBSOCKET_MESSAGES_TOTAL:
                                WEBSOCKET_MESSAGES_TOTAL.labels(direction="out").inc()
                        except Exception:
                            pass
                    except Exception as e:
                        logger.debug(f"Error sending tick batch to websocket: {e}")
                        break
        except asyncio.CancelledError:
            pass
        except Exception as e:
            logger.error(f"Error in client writer loop: {e}")

    async def connect(self, websocket: WebSocket, broker: Broker):
        """
        Accepts connection, registers socket, and boots the Redis Pub/Sub broadcaster.
        Also configures current active broker credentials for WebSocket feed.
        """
        await websocket.accept()
        if settings.ENABLE_PROMETHEUS and PROMETHEUS_AVAILABLE and WEBSOCKET_CONNECTIONS:
            try:
                WEBSOCKET_CONNECTIONS.inc()
            except Exception as e:
                logger.debug(f"Failed to increment websocket connections metric: {e}")
                
        self.active_connections.add(websocket)
        self.subscriptions[websocket] = set()
        self.websocket_brokers[websocket] = broker
 
        # Initialize a bounded queue for this specific client (max 1000 items to avoid memory leaks)
        queue = asyncio.Queue(maxsize=1000)
        self.queues[websocket] = queue
        self.last_send_time[websocket] = time.time()
        
        # Start a dedicated non-blocking writer task for this client
        self.writer_tasks[websocket] = asyncio.create_task(self.client_writer_loop(websocket, queue))
 
        # Configure central market data service credentials dynamically
        MarketDataService.set_broker_credentials(broker.broker_name, broker.access_token, broker.client_id, broker.bind_ip, broker.data_access_token)
 
        # Spawn Redis Pub/Sub Broadcaster task if not already running
        if self.broadcaster_task is None or self.broadcaster_task.done():
            self.broadcaster_task = asyncio.create_task(self.broadcast_loop())
            logger.info("Shared Redis Pub/Sub broadcaster thread spawned.")
 
        # Spawn Central Trading State Poller task if not already running
        if self.poller_task is None or self.poller_task.done():
            self.poller_task = asyncio.create_task(self.trading_state_poller_loop())
            logger.info("Shared Dhan Trading State Poller background task spawned.")

        # Spawn stale connection reaper if not already running
        if self.stale_connection_reaper_task is None or self.stale_connection_reaper_task.done():
            self.stale_connection_reaper_task = asyncio.create_task(self.stale_connection_reaper_loop())
            logger.info("Stale WebSocket connection reaper task spawned.")
 
        # Push initial snapshot to connection queue for immediate UI populating
        asyncio.create_task(self.push_initial_snapshot(websocket, broker))

    async def disconnect(self, websocket: WebSocket):
        """
        Removes connection, cleans up local states, and triggers dynamic global subscription update.
        """
        if settings.ENABLE_PROMETHEUS and PROMETHEUS_AVAILABLE and WEBSOCKET_CONNECTIONS:
            try:
                WEBSOCKET_CONNECTIONS.dec()
            except Exception as e:
                logger.debug(f"Failed to decrement websocket connections metric: {e}")
 
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)
        if websocket in self.subscriptions:
            for sec_id in list(self.subscriptions[websocket]):
                if sec_id in self.subscriptions_map:
                    self.subscriptions_map[sec_id].discard(websocket)
                    if not self.subscriptions_map[sec_id]:
                        del self.subscriptions_map[sec_id]
            del self.subscriptions[websocket]
        self.websocket_brokers.pop(websocket, None)
 
        # Stop client writer task and remove queue
        task = self.writer_tasks.pop(websocket, None)
        if task:
            task.cancel()
        self.queues.pop(websocket, None)
        self.last_send_time.pop(websocket, None)
 
        await self.update_global_subscriptions()

    async def stale_connection_reaper_loop(self):
        """
        Periodically checks for zombie WebSocket connections whose writer
        tasks have died or that haven't successfully sent data in over 45 seconds.
        Force-disconnects them to free resources and keep subscriptions accurate.
        Also auto-restarts critical background tasks (broadcaster, poller) if they crashed.
        """
        try:
            while True:
                await asyncio.sleep(15)  # Check every 15s for faster recovery

                # Auto-restart critical background tasks if they crashed
                if self.active_connections:
                    if self.broadcaster_task and self.broadcaster_task.done():
                        logger.warning("Reaper: broadcast_loop task has crashed. Restarting...")
                        self.broadcaster_task = asyncio.create_task(self.broadcast_loop())
                    if self.poller_task and self.poller_task.done():
                        logger.warning("Reaper: trading_state_poller_loop task has crashed. Restarting...")
                        self.poller_task = asyncio.create_task(self.trading_state_poller_loop())

                stale_sockets = []
                now = time.time()
                for ws in list(self.active_connections):
                    # Check 1: writer task died (send_json threw, breaking the loop)
                    writer = self.writer_tasks.get(ws)
                    if writer and writer.done():
                        logger.warning("Reaper: Writer task dead for a client. Marking as stale.")
                        stale_sockets.append(ws)
                        continue

                    # Check 2: no successful send in 300 seconds (5 minutes) despite active subscriptions
                    # This allows background tabs (which have their ping interval throttled by browsers) to stay connected.
                    last_send = self.last_send_time.get(ws, now)
                    subs = self.subscriptions.get(ws, set())
                    if subs and (now - last_send) > 300:
                        logger.warning(
                            f"Reaper: Client has {len(subs)} subscriptions but no successful send in "
                            f"{int(now - last_send)}s. Marking as stale."
                        )
                        stale_sockets.append(ws)

                for ws in stale_sockets:
                    try:
                        logger.info("Reaper: Force-disconnecting stale WebSocket client.")
                        await self.disconnect(ws)
                        try:
                            await ws.close(code=4003)
                        except Exception:
                            pass
                    except Exception as e:
                        logger.error(f"Reaper: Error disconnecting stale client: {e}")
        except asyncio.CancelledError:
            logger.info("Stale connection reaper task cancelled.")

    async def subscribe(
        self, websocket: WebSocket, security_id: str, exchange: str, symbol: str, exchange_segment: str = None
    ):
        """
        Subscribes a client socket to a symbol, and updates central/global subscriptions.
        """
        if websocket in self.subscriptions:
            self.subscriptions[websocket].add(security_id)
            if security_id not in self.subscriptions_map:
                self.subscriptions_map[security_id] = set()
            self.subscriptions_map[security_id].add(websocket)
            logger.info(f"SUBSCRIBE=True sec={security_id} symbol={symbol} exchange={exchange}")
            await self.update_global_subscriptions(
                security_id, exchange, symbol, is_subscribe=True, exchange_segment=exchange_segment
            )

    async def unsubscribe(
        self, websocket: WebSocket, security_id: str, exchange: str, symbol: str, exchange_segment: str = None
    ):
        """
        Unsubscribes a client socket from a symbol, and updates central/global subscriptions.
        """
        if (
            websocket in self.subscriptions
            and security_id in self.subscriptions[websocket]
        ):
            self.subscriptions[websocket].remove(security_id)
            if security_id in self.subscriptions_map:
                self.subscriptions_map[security_id].discard(websocket)
                if not self.subscriptions_map[security_id]:
                    del self.subscriptions_map[security_id]
            logger.info(f"SUBSCRIBE=False sec={security_id} symbol={symbol} exchange={exchange}")
            await self.update_global_subscriptions(
                security_id, exchange, symbol, is_subscribe=False, exchange_segment=exchange_segment
            )

    async def update_global_subscriptions(
        self,
        security_id: str = None,
        exchange: str = None,
        symbol: str = None,
        is_subscribe: bool = None,
        exchange_segment: str = None,
    ):
        """
        Calculates the union of all active security IDs and updates the central MarketDataService.
        """
        global_active_ids = set()
        for client_subs in self.subscriptions.values():
            global_active_ids.update(client_subs)
 
        # Dynamically include any open database positions with active SL/Target settings to keep feeds running
        try:
            from sqlalchemy import or_
            async with async_session_maker() as db:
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
                bg_positions = result.scalars().all()
                for pos in bg_positions:
                    sec_id = None
                    broker_res = await db.execute(
                        select(Broker).filter(Broker.id == pos.broker_id)
                    )
                    broker = broker_res.scalar_one_or_none()
                    if broker:
                        sec_id = await BrokerGateway.resolve_security_id(
                            broker_name=broker.broker_name,
                            symbol=pos.symbol,
                            exchange=pos.exchange,
                            access_token=broker.access_token or "",
                            client_id=broker.client_id,
                            db=db,
                        )
                    
                    if sec_id:
                        global_active_ids.add(sec_id)
                        
                        # Populate symbols map so that symbol name can be resolved when tick arrives
                        is_fno = "CE" in pos.symbol.upper() or "PE" in pos.symbol.upper() or "FUT" in pos.symbol.upper()
                        ex_upper = pos.exchange.upper() if pos.exchange else "NSE"
                        if ex_upper == "BSE":
                            segment = "BSE_FNO" if is_fno else "BSE_EQ"
                        elif ex_upper == "MCX":
                            segment = "MCX_COMM"
                        else:
                            segment = "NSE_FNO" if is_fno else "NSE_EQ"
                        MarketDataService._active_symbols_map[sec_id] = (pos.exchange or "NSE", pos.symbol, segment)
        except Exception as e:
            logger.error(f"Failed to include background positions in subscriptions: {e}")

        await MarketDataService.update_active_symbols(
            global_active_ids, security_id, exchange, symbol, is_subscribe, exchange_segment
        )
        
        # Clear central broker credentials if no WebSocket clients are connected and
        # no background positions with active SL/Target require live price feeds.
        if not self.active_connections and not global_active_ids:
            logger.info("No active WebSocket clients or background positions remaining. Ensuring active broker credentials stay active.")
            await MarketDataService.ensure_active_broker_credentials()

    async def broadcast_loop(self):
        """
        High-performance batched in-memory broadcaster.
        Drains all available ticks from FeedHandlerService's queue in bulk,
        updates the InMemoryTickStore, and fans out to active client queues.
        Self-healing: errors processing individual ticks are caught and logged
        without killing the broadcast pipeline.
        """
        try:
            while True:
                try:
                    # Block until at least one tick is available
                    first_tick = await FeedHandlerService.queue.get()
                    batch = [first_tick]
                    FeedHandlerService.queue.task_done()
 
                    # Drain all remaining available ticks (non-blocking), up to 100
                    while len(batch) < 100:
                        try:
                            tick = FeedHandlerService.queue.get_nowait()
                            batch.append(tick)
                            FeedHandlerService.queue.task_done()
                        except asyncio.QueueEmpty:
                            break
 
                    # Process entire batch: update cache and fan out
                    for tick_data in batch:
                        try:
                            sec_id = tick_data.get("securityId") if isinstance(tick_data, dict) else None
                            symbol = tick_data.get("symbol") if isinstance(tick_data, dict) else None
                            last_price = tick_data.get("last_price") if isinstance(tick_data, dict) else None

                            if not sec_id and not symbol:
                                continue

                            # Forward tick to Paper Trading Service for real-time matches and auto-exits
                            if last_price is not None:
                                try:
                                    from app.services.paper_trading_service import PaperTradingService
                                    if sec_id:
                                        asyncio.create_task(PaperTradingService.process_tick(sec_id, float(last_price)))
                                    if symbol:
                                        asyncio.create_task(PaperTradingService.process_tick(symbol, float(last_price)))
                                except Exception as e:
                                    logger.error(f"[PAPER_TICK] Error processing paper trading tick: {e}")

                            # Update in-memory cache
                            if sec_id:
                                InMemoryTickStore.set(sec_id, tick_data)
                            if symbol:
                                InMemoryTickStore.set(symbol, tick_data)
 
                            # Retrieve the merged cached data to make sure it includes the ohlc field
                            cached_tick = None
                            if sec_id:
                                cached_tick = InMemoryTickStore.get(sec_id)
                            elif symbol:
                                cached_tick = InMemoryTickStore.get(symbol)
 
                            merged_tick = cached_tick if cached_tick else tick_data
 
                            # Extract latest last_price defensively from cached merged tick to survive partial update packets
                            merged_last_price = (
                                merged_tick.get("last_price")
                                if isinstance(merged_tick, dict)
                                else None
                            )
                            if merged_last_price is None or (isinstance(merged_last_price, (int, float)) and merged_last_price <= 0):
                                merged_last_price = last_price

                            logger.debug(
                                f"BROADCAST: {merged_last_price}"
                            )

                            # Construct lightweight message
                            t_recv = merged_tick.get("t_recv") if isinstance(merged_tick, dict) else None
                            lightweight_payload = {
                                "action": "feed",
                                "symbol": symbol,
                                "securityId": sec_id,
                                "ltp": merged_last_price,
                                "time": int(t_recv / 1000) if t_recv else int(time.time()),
                                "t_provider": merged_tick.get("t_provider") if isinstance(merged_tick, dict) else None,
                                "t_recv": t_recv,
                                "t_process": merged_tick.get("t_process") if isinstance(merged_tick, dict) else None,
                            }
                            if isinstance(merged_tick, dict) and "ohlc" in merged_tick:
                                lightweight_payload["ohlc"] = merged_tick["ohlc"]

                            # Never broadcast a feed with ltp=null/0 to the frontend — cache is updated but skip fan-out
                            if merged_last_price is None or (isinstance(merged_last_price, (int, float)) and merged_last_price <= 0):
                                continue
 
                            # Fan out to all matching client connection queues using O(1) subscriptions_map
                            # Check both sec_id and symbol keys to handle brokers that use
                            # string-based identifiers (Upstox: 'NSE_INDEX|Nifty 50', Fyers: 'NSE:NIFTY50-INDEX')
                            if sec_id == "13":
                                logger.info(
                                    f"NIFTY subscribers: {len(self.subscriptions_map.get('13', []))}"
                                )
                            delivered_websockets = set()
                            for lookup_key in (sec_id, symbol):
                                if lookup_key and lookup_key in self.subscriptions_map:
                                    for ws in list(self.subscriptions_map[lookup_key]):
                                        if ws in delivered_websockets:
                                            continue
                                        delivered_websockets.add(ws)
                                        queue = self.queues.get(ws)
                                        if queue:
                                            try:
                                                queue.put_nowait(lightweight_payload)
                                            except asyncio.QueueFull:
                                                try:
                                                    queue.get_nowait()
                                                    queue.put_nowait(lightweight_payload)
                                                except Exception:
                                                    pass
                        except Exception as tick_err:
                            logger.warning(f"Error processing individual tick in broadcast_loop (skipped): {tick_err}")
                except asyncio.CancelledError:
                    raise
                except Exception as batch_err:
                    logger.error(f"Error in broadcast_loop batch iteration (recovering): {batch_err}", exc_info=True)
                    await asyncio.sleep(0.1)
        except asyncio.CancelledError:
            logger.info("In-memory broadcaster loop task cancelled.")

    async def resolve_latest_price_from_cache_local(
        self, symbol: str, security_id: str, exchange: str, default_price: float
    ) -> float:
        if security_id:
            tick = InMemoryTickStore.get(security_id)
            if tick and "last_price" in tick:
                return float(tick["last_price"])
        if symbol:
            tick = InMemoryTickStore.get(symbol)
            if tick and "last_price" in tick:
                return float(tick["last_price"])
        if exchange and symbol:
            from app.services.redis_service import RedisService
            cached_ltp = await RedisService.get_cached_ltp(exchange, symbol)
            if cached_ltp is not None:
                return cached_ltp
        return default_price

    async def push_initial_snapshot(self, websocket: WebSocket, broker: Broker):
        """
        Fetches current database records for the broker and pushes an initial snapshot
        immediately to the client connection's queue.
        """
        try:
            from app.core.http_client import bind_ip_context
            token = bind_ip_context.set(broker.bind_ip)
            try:
                async with async_session_maker() as db:
                    # Calculate today's start in UTC (IST is UTC+5:30)
                    from datetime import timedelta
                    from sqlalchemy import delete
                    now_utc = datetime.now(timezone.utc)
                    ist_offset = timedelta(hours=5, minutes=30)
                    now_ist = now_utc + ist_offset
                    today_start_ist = now_ist.replace(hour=0, minute=0, second=0, microsecond=0)
                    today_start_utc = (today_start_ist - ist_offset).replace(tzinfo=None)

                    # Clean up old orders from the database (Disabled: keep historical orders in DB)
                    # await db.execute(
                    #     delete(Order).filter(
                    #         Order.broker_id == broker.id,
                    #         Order.created_at < today_start_utc
                    #     )
                    # )
                    # await db.commit()

                    # Fetch today's DB entities first
                    orders_res = await db.execute(
                        select(Order).filter(
                            Order.broker_id == broker.id,
                            Order.created_at >= today_start_utc
                        )
                    )
                    db_orders = list(orders_res.scalars().all())
 
                    positions_res = await db.execute(
                        select(Position).filter(Position.broker_id == broker.id)
                    )
                    db_positions = list(positions_res.scalars().all())
 
                    holdings_res = await db.execute(
                        select(Holding).filter(Holding.broker_id == broker.id)
                    )
                    db_holdings = list(holdings_res.scalars().all())
 
                    # Collect security IDs for a single bulk quote fetch
                    is_zerodha = (broker.broker_name.upper() == "ZERODHA")
                    symbols_info = []
                    for o in db_orders:
                        sec_id = getattr(o, "security_id", "") or ""
                        if not sec_id and is_zerodha:
                            sec_id = await BrokerGateway.resolve_zerodha_instrument_token(o.symbol)
                        if sec_id:
                            symbols_info.append((sec_id, o.exchange, o.symbol))
 
                    for p in db_positions:
                        if is_zerodha:
                            sec_id = await BrokerGateway.resolve_zerodha_instrument_token(p.symbol)
                            resolved_sym = p.symbol
                        elif broker.broker_name.upper() == "ZEBU":
                            resolved_sym, sec_id = await BrokerGateway.resolve_zebu_symbol_and_token(
                                p.symbol, p.exchange, broker.access_token or "", broker.client_id, db
                            )
                        else:
                            sec_id = await BrokerGateway.resolve_dhan_security_id(
                                p.symbol, broker.access_token or "", broker.client_id
                            )
                            resolved_sym = p.symbol
                        if sec_id:
                            symbols_info.append((sec_id, p.exchange, resolved_sym))
 
                    for h in db_holdings:
                        if is_zerodha:
                            sec_id = await BrokerGateway.resolve_zerodha_instrument_token(h.symbol)
                            resolved_sym = h.symbol
                        elif broker.broker_name.upper() == "ZEBU":
                            resolved_sym, sec_id = await BrokerGateway.resolve_zebu_symbol_and_token(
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
                            resolved_sym = h.symbol
                        if sec_id:
                            symbols_info.append((sec_id, h.exchange, resolved_sym))
 
                    # Deduplicate symbols_info by security_id
                    seen_sec_ids = set()
                    dedup_symbols_info = []
                    for item in symbols_info:
                        if item[0] not in seen_sec_ids:
                            seen_sec_ids.add(item[0])
                            dedup_symbols_info.append(item)
 
                    if dedup_symbols_info:
                        try:
                            await BrokerGateway.bulk_fetch_prices(
                                broker_name=broker.broker_name,
                                client_id=broker.client_id,
                                access_token=broker.access_token,
                                symbols_info=dedup_symbols_info,
                                bind_ip=broker.bind_ip
                            )
                        except Exception as bf_err:
                            logger.error(f"Error bulk fetching snapshot prices: {bf_err}")
 
                    # 1. Orders
                    db_orders.sort(
                        key=lambda o: o.created_at or datetime.now(timezone.utc).replace(tzinfo=None), reverse=True
                    )
                    orders_list = []
                    for o in db_orders:
                        sec_id = getattr(o, "security_id", "") or ""
                        ltp = await self.resolve_latest_price_from_cache_local(
                            o.symbol, sec_id, o.exchange, o.price or 0.0
                        )
                        orders_list.append({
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
                        })
                    orders_payload = {
                        "type": "ORDER_UPDATE",
                        "orders": orders_list
                    }
                    self.last_sync_orders[broker.id] = orders_payload["orders"]
 
                    # 2. Positions
                    positions_list = []
                    for p in db_positions:
                        if is_zerodha:
                            sec_id = await BrokerGateway.resolve_zerodha_instrument_token(p.symbol)
                        elif broker.broker_name.upper() == "ZEBU":
                            _, sec_id = await BrokerGateway.resolve_zebu_symbol_and_token(
                                p.symbol, p.exchange, broker.access_token or "", broker.client_id, db
                            )
                        else:
                            sec_id = await BrokerGateway.resolve_dhan_security_id(
                                p.symbol, broker.access_token or "", broker.client_id
                            )
 
                        current_price = await self.resolve_latest_price_from_cache_local(
                            p.symbol, sec_id, p.exchange, p.current_price or p.avg_price
                        )
 
                        buy_qty = p.buy_qty if p.buy_qty is not None else (p.qty if p.type == "BUY" else 0)
                        sell_qty = p.sell_qty if p.sell_qty is not None else (p.qty if p.type == "SELL" else 0)
                        buy_avg = p.buy_avg if p.buy_avg is not None else (p.avg_price if p.type == "BUY" else 0.0)
                        sell_avg = p.sell_avg if p.sell_avg is not None else (p.avg_price if p.type == "SELL" else 0.0)
 
                        net_qty = buy_qty - sell_qty
 
                        realized_pnl = p.realized_pnl or 0.0
 
                        unrealized_pnl = 0.0
                        if net_qty > 0 and buy_avg > 0:
                            unrealized_pnl = (current_price - buy_avg) * net_qty
                        elif net_qty < 0 and sell_avg > 0:
                            unrealized_pnl = (sell_avg - current_price) * abs(net_qty)
                        else:
                            unrealized_pnl = p.unrealized_pnl or 0.0
 
                        pnl = realized_pnl + unrealized_pnl
 
                        positions_list.append({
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
                            "multiplier": 1,
                            "buyQty": p.buy_qty,
                            "sellQty": p.sell_qty,
                            "buyAvg": p.buy_avg,
                            "sellAvg": p.sell_avg,
                            "product": p.product or "MARGIN",
                            "slPrice": p.sl_price or 0.0,
                            "targetPrice": p.target_price or 0.0,
                            "trailingSL": getattr(p, 'trailing_sl', 0.0) or 0.0,
                        })
                    positions_payload = {
                        "type": "POSITION_UPDATE",
                        "positions": positions_list
                    }
 
                    # 3. Funds
                    funds_res = await db.execute(
                        select(Fund).filter(Fund.broker_id == broker.id)
                    )
                    f = funds_res.scalars().first()
                    funds_payload = None
                    if f:
                        funds_payload = {
                            "type": "FUNDS_UPDATE",
                            "funds": {
                                "cash": f.cash,
                                "collateral": f.collateral,
                                "utilised": f.utilised,
                                "available": f.available,
                            }
                        }
 
                    # 4. Holdings
                    holdings_res = await db.execute(
                        select(Holding).filter(Holding.broker_id == broker.id)
                    )
                    db_holdings = holdings_res.scalars().all()
                    holdings_list = []
                    for h in db_holdings:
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
                        current_price = await self.resolve_latest_price_from_cache_local(
                            h.symbol, sec_id, h.exchange, h.current_price or h.avg_price
                        )
                        pnl = round((current_price - h.avg_price) * h.qty, 2)
                        holdings_list.append({
                            "id": h.id,
                            "symbol": h.symbol,
                            "exchange": h.exchange,
                            "qty": h.qty,
                            "avgPrice": h.avg_price,
                            "currentPrice": current_price,
                            "ltp": current_price,
                            "pnl": pnl,
                            "securityId": sec_id,
                        })
                    holdings_payload = {
                        "type": "HOLDINGS_UPDATE",
                        "holdings": holdings_list
                    }
 
                    # Send snapshot payloads to client queue
                    queue = self.queues.get(websocket)
                    if queue:
                        await queue.put(orders_payload)
                        await queue.put(positions_payload)
                        if funds_payload:
                            await queue.put(funds_payload)
                        await queue.put(holdings_payload)
                        logger.debug(f"Pushed initial trading snapshot for broker {broker.id}")
            finally:
                bind_ip_context.reset(token)
        except Exception as e:
            logger.error(f"Error pushing initial snapshot: {e}")

    async def trading_state_poller_loop(self):
        """
        Background task that runs while there are active connections.
        For each unique active broker, fetches orders, positions, funds, and holdings from Dhan,
        performs idempotent DB syncs, and pushes state changes to the clients.
        """
        logger.info("Dhan Trading State Poller background task started.")
        self.poll_counter = 0
        while True:
            try:
                # Find all unique active brokers
                active_by_broker = {}
                for ws, broker in list(self.websocket_brokers.items()):
                    if ws in self.active_connections:
                        if broker.id not in active_by_broker:
                            active_by_broker[broker.id] = {
                                "broker": broker,
                                "sockets": []
                            }
                        active_by_broker[broker.id]["sockets"].append(ws)
 
                if not active_by_broker:
                    # No active clients, sleep and check again
                    await asyncio.sleep(4.0)
                    continue
 
                poll_funds = (self.poll_counter % 3 == 0)
                poll_holdings = (self.poll_counter % 15 == 0)
 
                for broker_id, info in active_by_broker.items():
                    broker = info["broker"]
                    sockets = info["sockets"]
                    
                    try:
                        from app.core.http_client import bind_ip_context
                        token = bind_ip_context.set(broker.bind_ip)
                        try:
                            await self.poll_and_sync_broker_state(
                                broker, sockets, poll_funds=poll_funds, poll_holdings=poll_holdings
                            )
                        finally:
                            bind_ip_context.reset(token)
                    except Exception as err:
                        logger.error(f"Error syncing state for broker {broker_id}: {err}", exc_info=True)
 
                self.poll_counter += 1
                # Poll every 4 seconds to reduce API rate limit pressure
                await asyncio.sleep(4.0)
            except asyncio.CancelledError:
                logger.info("Dhan Trading State Poller task cancelled.")
                break
            except Exception as e:
                logger.error(f"Error in trading state poller loop: {e}", exc_info=True)
                await asyncio.sleep(4.0)

    async def poll_and_sync_broker_state(self, broker, sockets, poll_funds=True, poll_holdings=True):
        session_valid = await BrokerGateway.validate_session(
            broker.broker_name.upper(), broker.client_id, broker.access_token or ""
        )
        if not session_valid:
            # Notify connected clients about expired session so UI can show an alert
            session_expired_payload = {
                "type": "SESSION_EXPIRED",
                "broker_id": broker.id,
                "broker_name": broker.broker_name,
                "message": f"Broker session expired for {broker.broker_name}. Please re-login."
            }
            for ws in sockets:
                self.safe_put_payload(ws, session_expired_payload)
            return
 
        async with async_session_maker() as db:
# 1. Poll and sync Orders
            try:
                gateway_orders = await BrokerGateway.fetch_orders(
                    broker.broker_name.upper(), broker.client_id, broker.access_token or ""
                )

                # Calculate today's start in UTC (IST is UTC+5:30)
                from datetime import timedelta
                from sqlalchemy import delete
                now_utc = datetime.now(timezone.utc)
                ist_offset = timedelta(hours=5, minutes=30)
                now_ist = now_utc + ist_offset
                today_start_ist = now_ist.replace(hour=0, minute=0, second=0, microsecond=0)
                today_start_utc = (today_start_ist - ist_offset).replace(tzinfo=None)

                # Clean up old orders from the database (Disabled: keep historical orders in DB)
                # await db.execute(
                #     delete(Order).filter(
                #         Order.user_id == broker.user_id,
                #         Order.broker_id == broker.id,
                #         Order.created_at < today_start_utc
                #     )
                # )
                # await db.commit()

                existing_orders_res = await db.execute(
                    select(Order).filter(
                        Order.user_id == broker.user_id,
                        Order.broker_id == broker.id,
                        Order.created_at >= today_start_utc
                    )
                )
                existing_orders = {o.id: o for o in existing_orders_res.scalars().all()}
 
                db_orders = []
                gateway_order_ids = set()
                orders_changed = False
 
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
                            orders_changed = True
                    else:
                        order = Order(
                            id=ord_id,
                            user_id=broker.user_id,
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
                        orders_changed = True
                    db_orders.append(order)
 
                # Keep orders no longer reported by gateway and clean up previous-day orders (Disabled deletion)
                def _is_today(created_at):
                    if not created_at:
                        return False
                    ca = created_at.replace(tzinfo=None) if created_at.tzinfo else created_at
                    return ca >= today_start_utc

                for ord_id, order in existing_orders.items():
                    if ord_id not in gateway_order_ids:
                        # Disabled: Delete previous-day orders and stale gateway orders
                        # Instead, we just append today's local orders to db_orders
                        if _is_today(order.created_at):
                            db_orders.append(order)
 
                if orders_changed:
                    await db.commit()
 
                # Sort and serialize
                db_orders.sort(
                    key=lambda o: o.created_at or datetime.now(timezone.utc).replace(tzinfo=None), reverse=True
                )
 
                # Check for missing ticks in InMemoryTickStore and Redis to fetch them dynamically (avoiding rate limit)
                missing_symbols_info = []
                for o in db_orders:
                    sec_id = getattr(o, "security_id", "") or ""
                    if sec_id:
                        tick = InMemoryTickStore.get(sec_id)
                        if not tick:
                            tick = InMemoryTickStore.get(o.symbol)
                        if not tick or "last_price" not in tick or float(tick["last_price"]) == 0.0:
                            missing_symbols_info.append((sec_id, o.exchange, o.symbol))
 
                if missing_symbols_info:
                    try:
                        await BrokerGateway.bulk_fetch_prices(
                            broker_name=broker.broker_name,
                            client_id=broker.client_id,
                            access_token=broker.access_token,
                            symbols_info=missing_symbols_info,
                            bind_ip=broker.bind_ip
                        )
                    except Exception as bf_err:
                        logger.error(f"Error bulk fetching missing order prices in poller: {bf_err}")
 
                serialized_orders = []
                for o in db_orders:
                    sec_id = getattr(o, "security_id", "") or ""
                    ltp = await self.resolve_latest_price_from_cache_local(
                        o.symbol, sec_id, o.exchange, o.price or 0.0
                    )
                    serialized_orders.append({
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
                    })
 
                # Robust check if order list has changed (e.g. including local-only updates)
                prev_orders = self.last_sync_orders.get(broker.id)
                if prev_orders != serialized_orders:
                    self.last_sync_orders[broker.id] = serialized_orders
                    orders_payload = {
                        "type": "ORDER_UPDATE",
                        "orders": serialized_orders
                    }
                    for ws in sockets:
                        self.safe_put_payload(ws, orders_payload)
            except Exception as o_err:
                logger.error(f"Error syncing orders for broker {broker.id}: {o_err}")
 
            # 2. Poll and sync Positions
            try:
                gateway_positions = await BrokerGateway.fetch_positions(
                    broker.broker_name.upper(), broker.client_id, broker.access_token or ""
                )
 
                existing_positions_res = await db.execute(
                    select(Position).filter(
                        select_Position := Position.user_id == broker.user_id, Position.broker_id == broker.id
                    )
                )
                existing_positions = {
                    f"{p.symbol}_{p.product or 'MARGIN'}": p
                    for p in existing_positions_res.scalars().all()
                }
 
                db_positions = []
                gateway_keys = set()
                positions_changed = False
 
                for gp in gateway_positions:
                    sym = gp["symbol"]
                    prod = gp.get("product", "MARGIN")
                    sync_key = f"{sym}_{prod}"
                    gateway_keys.add(sync_key)
 
                    realized_pnl_val = gp.get("realized_pnl", 0.0)
                    unrealized_pnl_val = gp.get("unrealized_pnl", 0.0)
                    pnl_val = gp.get("pnl", 0.0)
                    if sync_key in existing_positions:
                        pos = existing_positions[sync_key]
                        if (
                            pos.exchange != gp["exchange"]
                            or pos.type != gp["type"]
                            or pos.qty != gp["qty"]
                            or pos.avg_price != gp["avg_price"]
                            or pos.current_price != gp.get("current_price", gp["avg_price"])
                            or pos.buy_qty != gp.get("buy_qty", 0)
                            or pos.sell_qty != gp.get("sell_qty", 0)
                            or pos.buy_avg != gp.get("buy_avg", 0.0)
                            or pos.sell_avg != gp.get("sell_avg", 0.0)
                            or pos.product != prod
                            or pos.realized_pnl != realized_pnl_val
                            or pos.unrealized_pnl != unrealized_pnl_val
                            or pos.pnl != pnl_val
                        ):
                            pos.exchange = gp["exchange"]
                            pos.type = gp["type"]
                            pos.qty = gp["qty"]
                            pos.avg_price = gp["avg_price"]
                            pos.current_price = gp.get("current_price", gp["avg_price"])
                            pos.pnl = pnl_val
                            pos.realized_pnl = realized_pnl_val
                            pos.unrealized_pnl = unrealized_pnl_val
                            pos.buy_qty = gp.get("buy_qty", 0)
                            pos.sell_qty = gp.get("sell_qty", 0)
                            pos.buy_avg = gp.get("buy_avg", 0.0)
                            pos.sell_avg = gp.get("sell_avg", 0.0)
                            pos.product = prod
                            positions_changed = True
                    else:
                        pos = Position(
                            user_id=broker.user_id,
                            broker_id=broker.id,
                            symbol=sym,
                            exchange=gp["exchange"],
                            type=gp["type"],
                            qty=gp["qty"],
                            avg_price=gp["avg_price"],
                            current_price=gp.get("current_price", gp["avg_price"]),
                            pnl=0.0,
                            realized_pnl=0.0,
                            unrealized_pnl=0.0,
                            buy_qty=gp.get("buy_qty", 0),
                            sell_qty=gp.get("sell_qty", 0),
                            buy_avg=gp.get("buy_avg", 0.0),
                            sell_avg=gp.get("sell_avg", 0.0),
                            product=prod,
                        )
                        db.add(pos)
                        positions_changed = True
                    db_positions.append(pos)
 
                # Remove positions no longer reported by gateway (Disabled deletion)
                # for key, pos in existing_positions.items():
                #     if key not in gateway_keys:
                #         await db.delete(pos)
                #         positions_changed = True
 
                if positions_changed:
                    await db.commit()
 
                # Always format positions response to check if any field (LTP, SL, Target) has changed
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
 
                positions_res = []
                for p in db_positions:
                    sec_id = sec_id_map.get(p.symbol, "")
                    gateway_key = f"{p.symbol}_{p.product or 'MARGIN'}"
                    gw = gateway_data_map.get(gateway_key, {})
 
                    gw_current_price = gw.get("current_price", 0.0) or 0.0
                    redis_fallback = gw_current_price if gw_current_price > 0 else (p.current_price or 0.0)
 
                    current_price = await self.resolve_latest_price_from_cache_local(
                        p.symbol, sec_id, p.exchange, redis_fallback
                    )
 
                    multiplier = multiplier_map.get(p.symbol, 1)
                    buy_qty = p.buy_qty if p.buy_qty is not None else (p.qty if p.type == "BUY" else 0)
                    sell_qty = p.sell_qty if p.sell_qty is not None else (p.qty if p.type == "SELL" else 0)
                    buy_avg = p.buy_avg if p.buy_avg is not None else (p.avg_price if p.type == "BUY" else 0.0)
                    sell_avg = p.sell_avg if p.sell_avg is not None else (p.avg_price if p.type == "SELL" else 0.0)
 
                    net_qty = buy_qty - sell_qty
                    closed_qty = min(buy_qty, sell_qty)
 
                    realized_pnl = gw.get("realized_pnl", 0.0)
 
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
                            "buyQty": p.buy_qty,
                            "sellQty": p.sell_qty,
                            "buyAvg": p.buy_avg,
                            "sellAvg": p.sell_avg,
                            "product": p.product or "MARGIN",
                            "slPrice": p.sl_price or 0.0,
                            "targetPrice": p.target_price or 0.0,
                            "trailingSL": getattr(p, 'trailing_sl', 0.0) or 0.0,
                        }
                    )
 
                prev_positions = self.last_sync_positions.get(broker.id)
                if prev_positions != positions_res:
                    self.last_sync_positions[broker.id] = positions_res
                    positions_payload = {
                        "type": "POSITION_UPDATE",
                        "positions": positions_res
                    }
                    for ws in sockets:
                        self.safe_put_payload(ws, positions_payload)
            except Exception as p_err:
                logger.error(f"Error syncing positions for broker {broker.id}: {p_err}")
 
            # 3. Poll and sync Funds
            if poll_funds:
                try:
                    gateway_funds = await BrokerGateway.fetch_funds(
                        broker.broker_name.upper(), broker.client_id, broker.access_token or ""
                    )
 
                    funds_res = await db.execute(
                        select(Fund).filter(
                            Fund.user_id == broker.user_id, Fund.broker_id == broker.id
                        )
                    )
                    fund = funds_res.scalars().first()
                    funds_changed = False
 
                    if not fund:
                        fund = Fund(
                            user_id=broker.user_id,
                            broker_id=broker.id,
                            cash=gateway_funds["cash"],
                            collateral=gateway_funds["collateral"],
                            utilised=gateway_funds["utilised"],
                            available=gateway_funds["available"],
                        )
                        db.add(fund)
                        funds_changed = True
                    else:
                        if (
                            fund.cash != gateway_funds["cash"]
                            or fund.collateral != gateway_funds["collateral"]
                            or fund.utilised != gateway_funds["utilised"]
                            or fund.available != gateway_funds["available"]
                        ):
                            fund.cash = gateway_funds["cash"]
                            fund.collateral = gateway_funds["collateral"]
                            fund.utilised = gateway_funds["utilised"]
                            fund.available = gateway_funds["available"]
                            funds_changed = True
 
                    if funds_changed:
                        await db.commit()
                        await db.refresh(fund)
 
                        funds_payload = {
                            "type": "FUNDS_UPDATE",
                            "funds": {
                                "cash": fund.cash,
                                "collateral": fund.collateral,
                                "utilised": fund.utilised,
                                "available": fund.available,
                            }
                        }
                        for ws in sockets:
                            self.safe_put_payload(ws, funds_payload)
                except Exception as f_err:
                    logger.error(f"Error syncing funds for broker {broker.id}: {f_err}")
 
            # 4. Poll and sync Holdings
            if poll_holdings:
                try:
                    gateway_holdings = await BrokerGateway.fetch_holdings(
                        broker.broker_name.upper(), broker.client_id, broker.access_token or ""
                    )
 
                    existing_holdings_res = await db.execute(
                        select(Holding).filter(
                            Holding.user_id == broker.user_id, Holding.broker_id == broker.id
                        )
                    )
                    existing_holdings = {h.symbol: h for h in existing_holdings_res.scalars().all()}
 
                    db_holdings = []
                    gateway_symbols = set()
                    holdings_changed = False
 
                    for gh in gateway_holdings:
                        sym = gh["symbol"]
                        gateway_symbols.add(sym)
 
                        if sym in existing_holdings:
                            hold = existing_holdings[sym]
                            if (
                                hold.exchange != gh["exchange"]
                                or hold.qty != gh["qty"]
                                or hold.avg_price != gh["avg_price"]
                            ):
                                hold.exchange = gh["exchange"]
                                hold.qty = gh["qty"]
                                hold.avg_price = gh["avg_price"]
                                holdings_changed = True
                        else:
                            hold = Holding(
                                user_id=broker.user_id,
                                broker_id=broker.id,
                                symbol=sym,
                                exchange=gh["exchange"],
                                qty=gh["qty"],
                                avg_price=gh["avg_price"],
                                current_price=gh["avg_price"],
                                pnl=0.0,
                            )
                            db.add(hold)
                            holdings_changed = True
                        db_holdings.append(hold)
 
                    # Remove holdings no longer reported by gateway (Disabled deletion)
                    # for sym, hold in existing_holdings.items():
                    #     if sym not in gateway_symbols:
                    #         await db.delete(hold)
                    #         holdings_changed = True
 
                    if holdings_changed:
                        await db.commit()
 
                        holdings_res = []
                        from app.services.broker_gateway import DHAN_SECURITY_ID_CACHE
 
                        for h in db_holdings:
                            sec_id = DHAN_SECURITY_ID_CACHE.get(h.symbol.upper(), "")
                            if not sec_id:
                                scrip_id, segment = BrokerGateway.map_symbol_to_dhan_info(h.symbol)
                                sec_id = str(scrip_id)
 
                            current_price = await self.resolve_latest_price_from_cache_local(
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
 
                        holdings_payload = {
                            "type": "HOLDINGS_UPDATE",
                            "holdings": holdings_res
                        }
                        for ws in sockets:
                            self.safe_put_payload(ws, holdings_payload)
                except Exception as h_err:
                    logger.error(f"Error syncing holdings for broker {broker.id}: {h_err}")


ws_manager = WebSocketConnectionManager()
