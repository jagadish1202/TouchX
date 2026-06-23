from fastapi import APIRouter, Depends, status, HTTPException
from pydantic import BaseModel
from typing import Optional
import httpx
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.db.session import get_db
from app.db.models import User, Broker
from app.api.deps import get_current_user
from app.core.http_client import HttpClient

from .helpers import format_datetime_utc

from .router import router


class BrokerConnectPayload(BaseModel):
    broker_name: str
    client_id: str
    api_key: str
    api_secret: Optional[str] = None
    access_token: Optional[str] = None
    data_access_token: Optional[str] = None
    data_api_key: Optional[str] = None
    redirect_url: Optional[str] = None
    dhan_pin: Optional[str] = None
    account_tag: Optional[str] = None
    bind_ip: Optional[str] = None


class DhanConsumeConsentPayload(BaseModel):
    token_id: str


class ZerodhaGenerateSessionPayload(BaseModel):
    request_token: str


class AngelOneConsumeTokensPayload(BaseModel):
    auth_token: str
    feed_token: str
    refresh_token: Optional[str] = None


class UpstoxGenerateSessionPayload(BaseModel):
    code: str


class AliceBlueGenerateSessionPayload(BaseModel):
    auth_code: str
    user_id: str


class FyersGenerateSessionPayload(BaseModel):
    auth_code: str


class GrowwGenerateSessionPayload(BaseModel):
    auth_code: str


class ZebuGenerateSessionPayload(BaseModel):
    code: str


class ZebuBaseLoginPayload(BaseModel):
    password: str
    two_fa: str


class FivePaisaGenerateSessionPayload(BaseModel):
    request_token: str


class KotakNeoLoginPayload(BaseModel):
    totp: str
    mpin: str


@router.get("")
async def list_brokers(
    current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    """Fetch all brokers belonging to the currently authenticated user."""
    from datetime import datetime as dt, timezone as tz

    result = await db.execute(select(Broker).filter(Broker.user_id == current_user.id))
    user_brokers = result.scalars().all()

    # Auto-expire tokens that have passed their expiry time
    now_utc = dt.now(tz.utc).replace(tzinfo=None)
    needs_flush = False
    
    try:
        with open("debug_brokers.txt", "a") as f:
            f.write(f"\n=== LIST_BROKERS CALLED at {dt.now(tz.utc)} ===\n")
            for b in user_brokers:
                f.write(f"{b.broker_name}:{b.client_id} status={b.status}, generated_at={b.token_generated_at}, expires_at={b.token_expires_at}, now_utc={now_utc}\n")
    except Exception:
        pass

    for b in user_brokers:
        if b.status == "active" and b.token_expires_at and b.token_expires_at < now_utc:
            try:
                with open("debug_brokers.txt", "a") as f:
                    f.write(f"Expiring {b.broker_name} because expires_at {b.token_expires_at} < now_utc {now_utc}\n")
            except Exception:
                pass
            b.status = "inactive"
            needs_flush = True
        elif b.status == "active" and not b.token_generated_at:
            try:
                with open("debug_brokers.txt", "a") as f:
                    f.write(f"Expiring {b.broker_name} because token_generated_at is None\n")
            except Exception:
                pass
            b.status = "inactive"
            needs_flush = True
    if needs_flush:
        await db.commit()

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
                "bind_ip": b.bind_ip,
                "status": b.status,
                "token_generated_at": format_datetime_utc(b.token_generated_at),
                "token_expires_at": format_datetime_utc(b.token_expires_at),
                "created_at": format_datetime_utc(b.created_at),
                "updated_at": format_datetime_utc(b.updated_at),
            }
            for b in user_brokers
        ],
    }


@router.get("/test-dhan-ip")
async def test_dhan_ip(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Broker).filter(Broker.broker_name == "Dhan").limit(1))
    broker = result.scalar_one_or_none()
    if not broker:
        return {"error": "No Dhan broker found"}
    
    import httpx
    headers = {
        "access-token": broker.access_token,
        "Accept": "application/json",
        "Content-Type": "application/json"
    }
    
    with httpx.Client() as client:
        sync_resp = client.get("https://api.dhan.co/v2/ip/getIP", headers=headers)
        sync_data = sync_resp.json() if sync_resp.status_code == 200 else sync_resp.text
        
    from app.core.http_client import HttpClient
    client = HttpClient.get_client(force_ipv6=True)
    async_resp = await client.get("https://api.dhan.co/v2/ip/getIP", headers=headers)
    async_data = async_resp.json() if async_resp.status_code == 200 else async_resp.text
    
    return {
        "sync_detected": sync_data,
        "async_detected": async_data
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
        existing_broker.api_secret = payload.api_secret or ""
        existing_broker.access_token = payload.access_token
        existing_broker.data_access_token = payload.data_access_token
        existing_broker.data_api_key = payload.data_api_key
        existing_broker.redirect_url = payload.redirect_url
        existing_broker.dhan_pin = payload.dhan_pin
        existing_broker.account_tag = (
            payload.account_tag or f"{payload.broker_name} Account"
        )
        existing_broker.bind_ip = payload.bind_ip
        existing_broker.status = "inactive"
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
                "bind_ip": existing_broker.bind_ip,
                "status": existing_broker.status,
                "token_generated_at": format_datetime_utc(existing_broker.token_generated_at),
                "token_expires_at": format_datetime_utc(existing_broker.token_expires_at),
                "created_at": format_datetime_utc(existing_broker.created_at),
                "updated_at": format_datetime_utc(existing_broker.updated_at),
            },
        }

    new_broker = Broker(
        user_id=current_user.id,
        broker_name=payload.broker_name,
        client_id=payload.client_id,
        api_key=payload.api_key,
        api_secret=payload.api_secret or "",
        access_token=payload.access_token,
        data_access_token=payload.data_access_token,
        data_api_key=payload.data_api_key,
        redirect_url=payload.redirect_url,
        dhan_pin=payload.dhan_pin,
        account_tag=payload.account_tag or f"{payload.broker_name} Account",
        bind_ip=payload.bind_ip,
        status="inactive",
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
            "bind_ip": new_broker.bind_ip,
            "status": new_broker.status,
            "token_generated_at": format_datetime_utc(new_broker.token_generated_at),
            "token_expires_at": format_datetime_utc(new_broker.token_expires_at),
            "created_at": format_datetime_utc(new_broker.created_at),
            "updated_at": format_datetime_utc(new_broker.updated_at),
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

    now = dt.now(tz.utc).replace(tzinfo=None)
    broker.token_generated_at = now

    # Token expires at 11:59:59 PM IST on the same day
    ist_offset = tz(timedelta(hours=5, minutes=30))
    now_ist = dt.now(tz.utc).astimezone(ist_offset)
    end_of_day_ist = now_ist.replace(hour=23, minute=59, second=59, microsecond=0)
    broker.token_expires_at = end_of_day_ist.astimezone(tz.utc).replace(tzinfo=None)

    broker.status = "active"
    await db.commit()
    return {
        "success": True,
        "message": f"Daily token generated for {broker.broker_name}.",
        "broker": {
            "id": broker.id,
            "broker_name": broker.broker_name,
            "status": broker.status,
            "token_generated_at": format_datetime_utc(broker.token_generated_at),
            "token_expires_at": format_datetime_utc(broker.token_expires_at),
        },
    }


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
    client_id_clean = str(broker.client_id or "").strip()
    api_key_clean = str(broker.api_key or "").strip()
    api_secret_clean = str(broker.api_secret or "").strip()

    consent_url = (
        f"https://auth.dhan.co/app/generate-consent?client_id={client_id_clean}"
    )
    headers = {
        "app_id": api_key_clean,
        "app_secret": api_secret_clean,
        "appId": api_key_clean,
        "appSecret": api_secret_clean,
        "Content-Type": "application/json"
    }

    try:
        client = HttpClient.get_client(force_ipv6=False)
        response = await client.post(consent_url, headers=headers, timeout=30.0)

        if response.status_code != 200:
            error_detail = ""
            try:
                error_data = response.json()
                error_detail = error_data.get(
                    "message", error_data.get("errorMessage", error_data.get("error", ""))
                )
            except Exception:
                error_detail = response.text or ""
            
            if response.status_code == 401:
                detail_msg = f"Dhan API returned 401 (Unauthorized). Please check that your API Key (App ID) and API Secret match your Dhan Developer portal settings for Client ID {client_id_clean}."
                if error_detail:
                    detail_msg += f" Details: {error_detail}"
            else:
                detail_msg = f"Dhan API returned status {response.status_code}. {error_detail}"

            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Dhan consent generation failed: {detail_msg}",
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
        client = HttpClient.get_client(force_ipv6=False)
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

        if not access_token:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Dhan API did not return an access token. The consent may have expired or been already consumed.",
            )

        # Parse expiry time and update broker record
        from datetime import datetime as dt, timezone as tz, timedelta

        now = dt.now(tz.utc).replace(tzinfo=None)

        # Token expires at 11:59:59 PM IST on the same day, regardless of Dhan's expiry
        ist_offset = tz(timedelta(hours=5, minutes=30))
        now_ist = dt.now(tz.utc).astimezone(ist_offset)
        end_of_day_ist = now_ist.replace(hour=23, minute=59, second=59, microsecond=0)
        token_expires_at = end_of_day_ist.astimezone(tz.utc).replace(tzinfo=None)

        # Save to database
        broker.access_token = access_token
        broker.token_generated_at = now
        broker.token_expires_at = token_expires_at
        broker.status = "active"
        await db.commit()

        return {
            "success": True,
            "message": f"Dhan access token generated successfully. Valid until {token_expires_at.isoformat() if token_expires_at else 'N/A'}.",
            "broker": {
                "id": broker.id,
                "broker_name": broker.broker_name,
                "client_id": broker.client_id,
                "access_token": broker.access_token,
                "status": broker.status,
                "token_generated_at": format_datetime_utc(broker.token_generated_at),
                "token_expires_at": format_datetime_utc(broker.token_expires_at),
            },
        }

    except httpx.RequestError as e:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to connect to Dhan authentication server: {str(e)}",
        )


