import asyncio
import sys
import os

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

from app.db.session import async_session_maker
from app.db.models import Broker
from sqlalchemy.future import select

async def main():
    print("=== Listing All Brokers in DB ===")
    async with async_session_maker() as session:
        result = await session.execute(select(Broker))
        brokers = result.scalars().all()
        for b in brokers:
            print(f"ID: {b.id}")
            print(f"  Name: {b.broker_name}")
            print(f"  Client ID: {b.client_id}")
            print(f"  Status: {b.status}")
            print(f"  Token Generated At: {b.token_generated_at}")
            print("-" * 40)

if __name__ == "__main__":
    asyncio.run(main())
