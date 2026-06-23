import logging
import time
import asyncio
from typing import Dict, Any, List, Optional
from app.core.config import settings
from starlette.types import ASGIApp, Scope, Receive, Send

logger = logging.getLogger("app.core.monitoring")

# A queue to hold metrics for background sending (prevents blocking HTTP requests)
metric_queue = asyncio.Queue()

# Try to import watchtower and boto3, fallback gracefully if not installed
try:
    import boto3
    import watchtower
    BOTO3_AVAILABLE = True
except ImportError:
    BOTO3_AVAILABLE = False
    logger.warning("AWS CloudWatch dependencies (boto3, watchtower) are not installed. CloudWatch monitoring will be disabled and fall back to console.")

# Try to import prometheus-client, fallback gracefully if not installed
try:
    from prometheus_client import Counter, Histogram, Gauge
    PROMETHEUS_AVAILABLE = True
except ImportError:
    PROMETHEUS_AVAILABLE = False
    logger.warning("Prometheus dependencies (prometheus-client) are not installed. Prometheus monitoring will be disabled.")

if PROMETHEUS_AVAILABLE:
    API_REQUESTS_TOTAL = Counter(
        "touchx_api_requests_total",
        "Total HTTP API requests",
        ["method", "path", "status_code"]
    )
    API_REQUEST_LATENCY_SECONDS = Histogram(
        "touchx_api_request_latency_seconds",
        "HTTP API request latency in seconds",
        ["method", "path"]
    )
    ORDER_PLACEMENT_LATENCY_SECONDS = Histogram(
        "touchx_order_placement_latency_seconds",
        "Order placement latency via broker API in seconds",
        ["broker", "status", "symbol"]
    )
    BROKER_GATEWAY_STATUS = Gauge(
        "touchx_broker_gateway_status",
        "Broker gateway status (1 for active/success, 0 for down/failure)",
        ["broker", "operation"]
    )
    MARKET_DATA_PROCESSING_LATENCY_SECONDS = Histogram(
        "touchx_market_data_processing_latency_seconds",
        "Market data latency (Dhan binary parsing to TouchX processing) in seconds",
        ["symbol"]
    )
    WEBSOCKET_GATEWAY_LATENCY_SECONDS = Histogram(
        "touchx_websocket_gateway_latency_seconds",
        "Websocket gateway latency (Dhan receive to client WS send) in seconds",
        ["symbol"]
    )
    DHAN_API_LATENCY_SECONDS = Histogram(
        "touchx_dhan_api_latency_seconds",
        "Dhan REST API outgoing request latency in seconds",
        ["operation"]
    )
    ACTIVE_USERS = Gauge(
        "touchx_active_users",
        "Currently active logged-in users (active in the last 5 minutes)"
    )
    WEBSOCKET_CONNECTIONS = Gauge(
        "touchx_websocket_connections",
        "Currently active WebSocket client connections"
    )
    ORDERS_RECEIVED_TOTAL = Counter(
        "touchx_orders_received_total",
        "Total orders received"
    )
    ORDERS_EXECUTED_TOTAL = Counter(
        "touchx_orders_executed_total",
        "Total orders executed successfully",
        ["broker"]
    )
    ORDERS_FAILED_TOTAL = Counter(
        "touchx_orders_failed_total",
        "Total orders failed",
        ["broker", "reason"]
    )
    ORDER_LATENCY_MS = Histogram(
        "touchx_order_latency_ms",
        "Order latency in milliseconds",
        ["broker"],
        buckets=(10, 50, 100, 250, 500, 1000, 2500, 5000, 10000)
    )
    MARKET_FEED_LATENCY_MS = Histogram(
        "touchx_market_feed_latency_ms",
        "Market feed latency in milliseconds",
        ["symbol"],
        buckets=(1, 5, 10, 25, 50, 100, 250, 500, 1000)
    )
    TICK_PROCESSING_MS = Histogram(
        "touchx_tick_processing_ms",
        "Tick processing time in milliseconds",
        ["symbol"],
        buckets=(0.1, 0.5, 1.0, 2.5, 5.0, 10.0, 25.0, 50.0, 100.0)
    )
    BROKER_LATENCY_MS = Histogram(
        "touchx_broker_latency_ms",
        "Broker connection latency in milliseconds",
        ["broker", "operation"],
        buckets=(10, 50, 100, 250, 500, 1000, 2500, 5000, 10000)
    )
    WEBSOCKET_MESSAGES_TOTAL = Counter(
        "touchx_websocket_messages_total",
        "Total WebSocket messages received/sent",
        ["direction"]
    )
    API_ERRORS_TOTAL = Counter(
        "touchx_api_errors_total",
        "Total HTTP API request errors",
        ["method", "path", "status_code"]
    )
    RMS_REJECTIONS_TOTAL = Counter(
        "touchx_rms_rejections_total",
        "Total risk management system rejections"
    )
    KILL_SWITCH_STATUS = Gauge(
        "touchx_kill_switch_status",
        "Kill switch status (1 for active, 0 for inactive)"
    )
    STRATEGY_EXECUTION_MS = Histogram(
        "touchx_strategy_execution_ms",
        "Strategy execution latency in milliseconds",
        ["strategy_id"],
        buckets=(1, 5, 10, 25, 50, 100, 250, 500, 1000)
    )
    POSTGRESQL_QUERY_MS = Histogram(
        "touchx_postgresql_query_ms",
        "PostgreSQL query execution time in milliseconds",
        ["query_type"],
        buckets=(0.5, 1.0, 2.5, 5.0, 10.0, 25.0, 50.0, 100.0, 250.0, 500.0)
    )
    REDIS_LATENCY_MS = Histogram(
        "touchx_redis_latency_ms",
        "Redis operations latency in milliseconds",
        ["operation"],
        buckets=(0.1, 0.5, 1.0, 2.5, 5.0, 10.0, 25.0, 50.0, 100.0)
    )
