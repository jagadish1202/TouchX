import os
import sys

# Insert backend directory to system path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import asyncio
from app.services.redis_service import RedisService

async def listen_ticks():
    print(f"Connecting to Redis at: {os.getenv('REDIS_URL', 'redis://localhost:6379/0')}")
    try:
        client = RedisService.get_client()
        # Ping the redis server to verify connection
        # pyrefly: ignore [not-async]
        pong = await client.ping()
        print(f"Redis Ping Response: {pong} (Connection Successful!)")
    except Exception as e:
        print(f"Error connecting to Redis: {e}")
        print("Please check if the Redis server is running and the REDIS_URL in .env is correct.")
        return

    print("Subscribing to 'market_data_ticks' channel. Waiting for ticks... (Press Ctrl+C to stop)")
    try:
        async for tick in RedisService.subscribe_ticks(["market_data_ticks"]):
            print(f"Received tick: {tick.get('symbol')} | LTP: {tick.get('last_price')} | Time: {tick.get('time')}")
    except asyncio.CancelledError:
        print("Subscription cancelled.")
    except Exception as e:
        print(f"Error in subscriber loop: {e}")

if __name__ == "__main__":
    # Load .env file manually
    from dotenv import load_dotenv
    load_dotenv()
    asyncio.run(listen_ticks())
