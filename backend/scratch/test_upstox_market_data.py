import unittest
from unittest.mock import AsyncMock, patch, MagicMock
import asyncio
import os
import sys

# Ensure backend directory is in the path
backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from app.services.upstox_service import UpstoxService

class TestUpstoxMarketData(unittest.IsolatedAsyncTestCase):
    def setUp(self):
        self.access_token = "mock_access_token_123456789"
        self.symbol = "RELIANCE"
        self.exchange = "NSE"
        self.security_id = "NSE_EQ|INE002A01018"

    @patch("app.core.http_client.HttpClient.get_client")
    async def test_fetch_market_quote(self, mock_get_client):
        # Mock response from HttpClient
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {
            "status": "success",
            "data": {
                "NSE_EQ|INE002A01018": {
                    "last_price": 2500.50,
                    "instrument_token": "NSE_EQ|INE002A01018",
                    "ohlc": {
                        "open": 2480.00,
                        "high": 2515.00,
                        "low": 2475.00,
                        "close": 2490.00
                    }
                }
            }
        }
        
        mock_client = AsyncMock()
        mock_client.get.return_value = mock_response
        mock_get_client.return_value = mock_client

        res = await UpstoxService.fetch_market_quote(
            symbol=self.symbol,
            exchange=self.exchange,
            security_id=self.security_id,
            access_token=self.access_token
        )
        
        self.assertTrue(res.get("success"))
        self.assertEqual(res.get("last_price"), 2500.50)
        self.assertEqual(res.get("change"), 10.50)  # last_price - close = 2500.50 - 2490.00 = 10.50
        self.assertEqual(res.get("ohlc", {}).get("open"), 2480.00)

    @patch("app.core.http_client.HttpClient.get_client")
    async def test_fetch_market_depth(self, mock_get_client):
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {
            "status": "success",
            "data": {
                "NSE_EQ|INE002A01018": {
                    "instrument_token": "NSE_EQ|INE002A01018",
                    "depth": {
                        "buy": [
                            {"price": 2500.0, "quantity": 100, "orders": 5}
                        ],
                        "sell": [
                            {"price": 2500.5, "quantity": 150, "orders": 8}
                        ]
                    }
                }
            }
        }
        
        mock_client = AsyncMock()
        mock_client.get.return_value = mock_response
        mock_get_client.return_value = mock_client

        res = await UpstoxService.fetch_market_depth(
            symbol=self.symbol,
            exchange=self.exchange,
            security_id=self.security_id,
            access_token=self.access_token
        )
        
        self.assertTrue(res.get("success"))
        self.assertIn("data", res)
        self.assertEqual(len(res["data"]["bids"]), 1)
        self.assertEqual(res["data"]["bids"][0]["price"], 2500.0)
        self.assertEqual(res["data"]["asks"][0]["quantity"], 150)

    @patch("app.core.http_client.HttpClient.get_client")
    async def test_fetch_historical_candles_active(self, mock_get_client):
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {
            "status": "success",
            "data": {
                "candles": [
                    ["2026-06-25T09:15:00+05:30", 2500.0, 2510.0, 2490.0, 2505.0, 1000, 0]
                ]
            }
        }
        
        mock_client = AsyncMock()
        mock_client.get.return_value = mock_response
        mock_get_client.return_value = mock_client

        res = await UpstoxService.fetch_historical_candles(
            symbol=self.symbol,
            interval="1D",
            security_id=self.security_id,
            access_token=self.access_token
        )
        
        self.assertTrue(res.get("success"))
        self.assertEqual(len(res["data"]), 1)
        self.assertEqual(res["data"][0]["close"], 2505.0)

    @patch("app.core.http_client.HttpClient.get_client")
    async def test_fetch_historical_candles_expired_fallback(self, mock_get_client):
        # First request returns empty or error, second check for expired instrument key works
        mock_response_empty = MagicMock()
        mock_response_empty.status_code = 200
        mock_response_empty.json.return_value = {"status": "success", "data": {"candles": []}}
        
        mock_response_expired = MagicMock()
        mock_response_expired.status_code = 200
        mock_response_expired.json.return_value = {
            "status": "success",
            "data": {
                "candles": [
                    ["2026-06-20T09:15:00+05:30", 2400.0, 2410.0, 2390.0, 2405.0, 500, 0]
                ]
            }
        }
        
        mock_client = AsyncMock()
        mock_client.get.side_effect = [mock_response_empty, mock_response_expired]
        mock_get_client.return_value = mock_client

        res = await UpstoxService.fetch_historical_candles(
            symbol=self.symbol,
            interval="1D",
            security_id=self.security_id,
            access_token=self.access_token
        )
        
        self.assertTrue(res.get("success"))
        self.assertEqual(len(res["data"]), 1)
        self.assertEqual(res["data"][0]["close"], 2405.0)

    @patch("app.core.http_client.HttpClient.get_client")
    async def test_fetch_historical_candles_intraday(self, mock_get_client):
        # Test fetching intraday candles which queries both historical and intraday and de-duplicates
        mock_response_hist = MagicMock()
        mock_response_hist.status_code = 200
        mock_response_hist.json.return_value = {
            "status": "success",
            "data": {
                "candles": [
                    ["2026-06-25T09:15:00+05:30", 2500.0, 2510.0, 2490.0, 2505.0, 1000, 0],
                    ["2026-06-25T09:16:00+05:30", 2505.0, 2515.0, 2500.0, 2510.0, 1200, 0]
                ]
            }
        }

        mock_response_intra = MagicMock()
        mock_response_intra.status_code = 200
        mock_response_intra.json.return_value = {
            "status": "success",
            "data": {
                "candles": [
                    ["2026-06-25T09:16:00+05:30", 2505.0, 2515.0, 2500.0, 2510.0, 1200, 0],
                    ["2026-06-25T09:17:00+05:30", 2510.0, 2520.0, 2508.0, 2515.0, 1500, 0]
                ]
            }
        }
        
        mock_client = AsyncMock()
        mock_client.get.side_effect = [mock_response_hist, mock_response_intra]
        mock_get_client.return_value = mock_client

        res = await UpstoxService.fetch_historical_candles(
            symbol=self.symbol,
            interval="5m", # uses 5min interval which resamples 1minute candles
            security_id=self.security_id,
            access_token=self.access_token
        )
        
        self.assertTrue(res.get("success"))
        # Due to resampling of 3 points (09:15, 09:16, 09:17) to 5m, it resamples to the block starting at 09:15.
        # Let's verify that we have resampled candle data returned
        self.assertTrue(len(res["data"]) > 0)

    @patch("app.core.http_client.HttpClient.get_client")
    async def test_fetch_option_chain_expiries(self, mock_get_client):
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {
            "status": "success",
            "data": [
                {"expiry": "2026-07-02", "strike_price": 25000.0},
                {"expiry": "2026-07-09", "strike_price": 25000.0}
            ]
        }
        
        mock_client = AsyncMock()
        mock_client.get.return_value = mock_response
        mock_get_client.return_value = mock_client

        res = await UpstoxService.fetch_option_chain_expiries(
            underlying_symbol="NIFTY",
            access_token=self.access_token
        )
        
        self.assertTrue(res.get("success"))
        self.assertEqual(res["data"], ["02-JUL-26", "09-JUL-26"])

    @patch("app.core.http_client.HttpClient.get_client")
    async def test_fetch_option_chain(self, mock_get_client):
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {
            "status": "success",
            "data": [
                {
                    "strike_price": 25000.0,
                    "underlying_spot_price": 25010.50,
                    "call_options": {
                        "instrument_key": "NSE_FNO|53805",
                        "trading_symbol": "NIFTY2662625000CE",
                        "market_data": {"ltp": 120.50, "oi": 5000}
                    },
                    "put_options": {
                        "instrument_key": "NSE_FNO|53806",
                        "trading_symbol": "NIFTY2662625000PE",
                        "market_data": {"ltp": 95.00, "oi": 4000}
                    }
                }
            ]
        }
        
        mock_client = AsyncMock()
        mock_client.get.return_value = mock_response
        mock_get_client.return_value = mock_client

        res = await UpstoxService.fetch_option_chain(
            underlying_symbol="NIFTY",
            expiry="26-Jun-26",
            access_token=self.access_token
        )
        
        self.assertTrue(res.get("success"))
        self.assertEqual(res["data"]["underlying_value"], 25010.50)
        self.assertEqual(len(res["data"]["oc"]), 1)
        self.assertEqual(res["data"]["oc"][0]["ce"]["ltp"], 120.50)
        self.assertEqual(res["data"]["oc"][0]["pe"]["oi"], 4000)

    @patch("app.core.http_client.HttpClient.get_client")
    async def test_fetch_market_quote_null_fields(self, mock_get_client):
        # Test defensive parsing when ohlc is null or missing fields
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {
            "status": "success",
            "data": {
                "NSE_EQ|INE002A01018": {
                    "last_price": None,
                    "instrument_token": "NSE_EQ|INE002A01018",
                    "ohlc": None
                }
            }
        }
        mock_client = AsyncMock()
        mock_client.get.return_value = mock_response
        mock_get_client.return_value = mock_client

        res = await UpstoxService.fetch_market_quote(
            symbol=self.symbol,
            exchange=self.exchange,
            security_id=self.security_id,
            access_token=self.access_token
        )
        self.assertTrue(res.get("success"))
        self.assertEqual(res.get("last_price"), 0.0)
        self.assertEqual(res.get("change"), 0.0)
        self.assertEqual(res.get("ohlc", {}).get("open"), 0.0)

    @patch("app.core.http_client.HttpClient.get_client")
    async def test_fetch_market_depth_null_fields(self, mock_get_client):
        # Test defensive parsing when depth is null
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {
            "status": "success",
            "data": {
                "NSE_EQ|INE002A01018": {
                    "instrument_token": "NSE_EQ|INE002A01018",
                    "depth": None
                }
            }
        }
        mock_client = AsyncMock()
        mock_client.get.return_value = mock_response
        mock_get_client.return_value = mock_client

        res = await UpstoxService.fetch_market_depth(
            symbol=self.symbol,
            exchange=self.exchange,
            security_id=self.security_id,
            access_token=self.access_token
        )
        self.assertTrue(res.get("success"))
        self.assertEqual(res["data"]["bids"], [])
        self.assertEqual(res["data"]["asks"], [])

if __name__ == "__main__":
    unittest.main()