else:
    API_REQUESTS_TOTAL = None
    API_REQUEST_LATENCY_SECONDS = None
    ORDER_PLACEMENT_LATENCY_SECONDS = None
    BROKER_GATEWAY_STATUS = None
    MARKET_DATA_PROCESSING_LATENCY_SECONDS = None
    WEBSOCKET_GATEWAY_LATENCY_SECONDS = None
    DHAN_API_LATENCY_SECONDS = None
    ACTIVE_USERS = None
    WEBSOCKET_CONNECTIONS = None
    ORDERS_RECEIVED_TOTAL = None
    ORDERS_EXECUTED_TOTAL = None
    ORDERS_FAILED_TOTAL = None
    ORDER_LATENCY_MS = None
    MARKET_FEED_LATENCY_MS = None
    TICK_PROCESSING_MS = None
    BROKER_LATENCY_MS = None
    WEBSOCKET_MESSAGES_TOTAL = None
    API_ERRORS_TOTAL = None
    RMS_REJECTIONS_TOTAL = None
    KILL_SWITCH_STATUS = None
    STRATEGY_EXECUTION_MS = None
    POSTGRESQL_QUERY_MS = None
    REDIS_LATENCY_MS = None


_kill_switch_active_date = None

def get_kill_switch_status() -> float:
    global _kill_switch_active_date
    if _kill_switch_active_date is None:
        return 0.0
    from datetime import date
    if _kill_switch_active_date == date.today():
        return 1.0
    return 0.0

def set_kill_switch_active(active: bool = True):
    global _kill_switch_active_date
    if active:
        from datetime import date
        _kill_switch_active_date = date.today()
    else:
        _kill_switch_active_date = None




def setup_logging():
    """Configure python logging system. Connect watchtower handler if enabled."""
    log_format = "%(asctime)s - %(name)s - %(levelname)s - %(message)s"
    
    # Configure root logger with standard basicConfig to direct output to console
    logging.basicConfig(level=logging.INFO, format=log_format)
    
    # Prevent infinite loop or excessive log verbosity from AWS SDK itself
    logging.getLogger("botocore").setLevel(logging.WARNING)
    logging.getLogger("urllib3").setLevel(logging.WARNING)
    logging.getLogger("boto3").setLevel(logging.WARNING)
    
    if settings.ENABLE_CLOUDWATCH:
        if not BOTO3_AVAILABLE:
            logging.warning("ENABLE_CLOUDWATCH is set to True but boto3 or watchtower is not installed. Falling back to console-only logging.")
            return

        try:
            kwargs = {}
            if settings.AWS_ACCESS_KEY_ID:
                kwargs["aws_access_key_id"] = settings.AWS_ACCESS_KEY_ID
            if settings.AWS_SECRET_ACCESS_KEY:
                kwargs["aws_secret_access_key"] = settings.AWS_SECRET_ACCESS_KEY
            if settings.AWS_REGION_NAME:
                kwargs["region_name"] = settings.AWS_REGION_NAME

            session = boto3.Session(**kwargs)
            cw_client = session.client("logs")
            
            # Avoid watchtower recursion
            logging.getLogger("watchtower").setLevel(logging.WARNING)

            # Add watchtower handler to the root logger
            cw_handler = watchtower.CloudWatchLogHandler(
                log_group_name=settings.CLOUDWATCH_LOG_GROUP,
                log_stream_name=settings.CLOUDWATCH_LOG_STREAM,
                boto3_client=cw_client,
                create_log_group=True,
            )
            logging.getLogger().addHandler(cw_handler)
            logging.info("CloudWatch logging handler added to root logger successfully.")
        except Exception as e:
            logging.error(f"Failed to add CloudWatch logging handler: {e}. Falling back to console logging.")