@router.post("/{broker_id}/zerodha/login-url")
async def zerodha_generate_login_url(
    broker_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Step 1: Generate the Zerodha Kite login URL for the user to authenticate."""
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Broker not found or does not belong to this account.",
        )

    if broker.broker_name.lower() != "zerodha":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This endpoint is only for Zerodha brokers.",
        )

    if not broker.api_key:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="API Key is required for Zerodha OAuth flow. Please update your broker settings.",
        )

    # Invalidate existing Kite session/access_token before generating a new login URL
    if broker.access_token:
        try:
            client = HttpClient.get_client(force_ipv6=False)
            await client.delete(
                "https://api.kite.trade/session/token",
                params={"api_key": broker.api_key, "access_token": broker.access_token},
                timeout=10.0,
            )
            # Clear the old token from the database
            broker.access_token = None
            broker.status = "inactive"
            await db.commit()
        except Exception:
            pass  # Ignore errors - old token may already be expired/invalid

    # Build the Kite Connect login URL
    # Note: Kite SSO will auto-login if user has an active kite.zerodha.com browser session.
    # There is no official KiteConnect parameter to force re-login.
    login_url = f"https://kite.zerodha.com/connect/login?v=3&api_key={broker.api_key}"

    return {
        "success": True,
        "login_url": login_url,
        "message": "Login URL generated. Redirect the user to the Zerodha Kite login page.",
    }


@router.post("/{broker_id}/zerodha/generate-session")
async def zerodha_generate_session(
    broker_id: str,
    payload: ZerodhaGenerateSessionPayload,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Step 2: Exchange the request_token from Zerodha callback for an access_token."""
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Broker not found or does not belong to this account.",
        )

    if broker.broker_name.lower() != "zerodha":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This endpoint is only for Zerodha brokers.",
        )

    if not broker.api_key or not broker.api_secret:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="API Key and API Secret are required. Please update your broker settings.",
        )

    # Compute checksum: SHA-256(api_key + request_token + api_secret)
    import hashlib

    checksum_input = broker.api_key + payload.request_token + broker.api_secret
    checksum = hashlib.sha256(checksum_input.encode("utf-8")).hexdigest()

    # Exchange request_token for access_token via KiteConnect API
    session_url = "https://api.kite.trade/session/token"
    form_data = {
        "api_key": broker.api_key,
        "request_token": payload.request_token,
        "checksum": checksum,
    }

    try:
        client = HttpClient.get_client(force_ipv6=False)
        response = await client.post(
            session_url,
            data=form_data,
            headers={"Content-Type": "application/x-www-form-urlencoded"},
            timeout=30.0,
        )

        if response.status_code != 200:
            error_detail = "Zerodha session generation failed."
            try:
                error_data = response.json()
                error_detail = error_data.get(
                    "message", error_data.get("error", error_detail)
                )
            except Exception:
                error_detail = f"Kite API returned status {response.status_code}"
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Zerodha token generation failed: {error_detail}",
            )

        kite_response = response.json()
        kite_data = kite_response.get("data", {})
        access_token = kite_data.get("access_token")

        if not access_token:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Kite API did not return an access token. The request_token may have expired or been already used.",
            )

        # Parse expiry and update broker record
        from datetime import datetime as dt, timezone as tz, timedelta

        now = dt.now(tz.utc).replace(tzinfo=None)

        # Token expires at 11:59:59 PM IST on the same day
        ist_offset = tz(timedelta(hours=5, minutes=30))
        now_ist = dt.now(tz.utc).astimezone(ist_offset)
        end_of_day_ist = now_ist.replace(hour=23, minute=59, second=59, microsecond=0)
        token_expires_at = end_of_day_ist.astimezone(tz.utc).replace(tzinfo=None)

        # Save to database
        broker.access_token = access_token
        broker.token_generated_at = now
        broker.token_expires_at = token_expires_at
        broker.status = "active"
        await db.commit()

        try:
            with open("debug_brokers.txt", "a") as f:
                f.write(f"\n=== ZERODHA SESSION GENERATED ===\n")
                f.write(f"ID={broker.id}, Name={broker.broker_name}, token={access_token[:10]}..., now={now}, expires={token_expires_at}\n")
        except Exception:
            pass

        return {
            "success": True,
            "message": f"Zerodha access token generated successfully. Valid until {token_expires_at.isoformat() if token_expires_at else 'N/A'}.",
            "broker": {
                "id": broker.id,
                "broker_name": broker.broker_name,
                "client_id": broker.client_id,
                "access_token": broker.access_token,
                "status": broker.status,
                "token_generated_at": format_datetime_utc(broker.token_generated_at),
                "token_expires_at": format_datetime_utc(broker.token_expires_at),
            },
        }

    except httpx.RequestError as e:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to connect to Zerodha Kite API: {str(e)}",
        )


