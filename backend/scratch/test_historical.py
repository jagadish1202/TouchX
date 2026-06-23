import asyncio
import sys
import os

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

from app.db.session import async_session_maker
from app.db.models import Broker
from app.services.upstox_service import UpstoxService
from sqlalchemy.future import select

async def main():
    async with async_session_maker() as session:
        result = await session.execute(select(Broker).filter(Broker.broker_name.in_(["Upstox", "UPSTOX"]), Broker.status == "active"))
        broker = result.scalars().first()
        if not broker:
            print("No active Upstox broker found!")
            return
            
        print(f"Using broker: {broker.client_id}")
        res = await UpstoxService.fetch_historical_candles(
            symbol="NIFTY",
            interval="1D",
            security_id="",
            access_token=broker.access_token
        )
        print("Historical candles result:")
        print(res)

if __name__ == "__main__":
    asyncio.run(main())
