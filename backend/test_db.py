import asyncio
from sqlalchemy import text
from app.db.session import async_session_maker

async def main():
    async with async_session_maker() as session:
        result = await session.execute(text("SELECT id, broker_name, client_id, access_token, status FROM brokers"))
        rows = result.all()
        print("=== CONFIGURED BROKERS ===")
        for row in rows:
            token_display = row.access_token[:15] + "..." if row.access_token else "None"
            print(f"ID: {row.id}, Name: {row.broker_name}, ClientId: {row.client_id}, Token: {token_display}, Status: {row.status}")

if __name__ == "__main__":
    asyncio.run(main())
