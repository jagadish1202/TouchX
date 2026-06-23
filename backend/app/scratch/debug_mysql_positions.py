import asyncio
from sqlalchemy.future import select
from app.db.session import async_session_maker
from app.db.models import Position

async def debug():
    async with async_session_maker() as session:
        res = await session.execute(select(Position))
        positions = res.scalars().all()
        
        output = []
        output.append("--- POSITIONS IN POSTGRESQL DATABASE ---")
        for p in positions:
            p_dict = {
                "id": p.id,
                "symbol": p.symbol,
                "exchange": p.exchange,
                "type": p.type,
                "qty": p.qty,
                "avg_price": p.avg_price,
                "current_price": p.current_price,
                "pnl": p.pnl,
                "realized_pnl": p.realized_pnl,
                "unrealized_pnl": p.unrealized_pnl,
                "buy_qty": p.buy_qty,
                "sell_qty": p.sell_qty,
                "buy_avg": p.buy_avg,
                "sell_avg": p.sell_avg
            }
            output.append(str(p_dict))
            
        with open("positions_db_debug.txt", "w") as f:
            f.write("\n".join(output))
            
        print("Positions printed to positions_db_debug.txt successfully!")

if __name__ == "__main__":
    asyncio.run(debug())
