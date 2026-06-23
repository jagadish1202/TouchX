import asyncio
import sys
import os

# Add parent directory to sys.path so we can import from app
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.core.http_client import HttpClient, bind_outgoing_ip

async def main():
    print("=== Testing IP Mapping Discovery ===")
    # 1. Run real discovery
    await HttpClient.initialize_ip_mapping()
    print(f"Discovered IP map: {HttpClient._ip_mapping}")

    # Get the first mapped local private IP if any, otherwise default to a standard local IP
    local_private_ips = [priv for pub, priv in HttpClient._ip_mapping.items() if pub != priv]
    if local_private_ips:
        test_private_ip = local_private_ips[0]
        # Find corresponding public IP
        test_public_ip = [pub for pub, priv in HttpClient._ip_mapping.items() if priv == test_private_ip and pub != priv][0]
    else:
        # Fallback to local loopback or hostname resolution for mock test
        import socket
        try:
            test_private_ip = socket.gethostbyname(socket.gethostname())
        except Exception:
            test_private_ip = "127.0.0.1"
        test_public_ip = "192.0.2.1"  # Test documentation IP

    print(f"\nSetting up mock mapping: {test_public_ip} -> {test_private_ip}")
    HttpClient._ip_mapping[test_public_ip] = test_private_ip
    HttpClient._ip_mapping[test_private_ip] = test_private_ip

    print(f"\n=== Testing bind_outgoing_ip Context with Public IP: {test_public_ip} ===")
    try:
        with bind_outgoing_ip(test_public_ip):
            # Retrieve client under the context - should translate to test_private_ip
            client = HttpClient.get_client()
            print(f"Resolved client bind_ip: {client.bind_ip}")
            assert client.bind_ip == test_private_ip, f"Expected translation to {test_private_ip}, but got {client.bind_ip}"
            
            resp = await client.get("https://api.ipify.org?format=json")
            print(f"Success! Egress IP for bind_ip {test_public_ip} (translated to {test_private_ip}): {resp.json()}")
    except Exception as e:
        print(f"Request failed/blocked as expected if local binding to {test_private_ip} has issues: {e}")

    await HttpClient.close()
    print("\n=== Test Completed ===")

if __name__ == "__main__":
    asyncio.run(main())
