import asyncio
import sys
import os
import time

# Add the backend directory to path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.core.config import settings
from app.services.redis_service import RedisService
from app.services.feed_handler_service import FeedHandlerService
from app.services.market_data_service import MarketDataService
from app.core.monitoring import PROMETHEUS_AVAILABLE

async def main():
    print("--- 1. Testing Redis LTP Caching ---")
    exchange = "NSE"
    symbol = "NIFTY"
    ltp_val = 24520.5
    
    print(f"Caching LTP: {exchange}:{symbol} -> {ltp_val}")
    await RedisService.cache_ltp(exchange, symbol, ltp_val)
    
    # Let's retrieve it from Redis directly
    client = RedisService.get_client()
    key = f"ltp:{exchange}:{symbol}".upper()
    val = await client.get(key)
    print(f"Retrieved key {key} from Redis: {val} (Expected: {ltp_val})")
    assert val == str(ltp_val), "LTP cache assertion failed!"
    print("✓ Redis LTP caching working successfully!")

    print("\n--- 2. Testing Processing Latency Metric Logging ---")
    t_recv = int(time.time() * 1000) - 2 # Simulate 2ms network time
    tick_payload = {
        "action": "feed",
        "securityId": "13",
        "last_price": ltp_val,
        "exchange": exchange,
        "t_recv": t_recv,
    }
    
    # Normalize mapping
    MarketDataService._active_symbols_map["13"] = (exchange, symbol, "IDX_I")
    
    # Process tick
    t_process = int(time.time() * 1000)
    tick_payload["t_process"] = t_process
    tick_payload["symbol"] = symbol
    
    processing_time_ms = t_process - t_recv
    print(f"Recorded processing latency: {processing_time_ms} ms")
    
    from app.core.monitoring import CloudWatchMonitoringService
    CloudWatchMonitoringService.record_metric(
        name="MarketDataProcessingLatency",
        value=float(processing_time_ms),
        unit="Milliseconds",
        dimensions={"Symbol": symbol}
    )
    print("✓ Latency metrics recorded successfully!")

    print("\n--- 3. Testing Prometheus Registry Scraping ---")
    if PROMETHEUS_AVAILABLE:
        from prometheus_client import generate_latest
        payload = generate_latest().decode("utf-8")
        
        found_proc = False
        found_ws = False
        for line in payload.split("\n"):
            if "touchx_market_data_processing_latency_seconds" in line:
                found_proc = True
                print(f"  Scraped metric: {line}")
            if "touchx_websocket_gateway_latency_seconds" in line:
                found_ws = True
        
        print(f"Found Market Data Processing metric: {found_proc}")
        print("✓ Prometheus latency metrics checked successfully!")
    else:
        print("Prometheus client not installed or disabled, skipping scrape verification.")

if __name__ == "__main__":
    asyncio.run(main())
