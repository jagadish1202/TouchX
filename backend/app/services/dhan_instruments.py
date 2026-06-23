import os
import csv
import httpx
import asyncio
from datetime import datetime, timedelta
from sqlalchemy import select, delete, insert
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.session import engine, get_db
from app.db.models import DhanInstrument
from app.core.http_client import HttpClient

# Dynamic fallback list for standard indexes and popular equities to guarantee sub-millisecond lookups
LOT_SIZE_FALLBACKS = {
    "NIFTY": 65,
    "BANKNIFTY": 30,
    "FINNIFTY": 60,
    "MIDCPNIFTY": 120,
    "SENSEX": 20,
    "BANKEX": 30,
    "RELIANCE": 250,
    "TCS": 175,
    "HDFCBANK": 550,
    "INFY": 400,
    "ICICIBANK": 700,
    "SBIN": 750,
    "BHARTIARTL": 950,
    "ITC": 1600,
    "AXISBANK": 625,
    "LT": 300,
    "TATASTEEL": 5500,
    "WIPRO": 1500,
    "KOTAKBANK": 400,
    "MARUTI": 50,
    "CRUDEOIL": 100,
    "GOLD": 100
}

EXCHANGE_MAPPINGS = {
    "NSE": ["NSE", "NSE_EQ", "NSE_FNO"],
    "BSE": ["BSE", "BSE_EQ", "BSE_FNO"],
    "MCX": ["MCX", "MCX_FO", "MCX_COMM"]
}

