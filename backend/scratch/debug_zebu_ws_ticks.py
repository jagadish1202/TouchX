import asyncio
import json
import logging
import sys
import os

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

from sqlalchemy import select
from app.db.session import async_session_maker
from app.db.models import Broker
from app.services.market_data_service import MarketDataService

logging.basicConfig(level=logging.INFO)

async def main():
    async with async_session_maker() as session:
        q = select(Broker).filter(Broker.broker_name.ilike("zebu"), Broker.status == "active").limit(1)
        res = await session.execute(q)
        broker = res.scalar_one_or_none()
        if not broker:
            print("No active Zebu broker found in DB!")
            return
            
        print(f"Found active Zebu Broker: client_id={broker.client_id}")
        
        # Print current Zebu status
        print(f"Current Zebu Status: {MarketDataService._zebu_status}")
        print(f"Current Zebu Quotes cache size: {len(MarketDataService._zebu_quotes) if hasattr(MarketDataService, '_zebu_quotes') else 0}")
        if hasattr(MarketDataService, '_zebu_quotes') and MarketDataService._zebu_quotes:
            print("Zebu quotes:")
            print(json.dumps(MarketDataService._zebu_quotes, indent=2))
        else:
            print("No Zebu quotes in memory cache.")

if __name__ == "__main__":
    asyncio.run(main())
