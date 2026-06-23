import asyncio
from sqlalchemy import select
from app.db.session import async_session_maker
from app.db.models import DhanInstrument

async def main():
    async with async_session_maker() as session:
        query = select(DhanInstrument).filter(
            DhanInstrument.trading_symbol == "NIFTY-Jul2026-24050-CE"
        )
        result = await session.execute(query)
        rows = result.scalars().all()
        print(f"Found {len(rows)} matching NIFTY-Jul2026-24050-CE:")
        for r in rows:
            print(f"Trading Symbol: {r.trading_symbol} | Exchange: {r.exchange} | Security ID: {r.security_id} | Expiry: {r.expiry_date} | Lot: {r.lot_size}")

if __name__ == "__main__":
    asyncio.run(main())
