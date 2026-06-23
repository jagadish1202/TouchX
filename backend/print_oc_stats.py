import httpx
import asyncio
from app.db.session import async_session_maker
from app.db.models import User, Broker
from sqlalchemy import select
from app.core.security import create_access_token

async def get_chain():
    async with async_session_maker() as session:
        res_broker = await session.execute(select(Broker).filter(Broker.broker_name == 'Dhan', Broker.status == 'active').limit(1))
        broker = res_broker.scalar()
        
        res_user = await session.execute(select(User).filter(User.id == broker.user_id).limit(1))
        user = res_user.scalar()
        
        token = create_access_token(user.id)
        headers = {"Authorization": f"Bearer {token}"}
        
        async with httpx.AsyncClient() as client:
            expiry = "17-AUG-26"
            url_chain = f"http://127.0.0.1:8000/api/v1/brokers/{broker.id}/option-chain/CRUDEOIL/{expiry}"
            resp_chain = await client.get(url_chain, headers=headers)
            print(f"Response Status: {resp_chain.status_code}")
            payload = resp_chain.json()
            if "data" in payload and payload["data"]:
                print(f"underlying_value: {payload['data'].get('underlying_value')}")
                oc = payload['data'].get('oc', [])
                print(f"Total rows in OC: {len(oc)}")
                strikes = [item['strike_price'] for item in oc]
                print(f"Strikes list: {strikes}")
            else:
                print("Failed to get data in option chain:", payload)

if __name__ == "__main__":
    asyncio.run(get_chain())
