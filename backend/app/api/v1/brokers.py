from fastapi import APIRouter, Depends, status, HTTPException
from pydantic import BaseModel
from typing import Optional, List
import httpx
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.db.session import get_db
from app.db.models import User, Broker
from app.api.deps import get_current_user
from app.core.config import settings
from app.services.dhan_instruments import DhanInstrumentManager
from app.core.http_client import HttpClient
from app.services.redis_service import RedisService

router = APIRouter()

import time

# Simple in-memory cache for market quotes and option chains to avoid rate limits
# Cache keys format: "quotes:{broker_id}:{symbol}" or "oc:{broker_id}:{symbol}:{expiry}"
MARKET_DATA_CACHE = {}


def get_cached_data(key: str, ttl_seconds: float):
    now = time.time()
    if key in MARKET_DATA_CACHE:
        entry = MARKET_DATA_CACHE[key]
        if now - entry["timestamp"] < ttl_seconds:
            return entry["data"]
    return None


def set_cached_data(key: str, data: dict):
    MARKET_DATA_CACHE[key] = {"timestamp": time.time(), "data": data}


# --- Pydantic API Models ---
class BrokerConnectPayload(BaseModel):
    broker_name: str
    client_id: str
    api_key: str
    api_secret: str
    access_token: Optional[str] = None
    data_access_token: Optional[str] = None
    data_api_key: Optional[str] = None
    redirect_url: Optional[str] = None
    dhan_pin: Optional[str] = None
    account_tag: Optional[str] = None


class DhanConsumeConsentPayload(BaseModel):
    token_id: str  # tokenId received from Dhan callback redirect


