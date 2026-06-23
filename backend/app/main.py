# Force reload comment 13
from app.core.monitoring import setup_logging, CloudWatchMonitoringService, CloudWatchASGIMiddleware
setup_logging()

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import uvicorn
import asyncio

from app.core.config import settings
from app.db.session import engine, Base
from app.api.v1 import auth, brokers, trading, subscriptions, ws, copy_trading, paper_trading, search
from app.services.dhan_instruments import DhanInstrumentManager

from sqlalchemy import text


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize CloudWatch monitoring service
    CloudWatchMonitoringService.initialize()

    # Initialize IP mapping to resolve public-to-private binding IPs
    from app.core.http_client import HttpClient
    await HttpClient.initialize_ip_mapping()

    # Start centralized Redis Tick Subscriber for WebSocket clients
    from app.services.feed_handler_service import FeedHandlerService
    FeedHandlerService.start_subscriber()

    # Start cross-worker subscription sync listener and boot active broker market feeds
    from app.services.market_data_service import MarketDataService
    MarketDataService.start_subscription_sync_listener()
    await MarketDataService.ensure_active_broker_credentials()


    # Start automated position monitor service
    from app.services.position_monitor_service import PositionMonitorService
    PositionMonitorService.start()

    # Start Kafka Service Manager
    from app.services.kafka_service import KafkaServiceManager
    asyncio.create_task(KafkaServiceManager.initialize(settings.KAFKA_BROKER_URL))

    # Start Paper Trading daily square-off and settlement monitor loop in background
    from app.services.paper_trading_service import PaperTradingService
    asyncio.create_task(PaperTradingService.run_daily_square_off_loop())

    # Initialize database tables on startup
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        
    # Ensure new columns exist dynamically on positions table (schema upgrade for SQLite/Postgres)
    # Run each column addition in a separate transaction block to prevent aborted transaction errors in Postgres
    for col_name, col_type in [
        ("buy_qty", "INTEGER DEFAULT 0"),
        ("sell_qty", "INTEGER DEFAULT 0"),
        ("buy_avg", "FLOAT DEFAULT 0.0"),
        ("sell_avg", "FLOAT DEFAULT 0.0"),
        ("realized_pnl", "FLOAT DEFAULT 0.0"),
        ("unrealized_pnl", "FLOAT DEFAULT 0.0"),
        ("product", "VARCHAR(50) DEFAULT 'MARGIN'"),
        ("sl_price", "FLOAT DEFAULT 0.0"),
        ("target_price", "FLOAT DEFAULT 0.0"),
        ("trailing_sl", "FLOAT DEFAULT 0.0"),
    ]:
        try:
            async with engine.begin() as conn:
                await conn.execute(
                    text(f"ALTER TABLE positions ADD COLUMN {col_name} {col_type}")
                )
        except Exception:
            pass  # Ignore if column already exists

    # Ensure new columns exist on orders table dynamically (schema upgrade for SQLite/Postgres)
    for col_name, col_type in [
        ("security_id", "VARCHAR(50) NULL"),
        ("order_type", "VARCHAR(50) NULL"),
        ("filled_qty", "INTEGER DEFAULT 0"),
        ("remaining_qty", "INTEGER DEFAULT 0"),
        ("traded_price", "FLOAT DEFAULT 0.0"),
        ("trigger_price", "FLOAT DEFAULT 0.0"),
    ]:
        try:
            async with engine.begin() as conn:
                await conn.execute(
                    text(f"ALTER TABLE orders ADD COLUMN {col_name} {col_type}")
                )
        except Exception:
            pass  # Ignore if column already exists

    # Ensure new columns exist on brokers table dynamically
    for col_name, col_type in [
        ("bind_ip", "VARCHAR(50) NULL"),
    ]:
        try:
            async with engine.begin() as conn:
                await conn.execute(
                    text(f"ALTER TABLE brokers ADD COLUMN {col_name} {col_type}")
                )
        except Exception:
            pass  # Ignore if column already exists

    # Ensure indexes exist on dhan_instruments table dynamically
    for index_name, table_and_col in [
        ("idx_dhan_instruments_trading_symbol", "dhan_instruments(trading_symbol)"),
        ("idx_dhan_instruments_expiry_date", "dhan_instruments(expiry_date)"),
        ("idx_zebu_instruments_trading_symbol", "zebu_instruments(trading_symbol)"),
        ("idx_zebu_instruments_expiry_date", "zebu_instruments(expiry_date)"),
        ("idx_upstox_instruments_trading_symbol", "upstox_instruments(trading_symbol)"),
        ("idx_upstox_instruments_expiry_date", "upstox_instruments(expiry_date)"),
    ]:
        try:
            async with engine.begin() as conn:
                await conn.execute(
                    text(f"CREATE INDEX IF NOT EXISTS {index_name} ON {table_and_col}")
                )
        except Exception as e:
            print(f"[STARTUP] Failed to create index {index_name}: {e}")

    # Resolve Dhan active futures immediately on startup so they are available for early incoming connections
    try:
        from app.db.session import async_session_maker
        async with async_session_maker() as session:
            await DhanInstrumentManager.resolve_active_futures(session)
    except Exception as e:
        print(f"[STARTUP] Failed to pre-resolve Dhan active futures: {e}")

    # Start Dhan instruments database synchronization in background
    asyncio.create_task(DhanInstrumentManager.sync_instruments_background())

    # Start Zebu instruments database synchronization in background
    try:
        from app.services.zebu_instruments import ZebuInstrumentManager
        asyncio.create_task(ZebuInstrumentManager.sync_instruments_background())
    except Exception as zb_err:
        print(f"[STARTUP] Failed to schedule Zebu instrument synchronization: {zb_err}")

    # Start Upstox instruments database synchronization in background
    try:
        from app.services.upstox_instruments import UpstoxInstrumentManager
        asyncio.create_task(UpstoxInstrumentManager.sync_instruments_background())
    except Exception as up_err:
        print(f"[STARTUP] Failed to schedule Upstox instrument synchronization: {up_err}")

    # Preload Zerodha instruments in background on server startup
    try:
        from app.services.zerodha_instruments import ZerodhaInstrumentManager
        asyncio.create_task(ZerodhaInstrumentManager.ensure_instruments())
    except Exception as ze_err:
        print(f"[STARTUP] Failed to schedule Zerodha instrument preloading: {ze_err}")

    # Temporary Dhan IP startup check
    async def check_dhan_ip_startup():
        try:
            import httpx
            from app.db.session import async_session_maker
            from app.db.models import Broker
            from sqlalchemy import select
            async with async_session_maker() as session:
                query = select(Broker).filter(Broker.broker_name == 'Dhan').limit(1)
                result = await session.execute(query)
                broker = result.scalar_one_or_none()
                if broker:
                    headers = {
                        "access-token": broker.access_token,
                        "Accept": "application/json",
                        "Content-Type": "application/json"
                    }
                    from app.core.http_client import bind_outgoing_ip, HttpClient
                    with bind_outgoing_ip(broker.bind_ip):
                        client = HttpClient.get_client(force_ipv6=True)
                        resp = await client.get("https://api.dhan.co/v2/ip/getIP", headers=headers, timeout=5.0)
                        print(f"\n[STARTUP DHAN IP] Status: {resp.status_code}, Body: {resp.json()}\n")
                else:
                    print("\n[STARTUP DHAN IP] No Dhan broker found in DB.\n")
        except Exception as e:
            print(f"\n[STARTUP DHAN IP] Exception checking IP: {e}\n")
    
    asyncio.create_task(check_dhan_ip_startup())

    yield

    # Clean up pooled HTTP connections on shutdown
    from app.core.http_client import HttpClient

    await HttpClient.close()
    
    # Shutdown Kafka Service Manager
    from app.services.kafka_service import KafkaServiceManager
    await KafkaServiceManager.close()
    
    # Shutdown CloudWatch monitoring service
    await CloudWatchMonitoringService.shutdown()


