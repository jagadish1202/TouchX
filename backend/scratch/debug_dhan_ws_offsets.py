import asyncio
import os
import sys
import struct
import json
import websockets

# Ensure backend directory is in the path
backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from app.db.session import async_session_maker
from app.db.models import Broker
from sqlalchemy import select

async def main():
    print("=== Dhan WebSocket Packet Offset Debugger ===")
    async with async_session_maker() as session:
        query = select(Broker).filter(Broker.broker_name.ilike('%dhan%'), Broker.status == 'active').limit(1)
        result = await session.execute(query)
        broker = result.scalar_one_or_none()
        
        if not broker:
            print("Error: No active Dhan broker found.")
            return

        token = broker.access_token
        client_id = broker.client_id
        print(f"Using Client ID: {client_id}")

        ws_url = f"wss://api-feed.dhan.co?version=2&token={token}&clientId={client_id}&authType=2"
        
        # Subscribe to Nifty 50 Index (SecurityId "13") or SBIN FNO
        # We can subscribe to multiple instruments
        msg = {
            "RequestCode": 17, # Quote packet
            "InstrumentCount": 2,
            "InstrumentList": [
                {"ExchangeSegment": "IDX_I", "SecurityId": "13"},  # NIFTY 50 Index
                {"ExchangeSegment": "NSE_EQ", "SecurityId": "3045"} # SBIN Equity
            ]
        }

        try:
            print("Connecting to Dhan WebSocket...")
            async with websockets.connect(ws_url) as ws:
                await ws.send(json.dumps(msg))
                print("Subscription request sent.")

                # Receive packets for 10 seconds or up to 10 quote packets
                quote_count = 0
                for _ in range(50):
                    data = await asyncio.wait_for(ws.recv(), timeout=5.0)
                    if isinstance(data, bytes) and len(data) >= 8:
                        response_code, msg_len, exch_seg, sec_id = struct.unpack_from("<B h B i", data, 0)
                        
                        if response_code in (1, 4, 8):
                            quote_count += 1
                            print(f"\n--- Packet #{quote_count} ---")
                            print(f"  Response Code: {response_code}")
                            print(f"  Message Length: {msg_len} (Actual received: {len(data)})")
                            print(f"  Exchange Segment: {exch_seg}")
                            print(f"  Security ID: {sec_id}")

                            # Print all float values at 4-byte offsets from offset 8
                            print("  Float Values:")
                            for offset in range(8, len(data) - 3, 4):
                                val = struct.unpack_from("<f", data, offset)[0]
                                print(f"    Offset {offset:2d}: {val:.2f}")

                            # Print all integer values at 4-byte offsets from offset 8
                            print("  Integer (int32) Values:")
                            for offset in range(8, len(data) - 3, 4):
                                val = struct.unpack_from("<i", data, offset)[0]
                                print(f"    Offset {offset:2d}: {val}")

                            # Print all double values at 8-byte offsets from offset 8
                            print("  Double (float64) Values:")
                            for offset in range(8, len(data) - 7, 8):
                                val = struct.unpack_from("<d", data, offset)[0]
                                print(f"    Offset {offset:2d}: {val:.2f}")

                            if quote_count >= 10:
                                break
        except Exception as e:
            print(f"Error: {e}")

if __name__ == "__main__":
    asyncio.run(main())
