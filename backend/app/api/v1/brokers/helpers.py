import time
from datetime import datetime, timezone, timedelta
from app.core.http_client import HttpClient

MARKET_DATA_CACHE = {}
INFLIGHT_DEPTH_REQUESTS = {}
INFLIGHT_OPTION_CHAIN_REQUESTS = {}
INFLIGHT_EXPIRIES_REQUESTS = {}

def format_datetime_utc(dt):
    return f"{dt.isoformat()}Z" if dt else None

def get_cached_data(key: str, ttl_seconds: float):
    now = time.time()
    if key in MARKET_DATA_CACHE:
        entry = MARKET_DATA_CACHE[key]
        allowed_ttl = entry.get("custom_ttl") if entry.get("custom_ttl") is not None else ttl_seconds
        if now - entry["timestamp"] < allowed_ttl:
            return entry["data"]
    return None

def set_cached_data(key: str, data: dict, custom_ttl: float = None):
    now = time.time()
    if custom_ttl is None and not is_indian_market_open():
        custom_ttl = 3600.0
    MARKET_DATA_CACHE[key] = {
        "timestamp": now,
        "data": data,
        "custom_ttl": custom_ttl,
        "first_cached_at": now
    }

def is_indian_market_open(symbol: str = None) -> bool:
    # India is UTC + 5:30
    ist_offset = timezone(timedelta(hours=5, minutes=30))
    now = datetime.now(timezone.utc).astimezone(ist_offset)
    
    # Check weekend (Saturday = 5, Sunday = 6)
    if now.weekday() >= 5:
        return False

    sym_upper = (symbol or "").upper()
    is_mcx = "CRUDEOIL" in sym_upper or "GOLD" in sym_upper or "SILVER" in sym_upper or "NATURALGAS" in sym_upper
    
    if is_mcx:
        # MCX commodity market hours: 9:00 AM to 11:30 PM IST
        start_time = now.replace(hour=9, minute=0, second=0, microsecond=0)
        end_time = now.replace(hour=23, minute=30, second=0, microsecond=0)
    else:
        # Indian equity/index market hours: 9:15 AM to 3:30 PM IST
        start_time = now.replace(hour=9, minute=15, second=0, microsecond=0)
        end_time = now.replace(hour=15, minute=30, second=0, microsecond=0)
    
    return start_time <= now <= end_time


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
        val = DhanInstrumentManager.ACTIVE_COMMODITY_FUTURES.get("CRUDEOIL", {})
        sec_id = val.get("security_id", "444") if isinstance(val, dict) else (val if val else "444")
        return int(sec_id), "MCX_COMM"
    elif "GOLD" in symbol_upper:
        from app.services.dhan_instruments import DhanInstrumentManager
        val = DhanInstrumentManager.ACTIVE_COMMODITY_FUTURES.get("GOLD", {})
        sec_id = val.get("security_id", "445") if isinstance(val, dict) else (val if val else "445")
        return int(sec_id), "MCX_COMM"
    elif symbol_upper.isdigit():
        return int(symbol_upper), "NSE_EQ"
    else:
        # Fallback to standard NIFTY
        return 13, "IDX_I"

def normalize_index_symbol(symbol: str) -> str:
    symbol_upper = symbol.upper().replace(" ", "").replace("-", "")
    if "CE" in symbol_upper or "PE" in symbol_upper or "FUT" in symbol_upper:
        return symbol.upper().strip()
    if "BANKNIFTY" in symbol_upper:
        return "BANKNIFTY"
    elif "FINNIFTY" in symbol_upper:
        return "FINNIFTY"
    elif "MIDCPNIFTY" in symbol_upper or "MIDCAPNIFTY" in symbol_upper or "MIDCAP" in symbol_upper:
        return "MIDCPNIFTY"
    elif "BANKEX" in symbol_upper:
        return "BANKEX"
    elif "SENSEX" in symbol_upper:
        return "SENSEX"
    elif "NIFTY" in symbol_upper:
        return "NIFTY"
    return symbol_upper

