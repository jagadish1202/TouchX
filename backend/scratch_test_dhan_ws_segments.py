import asyncio
import websockets
import json
from app.db.session import async_session_maker
from app.db.models import Broker, DhanInstrument
from sqlalchemy import select

async def test_dhan():
    async with async_session_maker() as session:
        res_broker = await session.execute(select(Broker).filter(Broker.broker_name == 'Dhan', Broker.status == 'active').limit(1))
        broker = res_broker.scalar()
        if not broker:
            print("No active Dhan broker found")
            return
            
        token = broker.access_token
        client_id = broker.client_id
        
        # Dhan WS feed URL
        ws_url = f"wss://api-feed.dhan.co?version=2&token={token}&clientId={client_id}&authType=2"
        
        # Get a couple of MCX option security IDs to test subscription
        q = select(DhanInstrument).filter(
            DhanInstrument.symbol_name == "CRUDEOIL",
            DhanInstrument.instrument_type == "OPTFUT"
        ).limit(3)
        res_inst = await session.execute(q)
        instruments = res_inst.scalars().all()
        
        print(f"Connecting directly to Dhan WebSocket: {ws_url}...")
        async with websockets.connect(ws_url) as ws:
            print("Connected!")
            
            # We want to see which one works by subscribing to different IDs under only COMM or only FO
            # 520702 is CrudeOil Fut
            # Let's subscribe to CrudeOil Fut under MCX_COMM (we expect this to work)
            # Let's subscribe to first option (inst[0]) under MCX_COMM (and see if it fails)
            # Let's subscribe to second option (inst[1]) under MCX_FO (we expect this to work)
            # Let's subscribe to third option (inst[2]) under both/none to compare.
            subs = [
                {"segment": "MCX_COMM", "id": "520702", "name": "CrudeOil Fut (COMM)"},
            ]
            
            if len(instruments) > 0:
                subs.append({"segment": "MCX_COMM", "id": instruments[0].security_id, "name": f"{instruments[0].trading_symbol} (COMM ONLY)"})
            if len(instruments) > 1:
                subs.append({"segment": "MCX_FO", "id": instruments[1].security_id, "name": f"{instruments[1].trading_symbol} (FO ONLY)"})
            if len(instruments) > 2:
                subs.append({"segment": "MCX_COMM", "id": instruments[2].security_id, "name": f"{instruments[2].trading_symbol} (COMM)"})
                subs.append({"segment": "MCX_FO", "id": instruments[2].security_id, "name": f"{instruments[2].trading_symbol} (FO)"})
            
            for s in subs:
                sub_msg = {
                    "RequestCode": 17, # Quote Mode
                    "InstrumentCount": 1,
                    "InstrumentList": [
                        {
                            "ExchangeSegment": s["segment"],
                            "SecurityId": s["id"]
                        }
                    ]
                }
                await ws.send(json.dumps(sub_msg))
                print(f"Subscribed to {s['name']} (ID: {s['id']}) under segment: {s['segment']}")
                
            # Listen to messages for 10 seconds and decode
            print("\nListening for messages...")
            try:
                for _ in range(30):
                    msg = await asyncio.wait_for(ws.recv(), timeout=5.0)
                    if isinstance(msg, bytes):
                        if len(msg) >= 8:
                            response_code = msg[0]
                            exchange_code = msg[3]
                            sec_id = int.from_bytes(msg[4:8], byteorder='little')
                            last_price = 0.0
                            if response_code in (2, 4, 8) and len(msg) >= 12:
                                import struct
                                last_price = struct.unpack('<f', msg[8:12])[0]
                            # Exchange code: 5 is MCX (MCX_COMM or MCX_FO)
                            print(f"Received tick: SecID: {sec_id} | Code: {response_code} | ExchCode: {exchange_code} | Price: {last_price}")
                    else:
                        print(f"Received text msg: {msg}")
            except asyncio.TimeoutError:
                print("No message received for 5 seconds (timeout)")

if __name__ == "__main__":
    asyncio.run(test_dhan())
