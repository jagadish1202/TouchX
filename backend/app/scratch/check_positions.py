import asyncio
from sqlalchemy.future import select
from app.db.session import async_session_maker
from app.db.models import Position, Broker

async def check():
    async with async_session_maker() as session:
        # Check positions
        res = await session.execute(select(Position))
        positions = res.scalars().all()
        print("--- POSITIONS IN DB ---")
        for p in positions:
            print(f"Symbol: {p.symbol}, Qty: {p.qty}, AvgPrice: {p.avg_price}, RealizedPnL: {p.realized_pnl}, BuyAvg: {p.buy_avg}, SellAvg: {p.sell_avg}")
        
        # Check active Dhan brokers
        res_b = await session.execute(select(Broker))
        brokers = res_b.scalars().all()
        print("\n--- BROKERS IN DB ---")
        for b in brokers:
            print(f"ID: {b.id}, BrokerName: {b.broker_name}, ClientID: {b.client_id}")

if __name__ == "__main__":
    asyncio.run(check())
