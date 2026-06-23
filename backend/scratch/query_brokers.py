import asyncio
from app.db.session import async_session_maker
from app.db.models import Broker
from sqlalchemy import select

async def main():
    async with async_session_maker() as session:
        query = select(Broker)
        result = await session.execute(query)
        brokers = result.scalars().all()
        for b in brokers:
            print(f"Broker ID: {b.id}, Name: {b.broker_name}, Client ID: {b.client_id}, Token: {b.access_token[:15]}..., Status: {b.status}")

if __name__ == "__main__":
    asyncio.run(main())
