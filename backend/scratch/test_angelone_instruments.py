import asyncio
import os
import sys

# Ensure backend directory is in the path
backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from app.services.angelone_instruments import AngelOneInstrumentManager

async def main():
    print("=== 🛠️ Testing AngelOne Instrument Manager ===")
    
    print("\n1. Ensuring instruments are loaded (downloading if missing/stale)...")
    await AngelOneInstrumentManager.ensure_instruments()
    print("✅ Instrument Manager initialized successfully!")
    
    # Test index resolution
    print("\n2. Testing Index Token Resolution:")
    indices = ["NIFTY", "BANKNIFTY", "FINNIFTY", "MIDCPNIFTY", "SENSEX", "BANKEX"]
    for idx in indices:
        token, lot, sym, exch = await AngelOneInstrumentManager.resolve_symbol_to_token_and_lot(idx)
        print(f"   {idx} -> Token: {token}, Lot: {lot}, Symbol: {sym}, Exchange: {exch}")

    # Test equity resolution
    print("\n3. Testing Equity Token Resolution:")
    equities = ["SBIN", "RELIANCE", "INFY", "TCS"]
    for eq in equities:
        token, lot, sym, exch = await AngelOneInstrumentManager.resolve_symbol_to_token_and_lot(eq)
        print(f"   {eq} -> Token: {token}, Lot: {lot}, Symbol: {sym}, Exchange: {exch}")

    # Test symbol parsing logic
    print("\n4. Testing Symbol Component Parsing:")
    sample_symbols = [
        "NIFTY 26JUN26 24000 CE",
        "BANKNIFTY-26JUN26-52000-PE",
        "RELIANCE 26JUN26 3100 CE",
        "NIFTY26JUN2624000CE"
    ]
    for s in sample_symbols:
        res = AngelOneInstrumentManager.parse_symbol_components(s)
        print(f"   Raw: '{s}' -> Parsed: {res}")

    # Test FNO/Option resolution
    print("\n5. Testing Option Contract Resolution:")
    option_symbol = "NIFTY 25DEC25 24000 CE"  # a hypothetical or real format
    # We will test resolution with a mock/parsed call
    token, lot, sym, exch = await AngelOneInstrumentManager.resolve_symbol_to_token_and_lot("NIFTY26JUN2624000CE")
    print(f"   'NIFTY26JUN2624000CE' resolved to -> Token: {token}, Lot: {lot}, Symbol: {sym}, Exchange: {exch}")

    # Test Expiries lookup
    print("\n6. Testing Expiries Lookup for NIFTY:")
    expiries = await AngelOneInstrumentManager.get_expiries_for_underlying("NIFTY")
    print(f"   Total expiries found for NIFTY: {len(expiries)}")
    if expiries:
        print(f"   First 5 expiries: {expiries[:5]}")
        
        # Test Option Chain construction from memory
        target_expiry = expiries[0]
        print(f"\n7. Testing Option Chain Construction from memory (Expiry: {target_expiry}):")
        oc_data = await AngelOneInstrumentManager.get_option_chain_data("NIFTY", target_expiry)
        print(f"   Total option contracts found for {target_expiry}: {len(oc_data)}")
        if oc_data:
            print(f"   Sample CE/PE entries (first 3):")
            for item in oc_data[:3]:
                print(f"     Strike: {item['strike']}, Type: {item['option_type']}, Symbol: {item['symbol']}, Token: {item['token']}")

if __name__ == "__main__":
    asyncio.run(main())
