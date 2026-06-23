import asyncio
from sqlalchemy import text
from datetime import datetime, timezone, timedelta
from app.db.session import engine

async def main():
    print("Querying orders from database...")
    now_utc = datetime.now(timezone.utc)
    ist_offset = timedelta(hours=5, minutes=30)
    now_ist = now_utc + ist_offset
    today_start_ist = now_ist.replace(hour=0, minute=0, second=0, microsecond=0)
    today_start_utc = (today_start_ist - ist_offset).replace(tzinfo=None)

    async with engine.connect() as conn:
        result = await conn.execute(text("SELECT id, symbol, status, created_at FROM orders"))
        rows = result.all()
        
        with open("c:/Projects/Touchx-React-Main/backend/diagnostic.log", "w") as f:
            f.write(f"today_start_utc: {today_start_utc}\n")
            f.write(f"Total orders in DB: {len(rows)}\n")
            for row in rows:
                o_id, symbol, status, created_at = row
                is_today = created_at >= today_start_utc if created_at else False
                f.write(f"ID: {o_id}, Symbol: {symbol}, Status: {status}, created_at: {created_at}, is_today: {is_today}\n")
                
    print("Done! Output written to backend/diagnostic.log")

if __name__ == "__main__":
    asyncio.run(main())
