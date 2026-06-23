import asyncio
import urllib.parse
from app.db.session import async_session_maker
from app.db.models import Broker
from app.core.http_client import HttpClient
from sqlalchemy import select

async def main():
    async with async_session_maker() as session:
        result = await session.execute(
            select(Broker).filter(Broker.broker_name == "Upstox", Broker.status == "active")
        )
        broker = result.scalars().first()
        if not broker:
            print("No active Upstox broker found!")
            return
            
        access_token = broker.access_token
        client = HttpClient.get_client(force_ipv6=False)
        headers = {
            "Accept": "application/json",
            "Authorization": f"Bearer {access_token}",
        }
        
        # Test 1: Colon format
        key_colon = "NSE_INDEX:Nifty 50"
        url_colon = f"https://api.upstox.com/v2/market-quote/quotes?instrument_key={urllib.parse.quote(key_colon)}"
        print(f"Testing colon format URL: {url_colon}")
        resp_colon = await client.get(url_colon, headers=headers, timeout=5.0)
        print(f"Colon response code: {resp_colon.status_code}")
        print(f"Colon response body: {resp_colon.text}")
        
        # Test 2: Pipe format
        key_pipe = "NSE_INDEX|Nifty 50"
        url_pipe = f"https://api.upstox.com/v2/market-quote/quotes?instrument_key={urllib.parse.quote(key_pipe)}"
        print(f"\nTesting pipe format URL: {url_pipe}")
        resp_pipe = await client.get(url_pipe, headers=headers, timeout=5.0)
        print(f"Pipe response code: {resp_pipe.status_code}")
        print(f"Pipe response body: {resp_pipe.text}")

if __name__ == "__main__":
    asyncio.run(main())
