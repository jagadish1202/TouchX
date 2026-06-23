import asyncio
import sys
import os

# Add parent directories to sys.path
sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

from app.db.session import async_session_maker
from app.db.models import Broker
from app.services.angelone_service import AngelOneService
from app.services.angelone_instruments import AngelOneInstrumentManager
from sqlalchemy.future import select

async def main():
    async with async_session_maker() as session:
        result = await session.execute(select(Broker).filter(Broker.broker_name.ilike("%angel%")))
        brokers = result.scalars().all()
        if not brokers:
            print("No AngelOne brokers found in DB!")
            return
        
        for broker in brokers:
            print(f"Broker: ID={broker.id}, Name={broker.broker_name}, ClientId={broker.client_id}, Status={broker.status}")
            print(f"Has Token? {bool(broker.access_token)}")
            
            # Test resolving symbol components
            comp = AngelOneInstrumentManager.parse_symbol_components("NIFTY 24000 CE")
            print("Parsed Components for NIFTY 24000 CE:", comp)
            
            # Try to load option chain expiries
            try:
                print("Fetching expiries from DB/Manager...")
                expiries = await AngelOneInstrumentManager.get_expiries_for_underlying("NIFTY")
                print(f"NIFTY Expiries: {len(expiries)} found. First 5: {expiries[:5]}")
            except Exception as e:
                print("Error fetching expiries from manager:", e)
                
            # Try calling fetch_option_chain_expiries
            try:
                res = await AngelOneService.fetch_option_chain_expiries("NIFTY", broker.access_token)
                print("fetch_option_chain_expiries(NIFTY) result:", res)
            except Exception as e:
                print("Error calling service method:", e)

if __name__ == "__main__":
    asyncio.run(main())