@router.post("/{broker_id}/angelone/login-url")
async def angelone_generate_login_url(
    broker_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Step 1: Generate the Angel One login URL for the user to authenticate."""
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Broker not found or does not belong to this account.",
        )

    if broker.broker_name.lower() not in ["angelone", "angel one"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This endpoint is only for Angel One brokers.",
        )

    if not broker.api_key:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="API Key is required for Angel One OAuth flow. Please update your broker settings.",
        )

    # Build the SmartAPI publisher login URL
    # Format: https://smartapi.angelone.in/publisher-login?api_key=xxx&redirect_url=yyy&state=statevariable
    import urllib.parse
    
    redirect_url = broker.redirect_url or "http://localhost:5173/angelone/callback"
    encoded_redirect = urllib.parse.quote_plus(redirect_url)
    
    login_url = f"https://smartapi.angelone.in/publisher-login?api_key={broker.api_key}&redirect_url={encoded_redirect}&state=live"

    return {
        "success": True,
        "login_url": login_url,
        "message": "Login URL generated. Redirect the user to the Angel One login page.",
    }


@router.post("/{broker_id}/angelone/consume-tokens")
async def angelone_consume_tokens(
    broker_id: str,
    payload: AngelOneConsumeTokensPayload,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Step 2: Consume/save the auth_token and feed_token returned from Angel One callback."""
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Broker not found or does not belong to this account.",
        )

    if broker.broker_name.lower() not in ["angelone", "angel one"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This endpoint is only for Angel One brokers.",
        )

    # Update access token and other fields
    from datetime import datetime as dt, timezone as tz, timedelta

    now = dt.now(tz.utc).replace(tzinfo=None)

    # Token expires at 11:59:59 PM IST on the same day
    ist_offset = tz(timedelta(hours=5, minutes=30))
    now_ist = dt.now(tz.utc).astimezone(ist_offset)
    end_of_day_ist = now_ist.replace(hour=23, minute=59, second=59, microsecond=0)
    token_expires_at = end_of_day_ist.astimezone(tz.utc).replace(tzinfo=None)

    # Save to database
    broker.access_token = payload.auth_token
    broker.data_access_token = payload.feed_token
    broker.token_generated_at = now
    broker.token_expires_at = token_expires_at
    broker.status = "active"
    await db.commit()

    try:
        with open("debug_brokers.txt", "a") as f:
            f.write(f"\n=== ANGEL ONE SESSION GENERATED ===\n")
            f.write(f"ID={broker.id}, Name={broker.broker_name}, token={payload.auth_token[:10]}..., now={now}, expires={token_expires_at}\n")
    except Exception:
        pass

    return {
        "success": True,
        "message": f"Angel One access token generated successfully. Valid until {token_expires_at.isoformat() if token_expires_at else 'N/A'}.",
        "broker": {
            "id": broker.id,
            "broker_name": broker.broker_name,
            "client_id": broker.client_id,
            "access_token": broker.access_token,
            "data_access_token": broker.data_access_token,
            "status": broker.status,
            "token_generated_at": format_datetime_utc(broker.token_generated_at),
            "token_expires_at": format_datetime_utc(broker.token_expires_at),
        },
    }


@router.post("/{broker_id}/upstox/login-url")
async def upstox_generate_login_url(
    broker_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Step 1: Generate the Upstox login URL for the user to authenticate."""
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Broker not found or does not belong to this account.",
        )

    if broker.broker_name.lower() != "upstox":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This endpoint is only for Upstox brokers.",
        )

    if not broker.api_key:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="API Key is required for Upstox OAuth flow. Please update your broker settings.",
        )

    # Invalidate existing Upstox session/access_token before generating a new login URL
    if broker.access_token:
        broker.access_token = None
        broker.status = "inactive"
        await db.commit()

    # Build the Upstox login URL
    redirect_url = broker.redirect_url or "http://localhost:5173/upstox/callback"
    import urllib.parse
    encoded_redirect = urllib.parse.quote_plus(redirect_url)
    
    login_url = (
        f"https://api.upstox.com/v2/login/authorization/dialog"
        f"?response_type=code&client_id={broker.api_key}&redirect_uri={encoded_redirect}"
    )

    return {
        "success": True,
        "login_url": login_url,
        "message": "Login URL generated. Redirect the user to the Upstox login page.",
    }


@router.post("/{broker_id}/upstox/generate-session")
async def upstox_generate_session(
    broker_id: str,
    payload: UpstoxGenerateSessionPayload,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Step 2: Exchange the code from Upstox callback for an access_token."""
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Broker not found or does not belong to this account.",
        )

    if broker.broker_name.lower() != "upstox":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This endpoint is only for Upstox brokers.",
        )

    if not broker.api_key or not broker.api_secret:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="API Key and API Secret are required. Please update your broker settings.",
        )

    # Exchange code for access_token via Upstox API
    session_url = "https://api.upstox.com/v2/login/authorization/token"
    redirect_url = broker.redirect_url or "http://localhost:5173/upstox/callback"
    form_data = {
        "code": payload.code,
        "client_id": broker.api_key,
        "client_secret": broker.api_secret,
        "redirect_uri": redirect_url,
        "grant_type": "authorization_code",
    }

    try:
        client = HttpClient.get_client(force_ipv6=False)
        response = await client.post(
            session_url,
            data=form_data,
            headers={
                "Content-Type": "application/x-www-form-urlencoded",
                "accept": "application/json"
            },
            timeout=30.0,
        )

        if response.status_code != 200:
            error_detail = "Upstox session generation failed."
            try:
                error_data = response.json()
                error_detail = error_data.get(
                    "errors", [{}])[0].get("message", error_detail)
            except Exception:
                error_detail = f"Upstox API returned status {response.status_code}"
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Upstox token generation failed: {error_detail}",
            )

        upstox_response = response.json()
        access_token = upstox_response.get("access_token")

        if not access_token:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Upstox API did not return an access token. The code may have expired or been already used.",
            )

        # Parse expiry and update broker record
        from datetime import datetime as dt, timezone as tz, timedelta

        now = dt.now(tz.utc).replace(tzinfo=None)

        # Token expires at 11:59:59 PM IST on the same day
        ist_offset = tz(timedelta(hours=5, minutes=30))
        now_ist = dt.now(tz.utc).astimezone(ist_offset)
        end_of_day_ist = now_ist.replace(hour=23, minute=59, second=59, microsecond=0)
        token_expires_at = end_of_day_ist.astimezone(tz.utc).replace(tzinfo=None)

        # Save to database
        broker.access_token = access_token
        broker.token_generated_at = now
        broker.token_expires_at = token_expires_at
        broker.status = "active"
        await db.commit()

        try:
            with open("debug_brokers.txt", "a") as f:
                f.write(f"\n=== UPSTOX SESSION GENERATED ===\n")
                f.write(f"ID={broker.id}, Name={broker.broker_name}, token={access_token[:10]}..., now={now}, expires={token_expires_at}\n")
        except Exception:
            pass

        return {
            "success": True,
            "message": f"Upstox access token generated successfully. Valid until {token_expires_at.isoformat() if token_expires_at else 'N/A'}.",
            "broker": {
                "id": broker.id,
                "broker_name": broker.broker_name,
                "client_id": broker.client_id,
                "access_token": broker.access_token,
                "status": broker.status,
                "token_generated_at": format_datetime_utc(broker.token_generated_at),
                "token_expires_at": format_datetime_utc(broker.token_expires_at),
            },
        }

    except httpx.RequestError as e:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to connect to Upstox API: {str(e)}",
        )


