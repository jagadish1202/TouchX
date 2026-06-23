from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy.orm import DeclarativeBase
from app.core.config import settings

# Create the async engine with optimized connection pooling
engine = create_async_engine(
    settings.DATABASE_URL,
    echo=False,
    pool_size=20,
    max_overflow=10,
    pool_recycle=3600
)

import time
from sqlalchemy import event

# Optimize SQLite connection pragmas for maximum concurrency if SQLite is used
if "sqlite" in settings.DATABASE_URL.lower():
    @event.listens_for(engine.sync_engine, "connect")
    def set_sqlite_pragma(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA synchronous=NORMAL")
        cursor.execute("PRAGMA busy_timeout=5000")
        cursor.close()

@event.listens_for(engine.sync_engine, "before_cursor_execute")
def before_cursor_execute(conn, cursor, statement, parameters, context, executemany):
    context._query_start_time = time.perf_counter()

@event.listens_for(engine.sync_engine, "after_cursor_execute")
def after_cursor_execute(conn, cursor, statement, parameters, context, executemany):
    if hasattr(context, "_query_start_time"):
        total_time_ms = (time.perf_counter() - context._query_start_time) * 1000.0
        try:
            from app.core.monitoring import POSTGRESQL_QUERY_MS, PROMETHEUS_AVAILABLE
            if settings.ENABLE_PROMETHEUS and PROMETHEUS_AVAILABLE and POSTGRESQL_QUERY_MS:
                stmt_upper = statement.strip().upper() if statement else ""
                query_type = "SELECT"
                for qtype in ["INSERT", "UPDATE", "DELETE"]:
                    if stmt_upper.startswith(qtype):
                        query_type = qtype
                        break
                POSTGRESQL_QUERY_MS.labels(query_type=query_type).observe(total_time_ms)
        except Exception:
            pass

# Create the sessionmaker
async_session_maker = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False,
)

class Base(DeclarativeBase):
    pass

async def get_db():
    async with async_session_maker() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()
