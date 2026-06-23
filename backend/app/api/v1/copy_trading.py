from fastapi import APIRouter, Depends, status, HTTPException
from pydantic import BaseModel
from typing import Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.db.session import get_db
from app.db.models import User, Broker
from app.api.deps import get_current_user

router = APIRouter()

# In-memory store for copy-trading masters (per user)
# In production, this should be a database table
_MASTERS_STORE: dict[str, list] = {}

import uuid


def _generate_master_id() -> str:
    return f"mst_{uuid.uuid4().hex[:8]}"


class CreateMasterPayload(BaseModel):
    broker_id: str
    name: Optional[str] = None


@router.get("/masters")
async def list_masters(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List all copy-trading master designations for the current user."""
    user_masters = _MASTERS_STORE.get(current_user.id, [])
    return {"success": True, "masters": user_masters}


@router.post("/masters")
async def create_master(
    payload: CreateMasterPayload,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Designate a broker as a copy-trading master."""
    # Verify broker belongs to user
    result = await db.execute(
        select(Broker).filter(
            Broker.id == payload.broker_id, Broker.user_id == current_user.id
        )
    )
    broker = result.scalars().first()
    if not broker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Broker not found or does not belong to this account.",
        )

    if current_user.id not in _MASTERS_STORE:
        _MASTERS_STORE[current_user.id] = []

    # Check if already designated
    existing = next(
        (m for m in _MASTERS_STORE[current_user.id] if m["broker_id"] == payload.broker_id),
        None,
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This broker is already designated as a master.",
        )

    master = {
        "id": _generate_master_id(),
        "broker_id": payload.broker_id,
        "name": payload.name or f"{broker.broker_name} ({broker.client_id})",
        "user_id": current_user.id,
    }
    _MASTERS_STORE[current_user.id].append(master)
    return {"success": True, "master": master}


@router.delete("/masters/{master_id}")
async def delete_master(
    master_id: str,
    current_user: User = Depends(get_current_user),
):
    """Remove a copy-trading master designation."""
    user_masters = _MASTERS_STORE.get(current_user.id, [])
    master = next((m for m in user_masters if m["id"] == master_id), None)
    if not master:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Master designation not found.",
        )
    _MASTERS_STORE[current_user.id] = [m for m in user_masters if m["id"] != master_id]
    return {"success": True, "message": "Master designation removed."}
