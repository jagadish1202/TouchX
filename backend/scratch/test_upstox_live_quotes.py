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

        # Test symbols
        test_symbols = [
            ("RELIANCE", "NSE", "NSE_EQ|INE002A01018"),
            ("NIFTY 50", "NSE", "NSE_INDEX|Nifty 50"),
            ("Nifty 50", "NSE", ""),  # test resolution
            ("RELIANCE", "NSE", "")    # test resolution
        ]

        for symbol, exchange, sec_id in test_symbols:
            print(f"\n--- 📈 Fetching Quote for {symbol} (sec_id: {sec_id}) ---")
            try:
                res = await UpstoxService.fetch_market_quote(
                    symbol=symbol,
                    exchange=exchange,
                    security_id=sec_id,
                    access_token=access_token
                )
                print(f"Result: {res}")
            except Exception as e:
                print(f"❌ Error: {e}")

if __name__ == "__main__":
    asyncio.run(main())
