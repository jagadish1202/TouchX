# Proxy forwarding file for backward compatibility/shadowing prevention.
# The actual logic is located in the `app/api/v1/ws/` package.

from app.api.v1.ws import router, ws_manager
