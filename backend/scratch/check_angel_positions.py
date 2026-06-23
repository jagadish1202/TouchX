import asyncio
import sys
import os

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

from app.db.session import async_session_maker
from app.db.models import Position, Broker
from sqlalchemy.future import select

async def main():
    print("=== Querying Positions from Database ===")
    async with async_session_maker() as session:
        result = await session.execute(select(Position))
        positions = result.scalars().all()
        
        if not positions:
            print("No positions found in DB!")
            return
            
        for pos in positions:
            # Get broker name
            broker_name = "Unknown"
            if pos.broker_id:
                broker_res = await session.execute(select(Broker).filter(Broker.id == pos.broker_id))
                broker = broker_res.scalars().first()
                if broker:
                    broker_name = broker.broker_name
                    
            print(f"Broker: {broker_name}")
            print(f"  Symbol: {pos.symbol}")
            print(f"  Qty: {pos.qty} (type={type(pos.qty)})")
            print(f"  Avg Price: {pos.avg_price} (type={type(pos.avg_price)})")
            print(f"  Realized PnL: {pos.realized_pnl} (type={type(pos.realized_pnl)})")
            print(f"  Unrealized PnL: {pos.unrealized_pnl} (type={type(pos.unrealized_pnl)})")
            print(f"  PnL: {pos.pnl} (type={type(pos.pnl)})")
            print(f"  Buy Qty: {pos.buy_qty}, Sell Qty: {pos.sell_qty}")
            print(f"  Buy Avg: {pos.buy_avg}, Sell Avg: {pos.sell_avg}")
            print("-" * 40)

if __name__ == "__main__":
    asyncio.run(main())
