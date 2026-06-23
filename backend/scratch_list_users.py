import asyncio
from sqlalchemy import select
from app.db.session import async_session_maker
from app.db.models import User

async def main():
    async with async_session_maker() as session:
        res = await session.execute(select(User).limit(10))
        users = res.scalars().all()
        for u in users:
            print(f"ID: {u.id} | Email: {u.email} | Name: {u.full_name}")

if __name__ == "__main__":
    asyncio.run(main())
