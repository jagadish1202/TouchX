import sys
import os
import asyncio
import csv

# Add backend to path
sys.path.append(os.path.join(os.path.dirname(__file__), "app"))
sys.path.append(os.path.dirname(__file__))

from app.db.session import engine
from app.db.models import DhanInstrument
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

async def check_db():
    print("Checking database for SENSEX...")
    async with AsyncSession(engine) as session:
        # Check total count of instruments
        from sqlalchemy import func
        count_res = await session.execute(select(func.count(DhanInstrument.security_id)))
        print(f"Total instruments in DB: {count_res.scalar()}")
        
        # Check exchanges
        exch_res = await session.execute(select(DhanInstrument.exchange).distinct())
        print(f"Distinct exchanges: {[r[0] for r in exch_res.all()]}")
        
        # Check for SENSEX
        query = select(DhanInstrument).filter(DhanInstrument.trading_symbol.like("%SENSEX%")).limit(10)
        res = await session.execute(query)
        rows = res.scalars().all()
        print(f"SENSEX rows in DB count: {len(rows)}")
        for r in rows:
            print(f"ID: {r.security_id}, Exch: {r.exchange}, TradingSymbol: {r.trading_symbol}, SymbolName: {r.symbol_name}, LotSize: {r.lot_size}")

def check_csv():
    print("\nChecking CSV file for SENSEX...")
    csv_path = "app/data/api-scrip-master.csv"
    if not os.path.exists(csv_path):
        print("CSV file not found!")
        return
    with open(csv_path, mode="r", encoding="utf-8", errors="ignore") as f:
        reader = csv.reader(f)
        headers = next(reader)
        print(f"Headers: {headers}")
        
        # Find index for exch, trading_symbol, symbol_name
        header_map = {h.upper().strip(): idx for idx, h in enumerate(headers)}
        print(f"Header map: {header_map}")
        
        sec_id_idx = header_map.get("SEM_SMST_SECURITY_ID") or header_map.get("SECURITY_ID") or 0
        exch_idx = header_map.get("SEM_EXM_EXCH_ID") or header_map.get("EXCH_ID") or 1
        trading_symbol_idx = header_map.get("SEM_TRADING_SYMBOL") or header_map.get("TRADING_SYMBOL") or 5
        symbol_name_idx = header_map.get("SM_SYMBOL_NAME") or header_map.get("SYMBOL_NAME") or 7
        
        bse_fno_rows = []
        sensex_rows = []
        for row in reader:
            if not row or len(row) <= max(sec_id_idx, exch_idx, trading_symbol_idx, symbol_name_idx):
                continue
            exch = row[exch_idx].strip().upper()
            trading_symbol = row[trading_symbol_idx].strip().upper()
            if "SENSEX" in trading_symbol:
                sensex_rows.append(row)
                if len(sensex_rows) <= 5:
                    print(f"CSV SENSEX row: SecID={row[sec_id_idx]}, Exch={exch}, TradingSymbol={row[trading_symbol_idx]}, SymbolName={row[symbol_name_idx]}")
            if exch == "BSE_FNO":
                bse_fno_rows.append(row)
        
        print(f"Total SENSEX rows in CSV: {len(sensex_rows)}")
        print(f"Total BSE_FNO rows in CSV: {len(bse_fno_rows)}")

if __name__ == "__main__":
    check_csv()
    asyncio.run(check_db())
