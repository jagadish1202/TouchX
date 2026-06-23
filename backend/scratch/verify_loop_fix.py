import sys
import os
import asyncio
import httpx

# Add app paths
sys.path.append(os.path.join(os.path.dirname(os.path.dirname(__file__)), "app"))
sys.path.append(os.path.dirname(os.path.dirname(__file__)))

from app.core.http_client import HttpClient

async def run_in_loop(loop_name: str):
    print(f"[{loop_name}] Getting HTTP client...")
    client = HttpClient.get_client(force_ipv6=True)
    # Check that client structure is resolved
    print(f"[{loop_name}] Client resolved successfully: {type(client)}")
    print(f"[{loop_name}] Active loop in HttpClient: {HttpClient._loop}")
    
    # Try requesting a mock endpoint or resolving host
    # Using httpbin.org to check connection
    try:
        # We can just check that request method can be called without instant loop mismatch crash
        # (Usually creating request/transport checks active loop)
        print(f"[{loop_name}] Attempting mock request/call check...")
        # Since we might not have internet/IPv6 working, we handle connection exceptions gracefully.
        # The key is to verify no RuntimeError: "Timeout context manager should be used inside a task" is raised.
        # We can test with a short timeout.
        response = await client.get("https://httpbin.org/get", timeout=1.0)
        print(f"[{loop_name}] Success, status: {response.status_code}")
    except (httpx.ConnectError, httpx.ConnectTimeout, httpx.NetworkError) as ne:
        print(f"[{loop_name}] Network issue (expected if offline/no IPv6 route), but no event loop mismatch: {ne}")
    except RuntimeError as re:
        print(f"[{loop_name}] CRITICAL: RuntimeError occurred: {re}")
        raise re
    except Exception as e:
        print(f"[{loop_name}] Other exception (fine as long as not loop RuntimeError): {type(e).__name__}: {e}")

async def test_main():
    print("--- Starting loop 1 test ---")
    await run_in_loop("Loop 1")
    
    print("\n--- Starting loop 2 test ---")
    # Spin up another loop completely
    new_loop = asyncio.new_event_loop()
    try:
        new_loop.run_until_complete(run_in_loop("Loop 2"))
    finally:
        new_loop.close()

if __name__ == "__main__":
    asyncio.run(test_main())
