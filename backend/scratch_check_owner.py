import asyncio
from sqlalchemy import select
from app.db.session import async_session_maker
from app.db.models import Broker

async def main():
    async with async_session_maker() as session:
        res = await session.execute(select(Broker).filter(Broker.id == "brk_388aab2d"))
        b = res.scalar()
        if b:
            print(f"Broker ID: {b.id} | User ID: {b.user_id}")
        else:
            print("Broker not found")

if __name__ == "__main__":
    asyncio.run(main())
