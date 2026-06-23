# pyrefly: ignore [missing-import]
from fastapi import APIRouter, HTTPException, Depends
# pyrefly: ignore [missing-import]
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
from datetime import datetime
import random
# pyrefly: ignore [missing-import]
from sqlalchemy.ext.asyncio import AsyncSession
# pyrefly: ignore [missing-import]
from sqlalchemy.future import select

# pyrefly: ignore [missing-import]
from app.db.session import get_db
# pyrefly: ignore [missing-import]
from app.db.models import User, BasketOrder
# pyrefly: ignore [missing-import]
from app.api.deps import get_current_user

router = APIRouter()

from app.services.paper_trading_service import PaperTradingService

user_paper_orders = PaperTradingService.user_paper_orders
user_paper_positions = PaperTradingService.user_paper_positions
user_paper_funds = PaperTradingService.user_paper_funds
paper_holdings = PaperTradingService.paper_holdings

def get_user_orders(user_id: str) -> List[Dict[str, Any]]:
    return PaperTradingService.get_user_orders(user_id)

def get_user_positions(user_id: str) -> List[Dict[str, Any]]:
    return PaperTradingService.get_user_positions(user_id)

def get_user_funds(user_id: str) -> Dict[str, Any]:
    return PaperTradingService.get_user_funds(user_id)

def recalculate_user_funds(user_id: str):
    PaperTradingService.recalculate_user_funds(user_id)

async def check_and_trigger_auto_exits(user_id: str, position: Dict[str, Any], latest_price: float):
    await PaperTradingService.check_and_trigger_auto_exits(user_id, position, latest_price)

async def process_pending_orders(user_id: str, db: AsyncSession):
    await PaperTradingService.process_pending_orders(user_id, db)


class PaperOrderPayload(BaseModel):
    symbol: str
    side: str
    qty: int
    price: float
    security_id: str = ""
    sl: Optional[float] = 0.0
    target: Optional[float] = 0.0
    tsl: Optional[float] = 0.0
    sl_trigger: Optional[float] = 0.0
    sl_limit: Optional[float] = 0.0
    sl_value: Optional[float] = 0.0
    order_type: Optional[str] = "MARKET"
    is_rat: Optional[bool] = False
    product_type: Optional[str] = "INTRADAY"

class ExitPositionPayload(BaseModel):
    symbol: str
    price: Optional[float] = None
    product: Optional[str] = None

class ExitAllPayload(BaseModel):
    prices: Optional[Dict[str, float]] = None

class UpdateLimitsPayload(BaseModel):
    id: str
    sl: Optional[float] = None
    target: Optional[float] = None
    tsl: Optional[float] = None


@router.post("/paper/order")
async def place_paper_order(
    payload: PaperOrderPayload,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    uid = str(current_user.id)
    res = await PaperTradingService.place_order(
        user_id=uid,
        current_user_db_id=uid,
        payload=payload,
        db=db
    )
    if not res.get("success"):
        if res.get("error_type") == "INSUFFICIENT_FUNDS":
            # pyrefly: ignore [missing-import]
            from fastapi.responses import JSONResponse
            return JSONResponse(
                status_code=400,
                content={
                    "success": False,
                    "message": "Insufficient Funds",
                    "margin": res.get("margin"),
                    "available": res.get("available")
                }
            )
        else:
            raise HTTPException(
                status_code=400,
                detail=res.get("message", "Validation error")
            )
    return res


@router.get("/paper/orders")
async def get_paper_orders(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    uid = str(current_user.id)
    orders = await PaperTradingService.get_orders(uid, db)
    return {
        "success": True,
        "orders": orders
    }


@router.get("/paper/positions")
async def get_paper_positions(
    broker_id: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    uid = str(current_user.id)
    positions = await PaperTradingService.get_positions(uid, uid, db, broker_id=broker_id)
    return {
        "success": True,
        "positions": positions
    }


@router.get("/paper/funds")
async def get_paper_funds(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    uid = str(current_user.id)
    funds = await PaperTradingService.get_funds(uid, db)
    return {
        "success": True,
        "funds": funds
    }


@router.post("/paper/exit-position")
async def exit_paper_position(
    payload: ExitPositionPayload,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    uid = str(current_user.id)
    res = await PaperTradingService.exit_position(
        user_id=uid,
        current_user_db_id=uid,
        symbol=payload.symbol,
        price=payload.price,
        db=db,
        product=payload.product
    )
    if not res.get("success"):
        if res.get("error_type") == "NOT_FOUND":
            raise HTTPException(status_code=404, detail=res.get("message"))
        else:
            raise HTTPException(status_code=400, detail=res.get("message"))
    return res


@router.post("/paper/exit-all")
async def exit_all_paper_positions(
    payload: Optional[ExitAllPayload] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    uid = str(current_user.id)
    prices = payload.prices if payload else None
    return await PaperTradingService.exit_all_positions(
        user_id=uid,
        current_user_db_id=uid,
        prices=prices,
        db=db
    )


@router.post("/paper/reset")
async def reset_paper_trading(current_user: User = Depends(get_current_user)):
    uid = str(current_user.id)
    return await PaperTradingService.reset_sandbox(uid)


@router.post("/paper/cancel-all")
async def cancel_all_paper_orders(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    uid = str(current_user.id)
    return await PaperTradingService.cancel_all_orders(
        user_id=uid,
        current_user_db_id=uid,
        db=db
    )


@router.get("/paper/holdings")
async def get_paper_holdings(
    broker_id: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    uid = str(current_user.id)
    holdings = await PaperTradingService.get_holdings(uid, uid, db, broker_id=broker_id)
    return {
        "success": True,
        "holdings": holdings
    }


@router.get("/paper/basket-orders")
async def get_paper_basket_orders(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = await db.execute(
        select(BasketOrder).filter(BasketOrder.user_id == current_user.id)
    )
    baskets = result.scalars().all()
    return {
        "success": True,
        "baskets": [
            {
                "id": b.id,
                "name": b.name,
                "orders": b.orders,
                "created_at": b.created_at.isoformat() if b.created_at else None,
            }
            for b in baskets
        ],
    }


@router.post("/paper/basket-orders/{id}/execute")
async def execute_paper_basket_order(
    id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    uid = str(current_user.id)
    res = await PaperTradingService.execute_basket_orders(
        user_id=uid,
        current_user_db_id=uid,
        basket_id=id,
        db=db
    )
    if not res.get("success"):
        if res.get("error_type") == "INSUFFICIENT_FUNDS":
            # pyrefly: ignore [missing-import]
            from fastapi.responses import JSONResponse
            return JSONResponse(
                status_code=400,
                content={
                    "success": False,
                    "message": "Insufficient Funds",
                    "margin": res.get("margin"),
                    "available": res.get("available")
                }
            )
        elif res.get("error_type") == "NOT_FOUND":
            raise HTTPException(status_code=404, detail=res.get("message"))
        else:
            raise HTTPException(status_code=400, detail=res.get("message"))
    return res


@router.post("/paper/update-position-limits")
async def update_position_limits(
    payload: UpdateLimitsPayload,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    uid = str(current_user.id)
    res = await PaperTradingService.update_position_limits(
        user_id=uid,
        current_user_db_id=uid,
        position_id=payload.id,
        sl=payload.sl,
        target=payload.target,
        tsl=payload.tsl,
        db=db
    )
    if not res.get("success"):
        if res.get("error_type") == "NOT_FOUND":
            raise HTTPException(status_code=404, detail=res.get("message"))
        else:
            raise HTTPException(status_code=400, detail=res.get("message"))
    return res
