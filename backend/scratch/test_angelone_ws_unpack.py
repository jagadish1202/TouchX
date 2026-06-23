import asyncio
import struct
import os
import sys

# Ensure backend directory is in the path
backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from app.services.market_data_service import MarketDataService

async def test_ltp_unpack():
    print("\n--- Testing LTP Packet Unpacking ---")
    # subscription_mode (1B), exch_type (1B), token (25s), seq (8q), ts (8q), ltp_paise (8q)
    # Total = 1 + 1 + 25 + 8 + 8 + 8 = 51 bytes
    sub_mode = 1
    exch_type = 1
    token = b"14366".ljust(25, b"\x00")
    seq = 10001
    ts = 1680000000
    ltp_paise = 345675  # 3456.75 Rs
    
    packet = struct.pack("<BB25sqqq", sub_mode, exch_type, token, seq, ts, ltp_paise)
    print(f"Packed LTP Packet: {len(packet)} bytes")
    
    # We will temporarily mock FeedHandlerService.handle_tick to capture the unpacked tick
    from app.services.feed_handler_service import FeedHandlerService
    captured_ticks = []
    original_handle_tick = FeedHandlerService.handle_tick
    FeedHandlerService.handle_tick = lambda tick: captured_ticks.append(tick)
    
    try:
        await MarketDataService.process_angelone_message(packet)
        if captured_ticks:
            tick = captured_ticks[0]
            print("Unpacked LTP Tick Success!")
            print(f"  Security ID: {tick.get('securityId')}")
            print(f"  Exchange: {tick.get('exchange')}")
            print(f"  Last Price: {tick.get('last_price')}")
            assert tick.get('securityId') == "14366"
            assert tick.get('last_price') == 3456.75
        else:
            print("❌ Failed: LTP Tick not captured!")
    finally:
        FeedHandlerService.handle_tick = original_handle_tick

async def test_quote_unpack():
    print("\n--- Testing Quote Packet Unpacking ---")
    # subscription_mode (1B), exch_type (1B), token (25s), seq (8q), ts (8q), ltp_paise (8q)
    # ltq (8q), avg_paise (8q), vol (8q), tbq (8q), tsq (8q), open_paise (8d), high_paise (8d), low_paise (8q), close_paise (8q)
    # Total = 123 bytes
    sub_mode = 2
    exch_type = 2
    token = b"99926000".ljust(25, b"\x00")
    seq = 20002
    ts = 1680000010
    ltp_paise = 2450050  # 24500.50
    ltq = 100
    avg_paise = 2450000
    vol = 150000
    tbq = 4000
    tsq = 3500
    open_paise = 24450.0  # double (d) - note: double in SmartAPI v2 might be in paise or Rs?
    high_paise = 24600.0  # double (d)
    # wait, the unpack format packs them as d, and we divide by 100 in process_angelone_message!
    # Ah! If process_angelone_message does open_price = open_paise / 100.0, then open_paise must be packed in paise, e.g., 2445000.0!
    # Let's check: open_price = open_paise / 100.0 -> so open_paise is double in paise, yes.
    open_paise = 2445000
    high_paise = 2460000
    low_paise = 2440000   # q (long long) in paise
    close_paise = 2442000 # q (long long) in paise
    
    packet = struct.pack("<BB25sqqqqqqqqddqq", 
                         sub_mode, exch_type, token, seq, ts, ltp_paise, 
                         ltq, avg_paise, vol, tbq, tsq, open_paise, high_paise, 
                         low_paise, close_paise)
    print(f"Packed Quote Packet: {len(packet)} bytes")
    
    from app.services.feed_handler_service import FeedHandlerService
    captured_ticks = []
    original_handle_tick = FeedHandlerService.handle_tick
    FeedHandlerService.handle_tick = lambda tick: captured_ticks.append(tick)
    
    try:
        await MarketDataService.process_angelone_message(packet)
        if captured_ticks:
            tick = captured_ticks[0]
            print("Unpacked Quote Tick Success!")
            print(f"  Security ID: {tick.get('securityId')}")
            print(f"  Exchange: {tick.get('exchange')}")
            print(f"  Last Price: {tick.get('last_price')}")
            print(f"  OHLC: {tick.get('ohlc')}")
            assert tick.get('securityId') == "99926000"
            assert tick.get('last_price') == 24500.50
            assert tick.get('ohlc') == {
                "open": 24450.0,
                "high": 24600.0,
                "low": 24400.0,
                "close": 24420.0
            }
        else:
            print("❌ Failed: Quote Tick not captured!")
    finally:
        FeedHandlerService.handle_tick = original_handle_tick

async def main():
    print("=== 🛠️ Testing AngelOne WebSocket Binary Tick Unpacker ===")
    await test_ltp_unpack()
    await test_quote_unpack()

if __name__ == "__main__":
    asyncio.run(main())
