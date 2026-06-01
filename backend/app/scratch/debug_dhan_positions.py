import asyncio
import httpx
from sqlalchemy.future import select
from app.db.session import async_session_maker
from app.db.models import Broker

async def debug():
    async with async_session_maker() as session:
        # Find Dhan brokers
        res = await session.execute(select(Broker).filter(Broker.broker_name == 'DHAN'))
        brokers = res.scalars().all()
        
        if not brokers:
            print("No Dhan brokers found in DB!")
            return
            
        for b in brokers:
            print(f"Broker ID: {b.id}, ClientID: {b.client_id}, Token: {b.access_token[:15] if b.access_token else 'None'}...")
            if not b.access_token:
                continue
                
            url = "https://api.dhan.co/v2/positions"
            headers = {
                "access-token": b.access_token,
                "Accept": "application/json",
                "Content-Type": "application/json"
            }
            
            try:
                async with httpx.AsyncClient(timeout=10.0) as client:
                    response = await client.get(url, headers=headers)
                
                print(f"Response Status Code: {response.status_code}")
                if response.status_code == 200:
                    res_data = response.json()
                    print("--- Dhan Response ---")
                    import json
                    print(json.dumps(res_data, indent=2))
                else:
                    print(f"Error: {response.text}")
            except Exception as e:
                print(f"Error calling Dhan API: {e}")

if __name__ == "__main__":
    asyncio.run(debug())
