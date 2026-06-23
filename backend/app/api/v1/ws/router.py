import json
import logging
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query

from .manager import ws_manager
from .helpers import get_user_from_token, get_broker_config

logger = logging.getLogger("[WS_GATEWAY]")
router = APIRouter()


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
                # Increment incoming message count
                try:
                    from app.core.monitoring import WEBSOCKET_MESSAGES_TOTAL, PROMETHEUS_AVAILABLE
                    from app.core.config import settings
                    if settings.ENABLE_PROMETHEUS and PROMETHEUS_AVAILABLE and WEBSOCKET_MESSAGES_TOTAL:
                        WEBSOCKET_MESSAGES_TOTAL.labels(direction="in").inc()
                except Exception:
                    pass

                msg = json.loads(data_str)
                if msg.get("action") == "ping":
                    import time
                    t_recv = int(time.time() * 1000)
                    pong_msg = {
                        "type": "PONG",
                        "timestamp": msg.get("timestamp"),
                        "t_recv": t_recv,
                        "t_send": int(time.time() * 1000)
                    }
                    await websocket.send_json(pong_msg)
                    ws_manager.last_send_time[websocket] = time.time()
                    # Increment outgoing message count
                    try:
                        if settings.ENABLE_PROMETHEUS and PROMETHEUS_AVAILABLE and WEBSOCKET_MESSAGES_TOTAL:
                            WEBSOCKET_MESSAGES_TOTAL.labels(direction="out").inc()
                    except Exception:
                        pass
                    continue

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
                        symbol = inst.get("Symbol") or inst.get("symbol")
                        if not symbol or symbol == "INSTRUMENT":
                            if sec_id == "13":
                                symbol = "NIFTY"
                            elif sec_id == "25":
                                symbol = "BANKNIFTY"
                            elif sec_id == "27":
                                symbol = "FINNIFTY"
                            elif sec_id == "442":
                                symbol = "MIDCPNIFTY"
                            elif sec_id == "51":
                                symbol = "SENSEX"
                            elif sec_id == "69":
                                symbol = "BANKEX"
                            else:
                                # Try to resolve from DB using the active broker model
                                try:
                                    from sqlalchemy import select
                                    from app.db.session import async_session_maker
                                    from app.db.models import get_instrument_model
                                    async with async_session_maker() as session:
                                        model = get_instrument_model(broker.broker_name)
                                        query = select(model.trading_symbol).filter(model.security_id == sec_id).limit(1)
                                        res_db = await session.execute(query)
                                        db_sym = res_db.scalar_one_or_none()
                                        if db_sym:
                                            symbol = db_sym
                                except Exception as db_err:
                                    logger.debug(f"Failed to resolve symbol name from DB for {sec_id}: {db_err}")
                                
                                if not symbol:
                                    symbol = "INSTRUMENT"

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
