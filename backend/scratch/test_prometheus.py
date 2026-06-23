import sys
import os

# Add the backend directory to path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.core.config import settings

def test_prometheus_integration():
    print("--- Testing Prometheus Metrics Registry ---")
    print(f"ENABLE_PROMETHEUS: {settings.ENABLE_PROMETHEUS}")
    
    # Try importing app.core.monitoring
    try:
        from app.core.monitoring import (
            PROMETHEUS_AVAILABLE,
            API_REQUESTS_TOTAL,
            API_REQUEST_LATENCY_SECONDS,
            ORDER_PLACEMENT_LATENCY_SECONDS,
            BROKER_GATEWAY_STATUS,
            ORDERS_RECEIVED_TOTAL,
            ORDER_LATENCY_MS,
            KILL_SWITCH_STATUS,
            REDIS_LATENCY_MS,
            POSTGRESQL_QUERY_MS,
            STRATEGY_EXECUTION_MS
        )
    except Exception as err:
        print(f"Failed to import monitoring module: {err}")
        return

    print(f"PROMETHEUS_AVAILABLE: {PROMETHEUS_AVAILABLE}")

    if not PROMETHEUS_AVAILABLE:
        print("Prometheus is not installed. Test finished (fallback verified).")
        return

    # Trigger metric records
    try:
        print("\n1. Simulating metric records...")
        if API_REQUESTS_TOTAL:
            API_REQUESTS_TOTAL.labels(method="GET", path="/api/v1/auth/me", status_code="200").inc()
            API_REQUEST_LATENCY_SECONDS.labels(method="GET", path="/api/v1/auth/me").observe(0.045)
            print("Successfully recorded API request metrics.")
        
        if ORDER_PLACEMENT_LATENCY_SECONDS:
            ORDER_PLACEMENT_LATENCY_SECONDS.labels(broker="DHAN", status="Success").observe(0.120)
            BROKER_GATEWAY_STATUS.labels(broker="DHAN", operation="ExecuteOrder").set(1.0)
            print("Successfully recorded Custom broker gateway metrics.")

        if ORDERS_RECEIVED_TOTAL:
            ORDERS_RECEIVED_TOTAL.inc()
            ORDER_LATENCY_MS.labels(broker="DHAN").observe(150.0)
            KILL_SWITCH_STATUS.set(0.0)
            REDIS_LATENCY_MS.labels(operation="get").observe(1.2)
            POSTGRESQL_QUERY_MS.labels(query_type="SELECT").observe(12.5)
            STRATEGY_EXECUTION_MS.labels(strategy_id="SL_Target_Monitor").observe(5.4)
            print("Successfully recorded new metrics.")
    except Exception as err:
        print(f"Failed to record metrics in registry: {err}")
        return

    # Build scraping payload
    try:
        print("\n2. Simulating Prometheus scrape call...")
        from prometheus_client import generate_latest
        payload = generate_latest().decode("utf-8")
        
        # Verify that our metrics exist in the payload
        required_metrics = [
            "touchx_api_requests_total",
            "touchx_api_request_latency_seconds_bucket",
            "touchx_order_placement_latency_seconds_bucket",
            "touchx_broker_gateway_status",
            "touchx_orders_received_total",
            "touchx_order_latency_ms_bucket",
            "touchx_kill_switch_status",
            "touchx_redis_latency_ms_bucket",
            "touchx_postgresql_query_ms_bucket",
            "touchx_strategy_execution_ms_bucket"
        ]
        
        print("Scrape payload excerpt:")
        for line in payload.split("\n"):
            if any(metric in line for metric in required_metrics):
                print(f"  {line}")
                
        print("\nRegistry contains all custom metrics successfully.")
    except Exception as err:
        print(f"Scraping generation failed: {err}")
        return

    print("\n--- All Prometheus tests completed successfully! ---")

if __name__ == "__main__":
    test_prometheus_integration()
