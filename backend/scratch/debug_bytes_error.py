import asyncio
import traceback
import sys

async def main():
    try:
        import httpx
        print("HTTPX version:", httpx.__version__)
        
        # Test 1: binding to "::"
        print("Testing transport with local_address='::'")
        transport = httpx.AsyncHTTPTransport(local_address="::")
        async with httpx.AsyncClient(transport=transport) as client:
            resp = await client.get("https://api.dhan.co/v2/ip/getIP", timeout=5.0)
            print("Test 1 success, status:", resp.status_code)
    except Exception as e:
        print("Test 1 failed:")
        traceback.print_exc()

    try:
        # Test 2: binding to a specific IP if available
        # Let's test custom_getaddrinfo
        print("\nTesting socket.getaddrinfo override")
        import socket
        print("Original getaddrinfo output:")
        print(socket.getaddrinfo("api.dhan.co", 443))
    except Exception as e:
        print("getaddrinfo failed:")
        traceback.print_exc()

    try:
        # Test 3: Option Chain direct call with Dhan credentials
        print("\nTesting Option Chain direct call")
        from app.db.session import async_session_maker
        from app.db.models import Broker
        from sqlalchemy import select
        from app.core.http_client import HttpClient, bind_outgoing_ip
        import time

        async with async_session_maker() as session:
            query = select(Broker).filter(Broker.broker_name.ilike('%dhan%')).limit(1)
            result = await session.execute(query)
            broker = result.scalar_one_or_none()
            if not broker:
                print("No Dhan broker registered in DB. Cannot test Dhan API.")
                return

            print("Found broker. bind_ip:", broker.bind_ip)
            url = "https://api.dhan.co/v2/optionchain"
            headers = {
                "access-token": broker.access_token,
                "client-id": broker.client_id,
                "Accept": "application/json",
                "Content-Type": "application/json",
            }
            payload = {
                "UnderlyingScrip": 13,
                "UnderlyingSeg": "IDX_I",
                "Expiry": "2026-06-30",
            }
            with bind_outgoing_ip(broker.bind_ip):
                client = HttpClient.get_client(force_ipv6=True)
                response = await client.post(url, headers=headers, json=payload, timeout=10.0)
                print("Response:", response.status_code, response.text)
    except Exception as e:
        print("Option Chain test failed:")
        traceback.print_exc()

if __name__ == "__main__":
    sys.path.append("c:/Projects/Touchx-React-Main/backend")
    asyncio.run(main())
