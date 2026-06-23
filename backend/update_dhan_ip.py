import asyncio
import httpx
import sys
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

async def update_ip(ip_flag="PRIMARY", custom_ip=None, use_post=False):
    async with async_session_maker() as session:
        # Load Dhan credentials from the database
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
        
        # 1. Fetch current status
        # 1. Fetch current status (non-blocking)
        detected_ip = None
        primary_ip = None
        secondary_ip = None
        match_status = None
        orders_allowed = None
        
        try:
            response = httpx.get("https://api.dhan.co/v2/ip/getIP", headers=headers)
            if response.status_code != 200:
                print(f"Warning: Error fetching current IP details: {response.status_code} - {response.text}")
            else:
                data = response.json()
                if isinstance(data, list):
                    print("\n=== Current Dhan IP Status (List Response) ===")
                    print(f"Raw Response: {data}")
                    print("==============================================\n")
                    if len(data) > 0 and isinstance(data[0], dict):
                        first_item = data[0]
                        detected_ip = first_item.get('detectedIP')
                        primary_ip = first_item.get('primaryIP')
                        secondary_ip = first_item.get('secondaryIP')
                        match_status = first_item.get('ipMatchStatus')
                        orders_allowed = first_item.get('ordersAllowed')
                elif isinstance(data, dict):
                    detected_ip = data.get('detectedIP')
                    primary_ip = data.get('primaryIP')
                    secondary_ip = data.get('secondaryIP')
                    match_status = data.get('ipMatchStatus')
                    orders_allowed = data.get('ordersAllowed')
                    
                    print("\n=== Current Dhan IP Status ===")
                    print(f"Detected IP:      {detected_ip}")
                    print(f"Primary IP:       {primary_ip}")
                    print(f"Secondary IP:     {secondary_ip}")
                    print(f"Match Status:     {match_status}")
                    print(f"Orders Allowed?:  {orders_allowed}")
                    print("==============================\n")
                else:
                    print(f"Warning: Unexpected response format from getIP: {data}")
            
        except Exception as e:
            print(f"Warning: Failed to fetch Dhan IP status: {e}")

        target_ip = custom_ip or detected_ip
        if not target_ip:
            print("Auto-fetching local public IP address...")
            target_ip = await fetch_public_ip()
            
        if not target_ip:
            print("Error: No IP to whitelist. Please specify one using --ip=YOUR_IP")
            return

        print(f"Attempting to update {ip_flag} IP to: {target_ip}")
        payload = {
            "dhanClientId": broker.client_id,
            "ip": target_ip,
            "ipFlag": ip_flag
        }
        
        # If use_post is specified or if no IP is currently set for that flag,
        # we might want to try POST /v2/ip/setIP. Otherwise, PUT /v2/ip/modifyIP.
        method = "POST" if use_post else "PUT"
        endpoint = "setIP" if use_post else "modifyIP"
        url = f"https://api.dhan.co/v2/ip/{endpoint}"
        
        print(f"Sending {method} request to {url}...")
        try:
            if method == "POST":
                resp = httpx.post(url, headers=headers, json=payload)
            else:
                resp = httpx.put(url, headers=headers, json=payload)
                
            print(f"Response Status Code: {resp.status_code}")
            try:
                resp_data = resp.json()
                print("Response JSON:")
                import pprint
                pprint.pprint(resp_data)
            except Exception:
                print(f"Response Text: {resp.text}")
                
        except Exception as e:
            print(f"Failed to execute IP update: {e}")

if __name__ == "__main__":
    ip_flag = "PRIMARY"
    custom_ip = None
    use_post = False
    
    # Simple CLI argument parsing
    args = sys.argv[1:]
    if "--secondary" in args:
        ip_flag = "SECONDARY"
    if "--post" in args:
        use_post = True
    for arg in args:
        if arg.startswith("--ip="):
            custom_ip = arg.split("=", 1)[1]
            
    asyncio.run(update_ip(ip_flag=ip_flag, custom_ip=custom_ip, use_post=use_post))
