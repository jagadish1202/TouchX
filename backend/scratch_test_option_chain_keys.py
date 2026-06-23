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
            # Let's get expiries first to get a valid expiry date
            url_exp = f"http://127.0.0.1:8000/api/v1/brokers/{broker.id}/option-chain/CRUDEOIL/expiries"
            resp_exp = await client.get(url_exp, headers=headers)
            print(f"Expiries response code: {resp_exp.status_code}")
            print(f"Expiries JSON: {resp_exp.json()}")
            expiries = resp_exp.json().get("data", [])
            print(f"Expiries list: {expiries}")
            
            if len(expiries) > 0:
                expiry = expiries[0]
                url_chain = f"http://127.0.0.1:8000/api/v1/brokers/{broker.id}/option-chain/CRUDEOIL/{expiry}"
                resp_chain = await client.get(url_chain, headers=headers)
                print(f"Response Status: {resp_chain.status_code}")
                payload = resp_chain.json()
                print("Payload Keys:")
                print(payload.keys())
                if "data" in payload:
                    print("\nPayload['data'] Keys:")
                    print(payload["data"].keys())
                    print(f"underlying_security_id: {payload['data'].get('underlying_security_id')}")
                    print(f"underlying_value: {payload['data'].get('underlying_value')}")

if __name__ == "__main__":
    asyncio.run(get_chain())
