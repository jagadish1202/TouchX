import asyncio
import httpx
import json

async def main():
    async with httpx.AsyncClient() as client:
        try:
            resp = await client.get("http://localhost:8000/api/v1/trading/debug-upstox", timeout=5.0)
            print(f"Status Code: {resp.status_code}")
            if resp.status_code == 200:
                data = resp.json()
                print(json.dumps(data, indent=4))
            else:
                print(resp.text)
        except Exception as e:
            print(f"Connection failed: {e}")

if __name__ == "__main__":
    asyncio.run(main())
