import asyncio
import websockets
import json
from app.db.session import async_session_maker
from app.db.models import User, Broker, DhanInstrument
from sqlalchemy import select
from app.core.security import create_access_token

async def test_ws():
    async with async_session_maker() as session:
        res_broker = await session.execute(select(Broker).filter(Broker.broker_name == 'Dhan', Broker.status == 'active').limit(1))
        broker = res_broker.scalar()
        
        res_user = await session.execute(select(User).filter(User.id == broker.user_id).limit(1))
        user = res_user.scalar()
        
        token = create_access_token(user.id)
        
        # Get a couple of MCX option security IDs to test subscription
        q = select(DhanInstrument).filter(
            DhanInstrument.symbol_name == "CRUDEOIL",
            DhanInstrument.instrument_type == "OPTFUT"
        ).limit(3)
        res_inst = await session.execute(q)
        instruments = res_inst.scalars().all()
        
        ws_url = f"ws://localhost:8000/api/v1/trading/ws?token={token}&broker_id={broker.id}"
        print(f"Connecting to {ws_url}...")
        
        async with websockets.connect(ws_url, origin="http://localhost:5173") as ws:
            print("Connected to backend WS gateway!")
            
            # Send subscription payload
            inst_list = []
            # Add Nifty Index
            inst_list.append({
                "ExchangeSegment": "NSE",
                "SecurityId": "13",
                "Symbol": "NIFTY"
            })
            
            # Add open MCX Crudeoil options from the DB query
            for inst in instruments:
                inst_list.append({
                    "ExchangeSegment": "MCX",
                    "SecurityId": str(inst.security_id),
                    "Symbol": inst.trading_symbol
                })
            
            sub_msg = {
                "RequestCode": 17,
                "InstrumentCount": len(inst_list),
                "InstrumentList": inst_list
            }
            
            await ws.send(json.dumps(sub_msg))
            print("Sent subscription request!")
            
            # Listen to messages continuously
            print("Listening for real-time messages (press Ctrl+C to stop)...")
            while True:
                try:
                    msg = await ws.recv()
                    parsed = json.loads(msg)
                    print(f"Received msg: {parsed}")
                except websockets.ConnectionClosed:
                    print("Connection closed by server")
                    break
                except Exception as e:
                    print(f"Error receiving message: {e}")
                    break

if __name__ == "__main__":
    asyncio.run(test_ws())
