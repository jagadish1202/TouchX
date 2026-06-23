import asyncio
import sys
import os

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

from app.db.session import async_session_maker
from app.db.models import Broker
from app.services.angelone_service import AngelOneService
from sqlalchemy.future import select

async def main():
    print("=== Fetching AngelOne Positions directly from API ===")
    async with async_session_maker() as session:
        result = await session.execute(select(Broker).filter(Broker.broker_name.ilike("%angel%")))
        brokers = result.scalars().all()
        
        if not brokers:
            print("No AngelOne brokers found in DB!")
            return
            
        for broker in brokers:
            print(f"Testing Broker: ID={broker.id}, ClientId={broker.client_id}, Status={broker.status}")
            if not broker.access_token:
                print("Skipping: Access token is empty!")
                continue
                
            try:
                # Call AngelOne API getPosition
                url = "https://apiconnect.angelone.in/rest/secure/angelbroking/order/v1/getPosition"
                headers = await AngelOneService._get_headers(broker.client_id, broker.access_token)
                from app.core.http_client import HttpClient
                client = HttpClient.get_client(force_ipv6=False)
                
                print("Making HTTP call to getPosition...")
                response = await client.get(url, headers=headers, timeout=10.0)
                print(f"Status Code: {response.status_code}")
                res_data = response.json()
                print("Raw response keys/structure:")
                print(f"Success/status: {res_data.get('status')}, message: {res_data.get('message')}")
                data = res_data.get("data", [])
                print(f"Number of raw positions: {len(data) if data else 0}")
                
                if data:
                    print("First raw position example:")
                    import json
                    print(json.dumps(data[0], indent=2))
                    
                    # Test mapping
                    mapped = await AngelOneService.fetch_positions(broker.client_id, broker.access_token)
                    print("First mapped position example:")
                    print(json.dumps(mapped[0], indent=2))
                    
            except Exception as e:
                import traceback
                print(f"Exception during test: {e}")
                traceback.print_exc()
            print("-" * 60)

if __name__ == "__main__":
    asyncio.run(main())
