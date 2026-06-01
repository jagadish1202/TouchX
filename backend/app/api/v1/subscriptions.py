from fastapi import APIRouter
from pydantic import BaseModel

router = APIRouter()

# --- Pydantic API Models ---
class SubscriptionCheckout(BaseModel):
    plan_name: str
    price: float
    duration_days: int

def random_id():
    import random
    return random.randint(10000, 99999)


@router.post("/checkout")
async def checkout(payload: SubscriptionCheckout):
    return {
        "success": True,
        "message": f"Mock Stripe/Razorpay checkout intent generated for plan {payload.plan_name}.",
        "checkout_url": f"https://checkout.touchx.io/pay_mock_{random_id()}"
    }
