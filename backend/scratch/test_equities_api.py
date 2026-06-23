import asyncio
import os
import sys

# Ensure backend directory is in the path
backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from app.db.session import async_session_maker
from app.db.models import Broker, User
from app.api.v1.brokers.instruments import get_broker_equities
from sqlalchemy.future import select

async def main():
    async with async_session_maker() as db:
        # Fetch the first active broker
        res = await db.execute(select(Broker).filter(Broker.status == "active").limit(1))
        broker = res.scalar_one_or_none()
        if not broker:
            # Try any broker if no active one
            res = await db.execute(select(Broker).limit(1))
            broker = res.scalar_one_or_none()
            
        if not broker:
            print("❌ No broker found in the database!")
            return

        print(f"✅ Found broker: {broker.broker_name} (ID: {broker.id}, User ID: {broker.user_id})")
        
        # Fetch the owner user of the broker
        res = await db.execute(select(User).filter(User.id == broker.user_id))
        user = res.scalar_one_or_none()
        if not user:
            print(f"❌ User not found for ID: {broker.user_id}")
            return
            
        # Test NSE
        print("\nFetching NSE Equities...")
        result = await get_broker_equities(
            broker_id=str(broker.id),
            exchange="NSE",
            current_user=user,
            db=db
        )
        
        success = result.get("success", False)
        equities = result.get("equities", [])
        print(f"Success: {success}")
        print(f"Total NSE Equities: {len(equities)}")
        if equities:
            print(f"First 10 NSE Equities: {equities[:10]}")
            
        # Test BSE
        print("\nFetching BSE Equities...")
        result_bse = await get_broker_equities(
            broker_id=str(broker.id),
            exchange="BSE",
            current_user=user,
            db=db
        )
        
        success_bse = result_bse.get("success", False)
        equities_bse = result_bse.get("equities", [])
        print(f"Success: {success_bse}")
        print(f"Total BSE Equities: {len(equities_bse)}")
        if equities_bse:
            print(f"First 10 BSE Equities: {equities_bse[:10]}")

if __name__ == "__main__":
    asyncio.run(main())
