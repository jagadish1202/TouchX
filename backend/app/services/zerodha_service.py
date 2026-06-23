import time
import logging
import asyncio
import json
from datetime import datetime
from typing import Dict, List, Any
from app.core.http_client import HttpClient
from app.services.broker_gateway import (
    get_gateway_cached_data,
    set_gateway_cached_data,
    BrokerGatewayException
)

logger = logging.getLogger("app.services.zerodha_service")

class ZerodhaService:
    @classmethod
    async def _get_zerodha_api_key(cls, client_id: str) -> str:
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
    async def resolve_zerodha_instrument_token(
        cls, symbol: str, expiry_date_str: str = None
    ) -> str:
        from app.services.zerodha_instruments import ZerodhaInstrumentManager
        token, _, _ = await ZerodhaInstrumentManager.resolve_symbol_to_token_and_lot(symbol, expiry_date_str)
        return str(token) if token else ""

    @classmethod
    async def fetch_funds(cls, client_id: str, access_token: str) -> Dict[str, Any]:
        cache_key = f"funds:ZERODHA:{client_id}"
        cached_val = get_gateway_cached_data(cache_key, 5.0)
        if cached_val:
            return cached_val

        try:
            api_key = await cls._get_zerodha_api_key(client_id)
            url = "https://api.kite.trade/user/margins"
            headers = {
                "X-Kite-Version": "3",
                "Authorization": f"token {api_key}:{access_token}",
            }
            client = HttpClient.get_client(force_ipv6=False)
            start_time = time.time()
            response = await client.get(url, headers=headers, timeout=10.0)
            latency_ms = (time.time() - start_time) * 1000.0

            from app.core.monitoring import CloudWatchMonitoringService
            CloudWatchMonitoringService.record_metric(
                name="DhanApiLatency",
                value=latency_ms,
                unit="Milliseconds",
                dimensions={"Broker": "ZERODHA", "Operation": "FetchFunds"}
            )
            if response.status_code == 200:
                res_data = response.json()
                equity_data = res_data.get("data", {}).get("equity", {})
                avail = equity_data.get("available", {})
                util = equity_data.get("utilised", {})
                
                cash = float(avail.get("cash", 0.0))
                collateral = float(avail.get("collateral", 0.0))
                utilised = float(util.get("debits", 0.0))
                available = float(avail.get("live_balance", cash))

                res_payload = {
                    "broker": "ZERODHA",
                    "client_id": client_id,
                    "cash": cash,
                    "collateral": collateral,
                    "utilised": utilised,
                    "available": available,
                }
                set_gateway_cached_data(cache_key, res_payload)
                CloudWatchMonitoringService.record_metric(
                    name="BrokerGatewayStatus",
                    value=1.0,
                    unit="None",
                    dimensions={"Broker": "ZERODHA", "Operation": "FetchFunds"}
                )
                return res_payload
            else:
                CloudWatchMonitoringService.record_metric(
                    name="BrokerGatewayStatus",
                    value=0.0,
                    unit="None",
                    dimensions={"Broker": "ZERODHA", "Operation": "FetchFunds"}
                )
        except Exception as e:
            latency_ms = (time.time() - start_time) * 1000.0 if 'start_time' in locals() else 0.0
            logger.error(f"Error calling Zerodha margins API: {str(e)}")
            from app.core.monitoring import CloudWatchMonitoringService
            CloudWatchMonitoringService.record_metric(
                name="DhanApiLatency",
                value=latency_ms,
                unit="Milliseconds",
                dimensions={"Broker": "ZERODHA", "Operation": "FetchFunds"}
            )
            CloudWatchMonitoringService.record_metric(
                name="BrokerGatewayStatus",
                value=0.0,
                unit="None",
                dimensions={"Broker": "ZERODHA", "Operation": "FetchFunds"}
            )

        return {
            "broker": "ZERODHA",
            "client_id": client_id,
            "cash": 0.0,
            "collateral": 0.0,
            "utilised": 0.0,
            "available": 0.0,
        }

    @classmethod
    async def fetch_positions(cls, client_id: str, access_token: str) -> List[Dict[str, Any]]:
        cache_key = f"positions:ZERODHA:{client_id}"
        cached_val = get_gateway_cached_data(cache_key, 5.0)
        if cached_val is not None:
            return cached_val

        try:
            api_key = await cls._get_zerodha_api_key(client_id)
            url = "https://api.kite.trade/portfolio/positions"
            headers = {
                "X-Kite-Version": "3",
                "Authorization": f"token {api_key}:{access_token}",
            }
            client = HttpClient.get_client(force_ipv6=False)
            start_time = time.time()
            response = await client.get(url, headers=headers, timeout=10.0)
            latency_ms = (time.time() - start_time) * 1000.0

            from app.core.monitoring import CloudWatchMonitoringService
            CloudWatchMonitoringService.record_metric(
                name="DhanApiLatency",
                value=latency_ms,
                unit="Milliseconds",
                dimensions={"Broker": "ZERODHA", "Operation": "FetchPositions"}
            )
            if response.status_code == 200:
                CloudWatchMonitoringService.record_metric(
                    name="BrokerGatewayStatus",
                    value=1.0,
                    unit="None",
                    dimensions={"Broker": "ZERODHA", "Operation": "FetchPositions"}
                )
                res_data = response.json()
                net_positions = res_data.get("data", {}).get("net", [])
                
                mapped_positions = []
                for kp in net_positions:
                    raw_qty = int(kp.get("quantity", 0))
                    buy_qty = int(kp.get("buy_quantity", 0))
                    sell_qty = int(kp.get("sell_quantity", 0))
                    
                    is_closed = raw_qty == 0
                    position_type = "SELL" if raw_qty < 0 else "BUY"
                    if raw_qty == 0:
                        position_type = "SELL" if sell_qty >= buy_qty else "BUY"
                        
                    buy_avg = float(kp.get("buy_price", 0.0))
                    sell_avg = float(kp.get("sell_price", 0.0))
                    avg_price = float(kp.get("average_price", 0.0))
                    
                    last_price = float(kp.get("last_price", 0.0))
                    pnl = float(kp.get("pnl", 0.0))
                    realized_pnl = float(kp.get("realised", 0.0))
                    unrealized_pnl = float(kp.get("unrealised", 0.0))
                    
                    ex = kp.get("exchange", "NSE").upper()
                    exchange = "NSE"
                    if ex in ["NSE", "NFO", "CDS"]:
                        exchange = "NSE"
                    elif ex in ["BSE", "BFO", "BCD"]:
                        exchange = "BSE"
                    elif ex == "MCX":
                        exchange = "MCX"
                    
                    multiplier = int(kp.get("multiplier", 1))

                    mapped_positions.append({
                        "symbol": kp.get("tradingsymbol", ""),
                        "exchange": exchange,
                        "type": position_type,
                        "qty": raw_qty,
                        "is_closed": is_closed,
                        "avg_price": avg_price,
                        "current_price": last_price,
                        "pnl": pnl,
                        "day_pnl": pnl,
                        "realized_pnl": realized_pnl,
                        "unrealized_pnl": unrealized_pnl,
                        "multiplier": multiplier,
                        "security_id": str(kp.get("instrument_token", "")),
                        "buy_qty": buy_qty,
                        "sell_qty": sell_qty,
                        "buy_avg": buy_avg,
                        "sell_avg": sell_avg,
                        "product": kp.get("product", "NRML"),
                    })
                set_gateway_cached_data(cache_key, mapped_positions)
                return mapped_positions
            else:
                CloudWatchMonitoringService.record_metric(
                    name="BrokerGatewayStatus",
                    value=0.0,
                    unit="None",
                    dimensions={"Broker": "ZERODHA", "Operation": "FetchPositions"}
                )
        except Exception as e:
            latency_ms = (time.time() - start_time) * 1000.0 if 'start_time' in locals() else 0.0
            logger.error(f"Error calling Zerodha positions API: {str(e)}")
            from app.core.monitoring import CloudWatchMonitoringService
            CloudWatchMonitoringService.record_metric(
                name="DhanApiLatency",
                value=latency_ms,
                unit="Milliseconds",
                dimensions={"Broker": "ZERODHA", "Operation": "FetchPositions"}
            )
            CloudWatchMonitoringService.record_metric(
                name="BrokerGatewayStatus",
                value=0.0,
                unit="None",
                dimensions={"Broker": "ZERODHA", "Operation": "FetchPositions"}
            )

        return []

    @classmethod
    async def fetch_holdings(cls, client_id: str, access_token: str) -> List[Dict[str, Any]]:
        cache_key = f"holdings:ZERODHA:{client_id}"
        cached_val = get_gateway_cached_data(cache_key, 60.0)
        if cached_val is not None:
            return cached_val

        try:
            api_key = await cls._get_zerodha_api_key(client_id)
            url = "https://api.kite.trade/portfolio/holdings"
            headers = {
                "X-Kite-Version": "3",
                "Authorization": f"token {api_key}:{access_token}",
            }
            client = HttpClient.get_client(force_ipv6=False)
            start_time = time.time()
            response = await client.get(url, headers=headers, timeout=10.0)
            latency_ms = (time.time() - start_time) * 1000.0

            from app.core.monitoring import CloudWatchMonitoringService
            CloudWatchMonitoringService.record_metric(
                name="DhanApiLatency",
                value=latency_ms,
                unit="Milliseconds",
                dimensions={"Broker": "ZERODHA", "Operation": "FetchHoldings"}
            )
            if response.status_code == 200:
                CloudWatchMonitoringService.record_metric(
                    name="BrokerGatewayStatus",
                    value=1.0,
                    unit="None",
                    dimensions={"Broker": "ZERODHA", "Operation": "FetchHoldings"}
                )
                res_data = response.json()
                holdings_list = res_data.get("data", [])
                
                mapped_holdings = []
                for kh in holdings_list:
                    qty = int(kh.get("quantity", 0))
                    if qty > 0:
                        avg_price = float(kh.get("average_price", 0.0))
                        last_price = float(kh.get("last_price", 0.0))
                        pnl = float(kh.get("pnl", 0.0))
                        
                        mapped_holdings.append({
                            "symbol": kh.get("tradingsymbol", ""),
                            "exchange": kh.get("exchange", "NSE").upper(),
                            "qty": qty,
                            "avg_price": avg_price,
                            "current_price": last_price,
                            "pnl": pnl,
                            "security_id": str(kh.get("instrument_token", "")),
                        })
                set_gateway_cached_data(cache_key, mapped_holdings)
                return mapped_holdings
            else:
                CloudWatchMonitoringService.record_metric(
                    name="BrokerGatewayStatus",
                    value=0.0,
                    unit="None",
                    dimensions={"Broker": "ZERODHA", "Operation": "FetchHoldings"}
                )
        except Exception as e:
            latency_ms = (time.time() - start_time) * 1000.0 if 'start_time' in locals() else 0.0
            logger.error(f"Error calling Zerodha holdings API: {str(e)}")
            from app.core.monitoring import CloudWatchMonitoringService
            CloudWatchMonitoringService.record_metric(
                name="DhanApiLatency",
                value=latency_ms,
                unit="Milliseconds",
                dimensions={"Broker": "ZERODHA", "Operation": "FetchHoldings"}
            )
            CloudWatchMonitoringService.record_metric(
                name="BrokerGatewayStatus",
                value=0.0,
                unit="None",
                dimensions={"Broker": "ZERODHA", "Operation": "FetchHoldings"}
            )

        return []

    @classmethod
    async def fetch_orders(cls, client_id: str, access_token: str) -> List[Dict[str, Any]]:
        cache_key = f"orders:ZERODHA:{client_id}"
        cached_val = get_gateway_cached_data(cache_key, 5.0)
        if cached_val is not None:
            return cached_val

        try:
            api_key = await cls._get_zerodha_api_key(client_id)
            url = "https://api.kite.trade/orders"
            headers = {
                "X-Kite-Version": "3",
                "Authorization": f"token {api_key}:{access_token}",
            }
            client = HttpClient.get_client(force_ipv6=False)
            start_time = time.time()
            response = await client.get(url, headers=headers, timeout=10.0)
            latency_ms = (time.time() - start_time) * 1000.0

            from app.core.monitoring import CloudWatchMonitoringService
            CloudWatchMonitoringService.record_metric(
                name="DhanApiLatency",
                value=latency_ms,
                unit="Milliseconds",
                dimensions={"Broker": "ZERODHA", "Operation": "FetchOrders"}
            )
            if response.status_code == 200:
                CloudWatchMonitoringService.record_metric(
                    name="BrokerGatewayStatus",
                    value=1.0,
                    unit="None",
                    dimensions={"Broker": "ZERODHA", "Operation": "FetchOrders"}
                )
                res_data = response.json()
                orders_list = res_data.get("data", [])
                
                mapped_orders = []
                for ko in orders_list:
                    status_kite = ko.get("status", "OPEN").upper()
                    status_mapped = "COMPLETE"
                    if status_kite == "COMPLETE":
                        status_mapped = "COMPLETE"
                    elif status_kite in ["CANCELLED", "CANCELLED BY SYSTEM"]:
                        status_mapped = "CANCELLED"
                    elif "REJECTED" in status_kite:
                        status_mapped = "REJECTED"
                    else:
                        status_mapped = "PENDING"
                    
                    order_time = ko.get("order_timestamp", "")
                    time_str = ""
                    if order_time:
                        try:
                            if " " in order_time:
                                dt = datetime.strptime(order_time, "%Y-%m-%d %H:%M:%S")
                            else:
                                dt = datetime.fromisoformat(order_time.replace("Z", ""))
                            time_str = dt.strftime("%I:%M:%S %p")
                        except Exception:
                            time_str = order_time
                    if not time_str:
                        from datetime import timezone, timedelta
                        ist_tz = timezone(timedelta(hours=5, minutes=30))
                        time_str = datetime.now(ist_tz).strftime("%I:%M:%S %p")

                    ex = ko.get("exchange", "NSE").upper()
                    exchange = "NSE"
                    if ex in ["NSE", "NFO", "CDS"]:
                        exchange = "NSE"
                    elif ex in ["BSE", "BFO", "BCD"]:
                        exchange = "BSE"
                    elif ex == "MCX":
                        exchange = "MCX"

                    mapped_orders.append({
                        "id": str(ko.get("order_id", "")),
                        "symbol": ko.get("tradingsymbol", ""),
                        "exchange": exchange,
                        "product": ko.get("product", "NRML"),
                        "type": ko.get("transaction_type", "BUY"),
                        "qty": int(ko.get("quantity", 0)),
                        "price": float(ko.get("price", 0.0)),
                        "status": status_mapped,
                        "time": time_str,
                        "message": ko.get("status_message") or "",
                        "security_id": str(ko.get("instrument_token", "")),
                        "order_type": ko.get("order_type", "LIMIT"),
                        "filled_qty": int(ko.get("filled_quantity", 0)),
                        "remaining_qty": int(ko.get("pending_quantity", 0)),
                        "traded_price": float(ko.get("average_price", 0.0)),
                        "trigger_price": float(ko.get("trigger_price", 0.0)),
                    })
                set_gateway_cached_data(cache_key, mapped_orders)
                return mapped_orders
            else:
                CloudWatchMonitoringService.record_metric(
                    name="BrokerGatewayStatus",
                    value=0.0,
                    unit="None",
                    dimensions={"Broker": "ZERODHA", "Operation": "FetchOrders"}
                )
        except Exception as e:
            latency_ms = (time.time() - start_time) * 1000.0 if 'start_time' in locals() else 0.0
            logger.error(f"Error calling Zerodha orders API: {str(e)}")
            from app.core.monitoring import CloudWatchMonitoringService
            CloudWatchMonitoringService.record_metric(
                name="DhanApiLatency",
                value=latency_ms,
                unit="Milliseconds",
                dimensions={"Broker": "ZERODHA", "Operation": "FetchOrders"}
            )
            CloudWatchMonitoringService.record_metric(
                name="BrokerGatewayStatus",
                value=0.0,
                unit="None",
                dimensions={"Broker": "ZERODHA", "Operation": "FetchOrders"}
            )

        return []

    @classmethod
    async def execute_order(
        cls, client_id: str, access_token: str, order_data: Dict[str, Any]
    ) -> Dict[str, Any]:
        qty = int(order_data.get("quantity", 0))
        price = float(order_data.get("price", 0.0))
        symbol = order_data.get("trading_symbol", "")
        tx_type = order_data.get("transaction_type", "BUY").upper()
        exchange = order_data.get("exchange", "NSE").upper()
        order_type = order_data.get("order_type", "MARKET").upper()
        trigger_price = float(order_data.get("trigger_price", 0.0))

        start_time = time.time()
        try:
            from app.services.zerodha_instruments import ZerodhaInstrumentManager
            token, lot_size, resolved_trading_symbol = await ZerodhaInstrumentManager.resolve_symbol_to_token_and_lot(symbol)
            
            symbol_upper = symbol.upper()
            resolved_upper = resolved_trading_symbol.upper() if resolved_trading_symbol else ""
            is_fno = (
                symbol_upper.endswith("CE")
                or symbol_upper.endswith("PE")
                or " CE" in symbol_upper
                or " PE" in symbol_upper
                or "-CE" in symbol_upper
                or "-PE" in symbol_upper
                or "FUT" in symbol_upper
                or resolved_upper.endswith("CE")
                or resolved_upper.endswith("PE")
                or " CE" in resolved_upper
                or " PE" in resolved_upper
                or "-CE" in resolved_upper
                or "-PE" in resolved_upper
                or "FUT" in resolved_upper
            )
            
            kite_exchange = exchange
            if exchange == "NSE":
                kite_exchange = "NFO" if is_fno else "NSE"
            elif exchange == "BSE":
                kite_exchange = "BFO" if is_fno else "BSE"
            elif exchange == "MCX":
                kite_exchange = "MCX"
            
            kite_product = "MIS"
            prod = (order_data.get("product") or "INTRADAY").upper()
            if prod == "CNC":
                kite_product = "CNC"
            elif prod in ["MARGIN", "NRML"]:
                kite_product = "NRML"
            else:
                kite_product = "MIS"
            
            kite_order_type = order_type.upper()
            if kite_order_type in ["STOP_LOSS", "SL-L", "SL_LIMIT"]:
                kite_order_type = "SL"
            elif kite_order_type in ["STOP_LOSS_MARKET", "SL-M", "SL_MARKET"]:
                kite_order_type = "SL-M"
            elif kite_order_type in ["MARKET", "MARKET PROTECTION"]:
                kite_order_type = "MARKET"
            else:
                kite_order_type = "LIMIT"

            if is_fno and kite_order_type == "MARKET":
                # Convert F&O market order to limit order at LTP to satisfy Zerodha API restriction
                from app.services.feed_handler_service import InMemoryTickStore
                tick = InMemoryTickStore.get(symbol) or InMemoryTickStore.get(resolved_trading_symbol)
                ltp = 0.0
                if tick and "last_price" in tick:
                    ltp = float(tick["last_price"])
                
                if ltp <= 0:
                    try:
                        ltp_quote = await cls.fetch_ltp_quote(client_id, access_token, symbol, exchange)
                        if ltp_quote and "last_price" in ltp_quote:
                            ltp = float(ltp_quote["last_price"])
                    except Exception:
                        pass
                
                if ltp > 0:
                    kite_order_type = "LIMIT"
                    # Simulate market order with 3% slippage protection buffer to ensure execution
                    if tx_type == "BUY":
                        price = round(ltp * 1.03, 1)
                    else:
                        price = round(ltp * 0.97, 1)
                    # Round to nearest 0.05 tick size
                    price = round(price * 20) / 20.0
                else:
                    raise BrokerGatewayException(
                        "Market orders for F&O options are disabled by Zerodha. Could not resolve live LTP to place a Limit order."
                    )

            if is_fno and lot_size > 1 and qty % lot_size != 0:
                raise BrokerGatewayException(
                    f"Order validation failed: Quantity {qty} must be a multiple of the lot size ({lot_size}) for F&O contract '{symbol}'."
                )

            api_key = await cls._get_zerodha_api_key(client_id)
            url = f"https://api.kite.trade/orders/{order_data.get('order_variety', 'regular')}"
            headers = {
                "X-Kite-Version": "3",
                "Authorization": f"token {api_key}:{access_token}",
                "Content-Type": "application/x-www-form-urlencoded",
            }
            
            payload = {
                "tradingsymbol": resolved_trading_symbol,
                "exchange": kite_exchange,
                "transaction_type": tx_type,
                "order_type": kite_order_type,
                "quantity": qty,
                "product": kite_product,
                "validity": "DAY",
                "price": price if kite_order_type in ["LIMIT", "SL"] else 0.0,
                "trigger_price": trigger_price if kite_order_type in ["SL", "SL-M"] else 0.0,
            }
            
            logger.info(f"Zerodha order payload: {json.dumps(payload)}")
            client = HttpClient.get_client(force_ipv6=False)
            response = await client.post(url, headers=headers, data=payload, timeout=10.0)
            
            try:
                res_json = response.json()
                logger.info(f"Zerodha order response code: {response.status_code}, JSON: {json.dumps(res_json)}")
            except Exception:
                logger.info(f"Zerodha order response code: {response.status_code}, raw: {response.text}")
            
            latency_ms = (time.time() - start_time) * 1000.0
            from app.core.monitoring import CloudWatchMonitoringService

            if response.status_code in [200, 201]:
                res_data = response.json()
                order_id = res_data.get("data", {}).get("order_id", "")
                
                CloudWatchMonitoringService.record_metric(
                    name="OrderPlacementLatency",
                    value=latency_ms,
                    unit="Milliseconds",
                    dimensions={"Broker": "ZERODHA", "Status": "Success", "Symbol": symbol}
                )
                CloudWatchMonitoringService.record_metric(
                    name="BrokerGatewayStatus",
                    value=1.0,
                    unit="None",
                    dimensions={"Broker": "ZERODHA", "Operation": "ExecuteOrder"}
                )
                
                return {
                    "success": True,
                    "broker": "ZERODHA",
                    "client_id": client_id,
                    "broker_order_id": str(order_id),
                    "status": "SUBMITTED",
                    "message": "Order placed successfully via Zerodha Kite API.",
                    "trading_symbol": resolved_trading_symbol,
                    "security_id": str(token) if token else "",
                }
            else:
                error_msg = f"Zerodha order placement failed: {response.status_code} - {response.text}"
                logger.error(error_msg)
                CloudWatchMonitoringService.record_metric(
                    name="OrderPlacementLatency",
                    value=latency_ms,
                    unit="Milliseconds",
                    dimensions={"Broker": "ZERODHA", "Status": "Failed", "Symbol": symbol}
                )
                CloudWatchMonitoringService.record_metric(
                    name="BrokerGatewayStatus",
                    value=0.0,
                    unit="None",
                    dimensions={"Broker": "ZERODHA", "Operation": "ExecuteOrder"}
                )
                raise BrokerGatewayException(error_msg)
        except Exception as e:
            latency_ms = (time.time() - start_time) * 1000.0 if 'start_time' in locals() else 0.0
            from app.core.monitoring import CloudWatchMonitoringService
            CloudWatchMonitoringService.record_metric(
                name="OrderPlacementLatency",
                value=latency_ms,
                unit="Milliseconds",
                dimensions={"Broker": "ZERODHA", "Status": "Failed", "Symbol": symbol}
            )
            CloudWatchMonitoringService.record_metric(
                name="BrokerGatewayStatus",
                value=0.0,
                unit="None",
                dimensions={"Broker": "ZERODHA", "Operation": "ExecuteOrder"}
            )
            if isinstance(e, BrokerGatewayException):
                raise e
            raise BrokerGatewayException(f"Error during Zerodha order placement: {str(e)}")

    @classmethod
    async def cancel_order(cls, client_id: str, access_token: str, order_id: str) -> Dict[str, Any]:
        try:
            api_key = await cls._get_zerodha_api_key(client_id)
            url = f"https://api.kite.trade/orders/regular/{order_id}"
            headers = {
                "X-Kite-Version": "3",
                "Authorization": f"token {api_key}:{access_token}",
            }
            client = HttpClient.get_client(force_ipv6=False)
            response = await client.delete(url, headers=headers, timeout=10.0)
            if response.status_code == 200:
                return {"success": True, "message": "Zerodha order cancelled successfully."}
            else:
                raise BrokerGatewayException(
                    f"Zerodha order cancellation failed: {response.status_code} - {response.text}"
                )
        except Exception as e:
            raise BrokerGatewayException(f"Error cancelling order via Zerodha API: {e}")

    @classmethod
    async def exit_all_positions(cls, client_id: str, access_token: str) -> Dict[str, Any]:
        try:
            positions = await cls.fetch_positions(client_id, access_token)
            exit_errors = []
            exited_count = 0
            for pos in positions:
                qty = pos.get("qty", 0)
                if qty != 0:
                    tx_type = "SELL" if qty > 0 else "BUY"
                    abs_qty = abs(qty)
                    product = pos.get("product", "NRML")
                    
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
                "message": f"Exited {exited_count} positions and cancelled {cancelled_count} orders successfully via Zerodha API."
            }
        except Exception as e:
            raise BrokerGatewayException(f"Error calling Zerodha exit-all logic: {e}")

    @classmethod
    async def bulk_fetch_prices(
        cls, client_id: str, access_token: str, symbols_info: list
    ) -> dict:
        """
        Bulk fetches quote prices from Zerodha for a list of (sec_id, exchange, symbol) tuples.
        Returns a dictionary of {symbol: price}.
        """
        if not access_token or len(access_token) < 10:
            return {}

        instruments = []
        symbol_to_sec_id = {}
        resolved_to_original = {}
        for sec_id, exchange, symbol in symbols_info:
            if not symbol:
                continue
            
            from app.services.zerodha_instruments import ZerodhaInstrumentManager
            token, _, resolved_symbol = await ZerodhaInstrumentManager.resolve_symbol_to_token_and_lot(symbol)
            symbol_upper = (resolved_symbol or symbol).upper()
            resolved_to_original[symbol_upper] = symbol.upper()
            
            is_option = "CE" in symbol_upper or "PE" in symbol_upper or "FUT" in symbol_upper
            ex_upper = exchange.upper() if exchange else "NSE"
            
            if ex_upper == "NSE":
                kite_ex = "NFO" if is_option else "NSE"
            elif ex_upper == "BSE":
                kite_ex = "BFO" if is_option else "BSE"
            elif ex_upper == "MCX":
                kite_ex = "MCX"
            else:
                kite_ex = ex_upper
                
            instruments.append(f"{kite_ex}:{symbol_upper}")
            resolved_token = token or sec_id
            if resolved_token:
                symbol_to_sec_id[symbol_upper] = str(resolved_token)

        if not instruments:
            return {}

        try:
            api_key = await cls._get_zerodha_api_key(client_id)
            if not api_key:
                return {}

            import urllib.parse
            params = [("i", inst) for inst in instruments]
            query_str = urllib.parse.urlencode(params)
            url = f"https://api.kite.trade/quote?{query_str}"
            
            headers = {
                "X-Kite-Version": "3",
                "Authorization": f"token {api_key}:{access_token}",
            }

            from app.services.feed_handler_service import InMemoryTickStore
            from app.services.redis_service import RedisService

            client = HttpClient.get_client(force_ipv6=False)
            response = await client.get(url, headers=headers, timeout=5.0)
            
            if response.status_code == 200:
                res_json = response.json()
                prices_res = {}
                if res_json.get("status") == "success" and "data" in res_json:
                    data_block = res_json["data"]

                    for key, qdata in data_block.items():
                        parts = key.split(":")
                        if len(parts) >= 2:
                            sym = parts[1]
                            last_price = float(qdata.get("last_price", 0.0))
                            inst_token = str(qdata.get("instrument_token", ""))
                            
                            if last_price > 0:
                                prices_res[sym] = last_price
                                
                                sec_id = symbol_to_sec_id.get(sym, inst_token)
                                tick_payload = {
                                    "last_price": last_price,
                                    "symbol": sym,
                                    "securityId": sec_id,
                                    "exchange": parts[0],
                                }
                                
                                ohlc = qdata.get("ohlc", {})
                                if ohlc:
                                    tick_payload["ohlc"] = {
                                        "open": float(ohlc.get("open", 0.0)),
                                        "high": float(ohlc.get("high", 0.0)),
                                        "low": float(ohlc.get("low", 0.0)),
                                        "close": float(ohlc.get("close", 0.0)),
                                    }
                                    
                                InMemoryTickStore.set(sec_id, tick_payload)
                                InMemoryTickStore.set(sym, tick_payload)
                                original_sym = resolved_to_original.get(sym)
                                if original_sym and original_sym != sym:
                                    InMemoryTickStore.set(original_sym, tick_payload)
                                asyncio.create_task(
                                    RedisService.cache_ltp(parts[0], sym, last_price)
                                )
                                if original_sym and original_sym != sym:
                                    asyncio.create_task(
                                        RedisService.cache_ltp(parts[0], original_sym, last_price)
                                    )
                return prices_res
        except Exception as e:
            logger.error(f"[BULK_FETCH_ZERODHA_PRICES] Error: {e}")
        return {}

    @classmethod
    async def fetch_ohlc_quote(
        cls, client_id: str, access_token: str, symbol: str, exchange: str = "NSE", security_id: str = None
    ) -> dict:
        """
        Fetches OHLC + LTP quote from Zerodha /quote/ohlc for a single symbol.
        Returns normalized dict: {last_price, ohlc: {open, high, low, close}, symbol, exchange}
        """
        if not access_token or len(access_token) < 10:
            return {}

        try:
            from app.services.zerodha_instruments import ZerodhaInstrumentManager
            kite_instrument = await ZerodhaInstrumentManager.resolve_to_kite_instrument(symbol, exchange, security_id)

            api_key = await cls._get_zerodha_api_key(client_id)
            if not api_key:
                return {}

            import urllib.parse
            params = [("i", kite_instrument)]
            query_str = urllib.parse.urlencode(params)
            url = f"https://api.kite.trade/quote/ohlc?{query_str}"

            headers = {
                "X-Kite-Version": "3",
                "Authorization": f"token {api_key}:{access_token}",
            }

            client = HttpClient.get_client(force_ipv6=False)
            start_time = time.time()
            response = await client.get(url, headers=headers, timeout=5.0)
            latency_ms = (time.time() - start_time) * 1000.0

            from app.core.monitoring import CloudWatchMonitoringService
            CloudWatchMonitoringService.record_metric(
                name="BrokerApiLatency",
                value=latency_ms,
                unit="Milliseconds",
                dimensions={"Broker": "ZERODHA", "Operation": "FetchOHLCQuote"}
            )

            if response.status_code == 200:
                res_json = response.json()
                if res_json.get("status") == "success" and "data" in res_json:
                    data_block = res_json["data"]
                    # Kite returns data keyed by "NSE:INFY", "BSE:SENSEX", etc.
                    for key, qdata in data_block.items():
                        last_price = float(qdata.get("last_price", 0.0))
                        inst_token = str(qdata.get("instrument_token", ""))
                        ohlc = qdata.get("ohlc", {})

                        if last_price > 0:
                            from app.services.feed_handler_service import InMemoryTickStore
                            from app.services.redis_service import RedisService

                            tick_payload = {
                                "last_price": last_price,
                                "symbol": symbol,
                                "securityId": security_id or inst_token,
                                "exchange": exchange,
                                "ohlc": {
                                    "open": float(ohlc.get("open", 0.0)),
                                    "high": float(ohlc.get("high", 0.0)),
                                    "low": float(ohlc.get("low", 0.0)),
                                    "close": float(ohlc.get("close", 0.0)),
                                },
                            }
                            store_key = security_id or inst_token
                            InMemoryTickStore.set(store_key, tick_payload)
                            InMemoryTickStore.set(symbol, tick_payload)
                            asyncio.create_task(
                                RedisService.cache_ltp(exchange, symbol, last_price)
                            )

                            return {
                                "last_price": last_price,
                                "ohlc": tick_payload["ohlc"],
                                "symbol": symbol,
                                "exchange": exchange,
                                "instrument_token": inst_token,
                            }
            elif response.status_code in [401, 403]:
                err_msg = ""
                try:
                    res_json = response.json()
                    err_msg = res_json.get("message", "")
                except Exception:
                    pass
                if "permission" in err_msg.lower():
                    raise Exception(f"403 Forbidden - Insufficient permission: {err_msg}")
                else:
                    raise Exception(f"401 Unauthorized - Zerodha session expired: {err_msg or response.text}")

            logger.warning(f"[ZERODHA_OHLC_QUOTE] Unexpected response: {response.status_code} - {response.text[:200]}")
        except Exception as e:
            logger.error(f"[ZERODHA_OHLC_QUOTE] Error for {symbol}: {e}")
            raise
        return {}

    @classmethod
    async def fetch_ltp_quote(
        cls, client_id: str, access_token: str, symbol: str, exchange: str = "NSE", security_id: str = None
    ) -> dict:
        """
        Fetches LTP from Zerodha /quote/ltp for a single symbol.
        Returns normalized dict: {last_price, symbol, exchange}
        """
        if not access_token or len(access_token) < 10:
            return {}

        try:
            from app.services.zerodha_instruments import ZerodhaInstrumentManager
            kite_instrument = await ZerodhaInstrumentManager.resolve_to_kite_instrument(symbol, exchange, security_id)

            api_key = await cls._get_zerodha_api_key(client_id)
            if not api_key:
                return {}

            import urllib.parse
            params = [("i", kite_instrument)]
            query_str = urllib.parse.urlencode(params)
            url = f"https://api.kite.trade/quote/ltp?{query_str}"

            headers = {
                "X-Kite-Version": "3",
                "Authorization": f"token {api_key}:{access_token}",
            }

            client = HttpClient.get_client(force_ipv6=False)
            start_time = time.time()
            response = await client.get(url, headers=headers, timeout=5.0)
            latency_ms = (time.time() - start_time) * 1000.0

            from app.core.monitoring import CloudWatchMonitoringService
            CloudWatchMonitoringService.record_metric(
                name="BrokerApiLatency",
                value=latency_ms,
                unit="Milliseconds",
                dimensions={"Broker": "ZERODHA", "Operation": "FetchLTPQuote"}
            )

            if response.status_code == 200:
                res_json = response.json()
                if res_json.get("status") == "success" and "data" in res_json:
                    data_block = res_json["data"]
                    for key, qdata in data_block.items():
                        last_price = float(qdata.get("last_price", 0.0))
                        inst_token = str(qdata.get("instrument_token", ""))

                        if last_price > 0:
                            from app.services.feed_handler_service import InMemoryTickStore
                            from app.services.redis_service import RedisService

                            store_key = security_id or inst_token
                            # Merge with existing tick data to preserve OHLC
                            existing = InMemoryTickStore.get(store_key) or InMemoryTickStore.get(symbol) or {}
                            existing["last_price"] = last_price
                            existing["symbol"] = symbol
                            existing["securityId"] = store_key
                            existing["exchange"] = exchange
                            InMemoryTickStore.set(store_key, existing)
                            InMemoryTickStore.set(symbol, existing)
                            asyncio.create_task(
                                RedisService.cache_ltp(exchange, symbol, last_price)
                            )

                            return {
                                "last_price": last_price,
                                "symbol": symbol,
                                "exchange": exchange,
                            }
            elif response.status_code in [401, 403]:
                err_msg = ""
                try:
                    res_json = response.json()
                    err_msg = res_json.get("message", "")
                except Exception:
                    pass
                if "permission" in err_msg.lower():
                    raise Exception(f"403 Forbidden - Insufficient permission: {err_msg}")
                else:
                    raise Exception(f"401 Unauthorized - Zerodha session expired: {err_msg or response.text}")

            logger.warning(f"[ZERODHA_LTP_QUOTE] Unexpected response: {response.status_code} - {response.text[:200]}")
        except Exception as e:
            logger.error(f"[ZERODHA_LTP_QUOTE] Error for {symbol}: {e}")
            raise
        return {}

    @classmethod
    async def fetch_full_quote(
        cls, client_id: str, access_token: str, symbol: str, exchange: str = "NSE", security_id: str = None
    ) -> dict:
        """
        Fetches full market quote from Zerodha /quote including depth (bid/ask) data.
        Returns normalized dict with depth, OHLC, volume, OI, etc.
        """
        if not access_token or len(access_token) < 10:
            return {}

        try:
            from app.services.zerodha_instruments import ZerodhaInstrumentManager
            kite_instrument = await ZerodhaInstrumentManager.resolve_to_kite_instrument(symbol, exchange, security_id)

            api_key = await cls._get_zerodha_api_key(client_id)
            if not api_key:
                return {}

            import urllib.parse
            params = [("i", kite_instrument)]
            query_str = urllib.parse.urlencode(params)
            url = f"https://api.kite.trade/quote?{query_str}"

            headers = {
                "X-Kite-Version": "3",
                "Authorization": f"token {api_key}:{access_token}",
            }

            client = HttpClient.get_client(force_ipv6=False)
            start_time = time.time()
            response = await client.get(url, headers=headers, timeout=5.0)
            latency_ms = (time.time() - start_time) * 1000.0

            from app.core.monitoring import CloudWatchMonitoringService
            CloudWatchMonitoringService.record_metric(
                name="BrokerApiLatency",
                value=latency_ms,
                unit="Milliseconds",
                dimensions={"Broker": "ZERODHA", "Operation": "FetchFullQuote"}
            )

            if response.status_code == 200:
                res_json = response.json()
                if res_json.get("status") == "success" and "data" in res_json:
                    data_block = res_json["data"]
                    for key, qdata in data_block.items():
                        last_price = float(qdata.get("last_price", 0.0))
                        inst_token = str(qdata.get("instrument_token", ""))
                        ohlc = qdata.get("ohlc", {})
                        depth = qdata.get("depth", {})

                        if last_price > 0:
                            from app.services.feed_handler_service import InMemoryTickStore
                            from app.services.redis_service import RedisService

                            tick_payload = {
                                "last_price": last_price,
                                "symbol": symbol,
                                "securityId": security_id or inst_token,
                                "exchange": exchange,
                                "ohlc": {
                                    "open": float(ohlc.get("open", 0.0)),
                                    "high": float(ohlc.get("high", 0.0)),
                                    "low": float(ohlc.get("low", 0.0)),
                                    "close": float(ohlc.get("close", 0.0)),
                                },
                            }
                            store_key = security_id or inst_token
                            InMemoryTickStore.set(store_key, tick_payload)
                            InMemoryTickStore.set(symbol, tick_payload)
                            asyncio.create_task(
                                RedisService.cache_ltp(exchange, symbol, last_price)
                            )

                        # Normalize depth to match Dhan format: bids/asks arrays
                        bids = []
                        asks = []
                        for buy_entry in depth.get("buy", []):
                            bids.append({
                                "price": float(buy_entry.get("price", 0.0)),
                                "quantity": int(buy_entry.get("quantity", 0)),
                                "orders": int(buy_entry.get("orders", 0)),
                            })
                        for sell_entry in depth.get("sell", []):
                            asks.append({
                                "price": float(sell_entry.get("price", 0.0)),
                                "quantity": int(sell_entry.get("quantity", 0)),
                                "orders": int(sell_entry.get("orders", 0)),
                            })

                        return {
                            "last_price": last_price,
                            "ohlc": {
                                "open": float(ohlc.get("open", 0.0)),
                                "high": float(ohlc.get("high", 0.0)),
                                "low": float(ohlc.get("low", 0.0)),
                                "close": float(ohlc.get("close", 0.0)),
                            },
                            "depth": {"bids": bids, "asks": asks},
                            "volume": int(qdata.get("volume", 0)),
                            "oi": float(qdata.get("oi", 0)),
                            "symbol": symbol,
                            "exchange": exchange,
                            "instrument_token": inst_token,
                        }
            elif response.status_code in [401, 403]:
                err_msg = ""
                try:
                    res_json = response.json()
                    err_msg = res_json.get("message", "")
                except Exception:
                    pass
                if "permission" in err_msg.lower():
                    raise Exception(f"403 Forbidden - Insufficient permission: {err_msg}")
                else:
                    raise Exception(f"401 Unauthorized - Zerodha session expired: {err_msg or response.text}")

            logger.warning(f"[ZERODHA_FULL_QUOTE] Unexpected response: {response.status_code} - {response.text[:200]}")
        except Exception as e:
            logger.error(f"[ZERODHA_FULL_QUOTE] Error for {symbol}: {e}")
            raise
        return {}

    @classmethod
    async def fetch_bulk_full_quotes(
        cls, client_id: str, access_token: str, instruments: list
    ) -> dict:
        """
        Fetches full quotes for multiple instruments in a single call.
        instruments: list of "EXCHANGE:TRADINGSYMBOL" strings (up to 500).
        Returns dict keyed by instrument string.
        """
        if not access_token or len(access_token) < 10 or not instruments:
            return {}

        try:
            api_key = await cls._get_zerodha_api_key(client_id)
            if not api_key:
                return {}

            import urllib.parse
            params = [("i", inst) for inst in instruments[:500]]
            query_str = urllib.parse.urlencode(params)
            url = f"https://api.kite.trade/quote?{query_str}"

            headers = {
                "X-Kite-Version": "3",
                "Authorization": f"token {api_key}:{access_token}",
            }

            client = HttpClient.get_client(force_ipv6=False)
            response = await client.get(url, headers=headers, timeout=10.0)

            if response.status_code == 200:
                res_json = response.json()
                if res_json.get("status") == "success" and "data" in res_json:
                    return res_json["data"]
            elif response.status_code in [401, 403]:
                err_msg = ""
                try:
                    res_json = response.json()
                    err_msg = res_json.get("message", "")
                except Exception:
                    pass
                if "permission" in err_msg.lower():
                    raise Exception(f"403 Forbidden - Insufficient permission: {err_msg}")
                else:
                    raise Exception(f"401 Unauthorized - Zerodha session expired: {err_msg or response.text}")

        except Exception as e:
            logger.error(f"[ZERODHA_BULK_FULL_QUOTES] Error: {e}")
            raise
        return {}
