import asyncio
from sqlalchemy import select
from app.db.session import async_session_maker
from app.db.models import DhanInstrument

async def main():
    async with async_session_maker() as session:
        query = select(DhanInstrument).filter(
            DhanInstrument.symbol_name == "CRUDEOIL",
            DhanInstrument.instrument_type == "OPTFUT"
        ).limit(10)
        
        result = await session.execute(query)
        rows = result.scalars().all()
        for r in rows:
            print(f"Trading Symbol: {r.trading_symbol} | Security ID: {r.security_id} | Expiry: {r.expiry_date} | Strike: {r.strike_price}")

if __name__ == "__main__":
    asyncio.run(main())
