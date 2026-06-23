import asyncio
import sys
import os

# Add backend directory to path
sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

from app.db.session import async_session_maker
from app.db.models import Broker
from app.api.v1.brokers.helpers import fetch_index_closing_prices, is_indian_market_open
from app.core.http_client import HttpClient
from sqlalchemy.future import select

async def main():
    async with async_session_maker() as session:
        result = await session.execute(select(Broker).filter(Broker.status == "active"))
        brokers = result.scalars().all()
        if not brokers:
            print("No active brokers found!")
            return
        
        for broker in brokers:
            print(f"Active Broker: ID={broker.id}, Name={broker.broker_name}, ClientId={broker.client_id}")
            print(f"Is Indian Market Open? {is_indian_market_open()}")
            
            # 1. Fetch index closing prices
            try:
                res = await fetch_index_closing_prices(broker, 13, "IDX_I", "NIFTY")
                print(f"fetch_index_closing_prices(NIFTY): last_close={res[0]}, prev_close={res[1]}, open={res[2]}, high={res[3]}, low={res[4]}")
            except Exception as e:
                print(f"Error fetching index closing prices: {e}")
                
            # 2. Call Dhan marketfeed/ohlc directly if it's Dhan
            if broker.broker_name.upper() == "DHAN":
                url = "https://api.dhan.co/v2/marketfeed/ohlc"
                headers = {
                    "access-token": broker.access_token,
                    "client-id": broker.client_id,
                    "Accept": "application/json",
                    "Content-Type": "application/json",
                }
                payload = {"IDX_I": [13]}
                try:
                    from app.core.http_client import bind_outgoing_ip
                    with bind_outgoing_ip(broker.bind_ip):
                        client = HttpClient.get_client(force_ipv6=True)
                        response = await client.post(url, headers=headers, json=payload, timeout=5.0)
                    print(f"Dhan marketfeed/ohlc status: {response.status_code}")
                    if response.status_code == 200:
                        print(f"Dhan marketfeed/ohlc response: {response.json()}")
                except Exception as e:
                    print(f"Error calling Dhan marketfeed/ohlc: {e}")

if __name__ == "__main__":
    asyncio.run(main())
