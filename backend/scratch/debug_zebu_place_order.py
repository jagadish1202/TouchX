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
            
        print(f"Found active Zebu Broker: client_id={broker.client_id}")
        
        # Test symbol resolution for NIFTY option
        # Let's say we have "NIFTY-30Jun26-23850-CE"
        test_symbol = "NIFTY-30Jun26-23850-CE"
        
        zebu_tsym, token = await ZebuService.resolve_zebu_symbol_and_token(
            symbol=test_symbol,
            exchange="NFO",
            access_token=broker.access_token,
            client_id=broker.client_id,
            db=session
        )
        print(f"Resolved details: tsym={zebu_tsym}, token={token}")
        
        # Now let's try placing a mock order for this symbol (LMT with price 0.05 so it won't fill or get rejected for invalid symbol)
        jdata = {
            "uid": broker.client_id,
            "actid": broker.client_id,
            "exch": "NFO",
            "tsym": zebu_tsym,
            "qty": "65",
            "prc": "0.05",
            "trantype": "B",
            "prctyp": "LMT",
            "prd": "M",
            "ret": "DAY",
            "ordersource": "API"
        }
        print(f"Sending PlaceOrder payload: {jdata}")
        try:
            res_data = await ZebuService._post_request("PlaceOrder", jdata, broker.access_token)
            print("PlaceOrder response:")
            print(res_data)
        except Exception as e:
            print(f"PlaceOrder failed: {e}")

if __name__ == "__main__":
    asyncio.run(main())