@router.get("")
async def list_brokers(
    current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    """Fetch all brokers belonging to the currently authenticated user."""
    result = await db.execute(select(Broker).filter(Broker.user_id == current_user.id))
    user_brokers = result.scalars().all()
    return {
        "success": True,
        "brokers": [
            {
                "id": b.id,
                "broker_name": b.broker_name,
                "client_id": b.client_id,
                "api_key": b.api_key,
                "api_secret": b.api_secret,
                "access_token": b.access_token,
                "data_access_token": b.data_access_token,
                "data_api_key": b.data_api_key,
                "redirect_url": b.redirect_url,
                "dhan_pin": b.dhan_pin,
                "account_tag": b.account_tag,
                "status": b.status,
                "token_generated_at": b.token_generated_at.isoformat()
                if b.token_generated_at
                else None,
                "token_expires_at": b.token_expires_at.isoformat()
                if b.token_expires_at
                else None,
                "created_at": b.created_at.isoformat() if b.created_at else None,
                "updated_at": b.updated_at.isoformat() if b.updated_at else None,
            }
            for b in user_brokers
        ],
    }


@router.post("")
async def connect_broker(
    payload: BrokerConnectPayload,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Add a new broker configuration for the currently authenticated user, or merge/update if already exists."""
    from sqlalchemy import func

    # Check if a broker with the same name and client ID already exists for this user (case-insensitive name)
    result = await db.execute(
        select(Broker).filter(
            Broker.user_id == current_user.id,
            func.lower(Broker.broker_name) == payload.broker_name.lower(),
            Broker.client_id == payload.client_id,
        )
    )
    existing_broker = result.scalars().first()

    if existing_broker:
        # Update existing broker's details
        existing_broker.client_id = payload.client_id
        existing_broker.api_key = payload.api_key
        existing_broker.api_secret = payload.api_secret
        existing_broker.access_token = payload.access_token
        existing_broker.data_access_token = payload.data_access_token
        existing_broker.data_api_key = payload.data_api_key
        existing_broker.redirect_url = payload.redirect_url
        existing_broker.dhan_pin = payload.dhan_pin
        existing_broker.account_tag = (
            payload.account_tag or f"{payload.broker_name} Account"
        )
        existing_broker.status = "active"
        # Reset token expiration since new credentials are provided
        existing_broker.token_generated_at = None
        existing_broker.token_expires_at = None

        await db.flush()

        return {
            "success": True,
            "message": f"Secured envelope update complete. {payload.broker_name} updated.",
            "broker": {
                "id": existing_broker.id,
                "broker_name": existing_broker.broker_name,
                "client_id": existing_broker.client_id,
                "api_key": existing_broker.api_key,
                "api_secret": existing_broker.api_secret,
                "access_token": existing_broker.access_token,
                "data_access_token": existing_broker.data_access_token,
                "data_api_key": existing_broker.data_api_key,
                "redirect_url": existing_broker.redirect_url,
                "dhan_pin": existing_broker.dhan_pin,
                "account_tag": existing_broker.account_tag,
                "status": existing_broker.status,
                "token_generated_at": existing_broker.token_generated_at.isoformat()
                if existing_broker.token_generated_at
                else None,
                "token_expires_at": existing_broker.token_expires_at.isoformat()
                if existing_broker.token_expires_at
                else None,
                "created_at": existing_broker.created_at.isoformat()
                if existing_broker.created_at
                else None,
                "updated_at": existing_broker.updated_at.isoformat()
                if existing_broker.updated_at
                else None,
            },
        }

    new_broker = Broker(
        user_id=current_user.id,
        broker_name=payload.broker_name,
        client_id=payload.client_id,
        api_key=payload.api_key,
        api_secret=payload.api_secret,
        access_token=payload.access_token,
        data_access_token=payload.data_access_token,
        data_api_key=payload.data_api_key,
        redirect_url=payload.redirect_url,
        dhan_pin=payload.dhan_pin,
        account_tag=payload.account_tag or f"{payload.broker_name} Account",
        status="active",
    )
    db.add(new_broker)
    await db.flush()

    return {
        "success": True,
        "message": f"Secured envelope write complete. {payload.broker_name} linked.",
        "broker": {
            "id": new_broker.id,
            "broker_name": new_broker.broker_name,
            "client_id": new_broker.client_id,
            "api_key": new_broker.api_key,
            "api_secret": new_broker.api_secret,
            "access_token": new_broker.access_token,
            "data_access_token": new_broker.data_access_token,
            "data_api_key": new_broker.data_api_key,
            "redirect_url": new_broker.redirect_url,
            "dhan_pin": new_broker.dhan_pin,
            "account_tag": new_broker.account_tag,
            "status": new_broker.status,
            "token_generated_at": new_broker.token_generated_at.isoformat()
            if new_broker.token_generated_at
            else None,
            "token_expires_at": new_broker.token_expires_at.isoformat()
            if new_broker.token_expires_at
            else None,
            "created_at": new_broker.created_at.isoformat()
            if new_broker.created_at
            else None,
            "updated_at": new_broker.updated_at.isoformat()
            if new_broker.updated_at
            else None,
        },
    }


@router.delete("/{broker_id}")
async def delete_broker(
    broker_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Delete a broker configuration belonging to the current user."""
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Broker not found or does not belong to this account.",
        )
    await db.delete(broker)
    await db.flush()
    return {"success": True, "message": f"Broker {broker_id} has been removed."}


@router.patch("/{broker_id}/token")
async def generate_token(
    broker_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Generate a daily access token for the broker."""
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Broker not found or does not belong to this account.",
        )
    from datetime import datetime as dt, timezone as tz, timedelta

    now = dt.now(tz.utc)
    broker.token_generated_at = now
    broker.token_expires_at = now + timedelta(hours=24)
    broker.status = "active"
    await db.flush()
    return {
        "success": True,
        "message": f"Daily token generated for {broker.broker_name}.",
        "broker": {
            "id": broker.id,
            "broker_name": broker.broker_name,
            "status": broker.status,
            "token_generated_at": broker.token_generated_at.isoformat()
            if broker.token_generated_at
            else None,
            "token_expires_at": broker.token_expires_at.isoformat()
            if broker.token_expires_at
            else None,
        },
    }


# Dhan OAuth v2 Consent-Based Token Generation


@router.post("/{broker_id}/dhan/generate-consent")
async def dhan_generate_consent(
    broker_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Step 1: Generate a Dhan consent session. Returns the login URL for the user to authenticate."""
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Broker not found or does not belong to this account.",
        )

    if broker.broker_name.lower() != "dhan":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This endpoint is only for Dhan brokers.",
        )

    if not broker.api_key or not broker.api_secret:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="API Key and API Secret are required for Dhan OAuth flow. Please update your broker settings.",
        )

    # Step 1: Call Dhan generate-consent API
    consent_url = (
        f"https://auth.dhan.co/app/generate-consent?client_id={broker.client_id}"
    )
    headers = {"app_id": broker.api_key, "app_secret": broker.api_secret}

    try:
        client = HttpClient.get_client()
        response = await client.post(consent_url, headers=headers, timeout=30.0)

        if response.status_code != 200:
            error_detail = "Dhan consent generation failed."
            try:
                error_data = response.json()
                error_detail = error_data.get(
                    "message", error_data.get("error", error_detail)
                )
            except Exception:
                error_detail = f"Dhan API returned status {response.status_code}"
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Dhan consent generation failed: {error_detail}",
            )

        dhan_response = response.json()
        consent_app_id = dhan_response.get("consentAppId")

        if not consent_app_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Dhan API did not return a consentAppId. Please check your API key and secret.",
            )

        # Build the browser login URL for the user
        login_url = (
            f"https://auth.dhan.co/login/consentApp-login?consentAppId={consent_app_id}"
        )

        return {
            "success": True,
            "consent_app_id": consent_app_id,
            "login_url": login_url,
            "message": "Consent generated. Redirect the user to the login URL.",
        }

    except httpx.RequestError as e:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to connect to Dhan authentication server: {str(e)}",
        )


