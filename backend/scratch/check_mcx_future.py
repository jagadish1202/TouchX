import asyncio
import httpx
from app.db.session import async_session_maker
from app.db.models import User, Broker
from sqlalchemy import select
from app.core.security import create_access_token
from app.services.dhan_instruments import DhanInstrumentManager

async def main():
    async with async_session_maker() as session:
        res_broker = await session.execute(select(Broker).filter(Broker.broker_name == 'Dhan', Broker.status == 'active').limit(1))
        broker = res_broker.scalar()
        
        await DhanInstrumentManager.resolve_active_futures(session)
        print("ACTIVE_COMMODITY_FUTURES:", DhanInstrumentManager.ACTIVE_COMMODITY_FUTURES)
        
        headers = {
            "access-token": broker.access_token,
            "client-id": broker.client_id,
            "Accept": "application/json",
            "Content-Type": "application/json",
        }
        
        async with httpx.AsyncClient() as client:
            # Let's fetch historical charts for GOLD
            gold_sec_id = DhanInstrumentManager.ACTIVE_COMMODITY_FUTURES["GOLD"]["security_id"]
            url = "https://api.dhan.co/v2/charts/historical"
            payload = {
                "securityId": str(gold_sec_id),
                "exchangeSegment": "MCX_COMM",
                "instrument": "FUTCOM",
                "expiryCode": 0,
                "oi": False,
                "fromDate": "2026-07-10",
                "toDate": "2026-07-17"
            }
            resp = await client.post(url, headers=headers, json=payload)
            print("\nGOLD historical response status:", resp.status_code)
            if resp.status_code == 200:
                print("GOLD historical response data keys:", resp.json().keys())
                print("GOLD close prices:", resp.json().get("close")[-5:] if "close" in resp.json() else None)
                
            # Let's fetch historical charts for CRUDEOIL
            crude_sec_id = DhanInstrumentManager.ACTIVE_COMMODITY_FUTURES["CRUDEOIL"]["security_id"]
            payload["securityId"] = str(crude_sec_id)
            resp = await client.post(url, headers=headers, json=payload)
            print("\nCRUDEOIL historical response status:", resp.status_code)
            if resp.status_code == 200:
                print("CRUDEOIL close prices:", resp.json().get("close")[-5:] if "close" in resp.json() else None)

if __name__ == "__main__":
    asyncio.run(main())
