import asyncio
import httpx
import socket
import sys
import os

# Add parent directory to sys.path so we can import from app
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

# Force IPv6 DNS resolution for security-critical Dhan domains
_original_getaddrinfo = socket.getaddrinfo

def custom_getaddrinfo(host, port, family=0, type=0, proto=0, flags=0):
    if host in ("api.dhan.co", "api-feed.dhan.co"):
        try:
            return _original_getaddrinfo(host, port, socket.AF_INET6, type, proto, flags)
        except socket.gaierror:
            pass
    return _original_getaddrinfo(host, port, family, type, proto, flags)

socket.getaddrinfo = custom_getaddrinfo

from app.db.session import async_session_maker
from app.db.models import Broker
from sqlalchemy import select

async def main():
    async with async_session_maker() as session:
        # Load Dhan credentials from database
        query = select(Broker).filter(Broker.broker_name == 'Dhan').limit(1)
        result = await session.execute(query)
        broker = result.scalar_one_or_none()
        
        if not broker:
            print("Error: No Dhan broker registered in the database.")
            return

        headers = {
            "access-token": broker.access_token,
            "Accept": "application/json",
            "Content-Type": "application/json"
        }

        target_local_ip = "172.31.0.50"
        print(f"Creating httpx.AsyncClient explicitly bound to local IP: {target_local_ip}")
        
        try:
            transport = httpx.AsyncHTTPTransport(local_address=target_local_ip)
            async with httpx.AsyncClient(transport=transport, timeout=10.0) as client:
                
                print("\n1. Querying /v2/ip/getIP ...")
                resp_ip = await client.get("https://api.dhan.co/v2/ip/getIP", headers=headers)
                print(f"Status Code: {resp_ip.status_code}")
                try:
                    print("Response JSON:", resp_ip.json())
                except Exception:
                    print("Response Text:", resp_ip.text)

                print("\n2. Querying /v2/fundlimit ...")
                resp_funds = await client.get("https://api.dhan.co/v2/fundlimit", headers=headers)
                print(f"Status Code: {resp_funds.status_code}")
                try:
                    print("Response JSON:", resp_funds.json())
                except Exception:
                    print("Response Text:", resp_funds.text)

        except Exception as e:
            print(f"Connection/request failed: {e}")

if __name__ == "__main__":
    asyncio.run(main())
