import asyncio
from app.db.session import async_session_maker
from app.db.models import Broker
from app.services.upstox_service import UpstoxService

async def main():
    async with async_session_maker() as session:
        from sqlalchemy import select
        result = await session.execute(
            select(Broker).filter(Broker.broker_name == "Upstox", Broker.status == "active")
        )
        broker = result.scalars().first()
        if not broker:
            print("No active Upstox broker found!")
            return
            
        access_token = broker.access_token
        
        # 1. Fetch expiries
        exp_res = await UpstoxService.fetch_option_chain_expiries("NIFTY", access_token)
        print(f"Expiries Result success: {exp_res.get('success')}")
        if not exp_res.get("success"):
            print(f"Expiries Error: {exp_res.get('message')}")
            return
            
        expiries = exp_res.get("data", [])
        print(f"Expiries found: {expiries[:5]}")
        if not expiries:
            print("No expiries found!")
            return
            
        # 2. Fetch option chain for first expiry
        target_expiry = expiries[0]
        print(f"\nFetching option chain for expiry: {target_expiry}...")
        oc_res = await UpstoxService.fetch_option_chain("NIFTY", target_expiry, access_token)
        print(f"Option Chain Result success: {oc_res.get('success')}")
        if not oc_res.get("success"):
            print(f"Option Chain Error: {oc_res.get('message')}")
            return
            
        data = oc_res.get("data", {})
        print(f"Underlying value: {data.get('underlying_value')}")
        oc = data.get("oc", [])
        print(f"Option chain rows: {len(oc)}")
        if oc:
            print("First row CE:")
            print(oc[0].get("ce"))
            print("First row PE:")
            print(oc[0].get("pe"))

if __name__ == "__main__":
    asyncio.run(main())
