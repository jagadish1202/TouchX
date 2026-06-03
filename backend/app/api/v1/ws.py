import asyncio
import json
import logging
from typing import Set, Dict
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query, Depends
from jose import jwt
from sqlalchemy.future import select

from app.core.config import settings
from app.db.session import async_session_maker
from app.db.models import User, Broker
from app.services.redis_service import RedisService
from app.services.market_data_service import MarketDataService

logger = logging.getLogger("[WS_GATEWAY]")
router = APIRouter()


class WebSocketConnectionManager:
    """
    Manages active client WebSocket connections, tracks subscriptions,
    and runs a high-performance single Pub/Sub reader multiplexing to matching connections.
    """

    def __init__(self):
        self.active_connections: Set[WebSocket] = set()
        self.subscriptions: Dict[WebSocket, Set[str]] = {}
        self.queues: Dict[WebSocket, asyncio.Queue] = {}
        self.writer_tasks: Dict[WebSocket, asyncio.Task] = {}
        self.broadcaster_task: asyncio.Task = None

    async def client_writer_loop(self, websocket: WebSocket, queue: asyncio.Queue):
        """
        Dedicated, thread-safe background writer task for a single WebSocket client.
        Drains its queue and pushes ticks to the client. If client lags or drops,
        this task handles it cleanly without blocking other clients.
        """
        try:
            while True:
                tick_data = await queue.get()
                try:
                    await websocket.send_json(tick_data)
                except Exception as e:
                    logger.debug(f"Error sending tick to websocket: {e}")
                    break
                finally:
                    queue.task_done()
        except asyncio.CancelledError:
            pass
        except Exception as e:
            logger.error(f"Error in client writer loop: {e}")

    async def connect(self, websocket: WebSocket, broker: Broker):
        """
        Accepts connection, registers socket, and boots the Redis Pub/Sub broadcaster.
        Also configures current active broker credentials for Dhan WebSocket feed.
        """
        await websocket.accept()
        self.active_connections.add(websocket)
        self.subscriptions[websocket] = set()

        # Initialize a bounded queue for this specific client (max 1000 items to avoid memory leaks)
        queue = asyncio.Queue(maxsize=1000)
        self.queues[websocket] = queue
        
        # Start a dedicated non-blocking writer task for this client
        self.writer_tasks[websocket] = asyncio.create_task(self.client_writer_loop(websocket, queue))

        # Configure central market data service credentials dynamically
        MarketDataService.set_broker_credentials(broker.access_token, broker.client_id)

        # Spawn Redis Pub/Sub Broadcaster task if not already running
        if self.broadcaster_task is None or self.broadcaster_task.done():
            self.broadcaster_task = asyncio.create_task(self.broadcast_loop())
            logger.info("Shared Redis Pub/Sub broadcaster thread spawned.")

    async def disconnect(self, websocket: WebSocket):
        """
        Removes connection, cleans up local states, and triggers dynamic global subscription update.
        """
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)
        if websocket in self.subscriptions:
            del self.subscriptions[websocket]

        # Stop client writer task and remove queue
        task = self.writer_tasks.pop(websocket, None)
        if task:
            task.cancel()
        self.queues.pop(websocket, None)

        await self.update_global_subscriptions()

    async def subscribe(
        self, websocket: WebSocket, security_id: str, exchange: str, symbol: str, exchange_segment: str = None
    ):
        """
        Subscribes a client socket to a symbol, and updates central/global subscriptions.
        """
        if websocket in self.subscriptions:
            self.subscriptions[websocket].add(security_id)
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

        await MarketDataService.update_active_symbols(
            global_active_ids, security_id, exchange, symbol, is_subscribe, exchange_segment
        )

    async def broadcast_loop(self):
        """
        High-performance Pub/Sub reader.
        Uses 1 single Redis connection to listen to all tick channels,
        and routes them directly in-memory to matched clients' queues.
        """
        redis_client = RedisService.get_client()
        pubsub = redis_client.pubsub()
        await pubsub.psubscribe("ticks:*")

        try:
            async for message in pubsub.listen():
                if message and message["type"] == "pmessage":
                    try:
                        tick_data = json.loads(message["data"])
                        sec_id = tick_data.get("securityId")
                        if not sec_id:
                            continue

                        # Relay message instantly to all matching client connection queues
                        for ws, client_subs in list(self.subscriptions.items()):
                            if sec_id in client_subs:
                                queue = self.queues.get(ws)
                                if queue:
                                    try:
                                        queue.put_nowait(tick_data)
                                    except asyncio.QueueFull:
                                        # Client is lagging extremely behind, drop oldest tick to keep live updates fresh
                                        try:
                                            queue.get_nowait()
                                            queue.put_nowait(tick_data)
                                        except Exception:
                                            pass
                    except Exception as e:
                        logger.error(f"Error parsing Redis pmessage: {e}")
        except asyncio.CancelledError:
            logger.info("Redis Pub/Sub broadcaster loop task cancelled.")
        finally:
            await pubsub.punsubscribe("ticks:*")
            await pubsub.close()


