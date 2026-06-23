import asyncio
import json
import sys
import os

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

from sqlalchemy import select
from app.db.session import async_session_maker
from app.db.models import Broker
from app.services.zebu_service import ZebuService

async def main():
    async with async_session_maker() as session:
        q = select(Broker).filter(Broker.broker_name.ilike("zebu"), Broker.status == "active").limit(1)
        res = await session.execute(q)
        broker = res.scalar_one_or_none()
        if not broker:
            print("No active Zebu broker found in DB!")
            return
            
        print(f"Using broker: {broker.client_id}")
        
        # Fetch positions
        try:
            positions = await ZebuService.fetch_positions(broker.client_id, broker.access_token)
            print("Active Zebu positions:")
            print(json.dumps(positions, indent=2))
        except Exception as e:
            print(f"Failed to fetch positions: {e}")
            
        # Fetch orders
        try:
            orders = await ZebuService.fetch_orders(broker.client_id, broker.access_token)
            print("\nActive Zebu orders:")
            print(json.dumps(orders, indent=2))
        except Exception as e:
            print(f"Failed to fetch orders: {e}")

if __name__ == "__main__":
    asyncio.run(main())
