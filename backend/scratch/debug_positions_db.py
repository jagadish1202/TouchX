import asyncio
import sys
import os
from sqlalchemy import text

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

from app.db.session import engine

async def main():
    print("Checking database URL:", engine.url)
    
    # 1. Check current columns in positions table
    try:
        async with engine.connect() as conn:
            # Query positions table columns
            if "postgresql" in str(engine.url):
                res = await conn.execute(text(
                    "SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'positions'"
                ))
                columns = res.all()
                print("Postgres columns in positions table:")
                for col in columns:
                    print(f"  {col[0]}: {col[1]}")
            else:
                res = await conn.execute(text("PRAGMA table_info(positions)"))
                columns = res.all()
                print("SQLite columns in positions table:")
                for col in columns:
                    print(f"  {col[1]}: {col[2]}")
    except Exception as e:
        print(f"Failed to query positions table: {e}")
        return

    # 2. Try altering table to add missing columns and print any errors
    columns_to_add = [
        ("buy_qty", "INTEGER DEFAULT 0"),
        ("sell_qty", "INTEGER DEFAULT 0"),
        ("buy_avg", "FLOAT DEFAULT 0.0"),
        ("sell_avg", "FLOAT DEFAULT 0.0"),
        ("realized_pnl", "FLOAT DEFAULT 0.0"),
        ("unrealized_pnl", "FLOAT DEFAULT 0.0"),
        ("product", "VARCHAR(50) DEFAULT 'MARGIN'"),
        ("sl_price", "FLOAT DEFAULT 0.0"),
        ("target_price", "FLOAT DEFAULT 0.0"),
        ("trailing_sl", "FLOAT DEFAULT 0.0"),
    ]
    
    for col_name, col_type in columns_to_add:
        try:
            async with engine.begin() as conn:
                print(f"Attempting to add column {col_name}...")
                await conn.execute(
                    text(f"ALTER TABLE positions ADD COLUMN {col_name} {col_type}")
                )
                print(f"Successfully added column {col_name}")
        except Exception as e:
            print(f"Failed to add column {col_name}: {e}")

if __name__ == "__main__":
    asyncio.run(main())