class DhanInstrumentManager:
    _is_syncing = False
    _sync_completed = False
    _cached_equities = {}
    ACTIVE_COMMODITY_FUTURES = {
        "CRUDEOIL": {"security_id": "444", "trading_symbol": "CRUDEOIL Near FUT", "expiry_date": None},
        "GOLD": {"security_id": "445", "trading_symbol": "GOLD Near FUT", "expiry_date": None}
    }

    @staticmethod
    def get_fallback_lot_size(symbol: str) -> int:
        symbol_upper = symbol.upper().replace(" ", "").replace("-", "")
        # Try exact matching
        if symbol_upper in LOT_SIZE_FALLBACKS:
            return LOT_SIZE_FALLBACKS[symbol_upper]
        
        # Check if index symbol is inside option symbol (e.g. NIFTY 22400 CE -> NIFTY)
        # Sort keys by length in descending order to avoid prefix/substring collisions (e.g. "NIFTY" matching "BANKNIFTY")
        sorted_keys = sorted(LOT_SIZE_FALLBACKS.keys(), key=len, reverse=True)
        for key in sorted_keys:
            if key in symbol_upper:
                return LOT_SIZE_FALLBACKS[key]
        return 1  # Default fallback lot size

    @classmethod
    async def sync_instruments_background(cls):
        """Asynchronously synchronizes Dhan instruments master in the background."""
        if cls._is_syncing:
            return
        cls._is_syncing = True
        
        try:
            print("[DHAN_INSTRUMENTS] Starting dynamic scrip master synchronization in background...")
            url = "https://images.dhan.co/api-data/api-scrip-master.csv"
            
            # Check local file cache status
            data_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
            os.makedirs(data_dir, exist_ok=True)
            local_csv_path = os.path.join(data_dir, "api-scrip-master.csv")
            
            should_download = True
            if os.path.exists(local_csv_path):
                mtime = datetime.fromtimestamp(os.path.getmtime(local_csv_path))
                if mtime.date() == datetime.now().date():
                    should_download = False
                    print("[DHAN_INSTRUMENTS] Local scrip master cache is fresh (modified today).")
            
            # Check if database is already populated
            from sqlalchemy import func
            db_count = 0
            mcx_count = 0
            opt_count = 0
            try:
                from app.db.session import async_session_maker
                async with async_session_maker() as session:
                    count_query = select(func.count()).select_from(DhanInstrument)
                    res = await session.execute(count_query)
                    db_count = res.scalar() or 0
                    
                    mcx_query = select(func.count()).select_from(DhanInstrument).filter(DhanInstrument.exchange.in_(EXCHANGE_MAPPINGS["MCX"]))
                    res_mcx = await session.execute(mcx_query)
                    mcx_count = res_mcx.scalar() or 0

                    # Check if NIFTY option contracts exist
                    nifty_opt_query = select(func.count()).select_from(DhanInstrument).filter(
                        DhanInstrument.symbol_name == "NIFTY",
                        DhanInstrument.trading_symbol.like("%-%")
                    )
                    res_nifty_opt = await session.execute(nifty_opt_query)
                    nifty_opt_count = res_nifty_opt.scalar() or 0

                    # Check if SENSEX option contracts exist
                    sensex_opt_query = select(func.count()).select_from(DhanInstrument).filter(
                        DhanInstrument.symbol_name == "SENSEX",
                        DhanInstrument.trading_symbol.like("%-%")
                    )
                    res_sensex_opt = await session.execute(sensex_opt_query)
                    sensex_opt_count = res_sensex_opt.scalar() or 0
                    
                    # Resolve active futures on startup if DB is populated
                    if db_count > 0:
                        await cls.resolve_active_futures(session)
            except Exception as e:
                print(f"[DHAN_INSTRUMENTS] Error checking db count or resolving futures on startup: {e}")

            if db_count > 0 and mcx_count > 0 and nifty_opt_count > 0 and sensex_opt_count > 0 and not should_download:
                print(f"[DHAN_INSTRUMENTS] Database already populated with {db_count} instruments (MCX: {mcx_count}, SENSEX Opt: {sensex_opt_count}) and scrip master cache is fresh. Skipping sync.")
                cls._sync_completed = True
                cls._is_syncing = False
                return
            
            if should_download:
                print(f"[DHAN_INSTRUMENTS] Downloading scrip master from {url}...")
                client = HttpClient.get_client()
                response = await client.get(url, timeout=60.0)
                if response.status_code == 200:
                    with open(local_csv_path, "wb") as f:
                        f.write(response.content)
                    print("[DHAN_INSTRUMENTS] Successfully downloaded and cached scrip master CSV locally.")
                else:
                    print(f"[DHAN_INSTRUMENTS] Failed to download scrip master CSV. Status: {response.status_code}")
                    if db_count > 0:
                        print("[DHAN_INSTRUMENTS] Aborting sync to prevent wiping existing database instruments.")
                        cls._sync_completed = True
                        cls._is_syncing = False
                        return
                    if not os.path.exists(local_csv_path):
                        cls._is_syncing = False
                        return

            # Read and parse CSV inside a separate worker thread to avoid blocking the asyncio event loop
            print("[DHAN_INSTRUMENTS] Parsing cached CSV file asynchronously in a separate thread...")
            instruments_list = await asyncio.to_thread(cls._parse_csv_file_sync, local_csv_path)
            print(f"[DHAN_INSTRUMENTS] Parsed {len(instruments_list)} matching records from scrip master CSV.")
            
            # Fast bulk database upload inside a transaction
            async with engine.begin() as conn:
                print("[DHAN_INSTRUMENTS] Truncating old cached instruments from SQLite/PostgreSQL database...")
                await conn.execute(delete(DhanInstrument))
                
                # Batch inserts of 10,000 rows to ensure zero memory exhaustion
                batch_size = 10000
                print(f"[DHAN_INSTRUMENTS] Bulk inserting {len(instruments_list)} instruments into database...")
                for i in range(0, len(instruments_list), batch_size):
                    batch = instruments_list[i : i + batch_size]
                    await conn.execute(insert(DhanInstrument), batch)
            
            # Resolve active futures after database sync is complete
            try:
                from app.db.session import async_session_maker
                async with async_session_maker() as session:
                    await cls.resolve_active_futures(session)
            except Exception as e:
                print(f"[DHAN_INSTRUMENTS] Error resolving active futures post-sync: {e}")
            
            print("[DHAN_INSTRUMENTS] Scrip master cache synchronization complete!")
            cls._sync_completed = True
        except Exception as e:
            print(f"[DHAN_INSTRUMENTS] Error occurred during CSV background sync: {e}")
        finally:
            cls._is_syncing = False

    @classmethod
    def _parse_csv_file_sync(cls, local_csv_path: str) -> list:
        import csv
        instruments_list = []
        if not os.path.exists(local_csv_path):
            return []
        
        with open(local_csv_path, mode="r", encoding="utf-8", errors="ignore") as f:
            reader = csv.reader(f)
            try:
                headers = next(reader)
            except StopIteration:
                return []
            
            # Case-insensitive headers lookup to resist future Dhan CSV schema modifications
            header_map = {h.upper().strip(): idx for idx, h in enumerate(headers)}
            
            # Safe column indices identification that supports index 0
            def get_col_index(*keys, default=0):
                for k in keys:
                    val = header_map.get(k)
                    if val is not None:
                        return val
                return default

            sec_id_idx = get_col_index("SEM_SMST_SECURITY_ID", "SECURITY_ID", default=0)
            exch_idx = get_col_index("SEM_EXM_EXCH_ID", "EXCH_ID", default=1)
            trading_symbol_idx = get_col_index("SEM_TRADING_SYMBOL", "TRADING_SYMBOL", default=5)
            symbol_name_idx = get_col_index("SM_SYMBOL_NAME", "SYMBOL_NAME", default=7)
            lot_size_idx = get_col_index("SEM_LOT_UNITS", "LOT_SIZE", default=9)
            inst_type_idx = get_col_index("SEM_EXCH_INSTRUMENT_TYPE", "INSTRUMENT_TYPE", default=None)
            expiry_idx = get_col_index("SEM_EXPIRY_DATE", "SM_EXPIRY_DATE", default=None)

            def clean_expiry_date(exp_str: str) -> str:
                if not exp_str:
                    return None
                exp_str = exp_str.strip()
                if len(exp_str) >= 10 and exp_str[4] == '-' and exp_str[7] == '-':
                    return exp_str[:10]

                MONTH_MAP = {
                    "JAN": "01", "FEB": "02", "MAR": "03", "APR": "04",
                    "MAY": "05", "JUN": "06", "JUL": "07", "AUG": "08",
                    "SEP": "09", "OCT": "10", "NOV": "11", "DEC": "12"
                }
                try:
                    parts = exp_str.split("-")
                    if len(parts) == 3:
                        day = parts[0].zfill(2)
                        mon = parts[1].upper()
                        yr = parts[2]
                        if len(yr) == 2:
                            yr = f"20{yr}"
                        month_val = MONTH_MAP.get(mon)
                        if month_val:
                            return f"{yr}-{month_val}-{day}"
                except Exception:
                    pass

                for fmt in ("%d-%b-%y", "%d-%B-%y", "%d-%b-%Y", "%d-%B-%Y", "%d-%m-%Y", "%d-%m-%y"):
                    try:
                        dt = datetime.strptime(exp_str, fmt)
                        return dt.strftime("%Y-%m-%d")
                    except ValueError:
                        continue
                return exp_str

            seen_ids = set()
            for row in reader:
                # Basic length bounds check
                max_required_idx = max(sec_id_idx, exch_idx, trading_symbol_idx, symbol_name_idx, lot_size_idx)
                if not row or len(row) <= max_required_idx:
                    continue
                
                try:
                    trading_symbol = row[trading_symbol_idx].strip()
                    exch = row[exch_idx].strip().upper()
                    sym_name = row[symbol_name_idx].strip().upper()
                    
                    # Extract underlying symbol name from option trading symbol if empty (e.g. "BANKNIFTY-Jun2026-65400-CE" -> "BANKNIFTY")
                    if not sym_name and "-" in trading_symbol:
                        sym_name = trading_symbol.split("-")[0].strip().upper()
                    
                    if sym_name == "BSXOPT":
                        sym_name = "SENSEX"
                    elif sym_name == "BKXOPT":
                        sym_name = "BANKEX"
                    
                    # Only keep relevant records (NSE, BSE, MCX) to avoid massive clutter
                    if exch not in ["NSE", "BSE", "MCX", "MCX_FO", "MCX_COMM", "NSE_FNO", "BSE_FNO"]:
                        continue

                    # Only keep symbols that we actively support in LOT_SIZE_FALLBACKS to optimize DB storage and prevent connection pool exhaustion
                    sym_name_clean = sym_name.strip().upper().replace(" ", "").replace("-", "")
                    if sym_name_clean not in LOT_SIZE_FALLBACKS:
                        continue

                    lot_size = int(float(row[lot_size_idx].strip() or 1))
                    sec_id = row[sec_id_idx].strip()
                    
                    # Prevent duplicate key values for security_id
                    if sec_id in seen_ids:
                        continue
                    seen_ids.add(sec_id)
                    
                    inst_type = row[inst_type_idx].strip() if (inst_type_idx is not None and inst_type_idx < len(row)) else None
                    expiry = row[expiry_idx].strip() if (expiry_idx is not None and expiry_idx < len(row)) else None
                    if expiry:
                        expiry = clean_expiry_date(expiry)
                    
                    instruments_list.append({
                        "security_id": sec_id,
                        "exchange": exch,
                        "trading_symbol": trading_symbol,
                        "symbol_name": sym_name,
                        "lot_size": lot_size,
                        "instrument_type": inst_type,
                        "expiry_date": expiry
                    })
                except Exception:
                    continue
        return instruments_list

    @classmethod
    async def resolve_active_futures(cls, db: AsyncSession):
        """Resolves and caches the security ID of the active near-month future for MCX commodities."""
        today_str = datetime.now().strftime("%Y-%m-%d")
        for symbol in ["CRUDEOIL", "GOLD"]:
            try:
                # Query MCX instruments for this symbol name that are actual futures (FUTCOM)
                # Exclude OPTFUT (options on futures) which also match "%FUT%" pattern
                query = select(DhanInstrument).filter(
                    DhanInstrument.symbol_name == symbol,
                    DhanInstrument.trading_symbol.like(f"{symbol}-%"),
                    DhanInstrument.exchange.in_(EXCHANGE_MAPPINGS["MCX"]),
                    DhanInstrument.instrument_type == "FUTCOM",
                    DhanInstrument.trading_symbol.ilike("%-FUT"),
                    DhanInstrument.expiry_date >= today_str
                ).order_by(DhanInstrument.expiry_date.asc()).limit(1)
                
                result = await db.execute(query)
                inst = result.scalars().first()
                if inst:
                    cls.ACTIVE_COMMODITY_FUTURES[symbol] = {
                        "security_id": inst.security_id,
                        "trading_symbol": inst.trading_symbol,
                        "expiry_date": inst.expiry_date
                    }
                    print(f"[DHAN_INSTRUMENTS] Active future for {symbol}: {inst.trading_symbol} (ID: {inst.security_id})")
                else:
                    cls.ACTIVE_COMMODITY_FUTURES[symbol] = {
                        "security_id": "444" if symbol == "CRUDEOIL" else "445",
                        "trading_symbol": f"{symbol} Near FUT",
                        "expiry_date": None
                    }
            except Exception as e:
                print(f"[DHAN_INSTRUMENTS] Error resolving active future for {symbol}: {e}")
                cls.ACTIVE_COMMODITY_FUTURES[symbol] = {
                    "security_id": "444" if symbol == "CRUDEOIL" else "445",
                    "trading_symbol": f"{symbol} Near FUT",
                    "expiry_date": None
                }

    @classmethod
    async def get_exchanges(cls, db: AsyncSession, model_class = None) -> list:
        """Retrieves active exchanges from cached instruments or default fallbacks."""
        if model_class is None:
            from app.db.models import DhanInstrument
            model_class = DhanInstrument
        try:
            result = await db.execute(select(model_class.exchange).distinct())
            exchanges = [r[0] for r in result.all()]
            # Clean up suffixes like _FNO or _EQ for user UI
            clean_exchanges = sorted(list(set([e.split("_")[0] for e in exchanges if e])))
            return clean_exchanges if clean_exchanges else ["NSE", "BSE", "MCX"]
        except Exception:
            return ["NSE", "BSE", "MCX"]

    @classmethod
    async def get_symbols(cls, db: AsyncSession, exchange: str, model_class = None) -> list:
        """Retrieves available symbols/underlyings for the specified exchange."""
        if model_class is None:
            from app.db.models import DhanInstrument
            model_class = DhanInstrument
        exchange_upper = exchange.upper()
        allowed_exch = EXCHANGE_MAPPINGS.get(exchange_upper, [exchange_upper])
        
        try:
            # Optimize distinct lookup query using index on symbol_name for sub-millisecond response times
            allowed_symbols = list(LOT_SIZE_FALLBACKS.keys())
            result = await db.execute(
                select(model_class.symbol_name)
                .filter(
                    model_class.exchange.in_(allowed_exch),
                    model_class.symbol_name.in_(allowed_symbols)
                )
                .distinct()
            )
            symbols = [r[0] for r in result.all() if r[0]]
            
            # Sort with indexes first
            index_symbols = ["NIFTY", "BANKNIFTY", "FINNIFTY", "MIDCPNIFTY", "SENSEX", "BANKEX"]
            sorted_symbols = []
            for idx in index_symbols:
                if idx in symbols:
                    sorted_symbols.append(idx)
                    symbols.remove(idx)
            
            sorted_symbols.extend(sorted(symbols))
            if not sorted_symbols:
                if exchange_upper == "BSE":
                    return ["SENSEX", "BANKEX"]
                elif exchange_upper == "MCX":
                    return ["CRUDEOIL", "GOLD"]
                return ["NIFTY", "BANKNIFTY", "FINNIFTY"]
            return sorted_symbols
        except Exception:
            if exchange_upper == "BSE":
                return ["SENSEX", "BANKEX"]
            elif exchange_upper == "MCX":
                return ["CRUDEOIL", "GOLD"]
            return ["NIFTY", "BANKNIFTY", "FINNIFTY"]

    @classmethod
    async def get_symbol_info(cls, db: AsyncSession, exchange: str, symbol: str, model_class = None) -> dict:
        """Resolves dynamic lot sizes and security details."""
        if model_class is None:
            from app.db.models import DhanInstrument
            model_class = DhanInstrument
        symbol_upper = symbol.upper().strip()
        exchange_upper = exchange.upper().strip()
        
        # Static index fallback to bypass database if DB is not populated
        INDEX_INFO_FALLBACKS = {
            "NIFTY": {"lot_size": 65, "security_id": "13", "exchange": "NSE"},
            "BANKNIFTY": {"lot_size": 30, "security_id": "25", "exchange": "NSE"},
            "FINNIFTY": {"lot_size": 60, "security_id": "27", "exchange": "NSE"},
            "MIDCPNIFTY": {"lot_size": 120, "security_id": "442", "exchange": "NSE"},
            "SENSEX": {"lot_size": 20, "security_id": "51", "exchange": "BSE"},
            "BANKEX": {"lot_size": 30, "security_id": "69", "exchange": "BSE"},
            "CRUDEOIL": {"lot_size": 100, "security_id": "444", "exchange": "MCX"},
            "GOLD": {"lot_size": 100, "security_id": "445", "exchange": "MCX"},
        }
        
        # Super fast path: Bypass database check for core indices to avoid locks/hangs
        if symbol_upper in INDEX_INFO_FALLBACKS:
            info = INDEX_INFO_FALLBACKS[symbol_upper]
            sec_id = info["security_id"]
            if symbol_upper in ["CRUDEOIL", "GOLD"]:
                cached = cls.ACTIVE_COMMODITY_FUTURES.get(symbol_upper, {})
                sec_id = cached.get("security_id", sec_id)
                if sec_id in ("444", "445"):
                    await cls.resolve_active_futures(db)
                    sec_id = cls.ACTIVE_COMMODITY_FUTURES.get(symbol_upper, {}).get("security_id", sec_id)
            return {
                "symbol": symbol_upper,
                "exchange": exchange_upper,
                "lot_size": info["lot_size"],
                "security_id": sec_id
            }
        
        fallback_lot = cls.get_fallback_lot_size(symbol_upper)
        allowed_exch = EXCHANGE_MAPPINGS.get(exchange_upper, [exchange_upper])
        
        try:
            # Query standard database cache first to get real, up-to-date lot sizes and security IDs
            query = select(model_class).filter(
                model_class.symbol_name == symbol_upper,
                model_class.exchange.in_(allowed_exch)
            ).limit(1)
            
            result = await db.execute(query)
            inst = result.scalars().first()
            
            if inst:
                return {
                    "symbol": symbol_upper,
                    "exchange": exchange_upper,
                    "lot_size": inst.lot_size if inst.lot_size > 0 else fallback_lot,
                    "security_id": inst.security_id
                }
        except Exception as e:
            print(f"[DHAN_INSTRUMENTS] Symbol info database lookup failed for {symbol_upper}: {e}")
            
        # Standard dynamic lookup defaults
        return {
            "symbol": symbol_upper,
            "exchange": exchange_upper,
            "lot_size": fallback_lot,
            "security_id": "13" if "NIFTY" in symbol_upper else "51" if "SENSEX" in symbol_upper else "25"
        }

    @classmethod
    async def get_cached_equities(cls, exchange: str) -> list:
        exch_upper = exchange.upper()
        if exch_upper in cls._cached_equities:
            return cls._cached_equities[exch_upper]
        
        data_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
        csv_path = os.path.join(data_dir, "api-scrip-master.csv")
        if not os.path.exists(csv_path):
            return []
            
        def parse_dhan_equities():
            equities = []
            with open(csv_path, "r", encoding="utf-8", errors="ignore") as f:
                reader = csv.reader(f)
                try:
                    headers = next(reader)
                except StopIteration:
                    return []
                header_map = {h.strip(): idx for idx, h in enumerate(headers)}
                exch_idx = header_map.get("SEM_EXM_EXCH_ID", 0)
                segment_idx = header_map.get("SEM_SEGMENT", 1)
                trading_symbol_idx = header_map.get("SEM_TRADING_SYMBOL", 5)
                inst_type_idx = header_map.get("SEM_EXCH_INSTRUMENT_TYPE", 13)
                expiry_idx = header_map.get("SEM_EXPIRY_DATE", 8)
                
                for row in reader:
                    if not row or len(row) <= max(exch_idx, segment_idx, trading_symbol_idx, inst_type_idx):
                        continue
                    exch = row[exch_idx].strip().upper()
                    segment = row[segment_idx].strip().upper()
                    inst_type = row[inst_type_idx].strip().upper()
                    trading_symbol = row[trading_symbol_idx].strip()
                    expiry = row[expiry_idx].strip()
                    
                    if exch == exch_upper and segment == 'E' and not expiry and inst_type in ('ES', 'ETF'):
                        equities.append(trading_symbol)
            return sorted(list(set(equities)))

        try:
            res = await asyncio.to_thread(parse_dhan_equities)
            cls._cached_equities[exch_upper] = res
            return res
        except Exception as e:
            print(f"[DHAN_INSTRUMENTS] Failed to parse equities from master: {e}")
            return []
