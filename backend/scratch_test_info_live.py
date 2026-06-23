import httpx

def main():
    # Login to get a valid token
    login_url = "http://127.0.0.1:8000/api/v1/login/access-token"
    # We can fetch users from database to login
    import asyncio
    from app.db.session import async_session_maker
    from app.db.models import User, Broker
    from sqlalchemy import select
    
    async def get_info():
        async with async_session_maker() as session:
            # Get user and broker info
            res_user = await session.execute(select(User).limit(1))
            user = res_user.scalar()
            if not user:
                print("No user found")
                return
            
            res_broker = await session.execute(select(Broker).filter(Broker.broker_name == 'Dhan', Broker.status == 'active').limit(1))
            broker = res_broker.scalar()
            if not broker:
                print("No active Dhan broker found")
                return
                
            # Create a JWT token for the user manually
            from app.core.security import create_access_token
            token = create_access_token(user.id)
            print(f"Token: {token}")
            
            headers = {"Authorization": f"Bearer {token}"}
            async with httpx.AsyncClient() as client:
                url = f"http://127.0.0.1:8000/api/v1/brokers/instruments/info?exchange=MCX&symbol=CRUDEOIL&broker_id={broker.id}"
                resp = await client.get(url, headers=headers)
                print(f"Response Code: {resp.status_code}")
                print(f"Response: {resp.json()}")

                url_gold = f"http://127.0.0.1:8000/api/v1/brokers/instruments/info?exchange=MCX&symbol=GOLD&broker_id={broker.id}"
                resp_gold = await client.get(url_gold, headers=headers)
                print(f"\nResponse Code GOLD: {resp_gold.status_code}")
                print(f"Response GOLD: {resp_gold.json()}")

    asyncio.run(get_info())

if __name__ == "__main__":
    main()
