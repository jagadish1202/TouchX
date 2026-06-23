import asyncio
from app.services.dhan_service import DhanService

async def main():
    print("Testing Dhan security ID resolution for weekly option conflicts...")
    
    # Resolve first expiry
    id_1 = await DhanService.resolve_dhan_security_id(
        symbol="NIFTY-Jul2026-24050-CE",
        access_token="mock_token",
        client_id="mock_client",
        expiry_date_str="2026-07-21"
    )
    
    # Resolve second expiry
    id_2 = await DhanService.resolve_dhan_security_id(
        symbol="NIFTY-Jul2026-24050-CE",
        access_token="mock_token",
        client_id="mock_client",
        expiry_date_str="2026-07-28"
    )
    
    print(f"Resolved for 2026-07-21: {id_1} (Expected: 57342)")
    print(f"Resolved for 2026-07-28: {id_2} (Expected: 63941)")
    
    if id_1 == "57342" and id_2 == "63941":
        print("SUCCESS: Resolution resolved correct unique security IDs!")
    else:
        print("FAIL: Conflict resolution failed!")

if __name__ == "__main__":
    asyncio.run(main())
