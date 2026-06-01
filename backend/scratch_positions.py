import sys
import os
import asyncio

sys.path.append(os.path.join(os.path.dirname(__file__), "app"))
sys.path.append(os.path.dirname(__file__))

from app.db.session import engine
from app.db.models import Position, Broker
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

async def check_positions():
    print("Checking positions...", flush=True)
    async with AsyncSession(engine) as session:
        query = select(Position)
        res = await session.execute(query)
        rows = res.scalars().all()
        print(f"Total positions in DB: {len(rows)}", flush=True)
        for r in rows:
            print(f"ID: {r.id}, Symbol: {r.symbol}, Qty: {r.qty}, AvgPrice: {r.avg_price}, CurrentPrice: {r.current_price}, PnL: {r.pnl}, Realized: {r.realized_pnl}, Unrealized: {r.unrealized_pnl}, BuyQty: {r.buy_qty}, SellQty: {r.sell_qty}, BuyAvg: {r.buy_avg}, SellAvg: {r.sell_avg}", flush=True)

        query_brokers = select(Broker)
        res_brokers = await session.execute(query_brokers)
        rows_brokers = res_brokers.scalars().all()
        print(f"\nTotal brokers in DB: {len(rows_brokers)}", flush=True)
        for b in rows_brokers:
            print(f"ID: {b.id}, Name: {b.broker_name}, ClientID: {b.client_id}, Token: {'Present' if b.access_token else 'None'}", flush=True)

if __name__ == "__main__":
    asyncio.run(check_positions())
