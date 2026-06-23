import asyncio
from app.db.session import async_session_maker
from app.db.models import Broker
from app.core.http_client import HttpClient
import urllib.parse

async def main():
    async with async_session_maker() as session:
        from sqlalchemy import select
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
        
        # Test queries
        queries = [
            "NIFTY 24250 CE JUL 26",
            "NIFTY JUL 26 24250 CE",
            "NIFTY JUL 2026 24250 CE",
            "NIFTY 24250 CE 30 JUL 26"
        ]
        
        for q in queries:
            print(f"\nSearching for query: '{q}'...")
            url = f"https://api.upstox.com/v2/instruments/search?query={urllib.parse.quote(q)}"
            resp = await client.get(url, headers=headers, timeout=5.0)
            if resp.status_code == 200:
                data = resp.json()
                results = data.get("data", [])
                print(f"Results count: {len(results)}")
                for item in results[:3]:
                    print(f"  - Key: {item.get('instrument_key')}, Symbol: {item.get('trading_symbol')}, Lot: {item.get('lot_size')}")
            else:
                print(f"Error {resp.status_code}: {resp.text}")

if __name__ == "__main__":
    asyncio.run(main())
