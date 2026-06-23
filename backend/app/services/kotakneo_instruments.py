import os
import io
import csv
import logging
import asyncio
import httpx
import pandas as pd
from datetime import datetime, timedelta
from app.core.http_client import HttpClient
from sqlalchemy import select
from app.db.session import async_session_maker
from app.db.models import Broker

logger = logging.getLogger("app.services.kotakneo_instruments")


class KotakNeoInstrumentManager:
    _instruments_by_symbol = {}  # (exch, symbol) -> info dict
    _instruments_by_token = {}   # (exch, token) -> info dict
    _is_loaded = False
    _is_loading = False

    @classmethod
    async def ensure_instruments(cls):
        """
        Ensures the Kotak Neo instruments are downloaded, cached, and loaded in memory.
        """
        if cls._is_loaded:
            return

        while cls._is_loading:
            await asyncio.sleep(0.5)
            if cls._is_loaded:
                return

        cls._is_loading = True
        try:
            data_dir = os.path.join(
                os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                "data",
                "kotakneo"
            )
            os.makedirs(data_dir, exist_ok=True)

            # 1. Fetch file paths from Kotak API
            # To fetch file paths, we need any Kotak Neo broker credentials from the DB
            consumer_key = None
            async with async_session_maker() as session:
                result = await session.execute(
                    select(Broker).filter(Broker.broker_name == "KotakNeo")
                )
                broker = result.scalars().first()
                if broker:
                    consumer_key = broker.api_key

            if not consumer_key:
                logger.warning(
                    "[KOTAKNEO_INSTRUMENTS] No KotakNeo broker configured in DB. "
                    "Cannot download latest master scrip files. "
                    "Will attempt to load existing cached files if any."
                )

            # We want to download files for nse_cm and nse_fo
            segments_to_download = ["nse_cm", "nse_fo"]
            client = HttpClient.get_client(force_ipv6=False)

            file_paths = {}
            if consumer_key:
                try:
                    logger.info("[KOTAKNEO_INSTRUMENTS] Fetching master scrip file paths...")
                    url = "https://napi.kotaksecurities.com/Files/1.0/masterscrip/v2/file-paths"
                    headers = {
                        "Authorization": f"Bearer {consumer_key}" if not consumer_key.startswith("Bearer") else consumer_key,
                        "accept": "application/json"
                    }
                    response = await client.get(url, headers=headers, timeout=20.0)
                    if response.status_code == 200:
                        resp_data = response.json()
                        files = resp_data.get("data", {}).get("filesPaths", [])
                        for f_path in files:
                            for seg in segments_to_download:
                                if seg in f_path.lower():
                                    file_paths[seg] = f_path
                    else:
                        logger.error(
                            f"[KOTAKNEO_INSTRUMENTS] Failed to fetch file paths: "
                            f"{response.status_code} - {response.text}"
                        )
                except Exception as e:
                    logger.error(f"[KOTAKNEO_INSTRUMENTS] Error fetching file paths: {e}")

            # Download / Update local files
            for seg in segments_to_download:
                local_path = os.path.join(data_dir, f"{seg}.csv")
                should_download = True

                if os.path.exists(local_path):
                    file_age = datetime.now() - datetime.fromtimestamp(os.path.getmtime(local_path))
                    # Cache files for 24 hours
                    if file_age < timedelta(hours=24) and os.path.getsize(local_path) > 1024 * 1024:
                        should_download = False
                        logger.info(f"[KOTAKNEO_INSTRUMENTS] Cache for {seg} is fresh.")

                if should_download and seg in file_paths:
                    download_url = file_paths[seg]
                    logger.info(f"[KOTAKNEO_INSTRUMENTS] Downloading {seg} master scrip from {download_url}...")
                    try:
                        resp = await client.get(download_url, timeout=60.0)
                        if resp.status_code == 200:
                            with open(local_path, "wb") as f:
                                f.write(resp.content)
                            logger.info(f"[KOTAKNEO_INSTRUMENTS] Downloaded {seg} successfully.")
                        else:
                            logger.error(f"[KOTAKNEO_INSTRUMENTS] Download failed for {seg}: {resp.status_code}")
                    except Exception as e:
                        logger.error(f"[KOTAKNEO_INSTRUMENTS] Exception during download of {seg}: {e}")

            # Load into memory using a background thread
            for seg in segments_to_download:
                local_path = os.path.join(data_dir, f"{seg}.csv")
                if os.path.exists(local_path):
                    await asyncio.to_thread(cls._load_csv_sync, local_path, seg)
                else:
                    logger.warning(f"[KOTAKNEO_INSTRUMENTS] File not found for loading: {local_path}")

            cls._is_loaded = True
            logger.info("[KOTAKNEO_INSTRUMENTS] Kotak Neo scrip master loaded successfully into memory.")
        except Exception as e:
            logger.error(f"[KOTAKNEO_INSTRUMENTS] Error during ensure_instruments: {e}")
        finally:
            cls._is_loading = False

    @classmethod
    def _load_csv_sync(cls, csv_path: str, segment: str):
        logger.info(f"[KOTAKNEO_INSTRUMENTS] Parsing {segment} master scrip into memory...")
        try:
            # Load with pandas to handle large CSV files efficiently
            df = pd.read_csv(csv_path, low_memory=False)
            df = df.rename(columns=lambda x: x.strip())

            # Expected columns: pSymbol (token), pTrdSymbol (trading symbol), pExchSeg (segment), pSymbolName, pExpiryDate (unix time), pOptionType, dStrikePrice;
            # Let's drop rows where token or trading symbol is missing
            df = df.dropna(subset=["pSymbol", "pTrdSymbol"])

            for _, row in df.iterrows():
                try:
                    token = str(int(row["pSymbol"])).strip()
                    trd_symbol = str(row["pTrdSymbol"]).strip().upper()
                    symbol_name = str(row["pSymbolName"]).strip().upper() if pd.notna(row["pSymbolName"]) else ""
                    exch_seg = str(row["pExchSeg"]).strip().lower() if pd.notna(row["pExchSeg"]) else segment

                    expiry_val = row.get("pExpiryDate")
                    expiry_date_str = None
                    if pd.notna(expiry_val) and expiry_val != -1:
                        try:
                            expiry_date_str = datetime.fromtimestamp(int(expiry_val)).strftime("%Y-%m-%d")
                        except Exception:
                            pass

                    option_type = str(row["pOptionType"]).strip().upper() if pd.notna(row.get("pOptionType")) else None
                    if option_type == "XX":
                        option_type = None

                    strike_price = None
                    strike_val = row.get("dStrikePrice;")
                    if pd.notna(strike_val) and strike_val != -1:
                        try:
                            strike_price = float(strike_val) / 100.0  # strike prices are usually multiplied by 100
                        except Exception:
                            pass

                    lot_size = 1
                    lot_val = row.get("lLotSize") or row.get("iBoardLotQty")
                    if pd.notna(lot_val):
                        try:
                            lot_size = int(lot_val)
                        except Exception:
                            pass

                    info = {
                        "instrument_token": token,
                        "trading_symbol": trd_symbol,
                        "symbol_name": symbol_name,
                        "exchange_segment": exch_seg,
                        "expiry_date": expiry_date_str,
                        "option_type": option_type,
                        "strike_price": strike_price,
                        "lot_size": lot_size
                    }

                    # Store in caches
                    cls._instruments_by_symbol[(exch_seg, trd_symbol)] = info
                    cls._instruments_by_token[(exch_seg, token)] = info

                except Exception as row_err:
                    continue

        except Exception as e:
            logger.error(f"[KOTAKNEO_INSTRUMENTS] Failed to parse CSV file {csv_path}: {e}")

    @classmethod
    def get_instrument_by_symbol(cls, segment: str, trading_symbol: str) -> dict:
        """
        Retrieves instrument details using exchange segment and trading symbol.
        """
        key = (segment.lower().strip(), trading_symbol.upper().strip())
        return cls._instruments_by_symbol.get(key)

    @classmethod
    def get_instrument_by_token(cls, segment: str, token: str) -> dict:
        """
        Retrieves instrument details using exchange segment and scrip token.
        """
        key = (segment.lower().strip(), str(token).strip())
        return cls._instruments_by_token.get(key)

    @classmethod
    def resolve_kotakneo_token(cls, segment: str, symbol: str) -> str:
        """
        Resolves a trading symbol or Dhan-formatted symbol to a Kotak Neo token.
        """
        seg_clean = segment.lower().strip()
        sym_clean = symbol.upper().strip()

        # Try direct matching
        info = cls.get_instrument_by_symbol(seg_clean, sym_clean)
        if info:
            return info["instrument_token"]

        # Normalize symbols (e.g. RELIANCE-EQ -> RELIANCE, NIFTY24DEC25000CE -> NIFTY24DEC25000CE)
        # Check standard normalized mappings
        sym_normalized = sym_clean.replace("-EQ", "").replace("-BE", "")
        info = cls.get_instrument_by_symbol(seg_clean, sym_normalized)
        if info:
            return info["instrument_token"]

        # Try matching by checking if symbol string is inside any trading symbol
        for (seg, trd_sym), info in cls._instruments_by_symbol.items():
            if seg == seg_clean:
                # Remove spaces / hyphens to compare options contracts
                trd_sym_clean = trd_sym.replace(" ", "").replace("-", "")
                sym_clean_clean = sym_clean.replace(" ", "").replace("-", "")
                if trd_sym_clean == sym_clean_clean:
                    return info["instrument_token"]

        return None
