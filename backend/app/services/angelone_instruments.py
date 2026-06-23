import os
import json
import logging
import asyncio
import re
from datetime import datetime, timedelta
from app.core.http_client import HttpClient

logger = logging.getLogger("app.services.angelone_instruments")


class AngelOneInstrumentManager:
    _instruments_by_symbol = {}  # trading_symbol -> info dict
    _instruments_by_token = {}   # token_str -> info dict
    _options_map = {}            # (name, strike, option_type) -> list of dicts with expiry, token, lot_size
    _is_loaded = False
    _is_loading = False

    @classmethod
    async def ensure_instruments(cls):
        """
        Ensures the AngelOne instruments are downloaded and loaded in memory.
        """
        if cls._is_loaded:
            return

        while cls._is_loading:
            await asyncio.sleep(0.5)
            if cls._is_loaded:
                return

        cls._is_loading = True
        try:
            data_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
            os.makedirs(data_dir, exist_ok=True)
            local_json_path = os.path.join(data_dir, "angelone-instruments.json")

            should_download = True
            if os.path.exists(local_json_path):
                file_age = datetime.now() - datetime.fromtimestamp(os.path.getmtime(local_json_path))
                if file_age < timedelta(hours=24) and os.path.getsize(local_json_path) > 1024 * 1024:
                    should_download = False
                    logger.info("[ANGELONE_INSTRUMENTS] Local instruments cache is fresh.")

            if should_download:
                logger.info("[ANGELONE_INSTRUMENTS] Downloading scrip master from AngelOne...")
                url = "https://margincalculator.angelbroking.com/OpenAPI_File/files/OpenAPIScripMaster.json"
                client = HttpClient.get_client(force_ipv6=False)
                response = await client.get(url, timeout=90.0)
                if response.status_code == 200:
                    with open(local_json_path, "wb") as f:
                        f.write(response.content)
                    logger.info("[ANGELONE_INSTRUMENTS] Instruments JSON downloaded successfully.")
                else:
                    logger.error(f"[ANGELONE_INSTRUMENTS] Failed to download scrip master: {response.status_code}")
                    if not os.path.exists(local_json_path) or os.path.getsize(local_json_path) < 1024:
                        cls._is_loading = False
                        return

            # Load in memory asynchronously using thread pool to avoid blocking the event loop
            await asyncio.to_thread(cls._load_json_sync, local_json_path)
            cls._is_loaded = True
        except Exception as e:
            logger.error(f"[ANGELONE_INSTRUMENTS] Error loading AngelOne instruments: {e}")
        finally:
            cls._is_loading = False

    @classmethod
    def _load_json_sync(cls, json_path: str):
        logger.info("[ANGELONE_INSTRUMENTS] Parsing JSON into memory structures...")
        symbol_map = {}
        token_map = {}
        options_map = {}

        try:
            with open(json_path, "r", encoding="utf-8", errors="ignore") as f:
                data = json.load(f)
        except Exception as e:
            logger.error(f"[ANGELONE_INSTRUMENTS] Failed to read JSON file: {e}")
            return

        def parse_raw_expiry(raw_str: str) -> str:
            if not raw_str:
                return ""
            raw_str = raw_str.strip().upper()
            for fmt in ("%d%b%Y", "%d-%b-%Y", "%Y-%m-%d"):
                try:
                    return datetime.strptime(raw_str, fmt).strftime("%Y-%m-%d")
                except ValueError:
                    continue
            return raw_str

        for item in data:
            try:
                token = item.get("token", "").strip()
                if not token:
                    continue

                symbol = item.get("symbol", "").strip().upper()
                name = item.get("name", "").strip().upper()
                lotsize = int(float(item.get("lotsize", "1") or 1))
                expiry = parse_raw_expiry(item.get("expiry", ""))
                strike = float(item.get("strike", "0") or 0.0)
                exch_seg = item.get("exch_seg", "").strip().upper()
                instrumenttype = item.get("instrumenttype", "").strip().upper()

                info = {
                    "token": token,
                    "symbol": symbol,
                    "name": name,
                    "lotsize": lotsize,
                    "expiry": expiry,
                    "strike": strike,
                    "exch_seg": exch_seg,
                    "instrumenttype": instrumenttype,
                }

                # Map exact trading symbol
                symbol_map[symbol] = info
                token_map[token] = info

                # Index options/futures contracts under name/strike
                is_option = instrumenttype in ("OPTIDX", "OPTSTK") or symbol.endswith("CE") or symbol.endswith("PE")
                if is_option and strike > 0:
                    strike = strike / 100.0
                    option_type = "CE" if symbol.endswith("CE") else "PE"
                    key = (name, strike, option_type)
                    if key not in options_map:
                        options_map[key] = []
                    options_map[key].append({
                        "expiry": expiry,
                        "token": token,
                        "lotsize": lotsize,
                        "symbol": symbol,
                        "exch_seg": exch_seg,
                    })

            except Exception:
                continue

        # Sort options series by expiry ascending
        for key in options_map:
            options_map[key].sort(key=lambda x: x["expiry"] if x["expiry"] else "9999-12-31")

        cls._instruments_by_symbol = symbol_map
        cls._instruments_by_token = token_map
        cls._options_map = options_map
        logger.info(f"[ANGELONE_INSTRUMENTS] Loaded {len(symbol_map)} symbols and indexed {len(options_map)} options series.")

    @classmethod
    def parse_symbol_components(cls, symbol_str: str) -> dict:
        if not symbol_str:
            return {}
        upper = symbol_str.upper().strip()

        # 1. Detect option type
        option_type = None
        if upper.endswith("CE") or " CE " in upper or "-CE" in upper or " CE" in upper:
            option_type = "CE"
        elif upper.endswith("PE") or " PE " in upper or "-PE" in upper or " PE" in upper:
            option_type = "PE"

        # 2. Extract underlying index/stock
        underlying = None
        underlyings = ["BANKNIFTY", "FINNIFTY", "MIDCPNIFTY", "NIFTY", "SENSEX", "BANKEX"]
        for u in underlyings:
            if u in upper:
                underlying = u
                break
        if not underlying:
            parts = re.split(r"[- ]", upper)
            underlying = parts[0]

        # 3. Extract strike price
        strike = None
        if option_type:
            parts = upper.replace("-", " ").split()
            try:
                idx = parts.index(option_type)
                if idx > 0:
                    strike_str = "".join(c for c in parts[idx - 1] if c.isdigit() or c == ".")
                    if strike_str:
                        strike = float(strike_str)
            except ValueError:
                pass

            if strike is None:
                numbers = re.findall(r"\d+(?:\.\d+)?", upper)
                if numbers:
                    for num_str in reversed(numbers):
                        num = float(num_str)
                        if num >= 100:
                            strike = num
                            break

        return {
            "underlying": underlying,
            "option_type": option_type,
            "strike": strike
        }

    @classmethod
    async def get_instrument_by_symbol(cls, symbol: str) -> dict:
        await cls.ensure_instruments()
        return cls._instruments_by_symbol.get(symbol.upper().strip())

    @classmethod
    async def get_instrument_by_token(cls, token: str) -> dict:
        await cls.ensure_instruments()
        return cls._instruments_by_token.get(str(token).strip())

    @classmethod
    async def resolve_symbol_to_token_and_lot(cls, symbol: str, expiry_date_str: str = None) -> tuple:
        """
        Resolves trading symbol to (token, lot_size, resolved_symbol, exch_seg).
        """
        symbol_upper = symbol.upper().strip()
        
        # Statically map known indices
        index_map = {
            "NIFTY": ("99926000", 1, "Nifty 50", "NSE"),
            "NIFTY50": ("99926000", 1, "Nifty 50", "NSE"),
            "BANKNIFTY": ("99926009", 1, "Nifty Bank", "NSE"),
            "NIFTYBANK": ("99926009", 1, "Nifty Bank", "NSE"),
            "FINNIFTY": ("99926037", 1, "Nifty Fin Service", "NSE"),
            "NIFTYFINSERVICE": ("99926037", 1, "Nifty Fin Service", "NSE"),
            "MIDCPNIFTY": ("99926074", 1, "Nifty Mid Select", "NSE"),
            "NIFTYMIDSELECT": ("99926074", 1, "Nifty Mid Select", "NSE"),
            "SENSEX": ("99919000", 1, "SENSEX", "BSE"),
            "BANKEX": ("99919012", 1, "BANKEX", "BSE"),
        }

        if symbol_upper in index_map:
            return index_map[symbol_upper]

        await cls.ensure_instruments()
        
        # Resolve commodity futures dynamically (CRUDEOIL, GOLD)
        if symbol_upper in ["CRUDEOIL", "GOLD"]:
            today_str = datetime.now().strftime("%Y-%m-%d")
            candidates = []
            for inst_info in cls._instruments_by_symbol.values():
                if inst_info.get("name") == symbol_upper and inst_info.get("exch_seg") == "MCX":
                    inst_type = inst_info.get("instrumenttype", "")
                    if "FUT" in inst_type and inst_info.get("expiry") >= today_str:
                        candidates.append(inst_info)
            if candidates:
                candidates.sort(key=lambda x: x["expiry"])
                near_month = candidates[0]
                return near_month["token"], near_month["lotsize"], near_month["symbol"], near_month["exch_seg"]

        # 1. Direct match lookup
        inst = cls._instruments_by_symbol.get(symbol_upper)
        if inst:
            return inst["token"], inst["lotsize"], inst["symbol"], inst["exch_seg"]

        # 2. Parse option contract components
        comp = cls.parse_symbol_components(symbol)
        underlying = comp.get("underlying")
        strike = comp.get("strike")
        option_type = comp.get("option_type")

        if underlying and strike is not None and option_type:
            # Handle standard aliases
            alias_map = {
                "NIFTY50": "NIFTY",
                "NIFTYBANK": "BANKNIFTY",
                "NIFTYFINSERVICE": "FINNIFTY",
                "NIFTYMIDSELECT": "MIDCPNIFTY",
            }
            underlying = alias_map.get(underlying, underlying)

            key = (underlying, strike, option_type)
            candidates = cls._options_map.get(key)
            if candidates:
                if expiry_date_str:
                    clean_expiry = expiry_date_str.strip().replace("-", "")
                    for cand in candidates:
                        if cand["expiry"].replace("-", "") == clean_expiry:
                            return cand["token"], cand["lotsize"], cand["symbol"], cand["exch_seg"]

                # Default to nearest expiry candidate
                nearest = candidates[0]
                return nearest["token"], nearest["lotsize"], nearest["symbol"], nearest["exch_seg"]

        return None, 1, symbol, "NSE"

    @classmethod
    async def get_expiries_for_underlying(cls, underlying_symbol: str) -> list:
        await cls.ensure_instruments()
        symbol_upper = underlying_symbol.upper().strip()

        alias_map = {
            "NIFTY 50": "NIFTY",
            "NIFTY BANK": "BANKNIFTY",
            "NIFTY FIN SERVICE": "FINNIFTY",
            "NIFTY MID SELECT": "MIDCPNIFTY",
            "NIFTY50": "NIFTY",
            "NIFTYBANK": "BANKNIFTY",
        }
        symbol_upper = alias_map.get(symbol_upper, symbol_upper)

        from datetime import datetime, timezone, timedelta
        ist_offset = timezone(timedelta(hours=5, minutes=30))
        today_ist = datetime.now(timezone.utc).astimezone(ist_offset).date()

        expiries = set()
        for (name, strike, opt_type), candidates in cls._options_map.items():
            if name == symbol_upper:
                for cand in candidates:
                    exp_str = cand.get("expiry")
                    if exp_str:
                        try:
                            dt = datetime.strptime(exp_str.split(" ")[0], "%Y-%m-%d").date()
                            if dt >= today_ist:
                                expiries.add(exp_str)
                        except Exception:
                            expiries.add(exp_str)

        return sorted(list(expiries))

    @classmethod
    async def get_option_chain_data(cls, underlying_symbol: str, expiry_date: str) -> list:
        await cls.ensure_instruments()
        symbol_upper = underlying_symbol.upper().strip()

        alias_map = {
            "NIFTY 50": "NIFTY",
            "NIFTY BANK": "BANKNIFTY",
            "NIFTY FIN SERVICE": "FINNIFTY",
            "NIFTY MID SELECT": "MIDCPNIFTY",
            "NIFTY50": "NIFTY",
            "NIFTYBANK": "BANKNIFTY",
        }
        symbol_upper = alias_map.get(symbol_upper, symbol_upper)

        results = []
        for (name, strike, opt_type), candidates in cls._options_map.items():
            if name == symbol_upper:
                for cand in candidates:
                    if cand.get("expiry") == expiry_date:
                        results.append({
                            "strike": strike,
                            "option_type": opt_type,
                            "token": cand["token"],
                            "lotsize": cand["lotsize"],
                            "symbol": cand["symbol"],
                            "exch_seg": cand["exch_seg"]
                        })
        return results