@router.post("/{broker_id}/aliceblue/login-url")
async def aliceblue_generate_login_url(
    broker_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Step 1: Generate the Alice Blue login URL for the user to authenticate."""
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Broker not found or does not belong to this account.",
        )

    if broker.broker_name.lower() not in ["aliceblue", "alice_blue", "alice blue"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This endpoint is only for Alice Blue brokers.",
        )

    if not broker.api_key:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="API Key (App Code) is required for Alice Blue flow. Please update your broker settings.",
        )

    # Invalidate existing session/access_token before generating a new login URL
    if broker.access_token:
        broker.access_token = None
        broker.status = "inactive"
        await db.commit()

    # Build the Alice Blue login URL
    login_url = f"https://ant.aliceblueonline.com/?appcode={broker.api_key}"

    return {
        "success": True,
        "login_url": login_url,
        "message": "Login URL generated. Redirect the user to the Alice Blue login page.",
    }


@router.post("/{broker_id}/aliceblue/generate-session")
async def aliceblue_generate_session(
    broker_id: str,
    payload: AliceBlueGenerateSessionPayload,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Step 2: Exchange the authCode and userId from Alice Blue callback for an access_token."""
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Broker not found or does not belong to this account.",
        )

    if broker.broker_name.lower() not in ["aliceblue", "alice_blue", "alice blue"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This endpoint is only for Alice Blue brokers.",
        )

    if not broker.api_secret:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="API Secret is required. Please update your broker settings.",
        )

    # Compute checksum: SHA-256(user_id + auth_code + api_secret)
    import hashlib

    checksum_input = payload.user_id + payload.auth_code + broker.api_secret
    checksum = hashlib.sha256(checksum_input.encode("utf-8")).hexdigest()

    session_url = "https://a3.aliceblueonline.com/open-api/od/v1/vendor/getUserDetails"
    headers = {"Content-Type": "application/json"}
    json_data = {"checkSum": checksum}

    try:
        client = HttpClient.get_client(force_ipv6=False)
        response = await client.post(
            session_url,
            headers=headers,
            json=json_data,
            timeout=30.0,
        )

        if response.status_code != 200:
            error_detail = "Alice Blue session generation failed."
            try:
                error_data = response.json()
                error_detail = error_data.get("emsg", f"Alice Blue API returned status {response.status_code}")
            except Exception:
                error_detail = f"Alice Blue API returned status {response.status_code}"
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Alice Blue token generation failed: {error_detail}",
            )

        resp_data = response.json()
        if resp_data.get("stat") != "Ok":
            error_detail = resp_data.get("emsg", "Alice Blue session generation was not successful.")
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Alice Blue token generation failed: {error_detail}",
            )

        access_token = resp_data.get("userSession")
        if not access_token:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Alice Blue API did not return userSession.",
            )

        # Parse expiry and update broker record
        from datetime import datetime as dt, timezone as tz, timedelta

        now = dt.now(tz.utc).replace(tzinfo=None)

        # Token expires at 11:59:59 PM IST on the same day
        ist_offset = tz(timedelta(hours=5, minutes=30))
        now_ist = dt.now(tz.utc).astimezone(ist_offset)
        end_of_day_ist = now_ist.replace(hour=23, minute=59, second=59, microsecond=0)
        token_expires_at = end_of_day_ist.astimezone(tz.utc).replace(tzinfo=None)

        # Save to database
        broker.access_token = access_token
        broker.token_generated_at = now
        broker.token_expires_at = token_expires_at
        broker.status = "active"
        await db.commit()

        try:
            with open("debug_brokers.txt", "a") as f:
                f.write(f"\n=== ALICE BLUE SESSION GENERATED ===\n")
                f.write(f"ID={broker.id}, Name={broker.broker_name}, token={access_token[:10]}..., now={now}, expires={token_expires_at}\n")
        except Exception:
            pass

        return {
            "success": True,
            "message": f"Alice Blue access token generated successfully. Valid until {token_expires_at.isoformat() if token_expires_at else 'N/A'}.",
            "broker": {
                "id": broker.id,
                "broker_name": broker.broker_name,
                "client_id": broker.client_id,
                "access_token": broker.access_token,
                "status": broker.status,
                "token_generated_at": format_datetime_utc(broker.token_generated_at),
                "token_expires_at": format_datetime_utc(broker.token_expires_at),
            },
        }

    except httpx.RequestError as e:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to connect to Alice Blue API: {str(e)}",
        )


