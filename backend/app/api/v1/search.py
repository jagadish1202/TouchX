"""
Search API — Futures contract lookup backed by Dhan instruments database.

Endpoints:
  GET /api/v1/search/base-symbols     — Returns all F&O underlying symbols (indices + stocks)
  GET /api/v1/search/futures-contracts — Returns all active futures contracts for a given symbol
"""
import logging
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_, and_

from app.db.session import get_db
from app.db.models import DhanInstrument, User
from app.api.deps import get_current_user

logger = logging.getLogger("SEARCH_API")

router = APIRouter()


# ── GET /base-symbols ──────────────────────────────────────────────────────────
# Returns all F&O underlyings categorized into Index and Stock.
# Used for the FuturesSymbolDropdown in the top controls bar.
@router.get("/base-symbols")
async def get_base_symbols(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Return all F&O underlyings categorized into Index and Stock.
    Used for the custom Symbol dropdown in the top controls bar.
    """
    try:
        # Query distinct trading symbols with FUT instrument type
        stmt = select(DhanInstrument.trading_symbol).filter(
            DhanInstrument.instrument_type == 'FUT'
        ).distinct()
        rows = (await db.execute(stmt)).scalars().all()

        # Extract base symbol from trading_symbol (e.g. "NIFTY-Jul2026-FUT" → "NIFTY")
        symbols = set()
        for row in rows:
            parts = row.rsplit('-', 2)
            if len(parts) >= 3:
                symbols.add(parts[0])
            else:
                symbols.add(row.split('-')[0])

        # Split into indices and stocks
        indices_set = {'BANKNIFTY', 'NIFTY', 'FINNIFTY', 'MIDCPNIFTY', 'SENSEX', 'BANKEX', 'NIFTYNXT50'}

        indices = sorted([s for s in symbols if s in indices_set])
        # Ensure core indices are always present even if not found in DB
        for idx in ['BANKNIFTY', 'NIFTY', 'FINNIFTY', 'MIDCPNIFTY', 'NIFTYNXT50']:
            if idx not in indices and idx in indices_set:
                indices.append(idx)

        stocks = sorted([s for s in symbols if s not in indices_set and not s.endswith('TEST') and len(s) > 2])

        return {
            "success": True,
            "indices": indices,
            "stocks": stocks
        }
    except Exception as e:
        logger.error(f"[BASE_SYMBOLS] Failed: {e}")
        # Return hardcoded fallback if DB query fails
        return {
            "success": True,
            "indices": ['BANKNIFTY', 'NIFTY', 'FINNIFTY', 'MIDCPNIFTY', 'NIFTYNXT50'],
            "stocks": ['360ONE', 'ABB', 'ABCAPITAL', 'ADANIENSOL', 'ADANIENT', 'ADANIGREEN',
                       'ADANIPORTS', 'ADANIPOWER', 'ALKEM', 'AMBER', 'AMBUJACEM', 'ANGELONE',
                       'APLAPOLLO', 'APOLLOHOSP', 'ASHOKLEY', 'ASIANPAINT', 'ASTRAL', 'AUBANK',
                       'AUROPHARMA', 'AXISBANK', 'BAJAJ-AUTO', 'BAJAJFINSV', 'BAJAJHLDNG',
                       'BAJFINANCE', 'BANDHANBNK', 'BANKBARODA', 'BANKINDIA', 'BDL', 'BEL',
                       'BHARATFORG', 'BHARTIARTL', 'BHEL', 'BIOCON', 'WIPRO']
        }


# ── GET /futures-contracts ─────────────────────────────────────────────────────
# Returns all active futures contracts for the given base underlying symbol.
# e.g. symbol=NIFTY → [{symbol: "NIFTY-Jul2026-FUT", security_id: "...", ...}, ...]
@router.get("/futures-contracts")
async def get_futures_contracts(
    symbol: str = Query(..., max_length=50),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Return all active futures contracts for the given base underlying symbol.
    """
    symbol_upper = symbol.upper().strip()
    try:
        # Query futures instruments matching the base symbol pattern
        stmt = (
            select(DhanInstrument)
            .filter(
                and_(
                    DhanInstrument.instrument_type.in_(['FUT', 'FUTIDX', 'FUTSTK', 'FUTCOM']),
                    or_(
                        DhanInstrument.trading_symbol.ilike(f"{symbol_upper}-%-FUT"),
                        DhanInstrument.trading_symbol.ilike(f"{symbol_upper}-FUT")
                    )
                )
            )
            .order_by(DhanInstrument.expiry_date.asc())
        )
        rows = (await db.execute(stmt)).scalars().all()

        # Serialize each contract row
        contracts = []
        for row in rows:
            contracts.append({
                "symbol": row.trading_symbol,
                "exchange": row.exchange or "NSE",
                "security_id": str(row.security_id),
                "expiry_date": row.expiry_date
            })

        return {
            "success": True,
            "contracts": contracts
        }
    except Exception as e:
        logger.error(f"[FUTURES_CONTRACTS] Failed: {e}")
        return {"success": False, "contracts": [], "message": str(e)}
