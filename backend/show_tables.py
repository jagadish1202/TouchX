import asyncio
from sqlalchemy import text
from app.db.session import engine

async def main():
    try:
        async with engine.connect() as conn:
            # Query the information schema for all user tables in the public schema
            result = await conn.execute(text(
                "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public';"
            ))
            tables = [row[0] for row in result.all()]
            
            print("\n" + "=" * 45)
            print(f"{'Table Name':<25} | {'Row Count':<15}")
            print("=" * 45)
            
            if not tables:
                print("No tables found in the database.")
            else:
                for table in sorted(tables):
                    count_res = await conn.execute(text(f"SELECT COUNT(*) FROM \"{table}\""))
                    count = count_res.scalar()
                    print(f"{table:<25} | {count:<15}")
            print("=" * 45 + "\n")
    except Exception as e:
        print(f"Database error: {e}")

if __name__ == "__main__":
    asyncio.run(main())
