import os
import sys
import asyncio
import logging
import argparse
from datetime import datetime, timezone, timedelta
from sqlalchemy import select

# Setup Python path to resolve app imports
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.db.session import async_session_maker
from app.db.models import User, Broker, Order, get_instrument_model
from app.services.broker_gateway import BrokerGateway
from app.api.v1.brokers.market import get_market_quote, get_option_chain_expiries, get_option_chain
from app.api.v1.trading.orders import persist_order_background

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    handlers=[
        logging.StreamHandler(sys.stdout),
        logging.FileHandler("nifty_straddle.log", encoding="utf-8")
    ]
)
logger = logging.getLogger("nifty_straddle_strategy")

# Constants
IST = timezone(timedelta(hours=5, minutes=30))

def is_market_hours() -> bool:
    """Checks if current time is within Indian Market hours (9:15 AM to 3:30 PM IST on weekdays)"""
    now = datetime.now(IST)
    if now.weekday() >= 5:  # Saturday or Sunday
        return False
    start_time = now.replace(hour=9, minute=15, second=0, microsecond=0)
    end_time = now.replace(hour=15, minute=30, second=0, microsecond=0)
    return start_time <= now <= end_time


async def get_active_broker_and_user():
    """Queries the local database for the first active broker and its owner."""
    async with async_session_maker() as session:
        # Find active broker
        broker_stmt = select(Broker).filter(Broker.status == "active").limit(1)
        res = await session.execute(broker_stmt)
        broker = res.scalars().first()
        if not broker:
            raise ValueError("No active broker found in database. Please connect a broker first.")
        
        # Find the owner user
        user_stmt = select(User).filter(User.id == broker.user_id).limit(1)
        res = await session.execute(user_stmt)
        user = res.scalars().first()
        if not user:
            raise ValueError(f"Owner user not found for broker {broker.broker_name}.")
            
        return {
            "broker_id": broker.id,
            "broker_name": broker.broker_name,
            "client_id": broker.client_id,
            "access_token": broker.access_token,
            "user_id": user.id,
            "user": user,
            "broker": broker
        }


async def verify_capital(broker_data, override_capital=None):
    """Verifies that available capital is at least 20,000."""
    if override_capital is not None:
        if override_capital < 20000:
            raise ValueError(f"Specified capital Rs.{override_capital} is below the minimum required Rs.20,000.")
        logger.info(f"Using overridden capital: Rs.{override_capital}")
        return override_capital

    logger.info("Fetching available funds from broker...")
    try:
        funds = await BrokerGateway.fetch_funds(
            broker_name=broker_data["broker_name"],
            client_id=broker_data["client_id"],
            access_token=broker_data["access_token"]
        )
        available = float(funds.get("available", 0.0))
        logger.info(f"Broker available funds: Rs.{available:.2f}")
        
        if available < 20000:
            raise ValueError(f"Insufficient funds: Rs.{available:.2f} (Minimum Rs.20,000 required).")
            
        return available
    except Exception as e:
        logger.warning(f"Could not fetch broker funds dynamically: {e}. Fallback to default Rs.20,000.")
        return 20000.0


async def fetch_nearest_nifty_expiry(broker_data):
    """Fetches the nearest Nifty options expiry date."""
    logger.info("Fetching expiry dates for Nifty...")
    async with async_session_maker() as session:
        # Call API or query DB
        try:
            res_payload = await get_option_chain_expiries(
                broker_id=broker_data["broker_id"],
                underlying_symbol="NIFTY",
                current_user=broker_data["user"],
                db=session
            )
            if res_payload.get("success") and res_payload.get("data"):
                expiries = res_payload["data"]
                logger.info(f"Expiries found: {expiries}")
                # Parse expiries to identify closest date
                today_str = datetime.now(IST).strftime("%Y-%m-%d")
                
                valid_expiries = []
                for exp in expiries:
                    try:
                        if "-" in exp:
                            parts = exp.split("-")
                            if len(parts[0]) == 4:  # YYYY-MM-DD
                                exp_dt = datetime.strptime(exp, "%Y-%m-%d").date()
                            else:  # DD-MMM-YY
                                exp_dt = datetime.strptime(exp, "%d-%b-%y").date()
                        else:
                            exp_dt = datetime.strptime(exp, "%Y%m%d").date()
                        
                        if exp_dt >= datetime.now(IST).date():
                            valid_expiries.append((exp_dt, exp))
                    except Exception:
                        if exp >= today_str:
                            valid_expiries.append((datetime.now(IST).date(), exp))
                
                if valid_expiries:
                    valid_expiries.sort(key=lambda x: x[0])
                    nearest_expiry = valid_expiries[0][1]
                    logger.info(f"Nearest Nifty expiry selected: {nearest_expiry}")
                    return nearest_expiry
        except Exception as e:
            logger.error(f"Error fetching expiries from broker: {e}")
            
        # DB fallback query
        logger.info("Falling back to local database query for Nifty expiries...")
        Instrument = get_instrument_model(broker_data["broker_name"])
        today_str = datetime.now(IST).strftime("%Y-%m-%d")
        stmt = select(Instrument.expiry_date).filter(
            Instrument.symbol_name == "NIFTY",
            Instrument.expiry_date >= today_str
        ).distinct().order_by(Instrument.expiry_date.asc())
        res = await session.execute(stmt)
        db_expiries = res.scalars().all()
        if db_expiries:
            logger.info(f"Local DB expiries: {db_expiries}")
            return db_expiries[0]
            
        raise ValueError("Could not find any Nifty expiry dates. Verify database instruments.")


