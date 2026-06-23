import asyncio
import json
import httpx
from app.db.session import async_session_maker
from app.db.models import Broker
from sqlalchemy import select
from app.services.broker_gateway import BrokerGateway

async def test_endpoints():
    async with async_session_maker() as session:
        # Load your saved Dhan credentials from database
        query = select(Broker).filter(Broker.broker_name == 'Dhan').limit(1)
        result = await session.execute(query)
        broker = result.scalar_one_or_none()
        
        if not broker:
            print("Error: No Dhan broker registered in the database.")
            return
        
        broker_name = broker.broker_name.upper()
        client_id = broker.client_id
        token = broker.access_token or ""
        
        print("\n==============================================")
        print(f"Checking Dhan Integrations for Client: {client_id}")
        print("==============================================\n")
        
        # 1. Validate Session
        print("[1/5] Checking session validation...")
        try:
            valid = await BrokerGateway.validate_session(broker_name, client_id, token)
            print(f"      Result: Session Valid = {valid}\n")
            if not valid:
                print("      WARNING: Session is invalid or expired. Re-authenticate or generate a new token.")
                return
        except Exception as e:
            print(f"      Error: {e}\n")
            return
            
        # 2. Fetch Funds (Limits)
        print("[2/5] Fetching live funds...")
        try:
            funds = await BrokerGateway.fetch_funds(broker_name, client_id, token)
            print(f"      Cash Available:    Rs. {funds.get('cash', 0.0)}")
            print(f"      Collateral Amount: Rs. {funds.get('collateral', 0.0)}")
            print(f"      Utilised Amount:   Rs. {funds.get('utilised', 0.0)}")
            print(f"      Available Margin:  Rs. {funds.get('available', 0.0)}\n")
        except Exception as e:
            print(f"      Error: {e}\n")
            
        # 3. Fetch Positions
        print("[3/5] Fetching live positions...")
        try:
            positions = await BrokerGateway.fetch_positions(broker_name, client_id, token)
            print(f"      Total Active Positions: {len(positions)}")
            for idx, pos in enumerate(positions, 1):
                print(f"      {idx}. {pos.get('symbol')} ({pos.get('exchange')}) | Qty: {pos.get('qty')} | Avg Price: Rs. {pos.get('avg_price')} | Live Price: Rs. {pos.get('current_price')} | PnL: Rs. {pos.get('pnl')}")
            print()
        except Exception as e:
            print(f"      Error: {e}\n")
            
        # 4. Fetch Holdings
        print("[4/5] Fetching live holdings...")
        try:
            # Let's perform a direct check to see response details for holdings 500 error
            client = httpx.AsyncClient()
            url = "https://api.dhan.co/v2/holdings"
            headers = {
                "access-token": token,
                "Accept": "application/json",
                "Content-Type": "application/json"
            }
            resp = await client.get(url, headers=headers, timeout=10.0)
            print(f"      Holdings API Status: {resp.status_code}")
            print(f"      Holdings API Body:   {resp.text}")
            
            holdings = await BrokerGateway.fetch_holdings(broker_name, client_id, token)
            print(f"      Total Holdings: {len(holdings)}")
            for idx, hold in enumerate(holdings, 1):
                print(f"      {idx}. {hold.get('symbol')} ({hold.get('exchange')}) | Qty: {hold.get('qty')} | Avg Cost: Rs. {hold.get('avg_price')} | Live Price: Rs. {hold.get('current_price')} | PnL: Rs. {hold.get('pnl')}")
            print()
        except Exception as e:
            print(f"      Error: {e}\n")
            
        # 5. Fetch Orders
        print("[5/5] Fetching live orders (Order Book)...")
        try:
            orders = await BrokerGateway.fetch_orders(broker_name, client_id, token)
            print(f"      Total Orders: {len(orders)}")
            for idx, order in enumerate(orders, 1):
                print(f"      {idx}. Order ID: {order.get('id')} | {order.get('symbol')} | {order.get('type')} | Qty: {order.get('qty')} | Price: ₹{order.get('price')} | Status: {order.get('status')} | Time: {order.get('time')}")
            print()
        except Exception as e:
            print(f"      Error: {e}\n")

if __name__ == "__main__":
    asyncio.run(test_endpoints())
