from app.services.broker_gateway import BROKER_GATEWAY_CACHE
import time
import logging
from datetime import datetime
from typing import Dict, List, Any
from app.core.http_client import HttpClient
from app.services.broker_gateway import (
    get_gateway_cached_data,
    set_gateway_cached_data,
    BrokerGatewayException
)

logger = logging.getLogger("app.services.upstox_service")

class UpstoxService:
    @classmethod
    async def fetch_funds(cls, client_id: str, access_token: str) -> Dict[str, Any]:
        """
        Retrieves fund balance and margin details from Upstox API v3.
        Mapped properties:
        - cash: Net cash available to trade
        - collateral: Net pledge available to trade (if any)
        - utilised: Total margin used (cash margin used + pledge margin used)
        - available: Total available to trade (cash + pledge)
        """
        cache_key = f"funds:UPSTOX:{client_id}"
        cached_val = get_gateway_cached_data(cache_key, 5.0)
        if cached_val:
            return cached_val

        try:
            url = "https://api.upstox.com/v3/user/get-funds-and-margin"
            headers = {
                "Accept": "application/json",
                "Api-Version": "3.0",
                "Authorization": f"Bearer {access_token}",
            }
            client = HttpClient.get_client(force_ipv6=False)
            start_time = time.time()
            response = await client.get(url, headers=headers, timeout=10.0)
            latency_ms = (time.time() - start_time) * 1000.0

            try:
                from app.core.monitoring import CloudWatchMonitoringService
                CloudWatchMonitoringService.record_metric(
                    name="DhanApiLatency",  # Reuse consistent api latency metric family
                    value=latency_ms,
                    unit="Milliseconds",
                    dimensions={"Broker": "UPSTOX", "Operation": "FetchFunds"}
                )
            except Exception:
                pass

            if response.status_code == 200:
                res_data = response.json()
                if res_data.get("status") == "success" and "data" in res_data:
                    data = res_data["data"]
                    available_to_trade = data.get("available_to_trade") or {}
                    cash_att = available_to_trade.get("cash_available_to_trade") or {}
                    pledge_att = available_to_trade.get("pledge_available_to_trade") or {}

                    cash = float(cash_att.get("total") or 0.0)
                    collateral = float(pledge_att.get("total") or 0.0) if pledge_att else 0.0

                    cash_used_dict = cash_att.get("margin_used") or {}
                    cash_used = float(cash_used_dict.get("total") or 0.0)
                    
                    pledge_used_dict = pledge_att.get("margin_used") or {}
                    pledge_used = float(pledge_used_dict.get("total") or 0.0) if pledge_att else 0.0
                    utilised = cash_used + pledge_used

                    available = float(available_to_trade.get("total") or 0.0)

                    res_payload = {
                        "broker": "UPSTOX",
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
                            dimensions={"Broker": "UPSTOX", "Operation": "FetchFunds"}
                        )
                    except Exception:
                        pass

                    return res_payload
                else:
                    logger.error(f"Upstox margins API error response: {res_data}")
            elif response.status_code in [401, 403]:
                logger.error(f"Upstox margins API unauthorized/forbidden. Invalidating token. status={response.status_code}")
                from app.services.broker_gateway import BrokerGateway
                BrokerGateway.invalidate_token(access_token)
            else:
                logger.error(f"Upstox margins API HTTP error status: {response.status_code}, response: {response.text}")

            try:
                from app.core.monitoring import CloudWatchMonitoringService
                CloudWatchMonitoringService.record_metric(
                    name="BrokerGatewayStatus",
                    value=0.0,
                    unit="None",
                    dimensions={"Broker": "UPSTOX", "Operation": "FetchFunds"}
                )
            except Exception:
                pass

        except Exception as e:
            logger.error(f"Error calling Upstox margins API: {str(e)}")
            try:
                from app.core.monitoring import CloudWatchMonitoringService
                CloudWatchMonitoringService.record_metric(
                    name="BrokerGatewayStatus",
                    value=0.0,
                    unit="None",
                    dimensions={"Broker": "UPSTOX", "Operation": "FetchFunds"}
                )
            except Exception:
                pass

        return {
            "broker": "UPSTOX",
            "client_id": client_id,
            "cash": 0.0,
            "collateral": 0.0,
            "utilised": 0.0,
            "available": 0.0,
        }

    @classmethod
    async def resolve_instrument_token(cls, symbol: str, access_token: str) -> tuple:
        """
        Resolves a trading symbol to (instrument_key, lot_size, resolved_trading_symbol).
        Using Upstox Instrument Search API: GET /v2/instruments/search
        """
        import re
        symbol_upper = symbol.upper().replace(" ", "").replace("-", "")
        
        # Direct mapping for indices to prevent searching which returns options instead of the index
        index_mapping = {
            "NIFTY": ("NSE_INDEX|Nifty 50", 1, "NIFTY 50"),
            "NIFTY50": ("NSE_INDEX|Nifty 50", 1, "NIFTY 50"),
            "BANKNIFTY": ("NSE_INDEX|Nifty Bank", 1, "NIFTY BANK"),
            "NIFTYBANK": ("NSE_INDEX|Nifty Bank", 1, "NIFTY BANK"),
            "FINNIFTY": ("NSE_INDEX|Nifty Fin Service", 1, "NIFTY FIN SERVICE"),
            "NIFTYFINSERVICE": ("NSE_INDEX|Nifty Fin Service", 1, "NIFTY FIN SERVICE"),
            "MIDCPNIFTY": ("NSE_INDEX|NIFTY MID SELECT", 1, "MIDCPNIFTY"),
            "NIFTYMIDSELECT": ("NSE_INDEX|NIFTY MID SELECT", 1, "MIDCPNIFTY"),
            "SENSEX": ("BSE_INDEX|SENSEX", 1, "SENSEX"),
            "BANKEX": ("BSE_INDEX|BANKEX", 1, "BANKEX"),
        }
        
        if symbol_upper in index_mapping:
            return index_mapping[symbol_upper]

        cache_key = f"resolve:UPSTOX:{symbol}"
        cached_val = get_gateway_cached_data(cache_key, 3600.0)  # Cache resolved tokens for 1 hour
        if cached_val:
            return cached_val

        # Try parsing option symbol formats to generate standard Upstox trading symbol (e.g. NIFTY 24050 CE 30 JUN 26)
        parsed_upstox_symbol = None
        parsed_upstox_symbol_compact = None
        cleaned_symbol = " ".join(symbol.upper().split())

        # Regex for display format: "NIFTY 30 JUN 26 24050 CE" or "NIFTY 30-JUN-26 24050 CE"
        display_pattern = re.compile(
            r"^([A-Z\d]+)\s+(\d{1,2})\s*-?\s*([A-Z]{3})\s*-?\s*(\d{2})\s+(\d+)\s+(CE|PE)$",
            re.IGNORECASE
        )

        # Regex for compact formats like "NIFTY30JUN2624050CE" or "NIFTY26JUN3024050CE"
        compact_pattern = re.compile(
            r"^([A-Z]+)(\d{1,2})([A-Z]{3})(\d{2})(\d+)(CE|PE)$",
            re.IGNORECASE
        )

        # Regex for compact exchange weekly options format: e.g. NIFTY2670724500CE or BANKNIFTY26O1452300PE
        exchange_pattern = re.compile(
            r"^([A-Z]+)(\d{2})([1-9OND])(\d{2})(\d+)(CE|PE)$",
            re.IGNORECASE
        )

        display_match = display_pattern.match(cleaned_symbol)
        exchange_match = exchange_pattern.match(cleaned_symbol.replace(" ", "").replace("-", ""))

        underlying = None
        day = None
        month = None
        year = None
        strike = None
        opt_type = None

        if display_match:
            underlying = display_match.group(1)
            day = display_match.group(2).zfill(2)
            month = display_match.group(3).upper()
            year = display_match.group(4)
            strike = display_match.group(5)
            opt_type = display_match.group(6).upper()
            parsed_upstox_symbol = f"{underlying} {strike} {opt_type} {day} {month} {year}"
            parsed_upstox_symbol_compact = f"{underlying}{strike}{opt_type}{day}{month}{year}"
        elif exchange_match:
            underlying = exchange_match.group(1)
            year = exchange_match.group(2)
            month_char = exchange_match.group(3).upper()
            day = exchange_match.group(4).zfill(2)
            strike = exchange_match.group(5)
            opt_type = exchange_match.group(6).upper()

            months_map = {
                "1": "JAN", "2": "FEB", "3": "MAR", "4": "APR", "5": "MAY", "6": "JUN",
                "7": "JUL", "8": "AUG", "9": "SEP", "O": "OCT", "N": "NOV", "D": "DEC"
            }
            month = months_map.get(month_char, "JAN")
            parsed_upstox_symbol = f"{underlying} {strike} {opt_type} {day} {month} {year}"
            parsed_upstox_symbol_compact = f"{underlying}{strike}{opt_type}{day}{month}{year}"
        else:
            compact_match = compact_pattern.match(cleaned_symbol.replace(" ", "").replace("-", ""))
            if compact_match:
                underlying = compact_match.group(1)
                first_num = compact_match.group(2)
                month = compact_match.group(3).upper()
                second_num = compact_match.group(4)
                strike = compact_match.group(5)
                opt_type = compact_match.group(6).upper()

                from datetime import datetime as dt_class
                current_year_suffix = dt_class.now().strftime("%y") # e.g., "26"

                if second_num in (current_year_suffix, str(int(current_year_suffix)-1), str(int(current_year_suffix)+1)):
                    year = second_num
                    day = first_num.zfill(2)
                elif first_num in (current_year_suffix, str(int(current_year_suffix)-1), str(int(current_year_suffix)+1)):
                    year = first_num
                    day = second_num.zfill(2)
                else:
                    year = first_num
                    day = second_num.zfill(2)

                parsed_upstox_symbol = f"{underlying} {strike} {opt_type} {day} {month} {year}"
                parsed_upstox_symbol_compact = f"{underlying}{strike}{opt_type}{day}{month}{year}"

        search_query = parsed_upstox_symbol if parsed_upstox_symbol else symbol
        queries_to_try = [search_query]
        if search_query != symbol:
            queries_to_try.append(symbol)

        results = []
        for q in queries_to_try:
            try:
                import urllib.parse
                encoded_q = urllib.parse.quote(q)
                url = f"https://api.upstox.com/v2/instruments/search?query={encoded_q}"
                headers = {
                    "Accept": "application/json",
                    "Authorization": f"Bearer {access_token}",
                }
                client = HttpClient.get_client(force_ipv6=False)
                response = await client.get(url, headers=headers, timeout=10.0)

                if response.status_code == 200:
                    res_data = response.json()
                    if res_data.get("status") == "success" and "data" in res_data:
                        results = res_data["data"]
                        if results:
                            break
            except Exception as e:
                logger.error(f"Error querying Upstox instruments search for '{q}': {e}")

        if results:
            target_syms = [symbol_upper]
            if parsed_upstox_symbol:
                target_syms.append(parsed_upstox_symbol.upper().replace(" ", "").replace("-", ""))
            if parsed_upstox_symbol_compact:
                target_syms.append(parsed_upstox_symbol_compact.upper())

            # Find exact match for trading_symbol (case-insensitive)
            for item in results:
                tsym = item.get("trading_symbol", "").upper()
                tsym_clean = tsym.replace(" ", "").replace("-", "")
                if tsym_clean in target_syms:
                    lot_size = item.get("lot_size")
                    lot_size_val = int(lot_size) if lot_size is not None else 1
                    res = (
                        item.get("instrument_key", ""),
                        lot_size_val,
                        tsym
                    )
                    set_gateway_cached_data(cache_key, res)
                    return res

            # Fallback to first match if no exact match
            first = results[0]
            lot_size = first.get("lot_size")
            lot_size_val = int(lot_size) if lot_size is not None else 1
            res = (
                first.get("instrument_key", ""),
                lot_size_val,
                first.get("trading_symbol", "").upper()
            )
            set_gateway_cached_data(cache_key, res)
            return res

        # Database lookup fallback (bulletproof)
        if underlying and day and month and year and strike and opt_type:
            try:
                db_symbol = f"{underlying}-{day}{month}{year}-{strike}-{opt_type}".upper()
                from sqlalchemy import select
                from app.db.session import async_session_maker
                from app.db.models import UpstoxInstrument
                async with async_session_maker() as session:
                    stmt = select(UpstoxInstrument).filter(UpstoxInstrument.trading_symbol == db_symbol)
                    db_res = await session.execute(stmt)
                    inst_item = db_res.scalars().first()
                    if inst_item:
                        exch = inst_item.exchange.upper()
                        exch_segment = "NSE_FO" if exch == "NSE" else exch
                        inst_key = f"{exch_segment}|{inst_item.security_id}"
                        res = (
                            inst_key,
                            int(inst_item.lot_size),
                            db_symbol
                        )
                        set_gateway_cached_data(cache_key, res)
                        logger.info(f"[UPSTOX_RESOLVE] Resolved from database fallback: {res} for symbol: {symbol}")
                        return res
            except Exception as db_err:
                logger.error(f"Error querying database fallback for Upstox resolution: {db_err}")

        return "", 1, symbol

    @classmethod
    async def execute_order(
        cls, client_id: str, access_token: str, order_data: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Places a live order to Upstox exchange via v3 API.
        """
        qty = int(order_data.get("quantity", 0))
        price = float(order_data.get("price", 0.0))
        symbol = order_data.get("trading_symbol", "")
        tx_type = order_data.get("transaction_type", "BUY").upper()
        order_type = order_data.get("order_type", "MARKET").upper()
        trigger_price = float(order_data.get("trigger_price", 0.0))

        # 1. Resolve Upstox instrument_token & lot_size
        token, lot_size, resolved_symbol = await cls.resolve_instrument_token(symbol, access_token)
        if not token:
            raise BrokerGatewayException(f"Failed to resolve Upstox instrument token for symbol: {symbol}")

        # 2. Map fields to Upstox API V3 parameters
        # product: "I" (Intraday), "D" (Delivery)
        prod = (order_data.get("product") or "INTRADAY").upper()
        upstox_product = "D" if prod in ["CNC", "DELIVERY"] else "I"

        # order_type: MARKET, LIMIT, SL, SL-M
        upstox_order_type = order_type
        if upstox_order_type in ["STOP_LOSS", "SL-L", "SL_LIMIT"]:
            upstox_order_type = "SL"
        elif upstox_order_type in ["STOP_LOSS_MARKET", "SL-M", "SL_MARKET"]:
            upstox_order_type = "SL-M"
        elif upstox_order_type in ["MARKET", "MARKET PROTECTION", "MARKET_PROTECTION"]:
            upstox_order_type = "MARKET"
        elif upstox_order_type in ["LIMIT", "LIMIT-LTP"]:
            upstox_order_type = "LIMIT"
        else:
            upstox_order_type = "LIMIT" if price > 0.0 else "MARKET"

        url = "https://api-hft.upstox.com/v3/order/place"
        headers = {
            "Content-Type": "application/json",
            "Accept": "application/json",
            "Authorization": f"Bearer {access_token}",
        }

        payload = {
            "quantity": qty,
            "product": upstox_product,
            "validity": "DAY",
            "price": price if upstox_order_type in ["LIMIT", "SL"] else 0.0,
            "instrument_token": token,
            "order_type": upstox_order_type,
            "transaction_type": tx_type,
            "disclosed_quantity": 0,
            "trigger_price": trigger_price if upstox_order_type in ["SL", "SL-M"] else 0.0,
            "is_amo": False,
        }

        try:
            client = HttpClient.get_client(force_ipv6=False)
            logger.info(f"Upstox order payload: {payload}")
            response = await client.post(url, headers=headers, json=payload, timeout=10.0)

            if response.status_code in [200, 201]:
                res_data = response.json()
                if res_data.get("status") == "success" and "data" in res_data:
                    order_id = res_data["data"].get("order_id", "")
                    return {
                        "success": True,
                        "broker": "UPSTOX",
                        "client_id": client_id,
                        "broker_order_id": str(order_id),
                        "status": "SUBMITTED",
                        "message": "Order placed successfully via Upstox API V3.",
                        "trading_symbol": resolved_symbol,
                        "security_id": token,
                    }
                else:
                    raise BrokerGatewayException(f"Upstox order execution failed: {res_data}")
            else:
                raise BrokerGatewayException(f"Upstox order execution failed: HTTP {response.status_code} - {response.text}")
        except Exception as e:
            if isinstance(e, BrokerGatewayException):
                raise e
            raise BrokerGatewayException(f"Error placing order via Upstox API: {str(e)}")

    @classmethod
    async def cancel_order(cls, client_id: str, access_token: str, order_id: str) -> Dict[str, Any]:
        """
        Cancels an open order on Upstox via v3 API.
        """
        url = f"https://api-hft.upstox.com/v3/order/cancel?order_id={order_id}"
        headers = {
            "Accept": "application/json",
            "Authorization": f"Bearer {access_token}",
        }
        try:
            client = HttpClient.get_client(force_ipv6=False)
            response = await client.delete(url, headers=headers, timeout=10.0)
            if response.status_code in [200, 204]:
                return {"success": True, "message": "Upstox order cancelled successfully."}
            else:
                raise BrokerGatewayException(
                    f"Upstox order cancellation failed: HTTP {response.status_code} - {response.text}"
                )
        except Exception as e:
            if isinstance(e, BrokerGatewayException):
                raise e
            raise BrokerGatewayException(f"Error cancelling order via Upstox API: {e}")

    @classmethod
    async def fetch_orders(cls, client_id: str, access_token: str) -> List[Dict[str, Any]]:
        """
        Retrieves today's order book from Upstox via v2 API.
        """
        cache_key = f"orders:UPSTOX:{client_id}"
        cached_val = get_gateway_cached_data(cache_key, 5.0)
        if cached_val is not None:
            return cached_val

        try:
            url = "https://api.upstox.com/v2/order/retrieve-all"
            headers = {
                "Accept": "application/json",
                "Authorization": f"Bearer {access_token}",
            }
            client = HttpClient.get_client(force_ipv6=False)
            response = await client.get(url, headers=headers, timeout=10.0)

            if response.status_code == 200:
                res_data = response.json()
                orders_list = []
                if isinstance(res_data, dict):
                    orders_list = res_data.get("data", [])
                elif isinstance(res_data, list):
                    orders_list = res_data

                mapped_orders = []
                for uo in orders_list:
                    status_raw = uo.get("status", "OPEN").upper()
                    if status_raw in ["COMPLETE", "FILLED"]:
                        status_mapped = "COMPLETE"
                    elif "CANCEL" in status_raw:
                        status_mapped = "CANCELLED"
                    elif "REJECT" in status_raw:
                        status_mapped = "REJECTED"
                    else:
                        status_mapped = "PENDING"

                    order_time = uo.get("order_timestamp", "")
                    time_str = ""
                    if order_time:
                        try:
                            if " " in order_time:
                                dt = datetime.strptime(order_time, "%Y-%m-%d %H:%M:%S")
                            elif "T" in order_time:
                                clean_time = order_time.replace("Z", "")
                                if "+" in clean_time:
                                    clean_time = clean_time.split("+")[0]
                                dt = datetime.fromisoformat(clean_time)
                            else:
                                dt = datetime.fromisoformat(order_time)
                            time_str = dt.strftime("%I:%M:%S %p")
                        except Exception:
                            time_str = order_time
                    if not time_str:
                        from datetime import timezone, timedelta
                        ist_tz = timezone(timedelta(hours=5, minutes=30))
                        time_str = datetime.now(ist_tz).strftime("%I:%M:%S %p")

                    prod_raw = uo.get("product", "I").upper()
                    product_mapped = "CNC" if prod_raw == "D" else ("INTRADAY" if prod_raw == "I" else prod_raw)

                    mapped_orders.append({
                        "id": str(uo.get("order_id", "")),
                        "symbol": uo.get("trading_symbol", "") or uo.get("tradingsymbol", ""),
                        "exchange": uo.get("exchange", "NSE"),
                        "product": product_mapped,
                        "type": uo.get("transaction_type", "BUY").upper(),
                        "qty": int(uo.get("quantity", 0)),
                        "price": float(uo.get("price", 0.0)),
                        "status": status_mapped,
                        "time": time_str,
                        "message": uo.get("status_message") or "",
                        "security_id": str(uo.get("instrument_token", "")),
                        "order_type": uo.get("order_type", "LIMIT").upper(),
                        "filled_qty": int(uo.get("filled_quantity", 0)),
                        "remaining_qty": int(uo.get("pending_quantity", 0)),
                        "traded_price": float(uo.get("average_price", 0.0)),
                        "trigger_price": float(uo.get("trigger_price", 0.0)),
                    })
                set_gateway_cached_data(cache_key, mapped_orders)
                return mapped_orders
            elif response.status_code in [401, 403]:
                logger.error(f"Upstox get order book unauthorized/forbidden. Invalidating token. status={response.status_code}")
                from app.services.broker_gateway import BrokerGateway
                BrokerGateway.invalidate_token(access_token)
            else:
                logger.error(f"Upstox get order book returned HTTP {response.status_code} - {response.text}")
        except Exception as e:
            logger.error(f"Error fetching orders from Upstox: {e}")

        return []

    @classmethod
    async def fetch_positions(cls, client_id: str, access_token: str) -> List[Dict[str, Any]]:
        """
        Retrieves current active positions from Upstox API v2.
        Mapped to normalized unified schema.
        """
        cache_key = f"positions:UPSTOX:{client_id}"
        cached_val = get_gateway_cached_data(cache_key, 5.0)
        if cached_val is not None:
            return cached_val

        try:
            url = "https://api.upstox.com/v2/portfolio/short-term-positions"
            headers = {
                "Accept": "application/json",
                "Authorization": f"Bearer {access_token}",
            }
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
                    dimensions={"Broker": "UPSTOX", "Operation": "FetchPositions"}
                )
            except Exception:
                pass

            if response.status_code == 200:
                res_data = response.json()
                raw_positions = res_data.get("data", []) if isinstance(res_data, dict) else []
                
                mapped_positions = []
                for p in raw_positions:
                    qty = int(p.get("quantity") or 0)
                    buy_qty = int(p.get("buy_quantity") or p.get("day_buy_quantity") or 0)
                    sell_qty = int(p.get("sell_quantity") or p.get("day_sell_quantity") or 0)
                    
                    is_closed = qty == 0
                    if qty > 0:
                        position_type = "BUY"
                    elif qty < 0:
                        position_type = "SELL"
                    else:
                        position_type = "SELL" if sell_qty >= buy_qty else "BUY"
                        
                    buy_amount = float(p.get("buy_amount") or p.get("buy_value") or p.get("day_buy_value") or 0.0)
                    sell_amount = float(p.get("sell_amount") or p.get("sell_value") or p.get("day_sell_value") or 0.0)
                    
                    buy_avg = buy_amount / buy_qty if buy_qty > 0 else 0.0
                    sell_avg = sell_amount / sell_qty if sell_qty > 0 else 0.0
                    
                    avg_price = float(p.get("average_price") or 0.0)
                    if avg_price <= 0.0:
                        avg_price = buy_avg if position_type == "BUY" else sell_avg
                    if avg_price <= 0.0:
                        avg_price = buy_avg or sell_avg or 0.0

                    last_price = float(p.get("last_price") or 0.0)
                    realized_pnl = float(p.get("realised") or p.get("realised_pnl") or p.get("realized_pnl") or 0.0)
                    unrealized_pnl = float(p.get("unrealised") or p.get("unrealised_pnl") or p.get("unrealized_pnl") or 0.0)
                    pnl = float(p.get("pnl") or (realized_pnl + unrealized_pnl) or 0.0)
                    
                    prod_raw = p.get("product") or "I"
                    product_mapped = "CNC" if prod_raw == "D" else ("INTRADAY" if prod_raw == "I" else prod_raw)
                    
                    mapped_positions.append({
                        "symbol": p.get("trading_symbol") or p.get("tradingsymbol") or "",
                        "exchange": (p.get("exchange") or "NSE").upper(),
                        "type": position_type,
                        "qty": qty,
                        "is_closed": is_closed,
                        "avg_price": avg_price,
                        "current_price": last_price,
                        "pnl": pnl,
                        "day_pnl": pnl,
                        "realized_pnl": realized_pnl,
                        "unrealized_pnl": unrealized_pnl,
                        "multiplier": int(p.get("multiplier") or 1),
                        "security_id": str(p.get("instrument_token") or ""),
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
                        dimensions={"Broker": "UPSTOX", "Operation": "FetchPositions"}
                    )
                except Exception:
                    pass

                return mapped_positions
            else:
                logger.error(f"Upstox positions API returned status: {response.status_code}, response: {response.text}")
                
            try:
                from app.core.monitoring import CloudWatchMonitoringService
                CloudWatchMonitoringService.record_metric(
                    name="BrokerGatewayStatus",
                    value=0.0,
                    unit="None",
                    dimensions={"Broker": "UPSTOX", "Operation": "FetchPositions"}
                )
            except Exception:
                pass

        except Exception as e:
            logger.error(f"Error calling Upstox positions API: {str(e)}")
            try:
                from app.core.monitoring import CloudWatchMonitoringService
                CloudWatchMonitoringService.record_metric(
                    name="BrokerGatewayStatus",
                    value=0.0,
                    unit="None",
                    dimensions={"Broker": "UPSTOX", "Operation": "FetchPositions"}
                )
            except Exception:
                pass

        return []

    @classmethod
    async def fetch_holdings(cls, client_id: str, access_token: str) -> List[Dict[str, Any]]:
        """
        Retrieves current demat holdings from Upstox API v2.
        Mapped to normalized unified schema.
        """
        cache_key = f"holdings:UPSTOX:{client_id}"
        cached_val = get_gateway_cached_data(cache_key, 60.0)
        if cached_val is not None:
            return cached_val

        try:
            url = "https://api.upstox.com/v2/portfolio/long-term-holdings"
            headers = {
                "Accept": "application/json",
                "Authorization": f"Bearer {access_token}",
            }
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
                    dimensions={"Broker": "UPSTOX", "Operation": "FetchHoldings"}
                )
            except Exception:
                pass

            if response.status_code == 200:
                res_data = response.json()
                raw_holdings = res_data.get("data", []) if isinstance(res_data, dict) else []
                
                mapped_holdings = []
                for h in raw_holdings:
                    qty = int(h.get("quantity") or 0)
                    if qty > 0:
                        mapped_holdings.append({
                            "symbol": h.get("trading_symbol") or h.get("tradingsymbol") or "",
                            "exchange": (h.get("exchange") or "NSE").upper(),
                            "qty": qty,
                            "avg_price": float(h.get("average_price") or 0.0),
                            "current_price": float(h.get("last_price") or 0.0),
                            "pnl": float(h.get("pnl") or 0.0),
                            "security_id": str(h.get("instrument_token") or ""),
                        })

                set_gateway_cached_data(cache_key, mapped_holdings)

                try:
                    from app.core.monitoring import CloudWatchMonitoringService
                    CloudWatchMonitoringService.record_metric(
                        name="BrokerGatewayStatus",
                        value=1.0,
                        unit="None",
                        dimensions={"Broker": "UPSTOX", "Operation": "FetchHoldings"}
                    )
                except Exception:
                    pass

                return mapped_holdings
            else:
                logger.error(f"Upstox holdings API returned status: {response.status_code}, response: {response.text}")

            try:
                from app.core.monitoring import CloudWatchMonitoringService
                CloudWatchMonitoringService.record_metric(
                    name="BrokerGatewayStatus",
                    value=0.0,
                    unit="None",
                    dimensions={"Broker": "UPSTOX", "Operation": "FetchHoldings"}
                )
            except Exception:
                pass

        except Exception as e:
            logger.error(f"Error calling Upstox holdings API: {str(e)}")
            try:
                from app.core.monitoring import CloudWatchMonitoringService
                CloudWatchMonitoringService.record_metric(
                    name="BrokerGatewayStatus",
                    value=0.0,
                    unit="None",
                    dimensions={"Broker": "UPSTOX", "Operation": "FetchHoldings"}
                )
            except Exception:
                pass

            if cache_key in BROKER_GATEWAY_CACHE:
                entry = BROKER_GATEWAY_CACHE[cache_key]
                first_cached = entry.get("first_cached_at", entry["timestamp"])
                if time.time() - first_cached < 300.0:
                    entry["timestamp"] = time.time()
                    entry["custom_ttl"] = 60.0
                    return entry["data"]

        return []

    @classmethod
    async def fetch_market_quote(
        cls, symbol: str, exchange: str, security_id: str, access_token: str
    ) -> Dict[str, Any]:
        """
        Fetches the current LTP and OHLC quote for a symbol.
        """
        instrument_key = security_id
        if not instrument_key or "|" not in str(instrument_key):
            token, _, _ = await cls.resolve_instrument_token(symbol, access_token)
            instrument_key = token
        
        if not instrument_key:
            return {"success": False, "message": f"Failed to resolve instrument key for {symbol}."}

        try:
            import urllib.parse
            encoded_key = urllib.parse.quote(instrument_key)
            url = f"https://api.upstox.com/v2/market-quote/quotes?instrument_key={encoded_key}"
            headers = {
                "Accept": "application/json",
                "Authorization": f"Bearer {access_token}",
            }
            client = HttpClient.get_client(force_ipv6=False)
            
            # Fetch V3 LTP to get previous close (cp)
            cp_val = 0.0
            try:
                ltp_url = f"https://api.upstox.com/v3/market-quote/ltp?instrument_key={encoded_key}"
                ltp_resp = await client.get(ltp_url, headers=headers, timeout=3.0)
                if ltp_resp.status_code == 200:
                    ltp_data = ltp_resp.json()
                    if ltp_data.get("status") == "success" and "data" in ltp_data:
                        ltp_target = ltp_data["data"].get(instrument_key) or ltp_data["data"].get(instrument_key.replace("|", ":")) or list(ltp_data["data"].values())[0]
                        if ltp_target:
                            cp_val = float(ltp_target.get("cp") or 0.0)
            except Exception as e:
                logger.error(f"Error fetching Upstox V3 LTP: {e}")

            response = await client.get(url, headers=headers, timeout=5.0)

            if response.status_code == 200:
                res_data = response.json()
                if res_data.get("status") == "success" and "data" in res_data:
                    target = None
                    for key, val in res_data["data"].items():
                        if key.upper() == instrument_key.replace("|", ":").upper() or val.get("instrument_token", "").upper() == instrument_key.replace("|", ":").upper():
                            target = val
                            break
                    if not target and res_data["data"]:
                        target = list(res_data["data"].values())[0]

                    if target:
                        last_price = float(target.get("last_price") or 0.0)
                        
                        # Prioritize V3 cp, then net_change, then ohlc.close
                        close_val = cp_val
                        if close_val <= 0:
                            net_change = target.get("net_change")
                            if net_change is None:
                                net_change = target.get("change")
                            if net_change is not None:
                                close_val = last_price - float(net_change)
                                
                        if close_val <= 0:
                            ohlc = target.get("ohlc") or {}
                            close_val = float(ohlc.get("close") or last_price)
                            
                        if close_val <= 0:
                            close_val = last_price
                            
                        change = round(last_price - close_val, 2)
                        ohlc = target.get("ohlc") or {}
                        return {
                            "success": True,
                            "last_price": last_price,
                            "change": change,
                            "symbol": symbol,
                            "exchange": exchange,
                            "ohlc": {
                                "open": float(ohlc.get("open") or 0.0),
                                "high": float(ohlc.get("high") or 0.0),
                                "low": float(ohlc.get("low") or 0.0),
                                "close": close_val,
                            }
                        }
            logger.error(f"Upstox fetch_market_quote failed: {response.status_code} - {response.text}")
        except Exception as e:
            logger.error(f"Error fetching Upstox quote: {e}")
        
        return {"success": False, "message": "Failed to fetch quote."}

    @classmethod
    async def fetch_market_depth(
        cls, symbol: str, exchange: str, security_id: str, access_token: str
    ) -> Dict[str, Any]:
        """
        Fetches market depth (bids/asks) for a symbol.
        """
        instrument_key = security_id
        if not instrument_key or "|" not in str(instrument_key):
            token, _, _ = await cls.resolve_instrument_token(symbol, access_token)
            instrument_key = token
        
        if not instrument_key:
            return {"success": False, "message": f"Failed to resolve instrument key for {symbol}."}

        try:
            import urllib.parse
            encoded_key = urllib.parse.quote(instrument_key)
            url = f"https://api.upstox.com/v2/market-quote/quotes?instrument_key={encoded_key}"
            headers = {
                "Accept": "application/json",
                "Authorization": f"Bearer {access_token}",
            }
            client = HttpClient.get_client(force_ipv6=False)
            response = await client.get(url, headers=headers, timeout=5.0)

            if response.status_code == 200:
                res_data = response.json()
                if res_data.get("status") == "success" and "data" in res_data:
                    target = None
                    for key, val in res_data["data"].items():
                        if key.upper() == instrument_key.replace("|", ":").upper() or val.get("instrument_token", "").upper() == instrument_key.replace("|", ":").upper():
                            target = val
                            break
                    if not target and res_data["data"]:
                        target = list(res_data["data"].values())[0]

                    if target:
                        depth = target.get("depth") or {}
                        buy_list = depth.get("buy") or []
                        sell_list = depth.get("sell") or []
                        
                        bids = []
                        for b in buy_list:
                            bids.append({
                                "price": float(b.get("price") or 0.0),
                                "quantity": int(b.get("quantity") or 0),
                                "orders": int(b.get("orders") or 0)
                            })
                        asks = []
                        for s in sell_list:
                            asks.append({
                                "price": float(s.get("price") or 0.0),
                                "quantity": int(s.get("quantity") or 0),
                                "orders": int(s.get("orders") or 0)
                            })
                        
                        return {
                            "success": True,
                            "data": {
                                "bids": bids,
                                "asks": asks
                            }
                        }
        except Exception as e:
            logger.error(f"Error fetching Upstox market depth: {e}")
        
        return {"success": False, "message": "Failed to fetch market depth."}

    @staticmethod
    def resample_candles(candles_list, target_interval):
        if target_interval == "1D" or not candles_list:
            return candles_list

        from datetime import datetime as dt_cls, timedelta
        grouped = {}
        
        for c in candles_list:
            try:
                if isinstance(c["time"], int):
                    dt_obj = dt_cls.fromtimestamp(c["time"])
                else:
                    dt_obj = dt_cls.strptime(c["time"], "%Y-%m-%d")
            except Exception:
                continue
                
            if target_interval == "1W":
                year, week, weekday = dt_obj.isocalendar()
                monday = dt_obj - timedelta(days=weekday - 1)
                group_key = monday.strftime("%Y-%m-%d")
            elif target_interval == "1M":
                group_key = dt_obj.strftime("%Y-%m-01")
            elif target_interval == "1Y":
                group_key = dt_obj.strftime("%Y-01-01")
            else:
                group_key = c["time"]
                
            if group_key not in grouped:
                grouped[group_key] = []
            grouped[group_key].append(c)
            
        resampled_list = []
        for time_key in sorted(grouped.keys()):
            group_candles = grouped[time_key]
            open_val = group_candles[0]["open"]
            close_val = group_candles[-1]["close"]
            high_val = max(gc["high"] for gc in group_candles)
            low_val = min(gc["low"] for gc in group_candles)
            
            resampled_list.append({
                "time": time_key,
                "open": open_val,
                "high": high_val,
                "low": low_val,
                "close": close_val
            })
            
        return resampled_list

    @staticmethod
    def resample_intraday_candles(candles_list, minutes: int):
        if not candles_list or minutes <= 0:
            return candles_list
        bin_size = minutes * 60
        grouped = {}
        for c in candles_list:
            ts = c["time"]
            if isinstance(ts, str):
                try:
                    ts = int(float(ts))
                except ValueError:
                    continue
            else:
                ts = int(ts)
            
            bin_time = ts - (ts % bin_size)
            if bin_time not in grouped:
                grouped[bin_time] = []
            grouped[bin_time].append(c)
            
        resampled_list = []
        for time_key in sorted(grouped.keys()):
            group_candles = grouped[time_key]
            open_val = group_candles[0]["open"]
            close_val = group_candles[-1]["close"]
            high_val = max(gc["high"] for gc in group_candles)
            low_val = min(gc["low"] for gc in group_candles)
            
            resampled_list.append({
                "time": time_key,
                "open": open_val,
                "high": high_val,
                "low": low_val,
                "close": close_val
            })
        return resampled_list

    @classmethod
    async def fetch_historical_candles(
        cls, symbol: str, interval: str, security_id: str, access_token: str
    ) -> Dict[str, Any]:
        """
        Fetches historical candles for Upstox, handles active and expired options, and resamples.
        """
        instrument_key = security_id
        if not instrument_key or "|" not in str(instrument_key):
            token, _, _ = await cls.resolve_instrument_token(symbol, access_token)
            instrument_key = token
        
        if not instrument_key:
            return {"success": False, "message": f"Failed to resolve instrument key for {symbol}."}

        if interval == "3m":
            interval = "3min"
        elif interval == "5m":
            interval = "5min"
        elif interval == "10m":
            interval = "10min"
        elif interval == "1h":
            interval = "1hour"

        is_intraday = interval in ("3min", "5min", "10min", "1hour", "1minute", "30minute")
        interval_minutes = {
            "3min": 3,
            "5min": 5,
            "10min": 10,
            "1hour": 60,
            "1minute": 1,
            "30minute": 30
        }

        days_to_fetch = 5 if is_intraday else 60
        if interval == "1W":
            days_to_fetch = 365
        elif interval == "1M":
            days_to_fetch = 1095
        elif interval == "1Y":
            days_to_fetch = 3650

        from datetime import datetime as dt_class, timedelta, timezone
        to_date_dt = dt_class.now(timezone.utc)
        from_date_dt = to_date_dt - timedelta(days=days_to_fetch)
        
        to_date = to_date_dt.strftime("%Y-%m-%d")
        from_date = from_date_dt.strftime("%Y-%m-%d")

        upstox_interval = "1minute" if is_intraday else "day"
        if interval == "1W":
            upstox_interval = "week"
        elif interval == "1M":
            upstox_interval = "month"

        import urllib.parse
        encoded_key = urllib.parse.quote(instrument_key)

        headers = {
            "Accept": "application/json",
            "Authorization": f"Bearer {access_token}",
        }
        
        candles_data = []
        try:
            client = HttpClient.get_client(force_ipv6=False)
            
            # 1. Fetch historical candles for previous days (accepts date range)
            hist_url = f"https://api.upstox.com/v2/historical-candle/{encoded_key}/{upstox_interval}/{to_date}/{from_date}"
            response = await client.get(hist_url, headers=headers, timeout=10.0)
            if response.status_code == 200:
                res_data = response.json()
                data_dict = res_data.get("data")
                if res_data.get("status") == "success" and isinstance(data_dict, dict):
                    candles_data.extend(data_dict.get("candles", []) or [])
            
            # 2. Fetch intraday candles (for today's real-time candles during market hours)
            if is_intraday:
                intra_url = f"https://api.upstox.com/v2/historical-candle/intraday/{encoded_key}/1minute"
                response = await client.get(intra_url, headers=headers, timeout=10.0)
                if response.status_code == 200:
                    res_data = response.json()
                    data_dict = res_data.get("data")
                    if res_data.get("status") == "success" and isinstance(data_dict, dict):
                        candles_data.extend(data_dict.get("candles", []) or [])
            
            # 3. Fallback for expired instruments
            if not candles_data:
                logger.info(f"Checking expired instruments endpoint for {instrument_key}...")
                expired_url = f"https://api.upstox.com/v2/expired-instruments/historical-candle/{encoded_key}/{upstox_interval}/{to_date}/{from_date}"
                response = await client.get(expired_url, headers=headers, timeout=10.0)
                if response.status_code == 200:
                    res_data = response.json()
                    data_dict = res_data.get("data")
                    if res_data.get("status") == "success" and isinstance(data_dict, dict):
                        candles_data = data_dict.get("candles", []) or []

        except Exception as e:
            logger.error(f"Error querying Upstox historical candles: {e}")

        # De-duplicate candles by timestamp to avoid duplicates between historical and intraday feeds
        if candles_data:
            unique_candles = {}
            for row in candles_data:
                if not row or not isinstance(row, list) or len(row) < 5:
                    continue
                unique_candles[row[0]] = row
            candles_data = list(unique_candles.values())

        if not candles_data:
            return {"success": False, "message": "No historical candle data returned from Upstox API."}

        candles = []
        for row in candles_data:
            date_str = row[0]
            if is_intraday:
                try:
                    dt = dt_class.fromisoformat(date_str)
                    if dt.tzinfo is None:
                        dt = dt.replace(tzinfo=timezone(timedelta(hours=5, minutes=30)))
                    # Shift by +5:30 (+19800 seconds) to display IST local time
                    time_val = int(dt.timestamp()) + 19800
                except Exception:
                    time_val = int(time.time())
            else:
                time_val = date_str.split("T")[0]
            
            candles.append({
                "time": time_val,
                "open": float(row[1]),
                "high": float(row[2]),
                "low": float(row[3]),
                "close": float(row[4])
            })
        
        candles.sort(key=lambda x: x["time"])

        if is_intraday:
            target_min = interval_minutes.get(interval, 1)
            resampled = cls.resample_intraday_candles(candles, target_min)
        else:
            resampled = cls.resample_candles(candles, interval)

        return {"success": True, "data": resampled}

    @classmethod
    async def fetch_option_chain_expiries(
        cls, underlying_symbol: str, access_token: str
    ) -> Dict[str, Any]:
        """
        Retrieves active expiry dates for an underlying symbol from Upstox.
        """
        underlying_key = underlying_symbol
        if not ("NSE_INDEX" in underlying_key or "NSE_EQ" in underlying_key or "|" in underlying_key):
            known_indices = ["NIFTY", "BANKNIFTY", "FINNIFTY", "MIDCPNIFTY", "SENSEX", "BANKEX"]
            symbol_clean = underlying_symbol.upper().strip()
            if symbol_clean in known_indices:
                mapping = {
                    "NIFTY": "NSE_INDEX|Nifty 50",
                    "BANKNIFTY": "NSE_INDEX|Nifty Bank",
                    "FINNIFTY": "NSE_INDEX|Nifty Fin Service",
                    "MIDCPNIFTY": "NSE_INDEX|NIFTY MID SELECT",
                    "SENSEX": "BSE_INDEX|SENSEX",
                    "BANKEX": "BSE_INDEX|BANKEX"
                }
                underlying_key = mapping.get(symbol_clean, f"NSE_INDEX|{underlying_symbol}")
            else:
                token, _, _ = await cls.resolve_instrument_token(underlying_symbol, access_token)
                underlying_key = token
        
        if not underlying_key:
            return {"success": False, "message": f"Failed to resolve underlying instrument key for {underlying_symbol}."}

        try:
            import urllib.parse
            encoded_key = urllib.parse.quote(underlying_key)
            url = f"https://api.upstox.com/v2/option/contract?instrument_key={encoded_key}"
            headers = {
                "Accept": "application/json",
                "Authorization": f"Bearer {access_token}",
            }
            client = HttpClient.get_client(force_ipv6=False)
            response = await client.get(url, headers=headers, timeout=10.0)

            if response.status_code == 200:
                res_data = response.json()
                if res_data.get("status") == "success" and "data" in res_data:
                    exp_set = set()
                    for item in res_data["data"]:
                        exp = item.get("expiry")
                        if exp:
                            exp_set.add(exp)
                    
                    sorted_exp = sorted(list(exp_set))
                    
                    formatted_expiries = []
                    for exp in sorted_exp:
                        try:
                            dt = datetime.strptime(exp, "%Y-%m-%d")
                            formatted_expiries.append(dt.strftime("%d-%b-%y").upper())
                        except Exception:
                            formatted_expiries.append(exp)
                            
                    return {"success": True, "data": formatted_expiries}
            logger.error(f"Upstox fetch_option_chain_expiries failed: {response.status_code} - {response.text}")
        except Exception as e:
            logger.error(f"Error fetching Upstox option expiries: {e}")
            
        return {"success": False, "message": "Failed to fetch option expiries."}

    @staticmethod
    def generate_upstox_option_symbol(underlying: str, expiry_date_str: str, strike: float, option_type: str) -> str:
        try:
            dt = datetime.strptime(expiry_date_str, "%Y-%m-%d")
            year_two_digit = dt.strftime("%y")
            month_abbr = dt.strftime("%b").upper()
            day_str = dt.strftime("%d")
            return f"{underlying} {day_str} {month_abbr} {year_two_digit} {int(strike)} {option_type}"
        except Exception:
            return f"{underlying} {expiry_date_str} {int(strike)} {option_type}"

    @classmethod
    async def fetch_option_chain(
        cls, underlying_symbol: str, expiry: str, access_token: str
    ) -> Dict[str, Any]:
        """
        Retrieves option chain for an underlying symbol and expiry.
        """
        underlying_key = underlying_symbol
        if not ("NSE_INDEX" in underlying_key or "NSE_EQ" in underlying_key or "|" in underlying_key):
            known_indices = ["NIFTY", "BANKNIFTY", "FINNIFTY", "MIDCPNIFTY", "SENSEX", "BANKEX"]
            symbol_clean = underlying_symbol.upper().strip()
            if symbol_clean in known_indices:
                mapping = {
                    "NIFTY": "NSE_INDEX|Nifty 50",
                    "BANKNIFTY": "NSE_INDEX|Nifty Bank",
                    "FINNIFTY": "NSE_INDEX|Nifty Fin Service",
                    "MIDCPNIFTY": "NSE_INDEX|NIFTY MID SELECT",
                    "SENSEX": "BSE_INDEX|SENSEX",
                    "BANKEX": "BSE_INDEX|BANKEX"
                }
                underlying_key = mapping.get(symbol_clean, f"NSE_INDEX|{underlying_symbol}")
            else:
                token, _, _ = await cls.resolve_instrument_token(underlying_symbol, access_token)
                underlying_key = token

        if not underlying_key:
            return {"success": False, "message": f"Failed to resolve underlying instrument key for {underlying_symbol}."}

        try:
            dt = datetime.strptime(expiry, "%d-%b-%y")
            upstox_expiry = dt.strftime("%Y-%m-%d")
        except Exception:
            upstox_expiry = expiry

        try:
            import urllib.parse
            encoded_key = urllib.parse.quote(underlying_key)
            url = f"https://api.upstox.com/v2/option/chain?instrument_key={encoded_key}&expiry_date={upstox_expiry}"
            headers = {
                "Accept": "application/json",
                "Authorization": f"Bearer {access_token}",
            }
            client = HttpClient.get_client(force_ipv6=False)
            response = await client.get(url, headers=headers, timeout=10.0)

            if response.status_code == 200:
                res_data = response.json()
                if res_data.get("status") == "success" and "data" in res_data:
                    underlying_val = 0.0
                    oc_list = []
                    
                    for row in res_data["data"]:
                        strike = float(row.get("strike_price", 0.0))
                        underlying_val = float(row.get("underlying_spot_price", 0.0))
                        
                        ce_raw = row.get("call_options")
                        pe_raw = row.get("put_options")
                        
                        ce_data = {"oi": 0, "ltp": 0.0, "security_id": "", "trading_symbol": ""}
                        pe_data = {"oi": 0, "ltp": 0.0, "security_id": "", "trading_symbol": ""}
                        
                        if ce_raw:
                            md = ce_raw.get("market_data", {})
                            symbol = ce_raw.get("symbol") or ce_raw.get("trading_symbol")
                            if not symbol:
                                symbol = cls.generate_upstox_option_symbol(underlying_symbol, upstox_expiry, strike, "CE")
                            ce_data = {
                                "oi": int(md.get("oi", 0)),
                                "ltp": float(md.get("ltp", 0.0)),
                                "security_id": ce_raw.get("instrument_key", ""),
                                "trading_symbol": symbol
                            }
                        
                        if pe_raw:
                            md = pe_raw.get("market_data", {})
                            symbol = pe_raw.get("symbol") or pe_raw.get("trading_symbol")
                            if not symbol:
                                symbol = cls.generate_upstox_option_symbol(underlying_symbol, upstox_expiry, strike, "PE")
                            pe_data = {
                                "oi": int(md.get("oi", 0)),
                                "ltp": float(md.get("ltp", 0.0)),
                                "security_id": pe_raw.get("instrument_key", ""),
                                "trading_symbol": symbol
                            }
                        
                        oc_list.append({
                            "strike_price": strike,
                            "ce": ce_data,
                            "pe": pe_data
                        })
                    
                    oc_list.sort(key=lambda x: x["strike_price"])
                    
                    return {
                        "success": True,
                        "data": {
                            "underlying_value": round(underlying_val, 2),
                            "oc": oc_list
                        }
                    }
            logger.error(f"Upstox fetch_option_chain failed: {response.status_code} - {response.text}")
        except Exception as e:
            logger.error(f"Error fetching Upstox option chain: {e}")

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
            import urllib.parse
            import asyncio
            from app.core.http_client import HttpClient
            from app.services.feed_handler_service import InMemoryTickStore
            from app.services.redis_service import RedisService

            instrument_keys = []
            key_to_metadata = {} # instrument_key -> (security_id, exchange, symbol)

            for sec_id, exchange, symbol in symbols_info:
                if not symbol:
                    continue
                
                # If sec_id looks like an Upstox key, use it
                if sec_id and "|" in str(sec_id):
                    instrument_key = sec_id
                else:
                    # Resolve symbol to Upstox key
                    instrument_key, _, _ = await cls.resolve_instrument_token(symbol, access_token)
                
                if instrument_key:
                    instrument_keys.append(instrument_key)
                    key_to_metadata[instrument_key] = (sec_id, exchange, symbol)

            prices_res = {}
            if not instrument_keys:
                return {}

            client = HttpClient.get_client(force_ipv6=False)
            
            # Split into batches of 50
            batch_size = 50
            for i in range(0, len(instrument_keys), batch_size):
                batch_keys = instrument_keys[i:i + batch_size]
                joined_keys = ",".join(batch_keys)
                encoded_keys = urllib.parse.quote(joined_keys)
                
                url = f"https://api.upstox.com/v2/market-quote/quotes?instrument_key={encoded_keys}"
                headers = {
                    "Accept": "application/json",
                    "Authorization": f"Bearer {access_token}",
                }
                
                t_recv = int(time.time() * 1000)
                try:
                    response = await client.get(url, headers=headers, timeout=5.0)
                    if response.status_code == 200:
                        res_json = response.json()
                        if res_json.get("status") == "success" and "data" in res_json:
                            for inst_key, val in res_json["data"].items():
                                # Normalize colon to pipe to match subscription format
                                inst_key_norm = inst_key.replace(":", "|")
                                meta = (
                                    key_to_metadata.get(inst_key)
                                    or key_to_metadata.get(inst_key.upper())
                                    or key_to_metadata.get(inst_key_norm)
                                    or key_to_metadata.get(inst_key_norm.upper())
                                )
                                if not meta:
                                    for k, m in key_to_metadata.items():
                                        k_norm = k.replace(":", "|").upper()
                                        if k.upper() == inst_key.upper() or k_norm == inst_key_norm.upper():
                                            meta = m
                                            break
                                
                                if meta:
                                    sec_id, exchange, symbol = meta
                                else:
                                    # Use normalized (pipe) format for sec_id
                                    parts = inst_key_norm.split("|")
                                    exchange = parts[0].split("_")[0] if parts else "NSE"
                                    symbol = parts[1] if len(parts) > 1 else inst_key_norm
                                    sec_id = inst_key_norm
                                
                                last_price = float(val.get("last_price", 0.0))
                                ohlc = val.get("ohlc", {})
                                day_high = float(ohlc.get("high", 0.0))
                                day_low = float(ohlc.get("low", 0.0))
                                prev_close = float(ohlc.get("close", 0.0))
                                day_open = float(ohlc.get("open", 0.0))

                                if last_price > 0:
                                    prices_res[symbol] = last_price
                                    # Also key by security ID if relevant
                                    if sec_id:
                                        prices_res[sec_id] = last_price

                                    tick_payload = {
                                        "action": "feed",
                                        "securityId": sec_id,
                                        "symbol": symbol,
                                        "exchange": exchange,
                                        "last_price": round(last_price, 2),
                                        "t_recv": t_recv,
                                        "t_process": int(time.time() * 1000),
                                        "ohlc": {
                                            "open": round(day_open, 2) if day_open > 0 else round(last_price, 2),
                                            "high": round(day_high, 2) if day_high > 0 else round(last_price, 2),
                                            "low": round(day_low, 2) if day_low > 0 else round(last_price, 2),
                                            "close": round(prev_close, 2) if prev_close > 0 else round(last_price, 2)
                                        }
                                    }
                                    
                                    # Update caches
                                    InMemoryTickStore.set(sec_id, tick_payload)
                                    if symbol:
                                        InMemoryTickStore.set(symbol, tick_payload)
                                        
                                        asyncio.create_task(
                                            RedisService.cache_ltp(exchange, symbol, last_price)
                                        )
                                        asyncio.create_task(
                                            RedisService.cache_tick(symbol, tick_payload)
                                        )
                                    
                                    # Cache under normalized short index names and Dhan IDs
                                    _alias_map = {
                                        "NSE_INDEX|NIFTY 50": ("NIFTY", "13"),
                                        "NSE_INDEX|NIFTY BANK": ("BANKNIFTY", "25"),
                                        "NSE_INDEX|NIFTY FIN SERVICE": ("FINNIFTY", "27"),
                                        "NSE_INDEX|NIFTY MID SELECT": ("MIDCPNIFTY", "442"),
                                        "BSE_INDEX|SENSEX": ("SENSEX", "51"),
                                        "BSE_INDEX|BANKEX": ("BANKEX", "69"),
                                    }
                                    alias_key = sec_id.upper() if sec_id else ""
                                    alias_match = _alias_map.get(alias_key)
                                    if alias_match:
                                        short_name, dhan_id = alias_match
                                        InMemoryTickStore.set(short_name, tick_payload)
                                        InMemoryTickStore.set(dhan_id, tick_payload)
                    else:
                        logger.error(f"Upstox bulk quote fetch failed: HTTP {response.status_code} - {response.text}")
                except Exception as batch_err:
                    logger.error(f"Error querying batch quote for Upstox: {batch_err}")

            return prices_res

        except Exception as e:
            logger.error(f"Error bulk fetching prices for Upstox: {e}")
        return {}
