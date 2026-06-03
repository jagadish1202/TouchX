import asyncio
import json
import logging
import struct
import websockets
from typing import Set, Dict, Tuple
from app.services.redis_service import RedisService

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("[MARKET_DATA_SERVICE]")


def is_indian_market_open() -> bool:
    from datetime import datetime, timezone, timedelta

    # India is UTC + 5:30
    ist_offset = timezone(timedelta(hours=5, minutes=30))
    now = datetime.now(timezone.utc).astimezone(ist_offset)

    # Check weekend (Saturday = 5, Sunday = 6)
    if now.weekday() >= 5:
        return False

    # Indian market hours: 9:15 AM to 3:30 PM
    start_time = now.replace(hour=9, minute=15, second=0, microsecond=0)
    end_time = now.replace(hour=15, minute=30, second=0, microsecond=0)

    return start_time <= now <= end_time


class MarketDataService:
    """
    Centralized Real-Time Market Data Service.
    Orchestrates the Dhan WebSocket binary feed, parses ticks,
    publishes to Redis Pub/Sub, and manages a fallback simulated stream in Sandbox mode.
    """

    _active_security_ids: Set[str] = set()
    _active_symbols_map: Dict[
        str, Tuple[str, str]
    ] = {}  # security_id -> (exchange, symbol)

    _dhan_ws_task: asyncio.Task = None
    _mock_generator_task: asyncio.Task = None
    _dhan_ws_connection = None

    _broker_credentials: Dict[str, str] = (
        None  # {"access_token": ..., "client_id": ...}
    )

    @classmethod
    async def update_active_symbols(
        cls,
        all_active_ids: Set[str],
        security_id: str = None,
        exchange: str = None,
        symbol: str = None,
        is_subscribe: bool = None,
        exchange_segment: str = None,
    ):
        """
        Dynamically updates the active subscription set.
        If a live Dhan connection is running, sends immediate subscription frames to Dhan.
        """
        cls._active_security_ids = all_active_ids
        if security_id and exchange and symbol:
            cls._active_symbols_map[security_id] = (exchange, symbol, exchange_segment)

        # Send dynamic frames to the live connection if active
        if cls._dhan_ws_connection and is_subscribe is not None and security_id:
            await cls.send_dhan_subscription(
                security_id, exchange, symbol, is_subscribe, exchange_segment
            )

    @classmethod
    def set_broker_credentials(cls, access_token: str, client_id: str):
        """
        Sets broker credentials and re-orchestrates the tick streams between Live and Sandbox.
        """
        is_mock = (
            not access_token or "mock" in access_token.lower() or len(access_token) < 10
        )

        new_creds = (
            None if is_mock else {"access_token": access_token, "client_id": client_id}
        )

        # Check if credentials have actually changed to prevent duplicate re-connect cycles
        if cls._broker_credentials == new_creds:
            return

        cls._broker_credentials = new_creds
        logger.info(
            f"Re-orchestrating market data stream. Live Mode: {new_creds is not None}"
        )

        # Trigger background clean restart
        asyncio.create_task(cls.reorchestrate_streams())

    @classmethod
    async def reorchestrate_streams(cls):
        """
        Safely stops existing tasks and spawns the appropriate active stream.
        """
        if cls._dhan_ws_task:
            cls._dhan_ws_task.cancel()
            cls._dhan_ws_task = None

        if cls._mock_generator_task:
            cls._mock_generator_task.cancel()
            cls._mock_generator_task = None

        cls._dhan_ws_connection = None

        if cls._broker_credentials:
            logger.info("Initializing Live Dhan WebSocket stream...")
            cls._dhan_ws_task = asyncio.create_task(cls.run_dhan_ws())
        else:
            logger.info("Initializing Mock simulated tick stream...")
            cls._mock_generator_task = asyncio.create_task(cls.run_mock_generator())

    @classmethod
    async def send_dhan_subscription(
        cls, security_id: str, exchange: str, symbol: str, is_subscribe: bool, exchange_segment: str = None
    ):
        """
        Formats and sends a subscription/unsubscription JSON frame to Dhan WebSocket.
        """
        if not cls._dhan_ws_connection:
            return

        if not exchange_segment:
            is_option = symbol and (
                " CE" in symbol
                or " PE" in symbol
                or "-CE" in symbol
                or "-PE" in symbol
                or symbol.endswith("CE")
                or symbol.endswith("PE")
            )
            is_index = symbol and (
                symbol
                in ["NIFTY", "BANKNIFTY", "FINNIFTY", "MIDCPNIFTY", "SENSEX", "BANKEX"]
                or security_id in ["13", "25", "27", "28", "51", "52"]
            )

            exchange_segment = "NSE_EQ"
            ex_upper = (exchange or "NSE").upper()
            if is_index:
                exchange_segment = "IDX_I"
            elif ex_upper == "NSE":
                exchange_segment = "NSE_FNO" if is_option else "NSE_EQ"
            elif ex_upper == "BSE":
                exchange_segment = "BSE_FNO" if is_option else "BSE_EQ"
            elif ex_upper == "MCX":
                exchange_segment = "MCX_COMM"

        msg = {
            "RequestCode": 17 if is_subscribe else 18,  # 17 = Quote, 18 = Unsubscribe
            "InstrumentCount": 1,
            "InstrumentList": [
                {"ExchangeSegment": exchange_segment, "SecurityId": int(security_id)}
            ],
        }

        try:
            await cls._dhan_ws_connection.send(json.dumps(msg))
            logger.info(
                f"Sent Dhan WS subscription for {symbol} ({security_id}, {exchange_segment}), sub={is_subscribe}"
            )
        except Exception as e:
            logger.error(f"Error writing subscription frame to Dhan: {e}")

    @classmethod
    async def run_dhan_ws(cls):
        """
        Manages the persistent, self-healing live connection to Dhan's binary market feed.
        """
        while True:
            if not cls._broker_credentials:
                await asyncio.sleep(2)
                continue

            token = cls._broker_credentials["access_token"]
            client_id = cls._broker_credentials["client_id"]
            ws_url = f"wss://api-feed.dhan.co?version=2&token={token}&clientId={client_id}&authType=2"

            try:
                logger.info("Opening socket connection to Dhan API-feed...")
                async with websockets.connect(ws_url) as ws:
                    cls._dhan_ws_connection = ws
                    logger.info("Dhan WebSocket connection established successfully!")

                    # Bulk subscribe all symbols that are already registered globally
                    for sec_id in list(cls._active_security_ids):
                        val = cls._active_symbols_map.get(sec_id)
                        if val:
                            if len(val) == 3:
                                exchange, symbol, exchange_segment = val
                            else:
                                exchange, symbol = val
                                exchange_segment = None
                        else:
                            exchange, symbol = "NSE", ""
                            exchange_segment = None

                        await cls.send_dhan_subscription(
                            sec_id, exchange, symbol, is_subscribe=True, exchange_segment=exchange_segment
                        )

                    async for message in ws:
                        await cls.process_dhan_message(message)
            except asyncio.CancelledError:
                logger.info("Dhan WebSocket task cancelled.")
                break
            except Exception as e:
                logger.error(
                    f"Dhan WebSocket connection error: {e}. Retrying in 5 seconds..."
                )
                cls._dhan_ws_connection = None
                await asyncio.sleep(5)

    @classmethod
    async def process_dhan_message(cls, data):
        """
        Unpacks Dhan's low-latency binary frames using high-performance C-struct unpackers.
        Broadcasts parsed JSON to Redis Pub/Sub.
        """
        try:
            if isinstance(data, bytes):
                if len(data) < 8:
                    return

                # Unpack Header (8 bytes): response_code (1B), message_length (2h), exchange_segment (1B), security_id (4i)
                response_code, msg_len, exch_seg, sec_id = struct.unpack_from(
                    "<B h B i", data, 0
                )
                sec_id_str = str(sec_id)

                last_price = 0.0
                day_high = 0.0
                day_low = 0.0

                if (
                    response_code == 2
                ):  # Ticker Packet (8 header + 4 value = 12 bytes minimum)
                    if len(data) >= 12:
                        last_price = struct.unpack_from("<f", data, 8)[0]
                elif response_code == 4:  # Quote Packet (50 bytes minimum)
                    if len(data) >= 50:
                        last_price = struct.unpack_from("<f", data, 8)[0]
                        day_high = struct.unpack_from("<f", data, 42)[0]
                        day_low = struct.unpack_from("<f", data, 46)[0]
                elif response_code == 8:  # Full Packet (62 bytes minimum)
                    if len(data) >= 62:
                        last_price = struct.unpack_from("<f", data, 8)[0]
                        day_high = struct.unpack_from("<f", data, 54)[0]
                        day_low = struct.unpack_from("<f", data, 58)[0]

                if last_price > 0:
                    tick_payload = {
                        "action": "feed",
                        "securityId": sec_id_str,
                        "last_price": round(last_price, 2),
                    }
                    if day_high > 0 and day_low > 0:
                        tick_payload["ohlc"] = {
                            "high": round(day_high, 2),
                            "low": round(day_low, 2),
                        }

                    # Publish to Redis Pub/Sub and cache concurrently in background task
                    asyncio.create_task(cls._publish_and_cache(sec_id_str, tick_payload))
            else:
                logger.info(f"Dhan text status message received: {data}")
        except Exception as e:
            logger.error(f"Failed to decode binary Dhan packet: {e}")

    @classmethod
    async def _publish_and_cache(cls, sec_id_str: str, tick_payload: dict):
        """
        Publishes the tick to Redis Pub/Sub and updates the cache concurrently in the background.
        """
        try:
            await asyncio.gather(
                RedisService.publish_tick(f"ticks:{sec_id_str}", tick_payload),
                RedisService.cache_tick(sec_id_str, tick_payload),
                return_exceptions=True
            )
        except Exception as e:
            logger.error(f"[MARKET_DATA_SERVICE] Error in background Redis publish/cache for {sec_id_str}: {e}")


    @classmethod
    async def run_mock_generator(cls):
        """
        Background worker simulating real-time market ticks in Sandbox mode.
        Walks prices smoothly to provide real-time updates to option chains, positions, and indices.
        """
        import random

        base_prices: Dict[str, float] = {}

        while True:
            try:
                active_ids = list(cls._active_security_ids)
                if not active_ids:
                    await asyncio.sleep(1)
                    continue

                for sec_id in active_ids:
                    exchange, symbol = cls._active_symbols_map.get(sec_id, ("NSE", ""))

                    if sec_id not in base_prices:
                        # Establish a realistic base price based on common indices/symbols
                        symbol_upper = symbol.upper()
                        bp = 23907.15  # Default NIFTY
                        if "SENSEX" in symbol_upper:
                            bp = 75867.80
                        elif "BANKEX" in symbol_upper:
                            bp = 62096.22
                        elif "BANKNIFTY" in symbol_upper:
                            bp = 54853.85
                        elif "FINNIFTY" in symbol_upper:
                            bp = 25788.30
                        elif "MIDCPNIFTY" in symbol_upper:
                            bp = 14705.95
                        elif "CE" in symbol_upper or "PE" in symbol_upper:
                            bp = random.uniform(50.0, 450.0)
                        else:
                            bp = random.uniform(150.0, 1800.0)
                        base_prices[sec_id] = bp

                    current_price = base_prices[sec_id]
                    price_change_pct = random.uniform(-0.001, 0.001)
                    new_price = max(1.0, current_price * (1 + price_change_pct))
                    base_prices[sec_id] = new_price

                    tick_payload = {
                        "action": "feed",
                        "securityId": sec_id,
                        "last_price": round(new_price, 2),
                    }

                    symbol_upper = symbol.upper()
                    high_val = round(new_price * 1.005, 2)
                    low_val = round(new_price * 0.995, 2)
                    if "SENSEX" in symbol_upper:
                        high_val = 76100.00
                        low_val = 75600.00
                    elif "BANKEX" in symbol_upper:
                        high_val = 62400.00
                        low_val = 61800.00
                    elif "BANKNIFTY" in symbol_upper:
                        high_val = 55100.00
                        low_val = 54600.00
                    elif "FINNIFTY" in symbol_upper:
                        high_val = 25950.00
                        low_val = 25600.00
                    elif "MIDCPNIFTY" in symbol_upper:
                        high_val = 14760.35
                        low_val = 14651.20
                    elif "NIFTY" in symbol_upper:
                        high_val = 24000.00
                        low_val = 23800.00

                    tick_payload["ohlc"] = {
                        "high": high_val,
                        "low": low_val,
                    }

                    # Publish to Redis Pub/Sub and cache in Redis key-value storage
                    await RedisService.publish_tick(f"ticks:{sec_id}", tick_payload)
                    await RedisService.cache_tick(sec_id, tick_payload)

                # Feed frequency throttling: 1 second step
                await asyncio.sleep(1.0)
            except asyncio.CancelledError:
                logger.info("Mock Tick Generator task cancelled.")
                break
            except Exception as e:
                logger.error(f"Error inside mock tick loop: {e}")
                await asyncio.sleep(1)
