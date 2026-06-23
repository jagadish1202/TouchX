import httpx
import asyncio
from app.db.session import async_session_maker
from app.db.models import User
from sqlalchemy import select
from app.core.security import create_access_token

async def get_redis_status():
    async with async_session_maker() as session:
        res_user = await session.execute(select(User).limit(1))
        user = res_user.scalar()
        if not user:
            print("No user found")
            return
        
        token = create_access_token(user.id)
        headers = {"Authorization": f"Bearer {token}"}
        
        async with httpx.AsyncClient() as client:
            url = "http://127.0.0.1:8000/api/v1/brokers/redis-status"
            resp = await client.get(url, headers=headers)
            print(f"Response Code: {resp.status_code}")
            import pprint
            pprint.pprint(resp.json())

if __name__ == "__main__":
    asyncio.run(get_redis_status())
