import asyncio
import os
import sys

# Ensure backend directory is in the path
backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from app.db.session import async_session_maker
from app.db.models import Broker
from app.services.upstox_service import UpstoxService
from sqlalchemy.future import select

async def main():
    async with async_session_maker() as db:
        # Find active Upstox broker
        stmt = select(Broker).filter(Broker.broker_name.in_(["Upstox", "UPSTOX"]), Broker.status == "active")
        res = await db.execute(stmt)
        broker = res.scalars().first()
        
        if not broker:
            print("❌ No active Upstox broker found in the database!")
            return

        print(f"✅ Found active Upstox broker: {broker.client_id}")
        access_token = broker.access_token

        print("\n--- 📈 Fetching Expiries for NIFTY ---")
        exp_res = None
        try:
            exp_res = await UpstoxService.fetch_option_chain_expiries(
                underlying_symbol="NIFTY",
                access_token=access_token
            )
            print(f"Expiries Result: {exp_res}")
        except Exception as e:
            print(f"❌ Error fetching expiries: {e}")

        if exp_res and exp_res.get("success") and exp_res.get("data"):
            first_expiry = exp_res["data"][0]
            print(f"\n--- 📈 Fetching Option Chain for NIFTY, Expiry: {first_expiry} ---")
            try:
                chain_res = await UpstoxService.fetch_option_chain(
                    underlying_symbol="NIFTY",
                    expiry=first_expiry,
                    access_token=access_token
                )
                print(f"Option Chain Result (first 2 entries):")
                if chain_res.get("success") and "data" in chain_res:
                    oc = chain_res["data"].get("oc", [])
                    print(f"  Underlying Spot: {chain_res['data'].get('underlying_value')}")
                    print(f"  Total strikes: {len(oc)}")
                    for entry in oc[:2]:
                        print(f"    Strike: {entry.get('strike_price')}")
                        print(f"      Call: {entry.get('ce')}")
                        print(f"      Put: {entry.get('pe')}")
                else:
                    print(f"  Failed: {chain_res}")
            except Exception as e:
                print(f"❌ Error fetching option chain: {e}")

if __name__ == "__main__":
    asyncio.run(main())
