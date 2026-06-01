import sys
import os
import asyncio

# Add backend to path
sys.path.append(os.path.join(os.path.dirname(__file__), "app"))
sys.path.append(os.path.dirname(__file__))

from app.db.session import engine
from app.db.models import Broker
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

async def check_brokers():
    print("Checking brokers...", flush=True)
    async with AsyncSession(engine) as session:
        query = select(Broker)
        res = await session.execute(query)
        rows = res.scalars().all()
        print(f"Total brokers in DB: {len(rows)}", flush=True)
        for r in rows:
            print(f"ID: {r.id}, BrokerName: {r.broker_name}, ClientID: {r.client_id}, Status: {r.status}, TokenExpires: {r.token_expires_at}", flush=True)
            print(f"AccessToken (first 20 chars): {str(r.access_token)[:20]}...", flush=True)

if __name__ == "__main__":
    asyncio.run(check_brokers())
