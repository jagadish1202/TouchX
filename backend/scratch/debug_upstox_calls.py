import asyncio
import os
import sys

# Ensure backend directory is in the path
backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from app.db.session import async_session_maker
from app.db.models import Broker
from app.services.upstox_service import UpstoxService
from sqlalchemy.future import select

async def main():
    async with async_session_maker() as db:
        # Find active Upstox broker
        stmt = select(Broker).filter(Broker.broker_name.in_(["Upstox", "UPSTOX"]), Broker.status == "active")
        res = await db.execute(stmt)
        broker = res.scalars().first()
        
        if not broker:
            print("❌ No active Upstox broker found in the database!")
            # Let's list all brokers to see what is there
            stmt_all = select(Broker)
            res_all = await db.execute(stmt_all)
            all_brokers = res_all.scalars().all()
            print(f"Total brokers in DB: {len(all_brokers)}")
            for b in all_brokers:
                print(f"  - ID: {b.id}, Name: {b.broker_name}, Status: {b.status}, Client ID: {b.client_id}")
            return

        print(f"✅ Found active Upstox broker:")
        print(f"  ID: {broker.id}")
        print(f"  Client ID: {broker.client_id}")
        print(f"  Token length: {len(broker.access_token) if broker.access_token else 0}")
        if broker.access_token:
            print(f"  Token prefix: {broker.access_token[:10]}...{broker.access_token[-10:] if len(broker.access_token) > 10 else ''}")
        
        access_token = broker.access_token
        client_id = broker.client_id

        # 1. Fetch Funds
        print("\n--- 💰 Fetching Funds ---")
        try:
            funds = await UpstoxService.fetch_funds(client_id, access_token)
            print(f"Funds result: {funds}")
        except Exception as e:
            print(f"❌ Error fetching funds: {e}")

        # 2. Fetch Positions
        print("\n--- 📈 Fetching Positions ---")
        try:
            positions = await UpstoxService.fetch_positions(client_id, access_token)
            print(f"Positions: {positions}")
        except Exception as e:
            print(f"❌ Error fetching positions: {e}")

        # 3. Fetch Holdings
        print("\n--- 💼 Fetching Holdings ---")
        try:
            holdings = await UpstoxService.fetch_holdings(client_id, access_token)
            print(f"Holdings: {holdings}")
        except Exception as e:
            print(f"❌ Error fetching holdings: {e}")

if __name__ == "__main__":
    asyncio.run(main())
