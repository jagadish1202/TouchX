from app.api import deps
from typing import Dict, List, Any
import random
import httpx
import os
import json
import time
from app.core.http_client import HttpClient

# Lightweight in-memory gateway cache for live broker API responses to bypass rate limits
BROKER_GATEWAY_CACHE = {}
DHAN_SECURITY_ID_CACHE = {}


def get_gateway_cached_data(key: str, ttl_seconds: float):
    now = time.time()
    if key in BROKER_GATEWAY_CACHE:
        entry = BROKER_GATEWAY_CACHE[key]
        if now - entry["timestamp"] < ttl_seconds:
            return entry["data"]
    return None


def set_gateway_cached_data(key: str, data: Any):
    BROKER_GATEWAY_CACHE[key] = {"timestamp": time.time(), "data": data}


class BrokerGatewayException(Exception):
    def __init__(self, message: str, status_code: int = 400):
        self.message = message
        self.status_code = status_code
        super().__init__(self.message)


class BrokerGateway:
    """
    Gateway Adapter Pattern resolving executions to distinct broker API targets.
    Enforces standardized returns for Zerodha, Upstox, and Dhan.
    """

    # Class-level mock database to track positions and holdings dynamically per broker client
    _mock_positions: Dict[str, List[Dict[str, Any]]] = {}
    _mock_holdings: Dict[str, List[Dict[str, Any]]] = {}

    STATE_FILE = os.path.join(
        os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
        ".mock_trading_state.json",
    )

    @classmethod
    def clear_cache(cls, client_id: str):
        global BROKER_GATEWAY_CACHE
        keys_to_delete = [k for k in BROKER_GATEWAY_CACHE.keys() if client_id in k]
        for k in keys_to_delete:
            if k in BROKER_GATEWAY_CACHE:
                del BROKER_GATEWAY_CACHE[k]
        print(f"[BROKER_GATEWAY] Invalidated cache keys for client: {client_id}")

    @classmethod
    def _load_state(cls):
        try:
            if os.path.exists(cls.STATE_FILE):
                with open(cls.STATE_FILE, "r") as f:
                    data = json.load(f)
                    cls._mock_positions = data.get("positions", {})
                    cls._mock_holdings = data.get("holdings", {})
            else:
                cls._mock_positions = {}
                cls._mock_holdings = {}
        except Exception as e:
            print(f"[BROKER_GATEWAY] Error loading persistent mock state: {e}")
            cls._mock_positions = {}
            cls._mock_holdings = {}

    @classmethod
    def _save_state(cls):
        try:
            with open(cls.STATE_FILE, "w") as f:
                json.dump(
                    {"positions": cls._mock_positions, "holdings": cls._mock_holdings},
                    f,
                    indent=4,
                )
        except Exception as e:
            print(f"[BROKER_GATEWAY] Error saving persistent mock state: {e}")

    @staticmethod
    async def validate_session(
        broker_name: str, client_id: str, access_token: str
    ) -> bool:
        # Connect to broker and verify token integrity
        is_valid = not (
            not access_token or len(access_token) < 10 or "mock" in access_token.lower()
        )
        print(
            f"[BROKER_GATEWAY] Session validation for {broker_name}:{client_id} - Token: {'Present' if access_token else 'None'}, Valid: {is_valid}"
        )
        return is_valid

    @staticmethod
    async def fetch_funds(
        broker_name: str, client_id: str, access_token: str
    ) -> Dict[str, Any]:
        """
        Retrieves unified margin and liquidity balances from target broker.
        """
        if not await BrokerGateway.validate_session(
            broker_name, client_id, access_token
        ):
            return {
                "broker": broker_name,
                "client_id": client_id,
                "cash": 0.0,
                "collateral": 0.0,
                "utilised": 0.0,
                "available": 0.0,
            }

        # Real Dhan API integration
        if (
            broker_name.upper() == "DHAN"
            and access_token
            and "mock" not in access_token.lower()
            and len(access_token) >= 10
        ):
            cache_key = f"funds:{broker_name}:{client_id}"
            cached_val = get_gateway_cached_data(cache_key, 3.0)
            if cached_val:
                print(
                    f"[BROKER_GATEWAY] Returning cached funds for client: {client_id}"
                )
                return cached_val

            try:
                print(
                    f"[BROKER_GATEWAY] Fetching live funds from Dhan for client: {client_id}"
                )
                url = "https://api.dhan.co/v2/fundlimit"
                headers = {
                    "access-token": access_token,
                    "Accept": "application/json",
                    "Content-Type": "application/json",
                }
                client = HttpClient.get_client()
                response = await client.get(url, headers=headers, timeout=10.0)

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
                    return res_payload
                else:
                    print(
                        f"[BROKER_GATEWAY] Dhan fundlimit API returned code {response.status_code}. Token may be expired. Returning zero funds."
                    )
            except Exception as e:
                print(
                    f"[BROKER_GATEWAY] Error calling Dhan fundlimit API: {str(e)}. Returning zero funds."
                )

        # No mock fallback - return zero funds so the UI shows real empty state
        return {
            "broker": broker_name,
            "client_id": client_id,
            "cash": 0.0,
            "collateral": 0.0,
            "utilised": 0.0,
            "available": 0.0,
        }

    @classmethod
    async def fetch_positions(
        cls, broker_name: str, client_id: str, access_token: str
    ) -> List[Dict[str, Any]]:
        """
        Retrieves current active intraday / derivatives positions.
        """
        if not await cls.validate_session(broker_name, client_id, access_token):
            return []

        # Real Dhan API integration
        if (
            broker_name.upper() == "DHAN"
            and access_token
            and "mock" not in access_token.lower()
            and len(access_token) >= 10
        ):
            cache_key = f"positions:{broker_name}:{client_id}"
            cached_val = get_gateway_cached_data(cache_key, 3.0)
            if cached_val is not None:
                print(
                    f"[BROKER_GATEWAY] Returning cached positions for client: {client_id}"
                )
                return cached_val

            try:
                print(
                    f"[BROKER_GATEWAY] Fetching live positions from Dhan for client: {client_id}"
                )
                url = "https://api.dhan.co/v2/positions"
                headers = {
                    "access-token": access_token,
                    "Accept": "application/json",
                    "Content-Type": "application/json",
                }
                client = HttpClient.get_client()
                response = await client.get(url, headers=headers, timeout=10.0)

                if response.status_code == 200:
                    res_data = response.json()
                    dhan_positions = []
                    if isinstance(res_data, list):
                        dhan_positions = res_data
                    elif isinstance(res_data, dict) and "data" in res_data:
                        dhan_positions = res_data["data"]
                    elif isinstance(res_data, dict):
                        dhan_positions = [res_data]

                    # DEBUG WRITE RAW POSITIONS TO FILE
                    try:
                        import json

                        with open("dhan_positions_raw_debug.json", "w") as f:
                            json.dump(res_data, f, indent=4)
                    except Exception as e:
                        print(f"[DEBUG_POSITIONS] Error writing raw debug file: {e}")

                    mapped_positions = []
                    for dp in dhan_positions:
                        exchange_seg_raw = (
                            dp.get("exchangeSegment")
                            or dp.get("exchange_segment")
                            or "NSE_EQ"
                        )
                        exchange = exchange_seg_raw.split("_")[0]

                        # Average Prices
                        buy_avg = dp.get("costPrice") or dp.get("cost_price")
                        if buy_avg is None or float(buy_avg) <= 0.0:
                            buy_avg = (
                                dp.get("buyAvg")
                                or dp.get("buyAvgPrice")
                                or dp.get("buy_avg")
                                or dp.get("buy_avg_price")
                            )
                        sell_avg = (
                            dp.get("sellAvg")
                            or dp.get("sellAvgPrice")
                            or dp.get("sell_avg")
                            or dp.get("sell_avg_price")
                        )

                        buy_avg_f = float(buy_avg or 0.0)
                        sell_avg_f = float(sell_avg or 0.0)

                        # Quantities
                        buy_qty_i = int(dp.get("buyQty") or dp.get("buy_qty") or 0)
                        sell_qty_i = int(dp.get("sellQty") or dp.get("sell_qty") or 0)

                        net_qty_i = buy_qty_i - sell_qty_i

                        raw_qty = int(dp.get("netQty") or dp.get("net_qty") or 0)

                        # Closed / Open flag
                        is_closed = raw_qty == 0

                        # Position Type
                        position_type = "SELL" if sell_qty_i >= buy_qty_i else "BUY"

                        # Average Entry Price
                        avg_p = buy_avg_f if position_type == "BUY" else sell_avg_f

                        if avg_p <= 0:
                            avg_p = buy_avg_f or sell_avg_f or 100.0

                        # Closed Quantity
                        closed_qty = min(buy_qty_i, sell_qty_i)

                        # Extraction of the Dhan multiplier
                        multiplier = int(dp.get("multiplier") or 1)
                        if "FNO" in exchange_seg_raw or "EQ" in exchange_seg_raw:
                            multiplier = 1

                        # LTP (lastPrice) back-calculation if not provided directly
                        last_p = float(
                            dp.get("lastPrice") or dp.get("last_price") or 0.0
                        )
                        if last_p <= 0.0:
                            raw_unrealized_pnl = float(
                                dp.get("unrealizedProfit")
                                or dp.get("unrealized_profit")
                                or 0.0
                            )
                            if net_qty_i > 0:
                                last_p = buy_avg_f + (raw_unrealized_pnl / net_qty_i)
                            elif net_qty_i < 0:
                                last_p = sell_avg_f - (
                                    raw_unrealized_pnl / abs(net_qty_i)
                                )
                            else:
                                last_p = avg_p

                        # Compute realized/unrealized P&L directly from buy_avg/sell_avg to align perfectly with Dhan UI
                        realized_pnl = 0.0
                        if closed_qty > 0 and buy_avg_f > 0 and sell_avg_f > 0:
                            realized_pnl = (
                                (sell_avg_f - buy_avg_f) * closed_qty * multiplier
                            )

                        unrealized_pnl = 0.0
                        if net_qty_i > 0 and buy_avg_f > 0:
                            unrealized_pnl = (
                                (last_p - buy_avg_f) * net_qty_i * multiplier
                            )
                        elif net_qty_i < 0 and sell_avg_f > 0:
                            unrealized_pnl = (
                                (sell_avg_f - last_p) * abs(net_qty_i) * multiplier
                            )

                        # Total MTM / P&L
                        pnl = realized_pnl + unrealized_pnl
                        day_pnl = pnl

                        # Final Standardized Mapping
                        mapped_positions.append(
                            {
                                "symbol": dp.get("tradingSymbol")
                                or dp.get("trading_symbol")
                                or "",
                                "exchange": exchange,
                                "type": position_type,
                                "qty": raw_qty,
                                "is_closed": is_closed,
                                "avg_price": float(avg_p),
                                "current_price": float(last_p),
                                "pnl": float(pnl),
                                "day_pnl": float(day_pnl),
                                "realized_pnl": float(realized_pnl),
                                "unrealized_pnl": float(unrealized_pnl),
                                "multiplier": multiplier,
                                "security_id": str(
                                    dp.get("securityId") or dp.get("security_id") or ""
                                ),
                                "buy_qty": buy_qty_i,
                                "sell_qty": sell_qty_i,
                                "buy_avg": float(buy_avg_f),
                                "sell_avg": float(sell_avg_f),
                                "product": dp.get("productType")
                                or dp.get("product_type")
                                or "MARGIN",
                            }
                        )
                    print(
                        f"[BROKER_GATEWAY] Successfully loaded {len(mapped_positions)} live positions from Dhan"
                    )
                    set_gateway_cached_data(cache_key, mapped_positions)
                    return mapped_positions
                else:
                    print(
                        f"[BROKER_GATEWAY] Dhan positions API returned code {response.status_code}. Token may be expired. Returning empty positions."
                    )
                    return []
            except Exception as e:
                print(
                    f"[BROKER_GATEWAY] Error calling Dhan positions API: {str(e)}. Returning empty positions."
                )
                return []

        key = f"{broker_name}:{client_id}"
        cls._load_state()
        if key not in cls._mock_positions:
            # Initialize with default mock positions
            cls._mock_positions[key] = []
            cls._save_state()

        # Simulating real-time price fluctuations for mock/sandbox positions!
        import random

        for p in cls._mock_positions.get(key, []):
            avg_price = p.get("avg_price", 100.0)
            current_price = p.get("current_price", avg_price)

            # Fluctuate the price slightly around its current value (e.g. ±0.5% max per poll)
            fluctuation = random.uniform(-0.005, 0.005) * current_price
            new_price = max(1.0, current_price + fluctuation)

            # Keep it within ±10% of the avg_price to avoid wild drift
            if new_price > avg_price * 1.1:
                new_price = avg_price * 1.1
            elif new_price < avg_price * 0.9:
                new_price = avg_price * 0.9

            p["current_price"] = round(new_price, 2)

            # Calculate realized / unrealized pnl based on buy/sell avg and quantity
            buy_qty = p.get("buy_qty", p["qty"] if p["type"] == "BUY" else 0)
            sell_qty = p.get("sell_qty", p["qty"] if p["type"] == "SELL" else 0)
            buy_avg = p.get("buy_avg", avg_price if p["type"] == "BUY" else 0.0)
            sell_avg = p.get("sell_avg", avg_price if p["type"] == "SELL" else 0.0)

            net_qty = buy_qty - sell_qty
            closed_qty = min(buy_qty, sell_qty)

            # Realized PNL
            multiplier = p.get("multiplier", 1)
            realized_pnl = 0.0
            if closed_qty > 0 and buy_avg > 0 and sell_avg > 0:
                realized_pnl = (sell_avg - buy_avg) * closed_qty * multiplier

            # Unrealized PNL
            unrealized_pnl = 0.0
            if net_qty > 0:
                unrealized_pnl = (new_price - buy_avg) * net_qty * multiplier
            elif net_qty < 0:
                unrealized_pnl = (sell_avg - new_price) * abs(net_qty) * multiplier

            p["realized_pnl"] = round(realized_pnl, 2)
            p["unrealized_pnl"] = round(unrealized_pnl, 2)
            p["pnl"] = round(realized_pnl + unrealized_pnl, 2)

        cls._save_state()
        return cls._mock_positions[key]

    @classmethod
    async def fetch_holdings(
        cls, broker_name: str, client_id: str, access_token: str
    ) -> List[Dict[str, Any]]:
        """
        Retrieves current equity investment holdings.
        """
        if not await cls.validate_session(broker_name, client_id, access_token):
            return []

        # Real Dhan API integration
        if (
            broker_name.upper() == "DHAN"
            and access_token
            and "mock" not in access_token.lower()
            and len(access_token) >= 10
        ):
            cache_key = f"holdings:{broker_name}:{client_id}"
            cached_val = get_gateway_cached_data(cache_key, 5.0)
            if cached_val is not None:
                print(
                    f"[BROKER_GATEWAY] Returning cached holdings for client: {client_id}"
                )
                return cached_val

            try:
                print(
                    f"[BROKER_GATEWAY] Fetching live holdings from Dhan for client: {client_id}"
                )
                url = "https://api.dhan.co/v2/holdings"
                headers = {
                    "access-token": access_token,
                    "Accept": "application/json",
                    "Content-Type": "application/json",
                }
                client = HttpClient.get_client()
                response = await client.get(url, headers=headers, timeout=10.0)

                if response.status_code == 200:
                    res_data = response.json()
                    dhan_holdings = []
                    if isinstance(res_data, list):
                        dhan_holdings = res_data
                    elif isinstance(res_data, dict) and "data" in res_data:
                        dhan_holdings = res_data["data"]

                    mapped_holdings = []
                    for dh in dhan_holdings:
                        exchange = dh.get("exchangeSegment", "NSE").split("_")[0]
                        qty = int(dh.get("totalQty", 0))
                        if qty > 0:
                            mapped_holdings.append(
                                {
                                    "symbol": dh.get("tradingSymbol", ""),
                                    "exchange": exchange,
                                    "qty": qty,
                                    "avg_price": float(dh.get("avgCostPrice", 100.0)),
                                    "current_price": float(dh.get("lastPrice", 100.0)),
                                    "pnl": float(dh.get("pnl", 0.0)),
                                }
                            )
                    print(
                        f"[BROKER_GATEWAY] Successfully loaded {len(mapped_holdings)} live holdings from Dhan"
                    )
                    set_gateway_cached_data(cache_key, mapped_holdings)
                    return mapped_holdings
                else:
                    print(
                        f"[BROKER_GATEWAY] Dhan holdings API returned code {response.status_code}. Token may be expired. Returning empty holdings."
                    )
                    return []
            except Exception as e:
                print(
                    f"[BROKER_GATEWAY] Error calling Dhan holdings API: {str(e)}. Returning empty holdings."
                )
                return []

        key = f"{broker_name}:{client_id}"
        cls._load_state()
        if key not in cls._mock_holdings:
            cls._mock_holdings[key] = []
            cls._save_state()
        return cls._mock_holdings[key]

    @classmethod
    def exit_all_mock_positions(cls, broker_name: str, client_id: str):
        """
        Exits all mock positions for the given broker account.
        """
        key = f"{broker_name}:{client_id}"
        cls._load_state()
        cls._mock_positions[key] = []
        cls._save_state()

    @classmethod
    def exit_single_mock_position(cls, broker_name: str, client_id: str, symbol: str):
        """
        Exits a specific mock position by symbol.
        """
        key = f"{broker_name}:{client_id}"
        cls._load_state()
        if key in cls._mock_positions:
            cls._mock_positions[key] = [
                p for p in cls._mock_positions[key] if p["symbol"] != symbol
            ]
            cls._save_state()

    @staticmethod
    def map_symbol_to_dhan_info(symbol: str):
        symbol_upper = symbol.upper().replace(" ", "").replace("-", "")
        if "SENSEX" in symbol_upper:
            return 51, "IDX_I"
        elif "BANKEX" in symbol_upper:
            return 52, "IDX_I"
        elif "BANKNIFTY" in symbol_upper:
            return 25, "IDX_I"
        elif "FINNIFTY" in symbol_upper:
            return 27, "IDX_I"
        elif "MIDCPNIFTY" in symbol_upper:
            return 28, "IDX_I"
        elif "NIFTY" in symbol_upper:
            return 13, "IDX_I"
        else:
            return 13, "IDX_I"

    @classmethod
    async def resolve_dhan_security_id(
        cls, symbol: str, access_token: str, client_id: str
    ) -> str:
        """
        Resolves a trading symbol (stock or option) to its Dhan security_id.
        """
        symbol_upper = symbol.upper().strip()

        # 1. Warm In-memory Cache Lookup (Sub-millisecond Hot Path)
        if symbol_upper in DHAN_SECURITY_ID_CACHE:
            print(
                f"[BROKER_GATEWAY] Resolved security ID {DHAN_SECURITY_ID_CACHE[symbol_upper]} from warm in-memory cache for symbol {symbol_upper}"
            )
            return str(DHAN_SECURITY_ID_CACHE[symbol_upper])

        # Try database cache lookup first to avoid network requests
        try:
            from app.db.session import async_session_maker
            from app.db.models import DhanInstrument
            from sqlalchemy import select

            async with async_session_maker() as session:
                query = (
                    select(DhanInstrument.security_id)
                    .filter(DhanInstrument.trading_symbol == symbol_upper)
                    .limit(1)
                )
                result = await session.execute(query)
                sec_id = result.scalar_one_or_none()
                if sec_id:
                    print(
                        f"[BROKER_GATEWAY] Resolved security ID {sec_id} from database for symbol {symbol_upper}"
                    )
                    DHAN_SECURITY_ID_CACHE[symbol_upper] = str(sec_id)
                    return str(sec_id)
        except Exception as e:
            print(
                f"[BROKER_GATEWAY] Database resolve security_id lookup failed for {symbol_upper}: {e}"
            )

        # Check if it's an option (e.g. "NIFTY 22400 CE" or "BANKNIFTY 48000 PE")
        is_option = " CE" in symbol_upper or " PE" in symbol_upper

        if is_option:
            parts = symbol_upper.split()
            # typically parts like ["NIFTY", "22400", "CE"]
            if len(parts) >= 3:
                underlying = parts[0]
                strike_str = parts[1]
                option_type = parts[2].lower()  # ce or pe

                try:
                    # 1. Fetch expiry dates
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
                    client = HttpClient.get_client()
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
                            expiry = exp_data["data"][0]  # get nearest expiry

                            # 2. Fetch Option Chain
                            url_oc = "https://api.dhan.co/v2/optionchain"
                            payload_oc = {
                                "UnderlyingScrip": scrip_id,
                                "UnderlyingSeg": segment,
                                "Expiry": expiry,
                            }
                            client = HttpClient.get_client()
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

                                    # Find matching strike price
                                    target_strike = float(strike_str)
                                    for strike_key, strike_data in dhan_oc.items():
                                        if abs(float(strike_key) - target_strike) < 0.1:
                                            opt_data = strike_data.get(option_type, {})
                                            sec_id = opt_data.get(
                                                "security_id"
                                            ) or opt_data.get("securityId")
                                            if sec_id:
                                                DHAN_SECURITY_ID_CACHE[symbol_upper] = (
                                                    str(sec_id)
                                                )
                                                return str(sec_id)
                except Exception as e:
                    print(f"[BROKER_GATEWAY] Error resolving option security_id: {e}")

        # If it's a popular stock, use a lookup dictionary or fallback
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

        # Clean symbol to match key
        clean_symbol = symbol_upper.replace(" ", "").replace("-", "")
        if clean_symbol in stock_dict:
            sec_id = stock_dict[clean_symbol]
            DHAN_SECURITY_ID_CACHE[symbol_upper] = str(sec_id)
            return sec_id

        if clean_symbol.isdigit():
            DHAN_SECURITY_ID_CACHE[symbol_upper] = clean_symbol
            return clean_symbol

        DHAN_SECURITY_ID_CACHE[symbol_upper] = "1333"
        return "1333"  # Default fallback HDFC Bank

    @classmethod
    async def fetch_orders(
        cls, broker_name: str, client_id: str, access_token: str
    ) -> List[Dict[str, Any]]:
        """
        Retrieves live orders from the broker.
        """
        if not await cls.validate_session(broker_name, client_id, access_token):
            return []

        # Real Dhan API integration
        if (
            broker_name.upper() == "DHAN"
            and access_token
            and "mock" not in access_token.lower()
            and len(access_token) >= 10
        ):
            cache_key = f"orders:{broker_name}:{client_id}"
            cached_val = get_gateway_cached_data(cache_key, 3.0)
            if cached_val is not None:
                print(
                    f"[BROKER_GATEWAY] Returning cached orders for client: {client_id}"
                )
                return cached_val

            try:
                print(
                    f"[BROKER_GATEWAY] Fetching live orders from Dhan for client: {client_id}"
                )
                url = "https://api.dhan.co/v2/orders"
                headers = {
                    "access-token": access_token,
                    "Accept": "application/json",
                    "Content-Type": "application/json",
                }
                client = HttpClient.get_client()
                response = await client.get(url, headers=headers, timeout=10.0)

                if response.status_code == 200:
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
                        elif status_dhan in [
                            "CANCELLED",
                            "CANCELLED_BY_SYSTEM",
                            "EXPIRED",
                        ]:
                            status_mapped = "CANCELLED"
                        elif status_dhan in ["REJECTED", "REJECTED_BY_EXCHANGE"]:
                            status_mapped = "REJECTED"
                        else:
                            status_mapped = "PENDING"

                        create_time = do.get("createTime", "")
                        time_str = ""
                        if create_time:
                            try:
                                from datetime import datetime

                                if "T" in create_time:
                                    dt = datetime.fromisoformat(
                                        create_time.replace("Z", "")
                                    )
                                else:
                                    dt = datetime.strptime(
                                        create_time, "%Y-%m-%d %H:%M:%S"
                                    )
                                time_str = dt.strftime("%I:%M:%S %p")
                            except Exception:
                                time_str = create_time
                        if not time_str:
                            from datetime import datetime

                            time_str = datetime.now().strftime("%I:%M:%S %p")

                        mapped_orders.append(
                            {
                                "id": str(do.get("orderId", "")),
                                "symbol": do.get("tradingSymbol", ""),
                                "exchange": exchange,
                                "product": "MARGIN",
                                "type": do.get("transactionType", "BUY"),
                                "qty": int(do.get("quantity", 0)),
                                "price": float(do.get("price", 0.0)),
                                "status": status_mapped,
                                "time": time_str,
                            }
                        )
                    print(
                        f"[BROKER_GATEWAY] Successfully loaded {len(mapped_orders)} live orders from Dhan"
                    )
                    set_gateway_cached_data(cache_key, mapped_orders)
                    return mapped_orders
                else:
                    print(
                        f"[BROKER_GATEWAY] Dhan orders API returned code {response.status_code}. Using fallback."
                    )
            except Exception as e:
                print(
                    f"[BROKER_GATEWAY] Error calling Dhan orders API: {str(e)}. Using fallback."
                )
        return []

    @classmethod
    async def execute_order(
        cls,
        broker_name: str,
        client_id: str,
        access_token: str,
        order_data: Dict[str, Any],
    ) -> Dict[str, Any]:
        """
        Routes purchase/sell orders to target stock broker APIs.
        """
        qty = int(order_data.get("quantity", 0))
        price = float(order_data.get("price", 0.0))
        symbol = order_data.get("trading_symbol", "")
        tx_type = order_data.get("transaction_type", "BUY").upper()
        exchange = order_data.get("exchange", "NSE").upper()
        order_type = order_data.get("order_type", "MARKET").upper()
        trigger_price = float(order_data.get("trigger_price", 0.0))

        if qty <= 0:
            raise BrokerGatewayException(
                "Order execution failed: Quantity must be greater than 0."
            )

        # Invalidate positions/orders cache for this client so subsequent poll fetches fresh data immediately
        cls.clear_cache(client_id)

        # Real Dhan API integration
        if (
            broker_name.upper() == "DHAN"
            and access_token
            and "mock" not in access_token.lower()
            and len(access_token) >= 10
        ):
            try:
                print(
                    f"[BROKER_GATEWAY] Placing live order via Dhan API for client: {client_id}"
                )
                sec_id = await cls.resolve_dhan_security_id(
                    symbol, access_token, client_id
                )

                is_option = " CE" in symbol.upper() or " PE" in symbol.upper()
                if exchange == "NSE":
                    exchange_seg = "NSE_FNO" if is_option else "NSE_EQ"
                elif exchange == "BSE":
                    exchange_seg = "BSE_FNO" if is_option else "BSE_EQ"
                elif exchange == "MCX":
                    exchange_seg = "MCX_FO"
                else:
                    exchange_seg = "NSE_EQ"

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
                    "productType": "MARGIN",
                    "orderType": order_type,
                    "validity": "DAY",
                    "securityId": sec_id,
                    "quantity": qty,
                }

                if order_type in ["LIMIT", "STOP_LIMIT", "SL"]:
                    payload["price"] = price
                if order_type in ["STOP_MARKET", "STOP_LIMIT", "SL", "SL-M"]:
                    payload["triggerPrice"] = trigger_price

                print(f"[BROKER_GATEWAY] Dhan order payload: {json.dumps(payload)}")

                client = HttpClient.get_client()
                response = await client.post(
                    url, headers=headers, json=payload, timeout=10.0
                )

                if response.status_code in [200, 201]:
                    res_data = response.json()
                    print(f"[BROKER_GATEWAY] Dhan order response: {res_data}")
                    order_status = res_data.get("orderStatus", "SUBMITTED")
                    if order_status in ["TRADED", "PART_TRADED"]:
                        order_status = "COMPLETE"
                    elif order_status in ["CANCELLED", "EXPIRED"]:
                        order_status = "CANCELLED"
                    elif order_status == "REJECTED":
                        order_status = "REJECTED"

                    return {
                        "success": True,
                        "broker": "DHAN",
                        "client_id": client_id,
                        "broker_order_id": str(res_data.get("orderId", "")),
                        "status": order_status,
                        "message": res_data.get(
                            "remarks", "Order placed successfully via Dhan API."
                        ),
                    }
                else:
                    error_msg = f"Dhan order placement failed: {response.status_code} - {response.text}"
                    print(f"[BROKER_GATEWAY] {error_msg}")
                    raise BrokerGatewayException(error_msg)
            except Exception as e:
                if isinstance(e, BrokerGatewayException):
                    raise e
                error_msg = f"Error during Dhan order placement: {str(e)}"
                print(f"[BROKER_GATEWAY] {error_msg}")
                raise BrokerGatewayException(error_msg)

        # Simulate standard API order ID replies (Mock Sandbox mode)
        broker_order_id = f"BO-{random.randint(100000, 999999)}"

        # In live mock mode, update the mock positions list dynamically
        key = f"{broker_name}:{client_id}"
        cls._load_state()
        if key not in cls._mock_positions:
            await cls.fetch_positions(broker_name, client_id, access_token)
            cls._load_state()

        existing = None
        for p in cls._mock_positions.get(key, []):
            if p["symbol"] == symbol and p["type"] == tx_type:
                existing = p
                break

        if existing:
            total_qty = existing["qty"] + qty
            avg_price = (
                (existing["avg_price"] * existing["qty"]) + (price * qty)
            ) / total_qty
            existing["qty"] = total_qty
            existing["avg_price"] = avg_price
            existing["current_price"] = price
            if tx_type == "BUY":
                existing["buy_qty"] = existing.get("buy_qty", 0) + qty
                existing["buy_avg"] = (
                    (existing.get("buy_avg", 0.0) * (existing.get("buy_qty", 0) - qty))
                    + (price * qty)
                ) / existing["buy_qty"]
            else:
                existing["sell_qty"] = existing.get("sell_qty", 0) + qty
                existing["sell_avg"] = (
                    (
                        existing.get("sell_avg", 0.0)
                        * (existing.get("sell_qty", 0) - qty)
                    )
                    + (price * qty)
                ) / existing["sell_qty"]
        else:
            cls._mock_positions.setdefault(key, []).append(
                {
                    "symbol": symbol,
                    "exchange": exchange,
                    "type": tx_type,
                    "qty": qty,
                    "avg_price": price if price > 0 else 100.0,
                    "current_price": price if price > 0 else 100.0,
                    "pnl": 0.0,
                    "realized_pnl": 0.0,
                    "unrealized_pnl": 0.0,
                    "buy_qty": qty if tx_type == "BUY" else 0,
                    "sell_qty": qty if tx_type == "SELL" else 0,
                    "buy_avg": price if tx_type == "BUY" else 0.0,
                    "sell_avg": price if tx_type == "SELL" else 0.0,
                    "product": "MARGIN",
                }
            )
        cls._save_state()

        return {
            "success": True,
            "broker": broker_name,
            "client_id": client_id,
            "broker_order_id": broker_order_id,
            "status": "COMPLETE" if order_type == "MARKET" else "SUBMITTED",
            "message": "Order successfully routed and accepted by exchange gateway.",
        }


DefinitionName = "Broker Gateway Adapter"
