import asyncio
import websockets
import sys

async def test_ws():
    url = "wss://touchxtrade.com/api/v1/trading/ws?token=test&broker_id=test"
    headers = [("Origin", "https://touchxtrade.com")]
    print(f"Connecting to {url} with Origin header...")
    
    # Try with extra_headers first
    try:
        async with websockets.connect(url, extra_headers=headers) as ws:
            print("Connected successfully!")
            await ws.close()
            return
    except TypeError:
        # If TypeError occurs (e.g. extra_headers not accepted or wrong format), try additional_headers
        pass
    except Exception as e:
        print(f"Connection failed: {e}", file=sys.stderr)
        return

    try:
        # Try with additional_headers
        headers_dict = {"Origin": "https://touchxtrade.com"}
        async with websockets.connect(url, additional_headers=headers_dict) as ws:
            print("Connected successfully!")
            await ws.close()
    except Exception as e:
        print(f"Connection failed: {e}", file=sys.stderr)

if __name__ == "__main__":
    asyncio.run(test_ws())
