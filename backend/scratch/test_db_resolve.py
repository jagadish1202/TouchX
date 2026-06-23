import asyncio
import os
import sys

# Ensure backend directory is in the path
backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from app.db.session import async_session_maker
from sqlalchemy import select
from app.db.models import UpstoxInstrument

async def resolve_upstox_key_by_security_id(sec_id: str) -> str:
    if not sec_id:
        return None
        
    # Check indices mapping
    if sec_id == "13":
        return "NSE_INDEX|Nifty 50"
    elif sec_id == "25":
        return "NSE_INDEX|Nifty Bank"
    elif sec_id == "27":
        return "NSE_INDEX|Nifty Fin Service"
    elif sec_id == "442":
        return "NSE_INDEX|NIFTY MID SELECT"
    elif sec_id == "51":
        return "BSE_INDEX|SENSEX"
    elif sec_id == "69":
        return "BSE_INDEX|BANKEX"
        
    if "|" in str(sec_id):
        return str(sec_id)
        
    try:
        async with async_session_maker() as session:
            stmt = select(UpstoxInstrument).filter(UpstoxInstrument.security_id == str(sec_id)).limit(1)
            db_res = await session.execute(stmt)
            inst_item = db_res.scalars().first()
            if inst_item:
                exch = inst_item.exchange.upper()
                inst_type = (inst_item.instrument_type or "").upper()
                is_fno = any(term in inst_type for term in ["OPT", "FUT", "FO"]) or any(term in (inst_item.trading_symbol or "").upper() for term in ["CE", "PE"])
                
                if exch == "NSE":
                    exch_segment = "NSE_FO" if is_fno else "NSE_EQ"
                elif exch == "BSE":
                    exch_segment = "BSE_FO" if is_fno else "BSE_EQ"
                else:
                    exch_segment = exch
                    
                return f"{exch_segment}|{inst_item.security_id}"
    except Exception as db_err:
        print(f"Error: {db_err}")
        
    return None

async def main():
    # Let's search for an option security ID first to test
    async with async_session_maker() as session:
        # Find one option instrument in DhanInstrument or UpstoxInstrument to test
        stmt = select(UpstoxInstrument).filter(UpstoxInstrument.trading_symbol.like("%CE%")).limit(5)
        res = await session.execute(stmt)
        items = res.scalars().all()
        print(f"Found {len(items)} options in upstox_instruments:")
        for item in items:
            print(f"  security_id: {item.security_id}, symbol: {item.trading_symbol}")
            resolved_key = await resolve_upstox_key_by_security_id(item.security_id)
            print(f"    Resolved Key: {resolved_key}")

if __name__ == "__main__":
    asyncio.run(main())