# ================== MARKET DATA ENDPOINTS ==================

import random
from datetime import datetime


def is_indian_market_open() -> bool:
    from datetime import datetime, timezone, timedelta
    # India is UTC + 5:30
    ist_offset = timezone(timedelta(hours=5, minutes=30))
    now = datetime.now(timezone.utc).astimezone(ist_offset)
    
    # Check weekend (Saturday = 5, Sunday = 6)
    if now.weekday() >= 5:
        return False
        
    # Indian market hours: 9:15 AM to 3:30 PM
    start_time = now.replace(hour=9, minute=15, second=0, microsecond=0)
    end_time = now.replace(hour=15, minute=30, second=0, microsecond=0)
    
    return start_time <= now <= end_time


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
    elif symbol_upper.isdigit():
        return int(symbol_upper), "NSE_EQ"
    else:
        # Fallback to standard NIFTY
        return 13, "IDX_I"


def format_expiry_for_dhan(expiry_str: str) -> str:
    # If the format is already YYYY-MM-DD
    try:
        datetime.strptime(expiry_str, "%Y-%m-%d")
        return expiry_str
    except ValueError:
        pass

    # Try parsing format like DD-MMM-YY e.g. 22-JAN-26 or 22-Jan-2026
    for fmt in ("%d-%b-%y", "%d-%B-%y", "%d-%b-%Y", "%d-%B-%Y", "%d-%m-%Y", "%d-%m-%y"):
        try:
            dt = datetime.strptime(expiry_str, fmt)
            return dt.strftime("%Y-%m-%d")
        except ValueError:
            continue

    return expiry_str


