import asyncio
from sqlalchemy import select
from app.db.session import async_session_maker
from app.db.models import Broker, User

async def main():
    async with async_session_maker() as db:
        res_users = await db.execute(select(User))
        users = res_users.scalars().all()
        print(f"--- Users ({len(users)}) ---")
        for u in users:
            print(f"User ID: {u.id}, Email: {u.email}, Role: {u.role}")
            
        res_brokers = await db.execute(select(Broker))
        brokers = res_brokers.scalars().all()
        print(f"--- Brokers ({len(brokers)}) ---")
        for b in brokers:
            print(f"Broker ID: {b.id}, Name: {b.broker_name}, Client ID: {b.client_id}, Status: {b.status}")
            print(f"  Token Generated At: {b.token_generated_at}")
            print(f"  Token Expires At: {b.token_expires_at}")
            print(f"  Access Token length: {len(b.access_token) if b.access_token else 0}")
            print(f"  API Key: {b.api_key}")
            print(f"  API Secret: {b.api_secret}")

if __name__ == '__main__':
    asyncio.run(main())
