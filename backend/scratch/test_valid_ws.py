import os
import sys

# Insert backend directory to system path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import asyncio
import websockets
from sqlalchemy import select
from app.db.session import async_session_maker
from app.db.models import User, Broker
from app.core.security import create_access_token

async def test_valid_ws():
    print("Querying database for active broker and user...")
    async with async_session_maker() as session:
        # Get first active broker
        result = await session.execute(select(Broker).filter(Broker.status == 'active').limit(1))
        broker = result.scalar_one_or_none()
        if not broker:
            print("Error: No active broker found in database. Cannot run valid credentials test.", file=sys.stderr)
            return

        # Get associated user
        result = await session.execute(select(User).filter(User.id == broker.user_id).limit(1))
        user = result.scalar_one_or_none()
        if not user:
            print(f"Error: User {broker.user_id} not found in database.", file=sys.stderr)
            return

        print(f"Found active broker: {broker.broker_name} (ID: {broker.id}) for user: {user.email}")
        
        # Generate valid token
        token = create_access_token(subject=user.id)
        
    url = f"wss://touchxtrade.com/api/v1/trading/ws?token={token}&broker_id={broker.id}"
    
    # We will try both extra_headers and additional_headers depending on websockets package version
    headers = [("Origin", "https://touchxtrade.com")]
    print("Attempting to connect to production WebSocket with VALID token...")
    
    try:
        async with websockets.connect(url, extra_headers=headers) as ws:
            print("\n=== SUCCESS ===")
            print("Successfully connected to production WebSocket using valid credentials!")
            print("===============\n")
            await ws.close()
            return
    except TypeError:
        # If TypeError, try additional_headers instead
        pass
    except Exception as e:
        print(f"\n=== CONNECTION FAILED ===")
        print(f"Error connecting: {e}")
        print("=========================\n", file=sys.stderr)
        return

    try:
        headers_dict = {"Origin": "https://touchxtrade.com"}
        async with websockets.connect(url, additional_headers=headers_dict) as ws:
            print("\n=== SUCCESS ===")
            print("Successfully connected to production WebSocket using valid credentials!")
            print("===============\n")
            await ws.close()
    except Exception as e:
        print(f"\n=== CONNECTION FAILED ===")
        print(f"Error connecting: {e}")
        print("=========================\n", file=sys.stderr)

if __name__ == "__main__":
    asyncio.run(test_valid_ws())
