from fastapi import APIRouter, Depends, status, HTTPException
from pydantic import BaseModel, EmailStr
from typing import Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from jose import JWTError, jwt

from app.core.config import settings
from app.db.session import get_db
from app.db.models import User
from app.core.security import (
    verify_password,
    get_password_hash,
    create_access_token,
    create_refresh_token,
)
from app.api.deps import get_current_user

router = APIRouter()

# --- Pydantic API Models ---
class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserSignup(BaseModel):
    full_name: str
    email: EmailStr
    password: str
    mobile_number: Optional[str] = None

class RefreshTokenRequest(BaseModel):
    refresh_token: str


class GatePasswordRequest(BaseModel):
    password: str


@router.post("/signup")
async def signup(payload: UserSignup, db: AsyncSession = Depends(get_db)):
    # Check if user already exists
    existing_user_query = await db.execute(select(User).filter(User.email == payload.email))
    if existing_user_query.scalars().first():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email address already exists."
        )
    
    # Hash password & create user
    hashed_pwd = get_password_hash(payload.password)
    new_user = User(
        email=payload.email,
        full_name=payload.full_name,
        mobile_number=payload.mobile_number,
        hashed_password=hashed_pwd,
        role="TRADER",
        is_active=True
    )
    db.add(new_user)
    # Flushes standard transaction boundaries so ID is populated before returning
    await db.flush()
    
    return {
        "success": True,
        "message": "User registered successfully.",
        "user": {
            "id": new_user.id,
            "email": new_user.email,
            "full_name": new_user.full_name,
            "mobile_number": new_user.mobile_number,
            "role": new_user.role
        }
    }


@router.post("/login")
async def login(payload: UserLogin, db: AsyncSession = Depends(get_db)):
    # Find user by email
    query = await db.execute(select(User).filter(User.email == payload.email))
    user = query.scalars().first()

    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email address or password."
        )

    # Generate JWT tokens
    access_token = create_access_token(subject=user.id)
    refresh_token = create_refresh_token(subject=user.id)

    return {
        "success": True,
        "access_token": access_token,
        "refresh_token": refresh_token,
        "user": {
            "id": user.id,
            "email": user.email,
            "full_name": user.full_name,
            "mobile_number": user.mobile_number,
            "role": user.role
        }
    }


@router.post("/refresh")
async def refresh_token(payload: RefreshTokenRequest):
    try:
        # Decode the refresh token
        payload_data = jwt.decode(
            payload.refresh_token,
            settings.REFRESH_SECRET_KEY,
            algorithms=[settings.ALGORITHM]
        )
        # Check token type
        if payload_data.get("type") != "refresh":
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token type"
            )
        user_id = payload_data.get("sub")
        if user_id is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token"
            )
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate refresh token"
        )

    # Generate new tokens
    new_access_token = create_access_token(subject=user_id)
    new_refresh_token = create_refresh_token(subject=user_id)

    return {
        "success": True,
        "access_token": new_access_token,
        "refresh_token": new_refresh_token
    }

@router.get("/me")
async def get_me(current_user: User = Depends(get_current_user)):
    return {
        "success": True,
        "user": {
            "id": current_user.id,
            "email": current_user.email,
            "full_name": current_user.full_name,
            "mobile_number": current_user.mobile_number,
            "role": current_user.role
        }
    }

@router.post("/verify-gate-password")
async def verify_gate_password(payload: GatePasswordRequest):
    static_gate_password = "54433221"
    if payload.password == static_gate_password:
        return {
            "success": True,
            "message": "Gate validation successful"
        }
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Unauthorized gate password."
    )
