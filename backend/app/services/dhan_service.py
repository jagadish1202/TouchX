import time
import logging
import asyncio
import struct
import json
from datetime import datetime
from typing import Dict, List, Any
from app.core.http_client import HttpClient
from app.services.broker_gateway import (
    get_gateway_cached_data,
    set_gateway_cached_data,
    BrokerGatewayException,
    DHAN_SECURITY_ID_CACHE
)

logger = logging.getLogger("app.services.dhan_service")
INFLIGHT_HOLDINGS_REQUESTS = {}

class DhanService:
    @staticmethod
    def map_symbol_to_dhan_info(symbol: str):
        symbol_upper = symbol.upper().replace(" ", "").replace("-", "")
        if "SENSEX" in symbol_upper:
            return 51, "IDX_I"
        elif "BANKEX" in symbol_upper:
            return 69, "IDX_I"
        elif "BANKNIFTY" in symbol_upper:
            return 25, "IDX_I"
        elif "FINNIFTY" in symbol_upper:
            return 27, "IDX_I"
        elif "MIDCPNIFTY" in symbol_upper or "MIDCAPNIFTY" in symbol_upper or "MIDCAP" in symbol_upper:
            return 442, "IDX_I"
        elif "NIFTY" in symbol_upper:
            return 13, "IDX_I"
        elif "CRUDEOIL" in symbol_upper:
            from app.services.dhan_instruments import DhanInstrumentManager
            sec_id = DhanInstrumentManager.ACTIVE_COMMODITY_FUTURES.get("CRUDEOIL", {}).get("security_id", "444")
            return int(sec_id), "MCX_COMM"
        elif "GOLD" in symbol_upper:
            from app.services.dhan_instruments import DhanInstrumentManager
            sec_id = DhanInstrumentManager.ACTIVE_COMMODITY_FUTURES.get("GOLD", {}).get("security_id", "445")
            return int(sec_id), "MCX_COMM"
        else:
            return 13, "IDX_I"

    @classmethod
    async def resolve_dhan_security_id(
        cls, symbol: str, access_token: str, client_id: str, expiry_date_str: str = None
    ) -> str:
        symbol_upper = symbol.upper().strip()
        cache_key = symbol_upper
        if expiry_date_str:
            cache_key = f"{symbol_upper}:{expiry_date_str.strip()}"

        # 1. Warm In-memory Cache Lookup
        if cache_key in DHAN_SECURITY_ID_CACHE:
            return str(DHAN_SECURITY_ID_CACHE[cache_key])

        # 2. Redis Cache Lookup
        try:
            from app.services.redis_service import RedisService
            if RedisService._is_redis_available():
                redis_client = RedisService.get_client()
                cached_id = await redis_client.get(f"dhan_sec_id:{cache_key}")
                if cached_id:
                    DHAN_SECURITY_ID_CACHE[cache_key] = cached_id
                    return cached_id
        except Exception as redis_err:
            logger.debug(f"Redis security_id cache lookup failed for {cache_key}: {redis_err}")

        # Try database cache lookup first
        try:
            from app.db.session import async_session_maker
            from app.db.models import DhanInstrument
            from sqlalchemy import select
            import datetime
            from app.api.v1.brokers.helpers import format_expiry_for_dhan

            async with async_session_maker() as session:
                current_date_ist = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=5, minutes=30)).date().strftime("%Y-%m-%d")
                query = (
                    select(DhanInstrument.security_id)
                    .filter(DhanInstrument.trading_symbol.ilike(symbol.strip()))
                )
                if expiry_date_str:
                    formatted_expiry = format_expiry_for_dhan(expiry_date_str)
                    query = query.filter(DhanInstrument.expiry_date == formatted_expiry)
                else:
                    query = query.filter((DhanInstrument.expiry_date == None) | (DhanInstrument.expiry_date >= current_date_ist))
                    query = query.order_by(DhanInstrument.expiry_date.asc())
                
                query = query.limit(1)
                result = await session.execute(query)
                sec_id = result.scalar_one_or_none()
                if sec_id:
                    try:
                        from app.services.redis_service import RedisService
                        if RedisService._is_redis_available():
                            redis_client = RedisService.get_client()
                            await redis_client.set(f"dhan_sec_id:{cache_key}", str(sec_id), ex=86400 * 7)
                    except Exception:
                        pass
                    DHAN_SECURITY_ID_CACHE[cache_key] = str(sec_id)
                    return str(sec_id)
        except Exception as e:
            logger.warning(f"Database resolve security_id lookup failed for {cache_key}: {e}")

        # Option split parsing
        is_option = " CE" in symbol_upper or " PE" in symbol_upper or "-CE" in symbol_upper or "-PE" in symbol_upper

        if is_option:
            normalized_symbol = symbol_upper.replace("-", " ")
            parts = normalized_symbol.split()
            if len(parts) >= 3:
                underlying = parts[0]
                underlying_clean = underlying.upper().replace(" ", "").replace("-", "")
                if "BANKNIFTY" in underlying_clean:
                    underlying = "BANKNIFTY"
                elif "FINNIFTY" in underlying_clean:
                    underlying = "FINNIFTY"
                elif "MIDCPNIFTY" in underlying_clean or "MIDCAPNIFTY" in underlying_clean or "MIDCAP" in underlying_clean:
                    underlying = "MIDCPNIFTY"
                elif "BANKEX" in underlying_clean:
                    underlying = "BANKEX"
                elif "SENSEX" in underlying_clean:
                    underlying = "SENSEX"
                elif "NIFTY" in underlying_clean:
                    underlying = "NIFTY"
                option_type = parts[-1].lower()
                strike_str = parts[-2]

                try:
                    from app.db.session import async_session_maker
                    from app.db.models import DhanInstrument
                    from sqlalchemy import select
                    import datetime
                    from app.api.v1.brokers.helpers import format_expiry_for_dhan

                    async with async_session_maker() as session:
                        current_date_ist = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=5, minutes=30)).date().strftime("%Y-%m-%d")
                        query = (
                            select(DhanInstrument.security_id)
                            .filter(
                                DhanInstrument.symbol_name == underlying,
                                DhanInstrument.trading_symbol.ilike(f"%{strike_str}%{option_type.upper()}")
                            )
                        )
                        if expiry_date_str:
                            formatted_expiry = format_expiry_for_dhan(expiry_date_str)
                            query = query.filter(DhanInstrument.expiry_date == formatted_expiry)
                        else:
                            query = query.filter((DhanInstrument.expiry_date == None) | (DhanInstrument.expiry_date >= current_date_ist))
                            query = query.order_by(DhanInstrument.expiry_date.asc())
                        
                        query = query.limit(1)
                        result = await session.execute(query)
                        sec_id = result.scalar_one_or_none()
                        if sec_id:
                            try:
                                from app.services.redis_service import RedisService
                                if RedisService._is_redis_available():
                                    redis_client = RedisService.get_client()
                                    await redis_client.set(f"dhan_sec_id:{cache_key}", str(sec_id), ex=86400 * 7)
                            except Exception:
                                pass
                            DHAN_SECURITY_ID_CACHE[cache_key] = str(sec_id)
                            return str(sec_id)
                except Exception as e:
                    logger.warning(f"Database resolve option security_id lookup failed for {cache_key}: {e}")

                try:
                    scrip_id, segment = cls.map_symbol_to_dhan_info(underlying)
                    url_expiry = "https://api.dhan.co/v2/optionchain/expirylist"
                    headers = {
                        "access-token": access_token,
                        "client-id": client_id,
                        "Accept": "application/json",
                        "Content-Type": "application/json",
                    }
                    payload_expiry = {
                        "UnderlyingScrip": scrip_id,
                        "UnderlyingSeg": segment,
                    }
                    client = HttpClient.get_client(force_ipv6=True)
                    resp_exp = await client.post(
                        url_expiry, headers=headers, json=payload_expiry, timeout=10.0
                    )

                    if resp_exp.status_code == 200:
                        exp_data = resp_exp.json()
                        if (
                            exp_data.get("status") == "success"
                            and "data" in exp_data
                            and exp_data["data"]
                        ):
                            expiry = exp_data["data"][0]

                            url_oc = "https://api.dhan.co/v2/optionchain"
                            payload_oc = {
                                "UnderlyingScrip": scrip_id,
                                "UnderlyingSeg": segment,
                                "Expiry": expiry,
                            }
                            client = HttpClient.get_client(force_ipv6=True)
                            resp_oc = await client.post(
                                url_oc, headers=headers, json=payload_oc, timeout=10.0
                            )

                            if resp_oc.status_code == 200:
                                oc_res = resp_oc.json()
                                if (
                                    oc_res.get("status") == "success"
                                    and "data" in oc_res
                                ):
                                    dhan_oc = oc_res["data"].get("oc", {})
                                    target_strike = float(strike_str)
                                    for strike_key, strike_data in dhan_oc.items():
                                        if abs(float(strike_key) - target_strike) < 0.1:
                                            opt_data = strike_data.get(option_type, {})
                                            sec_id = opt_data.get(
                                                "security_id"
                                            ) or opt_data.get("securityId")
                                            if sec_id:
                                                try:
                                                    from app.services.redis_service import RedisService
                                                    if RedisService._is_redis_available():
                                                        redis_client = RedisService.get_client()
                                                        await redis_client.set(f"dhan_sec_id:{cache_key}", str(sec_id), ex=86400 * 7)
                                                except Exception:
                                                    pass
                                                DHAN_SECURITY_ID_CACHE[cache_key] = str(sec_id)
                                                return str(sec_id)
                except Exception as e:
                    logger.error(f"Error resolving option security_id: {e}")

        stock_dict = {
            "RELIANCE": "2885",
            "TCS": "11536",
            "HDFCBANK": "1333",
            "INFY": "1594",
            "ICICIBANK": "4963",
            "SBIN": "3045",
            "BHARTIARTL": "10604",
            "ITC": "1660",
            "AXISBANK": "5900",
            "LT": "11483",
            "TATASTEEL": "3496",
            "WIPRO": "3787",
            "KOTAKBANK": "1922",
            "MARUTI": "10999",
        }

        clean_symbol = symbol_upper.replace(" ", "").replace("-", "")
        if clean_symbol in stock_dict:
            sec_id = stock_dict[clean_symbol]
            DHAN_SECURITY_ID_CACHE[symbol_upper] = str(sec_id)
            return sec_id

        if clean_symbol.isdigit():
            DHAN_SECURITY_ID_CACHE[symbol_upper] = clean_symbol
            return clean_symbol

        DHAN_SECURITY_ID_CACHE[symbol_upper] = "1333"
        return "1333"

    @staticmethod
    async def fetch_funds(client_id: str, access_token: str) -> Dict[str, Any]:
        cache_key = f"funds:DHAN:{client_id}"
        cached_val = get_gateway_cached_data(cache_key, 5.0)
        if cached_val:
            return cached_val

        try:
            url = "https://api.dhan.co/v2/fundlimit"
            headers = {
                "access-token": access_token,
                "Accept": "application/json",
                "Content-Type": "application/json",
            }
            client = HttpClient.get_client(force_ipv6=True)
            start_time = time.time()
            response = await client.get(url, headers=headers, timeout=10.0)
            latency_ms = (time.time() - start_time) * 1000.0

            from app.core.monitoring import CloudWatchMonitoringService
            CloudWatchMonitoringService.record_metric(
                name="DhanApiLatency",
                value=latency_ms,
                unit="Milliseconds",
                dimensions={"Broker": "DHAN", "Operation": "FetchFunds"}
            )
            if response.status_code == 200:
                res_data = response.json()
                cash = float(res_data.get("availabelBalance", 0.0))
                collateral = float(res_data.get("collateralAmount", 0.0))
                utilised = float(res_data.get("utilizedAmount", 0.0))
                available = cash

                res_payload = {
                    "broker": "DHAN",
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
                    dimensions={"Broker": "DHAN", "Operation": "FetchFunds"}
                )
                return res_payload
            else:
                CloudWatchMonitoringService.record_metric(
                    name="BrokerGatewayStatus",
                    value=0.0,
                    unit="None",
                    dimensions={"Broker": "DHAN", "Operation": "FetchFunds"}
                )
        except Exception as e:
            latency_ms = (time.time() - start_time) * 1000.0 if 'start_time' in locals() else 0.0
            logger.error(f"Error calling Dhan fundlimit API: {str(e)}")
            from app.core.monitoring import CloudWatchMonitoringService
            CloudWatchMonitoringService.record_metric(
                name="DhanApiLatency",
                value=latency_ms,
                unit="Milliseconds",
                dimensions={"Broker": "DHAN", "Operation": "FetchFunds"}
            )
            CloudWatchMonitoringService.record_metric(
                name="BrokerGatewayStatus",
                value=0.0,
                unit="None",
                dimensions={"Broker": "DHAN", "Operation": "FetchFunds"}
            )

        return {
            "broker": "DHAN",
            "client_id": client_id,
            "cash": 0.0,
            "collateral": 0.0,
            "utilised": 0.0,
            "available": 0.0,
        }

    @staticmethod
    async def fetch_positions(client_id: str, access_token: str) -> List[Dict[str, Any]]:
        cache_key = f"positions:DHAN:{client_id}"
        cached_val = get_gateway_cached_data(cache_key, 5.0)
        if cached_val is not None:
            return cached_val

        try:
            url = "https://api.dhan.co/v2/positions"
            headers = {
                "access-token": access_token,
                "Accept": "application/json",
                "Content-Type": "application/json",
            }
            client = HttpClient.get_client(force_ipv6=True)
            start_time = time.time()
            response = await client.get(url, headers=headers, timeout=10.0)
            latency_ms = (time.time() - start_time) * 1000.0

            from app.core.monitoring import CloudWatchMonitoringService
            CloudWatchMonitoringService.record_metric(
                name="DhanApiLatency",
                value=latency_ms,
                unit="Milliseconds",
                dimensions={"Broker": "DHAN", "Operation": "FetchPositions"}
            )
            if response.status_code == 200:
                CloudWatchMonitoringService.record_metric(
                    name="BrokerGatewayStatus",
                    value=1.0,
                    unit="None",
                    dimensions={"Broker": "DHAN", "Operation": "FetchPositions"}
                )
                res_data = response.json()
                dhan_positions = []
                if isinstance(res_data, list):
                    dhan_positions = res_data
                elif isinstance(res_data, dict) and "data" in res_data:
                    dhan_positions = res_data["data"]
                elif isinstance(res_data, dict):
                    dhan_positions = [res_data]

                mapped_positions = []
                for dp in dhan_positions:
                    exchange_seg_raw = dp.get("exchangeSegment") or dp.get("exchange_segment") or "NSE_EQ"
                    exchange = exchange_seg_raw.split("_")[0]

                    buy_avg = dp.get("costPrice") or dp.get("cost_price")
                    if buy_avg is None or float(buy_avg) <= 0.0:
                        buy_avg = dp.get("buyAvg") or dp.get("buyAvgPrice") or dp.get("buy_avg") or dp.get("buy_avg_price")
                    sell_avg = dp.get("sellAvg") or dp.get("sellAvgPrice") or dp.get("sell_avg") or dp.get("sell_avg_price")

                    buy_avg_f = float(buy_avg or 0.0)
                    sell_avg_f = float(sell_avg or 0.0)

                    buy_qty_i = int(dp.get("buyQty") or dp.get("buy_qty") or 0)
                    sell_qty_i = int(dp.get("sellQty") or dp.get("sell_qty") or 0)
                    net_qty_i = buy_qty_i - sell_qty_i
                    raw_qty = int(dp.get("netQty") or dp.get("net_qty") or 0)

                    is_closed = raw_qty == 0
                    position_type = "SELL" if sell_qty_i >= buy_qty_i else "BUY"
                    avg_p = buy_avg_f if position_type == "BUY" else sell_avg_f
                    if avg_p <= 0:
                        avg_p = buy_avg_f or sell_avg_f or 100.0

                    multiplier = int(dp.get("multiplier") or 1)
                    if "FNO" in exchange_seg_raw or "EQ" in exchange_seg_raw:
                        multiplier = 1

                    last_p = float(dp.get("lastPrice") or dp.get("last_price") or 0.0)
                    if last_p <= 0.0:
                        raw_unrealized_pnl = float(dp.get("unrealizedProfit") or dp.get("unrealized_profit") or 0.0)
                        if net_qty_i > 0:
                            last_p = buy_avg_f + (raw_unrealized_pnl / net_qty_i)
                        elif net_qty_i < 0:
                            last_p = sell_avg_f - (raw_unrealized_pnl / abs(net_qty_i))
                        else:
                            last_p = avg_p

                    realized_pnl = float(dp.get("realizedProfit") or dp.get("realized_profit") or 0.0)
                    unrealized_pnl = float(dp.get("unrealizedProfit") or dp.get("unrealized_profit") or 0.0)
                    pnl = realized_pnl + unrealized_pnl

                    mapped_positions.append({
                        "symbol": dp.get("tradingSymbol") or dp.get("trading_symbol") or "",
                        "exchange": exchange,
                        "type": position_type,
                        "qty": raw_qty,
                        "is_closed": is_closed,
                        "avg_price": float(avg_p),
                        "current_price": float(last_p),
                        "pnl": float(pnl),
                        "day_pnl": float(pnl),
                        "realized_pnl": float(realized_pnl),
                        "unrealized_pnl": float(unrealized_pnl),
                        "multiplier": multiplier,
                        "security_id": str(dp.get("securityId") or dp.get("security_id") or ""),
                        "buy_qty": buy_qty_i,
                        "sell_qty": sell_qty_i,
                        "buy_avg": float(buy_avg_f),
                        "sell_avg": float(sell_avg_f),
                        "product": dp.get("productType") or dp.get("product_type") or "MARGIN",
                    })
                set_gateway_cached_data(cache_key, mapped_positions)
                return mapped_positions
            else:
                CloudWatchMonitoringService.record_metric(
                    name="BrokerGatewayStatus",
                    value=0.0,
                    unit="None",
                    dimensions={"Broker": "DHAN", "Operation": "FetchPositions"}
                )
        except Exception as e:
            latency_ms = (time.time() - start_time) * 1000.0 if 'start_time' in locals() else 0.0
            logger.error(f"Error calling Dhan positions API: {str(e)}")
            from app.core.monitoring import CloudWatchMonitoringService
            CloudWatchMonitoringService.record_metric(
                name="DhanApiLatency",
                value=latency_ms,
                unit="Milliseconds",
                dimensions={"Broker": "DHAN", "Operation": "FetchPositions"}
            )
            CloudWatchMonitoringService.record_metric(
                name="BrokerGatewayStatus",
                value=0.0,
                unit="None",
                dimensions={"Broker": "DHAN", "Operation": "FetchPositions"}
            )

        return []

    @classmethod
    async def fetch_holdings(cls, client_id: str, access_token: str) -> List[Dict[str, Any]]:
        cache_key = f"holdings:DHAN:{client_id}"
        cached_val = get_gateway_cached_data(cache_key, 60.0)
        if cached_val is not None:
            return cached_val

        async def _fetch_holdings_raw():
            try:
                url = "https://api.dhan.co/v2/holdings"
                headers = {
                    "access-token": access_token,
                    "Accept": "application/json",
                    "Content-Type": "application/json",
                }
                client = HttpClient.get_client(force_ipv6=True)
                start_time = time.time()
                response = await client.get(url, headers=headers, timeout=10.0)
                latency_ms = (time.time() - start_time) * 1000.0

                from app.core.monitoring import CloudWatchMonitoringService
                CloudWatchMonitoringService.record_metric(
                    name="DhanApiLatency",
                    value=latency_ms,
                    unit="Milliseconds",
                    dimensions={"Broker": "DHAN", "Operation": "FetchHoldings"}
                )
                if response.status_code == 200:
                    CloudWatchMonitoringService.record_metric(
                        name="BrokerGatewayStatus",
                        value=1.0,
                        unit="None",
                        dimensions={"Broker": "DHAN", "Operation": "FetchHoldings"}
                    )
                    res_data = response.json()
                    dhan_holdings = []
                    if isinstance(res_data, list):
                        dhan_holdings = res_data
                    elif isinstance(res_data, dict) and "data" in res_data:
                        dhan_holdings = res_data["data"]

                    mapped_holdings = []
                    for dh in dhan_holdings:
                        exchange = dh.get("exchange") or dh.get("exchangeSegment") or "NSE"
                        if "_" in exchange:
                            exchange = exchange.split("_")[0]

                        qty = int(dh.get("totalQty", 0))
                        if qty > 0:
                            avg_price_raw = dh.get("avgCostPrice")
                            avg_price = float(avg_price_raw) if avg_price_raw is not None else 100.0

                            last_price_raw = dh.get("lastTradedPrice") or dh.get("lastPrice")
                            last_price = float(last_price_raw) if last_price_raw is not None else 100.0

                            pnl_raw = dh.get("pnl")
                            pnl = float(pnl_raw) if pnl_raw is not None else 0.0

                            mapped_holdings.append({
                                "symbol": dh.get("tradingSymbol", ""),
                                "exchange": exchange,
                                "qty": qty,
                                "avg_price": avg_price,
                                "current_price": last_price,
                                "pnl": pnl,
                                "security_id": str(dh.get("securityId", "")),
                            })
                    set_gateway_cached_data(cache_key, mapped_holdings)
                    return mapped_holdings
                else:
                    try:
                        err_data = response.json()
                        if err_data.get("errorCode") == "DH-1111":
                            CloudWatchMonitoringService.record_metric(
                                name="BrokerGatewayStatus",
                                value=1.0,
                                unit="None",
                                dimensions={"Broker": "DHAN", "Operation": "FetchHoldings"}
                            )
                            set_gateway_cached_data(cache_key, [])
                            return []
                    except Exception:
                        pass
                    
                    CloudWatchMonitoringService.record_metric(
                        name="BrokerGatewayStatus",
                        value=0.0,
                        unit="None",
                        dimensions={"Broker": "DHAN", "Operation": "FetchHoldings"}
                    )
            except Exception as e:
                latency_ms = (time.time() - start_time) * 1000.0 if 'start_time' in locals() else 0.0
                logger.error(f"Error calling Dhan holdings API: {str(e)}")
                from app.core.monitoring import CloudWatchMonitoringService
                CloudWatchMonitoringService.record_metric(
                    name="DhanApiLatency",
                    value=latency_ms,
                    unit="Milliseconds",
                    dimensions={"Broker": "DHAN", "Operation": "FetchHoldings"}
                )
                CloudWatchMonitoringService.record_metric(
                    name="BrokerGatewayStatus",
                    value=0.0,
                    unit="None",
                    dimensions={"Broker": "DHAN", "Operation": "FetchHoldings"}
                )

            # Return stale cache fallback if available
            from app.services.broker_gateway import BROKER_GATEWAY_CACHE
            if cache_key in BROKER_GATEWAY_CACHE:
                entry = BROKER_GATEWAY_CACHE[cache_key]
                first_cached = entry.get("first_cached_at", entry["timestamp"])
                if time.time() - first_cached < 300.0:
                    entry["timestamp"] = time.time()
                    entry["custom_ttl"] = 60.0
                    return entry["data"]
            return []

        if cache_key in INFLIGHT_HOLDINGS_REQUESTS:
            return await INFLIGHT_HOLDINGS_REQUESTS[cache_key]

        task = asyncio.create_task(_fetch_holdings_raw())
        INFLIGHT_HOLDINGS_REQUESTS[cache_key] = task
        try:
            return await task
        finally:
            INFLIGHT_HOLDINGS_REQUESTS.pop(cache_key, None)

    @staticmethod
    async def fetch_orders(client_id: str, access_token: str) -> List[Dict[str, Any]]:
        cache_key = f"orders:DHAN:{client_id}"
        cached_val = get_gateway_cached_data(cache_key, 5.0)
        if cached_val is not None:
            return cached_val

        try:
            url = "https://api.dhan.co/v2/orders"
            headers = {
                "access-token": access_token,
                "Accept": "application/json",
                "Content-Type": "application/json",
            }
            client = HttpClient.get_client(force_ipv6=True)
            start_time = time.time()
            response = await client.get(url, headers=headers, timeout=10.0)
            latency_ms = (time.time() - start_time) * 1000.0

            from app.core.monitoring import CloudWatchMonitoringService
            CloudWatchMonitoringService.record_metric(
                name="DhanApiLatency",
                value=latency_ms,
                unit="Milliseconds",
                dimensions={"Broker": "DHAN", "Operation": "FetchOrders"}
            )
            if response.status_code == 200:
                CloudWatchMonitoringService.record_metric(
                    name="BrokerGatewayStatus",
                    value=1.0,
                    unit="None",
                    dimensions={"Broker": "DHAN", "Operation": "FetchOrders"}
                )
                res_data = response.json()
                dhan_orders = []
                if isinstance(res_data, list):
                    dhan_orders = res_data
                elif isinstance(res_data, dict):
                    dhan_orders = res_data.get("data", []) or res_data
                    if not isinstance(dhan_orders, list):
                        dhan_orders = [dhan_orders]

                mapped_orders = []
                for do in dhan_orders:
                    exchange_seg = do.get("exchangeSegment", "NSE_EQ")
                    exchange = exchange_seg.split("_")[0] if exchange_seg else "NSE"

                    status_dhan = do.get("orderStatus", "PENDING").upper()
                    status_mapped = "COMPLETE"
                    if status_dhan in ["TRADED", "PART_TRADED"]:
                        status_mapped = "COMPLETE"
                    elif status_dhan in ["CANCELLED", "CANCELLED_BY_SYSTEM", "EXPIRED"]:
                        status_mapped = "CANCELLED"
                    elif status_dhan in ["REJECTED", "REJECTED_BY_EXCHANGE"]:
                        status_mapped = "REJECTED"
                    else:
                        status_mapped = "PENDING"

                    create_time = do.get("createTime", "")
                    time_str = ""
                    if create_time:
                        try:
                            if "T" in create_time:
                                clean_time = create_time.replace("Z", "")
                                if "+" in clean_time:
                                    clean_time = clean_time.split("+")[0]
                                dt = datetime.fromisoformat(clean_time)
                            else:
                                dt = datetime.strptime(create_time, "%Y-%m-%d %H:%M:%S")
                            time_str = dt.strftime("%I:%M:%S %p")
                        except Exception:
                            time_str = create_time
                    if not time_str:
                        from datetime import timezone, timedelta
                        ist_tz = timezone(timedelta(hours=5, minutes=30))
                        time_str = datetime.now(ist_tz).strftime("%I:%M:%S %p")

                    mapped_orders.append({
                        "id": str(do.get("orderId", "")),
                        "symbol": do.get("tradingSymbol", ""),
                        "exchange": exchange,
                        "product": do.get("productType") or do.get("product_type") or "MARGIN",
                        "type": do.get("transactionType", "BUY"),
                        "qty": int(do.get("quantity", 0)),
                        "price": float(do.get("price", 0.0)),
                        "status": status_mapped,
                        "time": time_str,
                        "message": do.get("omsErrorDescription") or do.get("rejectReason") or do.get("remarks") or "",
                        "security_id": str(do.get("securityId") or do.get("security_id") or ""),
                        "order_type": do.get("orderType", "LIMIT"),
                        "filled_qty": int(do.get("filledQty", 0)),
                        "remaining_qty": int(do.get("remainingQuantity", int(do.get("quantity", 0)) - int(do.get("filledQty", 0)))),
                        "traded_price": float(do.get("averageTradedPrice", 0.0)),
                        "trigger_price": float(do.get("triggerPrice", 0.0)),
                    })
                set_gateway_cached_data(cache_key, mapped_orders)
                return mapped_orders
            else:
                CloudWatchMonitoringService.record_metric(
                    name="BrokerGatewayStatus",
                    value=0.0,
                    unit="None",
                    dimensions={"Broker": "DHAN", "Operation": "FetchOrders"}
                )
        except Exception as e:
            latency_ms = (time.time() - start_time) * 1000.0 if 'start_time' in locals() else 0.0
            logger.error(f"Error calling Dhan orders API: {str(e)}")
            from app.core.monitoring import CloudWatchMonitoringService
            CloudWatchMonitoringService.record_metric(
                name="DhanApiLatency",
                value=latency_ms,
                unit="Milliseconds",
                dimensions={"Broker": "DHAN", "Operation": "FetchOrders"}
            )
            CloudWatchMonitoringService.record_metric(
                name="BrokerGatewayStatus",
                value=0.0,
                unit="None",
                dimensions={"Broker": "DHAN", "Operation": "FetchOrders"}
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
            sec_id = order_data.get("security_id")
            if not sec_id:
                sec_id = await cls.resolve_dhan_security_id(
                    symbol, access_token, client_id, expiry_date_str=order_data.get("expiry")
                )
            symbol_upper = symbol.upper()
            is_fno = (
                " CE" in symbol_upper
                or " PE" in symbol_upper
                or "-CE" in symbol_upper
                or "-PE" in symbol_upper
                or "FUT" in symbol_upper
                or "NIFTY" in symbol_upper
                or "SENSEX" in symbol_upper
                or "BANKEX" in symbol_upper
            )
            if exchange == "NSE":
                exchange_seg = "NSE_FNO" if is_fno else "NSE_EQ"
            elif exchange == "BSE":
                exchange_seg = "BSE_FNO" if is_fno else "BSE_EQ"
            elif exchange == "MCX":
                exchange_seg = "MCX_COMM"
            else:
                exchange_seg = "NSE_EQ"

            product_type = order_data.get("product")
            if not product_type or product_type.upper() not in ["CNC", "INTRADAY", "MARGIN", "MTF", "CO", "BO"]:
                product_type = "MARGIN" if ("FNO" in exchange_seg or "FO" in exchange_seg) else "CNC"
            else:
                product_type = product_type.upper()

            dhan_order_type = order_type.upper()
            if dhan_order_type in ["SL", "SL-L", "SL_LIMIT", "STOP_LOSS"]:
                dhan_order_type = "STOP_LOSS"
            elif dhan_order_type in ["SL-M", "SL_MARKET", "STOP_LOSS_MARKET"]:
                dhan_order_type = "STOP_LOSS_MARKET"
            elif dhan_order_type in ["LIMIT-LTP", "LIMIT"]:
                dhan_order_type = "LIMIT"
            elif dhan_order_type in ["MARKET", "MARKET PROTECTION", "MARKET_PROTECTION"]:
                dhan_order_type = "MARKET"
            else:
                dhan_order_type = "LIMIT" if price > 0.0 else "MARKET"

            lot_size = 1
            expiry_dt = None
            db_inst = None
            resolved_trading_symbol = None
            expiry_date_str = None
            try:
                from app.db.session import async_session_maker
                from app.db.models import DhanInstrument
                from sqlalchemy import select

                async with async_session_maker() as session:
                    from datetime import timezone as dt_timezone, timedelta as dt_timedelta
                    current_date_ist = (datetime.now(dt_timezone.utc) + dt_timedelta(hours=5, minutes=30)).date().strftime("%Y-%m-%d")

                    if sec_id:
                        query = select(DhanInstrument).filter(DhanInstrument.security_id == sec_id).limit(1)
                        result = await session.execute(query)
                        db_inst = result.scalar_one_or_none()

                    if not db_inst:
                        query = (
                            select(DhanInstrument)
                            .filter(DhanInstrument.trading_symbol.ilike(symbol.strip()))
                        )
                        expiry_param = order_data.get("expiry")
                        if expiry_param:
                            from app.api.v1.brokers.helpers import format_expiry_for_dhan
                            formatted_expiry = format_expiry_for_dhan(expiry_param)
                            query = query.filter(DhanInstrument.expiry_date == formatted_expiry)
                        else:
                            query = query.filter((DhanInstrument.expiry_date == None) | (DhanInstrument.expiry_date >= current_date_ist))
                            query = query.order_by(DhanInstrument.expiry_date.asc())
                        
                        query = query.limit(1)
                        result = await session.execute(query)
                        db_inst = result.scalar_one_or_none()

                    if not db_inst and (" CE" in symbol_upper or " PE" in symbol_upper or "-CE" in symbol_upper or "-PE" in symbol_upper):
                        normalized_symbol = symbol_upper.replace("-", " ")
                        parts = normalized_symbol.split()
                        if len(parts) >= 3:
                            underlying = parts[0]
                            underlying_clean = underlying.upper().replace(" ", "").replace("-", "")
                            if "BANKNIFTY" in underlying_clean:
                                underlying = "BANKNIFTY"
                            elif "FINNIFTY" in underlying_clean:
                                underlying = "FINNIFTY"
                            elif "MIDCPNIFTY" in underlying_clean or "MIDCAPNIFTY" in underlying_clean or "MIDCAP" in underlying_clean:
                                underlying = "MIDCPNIFTY"
                            elif "BANKEX" in underlying_clean:
                                underlying = "BANKEX"
                            elif "SENSEX" in underlying_clean:
                                underlying = "SENSEX"
                            elif "NIFTY" in underlying_clean:
                                underlying = "NIFTY"
                            option_type = parts[-1].lower()
                            strike_str = parts[-2]
                            
                            query = (
                                select(DhanInstrument)
                                .filter(
                                    DhanInstrument.symbol_name == underlying,
                                    DhanInstrument.trading_symbol.ilike(f"%{strike_str}%{option_type.upper()}")
                                )
                            )
                            expiry_param = order_data.get("expiry")
                            if expiry_param:
                                from app.api.v1.brokers.helpers import format_expiry_for_dhan
                                formatted_expiry = format_expiry_for_dhan(expiry_param)
                                query = query.filter(DhanInstrument.expiry_date == formatted_expiry)
                            else:
                                query = query.filter((DhanInstrument.expiry_date == None) | (DhanInstrument.expiry_date >= current_date_ist))
                                query = query.order_by(DhanInstrument.expiry_date.asc())
                            
                            query = query.limit(1)
                            result = await session.execute(query)
                            db_inst = result.scalar_one_or_none()
                    
                    if db_inst:
                        lot_size = db_inst.lot_size
                        resolved_trading_symbol = db_inst.trading_symbol
                        expiry_date_str = db_inst.expiry_date
                        if expiry_date_str:
                            try:
                                exp_str = expiry_date_str.strip()
                                if " " in exp_str:
                                    exp_str = exp_str.split()[0]
                                for fmt in ("%Y-%m-%d", "%d-%b-%Y", "%Y/%m/%d", "%d-%m-%Y"):
                                    try:
                                        expiry_dt = datetime.strptime(exp_str, fmt).date()
                                        break
                                    except ValueError:
                                        continue
                            except Exception as expiry_parse_err:
                                logger.warning(f"Could not parse expiry date {expiry_date_str}: {expiry_parse_err}")
            except Exception as db_err:
                logger.warning(f"Database lookup for Dhan instrument failed: {db_err}")

            if lot_size <= 1 and is_fno:
                from app.services.dhan_instruments import DhanInstrumentManager
                lot_size = DhanInstrumentManager.get_fallback_lot_size(symbol)

            if expiry_dt and expiry_dt < datetime.now().date():
                raise BrokerGatewayException(
                    f"Order validation failed: Option/Future contract '{symbol}' has expired on {expiry_date_str}."
                )

            if is_fno and lot_size > 1 and qty % lot_size != 0:
                raise BrokerGatewayException(
                    f"Order validation failed: Quantity {qty} must be a multiple of the lot size ({lot_size}) for F&O contract '{symbol}'."
                )

            if not sec_id or (sec_id == "1333" and symbol_upper != "HDFCBANK"):
                raise BrokerGatewayException(
                    f"Order validation failed: Security ID for symbol '{symbol}' could not be resolved."
                )

            if exchange not in ["NSE", "BSE", "MCX"]:
                raise BrokerGatewayException(
                    f"Order validation failed: Invalid exchange '{exchange}'. Supported exchanges for Dhan are NSE, BSE, and MCX."
                )

            url = "https://api.dhan.co/v2/orders"
            headers = {
                "access-token": access_token,
                "Accept": "application/json",
                "Content-Type": "application/json",
            }

            payload = {
                "dhanClientId": client_id,
                "transactionType": tx_type,
                "exchangeSegment": exchange_seg,
                "productType": product_type,
                "orderType": dhan_order_type,
                "validity": "DAY",
                "securityId": sec_id,
                "quantity": qty,
                "disclosedQuantity": 0,
                "price": price if dhan_order_type in ["LIMIT", "STOP_LOSS"] else 0.0,
                "triggerPrice": trigger_price if dhan_order_type in ["STOP_LOSS", "STOP_LOSS_MARKET"] else 0.0,
                "afterMarketOrder": False,
            }

            logger.info(f"Dhan order payload: {json.dumps(payload)}")
            client = HttpClient.get_client(force_ipv6=True)
            response = await client.post(url, headers=headers, json=payload, timeout=10.0)

            try:
                res_json = response.json()
                logger.info(f"Dhan order response code: {response.status_code}, JSON: {json.dumps(res_json)}")
            except Exception:
                logger.info(f"Dhan order response code: {response.status_code}, raw: {response.text}")

            latency_ms = (time.time() - start_time) * 1000.0
            from app.core.monitoring import CloudWatchMonitoringService

            if response.status_code in [200, 201]:
                res_data = response.json()
                order_status = res_data.get("orderStatus", "SUBMITTED")
                if order_status in ["TRADED", "PART_TRADED"]:
                    order_status = "COMPLETE"
                elif order_status in ["CANCELLED", "EXPIRED"]:
                    order_status = "CANCELLED"
                elif order_status == "REJECTED":
                    order_status = "REJECTED"

                CloudWatchMonitoringService.record_metric(
                    name="OrderPlacementLatency",
                    value=latency_ms,
                    unit="Milliseconds",
                    dimensions={"Broker": "DHAN", "Status": "Success", "Symbol": symbol}
                )
                CloudWatchMonitoringService.record_metric(
                    name="BrokerGatewayStatus",
                    value=1.0,
                    unit="None",
                    dimensions={"Broker": "DHAN", "Operation": "ExecuteOrder"}
                )

                return {
                    "success": True,
                    "broker": "DHAN",
                    "client_id": client_id,
                    "broker_order_id": str(res_data.get("orderId", "")),
                    "status": order_status,
                    "message": res_data.get("omsErrorDescription") or res_data.get("remarks") or "Order placed successfully via Dhan API.",
                    "trading_symbol": resolved_trading_symbol if resolved_trading_symbol else symbol,
                    "security_id": str(sec_id) if sec_id else "",
                }
            else:
                error_msg = f"Dhan order placement failed: {response.status_code} - {response.text}"
                logger.error(error_msg)
                CloudWatchMonitoringService.record_metric(
                    name="OrderPlacementLatency",
                    value=latency_ms,
                    unit="Milliseconds",
                    dimensions={"Broker": "DHAN", "Status": "Failed", "Symbol": symbol}
                )
                CloudWatchMonitoringService.record_metric(
                    name="BrokerGatewayStatus",
                    value=0.0,
                    unit="None",
                    dimensions={"Broker": "DHAN", "Operation": "ExecuteOrder"}
                )
                raise BrokerGatewayException(error_msg)
        except Exception as e:
            latency_ms = (time.time() - start_time) * 1000.0 if 'start_time' in locals() else 0.0
            from app.core.monitoring import CloudWatchMonitoringService
            CloudWatchMonitoringService.record_metric(
                name="OrderPlacementLatency",
                value=latency_ms,
                unit="Milliseconds",
                dimensions={"Broker": "DHAN", "Status": "Failed", "Symbol": symbol}
            )
            CloudWatchMonitoringService.record_metric(
                name="BrokerGatewayStatus",
                value=0.0,
                unit="None",
                dimensions={"Broker": "DHAN", "Operation": "ExecuteOrder"}
            )
            if isinstance(e, BrokerGatewayException):
                raise e
            raise BrokerGatewayException(f"Error during Dhan order placement: {str(e)}")

    @staticmethod
    async def cancel_order(client_id: str, access_token: str, order_id: str) -> Dict[str, Any]:
        try:
            url = f"https://api.dhan.co/v2/orders/{order_id}"
            headers = {
                "access-token": access_token,
                "Accept": "application/json",
                "Content-Type": "application/json",
            }
            client = HttpClient.get_client(force_ipv6=True)
            response = await client.delete(url, headers=headers, timeout=10.0)
            if response.status_code in [200, 202]:
                return {"success": True, "message": "Order cancelled successfully."}
            else:
                raise BrokerGatewayException(
                    f"Dhan order cancellation failed: {response.status_code} - {response.text}"
                )
        except Exception as e:
            raise BrokerGatewayException(f"Error cancelling order via Dhan API: {e}")

    @staticmethod
    async def exit_all_positions(client_id: str, access_token: str) -> Dict[str, Any]:
        try:
            url = "https://api.dhan.co/v2/positions"
            headers = {
                "access-token": access_token,
                "Accept": "application/json",
                "Content-Type": "application/json",
            }
            client = HttpClient.get_client(force_ipv6=True)
            response = await client.delete(url, headers=headers, timeout=10.0)
            if response.status_code in [200, 202]:
                return {
                    "success": True,
                    "message": "All active positions exited and open orders cancelled via Dhan native API."
                }
            else:
                raise BrokerGatewayException(
                    f"Dhan native exit-all failed: {response.status_code} - {response.text}"
                )
        except Exception as e:
            raise BrokerGatewayException(f"Error calling Dhan native exit-all API: {e}")

    @staticmethod
    async def bulk_fetch_prices(
        client_id: str, access_token: str, symbols_info: list, bind_ip: str = None
    ) -> dict:
        """
        Bulk fetches quote prices from Dhan for a list of (security_id, exchange, symbol) tuples.
        Returns a dictionary of {symbol: price}.
        """
        if not access_token or len(access_token) < 10:
            return {}

        segment_map = {}
        for sec_id, exchange, symbol in symbols_info:
            if not sec_id:
                continue
            try:
                symbol_upper = symbol.upper()
                is_fno = "CE" in symbol_upper or "PE" in symbol_upper or "FUT" in symbol_upper
                ex_upper = exchange.upper() if exchange else "NSE"
                if ex_upper == "BSE":
                    segment = "BSE_FNO" if is_fno else "BSE_EQ"
                elif ex_upper == "MCX":
                    segment = "MCX_COMM"
                else:
                    segment = "NSE_FNO" if is_fno else "NSE_EQ"

                scrip_id = int(sec_id)
                if segment not in segment_map:
                    segment_map[segment] = []
                if scrip_id not in segment_map[segment]:
                    segment_map[segment].append(scrip_id)
            except Exception:
                continue

        if not segment_map:
            return {}

        try:
            url = "https://api.dhan.co/v2/marketfeed/ohlc"
            headers = {
                "access-token": access_token,
                "client-id": client_id,
                "Accept": "application/json",
                "Content-Type": "application/json",
            }
            from app.core.http_client import bind_outgoing_ip
            from app.services.feed_handler_service import InMemoryTickStore
            from app.services.redis_service import RedisService

            with bind_outgoing_ip(bind_ip):
                client = HttpClient.get_client(force_ipv6=True)
                response = await client.post(url, headers=headers, json=segment_map, timeout=5.0)
            if response.status_code == 200:
                res_json = response.json()
                prices_res = {}
                if res_json.get("status") == "success" and "data" in res_json:
                    data_block = res_json["data"]

                    for segment, seg_data in data_block.items():
                        for scrip_id_str, scrip_data in seg_data.items():
                            last_price = float(scrip_data.get("last_price", 0.0))
                            if last_price > 0:
                                for sec_id, exchange, symbol in symbols_info:
                                    if str(sec_id) == scrip_id_str:
                                        prices_res[symbol] = last_price
                                        tick_payload = {
                                            "last_price": last_price,
                                            "symbol": symbol,
                                            "securityId": scrip_id_str,
                                            "exchange": exchange,
                                        }
                                        ohlc = scrip_data.get("ohlc", {})
                                        if ohlc:
                                            tick_payload["ohlc"] = {
                                                "open": float(ohlc.get("open") or 0.0),
                                                "high": float(ohlc.get("high") or 0.0),
                                                "low": float(ohlc.get("low") or 0.0),
                                                "close": float(ohlc.get("close") or 0.0),
                                            }
                                        InMemoryTickStore.set(scrip_id_str, tick_payload)
                                        InMemoryTickStore.set(symbol, tick_payload)
                                        asyncio.create_task(
                                            RedisService.cache_ltp(exchange, symbol, last_price)
                                        )
                return prices_res
        except Exception as e:
            logger.error(f"[BULK_FETCH_DHAN_PRICES] Error: {e}")
        return {}