def format_expiry_for_dhan(expiry_str: str) -> str:
    # If the format is already YYYY-MM-DD
    try:
        datetime.strptime(expiry_str, "%Y-%m-%d")
        return expiry_str
    except ValueError:
        pass

    MONTH_MAP = {
        "JAN": "01", "FEB": "02", "MAR": "03", "APR": "04",
        "MAY": "05", "JUN": "06", "JUL": "07", "AUG": "08",
        "SEP": "09", "OCT": "10", "NOV": "11", "DEC": "12"
    }

    cleaned = expiry_str.strip()
    # Try custom locale-independent parsing first for e.g. "07-JUL-26"
    try:
        parts = cleaned.split("-")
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

    # Try fallback parsing formats
    for fmt in ("%d-%b-%y", "%d-%B-%y", "%d-%b-%Y", "%d-%B-%Y", "%d-%m-%Y", "%d-%m-%y"):
        try:
            dt = datetime.strptime(cleaned, fmt)
            return dt.strftime("%Y-%m-%d")
        except ValueError:
            continue

    return cleaned

async def fetch_prev_close_from_charts(broker, scrip_id: int, segment: str, symbol: str) -> float:
    try:
        last_close, prev_close, _, _, _ = await fetch_index_closing_prices(broker, scrip_id, segment, symbol)
        # If last_close is from yesterday's daily candle, it is the previous day's close for today's session
        return last_close if last_close > 0 else prev_close
    except Exception as e:
        import logging
        logging.warning(f"Failed to fetch previous close from charts for {symbol}: {e}")
    return 0.0


