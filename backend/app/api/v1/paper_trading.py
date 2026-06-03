from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

router = APIRouter()

paper_orders = []
paper_positions = []

paper_funds = {
    "available": 100000,
    "used": 0
}

class PaperOrderPayload(BaseModel):
    symbol: str
    side: str
    qty: int
    price: float
    security_id: str = ""


class ExitPositionPayload(BaseModel):
    symbol: str


@router.post("/paper/order")
async def place_paper_order(payload: PaperOrderPayload):

    trade_value = payload.qty * payload.price
    is_buy = payload.side.upper().startswith("BUY")
    is_sell = payload.side.upper().startswith("SELL")

    if is_buy:
        if paper_funds["available"] < trade_value:
            raise HTTPException(
                status_code=400,
                detail="Insufficient paper funds"
            )

        paper_funds["available"] -= trade_value
        paper_funds["used"] += trade_value

    order = {
        "id": f"ord_{len(paper_orders) + 1}",
        "symbol": payload.symbol,
        "type": payload.side,
        "side": payload.side,
        "qty": payload.qty,
        "price": payload.price,
        "status": "COMPLETE",
        "time": "NOW"
    }

    paper_orders.append(order)

    existing = next(
        (
            p for p in paper_positions
            if p["symbol"] == payload.symbol
        ),
        None
    )

    if existing:
        if is_buy:
            total_buy_cost = (existing.get("buyAvg", 0.0) * existing.get("buyQty", 0)) + (payload.price * payload.qty)
            existing["buyQty"] = existing.get("buyQty", 0) + payload.qty
            existing["buyAvg"] = round(total_buy_cost / existing["buyQty"], 2) if existing["buyQty"] > 0 else 0.0
            existing["qty"] += payload.qty
        elif is_sell:
            total_sell_cost = (existing.get("sellAvg", 0.0) * existing.get("sellQty", 0)) + (payload.price * payload.qty)
            existing["sellQty"] = existing.get("sellQty", 0) + payload.qty
            existing["sellAvg"] = round(total_sell_cost / existing["sellQty"], 2) if existing["sellQty"] > 0 else 0.0
            existing["qty"] -= payload.qty
        
        # Update type and avgPrice based on the net quantity
        net_qty = existing["qty"]
        if net_qty > 0:
            existing["avgPrice"] = existing["buyAvg"]
            existing["type"] = "BUY"
        elif net_qty < 0:
            existing["avgPrice"] = existing["sellAvg"]
            existing["type"] = "SELL"
        else:
            existing["avgPrice"] = 0.0
            existing["type"] = "BUY"

        # Recompute realized / unrealized P&L on order execution
        buy_qty = existing.get("buyQty", 0)
        sell_qty = existing.get("sellQty", 0)
        buy_avg = existing.get("buyAvg", 0.0)
        sell_avg = existing.get("sellAvg", 0.0)
        closed_qty = min(buy_qty, sell_qty)

        realized_pnl = 0.0
        if closed_qty > 0 and buy_avg > 0 and sell_avg > 0:
            realized_pnl = (sell_avg - buy_avg) * closed_qty

        existing["realizedPnl"] = round(realized_pnl, 2)

        # Calculate unrealized P&L based on current order price
        unrealized_pnl = 0.0
        if net_qty > 0 and buy_avg > 0:
            unrealized_pnl = (payload.price - buy_avg) * net_qty
        elif net_qty < 0 and sell_avg > 0:
            unrealized_pnl = (sell_avg - payload.price) * abs(net_qty)

        existing["unrealizedPnl"] = round(unrealized_pnl, 2)
        existing["pnl"] = round(realized_pnl + unrealized_pnl, 2)
    else:
        paper_positions.append({
            "id": f"pos_{len(paper_positions) + 1}",
            "symbol": payload.symbol,
            "type": "BUY" if is_buy else "SELL",
            "qty": payload.qty if is_buy else -payload.qty,
            "avgPrice": payload.price,
            "currentPrice": payload.price,
            "realizedPnl": 0.0,
            "unrealizedPnl": 0.0,
            "pnl": 0.0 ,
            "buyAvg": payload.price if is_buy else 0.0,
            "buyQty": payload.qty if is_buy else 0,
            "sellAvg": payload.price if is_sell else 0.0,
            "sellQty": payload.qty if is_sell else 0,
            "product": "MARGIN",
            "securityId": payload.security_id or ""
        })

    return {
        "success": True,
        "order": order
    }


@router.get("/paper/orders")
async def get_paper_orders():
    return {
        "success": True,
        "orders": paper_orders
    }


@router.get("/paper/positions")
async def get_paper_positions():
    from app.api.v1.trading import resolve_latest_price_from_redis

    for p in paper_positions:
        sec_id = p.get("securityId", "")
        # Resolve latest price from Redis, fallback to position's own avgPrice if missing
        latest_price = await resolve_latest_price_from_redis(
            p["symbol"], sec_id, p["avgPrice"]
        )
        p["currentPrice"] = latest_price

        # Recalculate P&L details
        buy_qty = p.get("buyQty", 0)
        sell_qty = p.get("sellQty", 0)
        buy_avg = p.get("buyAvg", 0.0)
        sell_avg = p.get("sellAvg", 0.0)
        closed_qty = min(buy_qty, sell_qty)

        realized_pnl = 0.0
        if closed_qty > 0 and buy_avg > 0 and sell_avg > 0:
            realized_pnl = (sell_avg - buy_avg) * closed_qty

        unrealized_pnl = 0.0
        net_qty = p["qty"]
        if net_qty > 0 and buy_avg > 0:
            unrealized_pnl = (latest_price - buy_avg) * net_qty
        elif net_qty < 0 and sell_avg > 0:
            unrealized_pnl = (sell_avg - latest_price) * abs(net_qty)

        p["realizedPnl"] = round(realized_pnl, 2)
        p["unrealizedPnl"] = round(unrealized_pnl, 2)
        p["pnl"] = round(realized_pnl + unrealized_pnl, 2)

    return {
        "success": True,
        "positions": paper_positions
    }


@router.get("/paper/funds")
async def get_paper_funds():
    return {
        "success": True,
        "funds": paper_funds
    }


@router.post("/paper/exit-position")
async def exit_paper_position(payload: ExitPositionPayload):

    global paper_positions

    position = next(
        (
            p for p in paper_positions
            if p["symbol"] == payload.symbol
        ),
        None
    )

    if not position:
        raise HTTPException(
            status_code=404,
            detail="Position not found"
        )

    refund = position["qty"] * position["avgPrice"]

    paper_funds["available"] += refund
    paper_funds["used"] -= refund

    paper_positions = [
        p for p in paper_positions
        if p["symbol"] != payload.symbol
    ]

    return {
        "success": True,
        "message": "Position exited"
    }


@router.post("/paper/exit-all")
async def exit_all_paper_positions():
    global paper_positions
    for position in paper_positions:
        refund = position["qty"] * position["avgPrice"]
        paper_funds["available"] += refund
        paper_funds["used"] = max(0.0, paper_funds["used"] - refund)
    paper_positions = []
    return {
        "success": True,
        "message": "All paper positions exited"
    }


@router.post("/paper/cancel-all")
async def cancel_all_paper_orders():
    # Paper orders are completed immediately, so pending orders list is empty.
    # Return success for compatibility.
    return {
        "success": True,
        "message": "All pending paper orders cancelled"
    }


@router.get("/paper/holdings")
async def get_paper_holdings():
    return {
        "success": True,
        "holdings": []
    }


@router.get("/paper/basket-orders")
async def get_paper_basket_orders():
    return {
        "success": True,
        "baskets": []
    }