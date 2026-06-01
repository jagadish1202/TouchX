import sys
import os
import asyncio

# Add backend to path
sys.path.append(os.path.join(os.path.dirname(__file__), "app"))
sys.path.append(os.path.dirname(__file__))

from app.db.session import engine
from app.db.models import DhanInstrument
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

async def check_db():
    print("Checking database for SENSEX...", flush=True)
    async with AsyncSession(engine) as session:
        # Check total count of instruments
        from sqlalchemy import func
        count_res = await session.execute(select(func.count(DhanInstrument.security_id)))
        print(f"Total instruments in DB: {count_res.scalar()}", flush=True)
        
        # Check exchanges
        exch_res = await session.execute(select(DhanInstrument.exchange).distinct())
        print(f"Distinct exchanges: {[r[0] for r in exch_res.all()]}", flush=True)
        
        # Check for SENSEX
        query = select(DhanInstrument).filter(DhanInstrument.trading_symbol.like("%SENSEX%")).limit(20)
        res = await session.execute(query)
        rows = res.scalars().all()
        print(f"SENSEX rows in DB count: {len(rows)}", flush=True)
        for r in rows:
            print(f"ID: {r.security_id}, Exch: {r.exchange}, TradingSymbol: {r.trading_symbol}, SymbolName: {r.symbol_name}, LotSize: {r.lot_size}", flush=True)

if __name__ == "__main__":
    asyncio.run(check_db())
