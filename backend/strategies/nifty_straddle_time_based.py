import os
import sys
import asyncio
import logging
import argparse
from datetime import datetime, timezone, timedelta, date, time as dt_time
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
        logging.FileHandler("nifty_straddle_time_based.log", encoding="utf-8")
    ]
)
logger = logging.getLogger("nifty_straddle_time_based")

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


def parse_expiry_date(exp_str: str) -> date:
    """Safely parses broker expiry date strings into a python date object."""
    for fmt in ("%Y-%m-%d", "%d-%b-%y", "%d-%b-%Y", "%Y%m%d"):
        try:
            return datetime.strptime(exp_str.strip(), fmt).date()
        except ValueError:
            continue
    raise ValueError(f"Could not parse expiry date string: {exp_str}")


async def get_active_broker_and_user():
    """Queries the local database for the first active broker and its owner."""
    async with async_session_maker() as session:
        broker_stmt = select(Broker).filter(Broker.status == "active").limit(1)
        res = await session.execute(broker_stmt)
        broker = res.scalars().first()
        if not broker:
            raise ValueError("No active broker found in database. Please connect a broker first.")
        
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


async def fetch_nearest_nifty_expiry(broker_data):
    """Fetches the nearest Nifty options expiry date."""
    logger.info("Fetching expiry dates for Nifty...")
    async with async_session_maker() as session:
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
                
                today_dt = datetime.now(IST).date()
                valid_expiries = []
                for exp in expiries:
                    try:
                        exp_dt = parse_expiry_date(exp)
                        if exp_dt >= today_dt:
                            valid_expiries.append((exp_dt, exp))
                    except Exception:
                        continue
                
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


