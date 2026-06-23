import asyncio
from sqlalchemy import select, func
from app.db.session import async_session_maker
from app.db.models import DhanInstrument

async def main():
    async with async_session_maker() as db:
        print("Checking database for instruments...")
        
        # 1. Total instruments count
        total_count = (await db.execute(select(func.count(DhanInstrument.security_id)))).scalar()
        print(f"Total instruments in DB: {total_count}")
        
        # 2. Count of NIFTY options
        opt_count = (await db.execute(select(func.count(DhanInstrument.security_id)).filter(
            DhanInstrument.symbol_name == "NIFTY",
            DhanInstrument.trading_symbol.like("%-%")
        ))).scalar()
        print(f"Total NIFTY option contracts in DB: {opt_count}")
        
        # 3. Search for NIFTY option instruments containing "23350"
        query = select(DhanInstrument).filter(
            DhanInstrument.symbol_name == "NIFTY",
            DhanInstrument.trading_symbol.like("%23350%")
        ).limit(10)
        result = await db.execute(query)
        instruments = result.scalars().all()
        
        print(f"\n--- NIFTY Options Found ({len(instruments)}) ---")
        for inst in instruments:
            print(f"SecID: {inst.security_id}, Exch: {inst.exchange}, TradingSymbol: {inst.trading_symbol}, SymbolName: {inst.symbol_name}, Expiry: {inst.expiry_date}")

if __name__ == '__main__':
    asyncio.run(main())









