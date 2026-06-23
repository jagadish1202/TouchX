import os
import csv
import logging
import asyncio
import re
from datetime import datetime, timedelta
from app.core.http_client import HttpClient

logger = logging.getLogger("app.services.zerodha_instruments")


class ZerodhaInstrumentManager:
    _instruments_by_symbol = {}  # trading_symbol -> info dict
    _instruments_by_token = {}   # instrument_token_str -> info dict
    _options_map = {}            # (name, strike, option_type) -> list of dicts with expiry, token, lot_size
    _is_loaded = False
    _is_loading = False

    @classmethod
    async def ensure_instruments(cls):
        """
        Ensures the Zerodha instruments are downloaded and loaded in memory.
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
            local_csv_path = os.path.join(data_dir, "zerodha-instruments.csv")

            should_download = True
            if os.path.exists(local_csv_path):
                file_age = datetime.now() - datetime.fromtimestamp(os.path.getmtime(local_csv_path))
                if file_age < timedelta(hours=24):
                    should_download = False
                    logger.info("[ZERODHA_INSTRUMENTS] Local instruments cache is fresh.")

            if should_download:
                logger.info("[ZERODHA_INSTRUMENTS] Downloading instruments from Kite API...")
                url = "https://api.kite.trade/instruments"
                client = HttpClient.get_client(force_ipv6=False)
                response = await client.get(url, timeout=60.0)
                if response.status_code == 200:
                    with open(local_csv_path, "wb") as f:
                        f.write(response.content)
                    logger.info("[ZERODHA_INSTRUMENTS] Instruments CSV downloaded successfully.")
                else:
                    logger.error(f"[ZERODHA_INSTRUMENTS] Failed to download Zerodha instruments: {response.status_code}")
                    if not os.path.exists(local_csv_path):
                        cls._is_loading = False
                        return

            # Load in memory asynchronously
            await asyncio.to_thread(cls._load_csv_sync, local_csv_path)
            cls._is_loaded = True
        except Exception as e:
            logger.error(f"[ZERODHA_INSTRUMENTS] Error loading Zerodha instruments: {e}")
        finally:
            cls._is_loading = False

    @classmethod
    def _load_csv_sync(cls, csv_path: str):
        logger.info("[ZERODHA_INSTRUMENTS] Loading instruments into memory...")
        symbol_map = {}
        token_map = {}
        options_map = {}
        with open(csv_path, "r", encoding="utf-8", errors="ignore") as f:
            reader = csv.reader(f)
            try:
                headers = next(reader)
            except StopIteration:
                return

            header_map = {h.strip(): idx for idx, h in enumerate(headers)}
            
            token_idx = header_map.get("instrument_token", 0)
            symbol_idx = header_map.get("tradingsymbol", 2)
            name_idx = header_map.get("name", 3)
            lot_size_idx = header_map.get("lot_size", 8)
            expiry_idx = header_map.get("expiry", 5)
            strike_idx = header_map.get("strike", 6)
            exchange_idx = header_map.get("exchange", 11)
            inst_type_idx = header_map.get("instrument_type", 9)

            for row in reader:
                if not row or len(row) <= max(token_idx, symbol_idx, exchange_idx):
                    continue
                try:
                    token = row[token_idx].strip()
                    symbol = row[symbol_idx].strip().upper()
                    name = row[name_idx].strip().upper()
                    lot_size = int(float(row[lot_size_idx].strip() or 1))
                    expiry = row[expiry_idx].strip()
                    strike = float(row[strike_idx].strip() or 0)
                    exchange = row[exchange_idx].strip().upper()
                    inst_type = row[inst_type_idx].strip().upper() if inst_type_idx < len(row) else ""

                    info = {
                        "instrument_token": token,
                        "tradingsymbol": symbol,
                        "name": name,
                        "lot_size": lot_size,
                        "expiry": expiry,
                        "strike": strike,
                        "exchange": exchange,
                        "instrument_type": inst_type,
                    }
                    symbol_map[symbol] = info
                    token_map[token] = info

                    # Index option contracts
                    if strike > 0 and (inst_type in ["CE", "PE"] or symbol.endswith("CE") or symbol.endswith("PE")):
                        opt_type = "CE" if (inst_type == "CE" or symbol.endswith("CE")) else "PE"
                        # Use name if present (e.g. NIFTY), otherwise parse from trading symbol prefix
                        opt_name = name if name else symbol.split("2")[0]
                        opt_name = opt_name.strip().upper()
                        
                        # Handle SENSEX and BANKEX aliases
                        if opt_name == "BSXOPT" or opt_name.startswith("SENSEX"):
                            opt_name = "SENSEX"
                        elif opt_name == "BKXOPT" or opt_name.startswith("BANKEX"):
                            opt_name = "BANKEX"

                        key = (opt_name, strike, opt_type)
                        if key not in options_map:
                            options_map[key] = []
                        options_map[key].append({
                            "expiry": expiry,
                            "instrument_token": token,
                            "lot_size": lot_size,
                            "tradingsymbol": symbol
                        })
                except Exception:
                    continue

        # Sort options list per key by expiry date ascending
        for key in options_map:
            options_map[key].sort(key=lambda x: x["expiry"] if x["expiry"] else "9999-12-31")

        cls._instruments_by_symbol = symbol_map
        cls._instruments_by_token = token_map
        cls._options_map = options_map
        logger.info(f"[ZERODHA_INSTRUMENTS] Loaded {len(symbol_map)} instruments and indexed {len(options_map)} option series in memory.")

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
        underlyings = ["BANKNIFTY", "FINNIFTY", "MIDCPNIFTY", "NIFTY", "SENSEX", "BANKEX", "CRUDEOIL", "GOLD"]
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
                ce_pe_idx = parts.index(option_type)
                if ce_pe_idx > 0:
                    strike_str = "".join(c for c in parts[ce_pe_idx - 1] if c.isdigit() or c == ".")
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
    def _get_active_commodity_future(cls, symbol_upper: str) -> dict:
        """Find the nearest-expiry FUT contract for a commodity symbol from the in-memory cache."""
        from datetime import datetime
        today_str = datetime.now().strftime("%Y-%m-%d")
        candidates = []
        for inst in cls._instruments_by_symbol.values():
            if (inst.get("name") == symbol_upper
                    and inst.get("instrument_type") == "FUT"
                    and inst.get("exchange") in ("NCO", "MCX")
                    and inst.get("expiry", "") >= today_str):
                candidates.append(inst)
        if candidates:
            candidates.sort(key=lambda x: x.get("expiry", "9999-12-31"))
            return candidates[0]
        return None

    @classmethod
    async def resolve_symbol_to_token_and_lot(cls, symbol: str, expiry_date_str: str = None) -> tuple:
        """
        Resolves a trading symbol to (instrument_token, lot_size, trading_symbol).
        If it's an option, matches by parsed components and optional expiry.
        """
        # 0. Handle known indices statically since they are not in the tradable instruments CSV
        symbol_upper = symbol.upper().strip()
        index_map = {
            "NIFTY": ("256265", 65, "NIFTY 50"),
            "BANKNIFTY": ("260105", 30, "NIFTY BANK"),
            "FINNIFTY": ("257801", 60, "NIFTY FIN SERVICE"),
            "MIDCPNIFTY": ("288009", 120, "NIFTY MID SELECT"),
            "SENSEX": ("265", 20, "SENSEX"),
            "BANKEX": ("274441", 30, "BANKEX"),
        }
        if symbol_upper in index_map:
            return index_map[symbol_upper]

        # 0b. Handle MCX commodity underlying symbols dynamically
        # Resolve to active near-month future contract from NCO/MCX exchange
        if symbol_upper in ("CRUDEOIL", "GOLD"):
            await cls.ensure_instruments()
            active_future = cls._get_active_commodity_future(symbol_upper)
            if active_future:
                return active_future["instrument_token"], active_future["lot_size"], active_future["tradingsymbol"]

        await cls.ensure_instruments()
        
        # 1. Try exact symbol lookup
        inst = cls._instruments_by_symbol.get(symbol_upper)
        if inst:
            return inst["instrument_token"], inst["lot_size"], inst["tradingsymbol"]

        # 2. Try parsing components (options path)
        comp = cls.parse_symbol_components(symbol)
        underlying = comp.get("underlying")
        strike = comp.get("strike")
        option_type = comp.get("option_type")

        if underlying and strike is not None and option_type:
            key = (underlying, strike, option_type)
            candidates = cls._options_map.get(key)
            if candidates:
                if expiry_date_str:
                    # Find candidate with matching expiry
                    # Format comparison: compare prefix/strip spaces or normalize
                    clean_expiry = expiry_date_str.strip()
                    for cand in candidates:
                        if cand["expiry"] == clean_expiry or cand["expiry"].replace("-", "") == clean_expiry.replace("-", ""):
                            return cand["instrument_token"], cand["lot_size"], cand["tradingsymbol"]
                
                # Default to nearest expiry if not matched/provided
                nearest = candidates[0]
                return nearest["instrument_token"], nearest["lot_size"], nearest["tradingsymbol"]

        return None, 1, symbol

    @classmethod
    async def resolve_to_kite_instrument(cls, symbol: str, exchange: str = None, security_id: str = None) -> str:
        """
        Converts an internal symbol to Kite's exchange:tradingsymbol format.
        e.g. "NIFTY" -> "NSE:NIFTY 50", "INFY" -> "NSE:INFY", option symbol -> "NFO:NIFTY2560625200CE"
        """
        await cls.ensure_instruments()
        symbol_upper = symbol.upper().strip()

        # Handle known indices — Kite uses special naming
        index_kite_map = {
            "NIFTY": "NSE:NIFTY 50",
            "BANKNIFTY": "NSE:NIFTY BANK",
            "FINNIFTY": "NSE:NIFTY FIN SERVICE",
            "MIDCPNIFTY": "NSE:NIFTY MID SELECT",
            "SENSEX": "BSE:SENSEX",
            "BANKEX": "BSE:BANKEX",
        }
        if symbol_upper in index_kite_map:
            return index_kite_map[symbol_upper]

        # Try exact symbol lookup from loaded instruments
        inst = cls._instruments_by_symbol.get(symbol_upper)
        if inst:
            kite_exchange = inst.get("exchange", "NSE")
            return f"{kite_exchange}:{inst['tradingsymbol']}"

        # Try resolving via token/lot resolver (handles options)
        token, _, resolved_symbol = await cls.resolve_symbol_to_token_and_lot(symbol)
        if resolved_symbol and resolved_symbol != symbol:
            inst2 = cls._instruments_by_symbol.get(resolved_symbol.upper().strip())
            if inst2:
                return f"{inst2.get('exchange', 'NSE')}:{inst2['tradingsymbol']}"

        # Fallback: construct from exchange param
        is_fno = ("CE" in symbol_upper or "PE" in symbol_upper or "FUT" in symbol_upper)
        ex = (exchange or "NSE").upper()
        if ex == "NSE":
            kite_ex = "NFO" if is_fno else "NSE"
        elif ex == "BSE":
            kite_ex = "BFO" if is_fno else "BSE"
        elif ex == "MCX":
            kite_ex = "MCX"
        else:
            kite_ex = ex
        return f"{kite_ex}:{symbol_upper}"

    @classmethod
    async def get_expiries_for_underlying(cls, underlying_symbol: str) -> list:
        """
        Returns sorted list of unique expiry date strings (YYYY-MM-DD) for an underlying.
        Scans the loaded options_map for matching entries.
        """
        await cls.ensure_instruments()
        symbol_upper = underlying_symbol.upper().strip()

        # Handle aliases
        alias_map = {
            "NIFTY 50": "NIFTY",
            "NIFTY BANK": "BANKNIFTY",
            "NIFTY FIN SERVICE": "FINNIFTY",
            "NIFTY MID SELECT": "MIDCPNIFTY",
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
        """
        Returns all option contracts for an underlying + expiry from the loaded instruments.
        Returns list of dicts: [{strike, option_type, instrument_token, lot_size, tradingsymbol}, ...]
        """
        await cls.ensure_instruments()
        symbol_upper = underlying_symbol.upper().strip()

        alias_map = {
            "NIFTY 50": "NIFTY",
            "NIFTY BANK": "BANKNIFTY",
            "NIFTY FIN SERVICE": "FINNIFTY",
            "NIFTY MID SELECT": "MIDCPNIFTY",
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
                            "instrument_token": cand["instrument_token"],
                            "lot_size": cand["lot_size"],
                            "tradingsymbol": cand["tradingsymbol"],
                        })
        return results
