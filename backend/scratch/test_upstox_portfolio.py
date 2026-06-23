import sys
import os
import asyncio
from unittest.mock import AsyncMock, MagicMock, patch

# Ensure the backend directory is in the path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

MOCK_POSITIONS_RESPONSE = {
    "status": "success",
    "data": [
        {
            "exchange": "NSE",
            "multiplier": 1,
            "value": 123.45,
            "pnl": 1500.0,
            "product": "I",
            "trading_symbol": "RELIANCE",
            "last_price": 2500.0,
            "close_price": 2490.0,
            "average_price": 2485.0,
            "quantity": 100,
            "buy_amount": 248500.0,
            "sell_amount": 0.0,
            "buy_quantity": 100,
            "sell_quantity": 0,
            "realised_pnl": 0.0,
            "unrealised_pnl": 1500.0,
            "instrument_token": "NSE_EQ|INE002A01018"
        },
        {
            "exchange": "NSE",
            "multiplier": 1,
            "value": -50.0,
            "pnl": -200.0,
            "product": "D",
            "trading_symbol": "TCS",
            "last_price": 3200.0,
            "close_price": 3190.0,
            "average_price": 3180.0,
            "quantity": -50,
            "buy_amount": 0.0,
            "sell_amount": 159000.0,
            "buy_quantity": 0,
            "sell_quantity": 50,
            "realised_pnl": -200.0,
            "unrealised_pnl": 0.0,
            "instrument_token": "NSE_EQ|INE467B01029"
        }
    ]
}

MOCK_HOLDINGS_RESPONSE = {
    "status": "success",
    "data": [
        {
            "isin": "INE002A01018",
            "exchange": "NSE",
            "trading_symbol": "RELIANCE",
            "quantity": 50,
            "average_price": 2450.0,
            "last_price": 2500.0,
            "pnl": 2500.0,
            "company_name": "RELIANCE INDUSTRIES LTD",
            "instrument_token": "NSE_EQ|INE002A01018"
        }
    ]
}

async def run_test():
    from app.services.upstox_service import UpstoxService
    from app.services.broker_gateway import BrokerGateway

    print("Running Upstox portfolio integration tests...")

    # 1. Test Positions Integration
    print("\n--- Testing fetch_positions ---")
    mock_pos_resp = MagicMock()
    mock_pos_resp.status_code = 200
    mock_pos_resp.json = MagicMock(return_value=MOCK_POSITIONS_RESPONSE)
    
    mock_client = AsyncMock()
    mock_client.get = AsyncMock(return_value=mock_pos_resp)

    with patch("app.core.http_client.HttpClient.get_client", return_value=mock_client):
        # We mock validate_session to return True to allow test execution without DB/broker session
        with patch("app.services.broker_gateway.BrokerGateway.validate_session", return_value=True):
            positions = await BrokerGateway.fetch_positions("UPSTOX", "test_client", "dummy_token")
            
            print(f"Retrieved {len(positions)} positions.")
            for pos in positions:
                print(f"Symbol: {pos['symbol']}, Exchange: {pos['exchange']}, Qty: {pos['qty']}, Type: {pos['type']}, Avg Price: {pos['avg_price']}, Current Price: {pos['current_price']}, PnL: {pos['pnl']}, Product: {pos['product']}, Realized PnL: {pos['realized_pnl']}, Unrealized PnL: {pos['unrealized_pnl']}")
            
            # Assertions for positions
            assert len(positions) == 2
            
            p1 = positions[0]
            assert p1["symbol"] == "RELIANCE"
            assert p1["exchange"] == "NSE"
            assert p1["qty"] == 100
            assert p1["type"] == "BUY"
            assert p1["avg_price"] == 2485.0
            assert p1["current_price"] == 2500.0
            assert p1["pnl"] == 1500.0
            assert p1["realized_pnl"] == 0.0
            assert p1["unrealized_pnl"] == 1500.0
            assert p1["product"] == "INTRADAY"
            
            p2 = positions[1]
            assert p2["symbol"] == "TCS"
            assert p2["exchange"] == "NSE"
            assert p2["qty"] == -50
            assert p2["type"] == "SELL"
            assert p2["avg_price"] == 3180.0
            assert p2["current_price"] == 3200.0
            assert p2["pnl"] == -200.0
            assert p2["realized_pnl"] == -200.0
            assert p2["unrealized_pnl"] == 0.0
            assert p2["product"] == "CNC"

    # 2. Test Holdings Integration
    print("\n--- Testing fetch_holdings ---")
    mock_hold_resp = MagicMock()
    mock_hold_resp.status_code = 200
    mock_hold_resp.json = MagicMock(return_value=MOCK_HOLDINGS_RESPONSE)
    
    mock_client = AsyncMock()
    mock_client.get = AsyncMock(return_value=mock_hold_resp)

    with patch("app.core.http_client.HttpClient.get_client", return_value=mock_client):
        with patch("app.services.broker_gateway.BrokerGateway.validate_session", return_value=True):
            holdings = await BrokerGateway.fetch_holdings("UPSTOX", "test_client", "dummy_token")
            
            print(f"Retrieved {len(holdings)} holdings.")
            for hold in holdings:
                print(f"Symbol: {hold['symbol']}, Exchange: {hold['exchange']}, Qty: {hold['qty']}, Avg Price: {hold['avg_price']}, Current Price: {hold['current_price']}, PnL: {hold['pnl']}")
            
            # Assertions for holdings
            assert len(holdings) == 1
            h1 = holdings[0]
            assert h1["symbol"] == "RELIANCE"
            assert h1["exchange"] == "NSE"
            assert h1["qty"] == 50
            assert h1["avg_price"] == 2450.0
            assert h1["current_price"] == 2500.0
            assert h1["pnl"] == 2500.0

    print("\nSUCCESS: All Upstox portfolio integration tests passed!")

if __name__ == "__main__":
    asyncio.run(run_test())
