import asyncio
import httpx
import logging
import sys
import os

# Set up paths so we can import app modules
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.core.http_client import HttpClient

# Configure logging to show the fallback warning
logging.basicConfig(level=logging.INFO)

async def test_fallback():
    print("Initializing test request to Dhan API...")
    client = HttpClient.get_client(force_ipv6=True)
    
    # We call a simple endpoint. Since we don't pass valid headers/tokens,
    # it should return a 401 Unauthorized (which is a valid HTTP response).
    # But it should NOT throw a getaddrinfo/connection error.
    url = "https://api.dhan.co/v2/orders"
    
    try:
        print(f"Making GET request to {url} (forcing IPv6 first)...")
        response = await client.get(url, timeout=5.0)
        print(f"SUCCESS: Received response from server!")
        print(f"Status Code: {response.status_code}")
        print(f"Response Content: {response.text[:200]}")
    except Exception as e:
        print(f"FAILED: Connection failed completely: {e}")

if __name__ == "__main__":
    asyncio.run(test_fallback())
