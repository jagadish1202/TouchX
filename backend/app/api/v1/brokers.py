# Proxy forwarding file for backward compatibility/shadowing prevention.
# The actual endpoints are located in the `app/api/v1/brokers/` package.

from app.api.v1.brokers import router