@router.post("/{broker_id}/fyers/login-url")
async def fyers_generate_login_url(
    broker_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Step 1: Generate the Fyers login URL for the user to authenticate."""
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Broker not found or does not belong to this account.",
        )

    if broker.broker_name.lower() != "fyers":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This endpoint is only for Fyers brokers.",
        )

    if not broker.api_key:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="API Key (App ID) is required for Fyers OAuth flow. Please update your broker settings.",
        )

    # Invalidate existing session/access_token before generating a new login URL
    if broker.access_token:
        broker.access_token = None
        broker.status = "inactive"
        await db.commit()

    # Build the Fyers v3 login URL
    import urllib.parse

    redirect_url = broker.redirect_url or "http://localhost:5173/fyers/callback"
    encoded_redirect = urllib.parse.quote_plus(redirect_url)

    login_url = (
        f"https://api-t1.fyers.in/api/v3/generate-authcode"
        f"?client_id={broker.api_key}&redirect_uri={encoded_redirect}&response_type=code&state=touchx"
    )

    return {
        "success": True,
        "login_url": login_url,
        "message": "Login URL generated. Redirect the user to the Fyers login page.",
    }


@router.post("/{broker_id}/fyers/generate-session")
async def fyers_generate_session(
    broker_id: str,
    payload: FyersGenerateSessionPayload,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Step 2: Exchange the auth_code from Fyers callback for an access_token."""
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Broker not found or does not belong to this account.",
        )

    if broker.broker_name.lower() != "fyers":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This endpoint is only for Fyers brokers.",
        )

    if not broker.api_key or not broker.api_secret:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="API Key (App ID) and API Secret are required. Please update your broker settings.",
        )

    # Compute appIdHash: SHA-256(client_id:secret_key) per Fyers API v3 spec
    import hashlib

    hash_input = f"{broker.api_key}:{broker.api_secret}"
    app_id_hash = hashlib.sha256(hash_input.encode("utf-8")).hexdigest()

    # Exchange auth_code for access_token via Fyers API v3
    session_url = "https://api-t1.fyers.in/api/v3/validate-authcode"
    json_data = {
        "grant_type": "authorization_code",
        "appIdHash": app_id_hash,
        "code": payload.auth_code,
    }

    try:
        client = HttpClient.get_client(force_ipv6=False)
        response = await client.post(
            session_url,
            json=json_data,
            headers={"Content-Type": "application/json"},
            timeout=30.0,
        )

        if response.status_code != 200:
            error_detail = "Fyers session generation failed."
            try:
                error_data = response.json()
                error_detail = error_data.get(
                    "message", error_data.get("error", error_detail)
                )
            except Exception:
                error_detail = f"Fyers API returned status {response.status_code}"
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Fyers token generation failed: {error_detail}",
            )

        fyers_response = response.json()
        access_token = fyers_response.get("access_token")

        if not access_token:
            error_msg = fyers_response.get("message", "Fyers API did not return an access token.")
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Fyers token generation failed: {error_msg}",
            )

        # Parse expiry and update broker record
        from datetime import datetime as dt, timezone as tz, timedelta

        now = dt.now(tz.utc).replace(tzinfo=None)

        # Token expires at 11:59:59 PM IST on the same day
        ist_offset = tz(timedelta(hours=5, minutes=30))
        now_ist = dt.now(tz.utc).astimezone(ist_offset)
        end_of_day_ist = now_ist.replace(hour=23, minute=59, second=59, microsecond=0)
        token_expires_at = end_of_day_ist.astimezone(tz.utc).replace(tzinfo=None)

        # Save to database
        broker.access_token = access_token
        broker.token_generated_at = now
        broker.token_expires_at = token_expires_at
        broker.status = "active"
        await db.commit()

        try:
            with open("debug_brokers.txt", "a") as f:
                f.write(f"\n=== FYERS SESSION GENERATED ===\n")
                f.write(f"ID={broker.id}, Name={broker.broker_name}, token={access_token[:10]}..., now={now}, expires={token_expires_at}\n")
        except Exception:
            pass

        return {
            "success": True,
            "message": f"Fyers access token generated successfully. Valid until {token_expires_at.isoformat() if token_expires_at else 'N/A'}.",
            "broker": {
                "id": broker.id,
                "broker_name": broker.broker_name,
                "client_id": broker.client_id,
                "access_token": broker.access_token,
                "status": broker.status,
                "token_generated_at": format_datetime_utc(broker.token_generated_at),
                "token_expires_at": format_datetime_utc(broker.token_expires_at),
            },
        }

    except httpx.RequestError as e:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to connect to Fyers API: {str(e)}",
        )


@router.post("/{broker_id}/groww/login-url")
async def groww_generate_login_url(
    broker_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Step 1: Generate the Groww login URL/developer console URL."""
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Broker not found or does not belong to this account.",
        )

    if broker.broker_name.lower() != "groww":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This endpoint is only for Groww brokers.",
        )

    return {
        "success": True,
        "login_url": "https://groww.in/trade-api/api-keys",
        "message": "Click to open the Groww Developer Console.",
    }


@router.post("/{broker_id}/groww/generate-session")
async def groww_generate_session(
    broker_id: str,
    payload: Optional[GrowwGenerateSessionPayload] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Step 2: Generate the Groww session token using client_id, api_key, and api_secret, or a passed auth_code."""
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Broker not found or does not belong to this account.",
        )

    if broker.broker_name.lower() != "groww":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This endpoint is only for Groww brokers.",
        )

    access_token = None

    # Check if we were passed a direct token or code
    if payload and payload.auth_code:
        raw_code = payload.auth_code.strip()
        # If it looks like a JWT token or long token, use it directly
        if raw_code.startswith("eyJ") or len(raw_code) > 40:
            access_token = raw_code

    # If no token could be extracted from payload, do programmatic backend fetch
    if not access_token:
        if not broker.api_key or not broker.api_secret:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="API Key and API Secret are required. Please update your broker settings.",
            )

        import hashlib
        import time

        timestamp = str(int(time.time()))
        hash_input = f"{broker.api_secret}{timestamp}"
        checksum = hashlib.sha256(hash_input.encode("utf-8")).hexdigest()

        session_url = "https://api.groww.in/v1/token/api/access"
        headers = {
            "Authorization": f"Bearer {broker.api_key}",
            "Content-Type": "application/json",
        }
        json_data = {
            "key_type": "approval",
            "checksum": checksum,
            "timestamp": timestamp,
        }

        try:
            client = HttpClient.get_client(force_ipv6=False)
            response = await client.post(
                session_url,
                json=json_data,
                headers=headers,
                timeout=30.0,
            )

            if response.status_code != 200:
                # If backend exchange failed but payload had a code, fall back to code as token
                if payload and payload.auth_code:
                    access_token = payload.auth_code.strip()
                else:
                    error_detail = "Groww session generation failed."
                    try:
                        error_data = response.json()
                        error_detail = error_data.get(
                            "message", error_data.get("error", error_detail)
                        )
                    except Exception:
                        error_detail = f"Groww API returned status {response.status_code}"
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Groww token generation failed: {error_detail}",
                    )
            else:
                groww_response = response.json()
                access_token = groww_response.get("access_token")
                if not access_token and "data" in groww_response:
                    access_token = groww_response["data"].get("access_token")

        except httpx.RequestError as e:
            if payload and payload.auth_code:
                access_token = payload.auth_code.strip()
            else:
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail=f"Failed to connect to Groww API: {str(e)}",
                )

    if not access_token:
        # Last resort fallback if payload exists
        if payload and payload.auth_code:
            access_token = payload.auth_code.strip()
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Could not generate or retrieve access token.",
            )

    # Parse expiry and update broker record
    from datetime import datetime as dt, timezone as tz, timedelta

    now = dt.now(tz.utc).replace(tzinfo=None)

    # Token expires at 11:59:59 PM IST on the same day
    ist_offset = tz(timedelta(hours=5, minutes=30))
    now_ist = dt.now(tz.utc).astimezone(ist_offset)
    end_of_day_ist = now_ist.replace(hour=23, minute=59, second=59, microsecond=0)
    token_expires_at = end_of_day_ist.astimezone(tz.utc).replace(tzinfo=None)

    # Save to database
    broker.access_token = access_token
    broker.token_generated_at = now
    broker.token_expires_at = token_expires_at
    broker.status = "active"
    await db.commit()

    try:
        with open("debug_brokers.txt", "a") as f:
            f.write(f"\n=== GROWW SESSION GENERATED ===\n")
            f.write(f"ID={broker.id}, Name={broker.broker_name}, token={access_token[:10]}..., now={now}, expires={token_expires_at}\n")
    except Exception:
        pass

    return {
        "success": True,
        "message": f"Groww access token generated successfully. Valid until {token_expires_at.isoformat() if token_expires_at else 'N/A'}.",
        "broker": {
            "id": broker.id,
            "broker_name": broker.broker_name,
            "client_id": broker.client_id,
            "access_token": broker.access_token,
            "status": broker.status,
            "token_generated_at": format_datetime_utc(broker.token_generated_at),
            "token_expires_at": format_datetime_utc(broker.token_expires_at),
        },
    }


