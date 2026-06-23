import time
import logging
import asyncio
import urllib.parse
from datetime import datetime, timezone, timedelta
from typing import Dict, List, Any
from app.core.http_client import HttpClient
from app.services.broker_gateway import (
    get_gateway_cached_data,
    set_gateway_cached_data,
    BrokerGatewayException
)
from app.services.angelone_instruments import AngelOneInstrumentManager

logger = logging.getLogger("app.services.angelone_service")


class AngelOneService:

    @classmethod
    async def _get_angelone_api_key(cls, client_id: str) -> str:
        from app.db.session import async_session_maker
        from app.db.models import Broker
        from sqlalchemy import select
        async with async_session_maker() as session:
            query = select(Broker.api_key).filter(
                Broker.client_id == client_id
            ).limit(1)
            result = await session.execute(query)
            val = result.scalar_one_or_none()
            return val or ""

    @classmethod
    async def _get_headers(cls, client_id: str, access_token: str) -> dict:
        api_key = await cls._get_angelone_api_key(client_id)
        return {
            "Content-Type": "application/json",
            "Accept": "application/json",
            "X-UserType": "USER",
            "X-SourceID": "WEB",
            "X-ClientLocalIP": "192.168.1.100",
            "X-ClientPublicIP": "106.193.147.98",
            "X-MACAddress": "02:00:00:00:00:00",
            "X-PrivateKey": api_key,
            "Authorization": f"Bearer {access_token}",
        }

    @classmethod
    async def fetch_funds(cls, client_id: str, access_token: str) -> Dict[str, Any]:
        """
        Retrieves fund balances from AngelOne SmartAPI user margins RMS connect.
        """
        cache_key = f"funds:ANGELONE:{client_id}"
        cached_val = get_gateway_cached_data(cache_key, 5.0)
        if cached_val:
            return cached_val

        try:
            url = "https://apiconnect.angelone.in/rest/secure/angelbroking/user/v1/getRMS"
            headers = await cls._get_headers(client_id, access_token)
            client = HttpClient.get_client(force_ipv6=False)
            start_time = time.time()
            response = await client.post(url, headers=headers, json={}, timeout=10.0)
            latency_ms = (time.time() - start_time) * 1000.0

            try:
                from app.core.monitoring import CloudWatchMonitoringService
                CloudWatchMonitoringService.record_metric(
                    name="DhanApiLatency",
                    value=latency_ms,
                    unit="Milliseconds",
                    dimensions={"Broker": "ANGELONE", "Operation": "FetchFunds"}
                )
            except Exception:
                pass

            if response.status_code == 200:
                res_data = response.json()
                if res_data.get("status") is True and "data" in res_data:
                    data = res_data["data"]
                    cash = float(data.get("availablecash", 0.0))
                    collateral = float(data.get("collateral", 0.0))
                    utilised = float(data.get("utiliseddebits", 0.0))
                    available = float(data.get("net", cash))

                    res_payload = {
                        "broker": "ANGELONE",
                        "client_id": client_id,
                        "cash": cash,
                        "collateral": collateral,
                        "utilised": utilised,
                        "available": available,
                    }
                    set_gateway_cached_data(cache_key, res_payload)

                    try:
                        from app.core.monitoring import CloudWatchMonitoringService
                        CloudWatchMonitoringService.record_metric(
                            name="BrokerGatewayStatus",
                            value=1.0,
                            unit="None",
                            dimensions={"Broker": "ANGELONE", "Operation": "FetchFunds"}
                        )
                    except Exception:
                        pass

                    return res_payload
                else:
                    logger.error(f"AngelOne RMS API error response: {res_data}")
            else:
                logger.error(f"AngelOne RMS API HTTP error status: {response.status_code}, response: {response.text}")

            try:
                from app.core.monitoring import CloudWatchMonitoringService
                CloudWatchMonitoringService.record_metric(
                    name="BrokerGatewayStatus",
                    value=0.0,
                    unit="None",
                    dimensions={"Broker": "ANGELONE", "Operation": "FetchFunds"}
                )
            except Exception:
                pass

        except Exception as e:
            logger.error(f"Error calling AngelOne margins RMS API: {str(e)}")

        return {
            "broker": "ANGELONE",
            "client_id": client_id,
            "cash": 0.0,
            "collateral": 0.0,
            "utilised": 0.0,
            "available": 0.0,
        }

    @classmethod
    async def fetch_positions(cls, client_id: str, access_token: str) -> List[Dict[str, Any]]:
        """
        Retrieves active intraday / positional segments positions.
        """
        cache_key = f"positions:ANGELONE:{client_id}"
        cached_val = get_gateway_cached_data(cache_key, 5.0)
        if cached_val is not None:
            return cached_val

        try:
            url = "https://apiconnect.angelone.in/rest/secure/angelbroking/order/v1/getPosition"
            headers = await cls._get_headers(client_id, access_token)
            client = HttpClient.get_client(force_ipv6=False)
            start_time = time.time()
            response = await client.get(url, headers=headers, timeout=10.0)
            latency_ms = (time.time() - start_time) * 1000.0

            try:
                from app.core.monitoring import CloudWatchMonitoringService
                CloudWatchMonitoringService.record_metric(
                    name="DhanApiLatency",
                    value=latency_ms,
                    unit="Milliseconds",
                    dimensions={"Broker": "ANGELONE", "Operation": "FetchPositions"}
                )
            except Exception:
                pass

            if response.status_code == 200:
                res_data = response.json()
                raw_positions = res_data.get("data", []) or []
                if raw_positions is None:
                    raw_positions = []

                def safe_int(val):
                    if val is None or str(val).strip() == "" or str(val).strip().lower() == "none":
                        return 0
                    try:
                        return int(float(val))
                    except (ValueError, TypeError):
                        return 0

                def safe_float(val):
                    if val is None or str(val).strip() == "" or str(val).strip().lower() == "none":
                        return 0.0
                    try:
                        return float(val)
                    except (ValueError, TypeError):
                        return 0.0

                mapped_positions = []
                for p in raw_positions:
                    qty = safe_int(p.get("netqty"))
                    buy_qty = safe_int(p.get("buyqty"))
                    sell_qty = safe_int(p.get("sellqty"))
                    is_closed = qty == 0

                    buy_avg = safe_float(p.get("buyavgprice"))
                    sell_avg = safe_float(p.get("sellavgprice"))
                    avg_price = safe_float(p.get("avgprice"))
                    if avg_price <= 0.0:
                        avg_price = buy_avg if qty >= 0 else sell_avg
                    if avg_price <= 0.0:
                        avg_price = buy_avg or sell_avg or 0.0

                    last_price = safe_float(p.get("ltp"))
                    pnl = safe_float(p.get("pnl"))
                    realized_pnl = safe_float(p.get("realisedpnlob"))
                    unrealized_pnl = safe_float(p.get("unrealisedpnlob"))

                    prod_raw = p.get("producttype", "INTRADAY").upper()
                    # Normalise carryforward -> NRML, delivery -> CNC
                    if prod_raw == "CARRYFORWARD":
                        product_mapped = "NRML"
                    elif prod_raw == "DELIVERY":
                        product_mapped = "CNC"
                    else:
                        product_mapped = prod_raw

                    position_type = "SELL" if qty < 0 else "BUY"
                    if qty == 0:
                        position_type = "SELL" if sell_qty >= buy_qty else "BUY"

                    mapped_positions.append({
                        "symbol": p.get("tradingsymbol", ""),
                        "exchange": p.get("exchange", "NSE").upper(),
                        "type": position_type,
                        "qty": qty,
                        "is_closed": is_closed,
                        "avg_price": avg_price,
                        "current_price": last_price,
                        "pnl": pnl,
                        "day_pnl": pnl,
                        "realized_pnl": realized_pnl,
                        "unrealized_pnl": unrealized_pnl,
                        "multiplier": 1,
                        "security_id": str(p.get("symboltoken", "")),
                        "buy_qty": buy_qty,
                        "sell_qty": sell_qty,
                        "buy_avg": buy_avg,
                        "sell_avg": sell_avg,
                        "product": product_mapped,
                    })

                set_gateway_cached_data(cache_key, mapped_positions)

                try:
                    from app.core.monitoring import CloudWatchMonitoringService
                    CloudWatchMonitoringService.record_metric(
                        name="BrokerGatewayStatus",
                        value=1.0,
                        unit="None",
                        dimensions={"Broker": "ANGELONE", "Operation": "FetchPositions"}
                    )
                except Exception:
                    pass

                return mapped_positions
            else:
                logger.error(f"AngelOne positions API returned status: {response.status_code}, response: {response.text}")

        except Exception as e:
            logger.error(f"Error calling AngelOne positions API: {str(e)}")

        return []

    @classmethod
    async def fetch_holdings(cls, client_id: str, access_token: str) -> List[Dict[str, Any]]:
        """
        Retrieves equity investment demat holdings.
        """
        cache_key = f"holdings:ANGELONE:{client_id}"
        cached_val = get_gateway_cached_data(cache_key, 60.0)
        if cached_val is not None:
            return cached_val

        try:
            url = "https://apiconnect.angelone.in/rest/secure/angelbroking/portfolio/v1/getHolding"
            headers = await cls._get_headers(client_id, access_token)
            client = HttpClient.get_client(force_ipv6=False)
            start_time = time.time()
            response = await client.get(url, headers=headers, timeout=10.0)
            latency_ms = (time.time() - start_time) * 1000.0

            try:
                from app.core.monitoring import CloudWatchMonitoringService
                CloudWatchMonitoringService.record_metric(
                    name="DhanApiLatency",
                    value=latency_ms,
                    unit="Milliseconds",
                    dimensions={"Broker": "ANGELONE", "Operation": "FetchHoldings"}
                )
            except Exception:
                pass

            if response.status_code == 200:
                res_data = response.json()
                raw_holdings = res_data.get("data", []) or []
                if raw_holdings is None:
                    raw_holdings = []

                mapped_holdings = []
                for h in raw_holdings:
                    qty = int(h.get("quantity", 0))
                    if qty > 0:
                        mapped_holdings.append({
                            "symbol": h.get("tradingsymbol", ""),
                            "exchange": h.get("exchange", "NSE").upper(),
                            "qty": qty,
                            "avg_price": float(h.get("averageprice", 0.0)),
                            "current_price": float(h.get("ltp", 0.0)),
                            "pnl": float(h.get("pnl", 0.0)),
                            "security_id": str(h.get("symboltoken", "")),
                        })

                set_gateway_cached_data(cache_key, mapped_holdings)
                return mapped_holdings
            else:
                logger.error(f"AngelOne holdings API returned status: {response.status_code}, response: {response.text}")

        except Exception as e:
            logger.error(f"Error calling AngelOne holdings API: {str(e)}")

        return []

    @classmethod
    async def fetch_orders(cls, client_id: str, access_token: str) -> List[Dict[str, Any]]:
        """
        Retrieves today's order book logs from AngelOne SmartAPI.
        """
        cache_key = f"orders:ANGELONE:{client_id}"
        cached_val = get_gateway_cached_data(cache_key, 5.0)
        if cached_val is not None:
            return cached_val

        try:
            url = "https://apiconnect.angelone.in/rest/secure/angelbroking/order/v1/getOrderBook"
            headers = await cls._get_headers(client_id, access_token)
            client = HttpClient.get_client(force_ipv6=False)
            start_time = time.time()
            response = await client.get(url, headers=headers, timeout=10.0)
            latency_ms = (time.time() - start_time) * 1000.0

            try:
                from app.core.monitoring import CloudWatchMonitoringService
                CloudWatchMonitoringService.record_metric(
                    name="DhanApiLatency",
                    value=latency_ms,
                    unit="Milliseconds",
                    dimensions={"Broker": "ANGELONE", "Operation": "FetchOrders"}
                )
            except Exception:
                pass

            if response.status_code == 200:
                res_data = response.json()
                raw_orders = res_data.get("data", []) or []
                if raw_orders is None:
                    raw_orders = []

                mapped_orders = []
                for o in raw_orders:
                    status_raw = o.get("orderstatus", "PENDING").lower()
                    if status_raw == "complete":
                        status_mapped = "COMPLETE"
                    elif "cancel" in status_raw:
                        status_mapped = "CANCELLED"
                    elif "reject" in status_raw:
                        status_mapped = "REJECTED"
                    else:
                        status_mapped = "PENDING"

                    order_time = o.get("updatetime") or o.get("orderdatetime") or ""
                    time_str = ""
                    if order_time:
                        try:
                            # Usually format is like: "26-Jun-2026 15:15:30"
                            if " " in order_time:
                                dt = datetime.strptime(order_time, "%d-%b-%Y %H:%M:%S")
                            else:
                                dt = datetime.fromisoformat(order_time)
                            time_str = dt.strftime("%I:%M:%S %p")
                        except Exception:
                            time_str = order_time
                    if not time_str:
                        ist_tz = timezone(timedelta(hours=5, minutes=30))
                        time_str = datetime.now(ist_tz).strftime("%I:%M:%S %p")

                    prod_raw = o.get("producttype", "INTRADAY").upper()
                    if prod_raw == "CARRYFORWARD":
                        product_mapped = "NRML"
                    elif prod_raw == "DELIVERY":
                        product_mapped = "CNC"
                    else:
                        product_mapped = prod_raw

                    mapped_orders.append({
                        "id": str(o.get("orderid", "")),
                        "symbol": o.get("tradingsymbol", ""),
                        "exchange": o.get("exchange", "NSE").upper(),
                        "product": product_mapped,
                        "type": o.get("transactiontype", "BUY").upper(),
                        "qty": int(o.get("quantity", 0)),
                        "price": float(o.get("price", 0.0)),
                        "status": status_mapped,
                        "time": time_str,
                        "message": o.get("text") or o.get("statusmessage") or "",
                        "security_id": str(o.get("symboltoken", "")),
                        "order_type": o.get("ordertype", "LIMIT").upper(),
                        "filled_qty": int(o.get("filledshares", 0)),
                        "remaining_qty": int(o.get("unfilledshares", 0)),
                        "traded_price": float(o.get("averageprice", 0.0)),
                        "trigger_price": float(o.get("triggerprice", 0.0)),
                    })

                set_gateway_cached_data(cache_key, mapped_orders)
                return mapped_orders
            else:
                logger.error(f"AngelOne get order book HTTP error status: {response.status_code}, response: {response.text}")
        except Exception as e:
            logger.error(f"Error fetching orders from AngelOne: {e}")

        return []

    @classmethod
    async def execute_order(
        cls, client_id: str, access_token: str, order_data: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Places a live purchase / sell order to AngelOne.
        """
        qty = int(order_data.get("quantity", 0))
        price = float(order_data.get("price", 0.0))
        symbol = order_data.get("trading_symbol", "")
        tx_type = order_data.get("transaction_type", "BUY").upper()
        order_type = order_data.get("order_type", "MARKET").upper()
        trigger_price = float(order_data.get("trigger_price", 0.0))

        # 1. Resolve AngelOne scrip details
        token, lot_size, resolved_symbol, exch_seg = await AngelOneInstrumentManager.resolve_symbol_to_token_and_lot(symbol)
        if not token:
            raise BrokerGatewayException(f"Failed to resolve AngelOne instrument token for symbol: {symbol}")

        # Validate lot sizes
        is_fno = ("CE" in symbol or "PE" in symbol or "FUT" in symbol)
        if is_fno and lot_size > 1 and qty % lot_size != 0:
            raise BrokerGatewayException(
                f"Order validation failed: Quantity {qty} must be a multiple of the lot size ({lot_size}) for F&O contract '{symbol}'."
            )

        # 2. Map fields to AngelOne parameters
        prod = (order_data.get("product") or "INTRADAY").upper()
        if prod in ["CNC", "DELIVERY"]:
            product_mapped = "DELIVERY"
        elif prod in ["NRML", "CARRYFORWARD"]:
            product_mapped = "CARRYFORWARD"
        elif prod == "MARGIN":
            product_mapped = "MARGIN"
        else:
            product_mapped = "INTRADAY"

        ordertype_mapped = order_type
        if ordertype_mapped in ["STOP_LOSS", "SL-L", "SL_LIMIT"]:
            ordertype_mapped = "STOPLOSS_LIMIT"
        elif ordertype_mapped in ["STOP_LOSS_MARKET", "SL-M", "SL_MARKET"]:
            ordertype_mapped = "STOPLOSS_MARKET"
        elif ordertype_mapped in ["MARKET", "MARKET PROTECTION", "MARKET_PROTECTION"]:
            ordertype_mapped = "MARKET"
        else:
            ordertype_mapped = "LIMIT"

        url = "https://apiconnect.angelone.in/rest/secure/angelbroking/order/v1/placeOrder"
        headers = await cls._get_headers(client_id, access_token)

        payload = {
            "variety": "NORMAL",
            "tradingsymbol": resolved_symbol,
            "symboltoken": token,
            "transactiontype": tx_type,
            "exchange": exch_seg,
            "ordertype": ordertype_mapped,
            "producttype": product_mapped,
            "duration": "DAY",
            "price": price if ordertype_mapped in ["LIMIT", "STOPLOSS_LIMIT"] else 0.0,
            "squareoff": "0",
            "stoploss": "0",
            "quantity": qty,
            "triggerprice": trigger_price if ordertype_mapped in ["STOPLOSS_LIMIT", "STOPLOSS_MARKET"] else 0.0,
        }

        try:
            client = HttpClient.get_client(force_ipv6=False)
            logger.info(f"AngelOne order payload: {payload}")
            start_time = time.time()
            response = await client.post(url, headers=headers, json=payload, timeout=10.0)
            latency_ms = (time.time() - start_time) * 1000.0

            try:
                from app.core.monitoring import CloudWatchMonitoringService
                CloudWatchMonitoringService.record_metric(
                    name="OrderPlacementLatency",
                    value=latency_ms,
                    unit="Milliseconds",
                    dimensions={"Broker": "ANGELONE", "Status": "Success", "Symbol": symbol}
                )
            except Exception:
                pass

            if response.status_code in [200, 201]:
                res_data = response.json()
                if res_data.get("status") is True and "data" in res_data:
                    order_id = res_data["data"].get("orderid", "")
                    return {
                        "success": True,
                        "broker": "ANGELONE",
                        "client_id": client_id,
                        "broker_order_id": str(order_id),
                        "status": "SUBMITTED",
                        "message": "Order placed successfully via AngelOne SmartAPI.",
                        "trading_symbol": resolved_symbol,
                        "security_id": token,
                    }
                else:
                    raise BrokerGatewayException(f"AngelOne order execution failed: {res_data.get('message') or res_data}")
            else:
                raise BrokerGatewayException(f"AngelOne order placement failed: HTTP {response.status_code} - {response.text}")
        except Exception as e:
            if isinstance(e, BrokerGatewayException):
                raise e
            raise BrokerGatewayException(f"Error placing order via AngelOne API: {str(e)}")

    @classmethod
    async def cancel_order(cls, client_id: str, access_token: str, order_id: str) -> Dict[str, Any]:
        """
        Cancels a pending order on AngelOne SmartAPI.
        """
        url = "https://apiconnect.angelone.in/rest/secure/angelbroking/order/v1/cancelOrder"
        headers = await cls._get_headers(client_id, access_token)

        payload = {
            "variety": "NORMAL",
            "orderid": order_id
        }

        try:
            client = HttpClient.get_client(force_ipv6=False)
            response = await client.post(url, headers=headers, json=payload, timeout=10.0)
            if response.status_code in [200, 204]:
                res_data = response.json()
                if res_data.get("status") is True:
                    return {"success": True, "message": "AngelOne order cancelled successfully."}
                else:
                    raise BrokerGatewayException(f"AngelOne order cancellation failed: {res_data.get('message') or res_data}")
            else:
                raise BrokerGatewayException(
                    f"AngelOne order cancellation failed: HTTP {response.status_code} - {response.text}"
                )
        except Exception as e:
            if isinstance(e, BrokerGatewayException):
                raise e
            raise BrokerGatewayException(f"Error cancelling order via AngelOne API: {e}")

    @classmethod
    async def exit_all_positions(cls, client_id: str, access_token: str) -> Dict[str, Any]:
        """
        Closes all open positions and cancels all active pending orders at AngelOne.
        """
        try:
            positions = await cls.fetch_positions(client_id, access_token)
            exit_errors = []
            exited_count = 0
            for pos in positions:
                qty = pos.get("qty", 0)
                if qty != 0:
                    tx_type = "SELL" if qty > 0 else "BUY"
                    abs_qty = abs(qty)
                    product = pos.get("product", "INTRADAY")
                    
                    order_payload = {
                        "trading_symbol": pos.get("symbol", ""),
                        "exchange": pos.get("exchange", "NSE"),
                        "transaction_type": tx_type,
                        "order_type": "MARKET",
                        "quantity": abs_qty,
                        "product": product,
                        "price": 0.0,
                        "trigger_price": 0.0,
                    }
                    try:
                        await cls.execute_order(client_id, access_token, order_payload)
                        exited_count += 1
                    except Exception as place_err:
                        exit_errors.append(f"Failed to exit position {pos.get('symbol')}: {place_err}")
            
            orders = await cls.fetch_orders(client_id, access_token)
            cancelled_count = 0
            for ord in orders:
                if ord.get("status") == "PENDING":
                    try:
                        await cls.cancel_order(client_id, access_token, ord.get("id"))
                        cancelled_count += 1
                    except Exception as cancel_err:
                        exit_errors.append(f"Failed to cancel order {ord.get('id')}: {cancel_err}")
                        
            if exit_errors:
                err_msg = "; ".join(exit_errors)
                return {
                    "success": False,
                    "message": f"Exit all positions partially failed. Exited {exited_count} positions, cancelled {cancelled_count} orders. Errors: {err_msg}"
                }
            
            return {
                "success": True,
                "message": f"Exited {exited_count} positions and cancelled {cancelled_count} orders successfully via AngelOne API."
            }
        except Exception as e:
            raise BrokerGatewayException(f"Error running AngelOne native exit-all logic: {e}")

    @classmethod
    async def fetch_market_quote(
        cls, symbol: str, exchange: str, security_id: str, access_token: str
    ) -> Dict[str, Any]:
        """
        Fetches the current LTP and OHLC quote details for a symbol token.
        """
        token = security_id
        exch_seg = exchange
        if not token:
            t, _, _, ex = await AngelOneInstrumentManager.resolve_symbol_to_token_and_lot(symbol)
            token = t
            exch_seg = ex

        if not token:
            return {"success": False, "message": f"Failed to resolve instrument token for {symbol}."}

        # Normalize exchange naming for API payload
        if exch_seg == "NFO":
            api_exch = "NFO"
        elif exch_seg == "BFO":
            api_exch = "BFO"
        elif exch_seg == "MCX":
            api_exch = "MCX"
        elif exch_seg == "BSE":
            api_exch = "BSE"
        else:
            api_exch = "NSE"

        try:
            url = "https://apiconnect.angelone.in/rest/secure/angelbroking/market/v1/quote"
            headers = await cls._get_headers(client_id="", access_token=access_token)
            
            # Since client_id in _get_headers searches Broker DB using client_id, we can fetch
            # a default broker client_id from database if we don't have it.
            # However, during normal operations, access_token is sufficient because we lookup headers by token
            # Let's fallback client_id resolution:
            from app.db.session import async_session_maker
            from app.db.models import Broker
            from sqlalchemy import select
            async with async_session_maker() as session:
                query = select(Broker.client_id).filter(Broker.access_token == access_token).limit(1)
                result = await session.execute(query)
                broker_client_id = result.scalar_one_or_none() or ""

            headers = await cls._get_headers(broker_client_id, access_token)

            payload = {
                "mode": "FULL",
                "exchangeTokens": {
                    api_exch: [token]
                }
            }

            client = HttpClient.get_client(force_ipv6=False)
            response = await client.post(url, headers=headers, json=payload, timeout=5.0)

            if response.status_code == 200:
                res_data = response.json()
                if res_data.get("status") is True and "data" in res_data:
                    fetched_list = res_data["data"].get("fetched", [])
                    if fetched_list:
                        target = fetched_list[0]
                        last_price = float(target.get("ltp", 0.0))
                        prev_close = float(target.get("close", last_price))
                        change = round(last_price - prev_close, 2)
                        
                        return {
                            "success": True,
                            "last_price": last_price,
                            "change": change,
                            "symbol": symbol,
                            "exchange": exchange,
                            "ohlc": {
                                "open": float(target.get("open") or 0.0),
                                "high": float(target.get("high") or 0.0),
                                "low": float(target.get("low") or 0.0),
                                "close": prev_close,
                            }
                        }
            logger.error(f"AngelOne fetch_market_quote failed: {response.status_code} - {response.text}")
        except Exception as e:
            logger.error(f"Error fetching AngelOne market quote: {e}")

        return {"success": False, "message": "Failed to fetch quote."}

    @classmethod
    async def fetch_market_depth(
        cls, symbol: str, exchange: str, security_id: str, access_token: str
    ) -> Dict[str, Any]:
        """
        Retrieves bid/ask book depth for a symbol token.
        """
        token = security_id
        exch_seg = exchange
        if not token:
            t, _, _, ex = await AngelOneInstrumentManager.resolve_symbol_to_token_and_lot(symbol)
            token = t
            exch_seg = ex

        if not token:
            return {"success": False, "message": f"Failed to resolve instrument token for {symbol}."}

        if exch_seg == "NFO":
            api_exch = "NFO"
        elif exch_seg == "BFO":
            api_exch = "BFO"
        elif exch_seg == "MCX":
            api_exch = "MCX"
        elif exch_seg == "BSE":
            api_exch = "BSE"
        else:
            api_exch = "NSE"

        try:
            url = "https://apiconnect.angelone.in/rest/secure/angelbroking/market/v1/quote"
            
            from app.db.session import async_session_maker
            from app.db.models import Broker
            from sqlalchemy import select
            async with async_session_maker() as session:
                query = select(Broker.client_id).filter(Broker.access_token == access_token).limit(1)
                result = await session.execute(query)
                broker_client_id = result.scalar_one_or_none() or ""

            headers = await cls._get_headers(broker_client_id, access_token)

            payload = {
                "mode": "FULL",
                "exchangeTokens": {
                    api_exch: [token]
                }
            }

            client = HttpClient.get_client(force_ipv6=False)
            response = await client.post(url, headers=headers, json=payload, timeout=5.0)

            if response.status_code == 200:
                res_data = response.json()
                if res_data.get("status") is True and "data" in res_data:
                    fetched_list = res_data["data"].get("fetched", [])
                    if fetched_list:
                        target = fetched_list[0]
                        depth = target.get("depth", {})
                        
                        buy_list = depth.get("buy", [])
                        sell_list = depth.get("sell", [])

                        bids = []
                        for b in buy_list:
                            bids.append({
                                "price": float(b.get("price", 0.0)),
                                "quantity": int(b.get("quantity", 0)),
                                "orders": int(b.get("orders", 0))
                            })
                        asks = []
                        for s in sell_list:
                            asks.append({
                                "price": float(s.get("price", 0.0)),
                                "quantity": int(s.get("quantity", 0)),
                                "orders": int(s.get("orders", 0))
                            })

                        return {
                            "success": True,
                            "data": {
                                "bids": bids,
                                "asks": asks
                            }
                        }
        except Exception as e:
            logger.error(f"Error fetching AngelOne market depth: {e}")

        return {"success": False, "message": "Failed to fetch market depth."}

    @classmethod
    async def fetch_historical_candles(
        cls, symbol: str, interval: str, security_id: str, access_token: str
    ) -> Dict[str, Any]:
        """
        Fetches historical candles for chart rendering.
        """
        token = security_id
        exch_seg = "NSE"
        if not token:
            t, _, _, ex = await AngelOneInstrumentManager.resolve_symbol_to_token_and_lot(symbol)
            token = t
            exch_seg = ex

        if not token:
            return {"success": False, "message": f"Failed to resolve instrument token for {symbol}."}

        # Normalize interval strings
        interval_map = {
            "1m": "ONE_MINUTE",
            "1min": "ONE_MINUTE",
            "1minute": "ONE_MINUTE",
            "3m": "THREE_MINUTE",
            "3min": "THREE_MINUTE",
            "5m": "FIVE_MINUTE",
            "5min": "FIVE_MINUTE",
            "10m": "TEN_MINUTE",
            "10min": "TEN_MINUTE",
            "15m": "FIFTEEN_MINUTE",
            "15min": "FIFTEEN_MINUTE",
            "30m": "THIRTY_MINUTE",
            "30min": "THIRTY_MINUTE",
            "1h": "ONE_HOUR",
            "1hour": "ONE_HOUR",
            "1D": "ONE_DAY",
            "day": "ONE_DAY",
        }
        interval_mapped = interval_map.get(interval, "ONE_MINUTE")

        # Select dynamic window
        is_intraday = interval_mapped != "ONE_DAY"
        days_to_fetch = 5 if is_intraday else 60
        if interval == "1W":
            days_to_fetch = 365
        elif interval == "1M":
            days_to_fetch = 1095

        ist_offset = timezone(timedelta(hours=5, minutes=30))
        to_date_dt = datetime.now(ist_offset)
        from_date_dt = to_date_dt - timedelta(days=days_to_fetch)

        # SmartAPI dates format: "YYYY-MM-DD HH:MM"
        from_date_str = from_date_dt.strftime("%Y-%m-%d %H:%M")
        to_date_str = to_date_dt.strftime("%Y-%m-%d %H:%M")

        # Normalize exchange
        if exch_seg == "NFO":
            api_exch = "NFO"
        elif exch_seg == "BFO":
            api_exch = "BFO"
        elif exch_seg == "MCX":
            api_exch = "MCX"
        elif exch_seg == "BSE":
            api_exch = "BSE"
        else:
            api_exch = "NSE"

        try:
            url = "https://apiconnect.angelone.in/rest/secure/angelbroking/historical/v1/getCandleData"
            
            from app.db.session import async_session_maker
            from app.db.models import Broker
            from sqlalchemy import select
            async with async_session_maker() as session:
                query = select(Broker.client_id).filter(Broker.access_token == access_token).limit(1)
                result = await session.execute(query)
                broker_client_id = result.scalar_one_or_none() or ""

            headers = await cls._get_headers(broker_client_id, access_token)

            payload = {
                "exchange": api_exch,
                "symboltoken": token,
                "interval": interval_mapped,
                "fromdate": from_date_str,
                "todate": to_date_str
            }

            client = HttpClient.get_client(force_ipv6=False)
            response = await client.post(url, headers=headers, json=payload, timeout=10.0)

            if response.status_code == 200:
                res_data = response.json()
                if res_data.get("status") is True and "data" in res_data and res_data["data"]:
                    # Return array format: [[datetime, open, high, low, close, volume], ...]
                    candles_raw = res_data["data"]
                    
                    candles = []
                    for row in candles_raw:
                        # Row structure: [time, open, high, low, close, volume]
                        # Time format: "2026-06-26T09:15:00+05:30"
                        time_raw = row[0]
                        try:
                            dt = datetime.fromisoformat(time_raw)
                            if dt.tzinfo is None:
                                dt = dt.replace(tzinfo=timezone(timedelta(hours=5, minutes=30)))
                            # Shift by +5:30 (+19800 seconds) to display IST local time
                            time_val = (int(dt.timestamp()) + 19800) if is_intraday else dt.strftime("%Y-%m-%d")
                        except Exception:
                            time_val = time_raw

                        candles.append({
                            "time": time_val,
                            "open": float(row[1]),
                            "high": float(row[2]),
                            "low": float(row[3]),
                            "close": float(row[4])
                        })

                    candles.sort(key=lambda x: x["time"])
                    return {"success": True, "data": candles}

        except Exception as e:
            logger.error(f"Error querying AngelOne historical candles: {e}")

        return {"success": False, "message": "No historical candle data returned from AngelOne API."}

    @classmethod
    async def fetch_option_chain_expiries(
        cls, underlying_symbol: str, access_token: str
    ) -> Dict[str, Any]:
        """
        Retrieves unique expiry dates for an underlying.
        """
        try:
            expiries = await AngelOneInstrumentManager.get_expiries_for_underlying(underlying_symbol)
            formatted_expiries = []
            for exp in expiries:
                try:
                    dt = datetime.strptime(exp, "%Y-%m-%d")
                    formatted_expiries.append(dt.strftime("%d-%b-%y").upper())
                except Exception:
                    formatted_expiries.append(exp)
            return {"success": True, "data": formatted_expiries}
        except Exception as e:
            logger.error(f"Error fetching AngelOne option expiries: {e}")
        return {"success": False, "message": "Failed to fetch option expiries."}

    @classmethod
    async def fetch_option_chain(
        cls, underlying_symbol: str, expiry: str, access_token: str
    ) -> Dict[str, Any]:
        """
        Retrieves option chain structure for an underlying + expiry.
        """
        try:
            dt = datetime.strptime(expiry, "%d-%b-%y")
            angel_expiry = dt.strftime("%Y-%m-%d")
        except Exception:
            angel_expiry = expiry

        try:
            contracts = await AngelOneInstrumentManager.get_option_chain_data(underlying_symbol, angel_expiry)
            if not contracts:
                return {"success": False, "message": f"No option contracts found for {underlying_symbol} on {expiry}."}

            # Batch query quote prices
            from app.db.session import async_session_maker
            from app.db.models import Broker
            from sqlalchemy import select
            async with async_session_maker() as session:
                query = select(Broker.client_id).filter(Broker.access_token == access_token).limit(1)
                result = await session.execute(query)
                broker_client_id = result.scalar_one_or_none() or ""

            headers = await cls._get_headers(broker_client_id, access_token)

            # Segment by exchange and extract tokens
            exch_tokens = {}
            token_to_contract = {}
            for c in contracts:
                ex = c["exch_seg"]
                tok = c["token"]
                token_to_contract[tok] = c
                if ex not in exch_tokens:
                    exch_tokens[ex] = []
                exch_tokens[ex].append(tok)

            # Batch tokens (max 50 per request)
            ltp_map = {}
            client = HttpClient.get_client(force_ipv6=False)
            for exch, tokens in exch_tokens.items():
                batch_size = 50
                for i in range(0, len(tokens), batch_size):
                    batch = tokens[i:i + batch_size]
                    url = "https://apiconnect.angelone.in/rest/secure/angelbroking/market/v1/quote"
                    payload = {
                        "mode": "LTP",
                        "exchangeTokens": {
                            exch: batch
                        }
                    }
                    try:
                        response = await client.post(url, headers=headers, json=payload, timeout=5.0)
                        if response.status_code == 200:
                            res_json = response.json()
                            if res_json.get("status") is True and "data" in res_json:
                                fetched = res_json["data"].get("fetched", [])
                                for f in fetched:
                                    t = f.get("symbolToken")
                                    l = float(f.get("ltp", 0.0))
                                    ltp_map[t] = l
                    except Exception as err:
                        logger.error(f"Error querying batch quote in option chain: {err}")

            # Group Call / Put contracts by strike
            strikes = {}
            underlying_val = 0.0
            for c in contracts:
                strike = c["strike"]
                opt_type = c["option_type"]
                tok = c["token"]
                ltp = ltp_map.get(tok, 0.0)

                if strike not in strikes:
                    strikes[strike] = {
                        "strike_price": strike,
                        "ce": {"oi": 0, "ltp": 0.0, "security_id": "", "trading_symbol": ""},
                        "pe": {"oi": 0, "ltp": 0.0, "security_id": "", "trading_symbol": ""}
                    }

                opt_payload = {
                    "oi": 0,
                    "ltp": ltp,
                    "security_id": tok,
                    "trading_symbol": c["symbol"]
                }
                strikes[strike][opt_type.lower()] = opt_payload

            oc_list = list(strikes.values())
            oc_list.sort(key=lambda x: x["strike_price"])

            # Attempt spot price lookup
            try:
                spot_quote = await cls.fetch_market_quote(underlying_symbol, "NSE", "", access_token)
                if spot_quote.get("success"):
                    underlying_val = spot_quote["last_price"]
            except Exception:
                pass

            return {
                "success": True,
                "data": {
                    "underlying_value": underlying_val or (oc_list[len(oc_list)//2]["strike_price"] if oc_list else 0.0),
                    "oc": oc_list
                }
            }

        except Exception as e:
            logger.error(f"Error fetching AngelOne option chain: {e}")

        return {"success": False, "message": "Failed to fetch option chain."}

    @classmethod
    async def bulk_fetch_prices(
        cls, client_id: str, access_token: str, symbols_info: list
    ) -> dict:
        """
        Fetches prices in bulk for a list of (sec_id, exchange, symbol) tuples.
        """
        if not access_token or len(access_token) < 10:
            return {}

        try:
            from app.db.session import async_session_maker
            from app.db.models import Broker
            from sqlalchemy import select
            async with async_session_maker() as session:
                query = select(Broker.client_id).filter(Broker.access_token == access_token).limit(1)
                result = await session.execute(query)
                broker_client_id = result.scalar_one_or_none() or ""

            headers = await cls._get_headers(broker_client_id, access_token)

            exch_tokens = {}
            symbol_to_sec_id = {}
            for sec_id, exchange, symbol in symbols_info:
                if not symbol:
                    continue
                t, _, res_sym, ex = await AngelOneInstrumentManager.resolve_symbol_to_token_and_lot(symbol)
                tok = t or sec_id
                if not tok:
                    continue
                
                # Normalize exchange segment
                if ex == "NFO":
                    api_exch = "NFO"
                elif ex == "BFO":
                    api_exch = "BFO"
                elif ex == "MCX":
                    api_exch = "MCX"
                elif ex == "BSE":
                    api_exch = "BSE"
                else:
                    api_exch = "NSE"

                symbol_to_sec_id[res_sym] = tok
                if api_exch not in exch_tokens:
                    exch_tokens[api_exch] = []
                exch_tokens[api_exch].append(tok)

            prices_res = {}
            client = HttpClient.get_client(force_ipv6=False)
            
            from app.services.feed_handler_service import InMemoryTickStore
            from app.services.redis_service import RedisService

            for exch, tokens in exch_tokens.items():
                batch_size = 50
                for i in range(0, len(tokens), batch_size):
                    batch = tokens[i:i + batch_size]
                    url = "https://apiconnect.angelone.in/rest/secure/angelbroking/market/v1/quote"
                    payload = {
                        "mode": "FULL",
                        "exchangeTokens": {
                            exch: batch
                        }
                    }
                    try:
                        response = await client.post(url, headers=headers, json=payload, timeout=5.0)
                        if response.status_code == 200:
                            res_json = response.json()
                            if res_json.get("status") is True and "data" in res_json:
                                fetched = res_json["data"].get("fetched", [])
                                for f in fetched:
                                    sym = f.get("tradingSymbol")
                                    ltp = float(f.get("ltp", 0.0))
                                    tok = f.get("symbolToken")
                                    
                                    if ltp > 0 and sym:
                                        prices_res[sym] = ltp
                                        
                                        tick_payload = {
                                            "last_price": ltp,
                                            "symbol": sym,
                                            "securityId": tok,
                                            "exchange": exch,
                                            "ohlc": {
                                                "open": float(f.get("open") or 0.0),
                                                "high": float(f.get("high") or 0.0),
                                                "low": float(f.get("low") or 0.0),
                                                "close": float(f.get("close") or 0.0)
                                            }
                                        }
                                        
                                        InMemoryTickStore.set(tok, tick_payload)
                                        InMemoryTickStore.set(sym, tick_payload)
                                        
                                        asyncio.create_task(
                                            RedisService.cache_ltp(exch, sym, ltp)
                                        )
                    except Exception as err:
                        logger.error(f"Error bulk fetching quotes: {err}")

            return prices_res

        except Exception as e:
            logger.error(f"Error bulk fetching prices: {e}")
        return {}
