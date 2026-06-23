import asyncio
from sqlalchemy import select
from app.db.session import async_session_maker
from app.db.models import User, Broker, Order

async def main():
    async with async_session_maker() as db:
        users = (await db.execute(select(User))).scalars().all()
        print(f"Users found: {len(users)}")
        for u in users:
            print(f" - ID: {u.id}, Email: {u.email}")
            
        brokers = (await db.execute(select(Broker))).scalars().all()
        print(f"Brokers found: {len(brokers)}")
        for b in brokers:
            print(f" - ID: {b.id}, Name: {b.broker_name}, ClientID: {b.client_id}, Status: {b.status}")
            
        orders = (await db.execute(select(Order))).scalars().all()
        print(f"Orders found: {len(orders)}")
        for o in orders:
            print(f" - ID: {o.id}, Symbol: {o.symbol}, Type: {o.type}, Status: {o.status}, Message: {o.message}")

if __name__ == '__main__':
    asyncio.run(main())