async def resolve_db_atm_options(broker_data, nifty_ltp: float):
    """Dynamically lookup ATM CE & PE option symbols and security IDs from the database."""
    async with async_session_maker() as session:
        try:
            Instrument = get_instrument_model(broker_data.get("broker_name", "Dhan"))
            today_str = datetime.now(IST).strftime("%Y-%m-%d")
            
            # Fetch nearest active expiry for options
            exp_stmt = select(Instrument.expiry_date).filter(
                Instrument.symbol_name == "NIFTY",
                Instrument.expiry_date >= today_str
            ).distinct().order_by(Instrument.expiry_date.asc())
            exp_res = await session.execute(exp_stmt)
            nearest_exp = exp_res.scalars().first()
            
            if not nearest_exp:
                return None, None, None, None, 0.0

            stmt = select(Instrument).filter(
                Instrument.symbol_name == "NIFTY",
                Instrument.expiry_date == nearest_exp
            )
            res = await session.execute(stmt)
            instruments = res.scalars().all()
            
            strikes = {}
            for inst in instruments:
                sym = getattr(inst, "trading_symbol", "") or ""
                parts = sym.split("-")
                if len(parts) < 4 or parts[0] != "NIFTY":
                    continue
                try:
                    sp_val = float(parts[2])
                    opt_t = parts[3].upper()
                    if sp_val not in strikes:
                        strikes[sp_val] = {}
                    if "CE" in opt_t:
                        strikes[sp_val]["ce"] = inst
                    elif "PE" in opt_t:
                        strikes[sp_val]["pe"] = inst
                except Exception:
                    continue

            if not strikes:
                return None, None, None, None, 0.0

            atm_sp = min(strikes.keys(), key=lambda x: abs(x - nifty_ltp))
            ce_inst = strikes[atm_sp].get("ce")
            pe_inst = strikes[atm_sp].get("pe")
            
            ce_sym = getattr(ce_inst, "trading_symbol", None) if ce_inst else None
            ce_sec = str(getattr(ce_inst, "security_id", "")) if ce_inst else None
            pe_sym = getattr(pe_inst, "trading_symbol", None) if pe_inst else None
            pe_sec = str(getattr(pe_inst, "security_id", "")) if pe_inst else None
            
            return ce_sym, ce_sec, pe_sym, pe_sec, atm_sp
        except Exception as e:
            logger.warning(f"Error querying ATM options from DB: {e}")
            return None, None, None, None, 0.0


async def resolve_lot_size(broker_data, ce_sec_id) -> int:
    """Resolves Nifty option lot size from the DB."""
    async with async_session_maker() as session:
        try:
            Instrument = get_instrument_model(broker_data["broker_name"])
            stmt = select(Instrument.lot_size).filter(Instrument.security_id == ce_sec_id).limit(1)
            res = await session.execute(stmt)
            lot_size = res.scalar()
            if lot_size:
                logger.info(f"Resolved lot size: {lot_size}")
                return int(lot_size)
        except Exception as e:
            logger.warning(f"Could not query lot size from DB: {e}")
    return 25  # standard Nifty lot size default


async def has_executed_today(broker_id: str, user_id: str) -> bool:
    """Checks if the nifty_straddle strategy has already executed an entry order today (IST date)."""
    async with async_session_maker() as session:
        now_ist = datetime.now(IST)
        today_start_ist = now_ist.replace(hour=0, minute=0, second=0, microsecond=0)
        today_start_utc = (today_start_ist - timedelta(hours=5, minutes=30)).replace(tzinfo=None)
        
        stmt = select(Order).filter(
            Order.user_id == user_id,
            Order.broker_id == broker_id,
            Order.created_at >= today_start_utc,
            Order.message.like("%Straddle Entry%")
        )
        res = await session.execute(stmt)
        executed_orders = res.scalars().all()
        return len(executed_orders) > 0

