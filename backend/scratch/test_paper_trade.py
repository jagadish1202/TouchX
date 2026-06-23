import asyncio
import os
import sys

# Add backend directory to path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.services.paper_trading_service import PaperTradingService, INITIAL_CAPITAL
from datetime import datetime, timezone, timedelta

async def test_verification():
    print("=== Testing Paper Trading Service Updates ===")
    
    # 1. Prepare payload
    user_id = "test_user_verify_123"
    
    # Clear any previous test state
    if user_id in PaperTradingService.user_paper_orders:
        del PaperTradingService.user_paper_orders[user_id]
    if user_id in PaperTradingService.user_paper_positions:
        del PaperTradingService.user_paper_positions[user_id]
    if user_id in PaperTradingService.user_paper_funds:
        del PaperTradingService.user_paper_funds[user_id]
        
    payload = {
        "symbol": "BANKNIFTY 28-JUL-26 57700 CE",
        "side": "BUY",
        "qty": 30,
        "price": 856.95,
        "order_type": "LIMIT",
        "sl": 0.0,
        "target": 0.0,
        "tsl": 0.0,
        "is_rat": False,
        "product_type": "MARGIN"
    }
    
    # Mock database session
    class MockDb:
        async def execute(self, *args, **kwargs):
            class MockResult:
                def scalars(self):
                    class MockScalars:
                        def all(self):
                            return []
                    return MockScalars()
            return MockResult()
            
    db = MockDb()
    
    # 2. Place Order
    print("Placing paper order...")
    res = await PaperTradingService.place_order(
        user_id=user_id,
        current_user_db_id=user_id,
        payload=payload,
        db=db
    )
    
    print("Place Order Result success status:", res.get("success"))
    
    if not res.get("success"):
        print("Failed to place order:", res.get("message"))
        return
        
    order = res.get("order")
    print("\nPlaced Order Details:")
    print("ID:", order.get("id"))
    print("Symbol:", order.get("symbol"))
    print("Status:", order.get("status"))
    print("Time:", order.get("time"))
    print("Exchange:", order.get("exchange"))
    print("Product:", order.get("product"))
    print("Filled Qty:", order.get("filled_qty"))
    print("Remaining Qty:", order.get("remaining_qty"))
    print("Traded Price:", order.get("traded_price"))
    print("Trigger Price:", order.get("trigger_price"))
    
    # 3. Assertions
    assert order.get("status") in ("COMPLETE", "PENDING"), "Status should be COMPLETE or PENDING"
    assert order.get("exchange") == "NSE", "Exchange should be NSE"
    assert order.get("product") == "MARGIN", "Product should be MARGIN"
    
    if order.get("status") == "COMPLETE":
        assert order.get("traded_price") == 856.95, "Traded Price should be 856.95"
        assert order.get("remaining_qty") == 0, "Remaining Qty should be 0"
        assert order.get("filled_qty") == 30, "Filled Qty should be 30"
    else:
        assert order.get("traded_price") == 0.0, "Traded Price should be 0.0 for pending"
        assert order.get("remaining_qty") == 30, "Remaining Qty should be 30 for pending"
        assert order.get("filled_qty") == 0, "Filled Qty should be 0 for pending"
        
    print("\n--- Timezone validation ---")
    ist_offset = timezone(timedelta(hours=5, minutes=30))
    expected_time_str = datetime.now(ist_offset).strftime("%I:%M:%S %p")
    print("Expected time (IST):", expected_time_str)
    print("Actual order time:", order.get("time"))
    
    # 4. Self-healing validation
    print("\n--- Self-healing validation ---")
    legacy_order = {
        "id": "ord_legacy_1",
        "symbol": "SENSEX 15-JUL-26 80000 CE",
        "type": "BUY",
        "side": "BUY",
        "qty": 10,
        "price": 250.0,
        "status": "COMPLETE",
        "time": "12:00:00 PM"
    }
    PaperTradingService.user_paper_orders[user_id].append(legacy_order)
    
    # Retrieve orders via get_orders to trigger self-healing
    retrieved_orders = await PaperTradingService.get_orders(user_id, db)
    healed_order = next(o for o in retrieved_orders if o["id"] == "ord_legacy_1")
    print("Healed legacy order details:")
    print("Exchange:", healed_order.get("exchange"))
    print("Product:", healed_order.get("product"))
    print("Traded Price:", healed_order.get("traded_price"))
    print("Remaining Qty:", healed_order.get("remaining_qty"))
    print("Filled Qty:", healed_order.get("filled_qty"))
    
    assert healed_order.get("exchange") == "BSE", "Legacy SENSEX order should heal exchange to BSE"
    assert healed_order.get("product") == "MARGIN", "Legacy order product should default to MARGIN"
    assert healed_order.get("traded_price") == 250.0, "Legacy complete order traded price should heal to price"
    assert healed_order.get("remaining_qty") == 0, "Legacy complete order remaining qty should heal to 0"
    
    # 5. resolve_latest_price_from_redis signature validation
    print("\n--- resolve_latest_price_from_redis validation ---")
    from app.api.v1.trading import resolve_latest_price_from_redis
    test_price = await resolve_latest_price_from_redis("NIFTY", "13", 0.0, prefer_existing=24000.0)
    print("Resolved price (should match prefer_existing since cache is empty):", test_price)
    assert test_price == 24000.0, "Resolved price should be 24000.0"
    
    print("\nALL VERIFICATIONS PASSED SUCCESSFULLY!")

if __name__ == "__main__":
    asyncio.run(test_verification())