ws_manager = WebSocketConnectionManager()


async def get_user_from_token(token: str) -> User:
    """
    Decodes the JWT token parameter and queries for the corresponding database user record.
    """
    try:
        payload = jwt.decode(
            token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM]
        )
        user_id: str = payload.get("sub")
        token_type: str = payload.get("type")
        if user_id is None or token_type != "access":
            return None
    except Exception:
        return None

    async with async_session_maker() as session:
        result = await session.execute(select(User).filter(User.id == int(user_id)))
        return result.scalars().first()


async def get_broker_config(broker_id: str, user_id: int) -> Broker:
    """
    Retrieves the broker configuration from database.
    """
    async with async_session_maker() as session:
        result = await session.execute(
            select(Broker).filter(Broker.id == broker_id, Broker.user_id == user_id)
        )
        return result.scalars().first()


@router.websocket("/ws")
async def websocket_endpoint(
    websocket: WebSocket, token: str = Query(...), broker_id: str = Query(...)
):
    """
    Low-latency WebSocket Gateway.
    Authenticates clients, tracks subscriptions, and pushes live/simulated ticks.
    """
    user = await get_user_from_token(token)
    if not user:
        logger.warning("Rejected WebSocket connection: Invalid session token.")
        await websocket.close(code=4001)
        return

    broker = await get_broker_config(broker_id, user.id)
    if not broker:
        logger.warning(
            f"Rejected WebSocket connection: Broker {broker_id} not found for User {user.id}."
        )
        await websocket.close(code=4002)
        return

    # Add client connection to managers
    await ws_manager.connect(websocket, broker)
    logger.info(
        f"WebSocket client connection accepted for user {user.email} (Broker: {broker.broker_name})"
    )

    try:
        while True:
            # Client messages can be incoming subscription/unsubscription requests
            data_str = await websocket.receive_text()
            try:
                msg = json.loads(data_str)
                req_code = msg.get("RequestCode")
                instrument_list = msg.get("InstrumentList", [])

                if req_code in [17, 18] and len(instrument_list) > 0:
                    is_sub = req_code == 17

                    for inst in instrument_list:
                        sec_id = str(inst.get("SecurityId"))
                        segment = inst.get("ExchangeSegment", "NSE_EQ")

                        # Match segment back to exchanges
                        exchange = "NSE"
                        if "BSE" in segment:
                            exchange = "BSE"
                        elif "MCX" in segment:
                            exchange = "MCX"

                        # Infer symbol if not provided (mock can derive default placeholder name)
                        symbol = "INSTRUMENT"
                        if sec_id == "13":
                            symbol = "NIFTY"
                        elif sec_id == "25":
                            symbol = "BANKNIFTY"
                        elif sec_id == "27":
                            symbol = "FINNIFTY"
                        elif sec_id == "28":
                            symbol = "MIDCPNIFTY"
                        elif sec_id == "51":
                            symbol = "SENSEX"
                        elif sec_id == "52":
                            symbol = "BANKEX"
                        else:
                            from app.services.broker_gateway import DHAN_SECURITY_ID_CACHE
                            for cached_symbol, cached_sec_id in DHAN_SECURITY_ID_CACHE.items():
                                if str(cached_sec_id) == sec_id:
                                    symbol = cached_symbol
                                    break

                        if is_sub:
                            await ws_manager.subscribe(
                                websocket, sec_id, exchange, symbol, segment
                            )
                        else:
                            await ws_manager.unsubscribe(
                                websocket, sec_id, exchange, symbol, segment
                            )
            except Exception as e:
                logger.error(f"Error parsing client frame: {e}")
    except WebSocketDisconnect:
        logger.info(f"WebSocket client disconnected for user {user.email}")
    finally:
        await ws_manager.disconnect(websocket)