@router.post("/{broker_id}/zebu/login-url")
async def zebu_generate_login_url(
    broker_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Step 1: Generate the Zebu login URL for the user to authenticate."""
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Broker not found or does not belong to this account.",
        )

    if broker.broker_name.lower() != "zebu":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This endpoint is only for Zebu brokers.",
        )

    if not broker.api_key:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="API Key is required for Zebu OAuth flow. Please update your broker settings.",
        )

    # Invalidate existing session/access_token before generating a new login URL
    if broker.access_token:
        broker.access_token = None
        broker.status = "inactive"
        await db.commit()

    # Build the Zebu login URL
    redirect_url = broker.redirect_url or "http://localhost:5173/zebu/callback"
    import urllib.parse
    encoded_redirect = urllib.parse.quote_plus(redirect_url)
    
    login_url = (
        f"https://go.mynt.in/OAuthlogin/authorize/oauth"
        f"?client_id={broker.api_key}&redirect_uri={encoded_redirect}&state=touchx"
    )

    return {
        "success": True,
        "login_url": login_url,
        "message": "Login URL generated. Redirect the user to the Zebu login page.",
    }


@router.post("/{broker_id}/zebu/generate-session")
async def zebu_generate_session(
    broker_id: str,
    payload: ZebuGenerateSessionPayload,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Step 2: Exchange the code from Zebu callback for an access_token."""
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Broker not found or does not belong to this account.",
        )

    if broker.broker_name.lower() != "zebu":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This endpoint is only for Zebu brokers.",
        )

    if not broker.api_key:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="API Key is required. Please update your broker settings.",
        )

    # Compute checksum: SHA-256(api_key + secret_key + code)
    import hashlib
    api_secret = broker.api_secret or ""
    checksum_input = broker.api_key + api_secret + payload.code
    checksum = hashlib.sha256(checksum_input.encode("utf-8")).hexdigest()

    # Exchange code for access_token via GenAcsTok API
    session_url = "https://go.mynt.in/NorenWClientAPI/GenAcsTok"
    import json
    form_data = {
        "jData": json.dumps({
            "uid": broker.client_id,
            "code": payload.code,
            "checksum": checksum
        })
    }

    try:
        client = HttpClient.get_client(force_ipv6=False)
        response = await client.post(
            session_url,
            data=form_data,
            headers={
                "Content-Type": "application/x-www-form-urlencoded",
                "accept": "application/json"
            },
            timeout=30.0,
        )

        if response.status_code != 200:
            error_detail = "Zebu session generation failed."
            try:
                error_data = response.json()
                error_detail = error_data.get("emsg", f"Zebu API returned status {response.status_code}")
            except Exception:
                error_detail = f"Zebu API returned status {response.status_code}"
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Zebu token generation failed: {error_detail}",
            )

        zebu_response = response.json()
        if zebu_response.get("stat") != "Ok":
            error_msg = zebu_response.get("emsg", "Zebu session generation was not successful.")
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Zebu token generation failed: {error_msg}",
            )

        access_token = zebu_response.get("susertoken")
        if not access_token:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Zebu API did not return a session token (susertoken).",
            )

        # Parse expiry and update broker record
        from datetime import datetime as dt, timezone as tz, timedelta

        now = dt.now(tz.utc).replace(tzinfo=None)

        # Token expires at 11:59:59 PM IST on the same day
        ist_offset = tz(timedelta(hours=5, minutes=30))
        now_ist = dt.now(tz.utc).astimezone(ist_offset)
        end_of_day_ist = now_ist.replace(hour=23, minute=59, second=59, microsecond=0)
        token_expires_at = end_of_day_ist.astimezone(tz.utc).replace(tzinfo=None)

        # Save to database
        broker.access_token = access_token
        broker.token_generated_at = now
        broker.token_expires_at = token_expires_at
        broker.status = "active"
        await db.commit()

        try:
            with open("debug_brokers.txt", "a") as f:
                f.write(f"\n=== ZEBU SESSION GENERATED ===\n")
                f.write(f"ID={broker.id}, Name={broker.broker_name}, token={access_token[:10]}..., now={now}, expires={token_expires_at}\n")
        except Exception:
            pass

        return {
            "success": True,
            "message": f"Zebu access token generated successfully. Valid until {token_expires_at.isoformat() if token_expires_at else 'N/A'}.",
            "broker": {
                "id": broker.id,
                "broker_name": broker.broker_name,
                "client_id": broker.client_id,
                "access_token": broker.access_token,
                "status": broker.status,
                "token_generated_at": format_datetime_utc(broker.token_generated_at),
                "token_expires_at": format_datetime_utc(broker.token_expires_at),
            },
        }

    except httpx.RequestError as e:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to connect to Zebu API: {str(e)}",
        )

@router.post("/{broker_id}/zebu/base-login")
async def zebu_base_login(
    broker_id: str,
    payload: ZebuBaseLoginPayload,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Generate a Zebu session token (susertoken) using Base credentials (password + TOTP)."""
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Broker not found or does not belong to this account.",
        )

    if broker.broker_name.lower() != "zebu":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This endpoint is only for Zebu brokers.",
        )

    import hashlib
    import json
    
    # Compute password hash and app key hash
    pwd_hash = hashlib.sha256(payload.password.encode("utf-8")).hexdigest()
    appkey_input = f"{broker.client_id}|{broker.api_key}"
    appkey_hash = hashlib.sha256(appkey_input.encode("utf-8")).hexdigest()

    jdata = {
        "apkversion": "1.0.8",
        "uid": broker.client_id,
        "pwd": pwd_hash,
        "factor2": payload.two_fa,
        "vc": broker.api_secret or "",
        "appkey": appkey_hash,
        "imei": "Touchx_API",
        "source": "API"
    }
    
    payload_str = f"jData={json.dumps(jdata)}"

    host = "go.mynt.in"
    if broker.api_secret and len(broker.api_secret) > 20:
        host = "api.zebuetrade.com"

    session_url = f"https://{host}/NorenWClientTP/QuickAuth"

    try:
        client = HttpClient.get_client(force_ipv6=False)
        response = await client.post(
            session_url,
            content=payload_str,
            headers={
                "Content-Type": "application/json",
                "accept": "application/json"
            },
            timeout=30.0,
        )

        if response.status_code != 200:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Zebu Base login failed: API returned status {response.status_code}. URL={session_url}, Payload={payload_str}, Resp={response.text}",
            )

        zebu_response = response.json()
        if zebu_response.get("stat") != "Ok":
            q = select(Broker).filter(Broker.broker_name.ilike("zebu"))
            res = await db.execute(q)
            all_zebu = res.scalars().all()
            debug_info = [f"{b.client_id}: Key={b.api_key}, Secret={b.api_secret}" for b in all_zebu]
            debug_str = " | ".join(debug_info)
            error_msg = zebu_response.get("emsg", "Zebu Base credentials authentication failed.")
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Zebu Base login failed: {error_msg}. Zebu Brokers Configs: {debug_str}",
            )

        access_token = zebu_response.get("susertoken")
        if not access_token:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Zebu API did not return a session token (susertoken).",
            )

        # Parse expiry and update broker record
        from datetime import datetime as dt, timezone as tz, timedelta
        now = dt.now(tz.utc).replace(tzinfo=None)

        # Token expires at 11:59:59 PM IST on the same day
        ist_offset = tz(timedelta(hours=5, minutes=30))
        now_ist = dt.now(tz.utc).astimezone(ist_offset)
        end_of_day_ist = now_ist.replace(hour=23, minute=59, second=59, microsecond=0)
        token_expires_at = end_of_day_ist.astimezone(tz.utc).replace(tzinfo=None)

        broker.access_token = access_token
        broker.token_generated_at = now
        broker.token_expires_at = token_expires_at
        broker.status = "active"
        await db.commit()

        try:
            with open("debug_brokers.txt", "a") as f:
                f.write(f"\n=== ZEBU BASE SESSION GENERATED ===\n")
                f.write(f"ID={broker.id}, Name={broker.broker_name}, token={access_token[:10]}..., now={now}, expires={token_expires_at}\n")
        except Exception:
            pass

        return {
            "success": True,
            "message": f"Zebu Base session token generated successfully. Valid until {token_expires_at.isoformat()}.",
            "broker": {
                "id": broker.id,
                "broker_name": broker.broker_name,
                "client_id": broker.client_id,
                "access_token": broker.access_token,
                "status": broker.status,
                "token_generated_at": format_datetime_utc(broker.token_generated_at),
                "token_expires_at": format_datetime_utc(broker.token_expires_at),
            },
        }

    except httpx.RequestError as e:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to connect to Zebu API: {str(e)}",
        )

@router.post("/{broker_id}/fivepaisa/login-url")
async def fivepaisa_generate_login_url(
    broker_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Step 1: Generate the 5Paisa OAuth login URL for the user to authenticate."""
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Broker not found or does not belong to this account.",
        )

    if broker.broker_name.lower() not in ["fivepaisa", "5paisa"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This endpoint is only for 5Paisa brokers.",
        )

    if not broker.api_key:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="API Key (VendorKey) is required for 5Paisa OAuth flow. Please update your broker settings.",
        )

    # Invalidate existing session/access_token before generating a new login URL
    if broker.access_token:
        broker.access_token = None
        broker.status = "inactive"
        await db.commit()

    # Build the 5Paisa login URL
    redirect_url = broker.redirect_url or "http://localhost:5173/fivepaisa/callback"
    import urllib.parse
    encoded_redirect = urllib.parse.quote_plus(redirect_url)
    
    login_url = (
        f"https://dev-openapi.5paisa.com/WebVendorLogin/VLogin/Index"
        f"?VendorKey={broker.api_key}&ResponseURL={encoded_redirect}&State=touchx"
    )

    return {
        "success": True,
        "login_url": login_url,
        "message": "Login URL generated. Redirect the user to the 5Paisa login page.",
    }


