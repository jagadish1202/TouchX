import asyncio
import sys
import os

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

from sqlalchemy import select
from app.db.session import async_session_maker
from app.db.models import ZebuInstrument

async def main():
    async with async_session_maker() as session:
        query = select(ZebuInstrument.expiry_date, ZebuInstrument.trading_symbol).filter(
            ZebuInstrument.symbol_name == "NIFTY"
        ).distinct()
        res = await session.execute(query)
        rows = res.all()
        print(f"Total Nifty instruments in ZebuInstrument: {len(rows)}")
        print("First 20 expiry dates and trading symbols:")
        for idx, row in enumerate(rows[:20]):
            print(f"{idx}: expiry={row[0]}, symbol={row[1]}")

if __name__ == "__main__":
    asyncio.run(main())
