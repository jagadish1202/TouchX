import asyncio
import json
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
            
        print(f"Using broker: {broker.client_id}")
        
        # Call SearchScrip with a simple search term "NIFTY24" or "NIFTY"
        jdata = {
            "uid": broker.client_id,
            "exch": "NFO",
            "stext": "NIFTY"
        }
        try:
            res_data = await ZebuService._post_request("SearchScrip", jdata, broker.access_token)
            print("Zebu SearchScrip response values (first 20 entries):")
            if isinstance(res_data, dict) and res_data.get("stat") == "Ok":
                values = res_data.get("values", [])
                for idx, val in enumerate(values[:20]):
                    print(f"{idx}: tsym={val.get('tsym')}, dname={val.get('dname')}, token={val.get('token')}")
            else:
                print("Failed response:")
                print(res_data)
        except Exception as e:
            print(f"Failed to query Zebu: {e}")

if __name__ == "__main__":
    asyncio.run(main())
