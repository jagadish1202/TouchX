import json
import logging
import asyncio
from typing import Dict, Any, List, Optional

try:
    # pyrefly: ignore [missing-import]
    from aiokafka import AIOKafkaProducer, AIOKafkaConsumer
    AIOKAFKA_AVAILABLE = True
except ImportError:
    AIOKafkaProducer = None
    AIOKafkaConsumer = None
    AIOKAFKA_AVAILABLE = False

logger = logging.getLogger("[KAFKA_SERVICE]")

class KafkaServiceManager:
    """
    Asynchronous Kafka Service Manager.
    Pipes ticks and order events into Kafka.
    Runs a background consumer loop that consumes ticks from Kafka
    and publishes/caches them in Redis.
    """
    _producer: Optional[AIOKafkaProducer] = None
    _consumer: Optional[AIOKafkaConsumer] = None
    _consumer_task: Optional[asyncio.Task] = None
    _broker_url: Optional[str] = None
    _running: bool = False

    @classmethod
    async def initialize(cls, broker_url: str):
        """
        Attempts connection to the Kafka broker.
        Also starts the background consumer loop if connection succeeds.
        """
        cls._broker_url = broker_url
        cls._running = True

        try:
            if not AIOKAFKA_AVAILABLE:
                raise ImportError("aiokafka package not installed in the environment.")
            
            logger.info(f"Attempting connection to Kafka Broker at {broker_url}...")
            # We set a short timeout so it doesn't hang app startup when no broker is running
            cls._producer = AIOKafkaProducer(
                bootstrap_servers=broker_url,
                request_timeout_ms=2500
            )
            # Start the producer to test connectivity
            await cls._producer.start()
            logger.info(f"Successfully connected to Kafka Broker at {broker_url}!")
            
            # Start background consumer loop
            cls._consumer_task = asyncio.create_task(cls._consume_loop())
        except Exception as e:
            cls._producer = None
            logger.error(
                f"[KAFKA_SERVICE] Broker connection to {broker_url} failed: {e}. "
                "Service disabled."
            )

    @classmethod
    async def publish_event(cls, topic: str, key: str, value: dict):
        """
        Publishes a message to a Kafka topic.
        """
        if not cls._producer:
            logger.error(f"Cannot publish event to topic {topic}: Kafka producer not initialized.")
            return

        try:
            key_bytes = str(key).encode("utf-8") if key else None
            value_bytes = json.dumps(value).encode("utf-8")
            await cls._producer.send_and_wait(topic, value=value_bytes, key=key_bytes)
            logger.info(f"Published message to Kafka topic {topic} (key: {key})")
        except Exception as e:
            logger.error(f"Failed to publish event to Kafka topic {topic}: {e}")

    @classmethod
    async def _consume_loop(cls):
        """
        Asynchronous consumer loop running in the background.
        Reads messages from the Kafka ticks topic and pushes them directly
        into FeedHandlerService for zero-hop broadcasting.
        Also caches LTP in Redis for persistence/recovery.
        """
        from app.services.feed_handler_service import FeedHandlerService
        from app.services.redis_service import RedisService

        try:
            import uuid
            cls._consumer = AIOKafkaConsumer(
                "ticks",
                bootstrap_servers=cls._broker_url,
                group_id=f"touchx-tick-group-{uuid.uuid4()}",
                auto_offset_reset="latest",
                enable_auto_commit=True
            )
            await cls._consumer.start()
            logger.info("Kafka Consumer started successfully on topic 'ticks'.")

            try:
                while cls._running:
                    msg_pack = await cls._consumer.getmany(timeout_ms=500)
                    for tp, messages in msg_pack.items():
                        for msg in messages:
                            try:
                                tick_payload = json.loads(msg.value.decode("utf-8"))
                                sec_id = msg.key.decode("utf-8") if msg.key else tick_payload.get("securityId")
                                if sec_id:
                                    # Push directly into FeedHandlerService (no Redis Pub/Sub round-trip)
                                    FeedHandlerService.handle_tick(tick_payload)

                                    # Cache LTP in Redis for persistence/recovery only
                                    symbol = tick_payload.get("symbol")
                                    exchange = tick_payload.get("exchange", "NSE")
                                    last_price = tick_payload.get("last_price")
                                    if symbol and last_price is not None:
                                        asyncio.create_task(
                                            RedisService.cache_ltp(exchange, symbol, float(last_price))
                                        )
                            except Exception as ex:
                                logger.error(f"Error parsing consumed Kafka tick message: {ex}")
            finally:
                await cls._consumer.stop()
                cls._consumer = None
                logger.info("Kafka Consumer closed gracefully.")
        except Exception as e:
            logger.error(f"Kafka Consumer failed to start/run: {e}.")

    @classmethod
    async def close(cls):
        """
        Cleans up and closes active producer/consumer loops.
        """
        cls._running = False

        # Stop background consumer task (its finally block closes the consumer)
        if cls._consumer_task:
            cls._consumer_task.cancel()
            try:
                await cls._consumer_task
            except asyncio.CancelledError:
                pass
            cls._consumer_task = None

        # Stop producer connection
        if cls._producer:
            try:
                await cls._producer.stop()
                logger.info("Kafka Producer connection closed.")
            except Exception as e:
                logger.error(f"Error stopping Kafka Producer: {e}")
            finally:
                cls._producer = None