@router.post("/{broker_id}/fivepaisa/generate-session")
async def fivepaisa_generate_session(
    broker_id: str,
    payload: FivePaisaGenerateSessionPayload,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Step 2: Exchange the RequestToken from 5Paisa callback for an access_token."""
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Broker not found or does not belong to this account.",
        )

    if broker.broker_name.lower() not in ["fivepaisa", "5paisa"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This endpoint is only for 5Paisa brokers.",
        )

    if not broker.api_key or not broker.api_secret or not broker.client_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="API Key, API Secret (EncryKey), and Client ID (UserId) are required. Please update your broker settings.",
        )

    # Exchange RequestToken for AccessToken via 5Paisa API
    session_url = "https://Openapi.5paisa.com/VendorsAPI/Service1.svc/GetAccessToken"
    json_data = {
        "head": {
            "Key": broker.api_key
        },
        "body": {
            "RequestToken": payload.request_token,
            "EncryKey": broker.api_secret,
            "UserId": broker.client_id
        }
    }

    try:
        client = HttpClient.get_client(force_ipv6=False)
        response = await client.post(
            session_url,
            json=json_data,
            headers={
                "Content-Type": "application/json",
                "accept": "application/json"
            },
            timeout=30.0,
        )

        if response.status_code != 200:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"5Paisa API returned status {response.status_code}",
            )

        resp_data = response.json()
        body_data = resp_data.get("body", {})
        head_data = resp_data.get("head", {})

        if head_data.get("Status") != 0 or body_data.get("Status") != 0:
            error_msg = body_data.get("Message", head_data.get("StatusDescription", "5Paisa session generation was not successful."))
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"5Paisa token generation failed: {error_msg}",
            )

        access_token = body_data.get("AccessToken")
        if not access_token:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="5Paisa API did not return an AccessToken.",
            )

        # Parse expiry and update broker record
        from datetime import datetime as dt, timezone as tz, timedelta

        now = dt.now(tz.utc).replace(tzinfo=None)

        # Token expires at 11:59:59 PM IST on the same day
        ist_offset = tz(timedelta(hours=5, minutes=30))
        now_ist = dt.now(tz.utc).astimezone(ist_offset)
        end_of_day_ist = now_ist.replace(hour=23, minute=59, second=59, microsecond=0)
        token_expires_at = end_of_day_ist.astimezone(tz.utc).replace(tzinfo=None)

        # Save to database
        broker.access_token = access_token
        broker.token_generated_at = now
        broker.token_expires_at = token_expires_at
        broker.status = "active"
        await db.commit()

        try:
            with open("debug_brokers.txt", "a") as f:
                f.write(f"\n=== 5PAISA SESSION GENERATED ===\n")
                f.write(f"ID={broker.id}, Name={broker.broker_name}, token={access_token[:10]}..., now={now}, expires={token_expires_at}\n")
        except Exception:
            pass

        return {
            "success": True,
            "message": f"5Paisa access token generated successfully. Valid until {token_expires_at.isoformat() if token_expires_at else 'N/A'}.",
            "broker": {
                "id": broker.id,
                "broker_name": broker.broker_name,
                "client_id": broker.client_id,
                "access_token": broker.access_token,
                "status": broker.status,
                "token_generated_at": format_datetime_utc(broker.token_generated_at),
                "token_expires_at": format_datetime_utc(broker.token_expires_at),
            },
        }

    except httpx.RequestError as e:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to connect to 5Paisa API: {str(e)}",
        )


@router.post("/{broker_id}/kotakneo/totp-login")
async def kotakneo_totp_login(
    broker_id: str,
    payload: KotakNeoLoginPayload,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Generate a Kotak Neo session token using TOTP + MPIN authentication."""
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Broker not found or does not belong to this account.",
        )

    if broker.broker_name.lower() not in ["kotak neo", "kotakneo"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This endpoint is only for Kotak Neo brokers.",
        )

    if not broker.api_key:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Consumer Key (API Key) is required. Please update your broker settings.",
        )

    # Kotak Neo uses api_key as consumer_key (Token), client_id as UCC, data_access_token as mobile_number
    consumer_key = broker.api_key
    consumer_secret = broker.api_secret or ""
    ucc = broker.client_id
    mobile_number = broker.data_access_token or ""  # mobile number stored in data_access_token field

    try:
        client = HttpClient.get_client(force_ipv6=False)

        # Step 1: TOTP Login - get session token / view token
        totp_login_url = "https://napi.kotaksecurities.com/oauth2/token"
        totp_login_data = {
            "grant_type": "password",
            "username": ucc,
            "password": payload.totp,
        }
        totp_login_headers = {
            "Content-Type": "application/x-www-form-urlencoded",
            "Authorization": f"Basic {__import__('base64').b64encode(f'{consumer_key}:{consumer_secret}'.encode()).decode()}",
        }

        response = await client.post(
            totp_login_url,
            data=totp_login_data,
            headers=totp_login_headers,
            timeout=30.0,
        )

        if response.status_code != 200:
            error_detail = "Kotak Neo TOTP login failed."
            try:
                error_data = response.json()
                error_detail = error_data.get("error_description", error_data.get("error", error_detail))
            except Exception:
                error_detail = f"Kotak Neo API returned status {response.status_code}"
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Kotak Neo TOTP login failed: {error_detail}",
            )

        totp_response = response.json()
        access_token = totp_response.get("access_token")
        sid = totp_response.get("sid") or totp_response.get("session_token") or ""

        if not access_token:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Kotak Neo TOTP login did not return an access token. Check your TOTP and credentials.",
            )

        # Step 2: Validate MPIN to finalize session
        mpin_url = "https://napi.kotaksecurities.com/oauth2/token"
        mpin_data = {
            "grant_type": "password",
            "username": ucc,
            "password": payload.mpin,
        }
        mpin_headers = {
            "Content-Type": "application/x-www-form-urlencoded",
            "Authorization": f"Basic {__import__('base64').b64encode(f'{consumer_key}:{consumer_secret}'.encode()).decode()}",
            "sid": sid,
        }

        mpin_response = await client.post(
            mpin_url,
            data=mpin_data,
            headers=mpin_headers,
            timeout=30.0,
        )

        if mpin_response.status_code != 200:
            error_detail = "Kotak Neo MPIN validation failed."
            try:
                error_data = mpin_response.json()
                error_detail = error_data.get("error_description", error_data.get("error", error_detail))
            except Exception:
                error_detail = f"Kotak Neo API returned status {mpin_response.status_code}"
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Kotak Neo MPIN validation failed: {error_detail}",
            )

        mpin_resp_data = mpin_response.json()
        final_token = mpin_resp_data.get("access_token") or access_token

        # Parse expiry and update broker record
        from datetime import datetime as dt, timezone as tz, timedelta
        now = dt.now(tz.utc).replace(tzinfo=None)

        # Token expires at 11:59:59 PM IST on the same day
        ist_offset = tz(timedelta(hours=5, minutes=30))
        now_ist = dt.now(tz.utc).astimezone(ist_offset)
        end_of_day_ist = now_ist.replace(hour=23, minute=59, second=59, microsecond=0)
        token_expires_at = end_of_day_ist.astimezone(tz.utc).replace(tzinfo=None)

        import json
        server_id = (
            mpin_resp_data.get("hsServerId")
            or mpin_resp_data.get("serverId")
            or totp_response.get("hsServerId")
            or totp_response.get("serverId")
            or "1"
        )
        session_data = {
            "access_token": final_token,
            "sid": sid,
            "serverId": server_id
        }
        broker.access_token = json.dumps(session_data)
        broker.token_generated_at = now
        broker.token_expires_at = token_expires_at
        broker.status = "active"
        await db.commit()

        try:
            with open("debug_brokers.txt", "a") as f:
                f.write(f"\n=== KOTAK NEO SESSION GENERATED ===\n")
                f.write(f"ID={broker.id}, Name={broker.broker_name}, token={final_token[:10]}..., now={now}, expires={token_expires_at}\n")
        except Exception:
            pass

        return {
            "success": True,
            "message": f"Kotak Neo access token generated successfully. Valid until {token_expires_at.isoformat()}.",
            "broker": {
                "id": broker.id,
                "broker_name": broker.broker_name,
                "client_id": broker.client_id,
                "access_token": broker.access_token,
                "status": broker.status,
                "token_generated_at": format_datetime_utc(broker.token_generated_at),
                "token_expires_at": format_datetime_utc(broker.token_expires_at),
            },
        }

    except httpx.RequestError as e:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to connect to Kotak Neo API: {str(e)}",
        )


