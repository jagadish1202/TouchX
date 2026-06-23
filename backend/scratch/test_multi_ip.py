import asyncio
import socket
import sys
import os

# Add parent directory to sys.path so we can import from app
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.core.http_client import HttpClient, bind_outgoing_ip

async def test_ip_binding():
    # 1. Get all local IPv4 addresses
    hostname = socket.gethostname()
    try:
        _, _, ip_list = socket.gethostbyname_ex(hostname)
    except Exception as e:
        print(f"Error getting local IPs: {e}")
        ip_list = []

    # Filter out localhost/loopback
    local_ips = [ip for ip in ip_list if not ip.startswith("127.")]
    print(f"Detected local IPv4 addresses: {local_ips}")

    # 2. Test without binding (Default)
    print("\n--- Testing Default Egress (No Binding) ---")
    try:
        client = HttpClient.get_client()
        resp = await client.get("https://api.ipify.org?format=json")
        print(f"Default Egress Public IP: {resp.json()}")
    except Exception as e:
        print(f"Default Egress request failed: {e}")

    # 3. Test with binding for each local IP
    for ip in local_ips:
        print(f"\n--- Testing Egress with bind_ip = {ip} ---")
        try:
            with bind_outgoing_ip(ip):
                # Retrieve client under the context
                client = HttpClient.get_client()
                resp = await client.get("https://api.ipify.org?format=json")
                print(f"Success! Egress IP for bind_ip {ip}: {resp.json()}")
        except Exception as e:
            print(f"Request failed when binding to {ip}: {e}")

    # 4. Test with a fake/non-existent local IP to verify error handling
    fake_ip = "192.168.254.254"
    if fake_ip not in local_ips:
        print(f"\n--- Testing Egress with Fake/Non-bindable IP = {fake_ip} (Expected to fail/warn) ---")
        try:
            with bind_outgoing_ip(fake_ip):
                client = HttpClient.get_client()
                resp = await client.get("https://api.ipify.org?format=json")
                print(f"Result (should fail/fallback depending on OS/routing): {resp.json()}")
        except Exception as e:
            print(f"As expected, request failed or raised error: {e}")

    # Close HTTP Client connections
    await HttpClient.close()

if __name__ == "__main__":
    asyncio.run(test_ip_binding())