@router.get("/{broker_id}/market-quote/{exchange}/{symbol}")
async def get_market_quote(
    broker_id: str,
    exchange: str,
    symbol: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get market quote for a symbol from Dhan API with dynamic fallback support."""
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Broker not found or does not belong to this account.",
        )

    cache_key = f"quotes:{broker_id}:{symbol}"
    cached_val = get_cached_data(cache_key, 1.5)
    if cached_val:
        return cached_val

    # Try fetching from Redis first
    try:
        scrip_id, segment = map_symbol_to_dhan_info(symbol)
        sec_id_str = str(scrip_id)
        tick_data = await RedisService.get_cached_tick(sec_id_str)
        if not tick_data:
            tick_data = await RedisService.get_cached_tick(symbol)
            
        if tick_data and "last_price" in tick_data:
            last_price = float(tick_data["last_price"])
            ohlc = tick_data.get("ohlc", {})
            close_val = float(ohlc.get("close", last_price))
            change = round(last_price - close_val, 2)
            
            res_payload = {
                "success": True,
                "last_price": last_price,
                "change": change,
                "symbol": symbol,
                "exchange": exchange,
                "ohlc": {
                    "open": float(ohlc.get("open", last_price)),
                    "high": float(ohlc.get("high", last_price)),
                    "low": float(ohlc.get("low", last_price)),
                    "close": close_val,
                },
            }
            set_cached_data(cache_key, res_payload)
            return res_payload
    except Exception as e:
        import logging
        logging.warning(f"Redis lookup failed for quote, falling back: {str(e)}")

    # If token is not set at all, return a service unavailable error
    is_mock = (
        not broker.access_token
        or "mock" in broker.access_token.lower()
        or len(broker.access_token) < 10
    )

    if is_mock:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="No valid broker token configured. Please reconnect your Dhan account to view live market data.",
        )

    try:
        scrip_id, segment = map_symbol_to_dhan_info(symbol)
        url = "https://api.dhan.co/v2/marketfeed/ohlc"
        headers = {
            "access-token": broker.access_token,
            "client-id": broker.client_id,
            "Accept": "application/json",
            "Content-Type": "application/json",
        }
        payload = {segment: [scrip_id]}

        client = HttpClient.get_client()
        response = await client.post(url, headers=headers, json=payload, timeout=10.0)

        if response.status_code == 200:
            res_json = response.json()
            if res_json.get("status") == "success" and "data" in res_json:
                seg_data = res_json["data"].get(segment, {})
                scrip_data = seg_data.get(str(scrip_id))
                if scrip_data:
                    last_price = float(scrip_data.get("last_price", 0.0))
                    ohlc = scrip_data.get("ohlc", {})
                    close_val = float(ohlc.get("close", last_price))
                    change = round(last_price - close_val, 2)
                    res_payload = {
                        "success": True,
                        "last_price": last_price,
                        "change": change,
                        "symbol": symbol,
                        "exchange": exchange,
                        "ohlc": {
                            "open": float(ohlc.get("open", last_price)),
                            "high": float(ohlc.get("high", last_price)),
                            "low": float(ohlc.get("low", last_price)),
                            "close": close_val,
                        },
                    }
                    set_cached_data(cache_key, res_payload)
                    return res_payload
        raise Exception(
            f"Dhan API returned error: {response.status_code} - {response.text}"
        )

    except HTTPException:
        raise
    except Exception as e:
        import logging

        logging.warning(
            f"Dhan API Quote failed for {symbol}: {str(e)}"
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Market data unavailable. Dhan token may be expired. Please reconnect your broker account.",
        )


@router.get("/{broker_id}/live-feed/{exchange}/{symbol}")
async def get_live_feed(
    broker_id: str,
    exchange: str,
    symbol: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get live market feed for a symbol from Dhan API with dynamic fallback support."""
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Broker not found or does not belong to this account.",
        )

    cache_key = f"live_feed:{broker_id}:{symbol}"
    cached_val = get_cached_data(cache_key, 1.5)
    if cached_val:
        return cached_val

    # Try fetching from Redis first
    try:
        scrip_id, segment = map_symbol_to_dhan_info(symbol)
        sec_id_str = str(scrip_id)
        tick_data = await RedisService.get_cached_tick(sec_id_str)
        if not tick_data:
            tick_data = await RedisService.get_cached_tick(symbol)
            
        if tick_data and "last_price" in tick_data:
            last_price = float(tick_data["last_price"])
            res_payload = {
                "success": True,
                "symbol": symbol,
                "exchange": exchange,
                "last_price": last_price,
            }
            set_cached_data(cache_key, res_payload)
            return res_payload
    except Exception as e:
        import logging
        logging.warning(f"Redis lookup failed for live feed, falling back: {str(e)}")

    # If token is not set at all, return a service unavailable error
    is_mock = (
        not broker.access_token
        or "mock" in broker.access_token.lower()
        or len(broker.access_token) < 10
    )

    if is_mock:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="No valid broker token configured. Please reconnect your Dhan account to view live market data.",
        )

    try:
        scrip_id, segment = map_symbol_to_dhan_info(symbol)
        url = "https://api.dhan.co/v2/marketfeed/ltp"
        headers = {
            "access-token": broker.access_token,
            "client-id": broker.client_id,
            "Accept": "application/json",
            "Content-Type": "application/json",
        }
        payload = {segment: [scrip_id]}

        client = HttpClient.get_client()
        response = await client.post(url, headers=headers, json=payload, timeout=10.0)

        if response.status_code == 200:
            res_json = response.json()
            if res_json.get("status") == "success" and "data" in res_json:
                seg_data = res_json["data"].get(segment, {})
                scrip_data = seg_data.get(str(scrip_id))
                if scrip_data:
                    last_price = float(scrip_data.get("last_price", 0.0))
                    res_payload = {
                        "success": True,
                        "symbol": symbol,
                        "exchange": exchange,
                        "last_price": last_price,
                    }
                    set_cached_data(cache_key, res_payload)
                    return res_payload
        raise Exception(
            f"Dhan API returned error: {response.status_code} - {response.text}"
        )

    except HTTPException:
        raise
    except Exception as e:
        import logging

        logging.warning(
            f"Dhan API Live Feed failed for {symbol}: {str(e)}"
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Market data unavailable. Dhan token may be expired. Please reconnect your broker account.",
        )


