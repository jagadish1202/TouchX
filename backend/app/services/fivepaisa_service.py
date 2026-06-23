import time
import logging
import httpx
from typing import Dict, List, Any
from app.core.http_client import HttpClient
from app.services.broker_gateway import get_gateway_cached_data, set_gateway_cached_data

logger = logging.getLogger("app.services.fivepaisa_service")

class FivePaisaService:
    """
    Service adapter for the 5Paisa Open API.
    Handles authentication head wrappers and maps standard TouchX schemas.
    """

    @classmethod
    async def _get_fivepaisa_credentials(cls, client_id: str) -> tuple:
        from app.db.session import async_session_maker
        from app.db.models import Broker
        from sqlalchemy import select
        async with async_session_maker() as session:
            q = select(Broker).filter(Broker.client_id == client_id).limit(1)
            res = await session.execute(q)
            b = res.scalar_one_or_none()
            if b:
                return b.api_key or "", b.api_secret or ""
            return "", ""

    @classmethod
    async def resolve_fivepaisa_scrip_code(cls, symbol: str) -> tuple:
        """
        Resolves symbol to (scrip_code, exchange, exchange_type, lot_size) for 5Paisa.
        Uses DhanInstrument table mapping as they share the same exchange security IDs.
        """
        from app.db.session import async_session_maker
        from app.db.models import DhanInstrument
        from sqlalchemy import select
        from datetime import datetime, timezone, timedelta
        
        symbol_upper = symbol.upper().strip()
        
        # Hardcoded index mappings for 5Paisa
        index_mapping = {
            "NIFTY": ("999920000", "N", "C", 75),
            "NIFTY 50": ("999920000", "N", "C", 75),
            "BANKNIFTY": ("999920005", "N", "C", 15),
            "NIFTY BANK": ("999920005", "N", "C", 15),
            "FINNIFTY": ("999920014", "N", "C", 40),
            "MIDCPNIFTY": ("999920022", "N", "C", 75),
            "SENSEX": ("999910000", "B", "C", 10),
            "BANKEX": ("999910007", "B", "C", 15),
        }
        if symbol_upper in index_mapping:
            return index_mapping[symbol_upper]
            
        current_date_ist = (datetime.now(timezone.utc) + timedelta(hours=5, minutes=30)).date().strftime("%Y-%m-%d")

        async with async_session_maker() as session:
            # 1. Try to find by exact matching trading_symbol
            query = (
                select(DhanInstrument)
                .filter(DhanInstrument.trading_symbol == symbol_upper)
                .filter((DhanInstrument.expiry_date == None) | (DhanInstrument.expiry_date >= current_date_ist))
                .order_by(DhanInstrument.expiry_date.asc())
                .limit(1)
            )
            result = await session.execute(query)
            inst = result.scalar_one_or_none()

            # 2. Try option parser fallback if not found directly (e.g. NIFTY 24050 CE)
            if not inst and (" CE" in symbol_upper or " PE" in symbol_upper or "-CE" in symbol_upper or "-PE" in symbol_upper):
                normalized = symbol_upper.replace("-", " ")
                parts = normalized.split()
                if len(parts) >= 3:
                    underlying = parts[0]
                    u_clean = underlying.upper().replace(" ", "").replace("-", "")
                    if "BANKNIFTY" in u_clean:
                        underlying = "BANKNIFTY"
                    elif "FINNIFTY" in u_clean:
                        underlying = "FINNIFTY"
                    elif "MIDCPNIFTY" in u_clean:
                        underlying = "MIDCPNIFTY"
                    elif "BANKEX" in u_clean:
                        underlying = "BANKEX"
                    elif "SENSEX" in u_clean:
                        underlying = "SENSEX"
                    elif "NIFTY" in u_clean:
                        underlying = "NIFTY"
                    option_type = parts[-1].upper()
                    strike = parts[-2]
                    
                    query = (
                        select(DhanInstrument)
                        .filter(
                            DhanInstrument.symbol_name == underlying,
                            DhanInstrument.trading_symbol.like(f"%{strike}%{option_type}")
                        )
                        .filter((DhanInstrument.expiry_date == None) | (DhanInstrument.expiry_date >= current_date_ist))
                        .order_by(DhanInstrument.expiry_date.asc())
                        .limit(1)
                    )
                    result = await session.execute(query)
                    inst = result.scalar_one_or_none()

            if inst:
                exch_seg = inst.exchange.upper() if inst.exchange else "NSE"
                exch_type = "C"
                if "FNO" in exch_seg or "FO" in exch_seg or "DERIV" in exch_seg:
                    exch_type = "D"
                elif "CURR" in exch_seg or "CD" in exch_seg:
                    exch_type = "U"
                
                exchange = "N"
                if "BSE" in exch_seg:
                    exchange = "B"
                elif "MCX" in exch_seg:
                    exchange = "M"

                return inst.security_id, exchange, exch_type, inst.lot_size

            # Fallback for standard popular equities
            fallback_mapping = {
                "RELIANCE": ("2885", "N", "C", 1),
                "SBIN": ("3045", "N", "C", 1),
                "ITC": ("1660", "N", "C", 1),
                "HDFCBANK": ("1333", "N", "C", 1),
            }
            if symbol_upper in fallback_mapping:
                return fallback_mapping[symbol_upper]
                
            raise Exception(f"Could not resolve 5Paisa ScripCode for symbol '{symbol}'")

    @classmethod
    async def fetch_funds(cls, client_id: str, access_token: str) -> Dict[str, Any]:
        """Retrieves user balances from 5Paisa /V4/Margin API."""
        try:
            api_key, _ = await cls._get_fivepaisa_credentials(client_id)
            url = "https://Openapi.5paisa.com/VendorsAPI/Service1.svc/V4/Margin"
            headers = {
                "Authorization": f"bearer {access_token}",
                "Content-Type": "application/json"
            }
            payload = {
                "head": {
                    "key": api_key
                },
                "body": {
                    "ClientCode": client_id
                }
            }

            client = HttpClient.get_client(force_ipv6=False)
            response = await client.post(url, json=payload, headers=headers, timeout=10.0)

            if response.status_code == 200:
                res_data = response.json()
                body = res_data.get("body", {}) or {}
                eq_margin_list = body.get("EquityMargin", [])
                
                if eq_margin_list:
                    eq_margin = eq_margin_list[0]
                    return {
                        "broker": "FIVEPAISA",
                        "client_id": client_id,
                        "cash": float(eq_margin.get("Ledgerbalance", 0.0)),
                        "collateral": float(eq_margin.get("TotalCollateralValue", 0.0)),
                        "utilised": float(eq_margin.get("MarginUtilized", 0.0)),
                        "available": float(eq_margin.get("NetAvailableMargin", 0.0)),
                    }
        except Exception as e:
            logger.error(f"Error calling 5Paisa Margin API: {str(e)}")

        return {
            "broker": "FIVEPAISA",
            "client_id": client_id,
            "cash": 0.0,
            "collateral": 0.0,
            "utilised": 0.0,
            "available": 0.0,
        }

    @classmethod
    async def fetch_positions(cls, client_id: str, access_token: str) -> List[Dict[str, Any]]:
        """Retrieves intraday/derivative positions from 5Paisa /V2/NetPositionNetWise API."""
        cache_key = f"positions:FIVEPAISA:{client_id}"
        cached_val = get_gateway_cached_data(cache_key, 5.0)
        if cached_val is not None:
            return cached_val

        try:
            api_key, _ = await cls._get_fivepaisa_credentials(client_id)
            url = "https://Openapi.5paisa.com/VendorsAPI/Service1.svc/V2/NetPositionNetWise"
            headers = {
                "Authorization": f"bearer {access_token}",
                "Content-Type": "application/json"
            }
            payload = {
                "head": {
                    "key": api_key
                },
                "body": {
                    "ClientCode": client_id
                }
            }

            client = HttpClient.get_client(force_ipv6=False)
            response = await client.post(url, json=payload, headers=headers, timeout=10.0)

            if response.status_code == 200:
                res_data = response.json()
                body = res_data.get("body", {}) or {}
                pos_details = body.get("NetPositionDetail", []) or []
                
                mapped_positions = []
                for p in pos_details:
                    net_qty = int(p.get("NetQty", 0))
                    buy_qty = int(p.get("BuyQty", 0))
                    sell_qty = int(p.get("SellQty", 0))
                    
                    is_closed = net_qty == 0
                    pos_type = "SELL" if net_qty < 0 else "BUY"
                    if net_qty == 0:
                        pos_type = "SELL" if sell_qty >= buy_qty else "BUY"

                    avg_price = float(p.get("BuyAvgRate" if pos_type == "BUY" else "SellAvgRate", 0.0))
                    if avg_price <= 0.0:
                        avg_price = float(p.get("BODPositionPrice" or "BuyAvgRate" or "SellAvgRate", 100.0))
                    
                    pnl = float(p.get("MTOM", 0.0)) + float(p.get("BookedPL", 0.0))

                    mapped_positions.append({
                        "symbol": p.get("ScripName", ""),
                        "exchange": "NSE" if p.get("Exch") == "N" else "BSE",
                        "type": pos_type,
                        "qty": net_qty,
                        "is_closed": is_closed,
                        "avg_price": avg_price,
                        "current_price": float(p.get("LTP", 0.0)),
                        "pnl": pnl,
                        "day_pnl": pnl,
                        "realized_pnl": float(p.get("BookedPL", 0.0)),
                        "unrealized_pnl": float(p.get("MTOM", 0.0)),
                        "multiplier": int(p.get("Multiplier", 1)),
                        "security_id": str(p.get("ScripCode", "")),
                        "buy_qty": buy_qty,
                        "sell_qty": sell_qty,
                        "buy_avg": float(p.get("BuyAvgRate", 0.0)),
                        "sell_avg": float(p.get("SellAvgRate", 0.0)),
                        "product": "INTRADAY" if p.get("OrderFor") == "I" else "MARGIN",
                    })
                set_gateway_cached_data(cache_key, mapped_positions)
                return mapped_positions
        except Exception as e:
            logger.error(f"Error calling 5Paisa Positions API: {str(e)}")

        return []

    @classmethod
    async def fetch_holdings(cls, client_id: str, access_token: str) -> List[Dict[str, Any]]:
        """Retrieves equity holding investments from 5Paisa /V3/Holding API."""
        cache_key = f"holdings:FIVEPAISA:{client_id}"
        cached_val = get_gateway_cached_data(cache_key, 10.0)
        if cached_val is not None:
            return cached_val

        try:
            api_key, _ = await cls._get_fivepaisa_credentials(client_id)
            url = "https://Openapi.5paisa.com/VendorsAPI/Service1.svc/V3/Holding"
            headers = {
                "Authorization": f"bearer {access_token}",
                "Content-Type": "application/json"
            }
            payload = {
                "head": {
                    "key": api_key
                },
                "body": {
                    "ClientCode": client_id
                }
            }

            client = HttpClient.get_client(force_ipv6=False)
            response = await client.post(url, json=payload, headers=headers, timeout=10.0)

            if response.status_code == 200:
                res_data = response.json()
                body = res_data.get("body", {}) or {}
                holdings_list = body.get("Data", []) or []
                
                mapped_holdings = []
                for h in holdings_list:
                    qty = int(h.get("Quantity", 0))
                    avg_rate = float(h.get("AvgRate", 0.0))
                    current_price = float(h.get("CurrentPrice", 0.0))
                    pnl = (current_price - avg_rate) * qty

                    mapped_holdings.append({
                        "symbol": h.get("Symbol", ""),
                        "name": h.get("FullName", ""),
                        "qty": qty,
                        "avg_price": avg_rate,
                        "current_price": current_price,
                        "pnl": pnl,
                        "invested_value": avg_rate * qty,
                        "current_value": current_price * qty,
                        "security_id": str(h.get("NseCode" or "BseCode", "")),
                        "exchange": "NSE" if h.get("Exch") == "N" else "BSE",
                    })
                set_gateway_cached_data(cache_key, mapped_holdings)
                return mapped_holdings
        except Exception as e:
            logger.error(f"Error calling 5Paisa Holdings API: {str(e)}")

        return []

    @classmethod
    async def fetch_orders(cls, client_id: str, access_token: str) -> List[Dict[str, Any]]:
        """Retrieves daily order log from 5Paisa /V4/OrderBook API."""
        cache_key = f"orders:FIVEPAISA:{client_id}"
        cached_val = get_gateway_cached_data(cache_key, 5.0)
        if cached_val is not None:
            return cached_val

        try:
            api_key, _ = await cls._get_fivepaisa_credentials(client_id)
            url = "https://Openapi.5paisa.com/VendorsAPI/Service1.svc/V4/OrderBook"
            headers = {
                "Authorization": f"bearer {access_token}",
                "Content-Type": "application/json"
            }
            payload = {
                "head": {
                    "key": api_key
                },
                "body": {
                    "ClientCode": client_id
                }
            }

            client = HttpClient.get_client(force_ipv6=False)
            response = await client.post(url, json=payload, headers=headers, timeout=10.0)

            if response.status_code == 200:
                res_data = response.json()
                body = res_data.get("body", {}) or {}
                orders_list = body.get("OrderBookDetail", []) or []
                
                mapped_orders = []
                for o in orders_list:
                    status_raw = o.get("OrderStatus", "Pending").upper()
                    status_mapped = "PENDING"
                    if status_raw in ["FULLY EXECUTED", "TRADED"]:
                        status_mapped = "COMPLETE"
                    elif "CANCELLED" in status_raw:
                        status_mapped = "CANCELLED"
                    elif "REJECTED" in status_raw:
                        status_mapped = "REJECTED"
                    
                    mapped_orders.append({
                        "order_id": str(o.get("BrokerOrderId", "")),
                        "broker_order_id": str(o.get("BrokerOrderId", "")),
                        "exchange_order_id": str(o.get("ExchOrderID", "0")),
                        "symbol": o.get("ScripName", ""),
                        "exchange": "NSE" if o.get("Exch") == "N" else "BSE",
                        "side": "BUY" if o.get("BuySell") == "B" else "SELL",
                        "qty": int(o.get("Qty", 0)),
                        "pending_qty": int(o.get("PendingQty", 0)),
                        "filled_qty": int(o.get("TradedQty", 0)),
                        "price": float(o.get("Rate", 0.0)),
                        "avg_price": float(o.get("AveragePrice", 0.0)),
                        "status": status_mapped,
                        "order_type": "MARKET" if o.get("AtMarket") == "Y" else "LIMIT",
                        "product": "INTRADAY" if o.get("DelvIntra") == "I" else "MARGIN",
                        "rejection_reason": o.get("Reason", ""),
                    })
                set_gateway_cached_data(cache_key, mapped_orders)
                return mapped_orders
        except Exception as e:
            logger.error(f"Error calling 5Paisa OrderBook API: {str(e)}")

        return []

    @classmethod
    async def execute_order(cls, client_id: str, access_token: str, order_data: Dict[str, Any]) -> Dict[str, Any]:
        """Submits a purchase/sell order to 5Paisa PlaceOrderRequest API."""
        try:
            api_key, _ = await cls._get_fivepaisa_credentials(client_id)
            url = "https://Openapi.5paisa.com/VendorsAPI/Service1.svc/V1/PlaceOrderRequest"
            
            symbol = order_data.get("symbol", "")
            qty = int(order_data.get("qty", 1))
            side = order_data.get("side") or order_data.get("action") or "BUY"
            side_mapped = "Buy" if side.upper() in ["BUY", "B"] else "Sell"
            
            price = float(order_data.get("price", 0.0))
            trigger_price = float(order_data.get("trigger_price", 0.0))
            is_intraday = order_data.get("product", "MARGIN").upper() == "INTRADAY"

            # Resolve scrip code dynamically
            scrip_code, exchange, exchange_type, _ = await cls.resolve_fivepaisa_scrip_code(symbol)

            payload = {
                "head": {
                    "key": api_key
                },
                "body": {
                    "Exchange": exchange,
                    "ExchangeType": exchange_type,
                    "ScripCode": scrip_code,
                    "Price": str(price),
                    "StopLossPrice": str(trigger_price),
                    "OrderType": side_mapped,
                    "Qty": qty,
                    "DisQty": "0",
                    "IsIntraday": is_intraday,
                    "iOrderValidity": "0",
                    "AHPlaced": "N"
                }
            }

            headers = {
                "Authorization": f"bearer {access_token}",
                "Content-Type": "application/json"
            }

            client = HttpClient.get_client(force_ipv6=False)
            response = await client.post(url, json=payload, headers=headers, timeout=12.0)

            if response.status_code == 200:
                res_data = response.json()
                body = res_data.get("body", {}) or {}
                head = res_data.get("head", {}) or {}
                
                if head.get("status") == "0" and body.get("Status") == 0:
                    return {
                        "success": True,
                        "order_id": str(body.get("BrokerOrderID")),
                        "broker_order_id": str(body.get("BrokerOrderID")),
                        "message": body.get("Message", "Order placed successfully.")
                    }
                else:
                    err = body.get("Message", head.get("statusDescription", "Order execution failed."))
                    return {"success": False, "message": err}
            else:
                return {"success": False, "message": f"5Paisa API returned status {response.status_code}"}
        except Exception as e:
            logger.error(f"Error placing order via 5Paisa: {str(e)}")
            return {"success": False, "message": str(e)}

    @classmethod
    async def cancel_order(cls, client_id: str, access_token: str, order_id: str) -> Dict[str, Any]:
        """Cancels a pending order via 5Paisa CancelOrderRequest API."""
        try:
            api_key, _ = await cls._get_fivepaisa_credentials(client_id)
            url = "https://Openapi.5paisa.com/VendorsAPI/Service1.svc/V1/CancelOrderRequest"
            
            # 5Paisa requires the Exchange Order ID to cancel
            orders = await cls.fetch_orders(client_id, access_token)
            exch_order_id = None
            for o in orders:
                if str(o.get("order_id")) == str(order_id) or str(o.get("broker_order_id")) == str(order_id):
                    exch_order_id = o.get("exchange_order_id")
                    break

            if not exch_order_id or exch_order_id == "0":
                exch_order_id = order_id  # Fallback

            payload = {
                "head": {
                    "key": api_key
                },
                "body": {
                    "ExchOrderID": exch_order_id
                }
            }

            headers = {
                "Authorization": f"bearer {access_token}",
                "Content-Type": "application/json"
            }

            client = HttpClient.get_client(force_ipv6=False)
            response = await client.post(url, json=payload, headers=headers, timeout=10.0)

            if response.status_code == 200:
                res_data = response.json()
                body = res_data.get("body", {}) or {}
                head = res_data.get("head", {}) or {}
                
                if head.get("status") == "0" and body.get("Status") == 0:
                    return {"success": True, "message": "Order cancelled successfully."}
                else:
                    err = body.get("Message", head.get("statusDescription", "Cancellation failed."))
                    return {"success": False, "message": err}
        except Exception as e:
            logger.error(f"Error cancelling 5Paisa order: {str(e)}")
            return {"success": False, "message": str(e)}

    @classmethod
    async def exit_all_positions(cls, client_id: str, access_token: str) -> Dict[str, Any]:
        """Loops through active positions and exits them at market price."""
        try:
            positions = await cls.fetch_positions(client_id, access_token)
            active_positions = [p for p in positions if int(p.get("qty", 0)) != 0]

            success_count = 0
            for pos in active_positions:
                side = "SELL" if int(pos["qty"]) > 0 else "BUY"
                exit_order = {
                    "symbol": pos["symbol"],
                    "qty": abs(int(pos["qty"])),
                    "side": side,
                    "price": 0.0,
                    "product": pos["product"]
                }
                res = await cls.execute_order(client_id, access_token, exit_order)
                if res.get("success"):
                    success_count += 1
            
            return {
                "success": True, 
                "message": f"Successfully exited {success_count} out of {len(active_positions)} active positions."
            }
        except Exception as e:
            logger.error(f"Error exiting all positions on 5Paisa: {str(e)}")
            return {"success": False, "message": str(e)}

    @classmethod
    async def fetch_historical_candles(
        cls, symbol: str, interval: str, security_id: str, access_token: str
    ) -> Dict[str, Any]:
        """Retrieves historical candle data from 5Paisa openapi V2 historical endpoint."""
        try:
            scrip_code, exchange, exchange_type, _ = await cls.resolve_fivepaisa_scrip_code(symbol)

            # Map interval
            interval_map = {
                "3min": "5m",
                "5min": "5m",
                "10min": "10m",
                "1hour": "60m",
                "1D": "1d",
                "1W": "1d",
                "1M": "1d",
                "1Y": "1d"
            }
            p5_interval = interval_map.get(interval, "1d")

            # Determine date range (standard 60 days for daily, 5 days for intraday)
            from datetime import datetime, timezone, timedelta
            to_date = datetime.now(timezone.utc)
            is_intraday = interval in ("3min", "5min", "10min", "1hour")
            days_to_fetch = 5 if is_intraday else 60
            if interval == "1W":
                days_to_fetch = 365
            elif interval == "1M":
                days_to_fetch = 1095
            elif interval == "1Y":
                days_to_fetch = 3650
                
            from_date = to_date - timedelta(days=days_to_fetch)
            
            from_str = from_date.strftime("%Y-%m-%d")
            end_str = to_date.strftime("%Y-%m-%d")

            url = f"https://openapi.5paisa.com/V2/historical/{exchange}/{exchange_type}/{scrip_code}/{p5_interval}?from={from_str}&end={end_str}"
            headers = {
                "Authorization": f"Bearer {access_token}",
                "Content-Type": "application/json"
            }

            client = HttpClient.get_client(force_ipv6=False)
            response = await client.get(url, headers=headers, timeout=15.0)

            if response.status_code == 200:
                res_data = response.json()
                if res_data.get("status") == "success":
                    candles_raw = res_data.get("data", {}).get("candles", []) or []
                    
                    formatted_candles = []
                    for c in candles_raw:
                        if len(c) >= 6:
                            time_str = c[0]
                            if "T" not in time_str:
                                time_str = f"{time_str}T00:00:00" if len(time_str) == 10 else time_str
                            
                            formatted_candles.append({
                                "time": time_str,
                                "open": float(c[1]),
                                "high": float(c[2]),
                                "low": float(c[3]),
                                "close": float(c[4]),
                                "volume": int(c[5])
                            })
                    return {"success": True, "data": formatted_candles}
            
            return {"success": False, "message": f"5Paisa chart API returned status code {response.status_code}"}
        except Exception as e:
            logger.error(f"Error fetching 5Paisa historical candles: {str(e)}")
            return {"success": False, "message": str(e)}

    @classmethod
    async def fetch_market_quote(cls, symbol: str, exchange: str, security_id: str, access_token: str, client_id: str) -> Dict[str, Any]:
        """Retrieves snapshot quote via /MarketSnapshot endpoint."""
        try:
            api_key, _ = await cls._get_fivepaisa_credentials(client_id)
            url = "https://Openapi.5paisa.com/VendorsAPI/Service1.svc/MarketSnapshot"
            headers = {
                "Authorization": f"bearer {access_token}",
                "Content-Type": "application/json"
            }
            
            scrip_code, exchange_resolved, exchange_type, _ = await cls.resolve_fivepaisa_scrip_code(symbol)

            payload = {
                "head": {
                    "key": api_key
                },
                "body": {
                    "ClientCode": client_id,
                    "Data": [
                        {
                            "Exch": exchange_resolved,
                            "ExchType": exchange_type,
                            "ScripCode": scrip_code
                        }
                    ]
                }
            }

            client = HttpClient.get_client(force_ipv6=False)
            response = await client.post(url, json=payload, headers=headers, timeout=10.0)

            if response.status_code == 200:
                res_data = response.json()
                body = res_data.get("body", {}) or {}
                data_list = body.get("Data", []) or []
                if data_list:
                    quote = data_list[0]
                    last_price = float(quote.get("LastRate", 0.0))
                    close_val = float(quote.get("PClose", last_price))
                    change = round(last_price - close_val, 2)
                    
                    return {
                        "success": True,
                        "symbol": symbol,
                        "exchange": exchange,
                        "last_price": last_price,
                        "change": change,
                        "ohlc": {
                            "open": float(quote.get("OpenRate", 0.0)),
                            "high": float(quote.get("High", 0.0)),
                            "low": float(quote.get("Low", 0.0)),
                            "close": close_val,
                        },
                        "volume": int(quote.get("TotalQty", 0)),
                        "change_percentage": float(quote.get("ChgPcnt", 0.0))
                    }
            
            return {"success": False, "message": f"5Paisa API returned status code {response.status_code}"}
        except Exception as e:
            logger.error(f"Error fetching 5Paisa quote: {str(e)}")
            return {"success": False, "message": str(e)}

    @classmethod
    async def calculate_multi_order_margin(cls, client_id: str, access_token: str, orders: List[Dict[str, Any]], cover_positions: str = "N") -> Dict[str, Any]:
        """Calculates combined required margin for a list of orders via MultiOrderMargin API."""
        try:
            api_key, _ = await cls._get_fivepaisa_credentials(client_id)
            url = "https://Openapi.5paisa.com/VendorsAPI/Service1.svc/MultiOrderMargin"
            headers = {
                "Authorization": f"bearer {access_token}",
                "Content-Type": "application/json"
            }

            formatted_orders = []
            for o in orders:
                symbol = o.get("symbol", "")
                scrip_code, exchange, exchange_type, _ = await cls.resolve_fivepaisa_scrip_code(symbol)
                side = o.get("side", o.get("action", "BUY")).upper()
                order_type = "B" if side in ["BUY", "B"] else "S"
                
                formatted_orders.append({
                    "Exch": exchange,
                    "ExchType": exchange_type,
                    "ScripCode": scrip_code,
                    "ScripData": "",
                    "PlaceModifyCancel": o.get("action_type", "P"),
                    "OrderType": order_type,
                    "Price": float(o.get("price", 0.0)),
                    "Qty": int(o.get("qty", 1)),
                    "IsIntraday": o.get("product", "MARGIN").upper() == "INTRADAY"
                })

            payload = {
                "head": {
                    "key": api_key
                },
                "body": {
                    "ClientCode": client_id,
                    "CoverPositions": cover_positions,
                    "Orders": formatted_orders
                }
            }

            client = HttpClient.get_client(force_ipv6=False)
            response = await client.post(url, json=payload, headers=headers, timeout=12.0)

            if response.status_code == 200:
                res_data = response.json()
                body = res_data.get("body", {}) or {}
                return {
                    "success": True,
                    "available_margin": float(body.get("AvailableMargin", 0.0)),
                    "total_margin_required": float(body.get("TotalMarginRequired", 0.0)),
                    "message": body.get("Message", "Success")
                }

            return {"success": False, "message": f"API returned status code {response.status_code}"}
        except Exception as e:
            logger.error(f"Error calculating 5Paisa multi-order margin: {str(e)}")
            return {"success": False, "message": str(e)}

    @classmethod
    async def bulk_fetch_prices(cls, client_id: str, access_token: str, symbols_info: List[Any]) -> Dict[str, float]:
        """Stub bulk price fetch for 5Paisa."""
        return {}
