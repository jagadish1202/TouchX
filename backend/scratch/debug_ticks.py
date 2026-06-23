import asyncio
from app.services.feed_handler_service import InMemoryTickStore
from app.services.market_data_service import MarketDataService

async def main():
    print("Checking active security IDs in MarketDataService:")
    print(f"Active IDs: {list(MarketDataService._active_security_ids)}")
    print(f"Active Symbols Map keys: {list(MarketDataService._active_symbols_map.keys())}")
    
    print("\nChecking InMemoryTickStore keys:")
    keys_to_check = [
        "NSE_INDEX|Nifty 50",
        "NSE_INDEX:Nifty 50",
        "NIFTY",
        "NIFTY 50",
        "NSE_INDEX|Nifty Bank",
        "BANKNIFTY"
    ]
    for key in keys_to_check:
        tick = InMemoryTickStore.get(key)
        print(f"Key: '{key}' -> Cached Tick: {tick}")

if __name__ == "__main__":
    asyncio.run(main())
