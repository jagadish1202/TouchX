import sys
import os
import unittest
from unittest.mock import AsyncMock, MagicMock, patch
import asyncio

# Ensure backend directory is in path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.services.upstox_service import UpstoxService
from app.services.broker_gateway import BrokerGateway, BrokerGatewayException

class TestUpstoxOrders(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        # Clear global gateways/caches
        from app.services.broker_gateway import BROKER_GATEWAY_CACHE
        BROKER_GATEWAY_CACHE.clear()

    @patch("app.core.http_client.HttpClient.get_client")
    async def test_resolve_instrument_token_exact_match(self, mock_get_client):
        # Setup mock client and response
        mock_client = AsyncMock()
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {
            "status": "success",
            "data": [
                {
                    "instrument_key": "NSE_EQ|INE002A01018",
                    "lot_size": 1,
                    "trading_symbol": "RELIANCE"
                },
                {
                    "instrument_key": "NSE_EQ|INE002A01019",
                    "lot_size": 1,
                    "trading_symbol": "RELIANCE-EQ"
                }
            ]
        }
        mock_client.get.return_value = mock_response
        mock_get_client.return_value = mock_client

        token, lot_size, sym = await UpstoxService.resolve_instrument_token("RELIANCE", "token")
        self.assertEqual(token, "NSE_EQ|INE002A01018")
        self.assertEqual(lot_size, 1)
        self.assertEqual(sym, "RELIANCE")
        mock_client.get.assert_called_once_with(
            "https://api.upstox.com/v2/instruments/search?query=RELIANCE",
            headers={
                "Accept": "application/json",
                "Authorization": "Bearer token"
            },
            timeout=10.0
        )

    @patch("app.core.http_client.HttpClient.get_client")
    async def test_resolve_instrument_token_fallback(self, mock_get_client):
        # Setup mock client and response where no exact match exists
        mock_client = AsyncMock()
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {
            "status": "success",
            "data": [
                {
                    "instrument_key": "NSE_FO|45678",
                    "lot_size": 15,
                    "trading_symbol": "NIFTY26JUN2622000CE"
                }
            ]
        }
        mock_client.get.return_value = mock_response
        mock_get_client.return_value = mock_client

        token, lot_size, sym = await UpstoxService.resolve_instrument_token("NIFTY22000CE", "token")
        self.assertEqual(token, "NSE_FO|45678")
        self.assertEqual(lot_size, 15)
        self.assertEqual(sym, "NIFTY26JUN2622000CE")

    @patch("app.core.http_client.HttpClient.get_client")
    async def test_resolve_instrument_token_option_parsing(self, mock_get_client):
        # Setup mock client and response where the search returns the exact parsed symbol
        mock_client = AsyncMock()
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {
            "status": "success",
            "data": [
                {
                    "instrument_key": "NSE_FO|123456",
                    "lot_size": 25,
                    "trading_symbol": "NIFTY 24050 CE 30 JUN 26"
                }
            ]
        }
        mock_client.get.return_value = mock_response
        mock_get_client.return_value = mock_client

        token, lot_size, sym = await UpstoxService.resolve_instrument_token("NIFTY 30 JUN 26 24050 CE", "mock_access_token")
        self.assertEqual(token, "NSE_FO|123456")
        self.assertEqual(lot_size, 25)
        self.assertEqual(sym, "NIFTY 24050 CE 30 JUN 26")

    @patch("app.core.http_client.HttpClient.get_client")
    @patch("app.services.upstox_service.UpstoxService.resolve_instrument_token")
    async def test_execute_order_success(self, mock_resolve, mock_get_client):
        mock_resolve.return_value = ("NSE_EQ|INE002A01018", 1, "RELIANCE")
        
        mock_client = AsyncMock()
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {
            "status": "success",
            "data": {
                "order_id": "26062600012345"
            }
        }
        mock_client.post.return_value = mock_response
        mock_get_client.return_value = mock_client

        order_data = {
            "trading_symbol": "RELIANCE",
            "quantity": 10,
            "price": 2500.0,
            "transaction_type": "BUY",
            "order_type": "LIMIT",
            "product": "INTRADAY",
            "trigger_price": 0.0
        }

        res = await BrokerGateway.execute_order("UPSTOX", "usr_12345", "token", order_data)
        self.assertTrue(res["success"])
        self.assertEqual(res["broker_order_id"], "26062600012345")
        self.assertEqual(res["status"], "SUBMITTED")
        self.assertEqual(res["trading_symbol"], "RELIANCE")

        # Verify POST payload mapping
        mock_client.post.assert_called_once()
        args, kwargs = mock_client.post.call_args
        self.assertEqual(args[0], "https://api-hft.upstox.com/v3/order/place")
        payload = kwargs["json"]
        self.assertEqual(payload["quantity"], 10)
        self.assertEqual(payload["price"], 2500.0)
        self.assertEqual(payload["instrument_token"], "NSE_EQ|INE002A01018")
        self.assertEqual(payload["order_type"], "LIMIT")
        self.assertEqual(payload["transaction_type"], "BUY")
        self.assertEqual(payload["product"], "I") # Intraday mapped to I

    @patch("app.core.http_client.HttpClient.get_client")
    async def test_cancel_order_success(self, mock_get_client):
        mock_client = AsyncMock()
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_client.delete.return_value = mock_response
        mock_get_client.return_value = mock_client

        res = await BrokerGateway.cancel_order("UPSTOX", "usr_12345", "token", "26062600012345")
        self.assertTrue(res["success"])
        self.assertEqual(res["message"], "Upstox order cancelled successfully.")
        mock_client.delete.assert_called_once_with(
            "https://api-hft.upstox.com/v3/order/cancel?order_id=26062600012345",
            headers={
                "Accept": "application/json",
                "Authorization": "Bearer token"
            },
            timeout=10.0
        )

    @patch("app.core.http_client.HttpClient.get_client")
    async def test_fetch_orders_success(self, mock_get_client):
        mock_client = AsyncMock()
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {
            "status": "success",
            "data": [
                {
                    "order_id": "26062600012345",
                    "trading_symbol": "RELIANCE",
                    "exchange": "NSE",
                    "product": "I",
                    "transaction_type": "BUY",
                    "quantity": 10,
                    "price": 2500.0,
                    "status": "complete",
                    "order_timestamp": "2026-06-26 15:30:00",
                    "average_price": 2500.0,
                    "filled_quantity": 10,
                    "pending_quantity": 0,
                    "order_type": "LIMIT",
                    "instrument_token": "NSE_EQ|INE002A01018"
                },
                {
                    "order_id": "26062600012346",
                    "trading_symbol": "TCS",
                    "exchange": "NSE",
                    "product": "D",
                    "transaction_type": "SELL",
                    "quantity": 5,
                    "price": 3200.0,
                    "status": "validation pending",
                    "order_timestamp": "2026-06-26T15:35:00+05:30",
                    "average_price": 0.0,
                    "filled_quantity": 0,
                    "pending_quantity": 5,
                    "order_type": "LIMIT",
                    "instrument_token": "NSE_EQ|INE467B01029"
                }
            ]
        }
        mock_client.get.return_value = mock_response
        mock_get_client.return_value = mock_client

        orders = await BrokerGateway.fetch_orders("UPSTOX", "usr_12345", "mock_access_token")
        self.assertEqual(len(orders), 2)
        
        # Order 1
        self.assertEqual(orders[0]["id"], "26062600012345")
        self.assertEqual(orders[0]["symbol"], "RELIANCE")
        self.assertEqual(orders[0]["status"], "COMPLETE")
        self.assertEqual(orders[0]["product"], "INTRADAY")
        self.assertEqual(orders[0]["time"], "03:30:00 PM")
        self.assertEqual(orders[0]["traded_price"], 2500.0)

        # Order 2
        self.assertEqual(orders[1]["id"], "26062600012346")
        self.assertEqual(orders[1]["symbol"], "TCS")
        self.assertEqual(orders[1]["status"], "PENDING") # validation pending maps to PENDING
        self.assertEqual(orders[1]["product"], "CNC") # D maps to CNC
        self.assertEqual(orders[1]["time"], "03:35:00 PM")

if __name__ == "__main__":
    unittest.main()