async def run_strategy(case_num=1, target_premium=35.0, user_qty=None, stop_loss_points=10.0, target_reward_ratio=2.0, is_paper=False, force_run=False):
    mode_label = "Paper" if is_paper else "Live"
    logger.info("==================================================")
    logger.info(f"Starting Nifty Straddle Time-based Strategy (Case {case_num}) [{mode_label}]")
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

    # Validate session token
    if not is_paper:
        session_valid = await BrokerGateway.validate_session(
            broker_name=broker_data["broker_name"],
            client_id=broker_data["client_id"],
            access_token=broker_data["access_token"]
        )
        if not session_valid:
            logger.error("Active broker token is invalid or expired. Please re-generate token.")
            return
        logger.info("Broker token validated successfully.")

    # 2. Fetch Closest Expiry
    try:
        expiry_date = await fetch_nearest_nifty_expiry(broker_data)
        expiry_dt = parse_expiry_date(expiry_date)
        today_dt = datetime.now(IST).date()
        logger.info(f"Nearest expiry: {expiry_date} (parsed: {expiry_dt}) | Today: {today_dt}")
    except Exception as e:
        logger.error(f"Expiry date resolution failed: {e}")
        return

    # 3. Determine monitoring start time (TEMPORARILY DISABLED FOR TESTING)
    # Case 1: 2:30 PM (14:30)
    # Case 2: 2:45 PM (14:45)
    # start_hour = 14
    # start_minute = 30 if case_num == 1 else 45
    # logger.info(f"Target start time: {start_hour:02d}:{start_minute:02d} IST")

    # Waiting loop for time trigger (TEMPORARILY COMMENTED OUT)
    # while True:
    #     now_ist = datetime.now(IST)
    #     
    #     # Stop check: Don't buy after 3:10 PM (15:10 IST)
    #     if now_ist.hour > 15 or (now_ist.hour == 15 and now_ist.minute >= 10):
    #         logger.warning(f"Current time ({now_ist.strftime('%H:%M')} IST) is past the 3:10 PM threshold. Strategy aborted.")
    #         return
    #
    #     if now_ist.hour > start_hour or (now_ist.hour == start_hour and now_ist.minute >= start_minute):
    #         logger.info(f"Start time reached ({now_ist.strftime('%H:%M')} IST). Proceeding with ATM Option Chain selection...")
    #         break
    #         
    #     logger.info(f"Waiting for start time... Current: {now_ist.strftime('%H:%M:%S')} IST")
    #     await asyncio.sleep(15)
    
    logger.info("TEMPORARY: Bypassing time wait loop. Proceeding immediately to premium monitoring...")

    # 4. Fetch ATM Strike, calculate Max Pain and filter
    ce_symbol, ce_sec_id = None, None
    pe_symbol, pe_sec_id = None, None
    lot_size = 25
    
    try:
        async with async_session_maker() as session:
            logger.info("Fetching Nifty LTP to determine ATM strike...")
            nifty_quote = await get_market_quote(
                broker_id=broker_data["broker_id"],
                exchange="NSE",
                symbol="NIFTY",
                security_id="13",
                current_user=broker_data["user"],
                db=session
            )
            nifty_ltp = float(nifty_quote.get("last_price", 0.0))
            if nifty_ltp <= 0:
                raise ValueError(f"Invalid Nifty Index LTP fetched: {nifty_ltp}")
            
            logger.info(f"Nifty Spot price: {nifty_ltp:.2f}")

            # Fetch Option Chain
            chain = await get_option_chain(
                broker_id=broker_data["broker_id"],
                underlying_symbol="NIFTY",
                expiry=expiry_date,
                current_user=broker_data["user"],
                db=session
            )
            options_list = chain.get("data", {}).get("oc", [])
            if not options_list:
                raise ValueError("Could not retrieve Nifty Option Chain.")

            # Calculate ATM Strike (closest strike to Nifty LTP)
            atm_option = min(options_list, key=lambda x: abs(x["strike_price"] - nifty_ltp))
            atm_strike = atm_option["strike_price"]

            logger.info(f"ATM Strike resolved: {atm_strike}")

            ce_info = atm_option.get("ce", {})
            pe_info = atm_option.get("pe", {})
            ce_symbol = ce_info.get("trading_symbol")
            ce_sec_id = ce_info.get("security_id")
            pe_symbol = pe_info.get("trading_symbol")
            pe_sec_id = pe_info.get("security_id")

            if not ce_symbol or not pe_symbol:
                raise ValueError("ATM options symbols missing from option chain data.")
                
            lot_size = await resolve_lot_size(broker_data, ce_sec_id)
    except Exception as init_err:
        logger.error(f"Failed to initialize ATM option selection: {init_err}")
        return

    # Resolve Entry Quantity
    if not user_qty:
        logger.error("Quantity must be specified by the user.")
        return
        
    qty = (user_qty // lot_size) * lot_size
    if qty <= 0:
        logger.warning(f"User specified qty {user_qty} is less than lot size {lot_size}. Setting to 1 lot ({lot_size}).")
        qty = lot_size
    logger.info(f"Allocated entry quantity: {qty} shares ({qty // lot_size} lots)")

    # 5. Monitoring loop for Combined Premium Entry Condition (<= target_premium, default 35)
    entered = False
    exited = False
    entry_ce_price = 0.0
    entry_pe_price = 0.0
    entry_combined = 0.0
    curr_ce_ltp = 0.0
    curr_pe_ltp = 0.0

    async def verify_orders_filled(ce_order_id, pe_order_id, max_retries=10, delay=1.0) -> bool:
        logger.info(f"Verifying live order status with broker. CE ID: {ce_order_id} | PE ID: {pe_order_id}")
        ce_filled, pe_filled = False, False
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
                            logger.error(f"CE order {ce_order_id} failed: {status}")
                            return False
                    elif ord_id_str == str(pe_order_id):
                        status = str(o.get("status", "")).upper()
                        if status in ["COMPLETE", "FILLED", "TRADED"]:
                            pe_filled = True
                        elif status in ["REJECTED", "FAILED", "CANCELLED"]:
                            logger.error(f"PE order {pe_order_id} failed: {status}")
                            return False

                if ce_filled and pe_filled:
                    logger.info("Both CE and PE straddle orders successfully filled.")
                    return True

                logger.info(f"Verification {attempt}/{max_retries}: CE filled={ce_filled}, PE filled={pe_filled}. Retrying...")
                await asyncio.sleep(delay)
            except Exception as e:
                logger.warning(f"Error fetching orders from broker: {e}. Retrying...")
                await asyncio.sleep(delay)
        return ce_filled and pe_filled

    async def exit_positions_handler():
        nonlocal curr_ce_ltp, curr_pe_ltp
        logger.info("Executing SELL orders to exit time-based straddle...")
        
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
            logger.info("Straddle exit executed successfully.")
        else:
            logger.error(f"Straddle exit failed! CE: {exit_ce_res} | PE: {exit_pe_res}")
            logger.warning("ALERT: Positions might be open. Close them manually.")
            
        exit_msg_suffix = " (Paper)" if is_paper else ""
        time_str = datetime.now(IST).strftime("%I:%M:%S %p")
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

    logger.info(f"Monitoring combined premium. Target Entry Premium: {target_premium:.2f}")
    try:
        while not entered:
            now_ist = datetime.now(IST)
            
            # Don't buy after 3:10 PM (15:10 IST)
            if now_ist.hour > 15 or (now_ist.hour == 15 and now_ist.minute >= 10):
                logger.warning("Monitoring timeout: Time is past 3:10 PM. Strategy aborted without execution.")
                return

            try:
                async with async_session_maker() as session:
                    # Fetch live option prices
                    ce_quote = await get_market_quote(
                        broker_id=broker_data["broker_id"],
                        exchange="NSE",
                        symbol=ce_symbol,
                        security_id=ce_sec_id,
                        current_user=broker_data["user"],
                        db=session
                    )
                    curr_ce_ltp = float(ce_quote.get("last_price", 0.0))
                    
                    pe_quote = await get_market_quote(
                        broker_id=broker_data["broker_id"],
                        exchange="NSE",
                        symbol=pe_symbol,
                        security_id=pe_sec_id,
                        current_user=broker_data["user"],
                        db=session
                    )
                    curr_pe_ltp = float(pe_quote.get("last_price", 0.0))
                    
                    combined = curr_ce_ltp + curr_pe_ltp
                    logger.info(f"CE LTP: {curr_ce_ltp:.2f} | PE LTP: {curr_pe_ltp:.2f} | Combined Premium: {combined:.2f} (Target: {target_premium:.2f})")

                    # Entry criteria: combined premium has decayed to/below target premium (default 35)
                    if combined > 0 and combined <= target_premium:
                        logger.info(f"Combined premium {combined:.2f} satisfies target <= {target_premium:.2f}! Executing entry...")
                        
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
                                logger.info("Straddle entry order filled successfully.")
                                entered = True
                                entry_ce_price = curr_ce_ltp
                                entry_pe_price = curr_pe_ltp
                                entry_combined = combined

                                # Persist entry to local DB
                                entry_msg_suffix = " (Paper)" if is_paper else ""
                                time_str = datetime.now(IST).strftime("%I:%M:%S %p")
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
                                logger.critical("Order verification failed! Squaring off immediately.")
                                await exit_positions_handler()
                                return
                        else:
                            logger.error(f"Straddle entry order failed. CE: {ce_res} | PE: {pe_res}")
                            return
            except Exception as loop_err:
                logger.error(f"Error in entry monitoring step: {loop_err}")

            if not entered:
                await asyncio.sleep(5)

        # 6. Monitor Exit (Risk:Reward target ratio 1:2)
        # Risk is stop_loss_points (default 10). Target gain is stop_loss_points * target_reward_ratio (default 20).
        exit_target = entry_combined + (stop_loss_points * target_reward_ratio)
        exit_stoploss = entry_combined - stop_loss_points

        logger.info("--------------------------------------------------")
        logger.info(f"Entered Time-based Straddle! Entry combined: {entry_combined:.2f}")
        logger.info(f"Stop-loss level: {exit_stoploss:.2f} (-{stop_loss_points} points)")
        logger.info(f"Target level (1:{target_reward_ratio:.1f}): {exit_target:.2f} (+{stop_loss_points * target_reward_ratio} points)")
        logger.info("Monitoring positions for targets or 3:30 PM square-off...")
        logger.info("--------------------------------------------------")

        while not exited:
            now_ist = datetime.now(IST)
            if now_ist.hour > 15 or (now_ist.hour == 15 and now_ist.minute >= 30):
                logger.info("Market closing squareoff (3:30 PM) reached. Exiting positions.")
                break

            try:
                async with async_session_maker() as session:
                    # Fetch LTP
                    ce_quote = await get_market_quote(
                        broker_id=broker_data["broker_id"],
                        exchange="NSE",
                        symbol=ce_symbol,
                        security_id=ce_sec_id,
                        current_user=broker_data["user"],
                        db=session
                    )
                    curr_ce_ltp = float(ce_quote.get("last_price", 0.0))
                    
                    pe_quote = await get_market_quote(
                        broker_id=broker_data["broker_id"],
                        exchange="NSE",
                        symbol=pe_symbol,
                        security_id=pe_sec_id,
                        current_user=broker_data["user"],
                        db=session
                    )
                    curr_pe_ltp = float(pe_quote.get("last_price", 0.0))
                    
                    curr_combined = curr_ce_ltp + curr_pe_ltp
                    logger.info(f"Current CE LTP: {curr_ce_ltp:.2f} | PE LTP: {curr_pe_ltp:.2f} | Combined: {curr_combined:.2f} (Target: {exit_target:.2f}, SL: {exit_stoploss:.2f})")

                    if curr_combined >= exit_target:
                        logger.info(f"Target level {exit_target:.2f} achieved!")
                        exited = True
                    elif curr_combined <= exit_stoploss:
                        logger.info(f"Stop-loss level {exit_stoploss:.2f} hit!")
                        exited = True
            except Exception as mon_err:
                logger.error(f"Error in exit monitoring step: {mon_err}")

            if not exited:
                await asyncio.sleep(5)

        # Trigger exit sell execution
        await exit_positions_handler()

    except asyncio.CancelledError:
        logger.info("Strategy cancelled by user request.")
        if entered and not exited:
            logger.warning("Active positions open. Triggering emergency square-off...")
            await asyncio.shield(exit_positions_handler())
        raise

    logger.info("==================================================")
    logger.info("Time-based Straddle Strategy Completed.")
    logger.info("==================================================")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Time-based Nifty Expiry Straddle Strategy")
    parser.add_argument("--case", type=int, choices=[1, 2], default=1, help="Case 1 (2:30 PM entry) or Case 2 (2:45 PM entry)")
    parser.add_argument("--qty", type=int, required=True, help="Straddle quantity (shares, e.g. 50/100/150)")
    parser.add_argument("--premium", type=float, default=35.0, help="Target combined premium threshold (default: 35.0)")
    parser.add_argument("--sl", type=float, default=10.0, help="Stop-loss points (default: 10.0)")
    parser.add_argument("--ratio", type=float, default=2.0, help="Target reward ratio multiplier of SL (default: 2.0)")
    parser.add_argument("--paper", action="store_true", help="Run in simulated paper trading mode")
    parser.add_argument("--force", action="store_true", help="Force strategy execution even if it has already run today")

    args = parser.parse_args()

    try:
        asyncio.run(
            run_strategy(
                case_num=args.case,
                target_premium=args.premium,
                user_qty=args.qty,
                stop_loss_points=args.sl,
                target_reward_ratio=args.ratio,
                is_paper=args.paper,
                force_run=args.force
            )
        )
    except KeyboardInterrupt:
        logger.info("Execution interrupted by keyboard.")
    except Exception as err:
        logger.critical(f"Unhandled exception: {err}", exc_info=True)
