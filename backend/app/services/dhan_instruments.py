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
    "NIFTY": 75,
    "BANKNIFTY": 15,
    "FINNIFTY": 40,
    "MIDCPNIFTY": 75,
    "SENSEX": 10,
    "BANKEX": 15,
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
    "MARUTI": 50
}

EXCHANGE_MAPPINGS = {
    "NSE": ["NSE", "NSE_EQ", "NSE_FNO"],
    "BSE": ["BSE", "BSE_EQ", "BSE_FNO"],
    "MCX": ["MCX", "MCX_FO"]
}

class DhanInstrumentManager:
    _is_syncing = False
    _sync_completed = False

    @staticmethod
    def get_fallback_lot_size(symbol: str) -> int:
        symbol_upper = symbol.upper().replace(" ", "").replace("-", "")
        # Try exact matching
        if symbol_upper in LOT_SIZE_FALLBACKS:
            return LOT_SIZE_FALLBACKS[symbol_upper]
        
        # Check if index symbol is inside option symbol (e.g. NIFTY 22400 CE -> NIFTY)
        for key, val in LOT_SIZE_FALLBACKS.items():
            if key in symbol_upper:
                return val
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
                file_age = datetime.now() - datetime.fromtimestamp(os.path.getmtime(local_csv_path))
                if file_age < timedelta(hours=24):
                    should_download = False
                    print("[DHAN_INSTRUMENTS] Local scrip master cache is fresh (less than 24 hours old).")
            
            # Check if database is already populated
            from sqlalchemy import func
            db_count = 0
            try:
                async with AsyncSession(engine) as session:
                    count_query = select(func.count()).select_from(DhanInstrument)
                    res = await session.execute(count_query)
                    db_count = res.scalar() or 0
            except Exception as e:
                print(f"[DHAN_INSTRUMENTS] Error checking db count: {e}")

            if db_count > 0 and not should_download:
                print(f"[DHAN_INSTRUMENTS] Database already populated with {db_count} instruments and scrip master cache is fresh. Skipping sync.")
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
                        if not os.path.exists(local_csv_path):
                            cls._is_syncing = False
                            return

            # Read and parse CSV inside a separate worker thread to avoid blocking the asyncio event loop
            print("[DHAN_INSTRUMENTS] Parsing cached CSV file asynchronously in a separate thread...")
            instruments_list = await asyncio.to_thread(cls._parse_csv_file_sync, local_csv_path)
            print(f"[DHAN_INSTRUMENTS] Parsed {len(instruments_list)} matching records from scrip master CSV.")
            
            # Fast bulk database upload inside a transaction
            async with engine.begin() as conn:
                print("[DHAN_INSTRUMENTS] Truncating old cached instruments from SQLite/MySQL database...")
                await conn.execute(delete(DhanInstrument))
                
                # Batch inserts of 10,000 rows to ensure zero memory exhaustion
                batch_size = 10000
                print(f"[DHAN_INSTRUMENTS] Bulk inserting {len(instruments_list)} instruments into database...")
                for i in range(0, len(instruments_list), batch_size):
                    batch = instruments_list[i : i + batch_size]
                    await conn.execute(insert(DhanInstrument), batch)
            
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
            
            # Column indices identification
            sec_id_idx = header_map.get("SEM_SMST_SECURITY_ID") or header_map.get("SECURITY_ID") or 0
            exch_idx = header_map.get("SEM_EXM_EXCH_ID") or header_map.get("EXCH_ID") or 1
            trading_symbol_idx = header_map.get("SEM_TRADING_SYMBOL") or header_map.get("TRADING_SYMBOL") or 5
            symbol_name_idx = header_map.get("SM_SYMBOL_NAME") or header_map.get("SYMBOL_NAME") or 7
            lot_size_idx = header_map.get("SEM_LOT_UNITS") or header_map.get("LOT_SIZE") or 9
            inst_type_idx = header_map.get("SEM_EXCH_INSTRUMENT_TYPE") or header_map.get("INSTRUMENT_TYPE")
            expiry_idx = header_map.get("SEM_EXPIRY_DATE") or header_map.get("SM_EXPIRY_DATE")

            for row in reader:
                if not row or len(row) <= max(sec_id_idx, exch_idx, trading_symbol_idx, symbol_name_idx, lot_size_idx):
                    continue
                
                try:
                    trading_symbol = row[trading_symbol_idx].strip()
                    exch = row[exch_idx].strip().upper()
                    sym_name = row[symbol_name_idx].strip().upper()
                    
                    # Only keep relevant records (NSE, BSE, MCX) to avoid massive clutter
                    if exch not in ["NSE", "BSE", "MCX", "NSE_FNO", "BSE_FNO"]:
                        continue

                    # Only keep symbols that we actively support in LOT_SIZE_FALLBACKS to optimize DB storage and prevent connection pool exhaustion
                    sym_name_clean = sym_name.strip().upper().replace(" ", "").replace("-", "")
                    if sym_name_clean not in LOT_SIZE_FALLBACKS:
                        continue

                    lot_size = int(row[lot_size_idx].strip() or 1)
                    sec_id = row[sec_id_idx].strip()
                    
                    inst_type = row[inst_type_idx].strip() if inst_type_idx is not None else None
                    expiry = row[expiry_idx].strip() if expiry_idx is not None else None
                    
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
    async def get_exchanges(cls, db: AsyncSession) -> list:
        """Retrieves active exchanges from cached instruments or default fallbacks."""
        try:
            result = await db.execute(select(DhanInstrument.exchange).distinct())
            exchanges = [r[0] for r in result.all()]
            # Clean up suffixes like _FNO or _EQ for user UI
            clean_exchanges = sorted(list(set([e.split("_")[0] for e in exchanges if e])))
            return clean_exchanges if clean_exchanges else ["NSE", "BSE"]
        except Exception:
            return ["NSE", "BSE"]

    @classmethod
    async def get_symbols(cls, db: AsyncSession, exchange: str) -> list:
        """Retrieves available symbols/underlyings for the specified exchange."""
        exchange_upper = exchange.upper()
        allowed_exch = EXCHANGE_MAPPINGS.get(exchange_upper, [exchange_upper])
        
        try:
            # Optimize distinct lookup query using index on symbol_name for sub-millisecond response times
            allowed_symbols = list(LOT_SIZE_FALLBACKS.keys())
            result = await db.execute(
                select(DhanInstrument.symbol_name)
                .filter(
                    DhanInstrument.exchange.in_(allowed_exch),
                    DhanInstrument.symbol_name.in_(allowed_symbols)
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
            return sorted_symbols if sorted_symbols else ["NIFTY", "BANKNIFTY", "SENSEX"]
        except Exception:
            if exchange_upper == "BSE":
                return ["SENSEX", "BANKEX"]
            return ["NIFTY", "BANKNIFTY", "FINNIFTY"]

    @classmethod
    async def get_symbol_info(cls, db: AsyncSession, exchange: str, symbol: str) -> dict:
        """Resolves dynamic lot sizes and security details."""
        symbol_upper = symbol.upper().strip()
        exchange_upper = exchange.upper().strip()
        
        # Static index fallback to bypass database if DB is not populated
        INDEX_INFO_FALLBACKS = {
            "NIFTY": {"lot_size": 75, "security_id": "13", "exchange": "NSE"},
            "BANKNIFTY": {"lot_size": 15, "security_id": "25", "exchange": "NSE"},
            "FINNIFTY": {"lot_size": 40, "security_id": "27", "exchange": "NSE"},
            "MIDCPNIFTY": {"lot_size": 75, "security_id": "28", "exchange": "NSE"},
            "SENSEX": {"lot_size": 10, "security_id": "51", "exchange": "BSE"},
            "BANKEX": {"lot_size": 15, "security_id": "52", "exchange": "BSE"},
        }
        
        # Super fast path: Bypass database check for core indices to avoid locks/hangs
        if symbol_upper in INDEX_INFO_FALLBACKS:
            info = INDEX_INFO_FALLBACKS[symbol_upper]
            return {
                "symbol": symbol_upper,
                "exchange": exchange_upper,
                "lot_size": info["lot_size"],
                "security_id": info["security_id"]
            }
        
        fallback_lot = cls.get_fallback_lot_size(symbol_upper)
        allowed_exch = EXCHANGE_MAPPINGS.get(exchange_upper, [exchange_upper])
        
        try:
            # Query standard database cache first to get real, up-to-date lot sizes and security IDs
            query = select(DhanInstrument).filter(
                DhanInstrument.symbol_name == symbol_upper,
                DhanInstrument.exchange.in_(allowed_exch)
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
