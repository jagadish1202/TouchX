import asyncio
import sys
import os

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

from sqlalchemy import select
from app.db.session import async_session_maker
from app.db.models import Broker
from app.services.zebu_service import ZebuService

async def main():
    async with async_session_maker() as session:
        q = select(Broker).filter(Broker.broker_name.ilike("zebu"), Broker.status == "active").limit(1)
        res = await session.execute(q)
        broker = res.scalar_one_or_none()
        if not broker:
            print("No active Zebu broker found in DB!")
            return
            
        test_symbol = "NIFTY-Jun2026-23850-CE"
        zebu_tsym, token = await ZebuService.resolve_zebu_symbol_and_token(
            symbol=test_symbol,
            exchange="NFO",
            access_token=broker.access_token,
            client_id=broker.client_id,
            db=session
        )
        print(f"For symbol '{test_symbol}', resolved zebu_tsym='{zebu_tsym}', token='{token}'")

if __name__ == "__main__":
    asyncio.run(main())
