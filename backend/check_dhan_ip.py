import asyncio
import httpx
import socket

# Force IPv6 DNS resolution for security-critical Dhan domains to route through CGNAT IPv6 bypass
_original_getaddrinfo = socket.getaddrinfo

def custom_getaddrinfo(host, port, family=0, type=0, proto=0, flags=0):
    prefer_ipv4 = True
    try:
        from app.core.config import settings
        prefer_ipv4 = getattr(settings, "PREFER_IPV4_BROKERS", True)
    except Exception:
        pass

    broker_domains = (
        "dhan.co",
        "kite.trade",
        "upstox.com",
        "angelone.in",
        "angelbroking.com",
        "aliceblueonline.com"
    )

    if any(domain in host for domain in broker_domains):
        if prefer_ipv4:
            return _original_getaddrinfo(host, port, socket.AF_INET, type, proto, flags)
        else:
            try:
                return _original_getaddrinfo(host, port, socket.AF_INET6, type, proto, flags)
            except socket.gaierror:
                print(f"[WARNING] IPv6 DNS resolution failed for {host}, falling back to IPv4")
    return _original_getaddrinfo(host, port, family, type, proto, flags)

socket.getaddrinfo = custom_getaddrinfo

from app.db.session import async_session_maker
from app.db.models import Broker
from sqlalchemy import select

async def fetch_public_ip():
    try:
        async with httpx.AsyncClient() as client:
            resp = await client.get("https://api64.ipify.org?format=json", timeout=5.0)
            if resp.status_code == 200:
                return resp.json().get("ip")
    except Exception:
        pass
    try:
        async with httpx.AsyncClient() as client:
            resp = await client.get("https://icanhazip.com", timeout=5.0)
            if resp.status_code == 200:
                return resp.text.strip()
    except Exception:
        pass
    return None

async def check_ip():
    local_ip = await fetch_public_ip()
    async with async_session_maker() as session:
        # Load your saved Dhan credentials from database
        query = select(Broker).filter(Broker.broker_name == 'Dhan').limit(1)
        result = await session.execute(query)
        broker = result.scalar_one_or_none()
        
        if not broker:
            print("Error: No Dhan broker registered in the database.")
            if local_ip:
                print(f"Auto-detected Local Public IP: {local_ip}")
            return
        
        headers = {
            "access-token": broker.access_token,
            "Accept": "application/json",
            "Content-Type": "application/json"
        }
        
        try:
            response = httpx.get("https://api.dhan.co/v2/ip/getIP", headers=headers)
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list):
                    print("\n=== Dhan IP Status Details (List Response) ===")
                    print(f"Raw Response: {data}")
                    if local_ip:
                        print(f"Auto-detected Local Public IP: {local_ip}")
                    print("==============================================\n")
                elif isinstance(data, dict):
                    print("\n=== Dhan IP Status Details ===")
                    print(f"Detected IP:      {data.get('detectedIP')}")
                    print(f"Primary IP:       {data.get('primaryIP')}")
                    print(f"Secondary IP:     {data.get('secondaryIP')}")
                    print(f"Match Status:     {data.get('ipMatchStatus')}")
                    print(f"Orders Allowed?:  {data.get('ordersAllowed')}")
                    if local_ip:
                        print(f"Auto-detected Local Public IP: {local_ip}")
                    print("==============================\n")
                else:
                    print(f"Unexpected response format: {data}")
                    if local_ip:
                        print(f"Auto-detected Local Public IP: {local_ip}")
            else:
                print(f"Error {response.status_code}: {response.text}")
                if local_ip:
                    print(f"Auto-detected Local Public IP: {local_ip}")
        except Exception as e:
            print(f"Failed to connect to Dhan API: {e}")
            if local_ip:
                print(f"Auto-detected Local Public IP: {local_ip}")

if __name__ == "__main__":
    asyncio.run(check_ip())
