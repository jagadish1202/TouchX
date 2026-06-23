from typing import Optional
from .router import router
from . import orders, positions, portfolio, diagnostics
from .orders import persist_order_background
from .helpers import resolve_latest_price_from_cache

# Legacy wrapper function re-exported to support downstream import in paper_trading.py
async def resolve_latest_price_from_redis(
    symbol: str, security_id: str, default_price: float, prefer_existing: Optional[float] = None
) -> float:
    return await resolve_latest_price_from_cache(symbol, security_id, "NSE", default_price)