app = FastAPI(
    title=settings.PROJECT_NAME,
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# Enforce standard CORS filters to support local React (Vite) and production touchxtrade.com
app.add_middleware(
    CORSMiddleware,
    allow_origins=[str(origin).strip("/") for origin in settings.BACKEND_CORS_ORIGINS],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register custom CloudWatch request metric logger middleware
app.add_middleware(CloudWatchASGIMiddleware)

@app.middleware("http")
async def add_no_cache_headers(request, call_next):
    response = await call_next(request)
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-cache, no-store, must-revalidate, private"
        response.headers["Pragma"] = "no-cache"
        response.headers["Expires"] = "0"
    return response

# --- Register Modular Routers ---
app.include_router(auth.router, prefix="/api/v1/auth", tags=["auth"])
app.include_router(brokers.router, prefix="/api/v1/brokers", tags=["brokers"])
app.include_router(trading.router, prefix="/api/v1/trading", tags=["trading"])
app.include_router(ws.router, prefix="/api/v1/trading", tags=["trading"])
app.include_router(
    subscriptions.router, prefix="/api/v1/subscriptions", tags=["subscriptions"]
)
app.include_router(
    copy_trading.router, prefix="/api/v1/copy-trading", tags=["copy-trading"]
)
# Register the paper trading endpoints (reset sandbox, orders, positions, funds)
app.include_router(
    paper_trading.router, prefix="/api/v1/trading", tags=["Paper Trading"]
)
# Register the search/futures endpoints (base-symbols, futures-contracts)
app.include_router(
    search.router, prefix="/api/v1/search", tags=["Search"]
)


@app.get("/")
async def root():
    return {"status": "online", "service": settings.PROJECT_NAME, "api_docs": "/docs"}

@app.get("/metrics")
async def metrics():
    from app.core.monitoring import PROMETHEUS_AVAILABLE
    from fastapi import Response, HTTPException
    
    if not settings.ENABLE_PROMETHEUS or not PROMETHEUS_AVAILABLE:
        raise HTTPException(status_code=404, detail="Prometheus metrics exporter is disabled.")
        
    try:
        from app.core.monitoring import ACTIVE_USERS, KILL_SWITCH_STATUS, get_kill_switch_status
        from app.services.redis_service import RedisService
        if ACTIVE_USERS:
            active_count = await RedisService.get_active_users_count()
            ACTIVE_USERS.set(active_count)
        if KILL_SWITCH_STATUS:
            KILL_SWITCH_STATUS.set(get_kill_switch_status())
    except Exception:
        pass

    from prometheus_client import generate_latest, CONTENT_TYPE_LATEST
    return Response(content=generate_latest(), media_type=CONTENT_TYPE_LATEST)


@app.post("/api/v1/alerts")
async def receive_alerts(payload: dict):
    """
    Receives alerts from Alertmanager and sends them via Email using SMTP settings from the .env.
    """
    import smtplib
    from email.mime.text import MIMEText
    from email.mime.multipart import MIMEMultipart
    import logging

    logger = logging.getLogger("app.alerts")

    # Verify if SMTP is configured
    if not all([settings.SMTP_HOST, settings.SMTP_USERNAME, settings.SMTP_PASSWORD, settings.SMTP_TO]):
        logger.warning("SMTP alert destination or credentials not fully configured in environment (.env).")
        return {"status": "ignored", "reason": "SMTP credentials missing"}

    alerts = payload.get("alerts", [])
    status = payload.get("status", "unknown").upper()
    if not alerts:
        return {"status": "ok", "message": "no alerts in payload"}

    # Format the email content
    subject = f"TouchX Alert [{status}] - {payload.get('commonAnnotations', {}).get('summary', 'System Alert')}"
    
    html_content = f"""
    <html>
      <body style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
        <h2 style="color: #d9534f;">TouchX Trading Alert Notification</h2>
        <p><strong>Overall Status:</strong> <span style="font-weight: bold; color: {'#d9534f' if status == 'FIRING' else '#5cb85c'};">{status}</span></p>
    """
    
    for alert in alerts:
        labels = alert.get("labels", {})
        annotations = alert.get("annotations", {})
        starts_at = alert.get("startsAt", "N/A")
        
        html_content += f"""
        <div style="border: 1px solid #ddd; padding: 15px; margin-bottom: 15px; border-radius: 4px; background-color: #f9f9f9;">
            <p style="margin: 0 0 8px 0;"><strong>Alert Name:</strong> {labels.get('alertname', 'N/A')}</p>
            <p style="margin: 0 0 8px 0;"><strong>Severity:</strong> <span style="text-transform: uppercase; font-weight: bold;">{labels.get('severity', 'N/A')}</span></p>
            <p style="margin: 0 0 8px 0;"><strong>Summary:</strong> {annotations.get('summary', 'N/A')}</p>
            <p style="margin: 0 0 8px 0;"><strong>Description:</strong> {annotations.get('description', 'N/A')}</p>
            <p style="margin: 0;"><strong>Trigger Time:</strong> {starts_at}</p>
        </div>
        """
        
    html_content += """
      </body>
    </html>
    """

    # Run the blocking SMTP operations in a background thread to keep event loop free
    def send_email():
        try:
            msg = MIMEMultipart("alternative")
            msg["Subject"] = subject
            msg["From"] = settings.SMTP_FROM or settings.SMTP_USERNAME
            msg["To"] = settings.SMTP_TO
            
            part = MIMEText(html_content, "html")
            msg.attach(part)

            # Connect and send
            with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as server:
                if settings.SMTP_PORT == 587:
                    server.starttls()
                server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
                server.sendmail(msg["From"], msg["To"].split(","), msg.as_string())
            logger.info("Alert email successfully dispatched via SMTP.")
        except Exception as e:
            logger.error(f"Failed to send alert email: {e}")

    # Dispatch to background thread pool
    asyncio.create_task(asyncio.to_thread(send_email))
    
    return {"status": "dispatched"}


if __name__ == "__main__":
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
