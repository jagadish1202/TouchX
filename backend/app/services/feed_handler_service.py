import asyncio
import logging
from typing import Dict, Any

logger = logging.getLogger("[FEED_HANDLER_SERVICE]")

INDEX_ALIASES = {
    "13": "NIFTY",
    "25": "BANKNIFTY",
    "27": "FINNIFTY",
    "442": "MIDCPNIFTY",
    "51": "SENSEX",
    "69": "BANKEX",
    "NIFTY": "13",
    "BANKNIFTY": "25",
    "FINNIFTY": "27",
    "MIDCPNIFTY": "442",
    "SENSEX": "51",
    "BANKEX": "69"
}

class InMemoryTickStore:
    """
    High-performance, in-memory tick cache.
    Stores the latest tick data by both securityId and symbol name (if available).
    """
    _cache: Dict[str, Dict[str, Any]] = {}

    @classmethod
    def set(cls, key: str, tick_data: Dict[str, Any]):
        """
        Thread-safe update of cached tick for a symbol/security_id.
        Merges missing attributes so partial ticks do not erase existing metadata.
        """
        if not key or not tick_data:
            return

        cache_key = str(key).upper()

        if cache_key in cls._cache:
            existing = cls._cache[cache_key]
            merged = {**existing, **tick_data}
            
            if "ohlc" in tick_data and "ohlc" in existing:
                merged["ohlc"] = {**existing["ohlc"], **tick_data["ohlc"]}
            elif "ohlc" in existing:
                merged["ohlc"] = existing["ohlc"]
            
            new_price = tick_data.get("last_price")
            try:
                if new_price is None or float(new_price) <= 0:
                    if "last_price" in existing:
                        merged["last_price"] = existing["last_price"]
            except Exception:
                if "last_price" in existing:
                    merged["last_price"] = existing["last_price"]
            
            cls._cache[cache_key] = merged
            alias = INDEX_ALIASES.get(cache_key)
            if alias:
                cls._cache[alias] = merged
        else:
            cls._cache[cache_key] = tick_data
            alias = INDEX_ALIASES.get(cache_key)
            if alias:
                cls._cache[alias] = tick_data

    @classmethod
    def get(cls, key: str) -> Dict[str, Any]:
        """
        Retrieves the latest cached tick data for the specified key (case-insensitive).
        Supports automatic alias resolution (e.g. '13' <-> 'NIFTY').
        """
        if not key:
            return None
        k_upper = str(key).upper()
        res = cls._cache.get(k_upper)
        if not res and k_upper in INDEX_ALIASES:
            res = cls._cache.get(INDEX_ALIASES[k_upper])
        return res


class FeedHandlerService:
    """
    Single Tick Ingress. Receives tick payloads and places them
    into a central asyncio.Queue for asynchronous broadcasting.

    In the optimized pipeline, ticks are pushed here DIRECTLY from
    MarketDataService (bypassing Redis Pub/Sub) for lowest latency.
    The Redis subscriber is retained only as a fallback for horizontally
    scaled deployments where ticks arrive via Redis replication.
    """
    # Central queue with a max size of 50k elements to prevent memory leaks under extreme load
    queue: asyncio.Queue = asyncio.Queue(maxsize=50000)
    _subscriber_task: asyncio.Task = None

    @classmethod
    def start_subscriber(cls):
        """
        Starts the background task that listens to Redis tick publications.
        This is a FALLBACK path for horizontally scaled backends where
        ticks may arrive via Redis replication from another instance.
        In a single-instance deployment, the direct path via handle_tick()
        is used instead and this subscriber acts as a safety net.
        """
        if cls._subscriber_task is None or cls._subscriber_task.done():
            cls._subscriber_task = asyncio.create_task(cls._listen_to_redis())
            logger.info("Redis Pub/Sub tick subscriber started (fallback mode).")

    @classmethod
    async def _listen_to_redis(cls):
        """
        Self-healing listener loop that subscribes to the Redis 'market_data_ticks' channel.
        Re-subscribes automatically if the connection is dropped.
        NOTE: In the optimized pipeline, this path is only hit by ticks from
        OTHER backend instances publishing through Redis. Local ticks bypass this entirely.
        """
        from app.services.redis_service import RedisService
        logger.info("Subscribing to Redis channel 'market_data_ticks' (fallback)...")
        while True:
            try:
                async for tick_data in RedisService.subscribe_ticks(["market_data_ticks"]):
                    cls.handle_tick(tick_data)
            except asyncio.CancelledError:
                logger.info("Redis Pub/Sub subscriber task cancelled.")
                break
            except Exception as e:
                logger.warning(f"Redis subscriber loop offline ({e}). Retrying in 5 seconds...")
                await asyncio.sleep(5)

    @classmethod
    def handle_tick(cls, tick_data: Dict[str, Any]):
        """
        Ingress point for raw ticks. Pushes them into the queue.
        If the queue is full, drops the oldest tick to avoid backpressure/blocking.
        """
        try:
            cls.queue.put_nowait(tick_data)
        except asyncio.QueueFull:
            try:
                # Discard oldest tick to keep queue fresh and avoid blocking the stream
                cls.queue.get_nowait()
                cls.queue.put_nowait(tick_data)
            except Exception:
                pass
