from app.core.http_client import HttpClient
import asyncio
import json
import logging
import struct
import time
import websockets
from typing import Set, Dict, Tuple
from app.services.feed_handler_service import FeedHandlerService, InMemoryTickStore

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

    _active_security_ids: Set[str] = {"13", "25", "27", "442", "51", "69"}
    _active_symbols_map: Dict[str, Tuple[str, str, str]] = {
        "13": ("NSE", "NIFTY", "IDX_I"),
        "25": ("NSE", "BANKNIFTY", "IDX_I"),
        "27": ("NSE", "FINNIFTY", "IDX_I"),
        "442": ("NSE", "MIDCPNIFTY", "IDX_I"),
        "51": ("BSE", "SENSEX", "IDX_I"),
        "69": ("BSE", "BANKEX", "IDX_I"),
    }

    _dhan_ws_task: asyncio.Task = None
    _dhan_ws_connection = None
    
    _zerodha_ws_task: asyncio.Task = None
    _zerodha_ws_connection = None
    
    _upstox_poller_task: asyncio.Task = None

    _angelone_ws_task: asyncio.Task = None
    _angelone_ws_connection = None

    _zebu_ws_task: asyncio.Task = None
    _zebu_ws_connection = None
    _zebu_poller_task: asyncio.Task = None

    _fivepaisa_ws_task: asyncio.Task = None
    _fivepaisa_ws_connection = None

    _fyers_poller_task: asyncio.Task = None
    _kotakneo_ws_task: asyncio.Task = None
    _kotakneo_ws = None

    _dhan_status: Dict = {"status": "idle"}
    _zerodha_status: Dict = {"status": "idle"}
    _upstox_status: Dict = {"status": "idle"}
    _angelone_status: Dict = {"status": "idle"}
    _zebu_status: Dict = {"status": "idle"}
    _zebu_quotes: Dict[str, dict] = {}
    _dhan_to_zebu_token_map: Dict[str, str] = {}
    _zebu_to_dhan_token_map: Dict[str, str] = {}
    _fivepaisa_status: Dict = {"status": "idle"}
    _fivepaisa_quotes: Dict[str, dict] = {}
    _fyers_status: Dict = {"status": "idle"}
    _kotakneo_status: Dict = {"status": "idle"}

    _broker_credentials: Dict[str, str] = None
    _last_ticks: list[dict] = []
    _last_market_tick: float = 0.0
    _subscription_sync_task: asyncio.Task = None

    @classmethod
    async def ensure_active_broker_credentials(cls):
        """
        Auto-resolves active broker credentials from DB if not set,
        ensuring real-time price feeds stay active continuously.
        """
        if cls._broker_credentials and cls._broker_credentials.get("access_token"):
            return cls._broker_credentials

        try:
            from app.db.session import async_session_maker
            from app.db.models import Broker
            from sqlalchemy import select

            async with async_session_maker() as db:
                result = await db.execute(
                    select(Broker).filter(
                        Broker.status == 'active',
                        Broker.access_token.isnot(None),
                        Broker.access_token != ''
                    ).order_by(Broker.updated_at.desc()).limit(1)
                )
                broker = result.scalar_one_or_none()
                if broker:
                    cls.set_broker_credentials(
                        broker.broker_name,
                        broker.access_token,
                        broker.client_id,
                        broker.bind_ip,
                        getattr(broker, 'data_access_token', None)
                    )
                    logger.info(f"Auto-resolved active broker credentials from DB: {broker.broker_name} ({broker.client_id})")
                    return cls._broker_credentials
        except Exception as e:
            logger.error(f"Failed to auto-resolve active broker credentials: {e}")

        return None


    @classmethod
    def start_subscription_sync_listener(cls):
        if cls._subscription_sync_task is None or cls._subscription_sync_task.done():
            cls._subscription_sync_task = asyncio.create_task(cls._listen_to_subscription_events())
            logger.info("MarketDataService cross-worker subscription sync listener started.")

    @classmethod
    async def _listen_to_subscription_events(cls):
        from app.services.redis_service import RedisService
        while True:
            try:
                async for event in RedisService.subscribe_subscription_events(["market_data_subscriptions"]):
                    symbols_map = event.get("symbols_map", {})
                    for sec_id, info in symbols_map.items():
                        if isinstance(info, list) and len(info) >= 2:
                            cls._active_symbols_map[sec_id] = tuple(info)

                    all_active_ids = set(event.get("all_active_ids", []))
                    if all_active_ids:
                        await cls.update_active_symbols(
                            all_active_ids=all_active_ids,
                            security_id=event.get("security_id"),
                            exchange=event.get("exchange"),
                            symbol=event.get("symbol"),
                            is_subscribe=event.get("is_subscribe"),
                            exchange_segment=event.get("exchange_segment"),
                            is_from_redis_sync=True
                        )
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.warning(f"Subscription sync listener offline ({e}). Retrying in 5s...")
                await asyncio.sleep(5)


    @classmethod
    async def publish_tick_telemetry(cls, tick_payload: dict):
        # Update last market tick timestamp for all broker watchdogs
        cls._last_market_tick = time.time()

        if not hasattr(cls, "_last_ticks") or cls._last_ticks is None:
            cls._last_ticks = []
        cls._last_ticks.append(dict(tick_payload))
        if len(cls._last_ticks) > 10:
            cls._last_ticks.pop(0)

        # Ensure t_provider is always present (fallback to t_recv)
        if "t_provider" not in tick_payload:
            tick_payload["t_provider"] = tick_payload.get("t_recv") or int(time.time() * 1000)

        # Update local in-memory tick store directly for zero-latency local fallback
        sec_id = tick_payload.get("securityId")
        symbol = tick_payload.get("symbol")
        if sec_id:
            InMemoryTickStore.set(sec_id, tick_payload)
        if symbol:
            InMemoryTickStore.set(symbol, tick_payload)

        # Push to FeedHandlerService queue directly for local WebSocket clients
        logger.debug(
            f"TICK: {tick_payload.get('securityId')} "
            f"{tick_payload.get('symbol')} "
            f"{tick_payload.get('last_price')}"
        )
        FeedHandlerService.handle_tick(tick_payload)

        # Offload Redis publish to a fire-and-forget background task
        # so this method returns instantly and never blocks the WS reader loop
        from app.services.redis_service import RedisService
        asyncio.create_task(RedisService.publish_tick("market_data_ticks", tick_payload))

    @classmethod
    async def resolve_instrument_info_from_db(cls, sec_id: str) -> tuple:
        """
        Attempts to resolve the exchange, symbol, and exchange_segment for a given security_id
        from the database (DhanInstrument) to auto-heal missing subscription details.
        Returns a tuple: (exchange, symbol, exchange_segment) or None if not found/error.
        """
        if not sec_id:
            return None
            
        try:
            from app.db.session import async_session_maker
            from app.db.models import DhanInstrument
            from sqlalchemy import select
            
            async with async_session_maker() as session:
                query = select(DhanInstrument.exchange, DhanInstrument.trading_symbol, DhanInstrument.instrument_type).filter(DhanInstrument.security_id == str(sec_id)).limit(1)
                res_db = await session.execute(query)
                row = res_db.first()
                if row:
                    db_exch, db_sym, db_inst_type = row[0], row[1], row[2]
                    # Deduce segment
                    is_option = "CE" in db_sym.upper() or "PE" in db_sym.upper()
                    is_future = db_inst_type and ("FUT" in db_inst_type.upper() or "FUT" in db_sym.upper())
                    is_fno = is_option or is_future
                    ex_upper = db_exch.upper() if db_exch else "NSE"
                    
                    is_index = db_sym.upper() in ["NIFTY", "BANKNIFTY", "FINNIFTY", "MIDCPNIFTY", "SENSEX", "BANKEX"] or str(sec_id) in ["13", "25", "27", "442", "51", "69"]
                    
                    if is_index:
                        segment = "IDX_I"
                    elif ex_upper == "BSE":
                        segment = "BSE_FNO" if is_fno else "BSE_EQ"
                    elif ex_upper == "MCX":
                        segment = "MCX_COMM"
                    else:
                        segment = "NSE_FNO" if is_fno else "NSE_EQ"
                    
                    # Update active symbols map
                    cls._active_symbols_map[sec_id] = (db_exch, db_sym, segment)
                    logger.info(f"Self-healed instrument lookup for sec_id={sec_id} from DB: {db_sym} ({db_exch}, {segment})")
                    return (db_exch, db_sym, segment)
        except Exception as e:
            logger.error(f"Failed self-healing database lookup for sec_id={sec_id}: {e}")
            
        # Fallback for index IDs if DB query fails
        sec_id_str = str(sec_id)
        if sec_id_str in ["13", "25", "27", "442", "51", "69"]:
            index_names = {
                "13": "NIFTY",
                "25": "BANKNIFTY",
                "27": "FINNIFTY",
                "442": "MIDCPNIFTY",
                "51": "SENSEX",
                "69": "BANKEX"
            }
            name = index_names.get(sec_id_str, "NIFTY")
            cls._active_symbols_map[sec_id] = ("NSE", name, "IDX_I")
            return ("NSE", name, "IDX_I")
            
        return None

    @classmethod
    async def resolve_upstox_key_by_security_id(cls, sec_id: str) -> str:
        if not sec_id:
            return None
            
        sec_id_str = str(sec_id)
        if sec_id_str == "13":
            return "NSE_INDEX|Nifty 50"
        elif sec_id_str == "25":
            return "NSE_INDEX|Nifty Bank"
        elif sec_id_str == "27":
            return "NSE_INDEX|Nifty Fin Service"
        elif sec_id_str == "442":
            return "NSE_INDEX|NIFTY MID SELECT"
        elif sec_id_str == "51":
            return "BSE_INDEX|SENSEX"
        elif sec_id_str == "69":
            return "BSE_INDEX|BANKEX"
            
        if "|" in sec_id_str:
            return sec_id_str
            
        try:
            from sqlalchemy import select
            from app.db.session import async_session_maker
            from app.db.models import UpstoxInstrument
            async with async_session_maker() as session:
                stmt = select(UpstoxInstrument).filter(UpstoxInstrument.security_id == sec_id_str).limit(1)
                db_res = await session.execute(stmt)
                inst_item = db_res.scalars().first()
                if inst_item:
                    exch = inst_item.exchange.upper()
                    inst_type = (inst_item.instrument_type or "").upper()
                    is_fno = any(term in inst_type for term in ["OPT", "FUT", "FO"]) or any(term in (inst_item.trading_symbol or "").upper() for term in ["CE", "PE"])
                    
                    if exch == "NSE":
                        exch_segment = "NSE_FO" if is_fno else "NSE_EQ"
                    elif exch == "BSE":
                        exch_segment = "BSE_FO" if is_fno else "BSE_EQ"
                    else:
                        exch_segment = exch
                        
                    return f"{exch_segment}|{inst_item.security_id}"
        except Exception as db_err:
            logger.error(f"Error resolving Upstox key by security_id {sec_id}: {db_err}")
            
        return None

    @classmethod
    async def update_active_symbols(
        cls,
        all_active_ids: Set[str],
        security_id: str = None,
        exchange: str = None,
        symbol: str = None,
        is_subscribe: bool = None,
        exchange_segment: str = None,
        is_from_redis_sync: bool = False,
    ):
        """
        Dynamically updates the active subscription set.
        Sends immediate subscription/unsubscription frames to the active live connection.
        """
        old_ids = set(cls._active_security_ids)
        new_ids = set(all_active_ids)

        if security_id and exchange and symbol:
            cls._active_symbols_map[security_id] = (exchange, symbol, exchange_segment)

        to_add = new_ids - old_ids
        to_remove = old_ids - new_ids

        cls._active_security_ids = new_ids

        if not is_from_redis_sync and (to_add or to_remove or security_id):
            try:
                from app.services.redis_service import RedisService
                sub_event = {
                    "all_active_ids": list(new_ids),
                    "security_id": security_id,
                    "exchange": exchange,
                    "symbol": symbol,
                    "is_subscribe": is_subscribe,
                    "exchange_segment": exchange_segment,
                    "symbols_map": {k: list(v) if isinstance(v, tuple) else v for k, v in cls._active_symbols_map.items()}
                }
                asyncio.create_task(RedisService.publish_subscription_event("market_data_subscriptions", sub_event))
            except Exception as e:
                logger.debug(f"Failed to publish subscription event to Redis: {e}")

        broker_name = "DHAN"
        if cls._broker_credentials:
            broker_name = cls._broker_credentials.get("broker_name", "DHAN").upper()


        if broker_name == "DHAN" and cls._dhan_ws_connection:
            for sec_id in to_add:
                val = cls._active_symbols_map.get(sec_id)
                if not val:
                    val = await cls.resolve_instrument_info_from_db(sec_id)
                if val:
                    exch_val = val[0]
                    sym_val = val[1]
                    seg_val = val[2] if len(val) == 3 else None
                else:
                    exch_val, sym_val, seg_val = "NSE", "", None
                logger.info(f"Dhan WebSocket Subscription adding sec_id={sec_id} symbol={sym_val} segment={seg_val}")
                await cls.send_dhan_subscription(
                    sec_id, exch_val, sym_val, is_subscribe=True, exchange_segment=seg_val
                )

            for sec_id in to_remove:
                val = cls._active_symbols_map.get(sec_id)
                if val:
                    exch_val = val[0]
                    sym_val = val[1]
                    seg_val = val[2] if len(val) == 3 else None
                else:
                    exch_val, sym_val, seg_val = "NSE", "", None
                logger.info(f"Dhan WebSocket Subscription removing sec_id={sec_id} symbol={sym_val} segment={seg_val}")
                await cls.send_dhan_subscription(
                    sec_id, exch_val, sym_val, is_subscribe=False, exchange_segment=seg_val
                )
                cls._active_symbols_map.pop(sec_id, None)

        elif broker_name == "ZERODHA" and cls._zerodha_ws_connection:
            if to_add:
                await cls.send_zerodha_subscription(list(to_add), is_subscribe=True)
            if to_remove:
                await cls.send_zerodha_subscription(list(to_remove), is_subscribe=False)
                for sec_id in to_remove:
                    cls._active_symbols_map.pop(sec_id, None)

        elif broker_name == "ANGELONE" and cls._angelone_ws_connection:
            for sec_id in to_add:
                val = cls._active_symbols_map.get(sec_id)
                if not val:
                    val = await cls.resolve_instrument_info_from_db(sec_id)
                if val:
                    exch_val = val[0]
                    sym_val = val[1]
                else:
                    exch_val, sym_val = "NSE", ""
                await cls.send_angelone_subscription(
                    sec_id, exch_val, sym_val, is_subscribe=True
                )

            for sec_id in to_remove:
                val = cls._active_symbols_map.get(sec_id)
                if val:
                    exch_val = val[0]
                    sym_val = val[1]
                else:
                    exch_val, sym_val = "NSE", ""
                await cls.send_angelone_subscription(
                    sec_id, exch_val, sym_val, is_subscribe=False
                )
                cls._active_symbols_map.pop(sec_id, None)

        elif broker_name == "ZEBU" and cls._zebu_ws_connection:
            if to_add:
                await cls.send_zebu_subscription(list(to_add), is_subscribe=True)
            if to_remove:
                await cls.send_zebu_subscription(list(to_remove), is_subscribe=False)
                for sec_id in to_remove:
                    cls._active_symbols_map.pop(sec_id, None)

        elif broker_name in ["FIVEPAISA", "5PAISA"] and cls._fivepaisa_ws_connection:
            if to_add:
                await cls.send_fivepaisa_subscription(list(to_add), is_subscribe=True)
            if to_remove:
                await cls.send_fivepaisa_subscription(list(to_remove), is_subscribe=False)
                for sec_id in to_remove:
                    cls._active_symbols_map.pop(sec_id, None)

        elif broker_name == "UPSTOX":
            # Upstox uses a REST poller (run_upstox_poller) instead of a WebSocket,
            # so no subscription frames need to be sent. But we must still clean up
            # _active_symbols_map for removed symbols so the poller stops tracking them.
            for sec_id in to_remove:
                cls._active_symbols_map.pop(sec_id, None)

        elif broker_name == "FYERS":
            access_token = cls._broker_credentials.get("access_token")
            if access_token:
                from app.services.fyers_service import FyersService
                symbols_to_add = []
                for sec_id in to_add:
                    val = cls._active_symbols_map.get(sec_id)
                    if val:
                        symbols_to_add.append(sec_id)
                
                symbols_to_remove = []
                for sec_id in to_remove:
                    val = cls._active_symbols_map.get(sec_id)
                    if val:
                        symbols_to_remove.append(sec_id)
                
                if symbols_to_add:
                    logger.info(f"Subscribing Fyers symbols via DataApi: {symbols_to_add}")
                    asyncio.create_task(FyersService.subscribe_symbols(access_token, symbols_to_add))
                
                if symbols_to_remove:
                    logger.info(f"Unsubscribing Fyers symbols via DataApi: {symbols_to_remove}")
                    asyncio.create_task(FyersService.unsubscribe_symbols(access_token, symbols_to_remove))
                    for sec_id in to_remove:
                        cls._active_symbols_map.pop(sec_id, None)
        elif broker_name == "KOTAKNEO" and cls._kotakneo_ws:
            if to_add:
                inst_tokens_add = []
                for sec_id in to_add:
                    val = cls._active_symbols_map.get(sec_id)
                    if val:
                        exchange, symbol = val[0], val[1]
                        is_option = any(term in symbol for term in [" CE", " PE"])
                        segment = "nse_fo" if is_option else "nse_cm"
                    else:
                        segment = "nse_cm"
                    inst_tokens_add.append({"instrument_token": str(sec_id), "exchange_segment": segment})
                try:
                    logger.info(f"Subscribing Kotak Neo symbols: {inst_tokens_add}")
                    cls._kotakneo_ws.get_live_feed(inst_tokens_add, isIndex=False, isDepth=False)
                except Exception as e:
                    logger.error(f"Error adding subscriptions to Kotak Neo WS: {e}")
            if to_remove:
                inst_tokens_rem = []
                for sec_id in to_remove:
                    val = cls._active_symbols_map.get(sec_id)
                    if val:
                        exchange, symbol = val[0], val[1]
                        is_option = any(term in symbol for term in [" CE", " PE"])
                        segment = "nse_fo" if is_option else "nse_cm"
                    else:
                        segment = "nse_cm"
                    inst_tokens_rem.append({"instrument_token": str(sec_id), "exchange_segment": segment})
                try:
                    logger.info(f"Unsubscribing Kotak Neo symbols: {inst_tokens_rem}")
                    cls._kotakneo_ws.un_subscribe_list(inst_tokens_rem, isIndex=False, isDepth=False)
                except Exception as e:
                    logger.error(f"Error removing subscriptions from Kotak Neo WS: {e}")
                for sec_id in to_remove:
                    cls._active_symbols_map.pop(sec_id, None)


    @classmethod
    def set_broker_credentials(cls, broker_name: str, access_token: str, client_id: str, bind_ip: str = None, data_access_token: str = None):
        """
        Sets broker credentials and re-orchestrates the tick streams.
        """
        if access_token and len(access_token) >= 10:
            new_creds = {
                "broker_name": broker_name,
                "access_token": access_token,
                "client_id": client_id,
                "bind_ip": bind_ip,
                "data_access_token": data_access_token
            }
        else:
            new_creds = None

        # Check if credentials have actually changed to prevent duplicate re-connect cycles.
        # However, if the corresponding stream task is not running, we must allow re-orchestration.
        is_stream_running = False
        if new_creds:
            b_name = new_creds.get("broker_name", "").upper()
            if b_name == "DHAN":
                is_stream_running = cls._dhan_ws_task and not cls._dhan_ws_task.done()
            elif b_name == "ZERODHA":
                is_stream_running = cls._zerodha_ws_task and not cls._zerodha_ws_task.done()
            elif b_name == "UPSTOX":
                is_stream_running = cls._upstox_poller_task and not cls._upstox_poller_task.done()
            elif b_name == "ANGELONE":
                is_stream_running = cls._angelone_ws_task and not cls._angelone_ws_task.done()
            elif b_name == "ZEBU":
                is_stream_running = cls._zebu_ws_task and not cls._zebu_ws_task.done()
            elif b_name in ["FIVEPAISA", "5PAISA"]:
                is_stream_running = cls._fivepaisa_ws_task and not cls._fivepaisa_ws_task.done()
            elif b_name == "FYERS":
                is_stream_running = cls._fyers_poller_task and not cls._fyers_poller_task.done()
            elif b_name == "KOTAKNEO":
                is_stream_running = cls._kotakneo_ws_task and not cls._kotakneo_ws_task.done()

        if cls._broker_credentials == new_creds and is_stream_running:
            return

        cls._broker_credentials = new_creds
        logger.info(
            f"Re-orchestrating market data stream. Active Broker: {broker_name if new_creds else 'None'}"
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

        if cls._zerodha_ws_task:
            cls._zerodha_ws_task.cancel()
            cls._zerodha_ws_task = None

        if cls._upstox_poller_task:
            cls._upstox_poller_task.cancel()
            cls._upstox_poller_task = None

        if cls._angelone_ws_task:
            cls._angelone_ws_task.cancel()
            cls._angelone_ws_task = None

        if cls._zebu_ws_task:
            cls._zebu_ws_task.cancel()
            cls._zebu_ws_task = None

        if hasattr(cls, "_zebu_poller_task") and cls._zebu_poller_task:
            cls._zebu_poller_task.cancel()
            cls._zebu_poller_task = None

        if cls._fivepaisa_ws_task:
            cls._fivepaisa_ws_task.cancel()
            cls._fivepaisa_ws_task = None

        if cls._fyers_poller_task:
            cls._fyers_poller_task.cancel()
            cls._fyers_poller_task = None

        if cls._kotakneo_ws_task:
            cls._kotakneo_ws_task.cancel()
            cls._kotakneo_ws_task = None

        if cls._kotakneo_ws:
            try:
                cls._kotakneo_ws.hsWebsocket.close()
            except Exception:
                pass
            cls._kotakneo_ws = None

        cls._dhan_ws_connection = None
        cls._zerodha_ws_connection = None
        cls._angelone_ws_connection = None
        cls._zebu_ws_connection = None
        cls._fivepaisa_ws_connection = None

        if cls._broker_credentials:
            broker_name = cls._broker_credentials.get("broker_name", "DHAN").upper()
            if broker_name == "DHAN":
                logger.info("Initializing Live Dhan WebSocket stream...")
                cls._dhan_ws_task = asyncio.create_task(cls.run_dhan_ws())
            elif broker_name == "ZERODHA":
                logger.info("Initializing Live Zerodha WebSocket stream...")
                cls._zerodha_ws_task = asyncio.create_task(cls.run_zerodha_ws())
            elif broker_name == "UPSTOX":
                logger.info("Initializing Live Upstox Batch Quotes Poller...")
                cls._upstox_poller_task = asyncio.create_task(cls.run_upstox_poller())
            elif broker_name == "ANGELONE":
                logger.info("Initializing Live AngelOne WebSocket stream...")
                cls._angelone_ws_task = asyncio.create_task(cls.run_angelone_ws())
            elif broker_name == "ZEBU":
                logger.info("Initializing Live Zebu WebSocket stream...")
                cls._zebu_ws_task = asyncio.create_task(cls.run_zebu_ws())
                logger.info("Initializing Live Zebu Poller stream as fallback...")
                cls._zebu_poller_task = asyncio.create_task(cls.run_zebu_poller())
            elif broker_name in ["FIVEPAISA", "5PAISA"]:
                logger.info("Initializing Live 5Paisa WebSocket stream...")
                cls._fivepaisa_ws_task = asyncio.create_task(cls.run_fivepaisa_ws())
            elif broker_name == "FYERS":
                logger.info("Initializing Live Fyers Batch Quotes Poller...")
                cls._fyers_poller_task = asyncio.create_task(cls.run_fyers_poller())
            elif broker_name == "KOTAKNEO":
                logger.info("Initializing Live Kotak Neo WebSocket stream...")
                cls._kotakneo_ws_task = asyncio.create_task(cls.run_kotakneo_ws())
        else:
            logger.info("No active broker credentials. WebSocket stream is idle.")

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
            is_fno = symbol and (
                " CE" in symbol
                or " PE" in symbol
                or "-CE" in symbol
                or "-PE" in symbol
                or symbol.endswith("CE")
                or symbol.endswith("PE")
                or "FUT" in symbol
            )
            is_index = (symbol and symbol in ["NIFTY", "BANKNIFTY", "FINNIFTY", "MIDCPNIFTY", "SENSEX", "BANKEX"]) or (security_id in ["13", "25", "27", "28", "51", "52", "442", "69"])

            exchange_segment = "NSE_EQ"
            ex_upper = (exchange or "NSE").upper()
            if is_index:
                exchange_segment = "IDX_I"
            elif ex_upper == "NSE":
                exchange_segment = "NSE_FNO" if is_fno else "NSE_EQ"
            elif ex_upper == "BSE":
                exchange_segment = "BSE_FNO" if is_fno else "BSE_EQ"
            elif ex_upper == "MCX":
                exchange_segment = "MCX_COMM"

        msg = {
            "RequestCode": 17 if is_subscribe else 18,  # 17 = Quote, 18 = Unsubscribe
            "InstrumentCount": 1,
            "InstrumentList": [
                {"ExchangeSegment": exchange_segment, "SecurityId": str(security_id)}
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
    async def send_zerodha_subscription(cls, instrument_tokens: list, is_subscribe: bool):
        """
        Formats and sends a subscription/unsubscription JSON frame to Zerodha WebSocket.
        """
        if not cls._zerodha_ws_connection or not instrument_tokens:
            return

        tokens_int = []
        for t in instrument_tokens:
            try:
                tokens_int.append(int(t))
            except ValueError:
                continue

        if not tokens_int:
            return

        action = "subscribe" if is_subscribe else "unsubscribe"
        msg = {
            "a": action,
            "v": tokens_int
        }

        try:
            await cls._zerodha_ws_connection.send(json.dumps(msg))
            logger.info(
                f"Sent Zerodha WS {action} for tokens: {tokens_int}"
            )
            if is_subscribe:
                mode_msg = {
                    "a": "mode",
                    "v": ["quote", tokens_int]
                }
                await cls._zerodha_ws_connection.send(json.dumps(mode_msg))
                logger.info(f"Set Zerodha WS mode 'quote' for tokens: {tokens_int}")
        except Exception as e:
            logger.error(f"Error writing subscription frame to Zerodha: {e}")

    @classmethod
    async def run_dhan_ws(cls):
        """
        Manages the persistent, self-healing live connection to Dhan's binary market feed.
        """
        consecutive_failures = 0
        while True:
            if not cls._broker_credentials:
                await cls.ensure_active_broker_credentials()
                if not cls._broker_credentials:
                    await asyncio.sleep(2)
                    continue


            token = cls._broker_credentials["access_token"]
            client_id = cls._broker_credentials["client_id"]
            bind_ip = cls._broker_credentials.get("bind_ip")
            
            resolved_bind_ip = None
            if bind_ip:
                from app.core.http_client import HttpClient
                resolved_bind_ip = HttpClient._ip_mapping.get(bind_ip, bind_ip)

            connect_kwargs = {}
            if resolved_bind_ip:
                from app.core.http_client import HttpClient
                if resolved_bind_ip in HttpClient._ip_mapping.values() or resolved_bind_ip == "127.0.0.1":
                    connect_kwargs["local_addr"] = (resolved_bind_ip, 0)
                else:
                    logger.warning(f"Dhan WebSocket: Egress bind_ip {bind_ip} (resolved: {resolved_bind_ip}) is not a local private IP of this host. Connecting without binding.")

            ws_url = f"wss://api-feed.dhan.co?version=2&token={token}&clientId={client_id}&authType=2"

            try:
                from datetime import datetime
                cls._dhan_status = {"status": "connecting", "time": datetime.now().isoformat()}
                logger.info("Opening socket connection to Dhan API-feed...")
                async with websockets.connect(ws_url, **connect_kwargs) as ws:
                    consecutive_failures = 0

                    cls._dhan_ws_connection = ws
                    cls._dhan_status = {"status": "connected", "time": datetime.now().isoformat()}
                    logger.info("Dhan WebSocket connection established successfully!")
                    cls._last_market_tick = time.time()

                    # Bulk subscribe all symbols that are already registered globally
                    for sec_id in list(cls._active_security_ids):
                        val = cls._active_symbols_map.get(sec_id)
                        if not val:
                            val = await cls.resolve_instrument_info_from_db(sec_id)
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

                    # Start a watchdog task to detect silent half-open/zombie connections
                    async def connection_watchdog():
                        try:
                            await asyncio.sleep(15)
                            while ws.open:
                                try:
                                    pong_waiter = await ws.ping()
                                    await asyncio.wait_for(pong_waiter, timeout=5.0)
                                except Exception as ping_err:
                                    logger.warning(
                                        f"Dhan WebSocket watchdog: Ping failed ({ping_err}). Force-closing zombie connection..."
                                    )
                                    await ws.close()
                                    break
                                
                                # Check if no market ticks have been received for 20 seconds, but ONLY if we have active subscriptions
                                if len(cls._active_security_ids) > 0 and (time.time() - cls._last_market_tick > 20):
                                    logger.warning("Dhan WebSocket watchdog: No market ticks received for 20 seconds. Force-closing zombie connection...")
                                    await ws.close()
                                    break

                                await asyncio.sleep(10)
                        except asyncio.CancelledError:
                            pass
                        except Exception as loop_err:
                            logger.error(f"Error in Dhan WebSocket watchdog: {loop_err}")

                    watchdog_task = asyncio.create_task(connection_watchdog())
                    try:
                        async for message in ws:
                            cls._dhan_status["last_message_time"] = datetime.now().isoformat()
                            # Process ticks sequentially — publish_tick_telemetry is now non-blocking
                            await cls.process_dhan_message(message)
                    finally:
                        watchdog_task.cancel()
                        try:
                            await watchdog_task
                        except Exception:
                            pass
            except websockets.exceptions.InvalidStatusCode as e:
                from datetime import datetime
                cls._dhan_status = {"status": f"rejected (HTTP {e.status_code})", "time": datetime.now().isoformat()}
                logger.error(f"Dhan WebSocket connection handshake rejected with status code: {e.status_code}")
                cls._dhan_ws_connection = None
                if e.status_code in (401, 403):
                    logger.error("Dhan token is invalid or expired. Deactivating broker session in database.")
                    try:
                        from app.db.session import async_session_maker
                        from app.db.models import Broker
                        from sqlalchemy import update
                        async with async_session_maker() as session:
                            await session.execute(
                                update(Broker).filter(
                                    Broker.client_id == client_id,
                                    Broker.broker_name.ilike("Dhan")
                                ).values(status="inactive")
                            )
                            await session.commit()
                    except Exception as db_err:
                        logger.error(f"Failed to update broker status in DB: {db_err}")
                    
                    cls.set_broker_credentials("DHAN", "", "")
                    break
                await asyncio.sleep(5)
            except asyncio.CancelledError:
                logger.info("Dhan WebSocket task cancelled.")
                break
            except Exception as e:
                from datetime import datetime
                consecutive_failures += 1
                cls._dhan_status = {"status": "error", "error": str(e), "time": datetime.now().isoformat(), "failures": consecutive_failures}
                logger.error(
                    f"Dhan WebSocket connection error: {e}. Failure count: {consecutive_failures}. Retrying in 5 seconds..."
                )
                cls._dhan_ws_connection = None
                
                await asyncio.sleep(5)

    @classmethod
    async def run_zerodha_ws(cls):
        """
        Manages the persistent, self-healing live connection to Zerodha's binary market feed.
        """
        consecutive_failures = 0
        while True:
            if not cls._broker_credentials:
                await asyncio.sleep(2)
                continue

            token = cls._broker_credentials["access_token"]
            client_id = cls._broker_credentials["client_id"]
            bind_ip = cls._broker_credentials.get("bind_ip")
            
            resolved_bind_ip = None
            if bind_ip:
                from app.core.http_client import HttpClient
                resolved_bind_ip = HttpClient._ip_mapping.get(bind_ip, bind_ip)

            connect_kwargs = {}
            if resolved_bind_ip:
                from app.core.http_client import HttpClient
                if resolved_bind_ip in HttpClient._ip_mapping.values() or resolved_bind_ip == "127.0.0.1":
                    connect_kwargs["local_addr"] = (resolved_bind_ip, 0)
                else:
                    logger.warning(f"Zerodha WebSocket: Egress bind_ip {bind_ip} (resolved: {resolved_bind_ip}) is not a local private IP of this host. Connecting without binding.")
            
            try:
                from datetime import datetime
                cls._zerodha_status = {"status": "connecting", "time": datetime.now().isoformat()}
                from app.services.broker_gateway import BrokerGateway
                api_key = await BrokerGateway._get_zerodha_api_key(client_id)
                
                if not api_key:
                    cls._zerodha_status = {"status": "missing_api_key", "time": datetime.now().isoformat()}
                    logger.error("Zerodha API key not found in database. Retrying in 5 seconds...")
                    await asyncio.sleep(5)
                    continue

                ws_url = f"wss://ws.kite.trade?api_key={api_key}&access_token={token}"
                logger.info(f"Opening socket connection to Zerodha Kite WS (bind_ip={resolved_bind_ip})...")
                
                async with websockets.connect(ws_url, **connect_kwargs) as ws:
                    consecutive_failures = 0
                    cls._zerodha_ws_connection = ws
                    cls._zerodha_status = {"status": "connected", "time": datetime.now().isoformat()}
                    logger.info("Zerodha WebSocket connection established successfully!")

                    # Bulk subscribe all symbols that are already registered globally
                    active_tokens = list(cls._active_security_ids)
                    if active_tokens:
                        logger.info(f"Zerodha WebSocket: Bulk subscribing to active tokens: {active_tokens}")
                        await cls.send_zerodha_subscription(active_tokens, is_subscribe=True)

                    # Start a watchdog task to detect silent half-open/zombie connections
                    cls._last_market_tick = time.time()
                    async def connection_watchdog():
                        try:
                            await asyncio.sleep(15)
                            while ws.open:
                                try:
                                    pong_waiter = await ws.ping()
                                    await asyncio.wait_for(pong_waiter, timeout=5.0)
                                except Exception as ping_err:
                                    logger.warning(
                                        f"Zerodha WebSocket watchdog: Ping failed ({ping_err}). Force-closing zombie connection..."
                                    )
                                    await ws.close()
                                    break
                                
                                # Detect silent feed stalls
                                if len(cls._active_security_ids) > 0 and (time.time() - cls._last_market_tick > 20):
                                    logger.warning("Zerodha WebSocket watchdog: No market ticks received for 20 seconds. Force-closing zombie connection...")
                                    await ws.close()
                                    break

                                await asyncio.sleep(10)
                        except asyncio.CancelledError:
                            pass
                        except Exception as loop_err:
                            logger.error(f"Error in Zerodha WebSocket watchdog: {loop_err}")

                    watchdog_task = asyncio.create_task(connection_watchdog())
                    try:
                        async for message in ws:
                            cls._zerodha_status["last_message_time"] = datetime.now().isoformat()
                            await cls.process_zerodha_message(message)
                    finally:
                        watchdog_task.cancel()
                        try:
                            await watchdog_task
                        except Exception:
                            pass
            except websockets.exceptions.InvalidStatusCode as e:
                from datetime import datetime
                cls._zerodha_status = {"status": f"rejected (HTTP {e.status_code})", "time": datetime.now().isoformat()}
                logger.error(f"Zerodha WebSocket connection handshake rejected with status code: {e.status_code}")
                cls._zerodha_ws_connection = None
                if e.status_code in (401, 403):
                    logger.error("Zerodha token/credentials invalid or expired. Deactivating broker session in database.")
                    try:
                        from app.db.session import async_session_maker
                        from app.db.models import Broker
                        from sqlalchemy import update
                        async with async_session_maker() as session:
                            await session.execute(
                                update(Broker).filter(
                                    Broker.client_id == client_id,
                                    Broker.broker_name.ilike("Zerodha")
                                ).values(status="inactive")
                            )
                            await session.commit()
                    except Exception as db_err:
                        logger.error(f"Failed to update broker status in DB: {db_err}")
                    
                    cls.set_broker_credentials("ZERODHA", "", "")
                    break
                await asyncio.sleep(5)
            except asyncio.CancelledError:
                logger.info("Zerodha WebSocket task cancelled.")
                break
            except Exception as e:
                from datetime import datetime
                consecutive_failures += 1
                cls._zerodha_status = {"status": "error", "error": str(e), "time": datetime.now().isoformat(), "failures": consecutive_failures}
                logger.error(
                    f"Zerodha WebSocket connection error: {e}. Failure count: {consecutive_failures}. Retrying in 5 seconds..."
                )
                cls._zerodha_ws_connection = None
                await asyncio.sleep(5)

    @classmethod
    async def run_upstox_poller(cls):
        """
        Background loop polling Upstox batch quotes endpoint at regular intervals.
        """
        logger.info("Upstox batch quotes poller loop started.")
        _poll_count = 0
        while True:
            if not cls._broker_credentials or cls._broker_credentials.get("broker_name", "").upper() != "UPSTOX":
                await asyncio.sleep(2)
                continue
            access_token = cls._broker_credentials["access_token"]
            bind_ip = cls._broker_credentials.get("bind_ip")
            
            # Gather all active security keys/symbols to poll
            instrument_keys = []
            key_to_metadata = {} # instrument_key -> (security_id, exchange, symbol)

            active_ids = list(cls._active_security_ids)
            skipped_ids = []
            for sec_id in active_ids:
                try:
                    val = cls._active_symbols_map.get(sec_id)
                    
                    # Resolve using database mapping first (bulletproof for options and indices)
                    instrument_key = await cls.resolve_upstox_key_by_security_id(sec_id)
                    
                    if not instrument_key and val:
                        exchange, symbol = val[0], val[1]
                        # Resolve symbol to Upstox key
                        from app.services.upstox_service import UpstoxService
                        from app.core.http_client import bind_outgoing_ip
                        with bind_outgoing_ip(bind_ip):
                            instrument_key, _, _ = await UpstoxService.resolve_instrument_token(symbol, access_token)
                except Exception as res_err:
                    logger.error(f"[UPSTOX_POLLER] Error resolving security_id {sec_id}: {res_err}")
                    continue
                
                if not instrument_key:
                    if "|" in str(sec_id):
                        parts = str(sec_id).split("|")
                        exchange = parts[0].split("_")[0] if parts else "NSE"
                        symbol = parts[1] if len(parts) > 1 else sec_id
                        instrument_key = sec_id
                        skipped_ids.append(sec_id)
                    else:
                        continue
                else:
                    if val:
                        exchange, symbol = val[0], val[1]
                    else:
                        parts = instrument_key.split("|")
                        exchange = parts[0].split("_")[0] if parts else "NSE"
                        symbol = parts[1] if len(parts) > 1 else sec_id
                
                if instrument_key:
                    instrument_keys.append(instrument_key)
                    # Register multiple key variants to ensure case and separator insensitivity
                    key_to_metadata[instrument_key] = (sec_id, exchange, symbol)
                    key_to_metadata[instrument_key.upper()] = (sec_id, exchange, symbol)
                    
                    pipe_form = instrument_key.replace(":", "|")
                    colon_form = instrument_key.replace("|", ":")
                    key_to_metadata[pipe_form] = (sec_id, exchange, symbol)
                    key_to_metadata[pipe_form.upper()] = (sec_id, exchange, symbol)
                    key_to_metadata[colon_form] = (sec_id, exchange, symbol)
                    key_to_metadata[colon_form.upper()] = (sec_id, exchange, symbol)

            _poll_count += 1
            # Log diagnostic info every 60 poll cycles (~30 seconds)
            if _poll_count % 60 == 1:
                logger.info(
                    f"[UPSTOX_POLLER] active_ids={active_ids}, "
                    f"symbols_map_keys={list(cls._active_symbols_map.keys())}, "
                    f"instrument_keys={instrument_keys}, "
                    f"skipped_no_map={skipped_ids}"
                )

            if instrument_keys:
                try:
                    import urllib.parse
                    from app.core.http_client import HttpClient
                    from datetime import datetime
                    cls._upstox_status = {"status": "polling", "time": datetime.now().isoformat(), "keys": instrument_keys}
                    
                    # Split into batches of 50
                    batch_size = 50
                    for i in range(0, len(instrument_keys), batch_size):
                        batch_keys = instrument_keys[i:i + batch_size]
                        encoded_batch_keys = [urllib.parse.quote(k) for k in batch_keys]
                        joined_keys = ",".join(encoded_batch_keys)
                        
                        url = f"https://api.upstox.com/v2/market-quote/quotes?instrument_key={joined_keys}"
                        headers = {
                            "Accept": "application/json",
                            "Authorization": f"Bearer {access_token}",
                        }
                        
                        from app.core.http_client import bind_outgoing_ip
                        with bind_outgoing_ip(bind_ip):
                            client = HttpClient.get_client(force_ipv6=False)
                            cp_map = {}

                            t_recv = int(time.time() * 1000)
                            response = await client.get(url, headers=headers, timeout=5.0)
                        
                        if response.status_code == 200:
                            res_json = response.json()
                            if res_json.get("status") == "success" and "data" in res_json:
                                ticks_published = 0
                                cls._upstox_status = {"status": "success", "time": datetime.now().isoformat(), "polled_keys": len(instrument_keys), "data_keys": list(res_json["data"].keys())}
                                for inst_key, val in res_json["data"].items():
                                    if not val:
                                        continue
                                    token_key = val.get("instrument_token") or inst_key
                                    # Normalize colon to pipe to match subscription format (e.g. NSE_INDEX|Nifty 50)
                                    token_key_norm = token_key.replace(":", "|")
                                    inst_key_norm = inst_key.replace(":", "|")
                                    
                                    meta = (
                                        key_to_metadata.get(token_key_norm)
                                        or key_to_metadata.get(token_key_norm.upper())
                                        or key_to_metadata.get(inst_key_norm)
                                        or key_to_metadata.get(inst_key_norm.upper())
                                        or key_to_metadata.get(token_key)
                                        or key_to_metadata.get(token_key.upper())
                                        or key_to_metadata.get(inst_key)
                                        or key_to_metadata.get(inst_key.upper())
                                    )
                                    if not meta:
                                        for k, m in key_to_metadata.items():
                                            k_norm = k.replace(":", "|").upper()
                                            if (k_norm == inst_key_norm.upper() or 
                                                k_norm == token_key_norm.upper() or 
                                                k.upper() == inst_key.upper() or 
                                                k.upper() == token_key.upper()):
                                                meta = m
                                                break
                                    
                                    if meta:
                                        sec_id, exchange, symbol = meta
                                    else:
                                        # Normalize to pipe format so sec_id matches what's in subscriptions_map
                                        sec_id_norm = inst_key_norm  # already normalized colon->pipe
                                        parts = sec_id_norm.split("|")
                                        exchange = parts[0].split("_")[0] if parts else "NSE"
                                        symbol = parts[1] if len(parts) > 1 else sec_id_norm
                                        sec_id = sec_id_norm
                                        if _poll_count % 60 == 1:
                                            logger.warning(
                                                f"[UPSTOX_POLLER] No meta match for API key '{inst_key}' "
                                                f"(token_key='{token_key}'). Using fallback sec_id='{sec_id}'. "
                                                f"key_to_metadata keys: {list(key_to_metadata.keys())}"
                                            )
                                    
                                    try:
                                        last_price = float(val.get("last_price") or 0.0)
                                        
                                        # Prioritize V3 cp, then net_change, then ohlc.close
                                        prev_close = cp_map.get(inst_key_norm.upper()) or cp_map.get(token_key_norm.upper()) or 0.0
                                        if prev_close <= 0:
                                            net_change = val.get("net_change")
                                            if net_change is None:
                                                net_change = val.get("change")
                                            if net_change is not None:
                                                prev_close = last_price - float(net_change)
                                                
                                        if prev_close <= 0:
                                            ohlc = val.get("ohlc") or {}
                                            prev_close = float(ohlc.get("close") or last_price)
                                            
                                        if prev_close <= 0:
                                            prev_close = last_price
                                            
                                        ohlc = val.get("ohlc") or {}
                                        day_high = float(ohlc.get("high") or 0.0)
                                        day_low = float(ohlc.get("low") or 0.0)
                                        day_open = float(ohlc.get("open") or 0.0)
                                    except Exception as parse_err:
                                        logger.error(f"[UPSTOX_POLLER] Error parsing quote values for {inst_key}: {parse_err}")
                                        continue
                                    
                                    tick_payload = {
                                        "action": "feed",
                                        "securityId": sec_id,
                                        "symbol": symbol,
                                        "exchange": exchange,
                                        "last_price": round(last_price, 2),
                                        "t_provider": t_recv,
                                        "t_recv": t_recv,
                                        "t_process": int(time.time() * 1000),
                                        "ohlc": {
                                            "open": round(day_open, 2) if day_open > 0 else round(last_price, 2),
                                            "high": round(day_high, 2) if day_high > 0 else round(last_price, 2),
                                            "low": round(day_low, 2) if day_low > 0 else round(last_price, 2),
                                            "close": round(prev_close, 2) if prev_close > 0 else round(last_price, 2)
                                        }
                                    }
                                    
                                    await cls.publish_tick_telemetry(tick_payload)
                                    ticks_published += 1
                                    
                                    from app.services.redis_service import RedisService
                                    if symbol:
                                        asyncio.create_task(
                                            RedisService.cache_ltp(exchange, symbol, tick_payload["last_price"])
                                        )
                                        asyncio.create_task(
                                            RedisService.cache_tick(symbol, tick_payload)
                                        )
                                    
                                    # Also cache under normalized short index names (NIFTY, BANKNIFTY, etc.)
                                    # and Dhan-format security IDs so the REST market-quote endpoint
                                    # (which looks up by Dhan ID and short name) can serve from cache.
                                    _upstox_alias_map = {
                                        "NSE_INDEX|NIFTY 50": ("NIFTY", "13"),
                                        "NSE_INDEX|NIFTY BANK": ("BANKNIFTY", "25"),
                                        "NSE_INDEX|NIFTY FIN SERVICE": ("FINNIFTY", "27"),
                                        "NSE_INDEX|NIFTY MID SELECT": ("MIDCPNIFTY", "442"),
                                        "BSE_INDEX|SENSEX": ("SENSEX", "51"),
                                        "BSE_INDEX|BANKEX": ("BANKEX", "69"),
                                    }
                                    alias_key = sec_id.upper() if sec_id else ""
                                    alias_match = _upstox_alias_map.get(alias_key)
                                    if alias_match:
                                        short_name, dhan_id = alias_match
                                        InMemoryTickStore.set(short_name, tick_payload)
                                        InMemoryTickStore.set(dhan_id, tick_payload)
                                
                                cls._upstox_status["ticks_published"] = ticks_published
                            else:
                                cls._upstox_status = {"status": "success_empty", "time": datetime.now().isoformat(), "json": res_json}
                        elif response.status_code == 429:
                            cls._upstox_status = {"status": "HTTP 429 Rate Limit", "text": response.text[:200], "time": datetime.now().isoformat()}
                            logger.warning("Upstox rate limit exceeded (429). Backing off for 10 seconds...")
                            await asyncio.sleep(10.0)
                        elif response.status_code in [401, 403]:
                            cls._upstox_status = {"status": f"HTTP {response.status_code} Unauthorized", "text": response.text[:200], "time": datetime.now().isoformat()}
                            logger.error("Upstox quote poll unauthorized/forbidden. Invalidating token...")
                            from app.services.broker_gateway import BrokerGateway
                            BrokerGateway.invalidate_token(access_token)
                        else:
                            cls._upstox_status = {"status": f"HTTP {response.status_code}", "text": response.text[:200], "time": datetime.now().isoformat()}
                            logger.error(f"Upstox batch quote poll failed: HTTP {response.status_code} - {response.text}")
                except Exception as ex:
                    from datetime import datetime
                    cls._upstox_status = {"status": "error", "error": str(ex), "time": datetime.now().isoformat()}
                    logger.error(f"Error in Upstox quotes poller loop iteration: {ex}")
            else:
                if _poll_count % 60 == 1:
                    from datetime import datetime
                    cls._upstox_status = {"status": "no_keys", "time": datetime.now().isoformat(), "active_ids": active_ids, "symbols_map_keys": list(cls._active_symbols_map.keys())}
                    logger.warning(f"[UPSTOX_POLLER] No instrument keys to poll. active_ids={active_ids}, symbols_map_keys={list(cls._active_symbols_map.keys())}")
            
            await asyncio.sleep(1.5)

    @classmethod
    async def send_angelone_subscription(
        cls, security_id: str, exchange: str, symbol: str, is_subscribe: bool
    ):
        if not cls._angelone_ws_connection:
            return

        # exchange mapping to AngelOne WebSocket exchangeType
        # 1 = NSE CM, 2 = NSE FO, 3 = BSE CM, 4 = BSE FO, 5 = MCX FO
        ex = (exchange or "NSE").upper()
        sym = (symbol or "").upper()
        is_fno = ("CE" in sym or "PE" in sym or "FUT" in sym)
        
        exchange_type = 1
        if ex == "NSE":
            exchange_type = 2 if is_fno else 1
        elif ex == "BSE":
            exchange_type = 4 if is_fno else 3
        elif ex == "MCX":
            exchange_type = 5

        action = 1 if is_subscribe else 2  # 1 = subscribe, 2 = unsubscribe
        msg = {
            "action": action,
            "params": {
                "mode": 2,  # Quote mode (LTP + OHLC)
                "tokenList": [
                    {
                        "exchangeType": exchange_type,
                        "tokens": [str(security_id)]
                    }
                ]
            }
        }

        try:
            await cls._angelone_ws_connection.send(json.dumps(msg))
            logger.info(
                f"Sent AngelOne WS subscription for {symbol} ({security_id}, exchange_type={exchange_type}), sub={is_subscribe}"
            )
        except Exception as e:
            logger.error(f"Error writing subscription frame to AngelOne: {e}")

    @classmethod
    async def run_angelone_ws(cls):
        """
        Manages the persistent, self-healing live connection to AngelOne's market feed.
        """
        consecutive_failures = 0
        while True:
            if not cls._broker_credentials:
                await asyncio.sleep(2)
                continue

            token = cls._broker_credentials["access_token"]
            client_id = cls._broker_credentials["client_id"]
            feed_token = cls._broker_credentials.get("data_access_token") or ""

            try:
                from datetime import datetime
                cls._angelone_status = {"status": "connecting", "time": datetime.now().isoformat()}
                from app.services.angelone_service import AngelOneService
                api_key = await AngelOneService._get_angelone_api_key(client_id)
                
                if not api_key:
                    cls._angelone_status = {"status": "missing_api_key", "time": datetime.now().isoformat()}
                    logger.error("AngelOne API key not found in database. Retrying in 5 seconds...")
                    await asyncio.sleep(5)
                    continue

                ws_url = "wss://smartapisocket.angelone.in/smart-stream"
                headers = {
                    "Authorization": f"Bearer {token}",
                    "x-api-key": api_key,
                    "x-client-code": client_id,
                    "x-feed-token": feed_token,
                }
                
                bind_ip = cls._broker_credentials.get("bind_ip")
                resolved_bind_ip = None
                if bind_ip:
                    from app.core.http_client import HttpClient
                    resolved_bind_ip = HttpClient._ip_mapping.get(bind_ip, bind_ip)

                connect_kwargs = {"additional_headers": headers}
                if resolved_bind_ip:
                    from app.core.http_client import HttpClient
                    if resolved_bind_ip in HttpClient._ip_mapping.values() or resolved_bind_ip == "127.0.0.1":
                        connect_kwargs["local_addr"] = (resolved_bind_ip, 0)
                        logger.info(f"Binding AngelOne WebSocket connection to local IP: {resolved_bind_ip}")
                    else:
                        logger.warning(f"AngelOne WebSocket: Egress bind_ip {bind_ip} (resolved: {resolved_bind_ip}) is not a local private IP of this host. Connecting without binding.")

                logger.info("Opening socket connection to AngelOne Smart Stream...")
                async with websockets.connect(ws_url, **connect_kwargs) as ws:
                    consecutive_failures = 0
                    cls._angelone_ws_connection = ws
                    cls._angelone_status = {"status": "connected", "time": datetime.now().isoformat()}
                    logger.info("AngelOne WebSocket connection established successfully!")

                    # Bulk subscribe all symbols that are already registered globally
                    for sec_id in list(cls._active_security_ids):
                        val = cls._active_symbols_map.get(sec_id)
                        if not val:
                            val = await cls.resolve_instrument_info_from_db(sec_id)
                        if val:
                            exchange, symbol = val[0], val[1]
                        else:
                            exchange, symbol = "NSE", ""
                        await cls.send_angelone_subscription(
                            sec_id, exchange, symbol, is_subscribe=True
                        )

                    # Start a watchdog task to detect silent half-open/zombie connections
                    cls._last_market_tick = time.time()
                    async def connection_watchdog():
                        try:
                            await asyncio.sleep(15)
                            while ws.open:
                                try:
                                    pong_waiter = await ws.ping()
                                    await asyncio.wait_for(pong_waiter, timeout=5.0)
                                except Exception as ping_err:
                                    logger.warning(
                                        f"AngelOne WebSocket watchdog: Ping failed ({ping_err}). Force-closing zombie connection..."
                                    )
                                    await ws.close()
                                    break
                                
                                # Detect silent feed stalls
                                if len(cls._active_security_ids) > 0 and (time.time() - cls._last_market_tick > 20):
                                    logger.warning("AngelOne WebSocket watchdog: No market ticks received for 20 seconds. Force-closing zombie connection...")
                                    await ws.close()
                                    break

                                await asyncio.sleep(10)
                        except asyncio.CancelledError:
                            pass
                        except Exception as loop_err:
                            logger.error(f"Error in AngelOne WebSocket watchdog: {loop_err}")

                    watchdog_task = asyncio.create_task(connection_watchdog())
                    try:
                        async for message in ws:
                            cls._angelone_status["last_message_time"] = datetime.now().isoformat()
                            await cls.process_angelone_message(message)
                    finally:
                        watchdog_task.cancel()
                        try:
                            await watchdog_task
                        except Exception:
                            pass
            except websockets.exceptions.InvalidStatusCode as e:
                from datetime import datetime
                cls._angelone_status = {"status": f"rejected (HTTP {e.status_code})", "time": datetime.now().isoformat()}
                logger.error(f"AngelOne WebSocket connection handshake rejected with status code: {e.status_code}")
                cls._angelone_ws_connection = None
                if e.status_code in (401, 403):
                    logger.error("AngelOne token/credentials invalid or expired. Deactivating broker session in database.")
                    try:
                        from app.db.session import async_session_maker
                        from app.db.models import Broker
                        from sqlalchemy import update
                        async with async_session_maker() as session:
                            await session.execute(
                                update(Broker).filter(
                                    Broker.client_id == client_id,
                                    Broker.broker_name.ilike("AngelOne")
                                ).values(status="inactive")
                            )
                            await session.commit()
                    except Exception as db_err:
                        logger.error(f"Failed to update broker status in DB: {db_err}")
                    
                    cls.set_broker_credentials("ANGELONE", "", "")
                    break
                await asyncio.sleep(5)
            except asyncio.CancelledError:
                logger.info("AngelOne WebSocket task cancelled.")
                break
            except Exception as e:
                from datetime import datetime
                consecutive_failures += 1
                cls._angelone_status = {"status": "error", "error": str(e), "time": datetime.now().isoformat(), "failures": consecutive_failures}
                logger.error(
                    f"AngelOne WebSocket connection error: {e}. Failure count: {consecutive_failures}. Retrying in 5 seconds..."
                )
                cls._angelone_ws_connection = None
                await asyncio.sleep(5)

    @classmethod
    async def process_angelone_message(cls, data):
        """
        Processes binary ticks from AngelOne WebSocket.
        """
        import struct
        import time
        t_recv = int(time.time() * 1000)

        if not isinstance(data, bytes) or len(data) < 2:
            return

        try:
            subscription_mode = data[0]
            exch_type = data[1]

            if subscription_mode == 1:  # LTP Mode (51 bytes)
                if len(data) < 51:
                    logger.warning(f"LTP packet too short: {len(data)} bytes")
                    return
                res = struct.unpack_from("<BB25sqqq", data, 0)
                _, _, token_bytes, seq, ts, ltp_paise = res
                token = token_bytes.decode('utf-8').strip('\x00').strip()
                last_price = ltp_paise / 100.0
                open_price = high_price = low_price = close_price = 0.0

            elif subscription_mode == 2:  # Quote Mode (123 bytes)
                if len(data) < 123:
                    logger.warning(f"Quote packet too short: {len(data)} bytes")
                    return
                res = struct.unpack_from("<BB25sqqqqqqqqddqq", data, 0)
                _, _, token_bytes, seq, ts, ltp_paise, ltq, avg_paise, vol, tbq, tsq, open_paise, high_paise, low_paise, close_paise = res
                token = token_bytes.decode('utf-8').strip('\x00').strip()
                last_price = ltp_paise / 100.0
                open_price = open_paise / 100.0
                high_price = high_paise / 100.0
                low_price = low_paise / 100.0
                close_price = close_paise / 100.0
            else:
                return

            if last_price > 0:
                exchange_mapping = {
                    1: "NSE",
                    2: "NSE",
                    3: "BSE",
                    4: "BSE",
                    5: "MCX"
                }
                exchange = exchange_mapping.get(exch_type, "NSE")

                tick_payload = {
                    "action": "feed",
                    "securityId": token,
                    "t_provider": int(ts / 1000) if ts else t_recv,
                    "t_recv": t_recv,
                    "last_price": round(last_price, 2)
                }

                if subscription_mode == 2:
                    tick_payload["ohlc"] = {
                        "open": round(open_price, 2) if open_price > 0 else round(last_price, 2),
                        "high": round(high_price, 2) if high_price > 0 else round(last_price, 2),
                        "low": round(low_price, 2) if low_price > 0 else round(last_price, 2),
                        "close": round(close_price, 2) if close_price > 0 else round(last_price, 2),
                    }

                # Resolve symbol and exchange if mapped
                val = cls._active_symbols_map.get(token)
                if val and len(val) >= 2:
                    tick_payload["symbol"] = val[1]
                    tick_payload["exchange"] = val[0]
                else:
                    tick_payload["exchange"] = exchange

                t_process = int(time.time() * 1000)
                tick_payload["t_process"] = t_process

                await cls.publish_tick_telemetry(tick_payload)

                # Cache tick in Redis
                from app.services.redis_service import RedisService
                symbol = tick_payload.get("symbol")
                exchange = tick_payload.get("exchange", "NSE")
                if symbol:
                    asyncio.create_task(
                        RedisService.cache_ltp(exchange, symbol, tick_payload["last_price"])
                    )
                    from app.services.feed_handler_service import InMemoryTickStore
                    full_tick = InMemoryTickStore.get(symbol) or tick_payload
                    asyncio.create_task(
                        RedisService.cache_tick(symbol, full_tick)
                    )

        except Exception as e:
            logger.error(f"Failed to decode binary AngelOne packet: {e}")

    @classmethod
    async def process_dhan_message(cls, data):
        """
        Unpacks Dhan's low-latency binary frames using high-performance C-struct unpackers.
        Broadcasts parsed JSON to Redis Pub/Sub.
        """
        import time
        start_process_time = time.perf_counter()
        t_recv = int(time.time() * 1000)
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
                prev_close = 0.0
                day_open = 0.0

                if response_code == 1:  # Index Packet
                    if len(data) >= 12:
                        last_price = struct.unpack_from("<f", data, 8)[0]
                    if len(data) >= 28:
                        day_open = struct.unpack_from("<f", data, 12)[0]
                        day_high = struct.unpack_from("<f", data, 16)[0]
                        day_low = struct.unpack_from("<f", data, 20)[0]
                        prev_close = struct.unpack_from("<f", data, 24)[0]
                elif (
                    response_code == 2
                ):  # Ticker Packet (8 header + 4 value = 12 bytes minimum)
                    if len(data) >= 12:
                        last_price = struct.unpack_from("<f", data, 8)[0]
                elif response_code == 4:  # Quote Packet (50 bytes minimum)
                    if len(data) >= 50:
                        last_price = struct.unpack_from("<f", data, 8)[0]
                        day_open = struct.unpack_from("<f", data, 34)[0]
                        prev_close = struct.unpack_from("<f", data, 38)[0]
                        day_high = struct.unpack_from("<f", data, 42)[0]
                        day_low = struct.unpack_from("<f", data, 46)[0]
                elif response_code == 6:  # Previous Close Packet
                    if len(data) >= 12:
                        prev_close = struct.unpack_from("<f", data, 8)[0]
                elif response_code == 8:  # Full Packet (62 bytes minimum without depth)
                    if len(data) >= 62:
                        last_price = struct.unpack_from("<f", data, 8)[0]
                        day_open = struct.unpack_from("<f", data, 46)[0]
                        prev_close = struct.unpack_from("<f", data, 50)[0]
                        day_high = struct.unpack_from("<f", data, 54)[0]
                        day_low = struct.unpack_from("<f", data, 58)[0]

                # Index security ID segment check and prev_close validation:
                if sec_id_str in ("13", "25", "27", "442", "51", "69"):
                    if exch_seg not in (0, 3, 7):
                        return
                    if prev_close > 0 and last_price > 0:
                        ratio = abs(last_price - prev_close) / prev_close
                        if ratio > 0.15:  # Reject corrupted/collided prev_close
                            prev_close = 0.0

                # Update last market tick timestamp for watchdog
                cls._last_market_tick = time.time()

                logger.debug(
                    f"DHAN RAW: "
                    f"response={response_code} "
                    f"sec={sec_id_str} "
                    f"last={last_price} "
                    f"prev={prev_close}"
                )

                if last_price > 0 or prev_close > 0:
                    tick_payload = {
                        "action": "feed",
                        "securityId": sec_id_str,
                        "t_provider": t_recv,
                        "t_recv": t_recv,
                    }
                    if last_price > 0:
                        tick_payload["last_price"] = round(last_price, 2)
                    
                    ohlc_data = {}
                    if day_high > 0 and day_low > 0:
                        ohlc_data["high"] = round(day_high, 2)
                        ohlc_data["low"] = round(day_low, 2)
                    if day_open > 0:
                        ohlc_data["open"] = round(day_open, 2)
                    if prev_close > 0:
                        ohlc_data["close"] = round(prev_close, 2)
                    
                    if ohlc_data:
                        tick_payload["ohlc"] = ohlc_data

                    # Resolve symbol and exchange if mapped
                    val = cls._active_symbols_map.get(sec_id_str)
                    if val and len(val) >= 2:
                        tick_payload["symbol"] = val[1]
                        tick_payload["exchange"] = val[0]
                    else:
                        tick_payload["exchange"] = "NSE"

                    t_process = int(time.time() * 1000)
                    tick_payload["t_process"] = t_process

                    # Record market data processing latency
                    processing_time_ms = t_process - t_recv
                    symbol_for_metric = tick_payload.get("symbol", sec_id_str)
                    try:
                        from app.core.monitoring import CloudWatchMonitoringService, MARKET_FEED_LATENCY_MS, TICK_PROCESSING_MS, PROMETHEUS_AVAILABLE
                        from app.core.config import settings
                        
                        CloudWatchMonitoringService.record_metric(
                            name="MarketDataProcessingLatency",
                            value=float(processing_time_ms),
                            unit="Milliseconds",
                            dimensions={"Symbol": symbol_for_metric}
                        )
                        
                        if settings.ENABLE_PROMETHEUS and PROMETHEUS_AVAILABLE:
                            if MARKET_FEED_LATENCY_MS:
                                MARKET_FEED_LATENCY_MS.labels(symbol=symbol_for_metric).observe(float(processing_time_ms))
                            if TICK_PROCESSING_MS:
                                processing_duration_ms = (time.perf_counter() - start_process_time) * 1000.0
                                TICK_PROCESSING_MS.labels(symbol=symbol_for_metric).observe(processing_duration_ms)
                    except Exception as metric_err:
                        logger.debug(f"Failed to log processing latency metric: {metric_err}")

                    # === OPTIMIZED HOT PATH ===
                    await cls.publish_tick_telemetry(tick_payload)

                    # Cache LTP and Tick in Redis asynchronously
                    from app.services.redis_service import RedisService
                    symbol = tick_payload.get("symbol")
                    exchange = tick_payload.get("exchange", "NSE")
                    if symbol:
                        if last_price > 0:
                            asyncio.create_task(
                                RedisService.cache_ltp(exchange, symbol, round(last_price, 2))
                            )
                        full_tick = InMemoryTickStore.get(symbol) or tick_payload
                        asyncio.create_task(
                            RedisService.cache_tick(symbol, full_tick)
                        )
            else:
                logger.info(f"Dhan text status message received: {data}")
        except Exception as e:
            logger.error(f"Failed to decode binary Dhan packet: {e}")

    @classmethod
    async def process_zerodha_message(cls, data):
        """
        Unpacks Zerodha's binary frames.
        Broadcasts parsed JSON to the feed handler.
        """
        import time
        start_process_time = time.perf_counter()
        t_recv = int(time.time() * 1000)
        try:
            if isinstance(data, bytes):
                if len(data) < 4:
                    return

                # First 2 bytes are number of packets
                num_packets = struct.unpack_from(">H", data, 0)[0]
                offset = 2
                for _ in range(num_packets):
                    if offset + 2 > len(data):
                        break
                    packet_len = struct.unpack_from(">H", data, offset)[0]
                    if offset + 2 + packet_len > len(data):
                        break
                    
                    packet_data = data[offset + 2 : offset + 2 + packet_len]
                    offset += 2 + packet_len
                    
                    if len(packet_data) < 8:
                        continue
                        
                    instrument_token = struct.unpack_from(">I", packet_data, 0)[0]
                    divisor = 10000000.0 if (instrument_token & 0xFF) in [3, 6] else 100.0
                    
                    last_price = 0.0
                    day_high = 0.0
                    day_low = 0.0
                    prev_close = 0.0
                    exchange_timestamp_ms = 0
                    
                    if len(packet_data) == 8:  # LTP
                        last_price_int = struct.unpack_from(">i", packet_data, 4)[0]
                        last_price = last_price_int / divisor
                    elif len(packet_data) in (28, 32):  # Index Quote (28) or Index Full (32)
                        last_price_int, high_int, low_int, open_int, close_int = struct.unpack_from(">i i i i i", packet_data, 4)
                        last_price = last_price_int / divisor
                        day_high = high_int / divisor
                        day_low = low_int / divisor
                        prev_close = close_int / divisor
                        # Index Full (32 bytes) has timestamp at offset 28
                        if len(packet_data) == 32:
                            exchange_timestamp_ms = struct.unpack_from(">I", packet_data, 28)[0] * 1000
                    elif len(packet_data) >= 44:  # Quote or Full
                        last_price_int = struct.unpack_from(">i", packet_data, 4)[0]
                        last_price = last_price_int / divisor
                        
                        open_int, high_int, low_int, close_int = struct.unpack_from(">i i i i", packet_data, 28)
                        day_high = high_int / divisor
                        day_low = low_int / divisor
                        prev_close = close_int / divisor
                        # Quote packets have exchange_timestamp (last_trade_time) at offset 24
                        if len(packet_data) >= 28:
                            exchange_timestamp_ms = struct.unpack_from(">I", packet_data, 24)[0] * 1000

                    if last_price > 0 or prev_close > 0:
                        sec_id_str = str(instrument_token)
                        tick_payload = {
                            "action": "feed",
                            "securityId": sec_id_str,
                            "t_provider": exchange_timestamp_ms if exchange_timestamp_ms > 0 else t_recv,
                            "t_recv": t_recv,
                        }
                        if last_price > 0:
                            tick_payload["last_price"] = round(last_price, 2)
                        
                        ohlc_data = {}
                        if day_high > 0 and day_low > 0:
                            ohlc_data["high"] = round(day_high, 2)
                            ohlc_data["low"] = round(day_low, 2)
                        if prev_close > 0:
                            ohlc_data["close"] = round(prev_close, 2)
                        
                        if ohlc_data:
                            tick_payload["ohlc"] = ohlc_data

                        # Resolve symbol and exchange if mapped
                        val = cls._active_symbols_map.get(sec_id_str)
                        if val and len(val) >= 2:
                            tick_payload["symbol"] = val[1]
                            tick_payload["exchange"] = val[0]
                        else:
                            tick_payload["exchange"] = "NSE"

                        t_process = int(time.time() * 1000)
                        tick_payload["t_process"] = t_process

                        # Record latency metric
                        processing_time_ms = t_process - t_recv
                        symbol_for_metric = tick_payload.get("symbol", sec_id_str)
                        try:
                            from app.core.monitoring import CloudWatchMonitoringService, MARKET_FEED_LATENCY_MS, TICK_PROCESSING_MS, PROMETHEUS_AVAILABLE
                            from app.core.config import settings
                            
                            CloudWatchMonitoringService.record_metric(
                                name="MarketDataProcessingLatency",
                                value=float(processing_time_ms),
                                unit="Milliseconds",
                                dimensions={"Symbol": symbol_for_metric}
                            )
                            
                            if settings.ENABLE_PROMETHEUS and PROMETHEUS_AVAILABLE:
                                if MARKET_FEED_LATENCY_MS:
                                    MARKET_FEED_LATENCY_MS.labels(symbol=symbol_for_metric).observe(float(processing_time_ms))
                                if TICK_PROCESSING_MS:
                                    processing_duration_ms = (time.perf_counter() - start_process_time) * 1000.0
                                    TICK_PROCESSING_MS.labels(symbol=symbol_for_metric).observe(processing_duration_ms)
                        except Exception as metric_err:
                            logger.debug(f"Failed to log processing latency metric: {metric_err}")

                        await cls.publish_tick_telemetry(tick_payload)

                        # Cache LTP and Tick in Redis asynchronously
                        from app.services.redis_service import RedisService
                        symbol = tick_payload.get("symbol")
                        exchange = tick_payload.get("exchange", "NSE")
                        if symbol:
                            if last_price > 0:
                                asyncio.create_task(
                                    RedisService.cache_ltp(exchange, symbol, round(last_price, 2))
                                )
                            full_tick = InMemoryTickStore.get(symbol) or tick_payload
                            asyncio.create_task(
                                RedisService.cache_tick(symbol, full_tick)
                            )
            else:
                logger.info(f"Zerodha text status message received: {data}")
        except Exception as e:
            logger.error(f"Failed to decode binary Zerodha packet: {e}")


    # Mock tick generation has been completely removed.


    @classmethod
    async def run_zebu_ws(cls):
        """
        Manages the persistent, self-healing live connection to Zebu's WebSocket market feed.
        """
        consecutive_failures = 0
        while True:
            if not cls._broker_credentials or cls._broker_credentials.get("broker_name", "").upper() != "ZEBU":
                await asyncio.sleep(2)
                continue

            token = cls._broker_credentials["access_token"]
            client_id = cls._broker_credentials["client_id"]
            
            try:
                from datetime import datetime
                cls._zebu_status = {"status": "connecting", "time": datetime.now().isoformat()}
                ws_url = "wss://go.mynt.in/NorenWSTP/"
                try:
                    from app.db.session import async_session_maker
                    from app.db.models import Broker
                    from sqlalchemy import select
                    async with async_session_maker() as session:
                        q = select(Broker).filter(Broker.client_id == client_id, Broker.broker_name.ilike("zebu")).limit(1)
                        res = await session.execute(q)
                        broker = res.scalar_one_or_none()
                        if broker and broker.api_secret and len(broker.api_secret) > 20:
                            ws_url = "wss://api.zebuetrade.com/NorenWSTP/"
                except Exception as db_err:
                    logger.error(f"Error resolving Zebu WS URL: {db_err}")
                logger.info(f"Opening socket connection to Zebu WS ({ws_url})...")
                
                bind_ip = cls._broker_credentials.get("bind_ip")
                resolved_bind_ip = None
                if bind_ip:
                    from app.core.http_client import HttpClient
                    resolved_bind_ip = HttpClient._ip_mapping.get(bind_ip, bind_ip)

                connect_kwargs = {}
                if resolved_bind_ip:
                    from app.core.http_client import HttpClient
                    if resolved_bind_ip in HttpClient._ip_mapping.values() or resolved_bind_ip == "127.0.0.1":
                        connect_kwargs["local_addr"] = (resolved_bind_ip, 0)
                        logger.info(f"Binding Zebu WebSocket connection to local IP: {resolved_bind_ip}")
                    else:
                        logger.warning(f"Zebu WebSocket: Egress bind_ip {bind_ip} (resolved: {resolved_bind_ip}) is not a local private IP of this host. Connecting without binding.")

                async with websockets.connect(ws_url, **connect_kwargs) as ws:
                    consecutive_failures = 0
                    cls._zebu_ws_connection = ws
                    cls._zebu_status = {"status": "connected", "time": datetime.now().isoformat()}
                    
                    # 1. Authorize WS session
                    login_payload = {
                        "t": "c",
                        "uid": client_id,
                        "actid": client_id,
                        "susertoken": token,
                        "source": "API"
                    }
                    await ws.send(json.dumps(login_payload))
                    logger.info("Zebu WebSocket: Login authorization sent.")

                    # Start heartbeats task in parallel
                    heartbeat_task = asyncio.create_task(cls.run_zebu_heartbeats(ws))

                    # Start a watchdog task to detect silent half-open/zombie connections
                    cls._last_market_tick = time.time()
                    async def connection_watchdog():
                        try:
                            await asyncio.sleep(15)
                            while ws.open:
                                try:
                                    pong_waiter = await ws.ping()
                                    await asyncio.wait_for(pong_waiter, timeout=5.0)
                                except Exception as ping_err:
                                    logger.warning(
                                        f"Zebu WebSocket watchdog: Ping failed ({ping_err}). Force-closing zombie connection..."
                                    )
                                    await ws.close()
                                    break
                                
                                # Detect silent feed stalls
                                if len(cls._active_security_ids) > 0 and (time.time() - cls._last_market_tick > 20):
                                    logger.warning("Zebu WebSocket watchdog: No market ticks received for 20 seconds. Force-closing zombie connection...")
                                    await ws.close()
                                    break

                                await asyncio.sleep(10)
                        except asyncio.CancelledError:
                            pass
                        except Exception as loop_err:
                            logger.error(f"Error in Zebu WebSocket watchdog: {loop_err}")

                    watchdog_task = asyncio.create_task(connection_watchdog())
                    try:
                        async for message in ws:
                            cls._zebu_status["last_message_time"] = datetime.now().isoformat()
                            
                            try:
                                data = json.loads(message)
                                if (data.get("t") == "ck" and data.get("s") == "OK") or (data.get("t") == "cf" and data.get("k") == "OK"):
                                    logger.info("Zebu WebSocket connection authorized successfully!")
                                    cls._zebu_status["status"] = "authorized"
                                    
                                    # Bulk subscribe all symbols that are already registered globally
                                    active_tokens = list(cls._active_security_ids)
                                    if active_tokens:
                                        logger.info(f"Zebu WebSocket: Subscribing to active tokens: {active_tokens}")
                                        await cls.send_zebu_subscription(active_tokens, is_subscribe=True)
                            except Exception:
                                pass
                                
                            await cls.process_zebu_message(message)
                    finally:
                        watchdog_task.cancel()
                        heartbeat_task.cancel()
                        try:
                            await watchdog_task
                        except Exception:
                            pass
            except websockets.exceptions.InvalidStatusCode as e:
                from datetime import datetime
                cls._zebu_status = {"status": f"rejected (HTTP {e.status_code})", "time": datetime.now().isoformat()}
                logger.error(f"Zebu WebSocket connection handshake rejected with status code: {e.status_code}")
                cls._zebu_ws_connection = None
                await asyncio.sleep(5)
            except asyncio.CancelledError:
                logger.info("Zebu WebSocket task cancelled.")
                break
            except Exception as e:
                from datetime import datetime
                consecutive_failures += 1
                cls._zebu_status = {"status": "error", "error": str(e), "time": datetime.now().isoformat(), "failures": consecutive_failures}
                logger.error(
                    f"Zebu WebSocket connection error: {e}. Failure count: {consecutive_failures}. Retrying in 5 seconds..."
                )
                cls._zebu_ws_connection = None
                await asyncio.sleep(5)

    @classmethod
    async def run_zebu_heartbeats(cls, ws):
        try:
            while True:
                await asyncio.sleep(45)
                # Send Noren heartbeat
                await ws.send(json.dumps({"t": "h"}))
        except asyncio.CancelledError:
            pass
        except Exception as e:
            logger.error(f"Error sending Zebu WS heartbeat: {e}")

    @classmethod
    async def _resolve_dhan_to_zebu_token(cls, dhan_sec_id: str, symbol: str = "", exchange: str = "NSE") -> str:
        """
        Translates a Dhan security_id to the corresponding Zebu token.
        Uses cached mapping first, then falls back to DB cross-reference.
        """
        # Check cache first
        if dhan_sec_id in cls._dhan_to_zebu_token_map:
            return cls._dhan_to_zebu_token_map[dhan_sec_id]
        
        # Known index tokens are already Zebu-native
        known_zebu_tokens = {"26000", "26009", "26017", "26074", "1", "12"}
        if dhan_sec_id in known_zebu_tokens:
            return dhan_sec_id
        
        try:
            from app.db.session import async_session_maker
            from app.db.models import DhanInstrument
            from sqlalchemy import select
            
            async with async_session_maker() as session:
                # Step 1: Get the Dhan trading_symbol for this security_id
                q = select(DhanInstrument).filter(DhanInstrument.security_id == dhan_sec_id).limit(1)
                res = await session.execute(q)
                dhan_inst = res.scalar_one_or_none()
                
                if not dhan_inst:
                    return dhan_sec_id  # Can't resolve, use as-is
                
                dhan_symbol = dhan_inst.trading_symbol.upper().strip()
                
                # Step 2: Parse the Dhan symbol to build a Zebu tsym
                from app.services.zebu_service import ZebuService
                is_derivative = "CE" in dhan_symbol or "PE" in dhan_symbol or "FUT" in dhan_symbol
                
                if is_derivative:
                    underlying, exp_pattern, strike, opt_type = ZebuService._parse_dhan_symbol(dhan_symbol)
                    if exp_pattern and strike:
                        zebu_tsym = f"{underlying}{exp_pattern}{opt_type}{strike}"
                        
                        # Step 3: Look up this tsym in the Zebu scrip master via SearchScrip
                        if cls._broker_credentials:
                            token = cls._broker_credentials.get("access_token", "")
                            client_id = cls._broker_credentials.get("client_id", "")
                            if token and client_id:
                                zebu_token = await ZebuService.resolve_zebu_security_id(
                                    zebu_tsym, exchange, token, client_id
                                )
                                if zebu_token and zebu_token != dhan_sec_id:
                                    cls._dhan_to_zebu_token_map[dhan_sec_id] = zebu_token
                                    cls._zebu_to_dhan_token_map[zebu_token] = dhan_sec_id
                                    logger.info(f"Zebu token resolved: Dhan {dhan_sec_id} ({dhan_symbol}) -> Zebu {zebu_token}")
                                    return zebu_token
        except Exception as e:
            logger.error(f"Error resolving Dhan->Zebu token for {dhan_sec_id}: {e}")
        
        return dhan_sec_id

    @classmethod
    async def send_zebu_subscription(cls, tokens: list, is_subscribe: bool):
        if not cls._zebu_ws_connection:
            return
        
        try:
            keys_list = []
            for token in tokens:
                val = cls._active_symbols_map.get(token)
                if val:
                    exchange = val[0].upper()
                    symbol = val[1].upper()
                    is_derivative = "CE" in symbol or "PE" in symbol or "FUT" in symbol
                    
                    # Translate Dhan security_id to Zebu token for derivatives
                    zebu_token = token
                    if is_derivative:
                        zebu_token = await cls._resolve_dhan_to_zebu_token(token, symbol, exchange)
                    
                    if exchange == "NSE" and is_derivative:
                        exchange = "NFO"
                    elif exchange == "BSE" and is_derivative:
                        exchange = "BFO"
                    keys_list.append(f"{exchange}|{zebu_token}")
                else:
                    # Try resolving even without symbol map entry
                    zebu_token = await cls._resolve_dhan_to_zebu_token(token)
                    keys_list.append(f"NSE|{zebu_token}")
            
            if not keys_list:
                return

            payload = {
                "t": "t" if is_subscribe else "u",
                "k": "#".join(keys_list)
            }
            await cls._zebu_ws_connection.send(json.dumps(payload))
            logger.info(f"Zebu WebSocket: {'Subscribed' if is_subscribe else 'Unsubscribed'} {keys_list}")
        except Exception as e:
            logger.error(f"Error sending Zebu WS subscription: {e}")

    @classmethod
    async def process_zebu_message(cls, message: str):
        try:
            data = json.loads(message)
            t_type = data.get("t")
            if t_type in ("tk", "tf"):
                sec_id = data.get("tk")
                if not sec_id:
                    return
                sec_id = str(sec_id)
                
                if not hasattr(cls, "_zebu_quotes") or cls._zebu_quotes is None:
                    cls._zebu_quotes = {}
                if sec_id not in cls._zebu_quotes:
                    cls._zebu_quotes[sec_id] = {}
                
                # Merge tick fields
                for k, v in data.items():
                    if k in ("lp", "o", "h", "l", "c", "v", "ap"):
                        cls._zebu_quotes[sec_id][k] = v
                
                quote = cls._zebu_quotes[sec_id]
                
                # Try fetching symbol name from map
                symbol = ""
                exchange = data.get("e", "NSE").upper()
                
                # Check mapping first
                resolved_id = cls._zebu_to_dhan_token_map.get(sec_id)
                
                if sec_id in cls._active_symbols_map:
                    symbol = cls._active_symbols_map[sec_id][1]
                elif resolved_id and resolved_id in cls._active_symbols_map:
                    symbol = cls._active_symbols_map[resolved_id][1]
                else:
                    # Fallback to local instrument lookup
                    try:
                        from app.db.session import async_session_maker
                        from app.db.models import DhanInstrument
                        from sqlalchemy import select
                        async with async_session_maker() as session:
                            lookup_id = resolved_id if resolved_id else sec_id
                            q = select(DhanInstrument).filter(DhanInstrument.security_id == str(lookup_id)).limit(1)
                            res = await session.execute(q)
                            inst = res.scalar_one_or_none()
                            if inst:
                                symbol = inst.trading_symbol
                    except Exception:
                        pass

                def _parse_float(val, default=0.0):
                    try:
                        return float(val) if val else default
                    except (ValueError, TypeError):
                        return default

                last_price = _parse_float(quote.get("lp", 0.0))

                tick_payload = {
                    "action": "feed",
                    "securityId": sec_id,
                    "exchange": exchange,
                    "symbol": symbol,
                    "last_price": last_price,
                    "t_recv": int(time.time() * 1000),
                    "t_process": int(time.time() * 1000),
                    "ohlc": {
                        "open": _parse_float(quote.get("o"), last_price),
                        "high": _parse_float(quote.get("h"), last_price),
                        "low": _parse_float(quote.get("l"), last_price),
                        "close": _parse_float(quote.get("c"), last_price),
                    }
                }
                
                await cls.publish_tick_telemetry(tick_payload)

                if last_price > 0:
                    from app.services.feed_handler_service import InMemoryTickStore
                    InMemoryTickStore.set(sec_id, tick_payload)
                    
                    # Also store under Dhan security_id if we have a reverse mapping
                    dhan_sec_id = cls._zebu_to_dhan_token_map.get(sec_id)
                    if dhan_sec_id and dhan_sec_id != sec_id:
                        InMemoryTickStore.set(dhan_sec_id, tick_payload)
                    
                    if symbol:
                        InMemoryTickStore.set(symbol, tick_payload)
                        from app.services.redis_service import RedisService
                        asyncio.create_task(
                            RedisService.cache_ltp(exchange, symbol, round(last_price, 2))
                        )
                        asyncio.create_task(
                            RedisService.cache_tick(symbol, tick_payload)
                        )
                        try:
                            from app.services.zebu_service import ZebuService
                            symbol_upper = symbol.upper().strip()
                            is_derivative = "CE" in symbol_upper or "PE" in symbol_upper or "FUT" in symbol_upper
                            if is_derivative:
                                underlying, exp_pattern, strike, opt_type = ZebuService._parse_dhan_symbol(symbol_upper)
                                if exp_pattern and strike:
                                    zebu_tsym = f"{underlying}{exp_pattern}{opt_type}{strike}"
                                    InMemoryTickStore.set(zebu_tsym, tick_payload)
                        except Exception:
                            pass
        except Exception as e:
            logger.error(f"Error parsing Zebu WS message: {e}")


    @classmethod
    async def run_zebu_poller(cls):
        """
        Background loop polling Zebu quotes via HTTP Noren endpoints as fallback.
        """
        logger.info("Zebu quotes poller loop started.")
        from app.services.zebu_service import ZebuService
        
        while True:
            if not cls._broker_credentials or cls._broker_credentials.get("broker_name", "").upper() != "ZEBU":
                await asyncio.sleep(2)
                continue
                
            # If Zebu WebSocket is connected and authorized, we can skip polling
            if cls._zebu_ws_connection is not None and cls._zebu_status.get("status") == "authorized":
                await asyncio.sleep(2)
                continue
                
            token = cls._broker_credentials["access_token"]
            client_id = cls._broker_credentials["client_id"]
            
            # Gather active symbols info
            symbols_info = []
            active_ids = list(cls._active_security_ids)
            for sec_id in active_ids:
                val = cls._active_symbols_map.get(sec_id)
                if val:
                    exchange, symbol = val[0], val[1]
                    symbols_info.append((sec_id, exchange, symbol))
                    
            if symbols_info:
                try:
                    await ZebuService.bulk_fetch_prices(
                        client_id=client_id,
                        access_token=token,
                        symbols_info=symbols_info
                    )
                except Exception as ex:
                    logger.error(f"Error in Zebu quotes poller: {ex}")
                    
            await asyncio.sleep(1.0)


    @classmethod
    async def run_fivepaisa_ws(cls):
        """
        Manages the persistent, self-healing live connection to 5Paisa's WebSocket market feed.
        """
        consecutive_failures = 0
        while True:
            if not cls._broker_credentials or cls._broker_credentials.get("broker_name", "").upper() not in ["FIVEPAISA", "5PAISA"]:
                await asyncio.sleep(2)
                continue

            token = cls._broker_credentials["access_token"]
            client_id = cls._broker_credentials["client_id"]
            
            try:
                from datetime import datetime
                import base64
                import json
                cls._fivepaisa_status = {"status": "connecting", "time": datetime.now().isoformat()}
                
                # Parse RedirectServer from access_token JWT payload
                redirect_server = "C"
                try:
                    parts = token.split(".")
                    if len(parts) >= 2:
                        payload_b64 = parts[1]
                        payload_b64 += "=" * ((4 - len(payload_b64) % 4) % 4)
                        payload_bytes = base64.urlsafe_b64decode(payload_b64)
                        payload_dict = json.loads(payload_bytes.decode("utf-8"))
                        redirect_server = payload_dict.get("RedirectServer", "C")
                except Exception as e:
                    logger.warning(f"Failed to parse RedirectServer from 5Paisa JWT: {e}")
                
                subdomain = "openfeed"
                if redirect_server == "A":
                    subdomain = "aopenfeed"
                elif redirect_server == "B":
                    subdomain = "bopenfeed"
                
                ws_url = f"wss://{subdomain}.5paisa.com/feeds/api/chat?Value1={token}|{client_id}"
                
                logger.info("Opening socket connection to 5Paisa WS...")
                
                bind_ip = cls._broker_credentials.get("bind_ip")
                resolved_bind_ip = None
                if bind_ip:
                    from app.core.http_client import HttpClient
                    resolved_bind_ip = HttpClient._ip_mapping.get(bind_ip, bind_ip)

                connect_kwargs = {}
                if resolved_bind_ip:
                    from app.core.http_client import HttpClient
                    if resolved_bind_ip in HttpClient._ip_mapping.values() or resolved_bind_ip == "127.0.0.1":
                        connect_kwargs["local_addr"] = (resolved_bind_ip, 0)
                        logger.info(f"Binding 5Paisa WebSocket connection to local IP: {resolved_bind_ip}")
                    else:
                        logger.warning(f"5Paisa WebSocket: Egress bind_ip {bind_ip} (resolved: {resolved_bind_ip}) is not a local private IP of this host. Connecting without binding.")

                async with websockets.connect(ws_url, **connect_kwargs) as ws:
                    consecutive_failures = 0
                    cls._fivepaisa_ws_connection = ws
                    cls._fivepaisa_status = {"status": "connected", "time": datetime.now().isoformat()}
                    logger.info("5Paisa WebSocket connection established successfully!")

                    # Bulk subscribe all symbols that are already registered globally
                    active_tokens = list(cls._active_security_ids)
                    if active_tokens:
                        logger.info(f"5Paisa WebSocket: Subscribing to active tokens: {active_tokens}")
                        await cls.send_fivepaisa_subscription(active_tokens, is_subscribe=True)

                    # Start a watchdog task to detect silent half-open/zombie connections
                    cls._last_market_tick = time.time()
                    async def connection_watchdog():
                        try:
                            await asyncio.sleep(15)
                            while ws.open:
                                try:
                                    pong_waiter = await ws.ping()
                                    await asyncio.wait_for(pong_waiter, timeout=5.0)
                                except Exception as ping_err:
                                    logger.warning(
                                        f"5Paisa WebSocket watchdog: Ping failed ({ping_err}). Force-closing zombie connection..."
                                    )
                                    await ws.close()
                                    break
                                
                                # Detect silent feed stalls
                                if len(cls._active_security_ids) > 0 and (time.time() - cls._last_market_tick > 20):
                                    logger.warning("5Paisa WebSocket watchdog: No market ticks received for 20 seconds. Force-closing zombie connection...")
                                    await ws.close()
                                    break

                                await asyncio.sleep(10)
                        except asyncio.CancelledError:
                            pass
                        except Exception as loop_err:
                            logger.error(f"Error in 5Paisa WebSocket watchdog: {loop_err}")

                    watchdog_task = asyncio.create_task(connection_watchdog())
                    try:
                        async for message in ws:
                            cls._fivepaisa_status["last_message_time"] = datetime.now().isoformat()
                            await cls.process_fivepaisa_message(message)
                    finally:
                        watchdog_task.cancel()
                        try:
                            await watchdog_task
                        except Exception:
                            pass
            except websockets.exceptions.InvalidStatusCode as e:
                from datetime import datetime
                cls._fivepaisa_status = {"status": f"rejected (HTTP {e.status_code})", "time": datetime.now().isoformat()}
                logger.error(f"5Paisa WebSocket connection handshake rejected with status code: {e.status_code}")
                cls._fivepaisa_ws_connection = None
                await asyncio.sleep(5)
            except asyncio.CancelledError:
                logger.info("5Paisa WebSocket task cancelled.")
                break
            except Exception as e:
                from datetime import datetime
                consecutive_failures += 1
                cls._fivepaisa_status = {"status": "error", "error": str(e), "time": datetime.now().isoformat(), "failures": consecutive_failures}
                logger.error(
                    f"5Paisa WebSocket connection error: {e}. Failure count: {consecutive_failures}. Retrying in 5 seconds..."
                )
                cls._fivepaisa_ws_connection = None
                await asyncio.sleep(5)

    @classmethod
    async def send_fivepaisa_subscription(cls, tokens: list, is_subscribe: bool):
        if not cls._fivepaisa_ws_connection:
            return
        
        try:
            client_id = cls._broker_credentials["client_id"]
            operation = "Subscribe" if is_subscribe else "Unsubscribe"
            
            feed_data = []
            for token in tokens:
                val = cls._active_symbols_map.get(token)
                if val:
                    exch_seg = val[0].upper()
                    is_opt = "CE" in val[1].upper() or "PE" in val[1].upper() or "FUT" in val[1].upper()
                    exch_type = "D" if is_opt else "C"
                    
                    exch = "N"
                    if "BSE" in exch_seg:
                        exch = "B"
                    elif "MCX" in exch_seg:
                        exch = "M"

                    feed_data.append({
                        "Exch": exch,
                        "ExchType": exch_type,
                        "ScripCode": int(token)
                    })
                else:
                    feed_data.append({
                        "Exch": "N",
                        "ExchType": "C",
                        "ScripCode": int(token)
                    })
                    
            if not feed_data:
                return

            payload = {
                "Method": "MarketFeedV3",
                "Operation": operation,
                "ClientCode": client_id,
                "MarketFeedData": feed_data
            }
            await cls._fivepaisa_ws_connection.send(json.dumps(payload))
            logger.info(f"5Paisa WebSocket: {operation} sent for {tokens}")
        except Exception as e:
            logger.error(f"Error sending 5Paisa WS subscription: {e}")

    @classmethod
    async def process_fivepaisa_message(cls, message: str):
        try:
            data = json.loads(message)
            ticks_list = data if isinstance(data, list) else [data]
            
            for t in ticks_list:
                token = t.get("Token") or t.get("ScripCode")
                if not token:
                    continue
                    
                sec_id = str(token)
                
                if not hasattr(cls, "_fivepaisa_quotes") or cls._fivepaisa_quotes is None:
                    cls._fivepaisa_quotes = {}
                if sec_id not in cls._fivepaisa_quotes:
                    cls._fivepaisa_quotes[sec_id] = {}
                
                for k, v in t.items():
                    if k in ("LastRate", "OpenRate", "High", "Low", "PClose", "TotalQty", "AvgRate", "ChgPcnt"):
                        cls._fivepaisa_quotes[sec_id][k] = v
                
                quote = cls._fivepaisa_quotes[sec_id]
                
                symbol = ""
                exchange = "NSE" if t.get("Exch") == "N" else "BSE" if t.get("Exch") == "B" else "MCX"
                if sec_id in cls._active_symbols_map:
                    symbol = cls._active_symbols_map[sec_id][1]
                else:
                    try:
                        from app.db.session import async_session_maker
                        from app.db.models import DhanInstrument
                        from sqlalchemy import select
                        async with async_session_maker() as session:
                            q = select(DhanInstrument).filter(DhanInstrument.security_id == int(sec_id)).limit(1)
                            res = await session.execute(q)
                            inst = res.scalar_one_or_none()
                            if inst:
                                symbol = inst.trading_symbol
                    except Exception:
                        pass
                
                last_price = float(quote.get("LastRate", 0.0)) if quote.get("LastRate") else 0.0
                close_val = float(quote.get("PClose", last_price)) if quote.get("PClose") else last_price
                change = round(last_price - close_val, 2)
                
                tick_payload = {
                    "security_id": sec_id,
                    "exchange": exchange,
                    "symbol": symbol,
                    "last_price": last_price,
                    "change": change,
                    "open": float(quote.get("OpenRate", 0.0)) if quote.get("OpenRate") else 0.0,
                    "high": float(quote.get("High", 0.0)) if quote.get("High") else 0.0,
                    "low": float(quote.get("Low", 0.0)) if quote.get("Low") else 0.0,
                    "close": close_val,
                    "volume": int(quote.get("TotalQty", 0)) if quote.get("TotalQty") else 0,
                    "timestamp": time.time(),
                }
                
                await cls.publish_tick_telemetry(tick_payload)
                
                from app.services.redis_service import RedisService
                if symbol and last_price > 0:
                    asyncio.create_task(
                        RedisService.cache_ltp(exchange, symbol, round(last_price, 2))
                    )
                    full_tick = InMemoryTickStore.get(symbol) or tick_payload
                    asyncio.create_task(
                        RedisService.cache_tick(symbol, full_tick)
                    )
        except Exception as e:
            logger.error(f"Error parsing 5Paisa WS message: {e}")

    @classmethod
    async def _process_fyers_quotes(cls, quotes_list: list, key_to_metadata: dict, t_recv: int):
        for quote in quotes_list:
            n = quote.get("n", "")
            v = quote.get("v", {})
            
            meta_list = key_to_metadata.get(n.upper())
            if meta_list:
                for sec_id, exchange, symbol in meta_list:
                    last_price = float(v.get("lp", 0.0))
                    day_open = float(v.get("open_price", 0.0))
                    day_high = float(v.get("high_price", 0.0))
                    day_low = float(v.get("low_price", 0.0))
                    prev_close = float(v.get("prev_close_price", 0.0))
                    
                    tick_payload = {
                        "action": "feed",
                        "securityId": sec_id,
                        "symbol": symbol,
                        "exchange": exchange,
                        "last_price": round(last_price, 2),
                        "t_recv": t_recv,
                        "t_process": int(time.time() * 1000),
                        "ohlc": {
                            "open": round(day_open, 2) if day_open > 0 else round(last_price, 2),
                            "high": round(day_high, 2) if day_high > 0 else round(last_price, 2),
                            "low": round(day_low, 2) if day_low > 0 else round(last_price, 2),
                            "close": round(prev_close, 2) if prev_close > 0 else round(last_price, 2)
                        }
                    }
                    
                    await cls.publish_tick_telemetry(tick_payload)
                    
                    from app.services.redis_service import RedisService
                    if symbol:
                        asyncio.create_task(
                            RedisService.cache_ltp(exchange, symbol, tick_payload["last_price"])
                        )
                        asyncio.create_task(
                            RedisService.cache_tick(symbol, tick_payload)
                        )
            else:
                parts = n.split(":")
                exchange = parts[0] if parts else "NSE"
                symbol = parts[1] if len(parts) > 1 else n
                sec_id = n
                
                last_price = float(v.get("lp", 0.0))
                day_open = float(v.get("open_price", 0.0))
                day_high = float(v.get("high_price", 0.0))
                day_low = float(v.get("low_price", 0.0))
                prev_close = float(v.get("prev_close_price", 0.0))
                
                tick_payload = {
                    "action": "feed",
                    "securityId": sec_id,
                    "symbol": symbol,
                    "exchange": exchange,
                    "last_price": round(last_price, 2),
                    "t_recv": t_recv,
                    "t_process": int(time.time() * 1000),
                    "ohlc": {
                        "open": round(day_open, 2) if day_open > 0 else round(last_price, 2),
                        "high": round(day_high, 2) if day_high > 0 else round(last_price, 2),
                        "low": round(day_low, 2) if day_low > 0 else round(last_price, 2),
                        "close": round(prev_close, 2) if prev_close > 0 else round(last_price, 2)
                    }
                }
                
                await cls.publish_tick_telemetry(tick_payload)
                
                from app.services.redis_service import RedisService
                if symbol:
                    asyncio.create_task(
                        RedisService.cache_ltp(exchange, symbol, tick_payload["last_price"])
                    )
                    asyncio.create_task(
                        RedisService.cache_tick(symbol, tick_payload)
                    )

    @classmethod
    async def run_fyers_poller(cls):
        """
        Background loop polling Fyers quotes at regular intervals, utilizing
        GET /DataApi subscription-based streaming with GET /quotes fallback.
        """
        logger.info("Fyers quotes poller loop started.")
        subscribed_token = None
        subscribed_symbols = set()

        while True:
            if not cls._broker_credentials or cls._broker_credentials.get("broker_name", "").upper() != "FYERS":
                await asyncio.sleep(2)
                continue

            access_token = cls._broker_credentials["access_token"]
            
            active_ids = list(cls._active_security_ids)
            symbols_to_poll = []
            key_to_metadata = {}  # fyers_symbol.upper() -> List[Tuple[sec_id, exchange, symbol]]

            for sec_id in active_ids:
                val = cls._active_symbols_map.get(sec_id)
                if not val:
                    continue
                exchange, symbol = val[0], val[1]
                
                # Convert to Fyers symbol format
                sym = symbol.upper().strip()
                if ":" in str(sec_id):
                    fyers_symbol = sec_id
                elif sym == "NIFTY":
                    fyers_symbol = "NSE:NIFTY50-INDEX"
                elif sym == "BANKNIFTY":
                    fyers_symbol = "NSE:NIFTYBANK-INDEX"
                elif sym == "FINNIFTY":
                    fyers_symbol = "NSE:FINNIFTY-INDEX"
                elif sym == "MIDCPNIFTY":
                    fyers_symbol = "NSE:MIDCPNIFTY-INDEX"
                elif sym == "SENSEX":
                    fyers_symbol = "BSE:SENSEX-INDEX"
                elif sym == "BANKEX":
                    fyers_symbol = "BSE:BANKEX-INDEX"
                elif ":" not in sym:
                    ex = exchange.upper().strip() if exchange else "NSE"
                    fyers_symbol = f"{ex}:{sym}-EQ"
                else:
                    fyers_symbol = sym

                if fyers_symbol not in symbols_to_poll:
                    symbols_to_poll.append(fyers_symbol)
                
                fyers_key = fyers_symbol.upper()
                if fyers_key not in key_to_metadata:
                    key_to_metadata[fyers_key] = []
                key_to_metadata[fyers_key].append((sec_id, exchange, symbol))

            # Sync subscription state with Fyers DataApi if token or symbols set changed
            current_active_symbols_set = set(symbols_to_poll)
            if access_token != subscribed_token or current_active_symbols_set != subscribed_symbols:
                from app.services.fyers_service import FyersService
                if symbols_to_poll:
                    logger.info(f"Syncing Fyers DataApi subscriptions: {symbols_to_poll}")
                    # Unsubscribe symbols no longer needed
                    to_unsub = list(subscribed_symbols - current_active_symbols_set)
                    if to_unsub and subscribed_token == access_token:
                        asyncio.create_task(FyersService.unsubscribe_symbols(access_token, to_unsub))
                    # Subscribe current active symbols
                    asyncio.create_task(FyersService.subscribe_symbols(access_token, symbols_to_poll))
                subscribed_token = access_token
                subscribed_symbols = current_active_symbols_set

            if symbols_to_poll:
                try:
                    from datetime import datetime
                    cls._fyers_status = {"status": "polling", "time": datetime.now().isoformat(), "symbols": symbols_to_poll}
                    
                    from app.services.fyers_service import FyersService
                    t_recv = int(time.time() * 1000)
                    
                    # 1. Try fetching via GET /DataApi
                    res_json = await FyersService.get_subscribed_quotes(access_token)
                    use_fallback = True
                    
                    if res_json and res_json.get("s") == "ok" and "d" in res_json:
                        quotes_list = res_json["d"]
                        if quotes_list:
                            use_fallback = False
                            cls._fyers_status = {
                                "status": "success_data_api",
                                "time": datetime.now().isoformat(),
                                "polled_symbols": len(symbols_to_poll),
                                "data_symbols": [q.get("n") for q in quotes_list]
                            }
                            await cls._process_fyers_quotes(quotes_list, key_to_metadata, t_recv)
                    
                    # 2. Fall back to batch GET /quotes if GET /DataApi returned empty or failed
                    if use_fallback:
                        batch_size = 50
                        for i in range(0, len(symbols_to_poll), batch_size):
                            batch_symbols = symbols_to_poll[i:i + batch_size]
                            joined_symbols = ",".join(batch_symbols)
                            
                            url = f"https://api-t1.fyers.in/data/quotes?symbols={joined_symbols}"
                            headers = FyersService._headers(access_token)
                            
                            client = HttpClient.get_client(force_ipv6=False)
                            response = await client.get(url, headers=headers, timeout=5.0)
                            if response.status_code == 200:
                                res_json = response.json()
                                if res_json.get("s") == "ok" and "d" in res_json:
                                    quotes_list = res_json["d"]
                                    cls._fyers_status = {
                                        "status": "success_fallback", 
                                        "time": datetime.now().isoformat(), 
                                        "polled_symbols": len(symbols_to_poll), 
                                        "data_symbols": [q.get("n") for q in quotes_list]
                                    }
                                    await cls._process_fyers_quotes(quotes_list, key_to_metadata, t_recv)
                                else:
                                    cls._fyers_status = {"status": "fallback_empty", "time": datetime.now().isoformat(), "json": res_json}
                            else:
                                cls._fyers_status = {"status": f"HTTP {response.status_code}", "text": response.text[:200], "time": datetime.now().isoformat()}
                                logger.error(f"Fyers fallback quote poll failed: HTTP {response.status_code} - {response.text}")
                except Exception as ex:
                    from datetime import datetime
                    cls._fyers_status = {"status": "error", "error": str(ex), "time": datetime.now().isoformat()}
                    logger.error(f"Error in Fyers quotes poller loop iteration: {ex}")

            await asyncio.sleep(2)


    @classmethod
    async def run_kotakneo_ws(cls):
        """
        Manages the persistent, self-healing live connection to Kotak Neo WebSocket.
        """
        consecutive_failures = 0
        while True:
            if not cls._broker_credentials or cls._broker_credentials.get("broker_name", "").upper() != "KOTAKNEO":
                await asyncio.sleep(2)
                continue

            access_token_json = cls._broker_credentials["access_token"]
            client_id = cls._broker_credentials["client_id"]

            try:
                import json
                token_data = json.loads(access_token_json)
                final_token = token_data.get("access_token")
                sid = token_data.get("sid")
                server_id = token_data.get("serverId") or "1"
            except Exception:
                final_token = access_token_json
                sid = ""
                server_id = "1"

            try:
                from datetime import datetime
                cls._kotakneo_status = {"status": "connecting", "time": datetime.now().isoformat()}

                # Initialize instruments manager to ensure local CSV master is loaded
                from app.services.kotakneo_instruments import KotakNeoInstrumentManager
                await KotakNeoInstrumentManager.ensure_instruments()

                # Start the SDK NeoWebSocket
                from neo_api_client import NeoWebSocket
                
                cls._kotakneo_ws = NeoWebSocket(sid, final_token, server_id, None)

                # Bind event handlers
                def on_msg(msg):
                    cls.process_kotakneo_message(msg)

                def on_open():
                    logger.info("Kotak Neo WebSocket connected successfully!")
                    cls._kotakneo_status["status"] = "connected"
                    cls._kotakneo_status["time"] = datetime.now().isoformat()
                    # Trigger bulk subscription of active keys
                    asyncio.create_task(cls.subscribe_all_active_kotakneo_symbols())

                def on_err(err):
                    logger.error(f"Kotak Neo WebSocket error: {err}")

                def on_close():
                    logger.info("Kotak Neo WebSocket closed.")
                    cls._kotakneo_status["status"] = "closed"

                cls._kotakneo_ws.on_message = on_msg
                cls._kotakneo_ws.on_open = on_open
                cls._kotakneo_ws.on_error = on_err
                cls._kotakneo_ws.on_close = on_close

                logger.info("Opening Kotak Neo WebSocket connection...")
                cls._kotakneo_ws.start_websocket_thread()
                consecutive_failures = 0

                # Keep this async task alive to watch the connection state
                while cls._broker_credentials and cls._broker_credentials.get("broker_name", "").upper() == "KOTAKNEO":
                    await asyncio.sleep(5)

            except Exception as e:
                from datetime import datetime
                consecutive_failures += 1
                cls._kotakneo_status = {"status": "error", "error": str(e), "time": datetime.now().isoformat(), "failures": consecutive_failures}
                logger.error(
                    f"Kotak Neo WebSocket connection error: {e}. Retrying in 5 seconds..."
                )
                cls._kotakneo_ws = None
                await asyncio.sleep(5)

    @classmethod
    def process_kotakneo_message(cls, message):
        """
        Processes tick messages from Kotak Neo WebSocket.
        """
        if not isinstance(message, dict):
            return

        msg_type = message.get("type")
        data = message.get("data")

        if msg_type == "stock_feed" and isinstance(data, list):
            import time
            from app.services.kotakneo_instruments import KotakNeoInstrumentManager
            for item in data:
                try:
                    token = item.get("tk")
                    if not token:
                        continue

                    # Retrieve symbol from mapping
                    val = cls._active_symbols_map.get(str(token))
                    if val:
                        exchange, symbol = val[0], val[1]
                    else:
                        # Fallback to KotakNeoInstrumentManager memory cache lookup
                        info = KotakNeoInstrumentManager.get_instrument_by_token("nse_cm", token) or \
                               KotakNeoInstrumentManager.get_instrument_by_token("nse_fo", token)
                        if info:
                            symbol = info["trading_symbol"]
                            exchange = "NSE"
                        else:
                            symbol = ""
                            exchange = "NSE"

                    ltp = float(item.get("ltp", 0.0)) if item.get("ltp") else 0.0
                    if ltp == 0.0:
                        continue

                    open_price = float(item.get("op", 0.0)) if item.get("op") else 0.0
                    high_price = float(item.get("h", 0.0)) if item.get("h") else 0.0
                    low_price = float(item.get("lo", 0.0)) if item.get("lo") else 0.0
                    close_price = float(item.get("c", 0.0)) if item.get("c") else 0.0
                    volume = int(item.get("v", 0)) if item.get("v") else 0
                    avg_price = float(item.get("ap", 0.0)) if item.get("ap") else 0.0

                    tick_payload = {
                        "securityId": str(token),
                        "symbol": symbol,
                        "lastPrice": ltp,
                        "open": open_price,
                        "high": high_price,
                        "low": low_price,
                        "close": close_price,
                        "volume": volume,
                        "avgPrice": avg_price,
                        "time": int(time.time() * 1000)
                    }

                    # Publish tick to Redis and telemetry
                    asyncio.create_task(cls.publish_tick_telemetry(tick_payload))

                except Exception as parse_err:
                    logger.error(f"Error parsing Kotak Neo tick: {parse_err}")

    @classmethod
    async def subscribe_all_active_kotakneo_symbols(cls):
        """
        Subscribes all globally active security tokens on Kotak Neo WebSocket client.
        """
        if not cls._kotakneo_ws:
            return
        
        active_ids = list(cls._active_security_ids)
        if not active_ids:
            return
        
        logger.info(f"Kotak Neo WS: Subscribing to active tokens: {active_ids}")
        inst_tokens = []
        for sec_id in active_ids:
            val = cls._active_symbols_map.get(sec_id)
            if val:
                exchange, symbol = val[0], val[1]
                is_option = any(term in symbol for term in [" CE", " PE"])
                segment = "nse_fo" if is_option else "nse_cm"
            else:
                segment = "nse_cm"
            
            inst_tokens.append({"instrument_token": str(sec_id), "exchange_segment": segment})
        
        try:
            cls._kotakneo_ws.get_live_feed(inst_tokens, isIndex=False, isDepth=False)
        except Exception as e:
            logger.error(f"Error subscribing symbols on Kotak Neo WS: {e}")


