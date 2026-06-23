# Proxy forwarding file for backward compatibility/shadowing prevention.
# The actual endpoints and logic are located in the `app/api/v1/trading/` package.

from app.api.v1.trading import router, persist_order_background, resolve_latest_price_from_redis
