import redis.asyncio as aioredis
from app.core.config import settings
import json
import logging

class RedisService:
    """
    Centralized Redis Connection Manager & Pub/Sub Event Bus.
    Supports low-latency tick broadcasting and multi-client state synchronization.
    """
    _redis_client = None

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
        """
        try:
            client = cls.get_client()
            payload = json.dumps(tick_data)
            await client.publish(channel, payload)
        except Exception as e:
            logging.error(f"[REDIS_SERVICE] Error publishing tick to Redis: {e}")

    @classmethod
    async def subscribe_ticks(cls, channels: list):
        """
        Subscribes to a list of Redis Pub/Sub channels and yields incoming ticks.
        """
        client = cls.get_client()
        pubsub = client.pubsub()
        await pubsub.subscribe(*channels)
        
        try:
            async for message in pubsub.listen():
                if message and message["type"] == "message":
                    try:
                        tick_data = json.loads(message["data"])
                        yield tick_data
                    except Exception as e:
                        logging.error(f"[REDIS_SERVICE] Error parsing Redis Pub/Sub data: {e}")
        finally:
            await pubsub.unsubscribe()
            await pubsub.close()

    @classmethod
    async def cache_tick(cls, symbol: str, price_data: dict, ttl_seconds: int = 86400):
        """
        Caches the latest tick in Redis key-value storage for immediate recovery lookups.
        """
        try:
            client = cls.get_client()
            key = f"tick:{symbol.upper()}"
            await client.set(key, json.dumps(price_data), ex=ttl_seconds)
        except Exception as e:
            logging.error(f"[REDIS_SERVICE] Error caching tick in Redis: {e}")

    @classmethod
    async def get_cached_tick(cls, symbol: str) -> dict:
        """
        Retrieves the latest cached tick from Redis.
        """
        try:
            client = cls.get_client()
            key = f"tick:{symbol.upper()}"
            data = await client.get(key)
            return json.loads(data) if data else None
        except Exception as e:
            logging.error(f"[REDIS_SERVICE] Error retrieving cached tick: {e}")
            return None
