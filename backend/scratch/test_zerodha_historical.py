import asyncio
import sys
import os
from datetime import datetime, timezone, timedelta

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

from app.db.session import async_session_maker
from app.db.models import Broker
from app.core.http_client import HttpClient
from sqlalchemy.future import select

async def main():
    async with async_session_maker() as session:
        result = await session.execute(select(Broker).filter(Broker.broker_name.ilike("zerodha"), Broker.status == "active"))
        broker = result.scalars().first()
        if not broker:
            print("No active Zerodha broker found!")
            return
            
        print(f"Using Zerodha broker: {broker.client_id}")
        
        token = "256265"  # NIFTY 50 token
        kite_interval = "5minute"
        to_date_dt = datetime.now(timezone.utc)
        from_date_dt = to_date_dt - timedelta(days=5)
        
        ist_tz = timezone(timedelta(hours=5, minutes=30))
        to_date_dt_ist = to_date_dt.astimezone(ist_tz)
        from_date_dt_ist = from_date_dt.astimezone(ist_tz)
        
        url = f"https://api.kite.trade/instruments/historical/{token}/{kite_interval}"
        headers = {
            "X-Kite-Version": "3",
            "Authorization": f"token {broker.api_key}:{broker.access_token}",
        }
        params = {
            "from": from_date_dt_ist.strftime("%Y-%m-%d %H:%M:%S"),
            "to": to_date_dt_ist.strftime("%Y-%m-%d %H:%M:%S"),
        }
        
        print(f"Request params: {params}")
        client = HttpClient.get_client(force_ipv6=False)
        response = await client.get(url, headers=headers, params=params, timeout=10.0)
        print(f"Response status: {response.status_code}")
        
        if response.status_code == 200:
            res_json = response.json()
            candles_data = res_json.get("data", {}).get("candles", [])
            print(f"Total candles returned: {len(candles_data)}")
            if candles_data:
                print("First candle:", candles_data[0])
                print("Last candle:", candles_data[-1])
        else:
            print("Error response:", response.text)

if __name__ == "__main__":
    asyncio.run(main())
