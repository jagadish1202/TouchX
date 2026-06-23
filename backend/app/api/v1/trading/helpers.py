import traceback
import os
from datetime import datetime
from typing import Any

from app.services.feed_handler_service import InMemoryTickStore

def log_trading_error(operation: str, broker: Any, error: Exception):
    try:
        # Resolve path to scratch directory
        scratch_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "..", "scratch"))
        os.makedirs(scratch_dir, exist_ok=True)
        error_file = os.path.join(scratch_dir, "trading_api_errors.txt")
        
        token_len = len(broker.access_token) if broker and broker.access_token else 0
        error_details = [
            f"=== Trading API Error: {operation} ===",
            f"Time: {datetime.now().isoformat()}",
            f"Broker ID: {broker.id if broker else 'None'}",
            f"Broker Name: {broker.broker_name if broker else 'None'}",
            f"Client ID: {broker.client_id if broker else 'None'}",
            f"Token Length: {token_len}",
            f"Error: {str(error)}",
            "Traceback:",
            traceback.format_exc(),
            "-" * 50
        ]
        with open(error_file, "a", encoding="utf-8") as f:
            f.write("\n".join(error_details) + "\n")
    except Exception as ex:
        print(f"Failed to log trading error to file: {ex}")


async def resolve_latest_price_from_cache(
    symbol: str, security_id: str, exchange: str, default_price: float
) -> float:
    # 1. Try resolving by security_id
    if security_id:
        tick = InMemoryTickStore.get(security_id)
        if tick and "last_price" in tick:
            return float(tick["last_price"])

    # 2. Try resolving by symbol name
    if symbol:
        tick = InMemoryTickStore.get(symbol)
        if tick and "last_price" in tick:
            return float(tick["last_price"])

    # 3. Try resolving from Redis cached LTP key (crucial when market is closed / WS is inactive)
    if exchange and symbol:
        from app.services.redis_service import RedisService
        cached_ltp = await RedisService.get_cached_ltp(exchange, symbol)
        if cached_ltp is not None:
            return cached_ltp

    return default_price
