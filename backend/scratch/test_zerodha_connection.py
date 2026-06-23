import asyncio
import sys
import os
import websockets
import json

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.db.session import async_session_maker
from app.db.models import Broker
from sqlalchemy import select

async def test_conn():
    async with async_session_maker() as session:
        query = select(Broker).filter(Broker.broker_name.ilike("zerodha"), Broker.status == "active").limit(1)
        res = await session.execute(query)
        broker = res.scalar_one_or_none()
        if not broker:
            print("ERROR: No active Zerodha broker found in DB!")
            return
            
        print(f"Testing Zerodha broker:")
        print(f"  ID: {broker.id}")
        print(f"  Client ID: {broker.client_id}")
        print(f"  API Key: {broker.api_key}")
        print(f"  Access Token: {broker.access_token}")
        
        ws_url = f"wss://ws.kite.trade?api_key={broker.api_key}&access_token={broker.access_token}"
        print(f"Connecting to: {ws_url}")
        try:
            async with websockets.connect(ws_url) as ws:
                print("SUCCESS: Connected to Zerodha Kite WS successfully!")
                # Send subscribe request
                msg = {
                    "a": "subscribe",
                    "v": [256265]  # NIFTY 50 token
                }
                await ws.send(json.dumps(msg))
                print("Sent subscribe message for NIFTY 50 (256265)")
                
                # Try to read some packets
                for _ in range(5):
                    message = await asyncio.wait_for(ws.recv(), timeout=5.0)
                    print(f"Received data (length {len(message)}): {message[:100]}")
        except Exception as e:
            print(f"ERROR connecting or receiving from Zerodha WS: {e}")

if __name__ == "__main__":
    asyncio.run(test_conn())
