import asyncio
from app.db.session import async_session_maker
from app.db.models import Broker
from app.services.upstox_service import UpstoxService

async def main():
    async with async_session_maker() as session:
        from sqlalchemy import select
        result = await session.execute(
            select(Broker).filter(Broker.broker_name == "Upstox", Broker.status == "active")
        )
        broker = result.scalars().first()
        if not broker:
            print("No active Upstox broker found!")
            return
            
        access_token = broker.access_token
        
        # Test 1: Frontend format
        sym1 = "NIFTY-Jul2026-24250-CE"
        print(f"Resolving '{sym1}'...")
        res1 = await UpstoxService.resolve_instrument_token(sym1, access_token)
        print(f"Result: {res1}")
        
        # Test 2: Standard weekly format with hyphen
        sym2 = "NIFTY-14Jul2026-24250-CE"
        print(f"\nResolving '{sym2}'...")
        res2 = await UpstoxService.resolve_instrument_token(sym2, access_token)
        print(f"Result: {res2}")
        
        # Test 3: Spaced format
        sym3 = "NIFTY 14 JUL 26 24250 CE"
        print(f"\nResolving '{sym3}'...")
        res3 = await UpstoxService.resolve_instrument_token(sym3, access_token)
        print(f"Result: {res3}")

if __name__ == "__main__":
    asyncio.run(main())
