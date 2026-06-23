import sys
import os
import asyncio

# Add the backend directory to path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.core.monitoring import setup_logging, CloudWatchMonitoringService, CloudWatchASGIMiddleware
from app.core.config import settings

async def main():
    print("--- Testing Monitoring Setup ---")
    print(f"ENABLE_CLOUDWATCH: {settings.ENABLE_CLOUDWATCH}")
    print(f"CLOUDWATCH_LOG_GROUP: {settings.CLOUDWATCH_LOG_GROUP}")
    print(f"CLOUDWATCH_METRIC_NAMESPACE: {settings.CLOUDWATCH_METRIC_NAMESPACE}")
    
    print("\n1. Initializing setup_logging()...")
    try:
        setup_logging()
        print("Logging setup succeeded.")
    except Exception as e:
        print(f"Logging setup failed: {e}")
        return
        
    print("\n2. Initializing CloudWatchMonitoringService...")
    try:
        CloudWatchMonitoringService.initialize()
        print("Monitoring service initialized successfully.")
    except Exception as e:
        print(f"Monitoring service initialization failed: {e}")
        return
        
    print("\n3. Testing record_metric (fallback verification)...")
    try:
        # Record a dummy metric (should log to debug/console if CloudWatch is disabled)
        CloudWatchMonitoringService.record_metric(
            name="TestMetric",
            value=42.0,
            unit="Count",
            dimensions={"Environment": "Test"}
        )
        print("Metric recording completed without exception.")
    except Exception as e:
        print(f"Metric recording failed: {e}")
        return

    print("\n4. Shutting down CloudWatchMonitoringService...")
    try:
        await CloudWatchMonitoringService.shutdown()
        print("Monitoring service shut down successfully.")
    except Exception as e:
        print(f"Monitoring service shutdown failed: {e}")
        return

    print("\n--- All tests completed successfully! ---")

if __name__ == "__main__":
    asyncio.run(main())