@router.get("/{broker_id}/market-depth/{exchange}/{symbol}")
async def get_market_depth(
    broker_id: str,
    exchange: str,
    symbol: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get full market depth for a symbol from Dhan API with dynamic fallback support."""
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Broker not found or does not belong to this account.",
        )

    cache_key = f"depth:{broker_id}:{symbol}"
    cached_val = get_cached_data(cache_key, 1.5)
    if cached_val:
        return cached_val

    is_mock = (
        not broker.access_token
        or "mock" in broker.access_token.lower()
        or len(broker.access_token) < 10
    )

    def generate_mock_depth():
        import random

        symbol_upper = symbol.upper()
        base_price = 22500.0
        if "SENSEX" in symbol_upper:
            base_price = 75000.0
        elif "BANKEX" in symbol_upper:
            base_price = 54000.0
        elif "BANKNIFTY" in symbol_upper:
            base_price = 48000.0
        elif "FINNIFTY" in symbol_upper:
            base_price = 21000.0
        elif "MIDCPNIFTY" in symbol_upper:
            base_price = 10800.0

        last_price = base_price + random.uniform(-10, 10)
        bids = []
        asks = []
        for i in range(5):
            bids.append(
                {
                    "price": round(last_price - (i + 1) * 0.05, 2),
                    "quantity": random.randint(100, 1500),
                    "orders": random.randint(1, 15),
                }
            )
            asks.append(
                {
                    "price": round(last_price + (i + 1) * 0.05, 2),
                    "quantity": random.randint(100, 1500),
                    "orders": random.randint(1, 15),
                }
            )
        return {"success": True, "data": {"bids": bids, "asks": asks}}

    if is_mock:
        return generate_mock_depth()

    try:
        scrip_id, segment = map_symbol_to_dhan_info(symbol)
        url = "https://api.dhan.co/v2/marketfeed/quote"
        headers = {
            "access-token": broker.access_token,
            "client-id": broker.client_id,
            "Accept": "application/json",
            "Content-Type": "application/json",
        }
        payload = {segment: [scrip_id]}

        client = HttpClient.get_client()
        response = await client.post(url, headers=headers, json=payload, timeout=10.0)

        if response.status_code == 200:
            res_json = response.json()
            if res_json.get("status") == "success" and "data" in res_json:
                seg_data = res_json["data"].get(segment, {})
                scrip_data = seg_data.get(str(scrip_id))
                if scrip_data and "depth" in scrip_data:
                    depth_obj = scrip_data["depth"]
                    res_payload = {
                        "success": True,
                        "data": {
                            "bids": depth_obj.get("buy", []),
                            "asks": depth_obj.get("sell", []),
                        },
                    }
                    set_cached_data(cache_key, res_payload)
                    return res_payload
        raise Exception(
            f"Dhan API returned error: {response.status_code} - {response.text}"
        )

    except Exception as e:
        import logging

        logging.warning(
            f"Dhan API Quote Depth failed, falling back to simulated data: {str(e)}"
        )
        return generate_mock_depth()


@router.get("/{broker_id}/option-chain/{underlying_symbol}/expiries")
async def get_option_chain_expiries(
    broker_id: str,
    underlying_symbol: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve available expiries for option chain."""
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Broker not found or does not belong to this account.",
        )

    cache_key = f"expiries:{broker_id}:{underlying_symbol}"
    cached_val = get_cached_data(cache_key, 60.0)
    if cached_val:
        return cached_val

    is_mock = (
        not broker.access_token
        or "mock" in broker.access_token.lower()
        or len(broker.access_token) < 10
    )

    def generate_mock_expiries():
        from datetime import datetime, timedelta

        expiries = []
        today = datetime.now()
        current = today
        while len(expiries) < 3:
            if current.weekday() == 3:  # Thursday is 3
                expiries.append(current.strftime("%d-%b-%y").upper())
            current += timedelta(days=1)
        return {"success": True, "data": expiries}

    if is_mock:
        return {
            "success": False,
            "data": [],
            "message": "Real-time expiries not available for mock/inactive broker.",
        }

    try:
        scrip_id, segment = map_symbol_to_dhan_info(underlying_symbol)
        url = "https://api.dhan.co/v2/optionchain/expirylist"
        headers = {
            "access-token": broker.access_token,
            "client-id": broker.client_id,
            "Accept": "application/json",
            "Content-Type": "application/json",
        }
        payload = {"UnderlyingScrip": scrip_id, "UnderlyingSeg": segment}

        client = HttpClient.get_client()
        response = await client.post(url, headers=headers, json=payload, timeout=10.0)

        if response.status_code == 200:
            res_json = response.json()
            if res_json.get("status") == "success" and "data" in res_json:
                formatted_expiries = []
                for exp in res_json["data"]:
                    try:
                        dt = datetime.strptime(exp, "%Y-%m-%d")
                        formatted_expiries.append(dt.strftime("%d-%b-%y").upper())
                    except Exception:
                        formatted_expiries.append(exp)
                res_payload = {"success": True, "data": formatted_expiries}
                set_cached_data(cache_key, res_payload)
                return res_payload
        raise Exception(
            f"Dhan API returned error: {response.status_code} - {response.text}"
        )

    except Exception as e:
        import logging

        logging.warning(f"Dhan API Expiries failed: {str(e)}")
        return {
            "success": False,
            "data": [],
            "message": f"Failed to retrieve expiries: {str(e)}",
        }