async def fetch_index_closing_prices(broker, scrip_id: int, segment: str, symbol: str) -> tuple:
    """
    Fetches the closing price of the last trading session, the previous close price,
    and today's open, high, low from historical chart daily candles for Dhan, Zerodha, and Upstox.
    Returns (last_close, prev_close, open_val, high_val, low_val).
    """
    try:
        from datetime import datetime as dt_class, timezone, timedelta
        
        symbol_upper = normalize_index_symbol(symbol.upper().strip())
        
        to_date_dt = dt_class.now(timezone.utc)
        from_date_dt = to_date_dt - timedelta(days=10) # 10 days to ensure we get at least 2 daily candles
        
        if broker.broker_name.upper() == "ZERODHA":
            from app.services.zerodha_instruments import ZerodhaInstrumentManager
            resolved_token, _, _ = await ZerodhaInstrumentManager.resolve_symbol_to_token_and_lot(symbol_upper)
            token = str(resolved_token) if resolved_token else (str(scrip_id) if scrip_id else None)
            if not token:
                return 0.0, 0.0, 0.0, 0.0, 0.0
                
            url = f"https://api.kite.trade/instruments/historical/{token}/day"
            headers = {
                "X-Kite-Version": "3",
                "Authorization": f"token {broker.api_key}:{broker.access_token}",
            }
            from datetime import timezone as dt_timezone, timedelta as dt_timedelta
            ist_tz = dt_timezone(dt_timedelta(hours=5, minutes=30))
            from_date_dt_ist = from_date_dt.astimezone(ist_tz)
            to_date_dt_ist = to_date_dt.astimezone(ist_tz)

            params = {
                "from": from_date_dt_ist.strftime("%Y-%m-%d %H:%M:%S"),
                "to": to_date_dt_ist.strftime("%Y-%m-%d %H:%M:%S"),
            }

            client = HttpClient.get_client(force_ipv6=False)
            response = await client.get(url, headers=headers, params=params, timeout=5.0)
            if response.status_code == 200:
                res_json = response.json()
                if res_json.get("status") == "success" and "data" in res_json:
                    candles_data = res_json["data"].get("candles", [])
                    if len(candles_data) >= 2:
                        last_candle = candles_data[-1]
                        prev_candle = candles_data[-2]
                        return (
                            float(last_candle[4]),
                            float(prev_candle[4]),
                            float(last_candle[1]),
                            float(last_candle[2]),
                            float(last_candle[3])
                        )
                    elif len(candles_data) == 1:
                        last_candle = candles_data[0]
                        return (
                            float(last_candle[4]),
                            float(last_candle[4]),
                            float(last_candle[1]),
                            float(last_candle[2]),
                            float(last_candle[3])
                        )
        elif broker.broker_name.upper() == "UPSTOX":
            from app.services.upstox_service import UpstoxService
            resolved_token = None
            try:
                res_tuple = await UpstoxService.resolve_instrument_token(symbol_upper, broker.access_token)
                if res_tuple and len(res_tuple) > 0:
                    resolved_token = res_tuple[0]
            except Exception:
                pass
            
            token = resolved_token if resolved_token else (str(scrip_id) if scrip_id else "")
            res = await UpstoxService.fetch_historical_candles(
                symbol=symbol_upper,
                interval="1D",
                security_id=token,
                access_token=broker.access_token
            )
            if res.get("success") and "data" in res:
                candles = res["data"]
                if candles:
                    last_candle = candles[-1]
                    try:
                        last_date_str = last_candle["time"].split("T")[0]
                        last_date = dt_class.strptime(last_date_str, "%Y-%m-%d").date()
                    except Exception:
                        last_date = None
                        
                    ist_offset = timezone(timedelta(hours=5, minutes=30))
                    today_ist = dt_class.now(ist_offset).date()
                    
                    if last_date and last_date < today_ist:
                        import urllib.parse
                        inst_key = token if (token and "|" in str(token)) else ""
                        if not inst_key:
                            inst_key, _, _ = await UpstoxService.resolve_instrument_token(symbol_upper, broker.access_token)
                        if inst_key:
                            encoded_key = urllib.parse.quote(inst_key)
                            quote_url = f"https://api.upstox.com/v2/market-quote/quotes?instrument_key={encoded_key}"
                            headers = {
                                "Accept": "application/json",
                                "Authorization": f"Bearer {broker.access_token}",
                            }
                            client = HttpClient.get_client(force_ipv6=False)
                            response_quote = await client.get(quote_url, headers=headers, timeout=5.0)
                            if response_quote.status_code == 200:
                                quote_json = response_quote.json()
                                if quote_json.get("status") == "success" and "data" in quote_json:
                                    quote_data = None
                                    for k, v in quote_json["data"].items():
                                        if k.replace("|", ":").upper() == inst_key.replace("|", ":").upper():
                                            quote_data = v
                                            break
                                    if not quote_data and quote_json["data"]:
                                        quote_data = list(quote_json["data"].values())[0]
                                    if quote_data:
                                        last_price = float(quote_data.get("last_price", 0.0))
                                        ohlc = quote_data.get("ohlc", {})
                                        return (
                                            last_price,
                                            float(last_candle["close"]),
                                            float(ohlc.get("open") or last_price),
                                            float(ohlc.get("high") or last_price),
                                            float(ohlc.get("low") or last_price)
                                        )
                    
                    if len(candles) >= 2:
                        last_candle = candles[-1]
                        prev_candle = candles[-2]
                        return (
                            float(last_candle["close"]),
                            float(prev_candle["close"]),
                            float(last_candle["open"]),
                            float(last_candle["high"]),
                            float(last_candle["low"])
                        )
                    elif len(candles) == 1:
                        last_candle = candles[0]
                        return (
                            float(last_candle["close"]),
                            float(last_candle["close"]),
                            float(last_candle["open"]),
                            float(last_candle["high"]),
                            float(last_candle["low"])
                        )
        elif broker.broker_name.upper() in ("ANGELONE", "ANGEL ONE"):
            from app.services.angelone_service import AngelOneService
            from app.services.angelone_instruments import AngelOneInstrumentManager
            resolved_token, _, _, _ = await AngelOneInstrumentManager.resolve_symbol_to_token_and_lot(symbol_upper)
            token = resolved_token if resolved_token else str(scrip_id)
            res = await AngelOneService.fetch_historical_candles(
                symbol=symbol_upper,
                interval="1D",
                security_id=token,
                access_token=broker.access_token
            )
            if res.get("success") and "data" in res:
                candles = res["data"]
                if len(candles) >= 2:
                    last_candle = candles[-1]
                    prev_candle = candles[-2]
                    return (
                        float(last_candle["close"]),
                        float(prev_candle["close"]),
                        float(last_candle["open"]),
                        float(last_candle["high"]),
                        float(last_candle["low"])
                    )
                elif len(candles) == 1:
                    last_candle = candles[0]
                    return (
                        float(last_candle["close"]),
                        float(last_candle["close"]),
                        float(last_candle["open"]),
                        float(last_candle["high"]),
                        float(last_candle["low"])
                    )
        elif broker.broker_name.upper() == "DHAN":
            exchange_segment = "IDX_I" if segment == "IDX_I" else segment
            if segment == "IDX_I":
                instrument_type = "INDEX"
            elif segment == "MCX_COMM":
                is_opt = "CE" in symbol_upper or "PE" in symbol_upper
                instrument_type = "OPTFUT" if is_opt else "FUTCOM"
            elif segment in ("NSE_FNO", "BSE_FNO"):
                is_opt = "CE" in symbol_upper or "PE" in symbol_upper
                instrument_type = "OPTIDX" if is_opt else "FUTIDX"
            else:
                instrument_type = "EQUITY"
                
            headers = {
                "access-token": broker.access_token,
                "client-id": broker.client_id,
                "Accept": "application/json",
                "Content-Type": "application/json",
            }
            url = "https://api.dhan.co/v2/charts/historical"
            payload = {
                "securityId": str(scrip_id),
                "exchangeSegment": exchange_segment,
                "instrument": instrument_type,
                "expiryCode": 0,
                "oi": False,
                "fromDate": from_date_dt.strftime("%Y-%m-%d"),
                "toDate": to_date_dt.strftime("%Y-%m-%d")
            }
            from app.core.http_client import bind_outgoing_ip
            with bind_outgoing_ip(broker.bind_ip):
                client = HttpClient.get_client(force_ipv6=True)
                response = await client.post(url, headers=headers, json=payload, timeout=5.0)
            if response.status_code == 200:
                res_json = response.json()
                if "close" in res_json and isinstance(res_json["close"], list):
                    closes = res_json["close"]
                    opens = res_json.get("open", [])
                    highs = res_json.get("high", [])
                    lows = res_json.get("low", [])
                    timestamps = res_json.get("timestamp", [])
                    
                    if closes and timestamps:
                        ist_offset = timezone(timedelta(hours=5, minutes=30))
                        last_ts = timestamps[-1]
                        last_date = dt_class.fromtimestamp(last_ts, ist_offset).date()
                        today_ist = dt_class.now(ist_offset).date()
                        
                        if last_date < today_ist:
                            # Today's daily candle is not generated yet, closes[-1] is yesterday's close
                            prev_close = float(closes[-1])
                        else:
                            # Today's daily candle is already in the list, closes[-2] is yesterday's close
                            prev_close = float(closes[-2]) if len(closes) >= 2 else float(closes[-1])
                            
                        return (
                            float(closes[-1]),
                            prev_close,
                            float(opens[-1]) if opens else float(closes[-1]),
                            float(highs[-1]) if highs else float(closes[-1]),
                            float(lows[-1]) if lows else float(closes[-1])
                        )
    except Exception as e:
        import logging
        logging.warning(f"Failed to fetch index closing prices from charts for {symbol}: {e}")
    return 0.0, 0.0, 0.0, 0.0, 0.0
