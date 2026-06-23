import sys
import os
from datetime import datetime, timedelta, timezone

# Add the backend directory to path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.core.config import settings

def get_cloudwatch_metrics():
    print("=== Fetching Latency Monitoring Statistics from AWS CloudWatch ===")
    
    # Check if boto3 is installed
    try:
        import boto3
    except ImportError:
        print("Error: 'boto3' package is not installed. Run 'pip install boto3' first.")
        return

    # Check config
    if not settings.ENABLE_CLOUDWATCH:
        print("Warning: ENABLE_CLOUDWATCH is set to False in settings. Local fallback is active.")
        print("To retrieve real CloudWatch metrics, enable CloudWatch and configure AWS credentials.")
        return

    # Configure credentials
    kwargs = {}
    if settings.AWS_ACCESS_KEY_ID:
        kwargs["aws_access_key_id"] = settings.AWS_ACCESS_KEY_ID
    if settings.AWS_SECRET_ACCESS_KEY:
        kwargs["aws_secret_access_key"] = settings.AWS_SECRET_ACCESS_KEY
    if settings.AWS_REGION_NAME:
        kwargs["region_name"] = settings.AWS_REGION_NAME

    try:
        session = boto3.Session(**kwargs)
        cw_client = session.client("cloudwatch")
    except Exception as err:
        print(f"Error initializing boto3 session: {err}")
        return

    namespace = settings.CLOUDWATCH_METRIC_NAMESPACE
    metrics = ["APIRequestLatency", "OrderPlacementLatency"]
    
    # Query window: last 60 minutes
    end_time = datetime.now(timezone.utc)
    start_time = end_time - timedelta(minutes=60)

    for metric_name in metrics:
        print(f"\nQuerying stats for Metric: '{metric_name}' in Namespace: '{namespace}'...")
        try:
            response = cw_client.get_metric_statistics(
                Namespace=namespace,
                MetricName=metric_name,
                StartTime=start_time,
                EndTime=end_time,
                Period=60,  # 1-minute intervals
                Statistics=["SampleCount", "Average", "Minimum", "Maximum"],
                Unit="Milliseconds"
            )
            
            datapoints = response.get("Datapoints", [])
            if not datapoints:
                print("-> No datapoints found for this metric in the last 60 minutes.")
                continue

            # Sort datapoints chronologically
            datapoints.sort(key=lambda x: x["Timestamp"])

            print(f"{'Timestamp (UTC)':<25} | {'Count':<6} | {'Min (ms)':<9} | {'Avg (ms)':<9} | {'Max (ms)':<9}")
            print("-" * 65)
            for dp in datapoints:
                ts_str = dp["Timestamp"].strftime("%Y-%m-%d %H:%M:%S")
                count = int(dp["SampleCount"])
                minimum = round(dp["Minimum"], 2)
                average = round(dp["Average"], 2)
                maximum = round(dp["Maximum"], 2)
                print(f"{ts_str:<25} | {count:<6} | {minimum:<9} | {average:<9} | {maximum:<9}")
                
        except Exception as e:
            print(f"Error querying metric stats: {e}")

if __name__ == "__main__":
    get_cloudwatch_metrics()
