import asyncio
import sys
import os

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

from app.db.session import async_session_maker
from app.db.models import Broker
from app.services.fyers_service import FyersService
from sqlalchemy.future import select

async def main():
    async with async_session_maker() as session:
        result = await session.execute(select(Broker).filter(Broker.broker_name.in_(["Fyers", "FYERS"]), Broker.status == "active"))
        broker = result.scalars().first()
        if not broker:
            print("No active Fyers broker found!")
            return
            
        print(f"Using broker: {broker.client_id}")
        res = await FyersService.fetch_historical_candles(
            symbol="NIFTY",
            interval="5m",
            security_id="",
            access_token=broker.access_token
        )
        print("Historical candles result keys:", res.keys())
        if res.get("success"):
            print("Number of candles:", len(res.get("data", [])))
            if res.get("data"):
                print("First candle sample:", res.get("data")[0])
                print("Last candle sample:", res.get("data")[-1])
        else:
            print("Error message:", res.get("message"))

if __name__ == "__main__":
    asyncio.run(main())
