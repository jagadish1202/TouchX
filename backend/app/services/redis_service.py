import redis.asyncio as aioredis
from app.core.config import settings
import json
import logging
import time
import random
import asyncio

class RedisService:
    """
    Centralized Redis Connection Manager & Pub/Sub Event Bus.
    Supports low-latency tick broadcasting and multi-client state synchronization.
    """
    _redis_client = None
    _redis_down_until = 0.0
    _redis_backoff = 1.0  # Base backoff in seconds

    @classmethod
    def _is_redis_available(cls) -> bool:
        return time.time() >= cls._redis_down_until

    @classmethod
    def _mark_redis_down(cls, exc: Exception):
        now = time.time()
        # Calculate next backoff with exponential increase and some jitter
        # Backoff doubles each time, up to a max of 60 seconds
        current_backoff = min(cls._redis_backoff * 2, 60.0)
        cls._redis_backoff = current_backoff
        
        # Add a small random jitter (+/- 10% of backoff)
        jitter = random.uniform(-0.1 * current_backoff, 0.1 * current_backoff)
        total_backoff = max(1.0, current_backoff + jitter)
        
        cls._redis_down_until = now + total_backoff
        logging.warning(
            f"[REDIS_SERVICE] Redis operation failed ({exc}). "
            f"Backing off for {total_backoff:.2f} seconds (current backoff factor: {cls._redis_backoff:.2f}s)."
        )

    @classmethod
    def _mark_redis_success(cls):
        # Reset backoff factor on successful operation
        cls._redis_backoff = 1.0
        cls._redis_down_until = 0.0

    @classmethod
    def _record_latency(cls, operation: str, duration_ms: float):
        try:
            from app.core.monitoring import REDIS_LATENCY_MS, PROMETHEUS_AVAILABLE
            if settings.ENABLE_PROMETHEUS and PROMETHEUS_AVAILABLE and REDIS_LATENCY_MS:
                REDIS_LATENCY_MS.labels(operation=operation).observe(duration_ms)
        except Exception:
            pass

    @classmethod
    def get_client(cls) -> aioredis.Redis:
        if cls._redis_client is None:
            # Parse Redis URL from settings
            redis_url = getattr(settings, "REDIS_URL", "redis://localhost:6379/0")
            # Create a high-performance async connection pool
            cls._redis_client = aioredis.from_url(
                redis_url, 
                encoding="utf-8", 
                decode_responses=True,
                max_connections=50
            )
            logging.info(f"[REDIS_SERVICE] Initialized Redis connection pool to {redis_url}")
        return cls._redis_client

    @classmethod
    async def publish_tick(cls, channel: str, tick_data: dict):
        """
        Publishes a real-time price tick to a Redis Pub/Sub channel.
        This is ONLY for multi-instance replication — local delivery is handled
        directly by FeedHandlerService.handle_tick() in publish_tick_telemetry.
        """
        if not cls._is_redis_available():
            return
        start_time = time.perf_counter()
        try:
            client = cls.get_client()
            payload = json.dumps(tick_data)
            await client.publish(channel, payload)
            cls._mark_redis_success()
            cls._record_latency("publish_tick", (time.perf_counter() - start_time) * 1000.0)
        except Exception as e:
            cls._mark_redis_down(e)

    @classmethod
    async def subscribe_ticks(cls, channels: list):
        """
        Subscribes to a list of Redis Pub/Sub channels and yields incoming ticks.
        """
        if not cls._is_redis_available():
            raise ConnectionError("Redis offline circuit breaker active.")

        try:
            client = cls.get_client()
            pubsub = client.pubsub()
            await pubsub.subscribe(*channels)
            cls._mark_redis_success()
            
            try:
                async for message in pubsub.listen():
                    if message and message["type"] == "message":
                        try:
                            tick_data = json.loads(message["data"])
                            yield tick_data
                        except Exception as e:
                            logging.error(f"[REDIS_SERVICE] Error parsing Redis Pub/Sub data: {e}")
            finally:
                try:
                    await pubsub.unsubscribe()
                except Exception:
                    pass
                try:
                    await pubsub.close()
                except Exception:
                    pass
        except Exception as e:
            cls._mark_redis_down(e)
            raise

    @classmethod
    async def cache_tick(cls, symbol: str, price_data: dict, ttl_seconds: int = 86400):
        """
        Caches the latest tick in Redis key-value storage for immediate recovery lookups.
        """
        if not cls._is_redis_available():
            return
        start_time = time.perf_counter()
        try:
            client = cls.get_client()
            key = f"tick:{symbol.upper()}"
            await client.set(key, json.dumps(price_data), ex=ttl_seconds)
            cls._mark_redis_success()
            cls._record_latency("cache_tick", (time.perf_counter() - start_time) * 1000.0)
        except Exception as e:
            cls._mark_redis_down(e)

    @classmethod
    async def cache_ltp(cls, exchange: str, symbol: str, ltp: float, ttl_seconds: int = 86400):
        """
        Caches the latest LTP in Redis key-value storage using the ltp:{exchange}:{symbol} pattern.
        """
        if not cls._is_redis_available():
            return
        start_time = time.perf_counter()
        try:
            client = cls.get_client()
            key = f"ltp:{exchange.upper()}:{symbol.upper()}"
            await client.set(key, str(ltp), ex=ttl_seconds)
            cls._mark_redis_success()
            cls._record_latency("cache_ltp", (time.perf_counter() - start_time) * 1000.0)
        except Exception as e:
            cls._mark_redis_down(e)

    @classmethod
    async def get_cached_ltp(cls, exchange: str, symbol: str) -> float:
        """
        Retrieves the latest cached LTP from Redis using the ltp:{exchange}:{symbol} pattern.
        """
        if not cls._is_redis_available():
            return None
        start_time = time.perf_counter()
        try:
            client = cls.get_client()
            key = f"ltp:{exchange.upper()}:{symbol.upper()}"
            data = await client.get(key)
            cls._mark_redis_success()
            cls._record_latency("get_cached_ltp", (time.perf_counter() - start_time) * 1000.0)
            return float(data) if data else None
        except Exception as e:
            cls._mark_redis_down(e)
            return None

    @classmethod
    async def get_cached_tick(cls, symbol: str) -> dict:
        """
        Retrieves the latest cached tick from Redis.
        """
        if not cls._is_redis_available():
            return None
        start_time = time.perf_counter()
        try:
            client = cls.get_client()
            key = f"tick:{symbol.upper()}"
            data = await client.get(key)
            cls._mark_redis_success()
            cls._record_latency("get_cached_tick", (time.perf_counter() - start_time) * 1000.0)
            return json.loads(data) if data else None
        except Exception as e:
            cls._mark_redis_down(e)
            return None

    @classmethod
    async def record_active_user(cls, user_id: str, ttl_seconds: int = 300):
        """
        Tracks a user ID as active by storing it in a Redis sorted set with the current timestamp.
        """
        if not cls._is_redis_available():
            return
        start_time = time.perf_counter()
        try:
            client = cls.get_client()
            now = time.time()
            # Add user to sorted set with current timestamp as score
            await client.zadd("active_users_set", {str(user_id): now})
            # Remove users who haven't been active in the last 5 minutes (TTL)
            await client.zremrangebyscore("active_users_set", "-inf", now - ttl_seconds)
            # Set a expire on the set itself so it cleans up if no one is active
            await client.expire("active_users_set", ttl_seconds)
            cls._mark_redis_success()
            cls._record_latency("record_active_user", (time.perf_counter() - start_time) * 1000.0)
        except Exception as e:
            cls._mark_redis_down(e)

    @classmethod
    async def get_active_users_count(cls, ttl_seconds: int = 300) -> int:
        """
        Calculates total unique active users in the last 5 minutes by counting the remaining items in the sorted set.
        """
        if not cls._is_redis_available():
            return 0
        start_time = time.perf_counter()
        try:
            client = cls.get_client()
            now = time.time()
            # Clean up old active users
            await client.zremrangebyscore("active_users_set", "-inf", now - ttl_seconds)
            # Count the remaining users in the sorted set
            count = await client.zcard("active_users_set")
            cls._mark_redis_success()
            cls._record_latency("get_active_users_count", (time.perf_counter() - start_time) * 1000.0)
            return count or 0
        except Exception as e:
            cls._mark_redis_down(e)
            return 0

    @classmethod
    async def publish_subscription_event(cls, channel: str, event_data: dict):
        """
        Publishes a symbol subscription or unsubscription event across process workers.
        """
        if not cls._is_redis_available():
            return
        start_time = time.perf_counter()
        try:
            client = cls.get_client()
            payload = json.dumps(event_data)
            await client.publish(channel, payload)
            cls._mark_redis_success()
            cls._record_latency("publish_subscription_event", (time.perf_counter() - start_time) * 1000.0)
        except Exception as e:
            cls._mark_redis_down(e)

    @classmethod
    async def subscribe_subscription_events(cls, channels: list):
        """
        Subscribes to Redis channels for cross-worker symbol subscription synchronization.
        """
        if not cls._is_redis_available():
            raise ConnectionError("Redis offline circuit breaker active.")

        try:
            client = cls.get_client()
            pubsub = client.pubsub()
            await pubsub.subscribe(*channels)
            cls._mark_redis_success()
            
            try:
                async for message in pubsub.listen():
                    if message and message["type"] == "message":
                        try:
                            event_data = json.loads(message["data"])
                            yield event_data
                        except Exception as e:
                            logging.error(f"[REDIS_SERVICE] Error parsing Redis subscription event data: {e}")
            finally:
                try:
                    await pubsub.unsubscribe()
                except Exception:
                    pass
                try:
                    await pubsub.close()
                except Exception:
                    pass
        except Exception as e:
            cls._mark_redis_down(e)
            raise

