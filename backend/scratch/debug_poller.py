import asyncio
import os
import sys

# Ensure backend directory is in the path
backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from app.db.session import async_session_maker
from app.db.models import Broker
from app.services.market_data_service import MarketDataService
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
        
        # Configure credentials
        MarketDataService.set_broker_credentials(
            broker_name=broker.broker_name,
            access_token=broker.access_token,
            client_id=broker.client_id,
            bind_ip=broker.bind_ip,
            data_access_token=broker.data_access_token
        )
        
        # Subscribe to NIFTY index
        sec_id = "NSE_INDEX|Nifty 50"
        exchange = "NSE"
        symbol = "NIFTY"
        segment = "IDX_I"
        
        await MarketDataService.update_active_symbols(
            all_active_ids={sec_id},
            security_id=sec_id,
            exchange=exchange,
            symbol=symbol,
            exchange_segment=segment
        )
        
        print("\n--- ⏳ Running poller loop simulation for 5 seconds ---")
        await asyncio.sleep(5)
        
        print("\n--- 📊 Poller Diagnosis ---")
        task = MarketDataService._upstox_poller_task
        print(f"Poller Task: {task}")
        if task:
            print(f"  Done? {task.done()}")
            if task.done():
                try:
                    task.result()
                except Exception as e:
                    print(f"  Exception in task: {e}")
        
        print(f"Upstox status: {MarketDataService._upstox_status}")
        print(f"Last Ticks cache: {MarketDataService._last_ticks}")

if __name__ == "__main__":
    asyncio.run(main())
