import asyncio
import sys
import os

# Add the backend directory to path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.core.config import settings
from app.services.kafka_service import KafkaServiceManager

async def main():
    print("--- 1. Testing KafkaServiceManager Initialization without Broker ---")
    
    # Initialize the Kafka service manager. It should try to connect to localhost:9092,
    # fail (or notice missing package/timeout), log a failure warning, and disable the service.
    print(f"Initializing KafkaServiceManager with broker URL: {settings.KAFKA_BROKER_URL}")
    await KafkaServiceManager.initialize(settings.KAFKA_BROKER_URL)
    
    print(f"Producer Initialized: {KafkaServiceManager._producer is not None}")
    assert KafkaServiceManager._producer is None, "Expected producer to be None when connection fails or is disabled"
    print("✓ Successfully handled missing broker initialization!")
    
    print("\n--- 2. Testing Event Publication without Initialized Broker ---")
    test_tick = {
        "securityId": "NSE_RELIANCE",
        "last_price": 2450.75,
        "exchange": "NSE",
        "timestamp": 1690000000
    }
    
    # Attempting to publish should not crash the app, but should print/log an error
    print("Publishing tick to 'ticks' topic (should log a 'not initialized' error)...")
    await KafkaServiceManager.publish_event(
        topic="ticks",
        key="NSE_RELIANCE",
        value=test_tick
    )
    print("✓ Event publication skipped gracefully without raising an exception!")
    
    print("\n--- 3. Testing Graceful Shutdown ---")
    await KafkaServiceManager.close()
    print(f"Service running status: {KafkaServiceManager._running}")
    assert KafkaServiceManager._running is False, "KafkaServiceManager should not be running after close"
    print("✓ KafkaServiceManager shutdown successfully!")

if __name__ == "__main__":
    asyncio.run(main())
