import json
import logging
import asyncio
from typing import Dict, List, Any
from neo_api_client import NeoAPI
from app.services.kotakneo_instruments import KotakNeoInstrumentManager
from app.services.broker_gateway import get_gateway_cached_data, set_gateway_cached_data

logger = logging.getLogger("app.services.kotakneo_service")


class KotakNeoService:
    """
    Service adapter for Kotak Neo Trade API.
    Wraps the local vendored SDK's NeoAPI client using the (access_token, sid) session credentials.
    """

    _instruments_loaded = False

    @classmethod
    def _get_client(cls, access_token_json: str) -> NeoAPI:
        """
        Parses the JSON credentials from DB and returns a configured NeoAPI client.
        """
        try:
            token_data = json.loads(access_token_json)
            final_token = token_data.get("access_token")
            sid = token_data.get("sid")
            server_id = token_data.get("serverId") or "1"
        except Exception:
            final_token = access_token_json
            sid = ""
            server_id = "1"

        # Initialize the client without performing interactive login
        client = NeoAPI(environment="prod")
        client.configuration.edit_token = final_token
        client.configuration.edit_sid = sid
        client.configuration.serverId = server_id

        # Trigger instrument manager load asynchronously in the background
        if not cls._instruments_loaded:
            cls._instruments_loaded = True
            asyncio.create_task(KotakNeoInstrumentManager.ensure_instruments())

        return client

    @classmethod
    async def fetch_funds(cls, client_id: str, access_token: str) -> Dict[str, Any]:
        """
        Retrieves funds/limits balance from Kotak Neo API.
        """
        try:
            client = cls._get_client(access_token)
            # Run blocking API call in thread pool to avoid blocking async event loop
            res_data = await asyncio.to_thread(client.limits, segment="ALL", exchange="ALL", product="ALL")

            # Check structure of limits response
            # Expected response: {"stat": "Ok", "data": [{"payInAmt": "...", "collateralVal": "...", "marginAvail": "..."}]}
            if isinstance(res_data, dict) and res_data.get("stat") == "Ok" and "data" in res_data:
                limits_list = res_data["data"]
                if limits_list and len(limits_list) > 0:
                    limit_item = limits_list[0]
                    # Fields: collateralVal (collateral), marginAvail (available), utilised (utilised)
                    cash = float(limit_item.get("payInAmt") or limit_item.get("cashBalance") or 0.0)
                    collateral = float(limit_item.get("collateralVal") or limit_item.get("collateralAmount") or 0.0)
                    utilised = float(limit_item.get("marginUsed") or limit_item.get("utilizedAmount") or 0.0)
                    available = float(limit_item.get("marginAvail") or limit_item.get("availableBalance") or 0.0)

                    return {
                        "broker": "KOTAKNEO",
                        "client_id": client_id,
                        "cash": cash,
                        "collateral": collateral,
                        "utilised": utilised,
                        "available": available,
                    }
            else:
                logger.error(f"[KOTAKNEO_SERVICE] limits API failed or returned unexpected structure: {res_data}")

        except Exception as e:
            logger.error(f"[KOTAKNEO_SERVICE] Error calling Kotak Neo Limits API: {e}")

        return {
            "broker": "KOTAKNEO",
            "client_id": client_id,
            "cash": 0.0,
            "collateral": 0.0,
            "utilised": 0.0,
            "available": 0.0,
        }

    @classmethod
    async def fetch_positions(cls, client_id: str, access_token: str) -> List[Dict[str, Any]]:
        """
        Retrieves current active positions from Kotak Neo.
        """
        cache_key = f"positions:KOTAKNEO:{client_id}"
        cached_val = get_gateway_cached_data(cache_key, 5.0)
        if cached_val is not None:
            return cached_val

        try:
            client = cls._get_client(access_token)
            res_data = await asyncio.to_thread(client.positions)

            if isinstance(res_data, dict) and res_data.get("stat") == "Ok" and "data" in res_data:
                positions_list = res_data["data"]
                mapped_positions = []

                for p in positions_list:
                    try:
                        net_qty = int(float(p.get("netQty", 0)))
                        buy_qty = int(float(p.get("buyQty", 0)))
                        sell_qty = int(float(p.get("sellQty", 0)))

                        is_closed = net_qty == 0
                        pos_type = "SELL" if net_qty < 0 else "BUY"
                        if net_qty == 0:
                            pos_type = "SELL" if sell_qty >= buy_qty else "BUY"

                        buy_prc = float(p.get("buyPrc") or p.get("buyAvg") or 0.0)
                        sell_prc = float(p.get("sellPrc") or p.get("sellAvg") or 0.0)
                        avg_price = buy_prc if net_qty >= 0 else sell_prc

                        pnl = float(p.get("pl", 0.0))
                        realized_pnl = float(p.get("rPL", 0.0))
                        unrealized_pnl = float(p.get("urPL", pnl))

                        # Map segments and product type
                        product = str(p.get("prd", "MIS")).upper()
                        product_mapped = "INTRADAY" if product == "MIS" else "MARGIN"

                        trading_symbol = str(p.get("tsym", ""))
                        exch_seg = str(p.get("exSeg", "nse_cm")).upper()
                        exchange = "NSE"
                        if "BSE" in exch_seg:
                            exchange = "BSE"
                        elif "MCX" in exch_seg:
                            exchange = "MCX"

                        mapped_positions.append({
                            "symbol": trading_symbol,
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
                            "security_id": str(p.get("tok", "")),
                            "buy_qty": buy_qty,
                            "sell_qty": sell_qty,
                            "buy_avg": buy_prc,
                            "sell_avg": sell_prc,
                            "product": product_mapped,
                        })
                    except Exception as parse_err:
                        logger.error(f"[KOTAKNEO_SERVICE] Error parsing position: {parse_err}")
                        continue

                set_gateway_cached_data(cache_key, mapped_positions)
                return mapped_positions
            else:
                logger.error(f"[KOTAKNEO_SERVICE] positions API failed or returned error: {res_data}")

        except Exception as e:
            logger.error(f"[KOTAKNEO_SERVICE] Error calling Kotak Neo positions: {e}")

        return []

    @classmethod
    async def fetch_holdings(cls, client_id: str, access_token: str) -> List[Dict[str, Any]]:
        """
        Retrieves current equity holdings from Kotak Neo.
        """
        cache_key = f"holdings:KOTAKNEO:{client_id}"
        cached_val = get_gateway_cached_data(cache_key, 60.0)
        if cached_val is not None:
            return cached_val

        try:
            client = cls._get_client(access_token)
            res_data = await asyncio.to_thread(client.holdings)

            if isinstance(res_data, dict) and res_data.get("stat") == "Ok" and "data" in res_data:
                holdings_list = res_data["data"]
                mapped_holdings = []

                for h in holdings_list:
                    try:
                        qty = int(float(h.get("hldQty") or h.get("qty", 0)))
                        avg_price = float(h.get("avgPrc") or h.get("avgPrice", 0.0))
                        ltp = float(h.get("ltp", avg_price))
                        pnl = float(h.get("pnl", 0.0))

                        trading_symbol = str(h.get("tsym", ""))
                        exch_seg = str(h.get("exSeg", "nse_cm")).upper()
                        exchange = "NSE"
                        if "BSE" in exch_seg:
                            exchange = "BSE"

                        mapped_holdings.append({
                            "symbol": trading_symbol,
                            "exchange": exchange,
                            "qty": qty,
                            "avg_price": avg_price,
                            "current_price": ltp,
                            "pnl": pnl,
                            "current_value": qty * ltp,
                            "investment_value": qty * avg_price,
                            "security_id": str(h.get("tok", "")),
                        })
                    except Exception as parse_err:
                        logger.error(f"[KOTAKNEO_SERVICE] Error parsing holding: {parse_err}")
                        continue

                set_gateway_cached_data(cache_key, mapped_holdings)
                return mapped_holdings
            else:
                logger.error(f"[KOTAKNEO_SERVICE] holdings API failed or returned error: {res_data}")

        except Exception as e:
            logger.error(f"[KOTAKNEO_SERVICE] Error calling Kotak Neo holdings: {e}")

        return []

    @classmethod
    async def fetch_orders(cls, client_id: str, access_token: str) -> List[Dict[str, Any]]:
        """
        Retrieves the order book from Kotak Neo.
        """
        cache_key = f"orders:KOTAKNEO:{client_id}"
        cached_val = get_gateway_cached_data(cache_key, 3.0)
        if cached_val is not None:
            return cached_val

        try:
            client = cls._get_client(access_token)
            res_data = await asyncio.to_thread(client.order_report)

            if isinstance(res_data, dict) and res_data.get("stat") == "Ok" and "data" in res_data:
                orders_list = res_data["data"]
                mapped_orders = []

                for o in orders_list:
                    try:
                        order_id = str(o.get("nOrdNo", ""))
                        status = str(o.get("ordSt", "PENDING")).upper()

                        # Map statuses to standard values: REJECTED, CANCELLED, FILLED, PENDING
                        status_mapped = "PENDING"
                        if status in ["COMPLETE", "TRADED"]:
                            status_mapped = "FILLED"
                        elif status in ["REJECTED", "REJ"]:
                            status_mapped = "REJECTED"
                        elif status in ["CANCELLED", "CANCELED", "CAN"]:
                            status_mapped = "CANCELLED"

                        qty = int(float(o.get("qty", 0)))
                        price = float(o.get("prc", 0.0))
                        trigger_price = float(o.get("trgPrc", 0.0))
                        avg_price = float(o.get("avgPrc", price))

                        trading_symbol = str(o.get("tsym", ""))
                        exch_seg = str(o.get("exSeg", "nse_cm")).upper()
                        exchange = "NSE"
                        if "BSE" in exch_seg:
                            exchange = "BSE"

                        transaction_type = "BUY" if str(o.get("trnsTp", "B")).upper() == "B" else "SELL"
                        product = str(o.get("prd", "MIS")).upper()
                        product_mapped = "INTRADAY" if product == "MIS" else "MARGIN"

                        # Check timestamp format: "YYYY-MM-DD HH:MM:SS" or similar
                        order_time = str(o.get("ordDtTm", ""))

                        mapped_orders.append({
                            "order_id": order_id,
                            "symbol": trading_symbol,
                            "exchange": exchange,
                            "type": transaction_type,
                            "qty": qty,
                            "price": price,
                            "trigger_price": trigger_price,
                            "avg_price": avg_price,
                            "status": status_mapped,
                            "product": product_mapped,
                            "timestamp": order_time,
                            "message": str(o.get("rejRsn", "")),
                            "security_id": str(o.get("tok", "")),
                        })
                    except Exception as parse_err:
                        logger.error(f"[KOTAKNEO_SERVICE] Error parsing order: {parse_err}")
                        continue

                set_gateway_cached_data(cache_key, mapped_orders)
                return mapped_orders
            else:
                logger.error(f"[KOTAKNEO_SERVICE] order_report API failed: {res_data}")

        except Exception as e:
            logger.error(f"[KOTAKNEO_SERVICE] Error calling Kotak Neo order_report: {e}")

        return []

    @classmethod
    async def execute_order(cls, client_id: str, access_token: str, order_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Executes (places) a new order on Kotak Neo.
        """
        try:
            client = cls._get_client(access_token)

            # Resolve scrip token
            exchange_segment = str(order_data.get("exchange", "NSE")).lower()
            if exchange_segment == "nse":
                # Check if it's option or stock
                trading_symbol = order_data.get("symbol", "")
                is_option = any(term in trading_symbol for term in [" CE", " PE"])
                exchange_segment = "nse_fo" if is_option else "nse_cm"
            elif exchange_segment == "bse":
                exchange_segment = "bse_cm"

            scrip_token = KotakNeoInstrumentManager.resolve_kotakneo_token(
                exchange_segment, order_data.get("symbol", "")
            )

            if not scrip_token:
                logger.error(f"[KOTAKNEO_SERVICE] Could not resolve token for symbol: {order_data.get('symbol')}")
                return {"success": False, "message": "Failed to resolve instrument token."}

            # Map parameters
            # SDK maps values internally via settings maps, e.g. "NSE" -> "nse_cm", "BUY" -> "B"
            trans_type = "B" if order_data.get("transaction_type", "BUY").upper() in ["BUY", "B"] else "S"
            order_type_raw = order_data.get("order_type", "LIMIT").upper()
            order_type = "L" if order_type_raw == "LIMIT" else "MKT"
            if order_type_raw == "SL":
                order_type = "SL"
            elif order_type_raw == "SL-M":
                order_type = "SL-M"

            product_raw = order_data.get("product_type", "INTRADAY").upper()
            product = "MIS" if product_raw == "INTRADAY" else "NRML"

            qty = str(int(order_data.get("quantity", 1)))
            price = str(float(order_data.get("price", 0.0)))
            trigger_price = str(float(order_data.get("trigger_price", 0.0)))

            logger.info(
                f"[KOTAKNEO_SERVICE] Placing order: symbol={order_data.get('symbol')}, token={scrip_token}, "
                f"type={trans_type}, qty={qty}, price={price}, product={product}"
            )

            # Place order via SDK
            res_data = await asyncio.to_thread(
                client.place_order,
                exchange_segment=exchange_segment,
                product=product,
                price=price,
                order_type=order_type,
                quantity=qty,
                validity="DAY",
                trading_symbol=order_data.get("symbol", ""),
                transaction_type=trans_type,
                scrip_token=scrip_token,
                trigger_price=trigger_price,
            )

            # Expected response structure: {"stat": "Ok", "data": {"nOrdNo": "..."}}
            if isinstance(res_data, dict) and res_data.get("stat") == "Ok" and "data" in res_data:
                order_no = res_data["data"].get("nOrdNo")
                return {
                    "success": True,
                    "order_id": str(order_no),
                    "message": "Order placed successfully.",
                }
            else:
                err_msg = res_data.get("Error Message") or res_data.get("errMsg") or str(res_data)
                logger.error(f"[KOTAKNEO_SERVICE] order placement failed: {res_data}")
                return {"success": False, "message": f"Kotak Neo error: {err_msg}"}

        except Exception as e:
            logger.error(f"[KOTAKNEO_SERVICE] Error executing order: {e}")
            return {"success": False, "message": f"Exception: {str(e)}"}

    @classmethod
    async def cancel_order(cls, client_id: str, access_token: str, order_id: str) -> Dict[str, Any]:
        """
        Cancels a pending order on Kotak Neo.
        """
        try:
            client = cls._get_client(access_token)
            res_data = await asyncio.to_thread(client.cancel_order, order_id=order_id)

            if isinstance(res_data, dict) and res_data.get("stat") == "Ok":
                return {"success": True, "message": "Order cancelled successfully."}
            else:
                err_msg = res_data.get("Error Message") or res_data.get("errMsg") or str(res_data)
                logger.error(f"[KOTAKNEO_SERVICE] order cancel failed: {res_data}")
                return {"success": False, "message": f"Kotak Neo error: {err_msg}"}

        except Exception as e:
            logger.error(f"[KOTAKNEO_SERVICE] Error cancelling order: {e}")
            return {"success": False, "message": f"Exception: {str(e)}"}

    @classmethod
    async def exit_all_positions(cls, client_id: str, access_token: str) -> Dict[str, Any]:
        """
        Exits all open positions and cancels all pending orders.
        """
        try:
            # 1. Fetch and cancel all pending orders
            orders = await cls.fetch_orders(client_id, access_token)
            pending_orders = [o for o in orders if o["status"] == "PENDING"]
            for o in pending_orders:
                await cls.cancel_order(client_id, access_token, o["order_id"])

            # 2. Fetch and close all open positions
            positions = await cls.fetch_positions(client_id, access_token)
            open_positions = [p for p in positions if not p["is_closed"]]

            for p in open_positions:
                # Place counter order to close position
                close_direction = "SELL" if p["type"] == "BUY" else "BUY"
                close_order = {
                    "symbol": p["symbol"],
                    "exchange": p["exchange"],
                    "transaction_type": close_direction,
                    "quantity": abs(p["qty"]),
                    "order_type": "MARKET",
                    "product_type": p["product"],
                }
                await cls.execute_order(client_id, access_token, close_order)

            return {"success": True, "message": "Successfully exited all Kotak Neo positions."}

        except Exception as e:
            logger.error(f"[KOTAKNEO_SERVICE] Error exiting all positions: {e}")
            return {"success": False, "message": f"Exception: {str(e)}"}