class KotakNeoGenerateSessionPayload(BaseModel):
    code: str


@router.post("/{broker_id}/kotakneo/generate-session")
async def kotakneo_generate_session(
    broker_id: str,
    payload: KotakNeoGenerateSessionPayload,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Exchange Kotak Neo OAuth authorization code for an access token."""
    result = await db.execute(
        select(Broker).filter(Broker.id == broker_id, Broker.user_id == current_user.id)
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Broker not found or does not belong to this account.",
        )

    if broker.broker_name.lower() not in ["kotak neo", "kotakneo"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This endpoint is only for Kotak Neo brokers.",
        )

    if not broker.api_key:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Consumer Key (API Key) is required.",
        )

    consumer_key = broker.api_key
    consumer_secret = broker.api_secret or ""

    try:
        client = HttpClient.get_client(force_ipv6=False)

        # Exchange authorization code for access token
        token_url = "https://napi.kotaksecurities.com/oauth2/token"
        token_data = {
            "grant_type": "authorization_code",
            "code": payload.code,
            "redirect_uri": broker.redirect_url or "",
        }
        token_headers = {
            "Content-Type": "application/x-www-form-urlencoded",
            "Authorization": f"Basic {__import__('base64').b64encode(f'{consumer_key}:{consumer_secret}'.encode()).decode()}",
        }

        response = await client.post(
            token_url,
            data=token_data,
            headers=token_headers,
            timeout=30.0,
        )

        if response.status_code != 200:
            error_detail = "Kotak Neo token exchange failed."
            try:
                error_data = response.json()
                error_detail = error_data.get("error_description", error_data.get("error", error_detail))
            except Exception:
                error_detail = f"Kotak Neo API returned status {response.status_code}"
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Kotak Neo token exchange failed: {error_detail}",
            )

        token_response = response.json()
        access_token = token_response.get("access_token")

        if not access_token:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Kotak Neo API did not return an access token.",
            )

        from datetime import datetime as dt, timezone as tz, timedelta
        now = dt.now(tz.utc).replace(tzinfo=None)

        ist_offset = tz(timedelta(hours=5, minutes=30))
        now_ist = dt.now(tz.utc).astimezone(ist_offset)
        end_of_day_ist = now_ist.replace(hour=23, minute=59, second=59, microsecond=0)
        token_expires_at = end_of_day_ist.astimezone(tz.utc).replace(tzinfo=None)

        import json
        sid = token_response.get("sid") or token_response.get("session_token") or ""
        server_id = token_response.get("hsServerId") or token_response.get("serverId") or "1"
        session_data = {
            "access_token": access_token,
            "sid": sid,
            "serverId": server_id
        }
        broker.access_token = json.dumps(session_data)
        broker.token_generated_at = now
        broker.token_expires_at = token_expires_at
        broker.status = "active"
        await db.commit()

        try:
            with open("debug_brokers.txt", "a") as f:
                f.write(f"\n=== KOTAK NEO OAUTH SESSION GENERATED ===\n")
                f.write(f"ID={broker.id}, Name={broker.broker_name}, token={access_token[:10]}..., now={now}, expires={token_expires_at}\n")
        except Exception:
            pass

        return {
            "success": True,
            "message": f"Kotak Neo access token generated via OAuth. Valid until {token_expires_at.isoformat()}.",
            "broker": {
                "id": broker.id,
                "broker_name": broker.broker_name,
                "client_id": broker.client_id,
                "access_token": broker.access_token,
                "status": broker.status,
                "token_generated_at": format_datetime_utc(broker.token_generated_at),
                "token_expires_at": format_datetime_utc(broker.token_expires_at),
            },
        }

    except httpx.RequestError as e:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to connect to Kotak Neo API: {str(e)}",
        )