class CloudWatchMonitoringService:
    _cw_client = None
    _boto_session = None
    _background_task = None
    _is_running = False

    @classmethod
    def initialize(cls):
        """Initialize the CloudWatch Monitoring client and start background sender if enabled"""
        if not settings.ENABLE_CLOUDWATCH:
            logger.info("CloudWatch metric monitoring is disabled (ENABLE_CLOUDWATCH=False).")
            return

        if not BOTO3_AVAILABLE:
            logger.warning("CloudWatch metric monitoring is enabled but boto3 is not installed. Disabling metrics transmission.")
            return

        try:
            kwargs = {}
            if settings.AWS_ACCESS_KEY_ID:
                kwargs["aws_access_key_id"] = settings.AWS_ACCESS_KEY_ID
            if settings.AWS_SECRET_ACCESS_KEY:
                kwargs["aws_secret_access_key"] = settings.AWS_SECRET_ACCESS_KEY
            if settings.AWS_REGION_NAME:
                kwargs["region_name"] = settings.AWS_REGION_NAME

            cls._boto_session = boto3.Session(**kwargs)
            cls._cw_client = cls._boto_session.client("cloudwatch")
            
            # Start background queue processor
            cls._is_running = True
            cls._background_task = asyncio.create_task(cls._process_metric_queue())
            logger.info("CloudWatch metric monitoring initialized successfully.")
        except Exception as e:
            logger.error(f"Failed to initialize CloudWatch metric monitoring: {e}. Falling back to local logging.")
            cls._cw_client = None

    @classmethod
    async def shutdown(cls):
        """Shut down the background sender gracefully"""
        cls._is_running = False
        
        # Drain any remaining metrics in the queue before exit
        if cls._cw_client and not metric_queue.empty():
            try:
                metrics = []
                while not metric_queue.empty() and len(metrics) < 20:
                    metrics.append(metric_queue.get_nowait())
                    metric_queue.task_done()
                
                if metrics:
                    loop = asyncio.get_running_loop()
                    await loop.run_in_executor(None, cls._send_to_cloudwatch, metrics)
            except Exception as e:
                logger.error(f"Error draining metrics queue during shutdown: {e}")

        if cls._background_task:
            cls._background_task.cancel()
            try:
                await cls._background_task
            except asyncio.CancelledError:
                pass
            logger.info("CloudWatch metric monitoring background task stopped.")

    @classmethod
    def record_metric(cls, name: str, value: float, unit: str = "None", dimensions: Optional[Dict[str, str]] = None):
        """Enqueues a metric to be sent to CloudWatch in the background and records to Prometheus"""
        # Expose custom metrics to Prometheus if enabled (runs independently of CloudWatch status)
        if settings.ENABLE_PROMETHEUS and PROMETHEUS_AVAILABLE:
            try:
                dims = dimensions or {}
                if name == "BrokerGatewayStatus":
                    broker = dims.get("Broker", "UNKNOWN")
                    operation = dims.get("Operation", "UNKNOWN")
                    BROKER_GATEWAY_STATUS.labels(broker=broker, operation=operation).set(float(value))
                elif name == "OrderPlacementLatency":
                    broker = dims.get("Broker", "UNKNOWN")
                    status = dims.get("Status", "UNKNOWN")
                    symbol = dims.get("Symbol", "UNKNOWN")
                    ORDER_PLACEMENT_LATENCY_SECONDS.labels(broker=broker, status=status, symbol=symbol).observe(float(value) / 1000.0)
                elif name == "DhanApiLatency":
                    operation = dims.get("Operation", "UNKNOWN")
                    if DHAN_API_LATENCY_SECONDS:
                        DHAN_API_LATENCY_SECONDS.labels(operation=operation).observe(float(value) / 1000.0)
                elif name == "MarketDataProcessingLatency":
                    symbol = dims.get("Symbol", "UNKNOWN")
                    MARKET_DATA_PROCESSING_LATENCY_SECONDS.labels(symbol=symbol).observe(float(value) / 1000.0)
                elif name == "WebsocketGatewayLatency":
                    symbol = dims.get("Symbol", "UNKNOWN")
                    WEBSOCKET_GATEWAY_LATENCY_SECONDS.labels(symbol=symbol).observe(float(value) / 1000.0)
            except Exception as prom_err:
                logger.debug(f"Failed to record custom metric in Prometheus: {prom_err}")

        if not settings.ENABLE_CLOUDWATCH or not cls._is_running or not BOTO3_AVAILABLE:
            logger.debug(f"[METRIC FALLBACK] Name: {name}, Value: {value}, Unit: {unit}, Dimensions: {dimensions}")
            return

        metric_data = {
            "MetricName": name,
            "Value": float(value),
            "Unit": unit,
            "Timestamp": time.time(),
        }
        if dimensions:
            metric_data["Dimensions"] = [
                {"Name": k, "Value": str(v)} for k, v in dimensions.items()
            ]

        try:
            loop = asyncio.get_running_loop()
            if loop.is_running():
                loop.call_soon_threadsafe(metric_queue.put_nowait, metric_data)
            else:
                metric_queue.put_nowait(metric_data)
        except RuntimeError:
            # Fallback for when there is no running event loop
            pass

    @classmethod
    async def _process_metric_queue(cls):
        """Background loop that batches metrics and sends them to CloudWatch"""
        while cls._is_running:
            try:
                # Wait for at least one metric
                metric = await metric_queue.get()
                metrics = [metric]

                # Pull any other pending metrics to batch up to 20 metrics (AWS limit for put_metric_data is 20)
                while not metric_queue.empty() and len(metrics) < 20:
                    try:
                        metrics.append(metric_queue.get_nowait())
                    except asyncio.QueueEmpty:
                        break

                # Send batch to CloudWatch
                if cls._cw_client:
                    loop = asyncio.get_running_loop()
                    await loop.run_in_executor(
                        None,
                        cls._send_to_cloudwatch,
                        metrics
                    )

                # Mark items as task_done
                for _ in range(len(metrics)):
                    metric_queue.task_done()

            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Error processing metrics queue: {e}")
                await asyncio.sleep(1) # Backoff before retrying

    @classmethod
    def _send_to_cloudwatch(cls, metrics: List[Dict[str, Any]]):
        try:
            cls._cw_client.put_metric_data(
                Namespace=settings.CLOUDWATCH_METRIC_NAMESPACE,
                MetricData=metrics
            )
        except Exception as e:
            logger.error(f"Failed to send metrics to CloudWatch: {e}")


