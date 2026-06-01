import asyncio
from app.db.session import async_session_maker
from app.db.models import Broker
from app.services.broker_gateway import BrokerGateway

async def test_mapped_positions():
    async with async_session_maker() as session:
        from sqlalchemy.future import select
        res = await session.execute(select(Broker).filter(Broker.broker_name == 'DHAN'))
        brokers = res.scalars().all()
        
        if not brokers:
            print("No Dhan brokers found in DB!")
            return
            
        for b in brokers:
            print(f"Testing Dhan broker: ID={b.id}, ClientID={b.client_id}")
            if not b.access_token:
                print("No token present, skipping.")
                continue
                
            positions = await BrokerGateway.fetch_positions('DHAN', b.client_id, b.access_token)
            print(f"Mapped {len(positions)} positions:")
            for p in positions:
                print(f"Symbol: {p['symbol']}")
                print(f"  Exchange: {p['exchange']}, Type: {p['type']}, Qty: {p['qty']}")
                print(f"  AvgPrice: {p['avg_price']}, CurrentPrice: {p['current_price']}")
                print(f"  R.P&L: {p['realized_pnl']}, UR.P&L: {p['unrealized_pnl']}, Total P&L: {p['pnl']}")
                print(f"  BuyQty: {p['buy_qty']}, SellQty: {p['sell_qty']}")
                print(f"  BuyAvg: {p['buy_avg']}, SellAvg: {p['sell_avg']}")
                print("-" * 40)

if __name__ == "__main__":
    asyncio.run(test_mapped_positions())
