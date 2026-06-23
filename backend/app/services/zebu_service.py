import json
import time
import logging
import httpx
from typing import Dict, List, Any
from app.core.http_client import HttpClient
from app.services.broker_gateway import get_gateway_cached_data, set_gateway_cached_data

logger = logging.getLogger("app.services.zebu_service")

class ZebuService:
    """
    Service adapter for Zebu (MYNT) Noren trading engine.
    Sends requests to Zebu's HTTP Noren endpoints using jData/jKey urlencoded payloads.
    """

    @classmethod
    async def _post_request(cls, endpoint: str, jdata_payload: Dict[str, Any], access_token: str) -> Any:
        client_id = jdata_payload.get("uid")
        host = "go.mynt.in"
        if client_id:
            try:
                from app.db.session import async_session_maker
                from app.db.models import Broker
                from sqlalchemy import select
                async with async_session_maker() as session:
                    q = select(Broker).filter(Broker.client_id == client_id, Broker.broker_name.ilike("zebu")).limit(1)
                    res = await session.execute(q)
                    broker = res.scalar_one_or_none()
                    if broker and broker.api_secret and len(broker.api_secret) > 20:
                        host = "api.zebuetrade.com"
            except Exception:
                pass
        url = f"https://{host}/NorenWClientTP/{endpoint}"
        payload_str = f"jData={json.dumps(jdata_payload)}&jKey={access_token}"
        logger.info(f"[ZEBU_REQUEST] Endpoint: {endpoint}, URL: {url}, Payload: {payload_str}")
        client = HttpClient.get_client(force_ipv6=False)
        response = await client.post(
            url,
            content=payload_str,
            headers={
                "Content-Type": "application/x-www-form-urlencoded",
                "accept": "application/json"
            },
            timeout=10.0
        )
        if response.status_code != 200:
            raise Exception(f"Zebu API returned status code {response.status_code}: {response.text}")
        
        res_json = response.json()
        if isinstance(res_json, dict) and res_json.get("stat") == "Not_Ok":
            emsg = res_json.get("emsg", "").lower()
            if any(x in emsg for x in ["session", "token", "unauthorized", "expired", "invalid user", "not logged in"]):
                raise Exception(f"Zebu API unauthorized: {res_json.get('emsg')}")
                
        return res_json

    @classmethod
    async def fetch_funds(cls, client_id: str, access_token: str) -> Dict[str, Any]:
        """Retrieves margin/limit details from /Limits endpoint."""
        try:
            jdata = {
                "uid": client_id,
                "actid": client_id
            }
            res_data = await cls._post_request("Limits", jdata, access_token)
            
            # Limits response can be a list or single object
            if isinstance(res_data, list) and len(res_data) > 0:
                res_data = res_data[0]
                
            if res_data and (res_data.get("stat") == "Ok" or "cash" in res_data):
                cash = float(res_data.get("cash", 0.0))
                collateral = float(res_data.get("brkcollamt", 0.0))
                utilised = float(res_data.get("marginused", 0.0))
                # Net available margin
                available = cash + collateral - utilised
                
                return {
                    "broker": "ZEBU",
                    "client_id": client_id,
                    "cash": cash,
                    "collateral": collateral,
                    "utilised": utilised,
                    "available": available,
                }
        except Exception as e:
            logger.error(f"Error calling Zebu Limits API: {str(e)}")
            if "unauthorized" in str(e).lower() or "session" in str(e).lower() or "token" in str(e).lower():
                raise

        return {
            "broker": "ZEBU",
            "client_id": client_id,
            "cash": 0.0,
            "collateral": 0.0,
            "utilised": 0.0,
            "available": 0.0,
        }

    @classmethod
    async def fetch_positions(cls, client_id: str, access_token: str) -> List[Dict[str, Any]]:
        """Retrieves active day positions from /PositionBook endpoint."""
        cache_key = f"positions:ZEBU:{client_id}"
        cached_val = get_gateway_cached_data(cache_key, 5.0)
        if cached_val is not None:
            return cached_val

        try:
            jdata = {
                "uid": client_id,
                "actid": client_id
            }
            res_data = await cls._post_request("PositionBook", jdata, access_token)
            
            # PositionBook returns a list on success, or a dict in case of failure/empty
            if isinstance(res_data, list):
                mapped_positions = []
                for p in res_data:
                    net_qty = int(p.get("netqty", 0))
                    buy_qty = int(p.get("buyqty", 0))
                    sell_qty = int(p.get("sellqty", 0))
                    
                    is_closed = net_qty == 0
                    pos_type = "SELL" if net_qty < 0 else "BUY"
                    if net_qty == 0:
                        pos_type = "SELL" if sell_qty >= buy_qty else "BUY"
                    
                    avg_price = float(p.get("netavgprc" or "buyavgprc", 0.0))
                    pnl = float(p.get("rpnl", 0.0)) + float(p.get("urmtom", 0.0))

                    mapped_positions.append({
                        "symbol": p.get("tsym", ""),
                        "exchange": p.get("exch", "NSE").upper(),
                        "type": pos_type,
                        "qty": net_qty,
                        "is_closed": is_closed,
                        "avg_price": avg_price,
                        "current_price": float(p.get("lp", 0.0)),
                        "pnl": pnl,
                        "day_pnl": pnl,
                        "realized_pnl": float(p.get("rpnl", 0.0)),
                        "unrealized_pnl": float(p.get("urmtom", 0.0)),
                        "multiplier": 1,
                        "security_id": str(p.get("token", "")),
                        "buy_qty": buy_qty,
                        "sell_qty": sell_qty,
                        "buy_avg": float(p.get("buyavgprc", 0.0)),
                        "sell_avg": float(p.get("sellavgprc", 0.0)),
                        "product": "INTRADAY" if p.get("prd") == "MIS" else "MARGIN",
                    })
                set_gateway_cached_data(cache_key, mapped_positions)
                return mapped_positions
        except Exception as e:
            logger.error(f"Error calling Zebu PositionBook API: {str(e)}")
            if "unauthorized" in str(e).lower() or "session" in str(e).lower() or "token" in str(e).lower():
                raise

        return []

    @classmethod
    async def fetch_holdings(cls, client_id: str, access_token: str) -> List[Dict[str, Any]]:
        """Retrieves long-term holdings from /Holdings endpoint."""
        cache_key = f"holdings:ZEBU:{client_id}"
        cached_val = get_gateway_cached_data(cache_key, 10.0)
        if cached_val is not None:
            return cached_val

        try:
            jdata = {
                "uid": client_id,
                "actid": client_id
            }
            res_data = await cls._post_request("Holdings", jdata, access_token)
            
            if isinstance(res_data, list):
                mapped_holdings = []
                for h in res_data:
                    qty = int(h.get("holdqty", 0))
                    avg_prc = float(h.get("avgprc", 0.0))
                    ltp = float(h.get("lp") or h.get("avgprc") or 0.0)
                    pnl = (ltp - avg_prc) * qty

                    mapped_holdings.append({
                        "symbol": h.get("tsym", ""),
                        "name": h.get("tsym", ""),
                        "qty": qty,
                        "avg_price": avg_prc,
                        "current_price": ltp,
                        "pnl": pnl,
                        "invested_value": avg_prc * qty,
                        "current_value": ltp * qty,
                        "security_id": str(h.get("token", "")),
                        "exchange": h.get("exch", "NSE").upper(),
                    })
                set_gateway_cached_data(cache_key, mapped_holdings)
                return mapped_holdings
        except Exception as e:
            logger.error(f"Error calling Zebu Holdings API: {str(e)}")
            if "unauthorized" in str(e).lower() or "session" in str(e).lower() or "token" in str(e).lower():
                raise

        return []

    @classmethod
    async def fetch_orders(cls, client_id: str, access_token: str) -> List[Dict[str, Any]]:
        """Retrieves daily order log from /OrderBook endpoint."""
        cache_key = f"orders:ZEBU:{client_id}"
        cached_val = get_gateway_cached_data(cache_key, 5.0)
        if cached_val is not None:
            return cached_val

        try:
            jdata = {
                "uid": client_id
            }
            res_data = await cls._post_request("OrderBook", jdata, access_token)
            
            if isinstance(res_data, list):
                mapped_orders = []
                for o in res_data:
                    status_raw = o.get("status", "PENDING").upper()
                    status_mapped = "PENDING"
                    if status_raw in ["COMPLETE", "FULLY EXECUTED"]:
                        status_mapped = "COMPLETE"
                    elif "CANCEL" in status_raw:
                        status_mapped = "CANCELLED"
                    elif "REJECT" in status_raw:
                        status_mapped = "REJECTED"
                    
                    norentm = o.get("norentm", "") or o.get("ordenttm", "")
                    time_str = ""
                    if norentm:
                        try:
                            if " " in norentm:
                                dt = datetime.strptime(norentm, "%d-%m-%Y %H:%M:%S")
                            else:
                                dt = datetime.strptime(norentm, "%H:%M:%S")
                            time_str = dt.strftime("%I:%M:%S %p")
                        except Exception:
                            time_str = norentm
                    if not time_str:
                        from datetime import timezone, timedelta
                        ist_tz = timezone(timedelta(hours=5, minutes=30))
                        time_str = datetime.now(ist_tz).strftime("%I:%M:%S %p")

                    mapped_orders.append({
                        "id": str(o.get("norenordno", "")),
                        "order_id": str(o.get("norenordno", "")),
                        "broker_order_id": str(o.get("norenordno", "")),
                        "exchange_order_id": str(o.get("exchordid", "0")),
                        "symbol": o.get("tsym", ""),
                        "exchange": o.get("exch", "NSE").upper(),
                        "type": "BUY" if o.get("trantype") == "B" else "SELL",
                        "side": "BUY" if o.get("trantype") == "B" else "SELL",
                        "qty": int(o.get("qty", 0)),
                        "remaining_qty": int(o.get("qty", 0)) - int(o.get("fillshares", 0)),
                        "pending_qty": int(o.get("qty", 0)) - int(o.get("fillshares", 0)),
                        "filled_qty": int(o.get("fillshares", 0)),
                        "price": float(o.get("prc", 0.0)),
                        "traded_price": float(o.get("avgprc", 0.0)),
                        "avg_price": float(o.get("avgprc", 0.0)),
                        "status": status_mapped,
                        "time": time_str,
                        "security_id": str(o.get("token", "")),
                        "order_type": "MARKET" if o.get("prctyp") == "MKT" else "LIMIT",
                        "product": "INTRADAY" if o.get("prd") == "MIS" else "MARGIN",
                        "trigger_price": float(o.get("trgprc", 0.0)),
                        "rejection_reason": o.get("rejreason", ""),
                        "message": o.get("rejreason", ""),
                    })
                set_gateway_cached_data(cache_key, mapped_orders)
                return mapped_orders
        except Exception as e:
            logger.error(f"Error calling Zebu OrderBook API: {str(e)}")
            if "unauthorized" in str(e).lower() or "session" in str(e).lower() or "token" in str(e).lower():
                raise

        return []

    @classmethod
    async def execute_order(cls, client_id: str, access_token: str, order_data: Dict[str, Any]) -> Dict[str, Any]:
        """Places a buy or sell order via /PlaceOrder endpoint."""
        try:
            symbol = (order_data.get("trading_symbol") or order_data.get("symbol") or "").upper()
            exchange_raw = order_data.get("exchange", "NSE").upper()
            exch = "NSE"
            if "BSE" in exchange_raw:
                exch = "BSE"
            elif "MCX" in exchange_raw:
                exch = "MCX"

            # Normalize exchange for derivatives (options/futures)
            is_derivative = "CE" in symbol or "PE" in symbol or "FUT" in symbol
            if is_derivative:
                if exch == "NSE":
                    exch = "NFO"
                elif exch == "BSE":
                    exch = "BFO"

            # Translate Dhan-format option symbol to Zebu-format tsym and resolve token
            from app.db.session import async_session_maker
            async with async_session_maker() as session:
                zebu_tsym, token = await cls.resolve_zebu_symbol_and_token(
                    symbol=symbol,
                    exchange=exch,
                    access_token=access_token,
                    client_id=client_id,
                    db=session
                )
            symbol = zebu_tsym

            qty = int(order_data.get("quantity") or order_data.get("qty") or 1)
            side = order_data.get("transaction_type") or order_data.get("side") or order_data.get("action") or "BUY"
            trantype = "B" if side.upper() in ["BUY", "B"] else "S"
            
            price = float(order_data.get("price", 0.0))
            trigger_price = float(order_data.get("trigger_price", 0.0))
            order_type = order_data.get("order_type", "").upper()
            
            if order_type == "MARKET":
                prctyp = "MKT"
            elif order_type in ("SL", "SL-LMT"):
                prctyp = "SL-LMT"
            elif order_type == "SL-MKT":
                prctyp = "SL-MKT"
            else:
                prctyp = "MKT" if price <= 0.0 else "LMT"
            
            product = order_data.get("product", "MARGIN").upper()
            prd = "I" if product == "INTRADAY" else "C"
            if is_derivative or "CE" in symbol or "PE" in symbol or "FUT" in symbol:
                prd = "I" if product == "INTRADAY" else "M"

            jdata = {
                "uid": client_id,
                "actid": client_id,
                "exch": exch,
                "tsym": symbol,
                "qty": str(qty),
                "prc": str(price if prctyp not in ("MKT", "SL-MKT") else 0.0),
                "trantype": trantype,
                "prctyp": prctyp,
                "prd": prd,
                "ret": "DAY",
                "ordersource": "API"
            }
            if prctyp in ("SL-LMT", "SL-MKT") or trigger_price > 0.0:
                jdata["trgprc"] = str(trigger_price)

            res_data = await cls._post_request("PlaceOrder", jdata, access_token)
            
            if isinstance(res_data, dict) and res_data.get("stat") == "Ok":
                order_id = str(res_data.get("norenordno"))
                return {
                    "success": True,
                    "order_id": order_id,
                    "broker_order_id": order_id,
                    "status": "SUBMITTED",
                    "trading_symbol": symbol,
                    "security_id": token,
                    "message": "Order placed successfully via Zebu Noren engine."
                }
            else:
                err = res_data.get("emsg", "Zebu order placement failed.") if isinstance(res_data, dict) else "Order placement failed."
                return {"success": False, "message": err}
        except Exception as e:
            logger.error(f"Error placing order via Zebu: {str(e)}")
            return {"success": False, "message": str(e)}

    @classmethod
    async def cancel_order(cls, client_id: str, access_token: str, order_id: str) -> Dict[str, Any]:
        """Cancels a pending order via /CancelOrder endpoint."""
        try:
            jdata = {
                "uid": client_id,
                "norenordno": order_id
            }
            res_data = await cls._post_request("CancelOrder", jdata, access_token)
            
            if isinstance(res_data, dict) and res_data.get("stat") == "Ok":
                return {"success": True, "message": "Order cancelled successfully."}
            else:
                err = res_data.get("emsg", "Zebu order cancellation failed.") if isinstance(res_data, dict) else "Cancellation failed."
                return {"success": False, "message": err}
        except Exception as e:
            logger.error(f"Error cancelling Zebu order: {str(e)}")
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
            logger.error(f"Error exiting all positions on Zebu: {str(e)}")
            return {"success": False, "message": str(e)}

    @classmethod
    async def fetch_market_quote(cls, symbol: str, exchange: str, security_id: str, access_token: str, client_id: str) -> Dict[str, Any]:
        """Retrieves snapshot quote via /GetQuotes endpoint."""
        try:
            exch = exchange.upper()
            is_derivative = "CE" in symbol.upper() or "PE" in symbol.upper() or "FUT" in symbol.upper()
            if is_derivative:
                if "NSE" in exch:
                    exch = "NFO"
                elif "BSE" in exch:
                    exch = "BFO"
            else:
                if "NSE" in exch:
                    exch = "NSE"
                elif "BSE" in exch:
                    exch = "BSE"
                elif "MCX" in exch:
                    exch = "MCX"
                elif "NFO" in exch:
                    exch = "NFO"

            # Map incoming Dhan index security_ids (or missing/invalid ones) to Zebu index tokens
            zebu_index_tokens = {
                "NIFTY": "26000",
                "BANKNIFTY": "26009",
                "FINNIFTY": "26017",
                "MIDCPNIFTY": "26074",
                "SENSEX": "1",
                "BANKEX": "12",
            }
            symbol_upper = symbol.upper().strip()
            if not security_id or str(security_id) in ("13", "25", "27", "28", "51", "52", "None"):
                if symbol_upper in zebu_index_tokens:
                    security_id = zebu_index_tokens[symbol_upper]

            jdata = {
                "uid": client_id,
                "exch": exch,
                "token": str(security_id)
            }
            res_data = await cls._post_request("GetQuotes", jdata, access_token)
            
            if isinstance(res_data, dict) and res_data.get("stat") == "Ok":
                lp = float(res_data.get("lp", 0.0)) if res_data.get("lp") else 0.0
                return {
                    "success": True,
                    "symbol": symbol,
                    "exchange": exchange,
                    "last_price": lp,
                    "open": float(res_data.get("o", 0.0)) if res_data.get("o") else 0.0,
                    "high": float(res_data.get("h", 0.0)) if res_data.get("h") else 0.0,
                    "low": float(res_data.get("l", 0.0)) if res_data.get("l") else 0.0,
                    "close": float(res_data.get("c", 0.0)) if res_data.get("c") else 0.0,
                    "volume": int(res_data.get("v", 0)) if res_data.get("v") else 0,
                    "average_price": float(res_data.get("ap", 0.0)) if res_data.get("ap") else 0.0,
                    "change_percentage": float(res_data.get("pc", 0.0)) if res_data.get("pc") else 0.0,
                }
        except Exception as e:
            logger.error(f"Error fetching market quote via Zebu: {e}")
            if "unauthorized" in str(e).lower() or "session" in str(e).lower() or "token" in str(e).lower():
                raise
            
        return {"success": False, "message": "Zebu quote fetch failed."}

    @classmethod
    async def bulk_fetch_prices(cls, client_id: str, access_token: str, symbols_info: List[Any]) -> Dict[str, float]:
        """Bulk fetch prices by calling fetch_market_quote in parallel for Zebu."""
        prices = {}
        if not symbols_info:
            return prices
            
        import asyncio
        tasks = []
        for security_id, exchange, symbol in symbols_info:
            tasks.append(
                cls.fetch_market_quote(
                    symbol=symbol,
                    exchange=exchange,
                    security_id=security_id,
                    access_token=access_token,
                    client_id=client_id
                )
            )
            
        results = await asyncio.gather(*tasks, return_exceptions=True)
        
        from app.services.redis_service import RedisService
        from app.services.feed_handler_service import InMemoryTickStore
        
        for (security_id, exchange, symbol), res in zip(symbols_info, results):
            if isinstance(res, dict) and res.get("success"):
                last_price = res.get("last_price", 0.0)
                if symbol and last_price > 0:
                    prices[symbol] = last_price
                    # Cache in Redis and Tick store
                    asyncio.create_task(
                        RedisService.cache_ltp(exchange, symbol, round(last_price, 2))
                    )
                    
                    t_now = int(time.time() * 1000)
                    tick_payload = {
                        "action": "feed",
                        "securityId": str(security_id),
                        "exchange": exchange,
                        "symbol": symbol,
                        "last_price": round(last_price, 2),
                        "t_recv": t_now,
                        "t_process": t_now,
                        "ohlc": {
                            "open": round(res.get("open", last_price), 2) or round(last_price, 2),
                            "high": round(res.get("high", last_price), 2) or round(last_price, 2),
                            "low": round(res.get("low", last_price), 2) or round(last_price, 2),
                            "close": round(res.get("close", last_price), 2) or round(last_price, 2),
                        }
                    }
                    InMemoryTickStore.set(symbol, tick_payload)
                    InMemoryTickStore.set(str(security_id), tick_payload)
                    
                    try:
                        symbol_upper = symbol.upper().strip()
                        is_derivative = "CE" in symbol_upper or "PE" in symbol_upper or "FUT" in symbol_upper
                        if is_derivative:
                            underlying, exp_pattern, strike, opt_type = cls._parse_dhan_symbol(symbol_upper)
                            if exp_pattern and strike:
                                zebu_tsym = f"{underlying}{exp_pattern}{opt_type}{strike}"
                                InMemoryTickStore.set(zebu_tsym, tick_payload)
                    except Exception:
                        pass

                    asyncio.create_task(
                        RedisService.cache_tick(symbol, tick_payload)
                    )
                    
                    try:
                        from app.services.market_data_service import MarketDataService
                        asyncio.create_task(
                            MarketDataService.publish_tick_telemetry(tick_payload)
                        )
                    except Exception:
                        pass
        return prices

    @classmethod
    async def resolve_zebu_security_id(
        cls, symbol: str, exchange: str, access_token: str, client_id: str
    ) -> str:
        """
        Resolves symbol to Zebu token/security_id using /SearchScrip endpoint.
        """
        if not symbol:
            return ""
            
        try:
            exch = exchange.upper() if exchange else "NSE"
            # Normalize exchange names for Noren API
            if "NFO" in exch:
                exch = "NFO"
            elif "MCX" in exch:
                exch = "MCX"
            elif "BSE" in exch:
                exch = "BSE"
            else:
                exch = "NSE"

            symbol_clean = symbol.upper().strip()
            
            # Check if it's a known index and map it to hardcoded index tokens
            known_indices = {
                "NIFTY": "26000",
                "BANKNIFTY": "26009",
                "FINNIFTY": "26017",
                "MIDCPNIFTY": "26074",
                "SENSEX": "1",
                "BANKEX": "12"
            }
            if symbol_clean in known_indices:
                return known_indices[symbol_clean]
                
            jdata = {
                "uid": client_id,
                "exch": exch,
                "stext": symbol_clean
            }
            res_data = await cls._post_request("SearchScrip", jdata, access_token)
            try:
                debug_path = r"C:\Users\N Jagadish\.gemini\antigravity-ide\brain\d9fbd226-9f89-4bb9-8289-7ae696ccabf3\zebu_debug.txt"
                with open(debug_path, "a") as f:
                    f.write(f"Search: {symbol_clean}, Exch: {exch}, Response: {json.dumps(res_data)}\n")
            except Exception:
                pass
            if isinstance(res_data, dict) and res_data.get("stat") == "Ok":
                values = res_data.get("values", [])
                for val in values:
                    # Match trading symbol exactly
                    if val.get("tsym", "").upper().strip() == symbol_clean:
                        return str(val.get("token", ""))
                    # Fallback to display name if exact trading symbol doesn't match
                    if val.get("dname", "").upper().strip() == symbol_clean:
                        return str(val.get("token", ""))
        except Exception as e:
            logger.error(f"Error resolving Zebu security id for {symbol}: {e}")
        return ""

    @classmethod
    def _parse_dhan_symbol(cls, symbol: str) -> tuple[str, str, str, str]:
        """
        Parses a Dhan-format symbol like NIFTY-30Jun26-23850-CE or NIFTY-Jun2026-23850-CE
        into (underlying, expiry_pattern, strike, option_type)
        """
        parts = symbol.split("-")
        if len(parts) < 4:
            return symbol.upper(), "", "", ""
            
        underlying = parts[0].upper()
        exp_part = parts[1]
        strike = parts[2]
        opt_type = parts[3][0].upper() # C or P
        
        # Check if exp_part is DDMMMYY format (e.g. 30Jun26)
        import re
        if re.match(r"^\d{2}[A-Za-z]{3}\d{2}$", exp_part):
            return underlying, exp_part.upper(), strike, opt_type
            
        # Parse monthly format: e.g. Jun2026 or JUN26
        # Extract month (3 letters) and year (last 2 digits)
        match = re.search(r"([A-Za-z]{3})[A-Za-z]*(\d{2,4})", exp_part)
        if match:
            month_name = match.group(1).upper()
            year_val = match.group(2)
            if len(year_val) == 4:
                year_val = year_val[2:]
            
            # Find last Thursday of that month/year
            month_num = {
                "JAN": 1, "FEB": 2, "MAR": 3, "APR": 4, "MAY": 5, "JUN": 6,
                "JUL": 7, "AUG": 8, "SEP": 9, "OCT": 10, "NOV": 11, "DEC": 12
            }.get(month_name, 1)
            
            import calendar
            year_int = int("20" + year_val)
            month_cal = calendar.monthcalendar(year_int, month_num)
            last_thurs_day = 0
            for week in reversed(month_cal):
                thurs = week[3] # Thursday index is 3
                if thurs != 0:
                    last_thurs_day = thurs
                    break
            
            exp_formatted = f"{last_thurs_day:02d}{month_name}{year_val}"
            return underlying, exp_formatted, strike, opt_type
            
        return underlying, exp_part.upper(), strike, opt_type

    @classmethod
    async def resolve_zebu_symbol_and_token(
        cls, symbol: str, exchange: str, access_token: str, client_id: str, db: Any = None
    ) -> tuple[str, str]:
        """
        Resolves a symbol to Zebu's tsym and token/security_id using ZebuInstrument table.
        """
        from datetime import datetime
        symbol_clean = symbol.upper().strip()
        
        # 1. Check if it is a known index
        known_indices = {
            "NIFTY": ("NSE", "26000"),
            "BANKNIFTY": ("NSE", "26009"),
            "FINNIFTY": ("NSE", "26017"),
            "MIDCPNIFTY": ("NSE", "26074"),
            "SENSEX": ("BSE", "1"),
            "BANKEX": ("BSE", "12")
        }
        if symbol_clean in known_indices:
            return symbol_clean, known_indices[symbol_clean][1]
            
        # 2. Try lookup in ZebuInstrument table
        inst = None
        if db is not None:
            try:
                from app.db.models import ZebuInstrument
                from sqlalchemy import select
                stmt = select(ZebuInstrument).filter(ZebuInstrument.trading_symbol.ilike(symbol_clean)).limit(1)
                res = await db.execute(stmt)
                inst = res.scalar_one_or_none()
            except Exception as db_err:
                logger.error(f"Error querying ZebuInstrument: {db_err}")

        zebu_tsym = symbol_clean
        exp_pattern = ""
        underlying = symbol_clean.split("-")[0].split(" ")[0].strip()
        strike = ""
        opt_type = "C"

        if inst:
            is_option = "CE" in symbol_clean or "PE" in symbol_clean or (inst.expiry_date and inst.instrument_type in ("OPTIDX", "OPTSTK"))
            if is_option and inst.expiry_date:
                try:
                    exp_date_str = inst.expiry_date.split(" ")[0].strip()
                    dt = datetime.strptime(exp_date_str, "%Y-%m-%d")
                    exp_formatted = dt.strftime("%d%b%y").upper()  # e.g. "25JUN26"
                    
                    import re
                    match = re.search(r"[- ](\d+(?:\.\d+)?)[- ](CE|PE)\b", symbol_clean, re.IGNORECASE)
                    if match:
                        strike = match.group(1)
                        if strike.endswith(".0"):
                            strike = strike[:-2]
                        opt_type = match.group(2)[0].upper()
                        zebu_tsym = f"{underlying}{exp_formatted}{opt_type}{strike}"
                        exp_pattern = exp_formatted
                except Exception as parse_err:
                    logger.error(f"Error parsing option details from ZebuInstrument: {parse_err}")
        else:
            # Fallback to programmatic parsing if DB record not found or db not provided
            is_derivative = "CE" in symbol_clean or "PE" in symbol_clean or "FUT" in symbol_clean
            if is_derivative:
                underlying, exp_pattern, strike, opt_type = cls._parse_dhan_symbol(symbol_clean)
                if exp_pattern and strike:
                    zebu_tsym = f"{underlying}{exp_pattern}{opt_type}{strike}"

        # 3. Call SearchScrip with the resolved/original symbol to find token
        token = await cls.resolve_zebu_security_id(
            zebu_tsym, exchange, access_token, client_id
        )
        if token:
            return zebu_tsym, token
            
        # 4. Fallback search if exact tsym resolve failed (e.g. holiday shift)
        if exp_pattern and strike:
            try:
                search_text = f"{underlying}{strike}"
                jdata = {
                    "uid": client_id,
                    "exch": exchange,
                    "stext": search_text
                }
                res_data = await cls._post_request("SearchScrip", jdata, access_token)
                if isinstance(res_data, dict) and res_data.get("stat") == "Ok":
                    values = res_data.get("values", [])
                    month_yr = exp_pattern[2:] # e.g. "JUN26" from "25JUN26"
                    for val in values:
                        tsym = val.get("tsym", "").upper()
                        # Match: NIFTY[expiry]C23850
                        if tsym.startswith(underlying) and tsym.endswith(f"{opt_type}{strike}") and month_yr in tsym:
                            return tsym, str(val.get("token", ""))
            except Exception as e:
                logger.error(f"Fallback SearchScrip failed for {symbol}: {e}")
                    
        # 5. Default raw lookup
        token = await cls.resolve_zebu_security_id(
            zebu_tsym, exchange, access_token, client_id
        )
        return zebu_tsym, token