async def run_strategy(override_capital=None, target_combined_premium=35.0, stop_loss_points=30.0, is_paper=False, force_run=False):
    mode_label = "Paper" if is_paper else "Live"
    logger.info("==================================================")
    logger.info(f"Starting Nifty Straddle Automated Strategy ({mode_label})")
    logger.info("==================================================")

    # 1. Connect and fetch Broker Credentials
    try:
        broker_data = await get_active_broker_and_user()
        logger.info(f"Broker Connect successful: {broker_data['broker_name']} (Client ID: {broker_data['client_id']})")
    except Exception as e:
        logger.error(f"Broker Connect failed: {e}")
        return

    # Check if strategy has already executed today (max 1 execution per day)
    if not force_run:
        already_executed = await has_executed_today(broker_data["broker_id"], broker_data["user_id"])
        if already_executed:
            logger.warning("==================================================")
            logger.warning("Strategy has ALREADY executed today! Skipping entry.")
            logger.warning("The nifty_straddle strategy is configured to execute only once per day.")
            logger.warning("Use --force argument if you explicitly wish to override and run again.")
            logger.warning("==================================================")
            return

    # Validate session token (skip for paper trading)
    if not is_paper:
        session_valid = await BrokerGateway.validate_session(
            broker_name=broker_data["broker_name"],
            client_id=broker_data["client_id"],
            access_token=broker_data["access_token"]
        )
        if not session_valid:
            logger.error("Active broker token is invalid or expired. Please generate a new token via TouchX dashboard.")
            return
        logger.info("Broker token validated successfully.")
    else:
        logger.info("Paper mode — skipping broker token validation.")

    # 2. Check capital threshold
    try:
        capital = await verify_capital(broker_data, override_capital)
        logger.info(f"Verified Investment Capital: Rs.{capital:.2f}")
    except Exception as e:
        if is_paper:
            capital = override_capital or 100000.0
            logger.info(f"Paper mode — using default capital: Rs.{capital:.2f}")
        else:
            logger.error(f"Capital check failed: {e}")
            return

    # 3. Fetch closest Nifty Expiry
    try:
        expiry_date = await fetch_nearest_nifty_expiry(broker_data)
    except Exception as e:
        logger.error(f"Expiry date resolution failed: {e}")
        return

    # 4. Wait for Trade Window / Monitor options
    logger.info("Starting monitoring loop. Waiting for trade conditions...")
    
    ce_symbol, ce_sec_id = None, None
    pe_symbol, pe_sec_id = None, None
    lot_size = 25
    
    entered = False
    exited = False
    
    entry_ce_price = 0.0
    entry_pe_price = 0.0
    entry_combined = 0.0
    qty = 0
    curr_ce_ltp = 0.0
    curr_pe_ltp = 0.0

    async def verify_orders_filled(ce_order_id, pe_order_id, max_retries=10, delay=1.0) -> bool:
        logger.info(f"Verifying live order status with broker. CE ID: {ce_order_id} | PE ID: {pe_order_id}")
        ce_filled = False
        pe_filled = False
        for attempt in range(1, max_retries + 1):
            try:
                orders = await BrokerGateway.fetch_orders(
                    broker_name=broker_data["broker_name"],
                    client_id=broker_data["client_id"],
                    access_token=broker_data["access_token"]
                )
                for o in orders:
                    ord_id_str = str(o.get("id") or o.get("broker_order_id") or "")
                    if ord_id_str == str(ce_order_id):
                        status = str(o.get("status", "")).upper()
                        if status in ["COMPLETE", "FILLED", "TRADED"]:
                            ce_filled = True
                        elif status in ["REJECTED", "FAILED", "CANCELLED"]:
                            logger.error(f"CE order {ce_order_id} failed with broker status: {status}")
                            return False
                    elif ord_id_str == str(pe_order_id):
                        status = str(o.get("status", "")).upper()
                        if status in ["COMPLETE", "FILLED", "TRADED"]:
                            pe_filled = True
                        elif status in ["REJECTED", "FAILED", "CANCELLED"]:
                            logger.error(f"PE order {pe_order_id} failed with broker status: {status}")
                            return False

                if ce_filled and pe_filled:
                    logger.info("Both CE and PE entry orders successfully filled by the broker.")
                    return True

                logger.info(f"Order verification check {attempt}/{max_retries}: CE filled={ce_filled}, PE filled={pe_filled}. Retrying in {delay}s...")
                await asyncio.sleep(delay)
            except Exception as e:
                logger.warning(f"Error fetching orders from broker: {e}. Retrying...")
                await asyncio.sleep(delay)
        return ce_filled and pe_filled

    async def exit_positions_handler():
        nonlocal curr_ce_ltp, curr_pe_ltp
        logger.info(f"Executing SELL orders to exit straddle... [{mode_label}]")
        
        exit_ce_payload = {
            "trading_symbol": ce_symbol,
            "security_id": ce_sec_id,
            "quantity": qty,
            "price": 0.0,
            "transaction_type": "SELL",
            "exchange": "NSE",
            "order_type": "ENTRY-ZONE",
            "product": "INTRADAY",
            "expiry": expiry_date
        }
        exit_pe_payload = {
            "trading_symbol": pe_symbol,
            "security_id": pe_sec_id,
            "quantity": qty,
            "price": 0.0,
            "transaction_type": "SELL",
            "exchange": "NSE",
            "order_type": "ENTRY-ZONE",
            "product": "INTRADAY",
            "expiry": expiry_date
        }
        
        if is_paper:
            # Paper mode: execute through PaperTradingService
            from app.services.paper_trading_service import PaperTradingService
            exit_ce_paper_payload = {
                "symbol": ce_symbol,
                "side": "SELL",
                "qty": qty,
                "price": curr_ce_ltp,
                "order_type": "ENTRY-ZONE",
                "security_id": ce_sec_id,
                "product_type": "INTRADAY"
            }
            exit_pe_paper_payload = {
                "symbol": pe_symbol,
                "side": "SELL",
                "qty": qty,
                "price": curr_pe_ltp,
                "order_type": "ENTRY-ZONE",
                "security_id": pe_sec_id,
                "product_type": "INTRADAY"
            }
            async with async_session_maker() as session:
                exit_ce_place_res = await PaperTradingService.place_order(
                    user_id=broker_data["user_id"],
                    current_user_db_id=broker_data["user_id"],
                    payload=exit_ce_paper_payload,
                    db=session
                )
                exit_pe_place_res = await PaperTradingService.place_order(
                    user_id=broker_data["user_id"],
                    current_user_db_id=broker_data["user_id"],
                    payload=exit_pe_paper_payload,
                    db=session
                )
            
            exit_ce_res = {
                "success": exit_ce_place_res.get("success", False),
                "order_id": exit_ce_place_res.get("order", {}).get("id") if exit_ce_place_res.get("success") else None,
                "message": exit_ce_place_res.get("message") or "Auto-strategy Straddle Exit (Paper)"
            }
            exit_pe_res = {
                "success": exit_pe_place_res.get("success", False),
                "order_id": exit_pe_place_res.get("order", {}).get("id") if exit_pe_place_res.get("success") else None,
                "message": exit_pe_place_res.get("message") or "Auto-strategy Straddle Exit (Paper)"
            }
            logger.info("Paper mode — placed exit orders in PaperTradingService.")
        else:
            exit_ce_res = await BrokerGateway.execute_order(
                broker_name=broker_data["broker_name"],
                client_id=broker_data["client_id"],
                access_token=broker_data["access_token"],
                order_data=exit_ce_payload
            )
            exit_pe_res = await BrokerGateway.execute_order(
                broker_name=broker_data["broker_name"],
                client_id=broker_data["client_id"],
                access_token=broker_data["access_token"],
                order_data=exit_pe_payload
            )
        
        success_ce_exit = exit_ce_res.get("success", False)
        success_pe_exit = exit_pe_res.get("success", False)

        if success_ce_exit and success_pe_exit:
            logger.info(f"Dual exit execution successful. [{mode_label}]")
        else:
            logger.error(f"Position exit failed! CE exit res: {exit_ce_res} | PE exit res: {exit_pe_res}")
            logger.warning("ALERT: Positions might be left open. Please square off manually!")
            
        exit_msg_suffix = " (Paper)" if is_paper else ""
        time_str = datetime.now(IST).strftime("%I:%M:%S %p")
        logger.info("Logging exit orders to database...")
        await persist_order_background(
            user_id=broker_data["user_id"],
            broker_id=broker_data["broker_id"],
            symbol=ce_symbol,
            exchange="NSE",
            transaction_type="SELL",
            qty=qty,
            price=curr_ce_ltp,
            status="COMPLETE" if success_ce_exit else "FAILED",
            time_str=time_str,
            message=exit_ce_res.get("message", f"Auto-strategy Straddle Exit{exit_msg_suffix}"),
            order_id=exit_ce_res.get("order_id"),
            security_id=ce_sec_id,
            order_type="ENTRY-ZONE",
            filled_qty=qty if success_ce_exit else 0,
            traded_price=curr_ce_ltp,
            product="INTRADAY (EZ)"
        )
        await persist_order_background(
            user_id=broker_data["user_id"],
            broker_id=broker_data["broker_id"],
            symbol=pe_symbol,
            exchange="NSE",
            transaction_type="SELL",
            qty=qty,
            price=curr_pe_ltp,
            status="COMPLETE" if success_pe_exit else "FAILED",
            time_str=time_str,
            message=exit_pe_res.get("message", f"Auto-strategy Straddle Exit{exit_msg_suffix}"),
            order_id=exit_pe_res.get("order_id"),
            security_id=pe_sec_id,
            order_type="ENTRY-ZONE",
            filled_qty=qty if success_pe_exit else 0,
            traded_price=curr_pe_ltp,
            product="INTRADAY (EZ)"
        )

    try:
        while not entered:
            # Check market hours (bypassed in paper trading mode)
            if not is_paper and not is_market_hours():
                logger.info("Outside of Indian market hours (9:15 AM - 3:30 PM IST). Waiting for market open...")
                await asyncio.sleep(60)
                continue
                
            try:
                # A. Fetch Nifty Index LTP
                async with async_session_maker() as session:
                    logger.info("Fetching live Nifty index quote...")
                    nifty_ltp = 0.0
                    try:
                        nifty_quote = await get_market_quote(
                            broker_id=broker_data["broker_id"],
                            exchange="NSE",
                            symbol="NIFTY",
                            security_id="13",  # Dhan index security ID
                            current_user=broker_data["user"],
                            db=session
                        )
                        nifty_ltp = float(nifty_quote.get("last_price", 0.0))
                    except Exception as quote_err:
                        logger.warning(f"Market quote fetch error: {quote_err}")

                    logger.info(f"Live Nifty LTP: {nifty_ltp:.2f}")
                    
                    if nifty_ltp <= 0:
                        if is_paper:
                            nifty_ltp = 24300.0
                            logger.info("Paper mode — using default Nifty index LTP 24300.00")
                        else:
                            raise ValueError("Received invalid Nifty LTP.")
                    
                    # B. Get Option Chain for nearest expiry
                    logger.info("Fetching Option Chain details...")
                    try:
                        chain = await get_option_chain(
                            broker_id=broker_data["broker_id"],
                            underlying_symbol="NIFTY",
                            expiry=expiry_date,
                            current_user=broker_data["user"],
                            db=session
                        )
                        options_list = chain.get("data", {}).get("options", [])
                    except Exception as chain_err:
                        logger.warning(f"Option chain fetch error: {chain_err}")
                        options_list = []
                        
                    ce_symbol, ce_sec_id = None, None
                    pe_symbol, pe_sec_id = None, None
                    atm_strike = 0

                    if options_list:
                        # Find ATM Option (closest strike to LTP)
                        atm_option = min(options_list, key=lambda x: abs(x["strike_price"] - nifty_ltp))
                        atm_strike = atm_option["strike_price"]
                        
                        ce_info = atm_option.get("ce", {})
                        pe_info = atm_option.get("pe", {})
                        
                        ce_symbol = ce_info.get("trading_symbol")
                        ce_sec_id = ce_info.get("security_id")
                        pe_symbol = pe_info.get("trading_symbol")
                        pe_sec_id = pe_info.get("security_id")
                    
                    if not ce_symbol or not pe_symbol:
                        logger.info("Live option chain incomplete — performing dynamic DB lookup for ATM options...")
                        db_ce, db_ce_sec, db_pe, db_pe_sec, db_atm = await resolve_db_atm_options(broker_data, nifty_ltp)
                        ce_symbol = ce_symbol or db_ce
                        ce_sec_id = ce_sec_id or db_ce_sec
                        pe_symbol = pe_symbol or db_pe
                        pe_sec_id = pe_sec_id or db_pe_sec
                        atm_strike = atm_strike or db_atm

                    if not ce_symbol or not pe_symbol:
                        raise ValueError("ATM options details missing from both live API and database. Check broker connection.")
                    
                    logger.info(f"ATM Strike: {atm_strike} | CE Symbol: {ce_symbol} | PE Symbol: {pe_symbol}")
                    
                    # Fetch precise quote LTPs
                    try:
                        ce_quote = await get_market_quote(
                            broker_id=broker_data["broker_id"],
                            exchange="NSE",
                            symbol=ce_symbol,
                            security_id=ce_sec_id,
                            current_user=broker_data["user"],
                            db=session
                        )
                        curr_ce_ltp = float(ce_quote.get("last_price", 0.0))
                    except Exception:
                        curr_ce_ltp = 0.0
                    
                    try:
                        pe_quote = await get_market_quote(
                            broker_id=broker_data["broker_id"],
                            exchange="NSE",
                            symbol=pe_symbol,
                            security_id=pe_sec_id,
                            current_user=broker_data["user"],
                            db=session
                        )
                        curr_pe_ltp = float(pe_quote.get("last_price", 0.0))
                    except Exception:
                        curr_pe_ltp = 0.0

                    if is_paper and (curr_ce_ltp <= 0 or curr_pe_ltp <= 0):
                        curr_ce_ltp = target_combined_premium / 2.0
                        curr_pe_ltp = target_combined_premium / 2.0
                        logger.info(f"Paper mode — using simulated leg prices: CE Rs.{curr_ce_ltp:.2f}, PE Rs.{curr_pe_ltp:.2f}")

                    combined = curr_ce_ltp + curr_pe_ltp
                    logger.info(f"Premium details: CE LTP: {curr_ce_ltp:.2f} | PE LTP: {curr_pe_ltp:.2f} | Combined: {combined:.2f} (Target: {target_combined_premium:.2f})")
                    
                    # Check Entry Condition (Combined premium <= target_combined_premium + 1.0)
                    if combined > 0 and combined <= (target_combined_premium + 1.0):
                        logger.info(f"Combined premium {combined:.2f} satisfies target <= {target_combined_premium + 1.0:.2f}! Executing straddle entry...")
                        
                        # Resolve lot size
                        lot_size = await resolve_lot_size(broker_data, ce_sec_id)
                            
                        # Calculate quantity
                        # Qty Formula: ((Total Capital / combined premium) / 2) rounded to lot size
                        raw_qty = (capital / combined) / 2.0
                        qty = int(raw_qty // lot_size) * lot_size
                        
                        if qty < lot_size:
                            logger.warning(f"Calculated qty {qty} is less than lot size {lot_size}. Elevating to 1 lot ({lot_size}).")
                            qty = lot_size
                            
                        logger.info(f"Formula check: raw_qty={raw_qty:.2f} -> rounded_qty={qty} (Lot size: {lot_size})")
                        
                        # Execute Entry Orders
                        logger.info(f"Executing BUY orders for CE ({ce_symbol}) and PE ({pe_symbol}) with qty {qty}... [{mode_label}]")
                        
                        ce_payload = {
                            "trading_symbol": ce_symbol,
                            "security_id": ce_sec_id,
                            "quantity": qty,
                            "price": 0.0,
                            "transaction_type": "BUY",
                            "exchange": "NSE",
                            "order_type": "ENTRY-ZONE",
                            "product": "INTRADAY",
                            "expiry": expiry_date
                        }
                        pe_payload = {
                            "trading_symbol": pe_symbol,
                            "security_id": pe_sec_id,
                            "quantity": qty,
                            "price": 0.0,
                            "transaction_type": "BUY",
                            "exchange": "NSE",
                            "order_type": "ENTRY-ZONE",
                            "product": "INTRADAY",
                            "expiry": expiry_date
                        }
                        
                        if is_paper:
                            # Paper mode: execute through PaperTradingService
                            from app.services.paper_trading_service import PaperTradingService
                            ce_paper_payload = {
                                "symbol": ce_symbol,
                                "side": "BUY",
                                "qty": qty,
                                "price": curr_ce_ltp,
                                "order_type": "ENTRY-ZONE",
                                "security_id": ce_sec_id,
                                "product_type": "INTRADAY"
                            }
                            pe_paper_payload = {
                                "symbol": pe_symbol,
                                "side": "BUY",
                                "qty": qty,
                                "price": curr_pe_ltp,
                                "order_type": "ENTRY-ZONE",
                                "security_id": pe_sec_id,
                                "product_type": "INTRADAY"
                            }
                            async with async_session_maker() as session:
                                ce_place_res = await PaperTradingService.place_order(
                                    user_id=broker_data["user_id"],
                                    current_user_db_id=broker_data["user_id"],
                                    payload=ce_paper_payload,
                                    db=session
                                )
                                pe_place_res = await PaperTradingService.place_order(
                                    user_id=broker_data["user_id"],
                                    current_user_db_id=broker_data["user_id"],
                                    payload=pe_paper_payload,
                                    db=session
                                )
                            
                            ce_res = {
                                "success": ce_place_res.get("success", False),
                                "order_id": ce_place_res.get("order", {}).get("id") if ce_place_res.get("success") else None,
                                "message": ce_place_res.get("message") or "Auto-strategy Straddle Entry (Paper)"
                            }
                            pe_res = {
                                "success": pe_place_res.get("success", False),
                                "order_id": pe_place_res.get("order", {}).get("id") if pe_place_res.get("success") else None,
                                "message": pe_place_res.get("message") or "Auto-strategy Straddle Entry (Paper)"
                            }
                            logger.info("Paper mode — placed entry orders in PaperTradingService.")
                        else:
                            ce_res = await BrokerGateway.execute_order(
                                broker_name=broker_data["broker_name"],
                                client_id=broker_data["client_id"],
                                access_token=broker_data["access_token"],
                                order_data=ce_payload
                            )
                            pe_res = await BrokerGateway.execute_order(
                                broker_name=broker_data["broker_name"],
                                client_id=broker_data["client_id"],
                                access_token=broker_data["access_token"],
                                order_data=pe_payload
                            )
                        
                        success_ce = ce_res.get("success", False)
                        success_pe = pe_res.get("success", False)

                        if success_ce and success_pe:
                            is_verified = True
                            if not is_paper:
                                is_verified = await verify_orders_filled(
                                    ce_res.get("order_id") or ce_res.get("broker_order_id"),
                                    pe_res.get("order_id") or pe_res.get("broker_order_id")
                                )
                            
                            if is_verified:
                                logger.info(f"Dual order execution successful. [{mode_label}]")
                                entered = True
                                entry_ce_price = curr_ce_ltp
                                entry_pe_price = curr_pe_ltp
                                entry_combined = combined
                                
                                # Persist orders to DB
                                entry_msg_suffix = " (Paper)" if is_paper else ""
                                time_str = datetime.now(IST).strftime("%I:%M:%S %p")
                                logger.info("Logging orders to database...")
                                await persist_order_background(
                                    user_id=broker_data["user_id"],
                                    broker_id=broker_data["broker_id"],
                                    symbol=ce_symbol,
                                    exchange="NSE",
                                    transaction_type="BUY",
                                    qty=qty,
                                    price=entry_ce_price,
                                    status="COMPLETE",
                                    time_str=time_str,
                                    message=ce_res.get("message", f"Auto-strategy Straddle Entry{entry_msg_suffix}"),
                                    order_id=ce_res.get("order_id") or ce_res.get("broker_order_id"),
                                    security_id=ce_sec_id,
                                    order_type="ENTRY-ZONE",
                                    filled_qty=qty,
                                    traded_price=entry_ce_price,
                                    product="INTRADAY (EZ)"
                                )
                                await persist_order_background(
                                    user_id=broker_data["user_id"],
                                    broker_id=broker_data["broker_id"],
                                    symbol=pe_symbol,
                                    exchange="NSE",
                                    transaction_type="BUY",
                                    qty=qty,
                                    price=entry_pe_price,
                                    status="COMPLETE",
                                    time_str=time_str,
                                    message=pe_res.get("message", f"Auto-strategy Straddle Entry{entry_msg_suffix}"),
                                    order_id=pe_res.get("order_id") or pe_res.get("broker_order_id"),
                                    security_id=pe_sec_id,
                                    order_type="ENTRY-ZONE",
                                    filled_qty=qty,
                                    traded_price=entry_pe_price,
                                    product="INTRADAY (EZ)"
                                )
                            else:
                                logger.critical("Order verification failed! One or both orders were not completed on broker's end.")
                                logger.warning("Initiating emergency cancellation of partially executed straddle legs...")
                                await exit_positions_handler()
                                return
                        else:
                            logger.error(f"Order placement failed. CE response: {ce_res} | PE response: {pe_res}")
                            if success_ce or success_pe:
                                logger.critical("ALERT: Partial entry occurred! Strategy aborted due to execution failure.")
                            return
                    else:
                        logger.info(f"Combined premium is not within target range (Rs.{target_combined_premium - 1.0:.1f} - Rs.{target_combined_premium + 1.0:.1f}). Waiting...")
                        
            except Exception as loop_err:
                logger.error(f"Error in entry loop step: {loop_err}")
                
            if not entered:
                await asyncio.sleep(15)

        # 5. Position Monitoring (Exit target 1:1, stop-loss points)
        exit_target = entry_combined * 2.0
        exit_stoploss = entry_combined - stop_loss_points
        logger.info("--------------------------------------------------")
        logger.info(f"Entered Positions successfully! Entry Combined Premium: {entry_combined:.2f}")
        logger.info(f"Target Combined Premium (1:1): {exit_target:.2f}")
        logger.info(f"Stoploss Combined Premium ({stop_loss_points:.1f} pts): {exit_stoploss:.2f}")
        logger.info("Monitoring positions for exit target, stoploss, or 3:30 PM IST squareoff...")
        logger.info("--------------------------------------------------")
        
        curr_ce_ltp = entry_ce_price
        curr_pe_ltp = entry_pe_price
        
        while not exited:
            now_ist = datetime.now(IST)
            if now_ist.hour > 15 or (now_ist.hour == 15 and now_ist.minute >= 30):
                logger.info("Auto-squareoff time (3:30 PM IST) reached. Exiting positions.")
                break
                
            try:
                async with async_session_maker() as session:
                    try:
                        ce_quote = await get_market_quote(
                            broker_id=broker_data["broker_id"],
                            exchange="NSE",
                            symbol=ce_symbol,
                            security_id=ce_sec_id,
                            current_user=broker_data["user"],
                            db=session
                        )
                        curr_ce_ltp = float(ce_quote.get("last_price", 0.0))
                    except Exception as ce_err:
                        if not is_paper:
                            raise ce_err
                        logger.warning(f"Paper mode — CE option quote query failed, using previous LTP {curr_ce_ltp:.2f} ({ce_err})")

                    try:
                        pe_quote = await get_market_quote(
                            broker_id=broker_data["broker_id"],
                            exchange="NSE",
                            symbol=pe_symbol,
                            security_id=pe_sec_id,
                            current_user=broker_data["user"],
                            db=session
                        )
                        curr_pe_ltp = float(pe_quote.get("last_price", 0.0))
                    except Exception as pe_err:
                        if not is_paper:
                            raise pe_err
                        logger.warning(f"Paper mode — PE option quote query failed, using previous LTP {curr_pe_ltp:.2f} ({pe_err})")
                        
                    curr_combined = curr_ce_ltp + curr_pe_ltp
                    logger.info(f"Monitoring: Current CE LTP: {curr_ce_ltp:.2f} | PE LTP: {curr_pe_ltp:.2f} | Combined: {curr_combined:.2f} (Target: {exit_target:.2f}, Stoploss: {exit_stoploss:.2f})")
                    
                    if curr_combined >= exit_target:
                        logger.info(f"Target achieved! Combined premium {curr_combined:.2f} is >= {exit_target:.2f}.")
                        exited = True
                    elif curr_combined <= exit_stoploss:
                        logger.info(f"Stoploss hit! Combined premium {curr_combined:.2f} is <= {exit_stoploss:.2f}.")
                        exited = True
                        
            except Exception as mon_err:
                logger.error(f"Error in monitor loop: {mon_err}")
                
            if not exited:
                await asyncio.sleep(10)

        # Trigger normal exit square-off
        await exit_positions_handler()
        
    except asyncio.CancelledError:
        logger.info("Strategy execution cancelled/deactivated by user.")
        if entered and not exited:
            logger.warning("Active positions detected during cancellation. Initiating emergency exit square-off...")
            await asyncio.shield(exit_positions_handler())
        raise

    logger.info("==================================================")
    logger.info(f"Strategy Completed successfully! [{mode_label}]")
    logger.info("==================================================")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Automated Nifty Straddle Option Buying Strategy")
    parser.add_argument("--capital", type=float, help="Capital to allocate (must be >= 20000)")
    parser.add_argument("--entry-premium", type=float, default=35.0, help="Combined entry premium target (default: 35.0)")
    parser.add_argument("--sl", type=float, default=30.0, help="Stop-loss points (default: 30.0)")
    parser.add_argument("--paper", action="store_true", help="Run in paper trading mode (simulated fills)")
    parser.add_argument("--force", action="store_true", help="Force strategy execution even if it has already run today")
    
    args = parser.parse_args()
    
    try:
        asyncio.run(
            run_strategy(
                override_capital=args.capital,
                target_combined_premium=args.entry_premium,
                stop_loss_points=args.sl,
                is_paper=args.paper,
                force_run=args.force
            )
        )
    except KeyboardInterrupt:
        logger.info("Strategy execution interrupted by user.")
    except Exception as err:
        logger.critical(f"Unhandled strategy exception: {err}", exc_info=True)
