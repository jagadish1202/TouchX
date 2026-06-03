from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import uvicorn
import asyncio

from app.core.config import settings
from app.api.v1 import paper_trading
from app.db.session import engine, Base
from app.api.v1 import auth, brokers, trading, subscriptions, ws
from app.services.dhan_instruments import DhanInstrumentManager

from sqlalchemy import text


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize database tables on startup
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        # Ensure new columns exist on positions table dynamically (SQLite schema upgrade)
        for col_name, col_type in [
            ("buy_qty", "INTEGER DEFAULT 0"),
            ("sell_qty", "INTEGER DEFAULT 0"),
            ("buy_avg", "FLOAT DEFAULT 0.0"),
            ("sell_avg", "FLOAT DEFAULT 0.0"),
            ("realized_pnl", "FLOAT DEFAULT 0.0"),
            ("unrealized_pnl", "FLOAT DEFAULT 0.0"),
            ("product", "VARCHAR(50) DEFAULT 'MARGIN'"),
        ]:
            try:
                await conn.execute(
                    text(f"ALTER TABLE positions ADD COLUMN {col_name} {col_type}")
                )
            except Exception:
                pass  # Ignore if column already exists

    # Start Dhan instruments database synchronization in background
    asyncio.create_task(DhanInstrumentManager.sync_instruments_background())

    yield

    # Clean up pooled HTTP connections on shutdown
    from app.core.http_client import HttpClient

    await HttpClient.close()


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

# --- Register Modular Routers ---
app.include_router(
    paper_trading.router,
    prefix="/api/v1/trading",
    tags=["Paper Trading"]
)
app.include_router(auth.router, prefix="/api/v1/auth", tags=["auth"])
app.include_router(brokers.router, prefix="/api/v1/brokers", tags=["brokers"])
app.include_router(trading.router, prefix="/api/v1/trading", tags=["trading"])
app.include_router(ws.router, prefix="/api/v1/trading", tags=["trading"])
app.include_router(
    subscriptions.router, prefix="/api/v1/subscriptions", tags=["subscriptions"]
)


@app.get("/")
async def root():
    return {"status": "online", "service": settings.PROJECT_NAME, "api_docs": "/docs"}


if __name__ == "__main__":
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