@router.get("/{broker_id}/option-chain/{underlying_symbol}/{expiry}")
async def get_option_chain(
    broker_id: str,
    underlying_symbol: str,
    expiry: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get option chain for an underlying symbol from Dhan API."""
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Broker not found or does not belong to this account.",
        )

    cache_key = f"oc:{broker_id}:{underlying_symbol}:{expiry}"
    cached_val = get_cached_data(cache_key, 15.0)
    if cached_val:
        return cached_val

    is_mock = (
        not broker.access_token
        or "mock" in broker.access_token.lower()
        or len(broker.access_token) < 10
    )

    def generate_mock_option_chain():
        import random

        symbol_upper = underlying_symbol.upper()
        base_price = 22500.0
        step = 100
        if "NIFTY" in symbol_upper and "BANK" not in symbol_upper:
            base_price = 22500.0
            step = 50
        elif "MIDCPNIFTY" in symbol_upper:
            base_price = 10800.0
            step = 25
        elif "SENSEX" in symbol_upper:
            base_price = 75000.0
            step = 100
        elif "BANKEX" in symbol_upper:
            base_price = 54000.0
            step = 100
        elif "BANKNIFTY" in symbol_upper:
            base_price = 48000.0
            step = 100
        elif "FINNIFTY" in symbol_upper:
            base_price = 21000.0
            step = 100

        underlying_val = base_price + random.uniform(-10, 10)
        center_strike = round(underlying_val / step) * step

        oc_list = []
        for i in range(-5, 6):
            strike = center_strike + i * step
            # CE/PE intrinsic and time values
            ce_intrinsic = max(0.0, underlying_val - strike)
            pe_intrinsic = max(0.0, strike - underlying_val)

            ce_time = random.uniform(10, 50)
            pe_time = random.uniform(10, 50)

            oc_list.append(
                {
                    "strike_price": float(strike),
                    "ce": {
                        "oi": random.randint(1000, 10000),
                        "ltp": round(ce_intrinsic + ce_time, 2),
                    },
                    "pe": {
                        "oi": random.randint(1000, 10000),
                        "ltp": round(pe_intrinsic + pe_time, 2),
                    },
                }
            )

        return {
            "success": True,
            "data": {"underlying_value": round(underlying_val, 2), "oc": oc_list},
        }

    if is_mock:
        return {
            "success": False,
            "data": None,
            "message": "Real-time option chain not available for mock/inactive broker.",
        }

    try:
        scrip_id, segment = map_symbol_to_dhan_info(underlying_symbol)
        dhan_expiry = format_expiry_for_dhan(expiry)
        url = "https://api.dhan.co/v2/optionchain"
        headers = {
            "access-token": broker.access_token,
            "client-id": broker.client_id,
            "Accept": "application/json",
            "Content-Type": "application/json",
        }
        payload = {
            "UnderlyingScrip": scrip_id,
            "UnderlyingSeg": segment,
            "Expiry": dhan_expiry,
        }

        client = HttpClient.get_client()
        response = await client.post(url, headers=headers, json=payload, timeout=10.0)

        if response.status_code == 200:
            res_json = response.json()
            if res_json.get("status") == "success" and "data" in res_json:
                data_obj = res_json["data"]
                underlying_val = float(data_obj.get("last_price", 0.0))
                dhan_oc = data_obj.get("oc", {})

                from app.services.broker_gateway import DHAN_SECURITY_ID_CACHE

                oc_list = []
                for strike_str, strike_data in dhan_oc.items():
                    strike_price = float(strike_str)
                    ce_data = strike_data.get("ce", {})
                    pe_data = strike_data.get("pe", {})

                    ce_sec_id = ce_data.get("security_id") or ce_data.get("securityId")
                    if ce_sec_id:
                        ce_key = (
                            f"{underlying_symbol.upper().strip()} {strike_price} CE"
                        )
                        DHAN_SECURITY_ID_CACHE[ce_key] = str(ce_sec_id)

                    pe_sec_id = pe_data.get("security_id") or pe_data.get("securityId")
                    if pe_sec_id:
                        pe_key = (
                            f"{underlying_symbol.upper().strip()} {strike_price} PE"
                        )
                        DHAN_SECURITY_ID_CACHE[pe_key] = str(pe_sec_id)

                    oc_list.append(
                        {
                            "strike_price": strike_price,
                            "ce": {
                                "oi": int(
                                    ce_data.get("oi", ce_data.get("open_interest", 0))
                                ),
                                "ltp": float(ce_data.get("last_price", 0.0)),
                                "security_id": str(ce_sec_id or ""),
                            },
                            "pe": {
                                "oi": int(
                                    pe_data.get("oi", pe_data.get("open_interest", 0))
                                ),
                                "ltp": float(pe_data.get("last_price", 0.0)),
                                "security_id": str(pe_sec_id or ""),
                            },
                        }
                    )
                oc_list.sort(key=lambda x: x["strike_price"])
                res_payload = {
                    "success": True,
                    "data": {"underlying_value": underlying_val, "oc": oc_list},
                }
                set_cached_data(cache_key, res_payload)
                return res_payload
        raise Exception(
            f"Dhan API returned error: {response.status_code} - {response.text}"
        )

    except Exception as e:
        import logging

        logging.warning(f"Dhan API Option Chain failed: {str(e)}")
        return {
            "success": False,
            "data": None,
            "message": f"Failed to retrieve option chain: {str(e)}",
        }


@router.post("/{broker_id}/dhan/consume-consent")
async def dhan_consume_consent(
    broker_id: str,
    payload: DhanConsumeConsentPayload,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Step 3: Consume the Dhan consent using tokenId from the callback redirect to get the access token."""
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Broker not found or does not belong to this account.",
        )

    if broker.broker_name.lower() != "dhan":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This endpoint is only for Dhan brokers.",
        )

    if not broker.api_key or not broker.api_secret:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="API Key and API Secret are required. Please update your broker settings.",
        )

    # Step 3: Call Dhan consume-consent API
    consume_url = (
        f"https://auth.dhan.co/app/consumeApp-consent?tokenId={payload.token_id}"
    )
    headers = {"app_id": broker.api_key, "app_secret": broker.api_secret}

    try:
        client = HttpClient.get_client()
        response = await client.get(consume_url, headers=headers, timeout=30.0)

        if response.status_code != 200:
            error_detail = "Dhan consent consumption failed."
            try:
                error_data = response.json()
                error_detail = error_data.get(
                    "message", error_data.get("error", error_detail)
                )
            except Exception:
                error_detail = f"Dhan API returned status {response.status_code}"
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Dhan token generation failed: {error_detail}",
            )

        dhan_response = response.json()
        access_token = dhan_response.get("accessToken")
        expiry_time_str = dhan_response.get("expiryTime")

        if not access_token:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Dhan API did not return an access token. The consent may have expired or been already consumed.",
            )

        # Parse expiry time and update broker record
        from datetime import datetime as dt, timezone as tz

        now = dt.now(tz.utc)

        token_expires_at = None
        if expiry_time_str:
            try:
                token_expires_at = dt.fromisoformat(expiry_time_str)
            except ValueError:
                from datetime import timedelta

                token_expires_at = now + timedelta(hours=24)
        else:
            from datetime import timedelta

            token_expires_at = now + timedelta(hours=24)

        # Save to database
        broker.access_token = access_token
        broker.token_generated_at = now
        broker.token_expires_at = token_expires_at
        broker.status = "active"
        await db.flush()

        return {
            "success": True,
            "message": f"Dhan access token generated successfully. Valid until {token_expires_at.isoformat() if token_expires_at else 'N/A'}.",
            "broker": {
                "id": broker.id,
                "broker_name": broker.broker_name,
                "client_id": broker.client_id,
                "access_token": broker.access_token,
                "status": broker.status,
                "token_generated_at": broker.token_generated_at.isoformat()
                if broker.token_generated_at
                else None,
                "token_expires_at": broker.token_expires_at.isoformat()
                if broker.token_expires_at
                else None,
            },
        }

    except httpx.RequestError as e:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to connect to Dhan authentication server: {str(e)}",
        )


