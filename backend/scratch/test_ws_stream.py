import asyncio
import websockets
import json
from jose import jwt
from datetime import datetime, timedelta
from app.db.session import async_session_maker
from app.db.models import User, Broker
from app.core.config import settings

async def main():
    # 1. Fetch active Upstox broker first
    async with async_session_maker() as session:
        from sqlalchemy import select
        result = await session.execute(
            select(Broker).filter(Broker.broker_name == "Upstox", Broker.status == "active")
        )
        broker = result.scalars().first()
        if not broker:
            # Fallback to any active broker
            result = await session.execute(
                select(Broker).filter(Broker.status == "active")
            )
            broker = result.scalars().first()
            if not broker:
                print("No active brokers found in DB!")
                return
                
        # Get the owner of this broker
        result = await session.execute(select(User).filter(User.id == broker.user_id))
        user = result.scalars().first()
        if not user:
            print(f"No user found matching user_id {broker.user_id}!")
            return

    print(f"Using User: {user.email}, Active Broker: {broker.broker_name} (ID: {broker.id})")
    
    # 2. Generate a JWT token
    access_token_expires = timedelta(minutes=60)
    expire = datetime.utcnow() + access_token_expires
    to_encode = {
        "sub": str(user.id),
        "type": "access",
        "exp": expire
    }
    encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    
    # 3. Connect to local websocket
    ws_url = f"ws://localhost:8000/api/v1/trading/ws?token={encoded_jwt}&broker_id={broker.id}"
    print(f"Connecting to: {ws_url}")
    
    try:
        async with websockets.connect(ws_url) as websocket:
            print("Connected successfully!")
            
            # Send subscription message
            if broker.broker_name.upper() == "UPSTOX":
                sec_id = "NSE_INDEX|Nifty 50"
            else:
                sec_id = "13" # Dhan default
                
            sub_msg = {
                "RequestCode": 17,
                "InstrumentCount": 1,
                "InstrumentList": [
                    {
                        "ExchangeSegment": "IDX_I",
                        "SecurityId": sec_id,
                        "Symbol": "NIFTY"
                    }
                ]
            }
            print(f"Sending subscription: {sub_msg}")
            await websocket.send(json.dumps(sub_msg))
            
            print("Subscribed! Listening to ticks for 10 seconds...")
            # Set a timer
            end_time = asyncio.get_event_loop().time() + 10.0
            while asyncio.get_event_loop().time() < end_time:
                try:
                    # Wait for a message with a short timeout
                    msg_str = await asyncio.wait_for(websocket.recv(), timeout=1.0)
                    msg = json.loads(msg_str)
                    print(f"WS Message: {json.dumps(msg, indent=2)}")
                except asyncio.TimeoutError:
                    pass
                    
    except Exception as e:
        print(f"Websocket error: {e}")

if __name__ == "__main__":
    asyncio.run(main())