class CloudWatchASGIMiddleware:
    """ASGI Middleware to intercept requests and log count, response latency, and error metrics."""
    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        start_time = time.perf_counter()
        status_code = [500]

        async def send_wrapper(message):
            if message["type"] == "http.response.start":
                status_code[0] = message["status"]
            await send(message)

        try:
            await self.app(scope, receive, send_wrapper)
        except Exception as e:
            status_code[0] = 500
            raise e
        finally:
            process_time = (time.perf_counter() - start_time) * 1000.0
            
            path = scope.get("path", "")
            route = scope.get("route")
            path_template = route.path if route else path
            method = scope.get("method", "GET")
            
            # Avoid sending metrics for docs, redoc, openapi specs, and favicons to save costs & keep clean dashboards
            if not any(path.startswith(prefix) for prefix in ["/docs", "/redoc", "/openapi.json", "/favicon.ico"]):
                CloudWatchMonitoringService.record_metric(
                    name="APIRequestCount",
                    value=1.0,
                    unit="Count",
                    dimensions={"Path": path_template, "Method": method, "StatusCode": str(status_code[0])}
                )
                CloudWatchMonitoringService.record_metric(
                    name="APIRequestLatency",
                    value=process_time,
                    unit="Milliseconds",
                    dimensions={"Path": path_template, "Method": method}
                )
                if status_code[0] >= 400:
                    CloudWatchMonitoringService.record_metric(
                        name="APIRequestErrors",
                        value=1.0,
                        unit="Count",
                        dimensions={"Path": path_template, "Method": method, "StatusCode": str(status_code[0])}
                    )
                
                # Expose metrics to Prometheus if enabled
                if settings.ENABLE_PROMETHEUS and PROMETHEUS_AVAILABLE:
                    try:
                        API_REQUESTS_TOTAL.labels(
                            method=method,
                            path=path_template,
                            status_code=str(status_code[0])
                        ).inc()
                        API_REQUEST_LATENCY_SECONDS.labels(
                            method=method,
                            path=path_template
                        ).observe(process_time / 1000.0)
                        if status_code[0] >= 400 and API_ERRORS_TOTAL:
                            API_ERRORS_TOTAL.labels(
                                method=method,
                                path=path_template,
                                status_code=str(status_code[0])
                            ).inc()
                    except Exception as prom_err:
                        logger.debug(f"Failed to record Prometheus request metric: {prom_err}")

