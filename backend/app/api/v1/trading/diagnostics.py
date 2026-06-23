import httpx
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.db.session import get_db, async_session_maker
from app.db.models import Broker, Position, Holding, Order

from .router import router


@router.get("/dhan-ip-check")
async def check_dhan_ip_endpoint(
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Broker).filter(Broker.broker_name == "Dhan").limit(1)
    )
    broker = result.scalars().first()
    if not broker:
        return {"success": False, "message": "No Dhan broker found"}
    
    headers = {
        "access-token": broker.access_token,
        "Accept": "application/json",
        "Content-Type": "application/json"
    }
    
    from app.core.http_client import HttpClient
    client = HttpClient.get_client(force_ipv6=True)
    
    try:
        response = await client.get("https://api.dhan.co/v2/ip/getIP", headers=headers, timeout=10.0)
        singleton_body = response.json() if response.status_code == 200 else response.text
    except Exception as e:
        singleton_body = f"Error: {e}"
        
    try:
        async with httpx.AsyncClient() as fresh_client:
            fresh_response = await fresh_client.get("https://api.dhan.co/v2/ip/getIP", headers=headers, timeout=10.0)
            fresh_body = fresh_response.json() if fresh_response.status_code == 200 else fresh_response.text
    except Exception as e:
        fresh_body = f"Error: {e}"
        
    return {
        "success": True,
        "singleton_client": {
            "status": response.status_code if 'response' in locals() else None,
            "body": singleton_body
        },
        "fresh_client": {
            "status": fresh_response.status_code if 'fresh_response' in locals() else None,
            "body": fresh_body
        }
    }


@router.get("/fix-db-schema")
async def fix_db_schema():
    from sqlalchemy import text
    from app.db.session import engine
    
    results = []
    
    # Update positions table columns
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
    ]:
        try:
            async with engine.begin() as conn:
                await conn.execute(
                    text(f"ALTER TABLE positions ADD COLUMN {col_name} {col_type}")
                )
            results.append(f"positions.{col_name}: ADDED")
        except Exception as e:
            results.append(f"positions.{col_name}: ERROR/EXISTS - {str(e)}")

    # Update orders table columns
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
            results.append(f"orders.{col_name}: ADDED")
        except Exception as e:
            results.append(f"orders.{col_name}: ERROR/EXISTS - {str(e)}")

    # Update holdings table columns
    for col_name, col_type in [
        ("security_id", "VARCHAR(50) NULL"),
    ]:
        try:
            async with engine.begin() as conn:
                await conn.execute(
                    text(f"ALTER TABLE holdings ADD COLUMN {col_name} {col_type}")
                )
            results.append(f"holdings.{col_name}: ADDED")
        except Exception as e:
            results.append(f"holdings.{col_name}: ERROR/EXISTS - {str(e)}")

    return {"success": True, "results": results}


@router.get("/test-db-data")
async def test_db_data():
    try:
        async with async_session_maker() as session:
            brokers = (await session.execute(select(Broker))).scalars().all()
            positions = (await session.execute(select(Position))).scalars().all()
            holdings = (await session.execute(select(Holding))).scalars().all()
            orders = (await session.execute(select(Order))).scalars().all()
            
            return {
                "success": True,
                "brokers": [b.id for b in brokers],
                "positions": [p.symbol for p in positions],
                "holdings": [h.symbol for h in holdings],
                "orders": [o.id for o in orders]
            }
    except Exception as e:
        import traceback
        return {
            "success": False,
            "error": str(e),
            "traceback": traceback.format_exc()
        }


@router.get("/test-holdings")
async def test_holdings():
    try:
        async with async_session_maker() as session:
            result = await session.execute(select(Broker).filter(Broker.broker_name == "Dhan").limit(1))
            broker = result.scalars().first()
            if not broker:
                return {"success": False, "message": "No Dhan broker found in DB"}
            
            url = "https://api.dhan.co/v2/holdings"
            headers = {
                "access-token": broker.access_token,
                "Accept": "application/json",
                "Content-Type": "application/json"
            }
            
            async with httpx.AsyncClient() as client:
                response = await client.get(url, headers=headers, timeout=10.0)
                status_code = response.status_code
                try:
                    data = response.json()
                except Exception as e:
                    data = {"text": response.text, "error": str(e)}
                
                return {
                    "success": True,
                    "status_code": status_code,
                    "data": data
                }
    except Exception as e:
        import traceback
        return {
            "success": False,
            "error": str(e),
            "traceback": traceback.format_exc()
        }


@router.get("/debug-upstox")
async def debug_upstox():
    from app.services.market_data_service import MarketDataService
    from app.services.feed_handler_service import InMemoryTickStore
    from app.api.v1.ws import ws_manager
    
    ticks = {}
    keys_to_check = [
        "NSE_INDEX|Nifty 50",
        "NSE_INDEX:Nifty 50",
        "NIFTY",
        "NIFTY 50",
        "NSE_INDEX|Nifty Bank",
        "BANKNIFTY"
    ]
    for key in keys_to_check:
        tick = InMemoryTickStore.get(key)
        if tick:
            ticks[key] = tick
            
    ws_subs = {}
    try:
        for ws, subs in list(ws_manager.subscriptions.items()):
            ws_subs[str(ws)] = list(subs)
    except Exception as ws_err:
        ws_subs = {"error": str(ws_err)}
        
    return {
        "success": True,
        "upstox_status": getattr(MarketDataService, "_upstox_status", None),
        "active_security_ids": list(MarketDataService._active_security_ids),
        "active_symbols_map": {k: list(v) for k, v in MarketDataService._active_symbols_map.items()},
        "in_memory_ticks": ticks,
        "ws_subscriptions_map": {k: [str(ws) for ws in v] for k, v in list(ws_manager.subscriptions_map.items())},
        "ws_client_subscriptions": ws_subs
    }

