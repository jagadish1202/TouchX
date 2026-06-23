import asyncio
import sys
import os

# Add backend and app to path
sys.path.append(os.path.join(os.path.dirname(__file__), ".."))
sys.path.append(os.path.join(os.path.dirname(__file__), "../app"))

from app.db.session import engine
from app.db.models import User
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

async def main():
    try:
        async with AsyncSession(engine) as session:
            result = await session.execute(select(User))
            users = result.scalars().all()
            print("\n=== REGISTERED USERS ===")
            for u in users:
                print(f"ID: {u.id} | Email: {u.email} | Name: {u.full_name} | Role: {u.role}")
            print("========================\n")
    except Exception as e:
        print(f"Error querying users: {e}")

if __name__ == "__main__":
    asyncio.run(main())
