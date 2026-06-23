import json
import time
import logging
from typing import Dict, List, Any
import httpx
from app.core.http_client import HttpClient
from app.services.broker_gateway import get_gateway_cached_data, set_gateway_cached_data

logger = logging.getLogger("app.services.fyers_service")

class FyersService:
    """
    Service adapter for Fyers V3 REST API.
    Uses Bearer authentication to fetch profiles, holdings, positions, and execute orders.
    """
    BASE_URL = "https://api-t1.fyers.in/api/v3"
    DATA_BASE_URL = "https://api-t1.fyers.in/data"
    _credentials_cache = {}

    @classmethod
    async def _get_broker_credentials(cls, client_id: str) -> tuple:
        """Returns (client_id, api_key) for the given Fyers account and updates cache."""
        cid = client_id.strip() if client_id else ""
        if not cid:
            return "", ""
        
        # Check cache first
        if cid in cls._credentials_cache:
            return cid, cls._credentials_cache[cid]
        
        try:
            from app.db.session import async_session_maker
            from app.db.models import Broker
            from sqlalchemy.future import select
            async with async_session_maker() as db:
                result = await db.execute(
                    select(Broker).filter(
                        Broker.broker_name == "Fyers",
                        (Broker.client_id == cid) | (Broker.id == cid)
                    )
                )
                broker = result.scalars().first()
                if broker:
                    actual_cid = broker.client_id
                    api_key = broker.api_key
                    cls._credentials_cache[actual_cid] = api_key
                    cls._credentials_cache[broker.id] = api_key
                    return actual_cid, api_key
        except Exception as e:
            logger.error(f"Error fetching Fyers broker credentials: {e}")
        return cid, ""

    @classmethod
    def _extract_client_id(cls, access_token: str) -> str:
        import base64
        import json
        try:
            parts = access_token.split(".")
            if len(parts) >= 2:
                payload_b64 = parts[1]
                payload_b64 += "=" * ((4 - len(payload_b64) % 4) % 4)
                payload_data = json.loads(base64.urlsafe_b64decode(payload_b64).decode("utf-8"))
                return (
                    payload_data.get("appid") or 
                    payload_data.get("client_id") or 
                    payload_data.get("sub") or 
                    payload_data.get("userId") or 
                    ""
                )
        except Exception:
            pass
        return ""

    @classmethod
    def _headers(cls, access_token: str, client_id: str = "", api_key: str = "") -> Dict[str, str]:
        # Prioritize extracting the developer App ID (appid) from access_token
        cid = api_key.strip() if api_key else ""
        if not cid and client_id:
            cid = cls._credentials_cache.get(client_id.strip())
        if not cid:
            # Check if any cached api_key exists
            if cls._credentials_cache:
                cid = list(cls._credentials_cache.values())[0]
        if not cid:
            cid = cls._extract_client_id(access_token)
        if not cid:
            cid = client_id.strip() if client_id else ""
        
        auth_header = f"{cid}:{access_token}" if cid else f"Bearer {access_token}"
        return {
            "Authorization": auth_header,
            "Content-Type": "application/json",
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
        }

    @classmethod
    async def fetch_funds(cls, client_id: str, access_token: str) -> Dict[str, Any]:
        """Retrieves unified margin and liquidity balances from Fyers V3 /funds."""
        try:
            cid, api_key = await cls._get_broker_credentials(client_id)
            url = f"{cls.BASE_URL}/funds"
            client = HttpClient.get_client(force_ipv6=False)
            response = await client.get(url, headers=cls._headers(access_token, client_id=cid, api_key=api_key), timeout=10.0)
            
            if response.status_code == 200:
                res_data = response.json()
                if res_data.get("s") == "ok" and "fund_limit" in res_data:
                    fund_limit = res_data["fund_limit"]
                    
                    cash = 0.0
                    collateral = 0.0
                    utilised = 0.0
                    available = 0.0
                    
                    for item in fund_limit:
                        title = item.get("title", "").strip().lower()
                        id_val = item.get("id")
                        amount = float(item.get("equityAmount", 0.0))
                        
                        if title == "total balance" or id_val == 1:
                            cash = amount
                        elif title == "utilized amount" or id_val == 2:
                            utilised = amount
                        elif title == "collaterals" or id_val == 5:
                            collateral = amount
                        elif title == "available balance" or id_val == 10:
                            available = amount

                    return {
                        "broker": "FYERS",
                        "client_id": client_id,
                        "cash": cash,
                        "collateral": collateral,
                        "utilised": utilised,
                        "available": available,
                    }
            else:
                logger.error(f"Fyers fetch_funds returned status {response.status_code}: {response.text}")
        except Exception as e:
            logger.error(f"Error calling Fyers Funds API: {str(e)}")

        return {
            "broker": "FYERS",
            "client_id": client_id,
            "cash": 0.0,
            "collateral": 0.0,
            "utilised": 0.0,
            "available": 0.0,
        }

    @classmethod
    async def fetch_positions(cls, client_id: str, access_token: str) -> List[Dict[str, Any]]:
        """Retrieves active day positions from Fyers V3 /positions."""
        cache_key = f"positions:FYERS:{client_id}"
        cached_val = get_gateway_cached_data(cache_key, 5.0)
        if cached_val is not None:
            return cached_val

        try:
            cid, api_key = await cls._get_broker_credentials(client_id)
            url = f"{cls.BASE_URL}/positions"
            client = HttpClient.get_client(force_ipv6=False)
            response = await client.get(url, headers=cls._headers(access_token, client_id=cid, api_key=api_key), timeout=10.0)
            
            if response.status_code == 200:
                res_data = response.json()
                if res_data.get("s") == "ok" and "netPositions" in res_data:
                    net_positions = res_data["netPositions"]
                    mapped_positions = []
                    
                    for p in net_positions:
                        net_qty = int(p.get("qty", 0))
                        buy_qty = int(p.get("buyQty", 0))
                        sell_qty = int(p.get("sellQty", 0))
                        
                        is_closed = net_qty == 0
                        pos_type = "SELL" if net_qty < 0 else "BUY"
                        if net_qty == 0:
                            pos_type = "SELL" if sell_qty >= buy_qty else "BUY"
                        
                        avg_price = float(p.get("netAvg", 0.0))
                        pnl = float(p.get("pl", 0.0))
                        realized_pnl = float(p.get("realized_profit", 0.0))
                        unrealized_pnl = pnl - realized_pnl
                        
                        # Product type mapping
                        product = p.get("productType", "MARGIN").upper()
                        product_mapped = "INTRADAY" if product == "INTRADAY" else "MARGIN"

                        # Extract symbol exchange
                        symbol = p.get("symbol", "")
                        exchange = "NSE"
                        if ":" in symbol:
                            exchange = symbol.split(":")[0].upper()

                        mapped_positions.append({
                            "symbol": symbol,
                            "exchange": exchange,
                            "type": pos_type,
                            "qty": net_qty,
                            "is_closed": is_closed,
                            "avg_price": avg_price,
                            "current_price": float(p.get("ltp", avg_price)),
                            "pnl": pnl,
                            "day_pnl": pnl,
                            "realized_pnl": realized_pnl,
                            "unrealized_pnl": unrealized_pnl,
                            "multiplier": 1,
                            "security_id": str(p.get("fyToken", "")),
                            "buy_qty": buy_qty,
                            "sell_qty": sell_qty,
                            "buy_avg": float(p.get("buyAvg", 0.0)),
                            "sell_avg": float(p.get("sellAvg", 0.0)),
                            "product": product_mapped,
                        })
                        
                    set_gateway_cached_data(cache_key, mapped_positions)
                    return mapped_positions
            else:
                logger.error(f"Fyers fetch_positions returned status {response.status_code}: {response.text}")
        except Exception as e:
            logger.error(f"Error calling Fyers Positions API: {str(e)}")

        return []

    @classmethod
    async def fetch_holdings(cls, client_id: str, access_token: str) -> List[Dict[str, Any]]:
        """Retrieves equity holdings from Fyers V3 /holdings."""
        cache_key = f"holdings:FYERS:{client_id}"
        cached_val = get_gateway_cached_data(cache_key, 10.0)
        if cached_val is not None:
            return cached_val

        try:
            cid, api_key = await cls._get_broker_credentials(client_id)
            url = f"{cls.BASE_URL}/holdings"
            client = HttpClient.get_client(force_ipv6=False)
            response = await client.get(url, headers=cls._headers(access_token, client_id=cid, api_key=api_key), timeout=10.0)
            
            if response.status_code == 200:
                res_data = response.json()
                if res_data.get("s") == "ok" and "holdings" in res_data:
                    holdings_list = res_data["holdings"]
                    mapped_holdings = []
                    
                    for h in holdings_list:
                        qty = int(h.get("quantity", 0))
                        avg_prc = float(h.get("costPrice", 0.0))
                        ltp = float(h.get("ltp", avg_prc))
                        pnl = float(h.get("pl", (ltp - avg_prc) * qty))
                        
                        symbol = h.get("symbol", "")
                        exchange = "NSE"
                        if ":" in symbol:
                            exchange = symbol.split(":")[0].upper()

                        mapped_holdings.append({
                            "symbol": symbol,
                            "name": symbol,
                            "qty": qty,
                            "avg_price": avg_prc,
                            "current_price": ltp,
                            "pnl": pnl,
                            "invested_value": avg_prc * qty,
                            "current_value": ltp * qty,
                            "security_id": str(h.get("fyToken", "")),
                            "exchange": exchange,
                        })
                    set_gateway_cached_data(cache_key, mapped_holdings)
                    return mapped_holdings
            else:
                logger.error(f"Fyers fetch_holdings returned status {response.status_code}: {response.text}")
        except Exception as e:
            logger.error(f"Error calling Fyers Holdings API: {str(e)}")

        return []

    @classmethod
    async def fetch_orders(cls, client_id: str, access_token: str) -> List[Dict[str, Any]]:
        """Retrieves daily order book from Fyers V3 /orders."""
        cache_key = f"orders:FYERS:{client_id}"
        cached_val = get_gateway_cached_data(cache_key, 5.0)
        if cached_val is not None:
            return cached_val

        try:
            cid, api_key = await cls._get_broker_credentials(client_id)
            url = f"{cls.BASE_URL}/orders"
            client = HttpClient.get_client(force_ipv6=False)
            response = await client.get(url, headers=cls._headers(access_token, client_id=cid, api_key=api_key), timeout=10.0)
            
            if response.status_code == 200:
                res_data = response.json()
                if res_data.get("s") == "ok" and "orderBook" in res_data:
                    order_book = res_data["orderBook"]
                    mapped_orders = []
                    
                    for o in order_book:
                        status_raw = int(o.get("status", 6))
                        status_mapped = "PENDING"
                        if status_raw == 2:
                            status_mapped = "COMPLETE"
                        elif status_raw == 1:
                            status_mapped = "CANCELLED"
                        elif status_raw in [5, 7]:
                            status_mapped = "REJECTED"
                        
                        symbol = o.get("symbol", "")
                        exchange = "NSE"
                        if ":" in symbol:
                            exchange = symbol.split(":")[0].upper()

                        mapped_orders.append({
                            "order_id": str(o.get("id", "")),
                            "broker_order_id": str(o.get("id", "")),
                            "exchange_order_id": str(o.get("exchOrdId", "0")),
                            "symbol": symbol,
                            "exchange": exchange,
                            "side": "BUY" if int(o.get("side", 1)) == 1 else "SELL",
                            "qty": int(o.get("qty", 0)),
                            "pending_qty": int(o.get("remainingQuantity", 0)),
                            "filled_qty": int(o.get("filledQty", 0)),
                            "price": float(o.get("limitPrice", 0.0)),
                            "avg_price": float(o.get("avgPrice", 0.0)),
                            "status": status_mapped,
                            "order_type": "MARKET" if int(o.get("type", 2)) == 2 else "LIMIT",
                            "product": "INTRADAY" if o.get("productType") == "INTRADAY" else "MARGIN",
                            "rejection_reason": o.get("message", ""),
                        })
                    set_gateway_cached_data(cache_key, mapped_orders)
                    return mapped_orders
            else:
                logger.error(f"Fyers fetch_orders returned status {response.status_code}: {response.text}")
        except Exception as e:
            logger.error(f"Error calling Fyers Orders API: {str(e)}")

        return []

    @classmethod
    async def execute_order(cls, client_id: str, access_token: str, order_data: Dict[str, Any]) -> Dict[str, Any]:
        """Places a buy or sell order via Fyers V3 /orders."""
        try:
            cid, api_key = await cls._get_broker_credentials(client_id)
            url = f"{cls.BASE_URL}/orders"
            
            symbol = (order_data.get("symbol") or order_data.get("trading_symbol") or "").upper().strip()
            qty = int(order_data.get("qty") or order_data.get("quantity") or 1)
            side_raw = order_data.get("side") or order_data.get("action") or order_data.get("transaction_type") or "BUY"
            side = 1 if side_raw.upper() in ["BUY", "B"] else -1
            
            price = float(order_data.get("price", 0.0))
            trigger_price = float(order_data.get("trigger_price", 0.0))
            is_market = price <= 0.0
            
            order_type_raw = str(order_data.get("order_type") or "").upper()
            if order_type_raw == "SL" or trigger_price > 0.0:
                order_type = 4 if is_market else 3
            else:
                order_type = 2 if is_market else 1
            
            product = order_data.get("product", "MARGIN").upper()
            product_type = "INTRADAY" if product == "INTRADAY" else "MARGIN"
            if "CE" in symbol or "PE" in symbol or "FUT" in symbol:
                product_type = "INTRADAY" if product == "INTRADAY" else "MARGIN"
            else:
                if product != "INTRADAY":
                    product_type = "CNC"
 
            payload = {
                "symbol": symbol,
                "qty": qty,
                "type": order_type,
                "side": side,
                "productType": product_type,
                "limitPrice": price if order_type in [1, 3] else 0.0,
                "stopPrice": trigger_price if order_type in [3, 4] else 0.0,
                "validity": "DAY",
                "disclosedQty": 0,
                "offlineOrder": False,
                "orderTag": "touchx"
            }
 
            headers = cls._headers(access_token, client_id=cid, api_key=api_key)

            client = HttpClient.get_client(force_ipv6=False)
            response = await client.post(
                url,
                json=payload,
                headers=headers,
                timeout=15.0
            )
            
            # Write diagnostic info to log file
            try:
                with open("fyers_order_placement_debug.txt", "w") as df:
                    df.write(f"URL: {url}\n")
                    # Mask access token for security
                    masked_headers = dict(headers)
                    if "Authorization" in masked_headers:
                        auth_parts = masked_headers["Authorization"].split(":")
                        if len(auth_parts) == 2:
                            masked_headers["Authorization"] = f"{auth_parts[0]}:MASKED_TOKEN"
                    df.write(f"HEADERS: {masked_headers}\n")
                    df.write(f"PAYLOAD: {payload}\n")
                    df.write(f"RESPONSE STATUS: {response.status_code}\n")
                    df.write(f"RESPONSE TEXT: {response.text}\n")
            except Exception as e_log:
                logger.error(f"Error writing diagnostic order log: {e_log}")
            
            if response.status_code == 200:
                res_data = response.json()
                if res_data.get("s") == "ok":
                    order_id = str(res_data.get("id"))
                    return {
                        "success": True,
                        "order_id": order_id,
                        "broker_order_id": order_id,
                        "message": "Order placed successfully via Fyers API v3."
                    }
                else:
                    err = res_data.get("message", "Fyers order placement failed.")
                    return {"success": False, "message": err}
            else:
                return {"success": False, "message": f"Fyers API returned status {response.status_code}: {response.text}"}
        except Exception as e:
            logger.error(f"Error placing order via Fyers: {str(e)}")
            return {"success": False, "message": str(e)}

    @classmethod
    async def cancel_order(cls, client_id: str, access_token: str, order_id: str) -> Dict[str, Any]:
        """Cancels a pending order via Fyers V3 /orders."""
        try:
            url = f"{cls.BASE_URL}/orders"
            payload = {"id": order_id}
            
            client = HttpClient.get_client(force_ipv6=False)
            response = await client.delete(
                url,
                json=payload,
                headers=cls._headers(access_token),
                timeout=10.0
            )
            
            if response.status_code == 200:
                res_data = response.json()
                if res_data.get("s") == "ok":
                    return {"success": True, "message": "Order cancelled successfully."}
                else:
                    err = res_data.get("message", "Fyers order cancellation failed.")
                    return {"success": False, "message": err}
            else:
                return {"success": False, "message": f"Fyers API returned status {response.status_code}: {response.text}"}
        except Exception as e:
            logger.error(f"Error cancelling Fyers order: {str(e)}")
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
            logger.error(f"Error exiting all positions on Fyers: {str(e)}")
            return {"success": False, "message": str(e)}

    @classmethod
    async def fetch_market_quote(cls, symbol: str, exchange: str, security_id: str, access_token: str, client_id: str) -> Dict[str, Any]:
        """Retrieves snapshot quote via Fyers V3 /quotes."""
        try:
            sym = symbol.upper().strip()
            if security_id and ":" in security_id:
                fyers_symbol = security_id
            elif sym == "NIFTY":
                fyers_symbol = "NSE:NIFTY50-INDEX"
            elif sym == "BANKNIFTY":
                fyers_symbol = "NSE:NIFTYBANK-INDEX"
            elif sym == "FINNIFTY":
                fyers_symbol = "NSE:FINNIFTY-INDEX"
            elif sym == "MIDCPNIFTY":
                fyers_symbol = "NSE:MIDCPNIFTY-INDEX"
            elif sym == "SENSEX":
                fyers_symbol = "BSE:SENSEX-INDEX"
            elif sym == "BANKEX":
                fyers_symbol = "BSE:BANKEX-INDEX"
            elif ":" not in sym:
                ex = exchange.upper().strip() if exchange else "NSE"
                fyers_symbol = f"{ex}:{sym}-EQ"
            else:
                fyers_symbol = sym

            url = f"{cls.DATA_BASE_URL}/quotes?symbols={fyers_symbol}"
            client = HttpClient.get_client(force_ipv6=False)
            response = await client.get(url, headers=cls._headers(access_token), timeout=10.0)
            
            if response.status_code == 200:
                res_data = response.json()
                if res_data.get("s") == "ok" and "d" in res_data:
                    quotes_data = res_data["d"]
                    for quote in quotes_data:
                        if quote.get("n") == fyers_symbol:
                            v = quote.get("v", {})
                            lp = float(v.get("lp", 0.0))
                            return {
                                "success": True,
                                "symbol": symbol,
                                "exchange": exchange,
                                "last_price": lp,
                                "open": float(v.get("open_price", 0.0)),
                                "high": float(v.get("high_price", 0.0)),
                                "low": float(v.get("low_price", 0.0)),
                                "close": float(v.get("prev_close_price", 0.0)),
                                "volume": int(v.get("volume", 0)),
                                "average_price": float(v.get("avg_price", 0.0)),
                                "change_percentage": float(v.get("chp", 0.0)),
                            }
            else:
                logger.error(f"Fyers fetch_market_quote returned status {response.status_code}: {response.text}")
        except Exception as e:
            logger.error(f"Error fetching market quote via Fyers: {e}")
            
        return {"success": False, "message": "Fyers quote fetch failed."}

    @classmethod
    async def bulk_fetch_prices(cls, client_id: str, access_token: str, symbols_info: List[Any]) -> Dict[str, float]:
        """Stub bulk price fetch for Fyers."""
        return {}

    @classmethod
    async def subscribe_symbols(cls, access_token: str, symbols: List[str]) -> Dict[str, Any]:
        """
        Subscribes to market data for a list of symbols via PUT /DataApi.
        """
        try:
            url = f"{cls.DATA_BASE_URL}/DataApi"
            payload = {"symbols": symbols}
            client = HttpClient.get_client(force_ipv6=False)
            response = await client.put(url, headers=cls._headers(access_token), json=payload, timeout=10.0)
            if response.status_code == 200:
                return response.json()
            else:
                logger.error(f"Fyers subscribe_symbols returned status {response.status_code}: {response.text}")
                return {"s": "error", "message": f"HTTP {response.status_code}: {response.text}"}
        except Exception as e:
            logger.error(f"Error subscribing Fyers symbols: {str(e)}")
            return {"s": "error", "message": str(e)}

    @classmethod
    async def unsubscribe_symbols(cls, access_token: str, symbols: List[str]) -> Dict[str, Any]:
        """
        Unsubscribes from market data for a list of symbols via DELETE /DataApi.
        """
        try:
            url = f"{cls.DATA_BASE_URL}/DataApi"
            payload = {"symbols": symbols}
            client = HttpClient.get_client(force_ipv6=False)
            response = await client.request(
                "DELETE",
                url,
                headers=cls._headers(access_token),
                json=payload,
                timeout=10.0
            )
            if response.status_code == 200:
                return response.json()
            else:
                logger.error(f"Fyers unsubscribe_symbols returned status {response.status_code}: {response.text}")
                return {"s": "error", "message": f"HTTP {response.status_code}: {response.text}"}
        except Exception as e:
            logger.error(f"Error unsubscribing Fyers symbols: {str(e)}")
            return {"s": "error", "message": str(e)}

    @classmethod
    async def get_subscribed_quotes(cls, access_token: str) -> Dict[str, Any]:
        """
        Fetches quotes for all currently subscribed symbols via GET /DataApi.
        """
        try:
            url = f"{cls.DATA_BASE_URL}/DataApi"
            client = HttpClient.get_client(force_ipv6=False)
            response = await client.get(url, headers=cls._headers(access_token), timeout=10.0)
            if response.status_code == 200:
                return response.json()
            else:
                logger.error(f"Fyers get_subscribed_quotes returned status {response.status_code}: {response.text}")
                return {"s": "error", "message": f"HTTP {response.status_code}: {response.text}"}
        except Exception as e:
            logger.error(f"Error fetching subscribed Fyers quotes: {str(e)}")
            return {"s": "error", "message": str(e)}


    @classmethod
    async def fetch_historical_candles(
        cls, symbol: str, interval: str, security_id: str, access_token: str
    ) -> Dict[str, Any]:
        """
        Retrieves historical candle data from Fyers Open API V3 history endpoint.
        """
        sym = symbol.upper().strip()
        if security_id and ":" in security_id:
            fyers_symbol = security_id
        elif sym == "NIFTY":
            fyers_symbol = "NSE:NIFTY50-INDEX"
        elif sym == "BANKNIFTY":
            fyers_symbol = "NSE:NIFTYBANK-INDEX"
        elif sym == "FINNIFTY":
            fyers_symbol = "NSE:FINNIFTY-INDEX"
        elif sym == "MIDCPNIFTY":
            fyers_symbol = "NSE:MIDCPNIFTY-INDEX"
        elif sym == "SENSEX":
            fyers_symbol = "BSE:SENSEX-INDEX"
        elif sym == "BANKEX":
            fyers_symbol = "BSE:BANKEX-INDEX"
        elif ":" not in sym:
            fyers_symbol = f"NSE:{sym}-EQ"
        else:
            fyers_symbol = sym

        # Normalize interval strings
        interval_map = {
            "1m": "1",
            "1min": "1",
            "1minute": "1",
            "3m": "3",
            "3min": "3",
            "5m": "5",
            "5min": "5",
            "10m": "10",
            "10min": "10",
            "15m": "15",
            "15min": "15",
            "30m": "30",
            "30min": "30",
            "1h": "60",
            "1hour": "60",
            "1D": "D",
            "day": "D",
            "3D": "3D",
            "1W": "W",
            "1M": "M"
        }
        resolution = interval_map.get(interval, "1")
        is_intraday = resolution not in ["D", "3D", "W", "M"]

        # Select dynamic range window
        days_to_fetch = 5 if is_intraday else 60
        if interval == "1W":
            days_to_fetch = 365
        elif interval == "1M":
            days_to_fetch = 1095

        from datetime import datetime, timedelta, timezone
        ist_offset = timezone(timedelta(hours=5, minutes=30))
        to_date_dt = datetime.now(ist_offset)
        from_date_dt = to_date_dt - timedelta(days=days_to_fetch)

        range_from = from_date_dt.strftime("%Y-%m-%d")
        range_to = to_date_dt.strftime("%Y-%m-%d")

        try:
            url = f"{cls.DATA_BASE_URL}/history"
            params = {
                "symbol": fyers_symbol,
                "resolution": resolution,
                "date_format": "1",
                "range_from": range_from,
                "range_to": range_to,
                "cont_flag": "1"
            }
            client = HttpClient.get_client(force_ipv6=False)
            response = await client.get(url, headers=cls._headers(access_token), params=params, timeout=15.0)

            if response.status_code == 200:
                res_data = response.json()
                if res_data.get("s") == "ok" and "candles" in res_data:
                    candles_raw = res_data["candles"]
                    candles = []
                    for row in candles_raw:
                        # Row structure: [timestamp, open, high, low, close, volume]
                        t_epoch = int(row[0])
                        if is_intraday:
                            time_val = t_epoch + 19800
                        else:
                            dt = datetime.fromtimestamp(t_epoch, tz=ist_offset)
                            time_val = dt.strftime("%Y-%m-%d")

                        candles.append({
                            "time": time_val,
                            "open": float(row[1]),
                            "high": float(row[2]),
                            "low": float(row[3]),
                            "close": float(row[4])
                        })
                    candles.sort(key=lambda x: x["time"])
                    return {"success": True, "data": candles}
                else:
                    err = res_data.get("message", "No candles found in response.")
                    try:
                        with open("fyers_candles_error.txt", "w") as f:
                            f.write(f"Response not ok: {res_data}\n")
                    except Exception:
                        pass
                    return {"success": False, "message": err}
            else:
                err_msg = f"Fyers API returned status {response.status_code}: {response.text}"
                try:
                    with open("fyers_candles_error.txt", "w") as f:
                        f.write(f"HTTP Error: {err_msg}\n")
                except Exception:
                    pass
                return {"success": False, "message": err_msg}
        except Exception as e:
            logger.error(f"Error fetching Fyers historical candles: {str(e)}")
            try:
                with open("fyers_candles_error.txt", "w") as f:
                    f.write(f"Exception: {str(e)}\n")
            except Exception:
                pass
            return {"success": False, "message": str(e)}

    @classmethod
    async def fetch_option_chain_expiries(cls, underlying_symbol: str, access_token: str) -> Dict[str, Any]:
        """
        Fetches option chain expiries list from Fyers API.
        """
        try:
            from datetime import datetime
            sym = underlying_symbol.upper().strip()
            if sym == "NIFTY":
                fyers_symbol = "NSE:NIFTY50-INDEX"
            elif sym == "BANKNIFTY":
                fyers_symbol = "NSE:NIFTYBANK-INDEX"
            elif sym == "FINNIFTY":
                fyers_symbol = "NSE:FINNIFTY-INDEX"
            elif sym == "MIDCPNIFTY":
                fyers_symbol = "NSE:MIDCPNIFTY-INDEX"
            elif sym == "SENSEX":
                fyers_symbol = "BSE:SENSEX-INDEX"
            elif sym == "BANKEX":
                fyers_symbol = "BSE:BANKEX-INDEX"
            else:
                fyers_symbol = f"NSE:{sym}-EQ"

            url = f"https://api-t1.fyers.in/data/options-chain-v3?symbol={fyers_symbol}&strikecount=1"
            client = HttpClient.get_client(force_ipv6=False)
            response = await client.get(url, headers=cls._headers(access_token), timeout=10.0)
            
            if response.status_code == 200:
                res_data = response.json()
                if res_data.get("s") == "ok" and "data" in res_data:
                    expiry_data = res_data["data"].get("expiryData", [])
                    formatted_expiries = []
                    for item in expiry_data:
                        try:
                            epoch_ts = int(item["expiry"])
                            dt = datetime.fromtimestamp(epoch_ts)
                            formatted_expiries.append(dt.strftime("%d-%b-%y").upper())
                        except Exception as parse_err:
                            logger.warning(f"Error parsing Fyers expiry item {item}: {parse_err}")
                    
                    return {"success": True, "data": formatted_expiries}
            
            logger.error(f"Fyers fetch_option_chain_expiries returned {response.status_code}: {response.text}")
            return {"success": False, "message": f"HTTP {response.status_code}: {response.text}"}
        except Exception as e:
            logger.error(f"Error fetching Fyers option chain expiries: {str(e)}")
            return {"success": False, "message": str(e)}

    @classmethod
    async def fetch_option_chain(cls, underlying_symbol: str, expiry: str, access_token: str) -> Dict[str, Any]:
        """
        Fetches the option chain data for a specific expiry date from Fyers API.
        """
        try:
            from datetime import datetime
            sym = underlying_symbol.upper().strip()
            if sym == "NIFTY":
                fyers_symbol = "NSE:NIFTY50-INDEX"
            elif sym == "BANKNIFTY":
                fyers_symbol = "NSE:NIFTYBANK-INDEX"
            elif sym == "FINNIFTY":
                fyers_symbol = "NSE:FINNIFTY-INDEX"
            elif sym == "MIDCPNIFTY":
                fyers_symbol = "NSE:MIDCPNIFTY-INDEX"
            elif sym == "SENSEX":
                fyers_symbol = "BSE:SENSEX-INDEX"
            elif sym == "BANKEX":
                fyers_symbol = "BSE:BANKEX-INDEX"
            else:
                fyers_symbol = f"NSE:{sym}-EQ"

            from datetime import timezone, timedelta
            ist_tz = timezone(timedelta(hours=5, minutes=30))
            try:
                dt = datetime.strptime(expiry, "%d-%b-%y")
            except Exception:
                try:
                    dt = datetime.strptime(expiry, "%Y-%m-%d")
                except Exception:
                    dt = datetime.now()

            dt_ist = datetime(dt.year, dt.month, dt.day, 15, 30, 0, tzinfo=ist_tz)
            epoch_ts = int(dt_ist.timestamp())

            url = f"https://api-t1.fyers.in/data/options-chain-v3?symbol={fyers_symbol}&strikecount=50&timestamp={epoch_ts}"
            client = HttpClient.get_client(force_ipv6=False)
            response = await client.get(url, headers=cls._headers(access_token), timeout=10.0)
            
            if response.status_code == 200:
                res_data = response.json()
                if res_data.get("s") == "ok" and "data" in res_data:
                    data_obj = res_data["data"]
                    options_chain = data_obj.get("optionsChain", [])
                    
                    # Extract underlying value from optionsChain if present
                    underlying_val = 0.0
                    for row in options_chain:
                        if row.get("option_type") == "" or row.get("strike_price") == -1:
                            underlying_val = float(row.get("ltp", 0.0))
                            break

                    if underlying_val <= 0.0:
                        try:
                            quote_res = await cls.fetch_market_quote(fyers_symbol, "NSE", "", access_token, "")
                            if quote_res.get("success"):
                                underlying_val = float(quote_res.get("last_price", 0.0))
                        except Exception as q_err:
                            logger.warning(f"Failed to fetch Fyers underlying LTP: {q_err}")

                    if underlying_val <= 0.0:
                        if "SENSEX" in sym:
                            underlying_val = 82500.0
                        elif "BANKNIFTY" in sym:
                            underlying_val = 55500.0
                        elif "FINNIFTY" in sym:
                            underlying_val = 26500.0
                        else:
                            underlying_val = 24000.0

                    # Group CE and PE flat rows by strike price
                    strikes_map = {}
                    for row in options_chain:
                        try:
                            strike = float(row.get("strike_price", 0.0))
                        except (TypeError, ValueError):
                            continue

                        if strike <= 0 or strike == -1:
                            continue

                        if strike not in strikes_map:
                            strikes_map[strike] = {
                                "strike_price": strike,
                                "ce": {"oi": 0, "ltp": 0.0, "security_id": "", "trading_symbol": "", "expiry_date": expiry},
                                "pe": {"oi": 0, "ltp": 0.0, "security_id": "", "trading_symbol": "", "expiry_date": expiry}
                            }

                        opt_type = row.get("option_type", "").upper()
                        sym_val = row.get("symbol", "")
                        
                        opt_data = {
                            "oi": int(row.get("oi", 0)),
                            "ltp": float(row.get("ltp", 0.0)),
                            "security_id": sym_val,
                            "trading_symbol": sym_val,
                            "expiry_date": expiry
                        }

                        if opt_type == "CE":
                            strikes_map[strike]["ce"] = opt_data
                        elif opt_type == "PE":
                            strikes_map[strike]["pe"] = opt_data

                    oc_list = list(strikes_map.values())
                    oc_list.sort(key=lambda x: x["strike_price"])

                    return {
                        "success": True,
                        "data": {
                            "underlying_value": round(underlying_val, 2),
                            "oc": oc_list
                        }
                    }

            logger.error(f"Fyers fetch_option_chain returned {response.status_code}: {response.text}")
            return {"success": False, "message": f"HTTP {response.status_code}: {response.text}"}
        except Exception as e:
            logger.error(f"Error fetching Fyers option chain: {str(e)}")
            return {"success": False, "message": str(e)}

    @classmethod
    async def subscribe_symbols(cls, access_token: str, symbols: List[str]) -> Dict[str, Any]:
        """Subscribes to dynamic symbols via Fyers DataApi PUT."""
        try:
            url = "https://api.fyers.in/data-rest/v3/DataApi"
            payload = {"symbols": symbols}
            client = HttpClient.get_client(force_ipv6=False)
            response = await client.put(url, json=payload, headers=cls._headers(access_token), timeout=10.0)
            if response.status_code == 200:
                return response.json()
            else:
                logger.error(f"Fyers subscribe_symbols returned {response.status_code}: {response.text}")
        except Exception as e:
            logger.error(f"Error subscribing Fyers symbols: {str(e)}")
        return {"s": "error", "message": "Failed to subscribe symbols"}

    @classmethod
    async def unsubscribe_symbols(cls, access_token: str, symbols: List[str]) -> Dict[str, Any]:
        """Unsubscribes from dynamic symbols via Fyers DataApi DELETE."""
        try:
            url = "https://api.fyers.in/data-rest/v3/DataApi"
            payload = {"symbols": symbols}
            client = HttpClient.get_client(force_ipv6=False)
            response = await client.request("DELETE", url, json=payload, headers=cls._headers(access_token), timeout=10.0)
            if response.status_code == 200:
                return response.json()
            else:
                logger.error(f"Fyers unsubscribe_symbols returned {response.status_code}: {response.text}")
        except Exception as e:
            logger.error(f"Error unsubscribing Fyers symbols: {str(e)}")
        return {"s": "error", "message": "Failed to unsubscribe symbols"}

    @classmethod
    async def get_subscribed_quotes(cls, access_token: str) -> Dict[str, Any]:
        """Fetches quotes for all currently subscribed symbols via Fyers DataApi GET."""
        try:
            url = "https://api.fyers.in/data-rest/v3/DataApi"
            client = HttpClient.get_client(force_ipv6=False)
            response = await client.get(url, headers=cls._headers(access_token), timeout=10.0)
            if response.status_code == 200:
                return response.json()
            else:
                logger.error(f"Fyers get_subscribed_quotes returned {response.status_code}: {response.text}")
        except Exception as e:
            logger.error(f"Error fetching Fyers subscribed quotes: {str(e)}")
        return {"s": "error", "message": "Failed to fetch subscribed quotes"}