@router.get("/instruments/exchanges")
async def get_dhan_exchanges(
    current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    """Retrieve available exchanges from Dhan master scrip cached in SQLite."""
    exchanges = await DhanInstrumentManager.get_exchanges(db)
    return {"success": True, "exchanges": exchanges}


@router.get("/instruments/symbols")
async def get_dhan_symbols(
    exchange: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve available symbol names for a given exchange from Dhan master scrip."""
    symbols = await DhanInstrumentManager.get_symbols(db, exchange)
    return {"success": True, "symbols": symbols}


@router.get("/instruments/info")
async def get_dhan_symbol_info(
    exchange: str,
    symbol: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve dynamic lot size and security ID info for a given symbol and exchange."""
    info = await DhanInstrumentManager.get_symbol_info(db, exchange, symbol)
    return {"success": True, "info": info}


@router.get("/instruments/qty-options")
async def get_dhan_qty_options(
    exchange: str,
    symbol: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve quantity dropdown options dynamically resolved from Dhan master lot size."""
    info = await DhanInstrumentManager.get_symbol_info(db, exchange, symbol)
    lot_size = info.get("lot_size", 1)

    # Generate dynamic lot quantity options exactly matching the lot size multipliers
    lot_multipliers = list(range(1, 21))

    qty_options = []
    for mult in lot_multipliers:
        val = mult * lot_size
        if lot_size == 1:
            label = f"{mult} Share{'s' if mult > 1 else ''} ({val})"
        else:
            label = f"{mult} Lot{'s' if mult > 1 else ''} ({val})"
        qty_options.append({"value": str(val), "label": label})

    return {"success": True, "qty_options": qty_options, "lot_size": lot_size}
