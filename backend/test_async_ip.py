import asyncio
import httpx
from app.db.session import async_session_maker
from app.db.models import Broker
from sqlalchemy import select

async def main():
    async with async_session_maker() as session:
        query = select(Broker).filter(Broker.broker_name == 'Dhan').limit(1)
        result = await session.execute(query)
        broker = result.scalar_one_or_none()
        
        if not broker:
            print("No Dhan broker found")
            return
            
        headers = {
            "access-token": broker.access_token,
            "Accept": "application/json",
            "Content-Type": "application/json"
        }
        
        # 1. Check with sync httpx
        with httpx.Client() as client:
            resp = client.get("https://api.dhan.co/v2/ip/getIP", headers=headers)
            print("Sync IP Response:", resp.status_code, resp.json())
            
        # 2. Check with async httpx.AsyncClient
        async with httpx.AsyncClient() as client:
            resp = await client.get("https://api.dhan.co/v2/ip/getIP", headers=headers)
            print("Async IP Response:", resp.status_code, resp.json())

if __name__ == "__main__":
    asyncio.run(main())
