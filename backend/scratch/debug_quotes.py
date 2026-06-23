import asyncio
import os
import sys

# Ensure backend directory is in the path
backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from app.db.session import async_session_maker
from app.db.models import Broker
from app.services.upstox_service import UpstoxService
from sqlalchemy.future import select
from app.core.http_client import HttpClient
import urllib.parse

async def main():
    async with async_session_maker() as db:
        # Find active Upstox broker
        stmt = select(Broker).filter(Broker.broker_name.in_(["Upstox", "UPSTOX"]), Broker.status == "active")
        res = await db.execute(stmt)
        broker = res.scalars().first()
        
        if not broker:
            print("❌ No active Upstox broker found in the database!")
            return

        print(f"✅ Found active Upstox broker: {broker.client_id}")
        access_token = broker.access_token

        instrument_key = "NSE_INDEX|Nifty 50"
        encoded_key = urllib.parse.quote(instrument_key)
        url = f"https://api.upstox.com/v2/market-quote/quotes?instrument_key={encoded_key}"
        headers = {
            "Accept": "application/json",
            "Authorization": f"Bearer {access_token}",
        }
        
        print(f"GET Request to URL: {url}")
        client = HttpClient.get_client(force_ipv6=False)
        response = await client.get(url, headers=headers, timeout=5.0)
        print(f"Response HTTP Status: {response.status_code}")
        if response.status_code == 200:
            print("Response JSON body:")
            print(response.json())
        else:
            print(f"Response Error text: {response.text}")

if __name__ == "__main__":
    asyncio.run(main())
