import asyncio
import sys
import os

# Add backend directory to path
sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

from app.api.v1.brokers.helpers import fetch_index_closing_prices
from app.api.v1.brokers.helpers import is_indian_market_open

class MockBroker:
    def __init__(self):
        self.broker_name = "DHAN"
        self.client_id = "mock_client"
        self.access_token = "mock_token"
        self.bind_ip = None

async def test():
    print(f"Is Indian Market Open? {is_indian_market_open()}")
    broker = MockBroker()
    # Test with NIFTY scrip_id 13, segment IDX_I
    # Note: Since the token is mock, this might return 0.0, 0.0 due to unauthorized API error, 
    # but we can verify it imports and runs without any syntax/import errors.
    last, prev = await fetch_index_closing_prices(broker, 13, "IDX_I", "NIFTY")
    print(f"fetch_index_closing_prices output: last={last}, prev={prev}")
    print("Test execution complete!")

if __name__ == "__main__":
    asyncio.run(test())
