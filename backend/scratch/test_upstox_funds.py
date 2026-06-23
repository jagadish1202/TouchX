import sys
import os
import asyncio
from unittest.mock import AsyncMock, MagicMock, patch

# Ensure the backend directory is in the path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Mock upstox response body
MOCK_UPSTOX_RESPONSE = {
    "status": "success",
    "data": {
        "available_to_trade": {
            "total": 5379.03,
            "cash_available_to_trade": {
                "total": 5117.34,
                "cash": {
                    "opening_balance": 5137.34,
                    "added_today": 110.0,
                    "withdrawn_today": -130.0,
                    "amount_from_stock_sale": 0.0,
                    "unpaid_charges": 0
                },
                "margin_used": {
                    "total": 150.0,
                    "mtf": 0.0,
                    "loss": {
                        "total": 0.0,
                        "realised": 0.0,
                        "unrealised": 0.0
                    },
                    "span_exposure": 0.0,
                    "cash_margin_var_elm": 0.0,
                    "premium_present": 0.0,
                    "delivery_margin": {
                        "total": 0.0,
                        "equity": 0.0,
                        "fo_settlement": 0.0
                    }
                }
            },
            "pledge_available_to_trade": {
                "total": 261.69,
                "margin_from_pledge": {
                    "total": 263.49,
                    "equity": 263.49,
                    "mutual_funds": 0.0
                },
                "margin_used": {
                    "total": 1.8,
                    "mtf": 0.0,
                    "span_exposure": 0.0,
                    "cash_margin_var_elm": 1.8,
                    "premium_present": 0.0,
                    "delivery_margin": {
                        "total": 0.0,
                        "equity": 0.0,
                        "fo_settlement": 0.0
                    }
                }
            }
        },
        "unavailable_to_trade": {
            "cash_unavailable_to_trade": {
                "unsettled_profit": {
                    "todays_profit": 0.0,
                    "previous_days": 0.0
                }
            },
            "pledge_unavailable_to_trade": {
                "equity": 0.0,
                "mutual_funds": 0.0
            }
        }
    }
}

async def run_test():
    from app.services.upstox_service import UpstoxService
    from app.services.broker_gateway import BrokerGateway

    print("Running Upstox fetch_funds integration test...")

    # Set up mock response
    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json = MagicMock(return_value=MOCK_UPSTOX_RESPONSE)
    mock_response.text = "OK"

    # Set up mock client
    mock_client = AsyncMock()
    mock_client.get = AsyncMock(return_value=mock_response)

    # Patch HttpClient.get_client to return our mock client
    with patch("app.core.http_client.HttpClient.get_client", return_value=mock_client) as mock_get_client:
        funds = await BrokerGateway.fetch_funds("UPSTOX", "test_client_123", "dummy_access_token_12345")
        
        print("\nTest Result:")
        print(f"Broker:     {funds.get('broker')}")
        print(f"Client ID:  {funds.get('client_id')}")
        print(f"Cash:       {funds.get('cash')} (Expected: 5117.34)")
        print(f"Collateral: {funds.get('collateral')} (Expected: 261.69)")
        print(f"Utilised:   {funds.get('utilised')} (Expected: 151.8)")
        print(f"Available:  {funds.get('available')} (Expected: 5379.03)")

        # Assertions
        assert funds["broker"] == "UPSTOX"
        assert funds["client_id"] == "test_client_123"
        assert funds["cash"] == 5117.34
        assert funds["collateral"] == 261.69
        assert funds["utilised"] == 151.8
        assert funds["available"] == 5379.03

        print("\nSUCCESS: Upstox fetch_funds mappings correctly verified!")

if __name__ == "__main__":
    asyncio.run(run_test())
