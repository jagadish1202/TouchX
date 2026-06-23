import asyncio
import sys
import os

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

from sqlalchemy import select
from app.db.session import async_session_maker
from app.db.models import Order

async def main():
    async with async_session_maker() as session:
        query = select(Order).order_by(Order.created_at.desc()).limit(5)
        res = await session.execute(query)
        orders = res.scalars().all()
        print("Last 5 orders in DB:")
        for o in orders:
            print(f"ID: {o.id}, Symbol: {o.symbol}, Exch: {o.exchange}, Status: {o.status}, Message: {o.message}, CreatedAt: {o.created_at}")

if __name__ == "__main__":
    asyncio.run(main())
