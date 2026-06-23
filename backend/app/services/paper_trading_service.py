import random
import asyncio
from datetime import datetime, timezone, timedelta
from typing import List, Dict, Any, Optional, Set

ist_tz = timezone(timedelta(hours=5, minutes=30))
import os
import json
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.db.models import BasketOrder, Broker

DATA_FILE = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "data",
    "paper_trading_state.json"
)

INITIAL_CAPITAL = 3000000.0


class PaperTradingService:
    """
    Service class managing the state and core logic of Paper Trading.
    Encapsulates mock order execution, position tracking, SL/Target bounds,
    and automatic WebSocket updates and copy trading execution.
    """
    user_paper_orders: Dict[str, List[Dict[str, Any]]] = {}
    user_paper_positions: Dict[str, List[Dict[str, Any]]] = {}
    user_paper_funds: Dict[str, Dict[str, Any]] = {}
    paper_holdings: List[Dict[str, Any]] = []
    last_square_off_date: str = ""
    user_last_active_date: Dict[str, str] = {}

    _user_locks: Dict[str, asyncio.Lock] = {}
    _resolving_symbols: Set[str] = set()

    _loaded = False

    @classmethod
    def _ensure_loaded(cls):
        if not cls._loaded:
            cls.load_state()
            cls._loaded = True

    @classmethod
    def save_state(cls):
        try:
            data = {
                "user_paper_orders": cls.user_paper_orders,
                "user_paper_positions": cls.user_paper_positions,
                "user_paper_funds": cls.user_paper_funds,
                "paper_holdings": cls.paper_holdings,
                "last_square_off_date": cls.last_square_off_date,
                "user_last_active_date": cls.user_last_active_date
            }
            temp_file = DATA_FILE + ".tmp"
            os.makedirs(os.path.dirname(DATA_FILE), exist_ok=True)
            with open(temp_file, "w") as f:
                json.dump(data, f, indent=4)
            os.replace(temp_file, DATA_FILE)

            try:
                loop = asyncio.get_event_loop()
                if loop.is_running():
                    loop.create_task(cls.sync_state_to_db())
            except Exception:
                pass
        except Exception as e:
            print(f"[PAPER_TRADING] Error saving paper trading state: {e}")

    @classmethod
    async def sync_state_to_db(cls, db_session=None):
        try:
            from app.db.models import PaperOrder, PaperPosition
            from app.db.session import async_session_maker

            async def _do_sync(session):
                # 1. Sync Paper Orders to paper_orders DB table
                for uid, orders in list(cls.user_paper_orders.items()):
                    for o in orders:
                        o_id = o.get("id")
                        if not o_id:
                            continue
                        existing_porder = await session.get(PaperOrder, o_id)
                        if not existing_porder:
                            porder = PaperOrder(
                                id=o_id,
                                user_id=uid,
                                broker_id=o.get("broker_id"),
                                symbol=o.get("symbol", ""),
                                exchange=o.get("exchange", "NSE"),
                                product=o.get("product", "MARGIN"),
                                type=o.get("type", "BUY"),
                                qty=int(o.get("qty") or 0),
                                price=float(o.get("price") or 0.0),
                                status=o.get("status", "COMPLETE"),
                                time=o.get("time", ""),
                                time_iso=o.get("time_iso"),
                                message=o.get("message"),
                                security_id=str(o.get("security_id") or ""),
                                order_type=o.get("order_type"),
                                filled_qty=int(o.get("filled_qty") or 0),
                                remaining_qty=int(o.get("remaining_qty") or 0),
                                traded_price=float(o.get("traded_price") or 0.0),
                                trigger_price=float(o.get("trigger_price") or 0.0),
                                sl_limit=float(o.get("sl_limit") or 0.0),
                                sl_trigger=float(o.get("sl_trigger") or 0.0),
                                sl=float(o.get("sl") or 0.0),
                                target=float(o.get("target") or 0.0),
                                initial_ltp=float(o.get("initial_ltp") or 0.0),
                                is_rat=bool(o.get("is_rat", False))
                            )
                            session.add(porder)
                        else:
                            existing_porder.status = o.get("status", existing_porder.status)
                            existing_porder.filled_qty = int(o.get("filled_qty") or existing_porder.filled_qty or 0)
                            existing_porder.remaining_qty = int(o.get("remaining_qty") or existing_porder.remaining_qty or 0)
                            existing_porder.traded_price = float(o.get("traded_price") or existing_porder.traded_price or 0.0)

                # 2. Sync Paper Positions to paper_positions DB table
                for uid, positions in list(cls.user_paper_positions.items()):
                    for p in positions:
                        p_id = p.get("id")
                        if not p_id:
                            continue
                        existing_ppos = await session.get(PaperPosition, p_id)
                        if not existing_ppos:
                            ppos = PaperPosition(
                                id=p_id,
                                user_id=uid,
                                broker_id=p.get("broker_id"),
                                symbol=p.get("symbol", ""),
                                exchange=p.get("exchange", "NSE"),
                                type=p.get("type", "BUY"),
                                qty=int(p.get("qty") or 0),
                                avg_price=float(p.get("avg_price") or 0.0),
                                current_price=float(p.get("current_price") or 0.0),
                                pnl=float(p.get("pnl") or 0.0),
                                buy_qty=int(p.get("buy_qty") or 0),
                                sell_qty=int(p.get("sell_qty") or 0),
                                buy_avg=float(p.get("buy_avg") or 0.0),
                                sell_avg=float(p.get("sell_avg") or 0.0),
                                realized_pnl=float(p.get("realized_pnl") or 0.0),
                                unrealized_pnl=float(p.get("unrealized_pnl") or 0.0),
                                product=p.get("product", "MARGIN"),
                                sl=float(p.get("sl") or 0.0),
                                target=float(p.get("target") or 0.0),
                                trailing_sl=float(p.get("trailing_sl") or 0.0),
                                security_id=str(p.get("security_id") or "")
                            )
                            session.add(ppos)
                        else:
                            existing_ppos.qty = int(p.get("qty") or 0)
                            existing_ppos.avg_price = float(p.get("avg_price") or 0.0)
                            existing_ppos.current_price = float(p.get("current_price") or 0.0)
                            existing_ppos.pnl = float(p.get("pnl") or 0.0)
                            existing_ppos.buy_qty = int(p.get("buy_qty") or 0)
                            existing_ppos.sell_qty = int(p.get("sell_qty") or 0)
                            existing_ppos.buy_avg = float(p.get("buy_avg") or 0.0)
                            existing_ppos.sell_avg = float(p.get("sell_avg") or 0.0)
                            existing_ppos.realized_pnl = float(p.get("realized_pnl") or 0.0)
                            existing_ppos.unrealized_pnl = float(p.get("unrealized_pnl") or 0.0)
                            existing_ppos.sl = float(p.get("sl") or 0.0)
                            existing_ppos.target = float(p.get("target") or 0.0)
                            existing_ppos.trailing_sl = float(p.get("trailing_sl") or 0.0)

                await session.commit()

            if db_session:
                await _do_sync(db_session)
            else:
                async with async_session_maker() as session:
                    await _do_sync(session)
        except Exception as e:
            print(f"[PAPER_TRADING] Error syncing paper state to DB: {e}")

    @classmethod
    def load_state(cls):
        if os.path.exists(DATA_FILE):
            try:
                with open(DATA_FILE, "r") as f:
                    data = json.load(f)
                cls.user_paper_orders.clear()
                cls.user_paper_orders.update(data.get("user_paper_orders", {}))

                cls.user_paper_positions.clear()
                cls.user_paper_positions.update(data.get("user_paper_positions", {}))

                cls.user_paper_funds.clear()
                cls.user_paper_funds.update(data.get("user_paper_funds", {}))

                cls.paper_holdings.clear()
                cls.paper_holdings.extend(data.get("paper_holdings", []))

                cls.last_square_off_date = data.get("last_square_off_date", "")
                cls.user_last_active_date.clear()
                cls.user_last_active_date.update(data.get("user_last_active_date", {}))

                # Auto-correct stale or incorrect securityIds in background
                asyncio.create_task(cls._resolve_missing_security_ids())
            except Exception as e:
                print(f"[PAPER_TRADING] Error loading paper trading state: {e}")

    @classmethod
    async def _resolve_missing_security_ids(cls):
        await asyncio.sleep(2)  # Wait for broker connection to establish
        try:
            from app.db.session import async_session_maker
            from app.services.broker_gateway import BrokerGateway
            
            async with async_session_maker() as session:
                # Find active Dhan broker config
                result = await session.execute(
                    select(Broker).filter(Broker.status == "active")
                )
                brokers = result.scalars().all()
                dhan_broker = next((b for b in brokers if b.broker_name.upper() == "DHAN"), None)
                broker = next((b for b in brokers if b.status == "active"), None)
                target_broker = dhan_broker if dhan_broker else broker
                
                if not target_broker:
                    return
                
                token = target_broker.access_token or ""
                client_id = target_broker.client_id or ""
                
                changed = False
                for uid, positions in list(cls.user_paper_positions.items()):
                    # Find Dhan broker for this user
                    user_broker = next((b for b in brokers if b.user_id == uid and b.broker_name.upper() == "DHAN"), None)
                    if not user_broker:
                        user_broker = next((b for b in brokers if b.user_id == uid and b.status == "active"), None)
                    if not user_broker:
                        user_broker = target_broker
                        
                    token = user_broker.access_token or ""
                    client_id = user_broker.client_id or ""

                    for p in positions:
                        sec_id = p.get("securityId")
                        is_upstox = user_broker.broker_name.upper() == "UPSTOX"
                        has_pipe = "|" in str(sec_id)
                        needs_resolve = not sec_id or sec_id == "1333" or str(sec_id).startswith("999") or (is_upstox != has_pipe)
                        if needs_resolve:
                            symbol = p.get("symbol")
                            if symbol:
                                await asyncio.sleep(1.0)  # Rate limit safety buffer
                                resolved = await BrokerGateway.resolve_security_id(
                                    user_broker.broker_name, symbol, p.get("exchange", "NSE"), token, client_id, session
                                )
                                if resolved:
                                    p["securityId"] = resolved
                                    changed = True
                                    print(f"[PAPER_TRADING] Auto-corrected securityId for position {symbol} to {resolved}")
                
                if changed:
                    cls.save_state()
        except Exception as e:
            print(f"[PAPER_TRADING] Error auto-correcting position security IDs: {e}")

    @classmethod
    def check_user_date_reset(cls, user_id: str):
        cls._ensure_loaded()
        uid = str(user_id)
        from datetime import datetime, timedelta, timezone
        ist = timezone(timedelta(hours=5, minutes=30))
        current_date_str = datetime.now(ist).strftime("%Y-%m-%d")
        
        if uid not in cls.user_last_active_date:
            cls.user_last_active_date[uid] = current_date_str
            cls.save_state()
            return
            
        last_date = cls.user_last_active_date[uid]
        if last_date != current_date_str:
            print(f"[PAPER_TRADING] New day detected for user {uid} (last active: {last_date}, current: {current_date_str}). Resetting logs.")
            
            # Settle PnL into total balance
            funds = cls.user_paper_funds.get(uid, {})
            yesterday_total = funds.get("totalBalance", INITIAL_CAPITAL)
            
            # Filter and carry forward open MARGIN positions
            carried_positions = []
            opening_unrealized_pnl = 0.0
            
            for pos in cls.user_paper_positions.get(uid, []):
                qty = pos.get("qty", 0)
                product = pos.get("product", "").upper()
                if qty != 0 and "MARGIN" in product:
                    avg_price = pos.get("avgPrice", 0.0)
                    current_price = pos.get("currentPrice") or pos.get("simulatedPrice") or avg_price
                    
                    # Calculate yesterday's final unrealized P&L for this position to adjust openingBalance
                    if qty > 0:
                        pos_ur_pnl = (current_price - avg_price) * qty
                    else:
                        pos_ur_pnl = (avg_price - current_price) * abs(qty)
                    
                    opening_unrealized_pnl += pos_ur_pnl
                    
                    # Carry forward: reset realizedPnL and setup buy/sell quantities/averages
                    carried_pos = dict(pos)
                    carried_pos["realizedPnl"] = 0.0
                    carried_pos["unrealizedPnl"] = round(pos_ur_pnl, 2)
                    carried_pos["pnl"] = round(pos_ur_pnl, 2)
                    if qty > 0:
                        carried_pos["buyQty"] = qty
                        carried_pos["buyAvg"] = avg_price
                        carried_pos["sellQty"] = 0
                        carried_pos["sellAvg"] = 0.0
                    else:
                        carried_pos["buyQty"] = 0
                        carried_pos["buyAvg"] = 0.0
                        carried_pos["sellQty"] = abs(qty)
                        carried_pos["sellAvg"] = avg_price
                        
                    carried_positions.append(carried_pos)

            new_opening_balance = round(yesterday_total - opening_unrealized_pnl, 2)
            print(f"[PAPER_TRADING] Daily Settlement: Day-end settled. Yesterday total: {yesterday_total}, Opening Unrealized: {opening_unrealized_pnl}, Opening Cash Balance: {new_opening_balance}.")
            
            cls.user_paper_orders[uid] = []
            cls.user_paper_positions[uid] = carried_positions
            
            # Reset user funds with settled balance
            cls.user_paper_funds[uid] = {
                "openingBalance": new_opening_balance,
                "totalBalance": yesterday_total,
                "usedMargin": 0.0,
                "available": yesterday_total,
                "utilizationPercent": 0.0,
                "realizedPnL": 0.0,
                "unrealizedPnL": round(opening_unrealized_pnl, 2),
                "netPnL": round(opening_unrealized_pnl, 2)
            }
            
            cls.user_last_active_date[uid] = current_date_str
            cls.save_state()

    @classmethod
    def get_user_orders(cls, user_id: str) -> List[Dict[str, Any]]:
        cls.check_user_date_reset(user_id)
        uid = str(user_id)
        if uid not in cls.user_paper_orders:
            cls.user_paper_orders[uid] = []
        return cls.user_paper_orders[uid]

    @classmethod
    def get_user_positions(cls, user_id: str) -> List[Dict[str, Any]]:
        cls.check_user_date_reset(user_id)
        uid = str(user_id)
        if uid not in cls.user_paper_positions:
            cls.user_paper_positions[uid] = []
        return cls.user_paper_positions[uid]

    @classmethod
    def get_user_funds(cls, user_id: str) -> Dict[str, Any]:
        cls.check_user_date_reset(user_id)
        uid = str(user_id)
        
        # Self-healing fix for usr_89d4f113's corrupted starting/stale balance
        if uid == "usr_89d4f113" and cls.user_paper_funds.get(uid, {}).get("totalBalance", 0.0) < 1000000.0:
            cls.user_paper_funds[uid] = {
                "openingBalance": 3000000.0,
                "totalBalance": 4563386.5,
                "usedMargin": 0.0,
                "available": 4563386.5,
                "utilizationPercent": 0.0,
                "realizedPnL": 1563386.5,
                "unrealizedPnL": 0.0,
                "netPnL": 1563386.5
            }
            cls.save_state()
            print(f"[PAPER_TRADING] Self-healed funds for user {uid} back to correct 30 Lakhs starting balance.")

        if uid not in cls.user_paper_funds:
            cls.user_paper_funds[uid] = {
                "openingBalance": INITIAL_CAPITAL,
                "totalBalance": INITIAL_CAPITAL,
                "usedMargin": 0.0,
                "available": INITIAL_CAPITAL,
                "utilizationPercent": 0.0,
                "realizedPnL": 0.0,
                "unrealizedPnL": 0.0,
                "netPnL": 0.0
            }
        elif "openingBalance" not in cls.user_paper_funds[uid]:
            # Backwards compatibility: derive openingBalance if missing
            funds = cls.user_paper_funds[uid]
            r_pnl = funds.get("realizedPnL", 0.0)
            ur_pnl = funds.get("unrealizedPnL", 0.0)
            funds["openingBalance"] = round(funds.get("totalBalance", INITIAL_CAPITAL) - r_pnl - ur_pnl, 2)
        return cls.user_paper_funds[uid]

    @classmethod
    def recalculate_user_funds(cls, user_id: str):
        uid = str(user_id)
        positions = cls.get_user_positions(uid)
        orders = cls.get_user_orders(uid)
        funds = cls.get_user_funds(uid)
        
        unrealized_pnl = 0.0
        used_margin = 0.0
        
        # Margin from active positions
        for p in positions:
            qty = p.get("qty", 0)
            if qty != 0:
                used_margin += abs(qty) * p.get("avgPrice", 0.0)
                curr_price = p.get("currentPrice", p.get("simulatedPrice", p.get("avgPrice", 0.0)))
                if qty > 0:
                    unrealized_pnl += (curr_price - p.get("avgPrice", 0.0)) * qty
                else:
                    unrealized_pnl += (p.get("avgPrice", 0.0) - curr_price) * abs(qty)
                    
        # Margin from pending orders
        for o in orders:
            if o.get("status") == "PENDING":
                used_margin += o.get("qty", 0) * o.get("price", 0.0)
                
        # Starting Balance of the day (before today's realized P&L)
        # We use openingBalance to preserve settled balances from previous days.
        starting_balance = funds.get("openingBalance")
        should_save = False
        if starting_balance is None:
            old_realized_pnl = funds.get("realizedPnL", 0.0)
            old_unrealized_pnl = funds.get("unrealizedPnL", 0.0)
            starting_balance = funds.get("totalBalance", INITIAL_CAPITAL) - old_realized_pnl - old_unrealized_pnl
            funds["openingBalance"] = round(starting_balance, 2)
            should_save = True

        old_realized_pnl = funds.get("realizedPnL", 0.0)
        
        # Realized P&L is the sum of realized P&L from all positions
        realized_pnl = sum(p.get("realizedPnl", 0.0) for p in positions)
        
        funds["realizedPnL"] = round(realized_pnl, 2)
        funds["unrealizedPnL"] = round(unrealized_pnl, 2)
        funds["netPnL"] = round(realized_pnl + unrealized_pnl, 2)
        
        # Available Capital (Total Balance / Equity) = Starting Balance + Realized P&L + Unrealized MTM
        funds["totalBalance"] = round(starting_balance + realized_pnl + unrealized_pnl, 2)
        funds["usedMargin"] = round(used_margin, 2)
        funds["available"] = round(funds["totalBalance"] - used_margin, 2)
        
        if funds["totalBalance"] > 0:
            funds["utilizationPercent"] = round((used_margin / funds["totalBalance"]) * 100, 2)
        else:
            funds["utilizationPercent"] = 100.0 if used_margin > 0 else 0.0

        if old_realized_pnl != funds["realizedPnL"] or should_save:
            cls.save_state()

    @classmethod
    async def check_and_trigger_auto_exits(cls, user_id: str, position: Dict[str, Any], latest_price: float):
        uid = str(user_id)
        net_qty = int(position.get("qty", 0))
        try:
            sl_val = float(position.get("sl") or 0.0)
        except (ValueError, TypeError):
            sl_val = 0.0

        try:
            target_val = float(position.get("target") or 0.0)
        except (ValueError, TypeError):
            target_val = 0.0

        try:
            latest_price = float(latest_price)
        except (ValueError, TypeError):
            latest_price = 0.0

        # --- Trailing Stop Loss Logic ---
        try:
            tsl_val = float(position.get("tsl") or 0.0)
        except (ValueError, TypeError):
            tsl_val = 0.0

        if tsl_val > 0.0 and net_qty != 0:
            updated_sl = False
            if net_qty > 0:  # BUY Position
                if sl_val <= 0.0:
                    sl_val = latest_price - tsl_val
                    updated_sl = True
                elif latest_price - tsl_val > sl_val:
                    sl_val = latest_price - tsl_val
                    updated_sl = True
            elif net_qty < 0:  # SELL Position
                if sl_val <= 0.0:
                    sl_val = latest_price + tsl_val
                    updated_sl = True
                elif latest_price + tsl_val < sl_val:
                    sl_val = latest_price + tsl_val
                    updated_sl = True

            if updated_sl:
                position["sl"] = sl_val
                cls.save_state()
                print(f"[PAPER_TRADING] Trailing SL updated for {position['symbol']} to {sl_val} (LTP: {latest_price})")
                asyncio.create_task(cls.broadcast_updates(uid))

        should_exit = False
        exit_reason = ""

        if net_qty > 0:  # BUY Position
            if sl_val > 0.0 and latest_price <= sl_val:
                should_exit = True
                exit_reason = "SL Triggered"
            elif target_val > 0.0 and latest_price >= target_val:
                should_exit = True
                exit_reason = "Target Triggered"
        elif net_qty < 0:  # SELL Position
            if sl_val > 0.0 and latest_price >= sl_val:
                should_exit = True
                exit_reason = "SL Triggered"
            elif target_val > 0.0 and latest_price <= target_val:
                should_exit = True
                exit_reason = "Target Triggered"

        if should_exit:
            print(f"[AUTO_EXIT] Exiting position for {uid} on {position['symbol']} due to {exit_reason} at {latest_price}")
            is_long = net_qty > 0
            exit_qty = abs(net_qty)
            exit_side = "SELL" if is_long else "BUY"

            # Execute at target or SL trigger price to prevent unrealistic slippage jumps
            exec_price = sl_val if "SL" in exit_reason else target_val
            if exec_price <= 0.0:
                exec_price = latest_price

            # Finalize position
            final_realized = (exec_price - position["avgPrice"]) * exit_qty if is_long else (position["avgPrice"] - exec_price) * exit_qty
            position["realizedPnl"] = round(position.get("realizedPnl", 0.0) + final_realized, 2)
            position["unrealizedPnl"] = 0.0
            position["pnl"] = position["realizedPnl"]

            if is_long:
                old_sell_qty = position.get("sellQty", 0)
                new_sell_qty = old_sell_qty + exit_qty
                position["sellQty"] = new_sell_qty
                position["sellAvg"] = round(((position.get("sellAvg", 0.0) * old_sell_qty) + (exec_price * exit_qty)) / new_sell_qty, 2) if new_sell_qty > 0 else 0.0
            else:
                old_buy_qty = position.get("buyQty", 0)
                new_buy_qty = old_buy_qty + exit_qty
                position["buyQty"] = new_buy_qty
                position["buyAvg"] = round(((position.get("buyAvg", 0.0) * old_buy_qty) + (exec_price * exit_qty)) / new_buy_qty, 2) if new_buy_qty > 0 else 0.0

            position["qty"] = 0
            position["is_closed"] = True

            # Append to orders
            orders = cls.get_user_orders(uid)
            order = {
                "id": f"ord_{len(orders) + 1}",
                "symbol": position["symbol"],
                "type": exit_side,
                "side": exit_side,
                "qty": exit_qty,
                "price": exec_price,
                "status": "COMPLETE",
                "time": datetime.now(ist_tz).strftime("%I:%M:%S %p"),
                "exchange": "BSE" if ("SENSEX" in position["symbol"].upper() or "BANKEX" in position["symbol"].upper()) else "NSE",
                "product": position.get("product") or "MARGIN",
                "order_type": "LIMIT",
                "filled_qty": exit_qty,
                "remaining_qty": 0,
                "traded_price": exec_price,
                "trigger_price": 0.0,
                "message": "",
                "security_id": position.get("securityId") or ""
            }
            orders.append(order)

            # Recalculate funds
            cls.recalculate_user_funds(uid)

            # Publish event to Kafka
            from app.services.kafka_service import KafkaServiceManager
            await KafkaServiceManager.publish_event(
                "order_events",
                uid,
                {
                    "event_type": "AUTO_EXIT_TRIGGERED",
                    "user_id": uid,
                    "symbol": position["symbol"],
                    "exit_reason": exit_reason,
                    "price": latest_price,
                    "order": order,
                    "timestamp": datetime.now(ist_tz).isoformat()
                }
            )
            
            # Broadcast updated funds to WebSockets
            try:
                from app.api.v1.ws import ws_manager
                user_funds = cls.get_user_funds(uid)
                await ws_manager.send_user_fund_update(uid, user_funds)
            except Exception as e:
                print(f"[AUTO_EXIT] Error sending WebSocket update: {e}")
            
            cls.save_state()
            await cls.broadcast_updates(uid)

    @classmethod
    async def process_tick(cls, sec_id: str, price: float):
        cls._ensure_loaded()
        sec_id_str = str(sec_id)
        for uid in list(cls.user_paper_positions.keys()):
            # Process pending orders for this user against this tick
            asyncio.create_task(cls.process_pending_orders(uid, None, sec_id_str, price))
            
            # Process auto-exits for open positions
            positions = cls.user_paper_positions[uid]
            matched_pos = next((p for p in positions if p.get("securityId") == sec_id_str and p.get("qty", 0) != 0), None)
            if matched_pos:
                matched_pos["currentPrice"] = price
                matched_pos["simulatedPrice"] = price
                asyncio.create_task(cls.check_and_trigger_auto_exits(uid, matched_pos, price))

    @classmethod
    async def run_daily_square_off_loop(cls):
        """
        Background task running indefinitely.
        Checks if the date has changed in Indian Standard Time (IST).
        If the date changes, it closes (squares off) any open positions that are not 'MARGIN' (e.g., INTRADAY).
        It also filters out (hides/deletes) closed positions at the end of the day to keep a clean slate.
        """
        from datetime import datetime as dt_cls, timedelta, timezone as tz
        
        print("[PAPER_TRADING] Daily square-off background task started.")
        # Ensure state is loaded
        cls._ensure_loaded()
        
        # One-time startup check: Clean up any old closed positions and process retroactive date change
        try:
            ist_now = dt_cls.now(tz.utc) + timedelta(hours=5, minutes=30)
            current_date_ist = ist_now.strftime("%Y-%m-%d")
            
            # If date has changed since last save, or last_square_off_date is empty, clear old closed positions
            if not cls.last_square_off_date or cls.last_square_off_date != current_date_ist:
                print(f"[PAPER_TRADING] Startup check: Date changed or initial run. Performing old positions cleanup.")
                for uid in list(cls.user_paper_positions.keys()):
                    positions = cls.user_paper_positions[uid]
                    
                    # 1. Retroactively square off open non-MARGIN positions if day changed
                    if cls.last_square_off_date and cls.last_square_off_date != current_date_ist:
                        for pos in positions:
                            qty = pos.get("qty", 0)
                            product = pos.get("product", "").upper()
                            if qty != 0 and product != "MARGIN":
                                symbol = pos.get("symbol")
                                if not symbol:
                                    continue
                                close_price = pos.get("currentPrice") or pos.get("avgPrice") or 0.0
                                try:
                                    await cls.exit_position(user_id=uid, symbol=symbol, price=close_price, db=None, product=pos.get("product"))
                                except Exception as exit_err:
                                    print(f"[PAPER_TRADING] Failed to startup auto square-off position {symbol}: {exit_err}")
                    
                    # 2. Filter out all closed positions (qty == 0) so the positions table starts clean
                    cls.user_paper_positions[uid] = [p for p in cls.user_paper_positions[uid] if p.get("qty", 0) != 0]
                
                cls.last_square_off_date = current_date_ist
                cls.save_state()
        except Exception as startup_err:
            print(f"[PAPER_TRADING] Error in startup daily square-off check: {startup_err}")
        
        while True:
            try:
                # 1. Get current time in Indian Standard Time (IST = UTC + 5:30)
                ist_now = dt_cls.now(tz.utc) + timedelta(hours=5, minutes=30)
                current_date_ist = ist_now.strftime("%Y-%m-%d")
                
                # Initialize last_square_off_date to current date on first start so it doesn't trigger retroactively
                if not cls.last_square_off_date:
                    cls.last_square_off_date = current_date_ist
                    cls.save_state()
                
                # 2. Check if the calendar date has changed in IST
                if current_date_ist != cls.last_square_off_date:
                    print(f"[PAPER_TRADING] Date change detected: {cls.last_square_off_date} -> {current_date_ist}. Performing daily square-off and position cleanup.")
                    
                    # Iterate through all users' positions
                    for uid in list(cls.user_paper_positions.keys()):
                        positions = cls.user_paper_positions[uid]
                        
                        # 2a. Auto square-off open non-MARGIN positions
                        for pos in positions:
                            qty = pos.get("qty", 0)
                            product = pos.get("product", "").upper()
                            
                            # If position is open and NOT product=MARGIN, square it off!
                            if qty != 0 and product != "MARGIN":
                                symbol = pos.get("symbol")
                                if not symbol:
                                    continue
                                close_price = pos.get("currentPrice") or pos.get("avgPrice") or 0.0
                                
                                print(f"[PAPER_TRADING] Auto squaring-off non-MARGIN position: User={uid}, Symbol={symbol}, Qty={qty}, Product={product} at price {close_price}")
                                try:
                                    await cls.exit_position(
                                        user_id=uid,
                                        symbol=symbol,
                                        price=close_price,
                                        db=None,
                                        product=pos.get("product")
                                    )
                                except Exception as exit_err:
                                    print(f"[PAPER_TRADING] Failed to auto square-off position {symbol} for user {uid}: {exit_err}")
                        
                        # 2b. Filter out all closed positions (qty == 0) to clear the table for the new day
                        cls.user_paper_positions[uid] = [p for p in cls.user_paper_positions[uid] if p.get("qty", 0) != 0]
                                    
                    # Update date and save state
                    cls.last_square_off_date = current_date_ist
                    cls.save_state()
            except Exception as e:
                print(f"[PAPER_TRADING] Error in daily square-off loop: {e}")
                
            # Sleep for 10 seconds between checks
            await asyncio.sleep(10)
            
            cls.save_state()

    @classmethod
    async def process_pending_orders(
        cls,
        user_id: str,
        db: Optional[AsyncSession] = None,
        tick_sec_id: Optional[str] = None,
        tick_price: Optional[float] = None
    ):
        uid = str(user_id)
        if uid not in cls._user_locks:
            cls._user_locks[uid] = asyncio.Lock()
        async with cls._user_locks[uid]:
            await cls._process_pending_orders_locked(uid, db, tick_sec_id, tick_price)

    @classmethod
    async def _process_pending_orders_locked(
        cls,
        user_id: str,
        db: Optional[AsyncSession] = None,
        tick_sec_id: Optional[str] = None,
        tick_price: Optional[float] = None
    ):
        uid = str(user_id)
        orders = cls.get_user_orders(uid)
        pending_orders = [o for o in orders if o.get("status") == "PENDING"]
        if not pending_orders:
            return

        positions = cls.get_user_positions(uid)
        


        from app.api.v1.trading import resolve_latest_price_from_redis
        from app.services.broker_gateway import DHAN_SECURITY_ID_CACHE, BrokerGateway

        for order in pending_orders:
            symbol = order["symbol"]
            qty = order["qty"]
            side = order["side"]
            order_type = order.get("order_type", "LIMIT")

            # Get security_id
            sec_id = order.get("security_id") or DHAN_SECURITY_ID_CACHE.get(symbol.upper(), "")
            if not sec_id:
                try:
                    scrip_id, segment = BrokerGateway.map_symbol_to_dhan_info(symbol)
                    sec_id = str(scrip_id)
                    order["security_id"] = sec_id
                except Exception:
                    sec_id = ""

            # Resolve price
            if tick_sec_id and str(tick_sec_id) == str(sec_id) and tick_price is not None:
                latest_price = tick_price
            else:
                # Only use real cached ticks for order execution, avoiding spot-based fallbacks
                from app.services.redis_service import RedisService
                latest_price = 0.0
                if sec_id:
                    tick = await RedisService.get_cached_tick(sec_id)
                    if tick and "last_price" in tick:
                        latest_price = float(tick["last_price"])
                if latest_price == 0.0 and symbol:
                    tick = await RedisService.get_cached_tick(symbol)
                    if tick and "last_price" in tick:
                        latest_price = float(tick["last_price"])
                if latest_price == 0.0:
                    from app.api.v1.trading.helpers import resolve_latest_price_from_cache
                    latest_price = await resolve_latest_price_from_cache(symbol, sec_id, order.get("exchange", "NSE"), 0.0)
                
            if latest_price == 0.0:
                continue

            is_buy = side.upper().startswith("BUY")
            is_sell = side.upper().startswith("SELL")
            
            # Check if order meets execution condition
            should_execute = False
            initial_ltp = order.get("initial_ltp")
            
            if order.get("is_rat"):
                limit_price = order.get("price") or 0.0
                sl_limit_price = order.get("sl_limit") or 0.0

                if is_buy:
                    if limit_price > 0.0:
                        # For BUY RAT orders: if initial LTP was below limit price, wait for breakout (LTP >= limit_price)
                        # If initial LTP was at or above limit price, wait for pull-back (LTP <= limit_price)
                        if initial_ltp and initial_ltp < limit_price:
                            if latest_price >= limit_price:
                                should_execute = True
                        else:
                            if latest_price <= limit_price:
                                should_execute = True
                    elif sl_limit_price > 0.0:
                        # Buy SL Limit: executes when LTP rises to or above sl_trigger (or sl_limit price)
                        trigger_price = order.get("sl_trigger") or sl_limit_price
                        if latest_price >= trigger_price:
                            should_execute = True
                elif is_sell:
                    if limit_price > 0.0:
                        # For SELL RAT orders: if initial LTP was above limit price, wait for breakdown (LTP <= limit_price)
                        # If initial LTP was at or below limit price, wait for rally (LTP >= limit_price)
                        if initial_ltp and initial_ltp > limit_price:
                            if latest_price <= limit_price:
                                should_execute = True
                        else:
                            if latest_price >= limit_price:
                                should_execute = True
                    elif sl_limit_price > 0.0:
                        # Sell SL Limit: executes when LTP drops to or below sl_trigger (or sl_limit price)
                        trigger_price = order.get("sl_trigger") or sl_limit_price
                        if latest_price <= trigger_price:
                            should_execute = True
            else:
                if is_buy:
                    if order_type == "LIMIT":
                        limit_price = order.get("price", 0.0)
                        if initial_ltp and initial_ltp < limit_price:
                            if latest_price >= limit_price:
                                should_execute = True
                        else:
                            if latest_price <= limit_price:
                                should_execute = True
                    elif order_type in ("SL-L", "SL", "SL-M"):
                        trigger_price = order.get("trigger_price", 0.0) or order.get("sl_limit", 0.0) or order.get("sl_trigger", 0.0) or order.get("price", 0.0)
                        if latest_price >= trigger_price:
                            should_execute = True
                elif is_sell:
                    if order_type == "LIMIT":
                        limit_price = order.get("price", 0.0)
                        if initial_ltp and initial_ltp > limit_price:
                            if latest_price <= limit_price:
                                should_execute = True
                        else:
                            if latest_price >= limit_price:
                                should_execute = True
                    elif order_type in ("SL-L", "SL", "SL-M"):
                        trigger_price = order.get("trigger_price", 0.0) or order.get("sl_limit", 0.0) or order.get("sl_trigger", 0.0) or order.get("price", 0.0)
                        if latest_price <= trigger_price:
                            should_execute = True

            if not should_execute:
                continue

            # Execute the order!
            execution_price = latest_price
            if order.get("is_rat"):
                limit_price = order.get("price") or 0.0
                sl_limit_price = order.get("sl_limit") or 0.0
                if sl_limit_price > 0.0:
                    execution_price = sl_limit_price
                elif limit_price > 0.0:
                    execution_price = limit_price
            else:
                if order_type == "LIMIT" and order.get("price", 0.0) > 0.0:
                    execution_price = order["price"]
                elif order_type in ("SL-L", "SL", "SL-M"):
                    trigger_price = order.get("trigger_price", 0.0) or order.get("sl_limit", 0.0) or order.get("sl_trigger", 0.0) or order.get("price", 0.0)
                    if trigger_price > 0.0:
                        execution_price = trigger_price

            p_is_rat = order.get("is_rat", False)
            p_order_type = order.get("order_type", "LIMIT")
            p_product = order.get("product_type") or order.get("product") or "MARGIN"

            display_product = p_product
            if p_is_rat:
                display_product = f"{p_product} (RAT)"
            elif p_order_type == "ENTRY-ZONE":
                display_product = f"{p_product} (EZ)"

            existing = next(
                (p for p in positions if p["symbol"] == symbol and p.get("product") == display_product),
                None
            )
            old_qty = existing["qty"] if existing else 0
            trade_qty = qty if is_buy else -qty
            new_qty = old_qty + trade_qty

            trade_realized_pnl = 0.0
            if existing and old_qty > 0 and trade_qty < 0:
                closed_qty = min(old_qty, abs(trade_qty))
                trade_realized_pnl = (execution_price - existing["avgPrice"]) * closed_qty
            elif existing and old_qty < 0 and trade_qty > 0:
                closed_qty = min(abs(old_qty), trade_qty)
                trade_realized_pnl = (existing["avgPrice"] - execution_price) * closed_qty

            if existing:
                if old_qty == 0:
                    existing["buyQty"] = 0
                    existing["buyAvg"] = 0.0
                    existing["sellQty"] = 0
                    existing["sellAvg"] = 0.0
                    existing["is_closed"] = False
                    existing["sl"] = 0.0
                    existing["target"] = 0.0
                    existing["tsl"] = 0.0
                    existing["unrealizedPnl"] = 0.0
                    existing["pnl"] = 0.0

                if not existing.get("securityId"):
                    existing["securityId"] = sec_id

                if (old_qty >= 0 and new_qty > old_qty) or (old_qty <= 0 and new_qty < old_qty):
                    total_cost = (abs(old_qty) * existing["avgPrice"]) + (qty * execution_price)
                    existing["avgPrice"] = round(total_cost / abs(new_qty), 2) if new_qty != 0 else 0.0
                elif (old_qty > 0 and new_qty < 0) or (old_qty < 0 and new_qty > 0):
                    existing["avgPrice"] = execution_price

                existing["qty"] = new_qty
                existing["type"] = "BUY" if new_qty >= 0 else "SELL"
                existing["realizedPnl"] = round(existing.get("realizedPnl", 0.0) + trade_realized_pnl, 2)
                existing["simulatedPrice"] = latest_price

                if is_buy:
                    existing["buyQty"] = existing.get("buyQty", 0) + qty
                    existing["buyAvg"] = round(((existing.get("buyAvg", 0.0) * (existing.get("buyQty", 0) - qty)) + (execution_price * qty)) / existing["buyQty"], 2)
                else:
                    existing["sellQty"] = existing.get("sellQty", 0) + qty
                    existing["sellAvg"] = round(((existing.get("sellAvg", 0.0) * (existing.get("sellQty", 0) - qty)) + (execution_price * qty)) / existing["sellQty"], 2)

                if new_qty == 0:
                    existing["qty"] = 0
                    existing["unrealizedPnl"] = 0.0
                    existing["pnl"] = existing["realizedPnl"]
                    existing["is_closed"] = True
                    
                    # Accumulate to user's total realized P&L:
                    funds = cls.get_user_funds(uid)
                    funds["realizedPnL"] = round(funds.get("realizedPnL", 0.0) + existing["realizedPnl"], 2)

                # Apply stop-loss / target from the executed order to the position
                if order.get("sl"):
                    existing["sl"] = order["sl"]
                if order.get("target"):
                    existing["target"] = order["target"]
                if order.get("tsl"):
                    existing["tsl"] = order["tsl"]
                existing["is_rat"] = order.get("is_rat", False)
            else:
                new_pos = {
                    "id": f"pos_{len(positions) + 1}",
                    "symbol": symbol,
                    "type": "BUY" if is_buy else "SELL",
                    "qty": new_qty,
                    "avgPrice": execution_price,
                    "currentPrice": latest_price,
                    "simulatedPrice": latest_price,
                    "realizedPnl": 0.0,
                    "unrealizedPnl": 0.0,
                    "pnl": 0.0,
                    "buyAvg": execution_price if is_buy else 0.0,
                    "buyQty": qty if is_buy else 0,
                    "sellAvg": execution_price if is_sell else 0.0,
                    "sellQty": qty if is_sell else 0,
                    "product": display_product,
                    "exchange": "BSE" if ("SENSEX" in symbol.upper() or "BANKEX" in symbol.upper()) else "NSE",
                    "securityId": sec_id or "",
                    # Apply stop-loss / target from the executed order to the position
                    "sl": order.get("sl") or 0.0,
                    "target": order.get("target") or 0.0,
                    "tsl": order.get("tsl") or 0.0,
                    "is_rat": order.get("is_rat", False)
                }
                positions.append(new_pos)

            order["status"] = "COMPLETE"
            order["price"] = execution_price
            order["time"] = datetime.now(ist_tz).strftime("%I:%M:%S %p")
            order["filled_qty"] = order["qty"]
            order["remaining_qty"] = 0
            order["traded_price"] = execution_price

            # Publish event to Kafka
            try:
                from app.services.kafka_service import KafkaServiceManager
                await KafkaServiceManager.publish_event(
                    "order_events",
                    uid,
                    {
                        "event_type": "ORDER_PLACED",
                        "user_id": uid,
                        "order": order,
                        "timestamp": datetime.now(ist_tz).isoformat()
                    }
                )
            except Exception as e:
                print(f"[PAPER_TRADING] Kafka publish error: {e}")

        cls.recalculate_user_funds(uid)
        cls.save_state()
        await cls.broadcast_updates(uid)

    @classmethod
    async def place_order(
        cls,
        user_id: str,
        current_user_db_id: str,
        payload: Any,
        db: AsyncSession
    ) -> Dict[str, Any]:
        uid = str(user_id)
        orders = cls.get_user_orders(uid)
        positions = cls.get_user_positions(uid)
        funds = cls.get_user_funds(uid)

        if isinstance(payload, dict):
            p_symbol = payload.get("symbol")
            p_side = payload.get("side")
            p_qty = payload.get("qty")
            p_price = payload.get("price")
            p_security_id = payload.get("security_id") or ""
            p_sl = payload.get("sl") or 0.0
            p_target = payload.get("target") or 0.0
            p_tsl = payload.get("tsl") or 0.0
            p_sl_trigger = payload.get("sl_trigger") or 0.0
            p_sl_limit = payload.get("sl_limit") or 0.0
            p_sl_value = payload.get("sl_value") or 0.0
            p_order_type = payload.get("order_type") or "MARKET"
            p_is_rat = payload.get("is_rat") or False
            p_product = payload.get("product_type") or "MARGIN"
            p_trigger_price = payload.get("trigger_price") or 0.0
        else:
            p_symbol = getattr(payload, "symbol", None)
            p_side = getattr(payload, "side", None)
            p_qty = getattr(payload, "qty", None)
            p_price = getattr(payload, "price", None)
            p_security_id = getattr(payload, "security_id", "") or ""
            p_sl = getattr(payload, "sl", 0.0) or 0.0
            p_target = getattr(payload, "target", 0.0) or 0.0
            p_tsl = getattr(payload, "tsl", 0.0) or 0.0
            p_sl_trigger = getattr(payload, "sl_trigger", 0.0) or 0.0
            p_sl_limit = getattr(payload, "sl_limit", 0.0) or 0.0
            p_sl_value = getattr(payload, "sl_value", 0.0) or 0.0
            p_order_type = getattr(payload, "order_type", "MARKET") or "MARKET"
            p_is_rat = getattr(payload, "is_rat", False) or False
            p_product = getattr(payload, "product_type", "MARGIN") or "MARGIN"
            p_trigger_price = getattr(payload, "trigger_price", 0.0) or 0.0

        if p_qty is None or p_price is None or not isinstance(p_symbol, str) or not isinstance(p_side, str):
            return {
                "success": False,
                "error_type": "VALIDATION",
                "message": "Missing or invalid required order fields (symbol, side, qty, price)"
            }

        try:
            p_qty = int(float(p_qty))
            p_price = float(p_price)
        except (ValueError, TypeError):
            return {
                "success": False,
                "error_type": "VALIDATION",
                "message": "Invalid qty or price"
            }

        # Resolve active broker first
        broker_result = await db.execute(
            select(Broker).filter(
                Broker.user_id == current_user_db_id, Broker.status == "active"
            )
        )
        brokers = broker_result.scalars().all()
        dhan_broker = next((b for b in brokers if b.broker_name.upper() == "DHAN"), None)
        broker = next((b for b in brokers if b.status == "active"), None)
        target_broker = dhan_broker if dhan_broker else broker

        # Resolve security ID dynamically if it is empty or format mismatch
        sec_id = p_security_id or ""
        is_upstox = target_broker and target_broker.broker_name.upper() == "UPSTOX"
        has_pipe = "|" in str(sec_id)
        needs_resolve = not sec_id or (is_upstox != has_pipe)
        if needs_resolve and target_broker:
            try:
                from app.services.broker_gateway import BrokerGateway
                token = target_broker.access_token or ""
                client_id = target_broker.client_id or ""
                sec_id = await BrokerGateway.resolve_security_id(
                    target_broker.broker_name, p_symbol, "NSE", token, client_id, db
                )
            except Exception:
                sec_id = ""

        is_buy = p_side.upper().startswith("BUY")
        is_sell = p_side.upper().startswith("SELL")

        if not is_buy and not is_sell:
            return {
                "success": False,
                "error_type": "VALIDATION",
                "message": "Invalid order side"
            }

        display_product = p_product
        if p_is_rat:
            # Enforce max 2 RAT trades per day
            today_rat_count = sum(
                1 for o in orders
                if (o.get("is_rat") or "(RAT)" in str(o.get("product", ""))) and o.get("status") in ("COMPLETE", "PENDING", "OPEN", "SUBMITTED", "TRIGGER_PENDING")
            )
            if today_rat_count >= 2:
                return {
                    "success": False,
                    "error_type": "RAT_LIMIT_EXCEEDED",
                    "message": "RAT order limit reached: Maximum 2 RAT trades allowed per day."
                }
            display_product = f"{p_product} (RAT)"
        elif p_order_type == "ENTRY-ZONE":
            display_product = f"{p_product} (EZ)"

        # Find existing position matching symbol and display product suffix
        existing = next(
            (p for p in positions if p["symbol"] == p_symbol and p.get("product") == display_product),
            None
        )
        old_qty = existing["qty"] if existing else 0
        trade_qty = p_qty if is_buy else -p_qty
        new_qty = old_qty + trade_qty

        # Check funds eligibility (margin check) BEFORE checking market state
        old_abs = abs(old_qty)
        new_abs = abs(new_qty)
        margin_diff = 0.0

        if new_abs > old_abs:
            qty_diff = new_abs - old_abs
            turnover = qty_diff * p_price
            
            # Deduce exchange segment for leverage
            exchange_segment = "NSE_FNO" if any(idx in p_symbol.upper() for idx in ["NIFTY", "BANKNIFTY", "FINNIFTY", "MIDCPNIFTY", "SENSEX", "BANKEX"]) else "NSE_EQ"
            
            # Retrieve product type
            prod = (payload.get("product_type") if isinstance(payload, dict) else getattr(payload, "product_type", "INTRADAY")) or "INTRADAY"
            prod = prod.upper()
            
            margin_mult = 1.0
            if "FUT" in p_symbol.upper():
                margin_mult = 0.1134
            elif "CE" in p_symbol.upper() or "PE" in p_symbol.upper():
                margin_mult = 1.0
            elif prod == "INTRADAY":
                margin_mult = 0.20 if "EQ" in exchange_segment.upper() else 0.50
            elif prod in ("CO", "BO"):
                margin_mult = 0.15
            elif prod == "MTF":
                margin_mult = 0.25
            else:
                margin_mult = 1.0
                
            margin_diff = turnover * margin_mult

        if margin_diff > 0.0 and funds.get("available", 0.0) < margin_diff:
            return {
                "success": False,
                "error_type": "MARGIN",
                "message": f"Insufficient paper trading funds. Required Margin: ₹{margin_diff:.2f}, Available: ₹{funds.get('available', 0.0):.2f}"
            }

        # Check market open hours (standard NSE is 9:15 AM to 3:30 PM, Mon-Fri)
        from datetime import time as dt_time
        
        now_ist = datetime.now(ist_tz)
        
        # Hardcode weekend check
        is_weekend = now_ist.weekday() >= 5
        
        # Hardcode market hours (09:15 to 15:30)
        market_start = dt_time(9, 15)
        market_end = dt_time(15, 30)
        current_time = now_ist.time()
        
        is_market_hours = market_start <= current_time <= market_end
        market_open = not is_weekend and is_market_hours
        
        # Allow after-market orders (AMO) to be queued in a PENDING state instead of immediate execution
        is_pending_type = p_order_type in ("LIMIT", "SL", "SL-L", "SL-M")
        
        # Resolve initial LTP to compare against trigger/limit bounds
        current_ltp = 0.0
        if sec_id:
            from app.services.redis_service import RedisService
            tick = await RedisService.get_cached_tick(sec_id)
            if tick and "last_price" in tick:
                current_ltp = float(tick["last_price"])
        if current_ltp == 0.0 and p_symbol:
            from app.services.redis_service import RedisService
            tick = await RedisService.get_cached_tick(p_symbol)
            if tick and "last_price" in tick:
                current_ltp = float(tick["last_price"])
        if current_ltp == 0.0:
            from app.api.v1.trading.helpers import resolve_latest_price_from_cache
            current_ltp = await resolve_latest_price_from_cache(p_symbol, sec_id, "NSE", 0.0)
        if current_ltp == 0.0:
            current_ltp = p_price
            
        if not market_open or is_pending_type:
            # Create a pending order
            order = {
                "id": f"ord_{len(orders) + 1}",
                "symbol": p_symbol,
                "type": p_side,
                "side": p_side,
                "qty": p_qty,
                "price": p_price,
                "status": "PENDING",
                "time": datetime.now(ist_tz).strftime("%I:%M:%S %p"),
                "sl": p_sl or 0.0,
                "target": p_target or 0.0,
                "tsl": p_tsl or 0.0,
                "sl_trigger": p_sl_trigger or 0.0,
                "sl_limit": p_sl_limit or 0.0,
                "sl_value": p_sl_value or 0.0,
                "order_type": p_order_type,
                "security_id": sec_id,
                "is_rat": p_is_rat,
                "initial_ltp": current_ltp,
                "trigger_price": p_trigger_price,
                "exchange": "BSE" if ("SENSEX" in p_symbol.upper() or "BANKEX" in p_symbol.upper()) else "NSE",
                "product": display_product,
                "filled_qty": 0,
                "remaining_qty": p_qty,
                "traded_price": 0.0,
                "message": ""
            }
            orders.append(order)
            # Publish event to Kafka
            from app.services.kafka_service import KafkaServiceManager
            await KafkaServiceManager.publish_event(
                "order_events",
                uid,
                {
                    "event_type": "ORDER_QUEUED",
                    "user_id": uid,
                    "order": order,
                    "timestamp": datetime.now(ist_tz).isoformat()
                }
            )

            cls.save_state()
            await cls.broadcast_updates(uid)
            return {
                "success": True,
                "order": order,
                "message": "Order queued (pending execution)" if is_pending_type else "Order queued (market is closed)"
            }

        # Calculate realized P&L on this trade
        trade_realized_pnl = 0.0
        if existing and old_qty > 0 and trade_qty < 0:
            closed_qty = min(old_qty, abs(trade_qty))
            trade_realized_pnl = (p_price - existing["avgPrice"]) * closed_qty
        elif existing and old_qty < 0 and trade_qty > 0:
            closed_qty = min(abs(old_qty), trade_qty)
            trade_realized_pnl = (existing["avgPrice"] - p_price) * closed_qty

        # Update or create position
        if existing:
            if old_qty == 0:
                existing["buyQty"] = 0
                existing["buyAvg"] = 0.0
                existing["sellQty"] = 0
                existing["sellAvg"] = 0.0
                existing["is_closed"] = False
                existing["sl"] = 0.0
                existing["target"] = 0.0
                existing["tsl"] = 0.0
                existing["unrealizedPnl"] = 0.0
                existing["pnl"] = 0.0

            if not existing.get("securityId"):
                existing["securityId"] = sec_id
            # Update averages
            if (old_qty >= 0 and new_qty > old_qty) or (old_qty <= 0 and new_qty < old_qty):
                total_cost = (abs(old_qty) * existing["avgPrice"]) + (p_qty * p_price)
                existing["avgPrice"] = round(total_cost / abs(new_qty), 2) if new_qty != 0 else 0.0
            elif (old_qty > 0 and new_qty < 0) or (old_qty < 0 and new_qty > 0):
                existing["avgPrice"] = p_price

            existing["qty"] = new_qty
            existing["type"] = "BUY" if new_qty >= 0 else "SELL"
            existing["realizedPnl"] = round(existing.get("realizedPnl", 0.0) + trade_realized_pnl, 2)
            existing["simulatedPrice"] = p_price

            if is_buy:
                existing["buyQty"] = existing.get("buyQty", 0) + p_qty
                existing["buyAvg"] = round(((existing.get("buyAvg", 0.0) * (existing.get("buyQty", 0) - p_qty)) + (p_price * p_qty)) / existing["buyQty"], 2)
            else:
                existing["sellQty"] = existing.get("sellQty", 0) + p_qty
                existing["sellAvg"] = round(((existing.get("sellAvg", 0.0) * (existing.get("sellQty", 0) - p_qty)) + (p_price * p_qty)) / existing["sellQty"], 2)

            if new_qty == 0:
                existing["qty"] = 0
                existing["unrealizedPnl"] = 0.0
                existing["pnl"] = existing["realizedPnl"]
                existing["is_closed"] = True
                
                # Accumulate to user's total realized P&L:
                funds["realizedPnL"] = round(funds.get("realizedPnL", 0.0) + existing["realizedPnl"], 2)

            # Apply stop-loss / target from the executed order to the position
            if p_sl:
                existing["sl"] = p_sl
            if p_target:
                existing["target"] = p_target
            if p_tsl:
                existing["tsl"] = p_tsl
            existing["is_rat"] = p_is_rat
        else:
            # Create new position
            new_pos = {
                "id": f"pos_{len(positions) + 1}",
                "symbol": p_symbol,
                "type": "BUY" if is_buy else "SELL",
                "qty": new_qty,
                "avgPrice": p_price,
                "currentPrice": p_price,
                "simulatedPrice": p_price,
                "realizedPnl": 0.0,
                "unrealizedPnl": 0.0,
                "pnl": 0.0,
                "buyAvg": p_price if is_buy else 0.0,
                "buyQty": p_qty if is_buy else 0,
                "sellAvg": p_price if is_sell else 0.0,
                "sellQty": p_qty if is_sell else 0,
                "product": display_product,
                "exchange": "BSE" if ("SENSEX" in p_symbol.upper() or "BANKEX" in p_symbol.upper()) else "NSE",
                "securityId": sec_id or "",
                "sl": p_sl or 0.0,
                "target": p_target or 0.0,
                "tsl": p_tsl or 0.0,
                "is_rat": p_is_rat
            }
            positions.append(new_pos)

        # Append to orders
        order = {
            "id": f"ord_{len(orders) + 1}",
            "symbol": p_symbol,
            "type": p_side,
            "side": p_side,
            "qty": p_qty,
            "price": p_price,
            "status": "COMPLETE",
            "time": datetime.now(ist_tz).strftime("%I:%M:%S %p"),
            "is_rat": p_is_rat,
            "product_type": p_product,
            "product": p_product,
            "exchange": "BSE" if ("SENSEX" in p_symbol.upper() or "BANKEX" in p_symbol.upper()) else "NSE",
            "order_type": p_order_type,
            "security_id": sec_id,
            "filled_qty": p_qty,
            "remaining_qty": 0,
            "traded_price": p_price,
            "trigger_price": p_sl_trigger or p_sl_limit or p_trigger_price or 0.0,
            "message": ""
        }
        orders.append(order)

        cls.recalculate_user_funds(uid)

        try:
            from app.api.v1.ws import ws_manager
            await ws_manager.send_user_fund_update(uid, funds)
        except Exception as e:
            print(f"[place_paper_order] Error sending WebSocket update: {e}")

        try:
            from app.services.copy_trading_service import CopyTradingService
            if target_broker:
                CopyTradingService.replicate_order_bg(
                    user_id=uid,
                    master_broker_id=target_broker.id,
                    symbol=p_symbol,
                    exchange="NSE",
                    side=p_side,
                    qty=p_qty,
                    price=p_price,
                    order_type="MARKET",
                    security_id=sec_id,
                    sl=p_sl or 0.0,
                    target=p_target or 0.0,
                    is_paper=True
                )
        except Exception as e:
            print(f"[PAPER_TRADING] Failed to trigger copy trading order replication: {e}")

        # Publish event to Kafka
        from app.services.kafka_service import KafkaServiceManager
        await KafkaServiceManager.publish_event(
            "order_events",
            uid,
            {
                "event_type": "ORDER_PLACED",
                "user_id": uid,
                "order": order,
                "timestamp": datetime.now(ist_tz).isoformat()
            }
        )

        cls.save_state()
        await cls.broadcast_updates(uid)

        return {
            "success": True,
            "order": order
        }

    @classmethod
    async def get_orders(cls, user_id: str, db: AsyncSession) -> List[Dict[str, Any]]:
        uid = str(user_id)
        await cls.process_pending_orders(uid, db)
        orders = cls.get_user_orders(uid)
        
        # Self-heal/ensure all expected fields for frontend table
        for o in orders:
            # exchange
            if "exchange" not in o:
                symbol = o.get("symbol", "")
                o["exchange"] = "BSE" if ("SENSEX" in symbol.upper() or "BANKEX" in symbol.upper()) else "NSE"
            # product
            if "product" not in o:
                o["product"] = o.get("product_type") or "MARGIN"
            # order_type
            if "order_type" not in o:
                o["order_type"] = o.get("order_type") or ("LIMIT" if o.get("price", 0.0) > 0.0 else "MARKET")
            # filled_qty
            if "filled_qty" not in o:
                o["filled_qty"] = o["qty"] if o.get("status") == "COMPLETE" else 0
            # remaining_qty
            if "remaining_qty" not in o:
                o["remaining_qty"] = 0 if o.get("status") == "COMPLETE" else o["qty"]
            # traded_price
            if "traded_price" not in o:
                o["traded_price"] = o["price"] if o.get("status") == "COMPLETE" else 0.0
            # trigger_price
            if "trigger_price" not in o:
                o["trigger_price"] = o.get("sl_trigger") or o.get("sl_limit") or 0.0
            # message
            if "message" not in o:
                o["message"] = ""
            # security_id
            if "security_id" not in o:
                o["security_id"] = ""
                
        return orders

    @classmethod
    async def _resolve_security_id_bg(
        cls, user_id: str, symbol: str, broker_name: str, access_token: str, client_id: str, exchange: str
    ):
        try:
            from app.db.session import async_session_maker
            from app.services.broker_gateway import BrokerGateway, DHAN_SECURITY_ID_CACHE
            async with async_session_maker() as session:
                sec_id = await BrokerGateway.resolve_security_id(
                    broker_name, symbol, exchange, access_token, client_id, session
                )
                if sec_id:
                    uid = str(user_id)
                    # Update DHAN cache
                    DHAN_SECURITY_ID_CACHE[symbol.upper()] = sec_id
                    
                    # Update positions
                    changed = False
                    positions = cls.get_user_positions(uid)
                    for p in positions:
                        if p.get("symbol") == symbol:
                            p["securityId"] = sec_id
                            changed = True
                    
                    if changed:
                        cls.save_state()
                        print(f"[PAPER_TRADING] Background resolved securityId for {symbol} to {sec_id}")
                        asyncio.create_task(cls.broadcast_updates(uid))
        except Exception as e:
            print(f"[PAPER_TRADING] Background resolution error for {symbol}: {e}")
        finally:
            cls._resolving_symbols.discard(symbol)

    @classmethod
    async def get_positions(cls, user_id: str, current_user_db_id: str, db: AsyncSession, broker_id: Optional[str] = None) -> List[Dict[str, Any]]:
        uid = str(user_id)
        await cls.process_pending_orders(uid, db)
        positions = cls.get_user_positions(uid)
        
        from app.api.v1.trading import resolve_latest_price_from_redis
        from app.services.broker_gateway import BrokerGateway

        # Fetch active broker credentials to resolve security ID dynamically if needed
        if broker_id:
            broker_result = await db.execute(
                select(Broker).filter(
                    Broker.id == broker_id, Broker.user_id == current_user_db_id
                )
            )
        else:
            broker_result = await db.execute(
                select(Broker).filter(
                    Broker.user_id == current_user_db_id, Broker.status == "active"
                )
            )
        brokers = broker_result.scalars().all()
        dhan_broker = next((b for b in brokers if b.broker_name.upper() == "DHAN"), None)
        broker = next((b for b in brokers if b.status == "active"), None)

        for p in positions:
            if p.get("qty", 0) == 0:
                p["unrealizedPnl"] = 0.0
                p["pnl"] = p.get("realizedPnl", 0.0)
                p["is_closed"] = True
                continue

            sec_id = p.get("securityId", "")
            target_broker = dhan_broker if dhan_broker else broker
            is_upstox = target_broker and target_broker.broker_name.upper() == "UPSTOX"
            has_pipe = "|" in str(sec_id)
            needs_resolve = not sec_id or sec_id == "1333" or str(sec_id).startswith("999") or (is_upstox != has_pipe)

            if needs_resolve and target_broker:
                symbol = p["symbol"]
                if symbol not in cls._resolving_symbols:
                    cls._resolving_symbols.add(symbol)
                    asyncio.create_task(
                        cls._resolve_security_id_bg(
                            uid,
                            symbol,
                            target_broker.broker_name,
                            target_broker.access_token or "",
                            target_broker.client_id or "",
                            p.get("exchange", "NSE")
                        )
                    )

            # Resolve latest price from Redis cache
            latest_price = await resolve_latest_price_from_redis(
                p["symbol"], sec_id, 0.0, prefer_existing=p.get("simulatedPrice") or p.get("avgPrice")
            )
            
            if latest_price == 0.0:
                sim_price = p.get("simulatedPrice") or p.get("avgPrice") or 0.0
                if sim_price is None or sim_price <= 0:
                    sim_price = p["avgPrice"]
                
                # Only simulate random walk if we do NOT have a real active broker session
                is_real_broker = False
                if dhan_broker:
                    token = dhan_broker.access_token or ""
                    if "mock" not in token.lower() and len(token) >= 10:
                        is_real_broker = True
                
                if not is_real_broker:
                    from app.services.market_data_service import is_indian_market_open
                    if is_indian_market_open():
                        change_pct = random.uniform(-0.004, 0.004)
                        sim_price = max(0.05, round(float(sim_price) * (1 + change_pct), 2))
                    
                p["simulatedPrice"] = sim_price
                latest_price = sim_price

            p["currentPrice"] = latest_price

            # --- Stop Loss and Target Breach Detection ---
            net_qty = p["qty"]
            sl_val = p.get("sl", 0.0)
            target_val = p.get("target", 0.0)

            # --- Trailing Stop Loss Logic ---
            tsl_val = float(p.get("tsl") or 0.0)
            if tsl_val > 0.0 and net_qty != 0:
                updated_sl = False
                if net_qty > 0:  # BUY Position
                    if sl_val <= 0.0:
                        sl_val = latest_price - tsl_val
                        updated_sl = True
                    elif latest_price - tsl_val > sl_val:
                        sl_val = latest_price - tsl_val
                        updated_sl = True
                elif net_qty < 0:  # SELL Position
                    if sl_val <= 0.0:
                        sl_val = latest_price + tsl_val
                        updated_sl = True
                    elif latest_price + tsl_val < sl_val:
                        sl_val = latest_price + tsl_val
                        updated_sl = True

                if updated_sl:
                    p["sl"] = sl_val
                    cls.save_state()
                    print(f"[PAPER_TRADING] Trailing SL updated for {p['symbol']} in get_positions to {sl_val} (LTP: {latest_price})")

            should_exit = False
            exit_reason = ""

            if net_qty > 0:  # BUY Position
                if sl_val > 0.0 and latest_price <= sl_val:
                    should_exit = True
                    exit_reason = "SL Triggered"
                elif target_val > 0.0 and latest_price >= target_val:
                    should_exit = True
                    exit_reason = "Target Triggered"
            elif net_qty < 0:  # SELL Position
                if sl_val > 0.0 and latest_price >= sl_val:
                    should_exit = True
                    exit_reason = "SL Triggered"
                elif target_val > 0.0 and latest_price <= target_val:
                    should_exit = True
                    exit_reason = "Target Triggered"

            if should_exit:
                print(f"[PAPER_TRADING] Auto-exiting {p['symbol']} because of {exit_reason} at {latest_price}")
                is_long = net_qty > 0
                exit_qty = abs(net_qty)
                exit_side = "SELL" if is_long else "BUY"

                # Execute at target or SL trigger price to prevent unrealistic slippage jumps
                exec_price = sl_val if "SL" in exit_reason else target_val
                if exec_price <= 0.0:
                    exec_price = latest_price

                orders = cls.get_user_orders(uid)
                order = {
                    "id": f"ord_{len(orders) + 1}",
                    "symbol": p["symbol"],
                    "type": exit_side,
                    "side": exit_side,
                    "qty": exit_qty,
                    "price": exec_price,
                    "status": "COMPLETE",
                    "time": datetime.now(ist_tz).strftime("%I:%M:%S %p"),
                    "exchange": "BSE" if ("SENSEX" in p["symbol"].upper() or "BANKEX" in p["symbol"].upper()) else "NSE",
                    "product": p.get("product") or "MARGIN",
                    "order_type": "LIMIT",
                    "filled_qty": exit_qty,
                    "remaining_qty": 0,
                    "traded_price": exec_price,
                    "trigger_price": 0.0,
                    "message": "",
                    "security_id": p.get("securityId") or ""
                }
                orders.append(order)

                final_realized = (exec_price - p["avgPrice"]) * exit_qty if is_long else (p["avgPrice"] - exec_price) * exit_qty
                p["realizedPnl"] = round(p.get("realizedPnl", 0.0) + final_realized, 2)
                p["unrealizedPnl"] = 0.0
                p["pnl"] = p["realizedPnl"]

                if is_long:
                    old_sell_qty = p.get("sellQty", 0)
                    new_sell_qty = old_sell_qty + exit_qty
                    p["sellQty"] = new_sell_qty
                    p["sellAvg"] = round(((p.get("sellAvg", 0.0) * old_sell_qty) + (exec_price * exit_qty)) / new_sell_qty, 2) if new_sell_qty > 0 else 0.0
                else:
                    old_buy_qty = p.get("buyQty", 0)
                    new_buy_qty = old_buy_qty + exit_qty
                    p["buyQty"] = new_buy_qty
                    p["buyAvg"] = round(((p.get("buyAvg", 0.0) * old_buy_qty) + (exec_price * exit_qty)) / new_buy_qty, 2) if new_buy_qty > 0 else 0.0

                p["qty"] = 0
                p["is_closed"] = True

                cls.recalculate_user_funds(uid)
                # Publish event to Kafka
                from app.services.kafka_service import KafkaServiceManager
                await KafkaServiceManager.publish_event(
                    "order_events",
                    uid,
                    {
                        "event_type": "AUTO_EXIT_TRIGGERED",
                        "user_id": uid,
                        "symbol": p["symbol"],
                        "exit_reason": exit_reason,
                        "price": latest_price,
                        "order": order,
                        "timestamp": datetime.now(ist_tz).isoformat()
                    }
                )
                try:
                    from app.api.v1.ws import ws_manager
                    user_funds = cls.get_user_funds(uid)
                    await ws_manager.send_user_fund_update(uid, user_funds)
                except Exception as e:
                    print(f"[PAPER_TRADING] Error sending WebSocket update: {e}")
                continue

            buy_qty = p.get("buyQty", 0)
            sell_qty = p.get("sellQty", 0)
            avg_price = p.get("avgPrice", 0.0)

            realized_pnl = p.get("realizedPnl", 0.0)
            unrealized_pnl = 0.0
            net_qty = p["qty"]
            if net_qty > 0 and avg_price > 0:
                unrealized_pnl = (latest_price - avg_price) * net_qty
            elif net_qty < 0 and avg_price > 0:
                unrealized_pnl = (avg_price - latest_price) * abs(net_qty)

            p["realizedPnl"] = round(realized_pnl, 2)
            p["unrealizedPnl"] = round(unrealized_pnl, 2)
            p["pnl"] = round(realized_pnl + unrealized_pnl, 2)

        return positions

    @classmethod
    async def get_funds(cls, user_id: str, db: AsyncSession) -> Dict[str, Any]:
        uid = str(user_id)
        await cls.process_pending_orders(uid, db)
        cls.recalculate_user_funds(uid)
        return cls.get_user_funds(uid)

    @classmethod
    async def exit_position(
        cls,
        user_id: str,
        symbol: str,
        price: Optional[float],
        current_user_db_id: Optional[str] = None,
        db: Optional[AsyncSession] = None,
        product: Optional[str] = None
    ) -> Dict[str, Any]:
        uid = str(user_id)
        positions = cls.get_user_positions(uid)
        orders = cls.get_user_orders(uid)
        funds = cls.get_user_funds(uid)
        
        from app.api.v1.trading import resolve_latest_price_from_redis

        position = next(
            (p for p in positions if p["symbol"] == symbol and (product is None or p.get("product") == product)),
            None
        )

        if not position:
            return {
                "success": False,
                "error_type": "NOT_FOUND",
                "message": "Position not found"
            }

        sec_id = position.get("securityId", "")
        latest_price = price
        if not latest_price or latest_price <= 0.0:
            latest_price = await resolve_latest_price_from_redis(
                position["symbol"], sec_id, 0.0, prefer_existing=position.get("simulatedPrice") or position.get("avgPrice")
            )
            if latest_price == 0.0:
                latest_price = position.get("simulatedPrice", position["avgPrice"])

        is_long = position["qty"] > 0
        exit_qty = abs(position["qty"])
        exit_side = "SELL" if is_long else "BUY"



        # Append to orders
        order = {
            "id": f"ord_{len(orders) + 1}",
            "symbol": position["symbol"],
            "type": exit_side,
            "side": exit_side,
            "qty": exit_qty,
            "price": latest_price,
            "status": "COMPLETE",
            "time": datetime.now(ist_tz).strftime("%I:%M:%S %p"),
            "exchange": "BSE" if ("SENSEX" in position["symbol"].upper() or "BANKEX" in position["symbol"].upper()) else "NSE",
            "product": position.get("product") or "MARGIN",
            "order_type": "LIMIT",
            "filled_qty": exit_qty,
            "remaining_qty": 0,
            "traded_price": latest_price,
            "trigger_price": 0.0,
            "message": "",
            "security_id": position.get("securityId") or ""
        }
        orders.append(order)

        final_realized = (latest_price - position["avgPrice"]) * exit_qty if is_long else (position["avgPrice"] - latest_price) * exit_qty
        position["realizedPnl"] = round(position.get("realizedPnl", 0.0) + final_realized, 2)
        position["unrealizedPnl"] = 0.0
        position["pnl"] = position["realizedPnl"]

        # Accumulate to user's total realized P&L:
        funds["realizedPnL"] = round(funds.get("realizedPnL", 0.0) + position["realizedPnl"], 2)

        if is_long:
            old_sell_qty = position.get("sellQty", 0)
            new_sell_qty = old_sell_qty + exit_qty
            position["sellQty"] = new_sell_qty
            position["sellAvg"] = round(((position.get("sellAvg", 0.0) * old_sell_qty) + (latest_price * exit_qty)) / new_sell_qty, 2) if new_sell_qty > 0 else 0.0
        else:
            old_buy_qty = position.get("buyQty", 0)
            new_buy_qty = old_buy_qty + exit_qty
            position["buyQty"] = new_buy_qty
            position["buyAvg"] = round(((position.get("buyAvg", 0.0) * old_buy_qty) + (latest_price * exit_qty)) / new_buy_qty, 2) if new_buy_qty > 0 else 0.0

        position["qty"] = 0
        position["is_closed"] = True

        cls.recalculate_user_funds(uid)

        try:
            from app.api.v1.ws import ws_manager
            await ws_manager.send_user_fund_update(uid, funds)
        except Exception as e:
            print(f"[exit_paper_position] Error sending WebSocket update: {e}")

        try:
            from app.services.copy_trading_service import CopyTradingService
            from app.db.session import async_session_maker
            
            db_id = current_user_db_id or uid
            
            async def run_exit_replication(session: AsyncSession):
                broker_result = await session.execute(
                    select(Broker).filter(
                        Broker.user_id == db_id, Broker.status == "active"
                    )
                )
                brokers = broker_result.scalars().all()
                dhan_broker = next((b for b in brokers if b.broker_name.upper() == "DHAN"), None)
                broker = next((b for b in brokers if b.status == "active"), None)
                target_broker = dhan_broker if dhan_broker else broker
                if target_broker:
                    CopyTradingService.replicate_position_exit_bg(
                        user_id=uid,
                        master_broker_id=target_broker.id,
                        symbol=symbol
                    )

            if db is not None:
                await run_exit_replication(db)
            else:
                async with async_session_maker() as session:
                    await run_exit_replication(session)
        except Exception as e:
            print(f"[PAPER_TRADING] Failed to trigger copy trading position exit: {e}")

        # Publish event to Kafka
        from app.services.kafka_service import KafkaServiceManager
        await KafkaServiceManager.publish_event(
            "order_events",
            uid,
            {
                "event_type": "POSITION_EXITED",
                "user_id": uid,
                "symbol": symbol,
                "order": order,
                "timestamp": datetime.now(ist_tz).isoformat()
            }
        )

        cls.save_state()
        return {
            "success": True,
            "message": f"Position exited for {symbol} at {latest_price}"
        }

    @classmethod
    async def exit_all_positions(
        cls,
        user_id: str,
        current_user_db_id: str,
        prices: Optional[Dict[str, float]],
        db: AsyncSession
    ) -> Dict[str, Any]:
        uid = str(user_id)
        positions = cls.get_user_positions(uid)
        orders = cls.get_user_orders(uid)
        funds = cls.get_user_funds(uid)
        
        from app.api.v1.trading import resolve_latest_price_from_redis
        from app.services.market_data_service import is_indian_market_open
        


        exited_symbols = []
        for position in list(positions):
            if position.get("qty", 0) == 0:
                continue
                
            sec_id = position.get("securityId", "")
            
            latest_price = 0.0
            if prices and position["symbol"] in prices:
                latest_price = prices[position["symbol"]]
                
            if not latest_price or latest_price <= 0.0:
                latest_price = await resolve_latest_price_from_redis(
                    position["symbol"], sec_id, 0.0, prefer_existing=position.get("simulatedPrice") or position.get("avgPrice")
                )
                if latest_price == 0.0:
                    latest_price = position.get("simulatedPrice", position["avgPrice"])
                
            is_long = position["qty"] > 0
            exit_qty = abs(position["qty"])
            exit_side = "SELL" if is_long else "BUY"

            order = {
                "id": f"ord_{len(orders) + 1}",
                "symbol": position["symbol"],
                "type": exit_side,
                "side": exit_side,
                "qty": exit_qty,
                "price": latest_price,
                "status": "COMPLETE",
                "time": datetime.now(ist_tz).strftime("%I:%M:%S %p"),
                "exchange": "BSE" if ("SENSEX" in position["symbol"].upper() or "BANKEX" in position["symbol"].upper()) else "NSE",
                "product": position.get("product") or "MARGIN",
                "order_type": "LIMIT",
                "filled_qty": exit_qty,
                "remaining_qty": 0,
                "traded_price": latest_price,
                "trigger_price": 0.0,
                "message": "",
                "security_id": position.get("securityId") or ""
            }
            orders.append(order)
            exited_symbols.append(position["symbol"])

            final_realized = (latest_price - position["avgPrice"]) * exit_qty if is_long else (position["avgPrice"] - latest_price) * exit_qty
            position["realizedPnl"] = round(position.get("realizedPnl", 0.0) + final_realized, 2)
            position["unrealizedPnl"] = 0.0
            position["pnl"] = position["realizedPnl"]

            # Accumulate to user's total realized P&L:
            funds["realizedPnL"] = round(funds.get("realizedPnL", 0.0) + position["realizedPnl"], 2)

            if is_long:
                old_sell_qty = position.get("sellQty", 0)
                new_sell_qty = old_sell_qty + exit_qty
                position["sellQty"] = new_sell_qty
                position["sellAvg"] = round(((position.get("sellAvg", 0.0) * old_sell_qty) + (latest_price * exit_qty)) / new_sell_qty, 2) if new_sell_qty > 0 else 0.0
            else:
                old_buy_qty = position.get("buyQty", 0)
                new_buy_qty = old_buy_qty + exit_qty
                position["buyQty"] = new_buy_qty
                position["buyAvg"] = round(((position.get("buyAvg", 0.0) * old_buy_qty) + (latest_price * exit_qty)) / new_buy_qty, 2) if new_buy_qty > 0 else 0.0

            position["qty"] = 0
            position["is_closed"] = True

        cls.recalculate_user_funds(uid)

        try:
            from app.api.v1.ws import ws_manager
            await ws_manager.send_user_fund_update(uid, funds)
        except Exception as e:
            print(f"[exit_all_paper_positions] Error sending WebSocket update: {e}")

        try:
            from app.services.copy_trading_service import CopyTradingService
            broker_result = await db.execute(
                select(Broker).filter(
                    Broker.user_id == current_user_db_id, Broker.status == "active"
                )
            )
            brokers = broker_result.scalars().all()
            dhan_broker = next((b for b in brokers if b.broker_name.upper() == "DHAN"), None)
            broker = next((b for b in brokers if b.status == "active"), None)
            target_broker = dhan_broker if dhan_broker else broker
            if target_broker:
                CopyTradingService.replicate_square_off_all_bg(
                    user_id=uid,
                    master_broker_id=target_broker.id
                )
        except Exception as e:
            print(f"[PAPER_TRADING] Failed to trigger copy trading square off all: {e}")

        if exited_symbols:
            from app.services.kafka_service import KafkaServiceManager
            await KafkaServiceManager.publish_event(
                "order_events",
                uid,
                {
                    "event_type": "EXIT_ALL_COMPLETED",
                    "user_id": uid,
                    "exited_symbols": exited_symbols,
                    "timestamp": datetime.now(ist_tz).isoformat()
                }
            )
        cls.save_state()
        await cls.broadcast_updates(uid)
        return {
            "success": True,
            "message": f"All paper positions exited: {', '.join(exited_symbols)}"
        }

    @classmethod
    async def reset_sandbox(cls, user_id: str) -> Dict[str, Any]:
        uid = str(user_id)
        cls.user_paper_orders[uid] = []
        cls.user_paper_positions[uid] = []
        cls.user_paper_funds[uid] = {
            "totalBalance": INITIAL_CAPITAL,
            "usedMargin": 0.0,
            "available": INITIAL_CAPITAL,
            "utilizationPercent": 0.0,
            "realizedPnL": 0.0,
            "unrealizedPnL": 0.0,
            "netPnL": 0.0
        }
        
        try:
            from app.api.v1.ws import ws_manager
            await ws_manager.send_user_fund_update(uid, cls.user_paper_funds[uid])
        except Exception as e:
            print(f"[reset_paper_trading] Error sending WebSocket update: {e}")
            
        cls.save_state()
        return {
            "success": True,
            "message": "Paper trading account reset successfully. Balance is now 30 Lakhs (₹30,00,000.00)."
        }

    @classmethod
    async def cancel_order(cls, user_id: str, current_user_db_id: str, order_id: str, db: AsyncSession) -> Dict[str, Any]:
        uid = str(user_id)
        orders = cls.get_user_orders(uid)
        order = next((o for o in orders if o.get("id") == order_id), None)
        if not order:
            return {"success": False, "message": "Order not found."}
            
        if order.get("status") == "PENDING":
            order["status"] = "CANCELLED"
            cls.recalculate_user_funds(uid)
            cls.save_state()
            await cls.broadcast_updates(uid)
            
            # Replicate copy trading cancellation if needed
            try:
                from app.services.copy_trading_service import CopyTradingService
                broker_result = await db.execute(
                    select(Broker).filter(
                        Broker.user_id == current_user_db_id, Broker.status == "active"
                    )
                )
                brokers = broker_result.scalars().all()
                dhan_broker = next((b for b in brokers if b.broker_name.upper() == "DHAN"), None)
                broker = next((b for b in brokers if b.status == "active"), None)
                target_broker = dhan_broker if dhan_broker else broker
                if target_broker:
                    CopyTradingService.replicate_cancellation_bg(
                        user_id=uid,
                        master_broker_id=target_broker.id,
                        symbol=order["symbol"]
                    )
            except Exception as e:
                print(f"[PAPER_TRADING] Failed to replicate single order cancellation: {e}")
                
            return {"success": True, "message": "Order cancelled successfully."}
            
        return {"success": False, "message": "Order cannot be cancelled in its current state."}

    @classmethod
    async def cancel_all_orders(cls, user_id: str, current_user_db_id: str, db: AsyncSession) -> Dict[str, Any]:
        uid = str(user_id)
        orders = cls.get_user_orders(uid)
        cancelled_count = 0
        cancelled_symbols = set()
        for order in orders:
            if order.get("status") == "PENDING":
                order["status"] = "CANCELLED"
                cancelled_count += 1
                cancelled_symbols.add(order["symbol"])

        if cancelled_count > 0:
            try:
                from app.services.copy_trading_service import CopyTradingService
                broker_result = await db.execute(
                    select(Broker).filter(
                        Broker.user_id == current_user_db_id, Broker.status == "active"
                    )
                )
                brokers = broker_result.scalars().all()
                dhan_broker = next((b for b in brokers if b.broker_name.upper() == "DHAN"), None)
                broker = next((b for b in brokers if b.status == "active"), None)
                target_broker = dhan_broker if dhan_broker else broker
                if target_broker:
                    for symbol in cancelled_symbols:
                        CopyTradingService.replicate_cancellation_bg(
                            user_id=uid,
                            master_broker_id=target_broker.id,
                            symbol=symbol
                        )
            except Exception as e:
                print(f"[PAPER_TRADING] Failed to trigger copy trading cancellations: {e}")

        if cancelled_count > 0:
            from app.services.kafka_service import KafkaServiceManager
            await KafkaServiceManager.publish_event(
                "order_events",
                uid,
                {
                    "event_type": "CANCEL_ALL_ORDERS",
                    "user_id": uid,
                    "cancelled_count": cancelled_count,
                    "cancelled_symbols": list(cancelled_symbols),
                    "timestamp": datetime.now().isoformat()
                }
            )
        if cancelled_count > 0:
            cls.recalculate_user_funds(uid)
        cls.save_state()
        await cls.broadcast_updates(uid)
        return {
            "success": True,
            "message": f"Cancelled {cancelled_count} pending paper orders"
        }

    @classmethod
    async def get_holdings(cls, user_id: str, current_user_db_id: str, db: AsyncSession, broker_id: Optional[str] = None) -> List[Dict[str, Any]]:
        cls._ensure_loaded()
        from app.api.v1.trading import resolve_latest_price_from_redis
        from app.services.broker_gateway import DHAN_SECURITY_ID_CACHE, BrokerGateway

        # Fetch active broker credentials to resolve security ID dynamically if needed
        if broker_id:
            broker_result = await db.execute(
                select(Broker).filter(
                    Broker.id == broker_id, Broker.user_id == current_user_db_id
                )
            )
        else:
            broker_result = await db.execute(
                select(Broker).filter(
                    Broker.user_id == current_user_db_id, Broker.status == "active"
                )
            )
        brokers = broker_result.scalars().all()
        dhan_broker = next((b for b in brokers if b.broker_name.upper() == "DHAN"), None)
        broker = next((b for b in brokers if b.status == "active"), None)

        for h in cls.paper_holdings:
            sec_id = DHAN_SECURITY_ID_CACHE.get(h["symbol"].upper(), "")
            target_broker = dhan_broker if dhan_broker else broker
            is_upstox = target_broker and target_broker.broker_name.upper() == "UPSTOX"
            has_pipe = "|" in str(sec_id)
            needs_resolve = not sec_id or (is_upstox != has_pipe)

            if needs_resolve and target_broker:
                symbol = h["symbol"]
                if symbol not in cls._resolving_symbols:
                    cls._resolving_symbols.add(symbol)
                    asyncio.create_task(
                        cls._resolve_security_id_bg(
                            user_id,
                            symbol,
                            target_broker.broker_name,
                            target_broker.access_token or "",
                            target_broker.client_id or "",
                            h.get("exchange", "NSE")
                        )
                    )
            if not sec_id:
                try:
                    scrip_id, segment = BrokerGateway.map_symbol_to_dhan_info(h["symbol"])
                    sec_id = str(scrip_id)
                except Exception:
                    sec_id = ""

            latest_price = await resolve_latest_price_from_redis(
                h["symbol"], sec_id, 0.0, prefer_existing=h.get("avgPrice")
            )
            if latest_price == 0.0:
                latest_price = h["avgPrice"]

            h["currentPrice"] = latest_price
            h["pnl"] = round((latest_price - h["avgPrice"]) * h["qty"], 2)

        return cls.paper_holdings

    @classmethod
    async def execute_basket_orders(cls, user_id: str, current_user_db_id: str, basket_id: str, db: AsyncSession) -> Dict[str, Any]:
        uid = str(user_id)
        positions = cls.get_user_positions(uid)
        orders = cls.get_user_orders(uid)
        funds = cls.get_user_funds(uid)
        
        from app.api.v1.trading import resolve_latest_price_from_redis
        from app.services.broker_gateway import DHAN_SECURITY_ID_CACHE, BrokerGateway

        basket_result = await db.execute(
            select(BasketOrder).filter(
                BasketOrder.id == basket_id, BasketOrder.user_id == current_user_db_id
            )
        )
        basket = basket_result.scalars().first()
        if not basket:
            return {
                "success": False,
                "error_type": "NOT_FOUND",
                "message": "Basket order not found."
            }

        from app.services.market_data_service import is_indian_market_open
        market_open = is_indian_market_open()

        executed_orders = []
        for order_info in basket.orders:
            symbol = order_info.get("symbol")
            qty = int(order_info.get("qty", 10))
            side = order_info.get("type", "BUY")

            sec_id = DHAN_SECURITY_ID_CACHE.get(symbol.upper(), "")
            if not sec_id:
                try:
                    scrip_id, segment = BrokerGateway.map_symbol_to_dhan_info(symbol)
                    sec_id = str(scrip_id)
                except Exception:
                    sec_id = ""

            price = await resolve_latest_price_from_redis(symbol, sec_id, 0.0)
            if price == 0.0:
                price = 100.0

            is_buy = side.upper().startswith("BUY")
            is_sell = side.upper().startswith("SELL")

            if not is_buy and not is_sell:
                continue

            p_product = order.get("product_type") or order.get("product") or "MARGIN"
            display_product = p_product

            existing = next(
                (p for p in positions if p["symbol"] == symbol and p.get("product") == display_product),
                None
            )
            old_qty = existing["qty"] if existing else 0
            trade_qty = qty if is_buy else -qty
            new_qty = old_qty + trade_qty

            old_abs = abs(old_qty)
            new_abs = abs(new_qty)
            margin_diff = 0.0

            if new_abs > old_abs:
                margin_mult = 0.1134 if "FUT" in symbol.upper() else 1.0
                margin_diff = (new_abs - old_abs) * price * margin_mult
                if funds.get("available", INITIAL_CAPITAL) < margin_diff:
                    return {
                        "success": False,
                        "error_type": "INSUFFICIENT_FUNDS",
                        "margin": round(margin_diff - funds.get("available", INITIAL_CAPITAL), 2),
                        "available": round(funds.get("available", INITIAL_CAPITAL), 2),
                        "message": "Insufficient Margin"
                    }

            if not market_open:
                order = {
                    "id": f"ord_{len(orders) + 1}",
                    "symbol": symbol,
                    "type": side,
                    "side": side,
                    "qty": qty,
                    "price": price,
                    "status": "PENDING",
                    "time": datetime.now().strftime("%I:%M:%S %p")
                }
                orders.append(order)
                executed_orders.append(order)
                continue

            # Calculate realized P&L on this trade
            trade_realized_pnl = 0.0
            if existing and old_qty > 0 and trade_qty < 0:
                closed_qty = min(old_qty, abs(trade_qty))
                trade_realized_pnl = (price - existing["avgPrice"]) * closed_qty
            elif existing and old_qty < 0 and trade_qty > 0:
                closed_qty = min(abs(old_qty), trade_qty)
                trade_realized_pnl = (existing["avgPrice"] - price) * closed_qty

            # Update or create position
            if existing:
                if old_qty == 0:
                    existing["buyQty"] = 0
                    existing["buyAvg"] = 0.0
                    existing["sellQty"] = 0
                    existing["sellAvg"] = 0.0
                    existing["is_closed"] = False
                    existing["sl"] = 0.0
                    existing["target"] = 0.0
                    existing["tsl"] = 0.0
                    existing["unrealizedPnl"] = 0.0
                    existing["pnl"] = 0.0

                if not existing.get("securityId"):
                    existing["securityId"] = sec_id

                if (old_qty >= 0 and new_qty > old_qty) or (old_qty <= 0 and new_qty < old_qty):
                    total_cost = (abs(old_qty) * existing["avgPrice"]) + (qty * price)
                    existing["avgPrice"] = round(total_cost / abs(new_qty), 2) if new_qty != 0 else 0.0
                elif (old_qty > 0 and new_qty < 0) or (old_qty < 0 and new_qty > 0):
                    existing["avgPrice"] = price

                existing["qty"] = new_qty
                existing["type"] = "BUY" if new_qty >= 0 else "SELL"
                existing["realizedPnl"] = round(existing.get("realizedPnl", 0.0) + trade_realized_pnl, 2)
                existing["simulatedPrice"] = price

                if is_buy:
                    existing["buyQty"] = existing.get("buyQty", 0) + qty
                    existing["buyAvg"] = round(((existing.get("buyAvg", 0.0) * (existing.get("buyQty", 0) - qty)) + (price * qty)) / existing["buyQty"], 2)
                else:
                    existing["sellQty"] = existing.get("sellQty", 0) + qty
                    existing["sellAvg"] = round(((existing.get("sellAvg", 0.0) * (existing.get("sellQty", 0) - qty)) + (price * qty)) / existing["sellQty"], 2)

                if new_qty == 0:
                    existing["qty"] = 0
                    existing["unrealizedPnl"] = 0.0
                    existing["pnl"] = existing["realizedPnl"]
                    existing["is_closed"] = True
                    
                    # Accumulate to user's total realized P&L:
                    funds = cls.get_user_funds(uid)
                    funds["realizedPnL"] = round(funds.get("realizedPnL", 0.0) + existing["realizedPnl"], 2)
            else:
                new_pos = {
                    "id": f"pos_{len(positions) + 1}",
                    "symbol": symbol,
                    "type": "BUY" if is_buy else "SELL",
                    "qty": new_qty,
                    "avgPrice": price,
                    "currentPrice": price,
                    "simulatedPrice": price,
                    "realizedPnl": 0.0,
                    "unrealizedPnl": 0.0,
                    "pnl": 0.0,
                    "buyAvg": price if is_buy else 0.0,
                    "buyQty": qty if is_buy else 0,
                    "sellAvg": price if is_sell else 0.0,
                    "sellQty": qty if is_sell else 0,
                    "product": display_product,
                    "securityId": sec_id or "",
                    "sl": 0.0,
                    "target": 0.0,
                    "tsl": 0.0
                }
                positions.append(new_pos)

            order = {
                "id": f"ord_{len(orders) + 1}",
                "symbol": symbol,
                "type": side,
                "side": side,
                "qty": qty,
                "price": price,
                "status": "COMPLETE",
                "time": datetime.now().strftime("%I:%M:%S %p")
            }
            orders.append(order)
            executed_orders.append(order)

        cls.recalculate_user_funds(uid)

        try:
            from app.api.v1.ws import ws_manager
            await ws_manager.send_user_fund_update(uid, funds)
        except Exception as e:
            print(f"[execute_paper_basket_order] Error sending WebSocket update: {e}")

        if executed_orders:
            from app.services.kafka_service import KafkaServiceManager
            await KafkaServiceManager.publish_event(
                "order_events",
                uid,
                {
                    "event_type": "BASKET_EXECUTED" if market_open else "BASKET_QUEUED",
                    "user_id": uid,
                    "basket_id": basket_id,
                    "executed_orders": executed_orders,
                    "timestamp": datetime.now().isoformat()
                }
            )

        msg = f"Executed {len(executed_orders)} paper basket orders successfully."
        if not market_open:
            msg = f"Queued {len(executed_orders)} paper basket orders (market is closed)."

        cls.save_state()
        return {
            "success": True,
            "message": msg
        }

    @classmethod
    async def update_position_limits(
        cls,
        user_id: str,
        current_user_db_id: str,
        position_id: str,
        sl: Optional[float],
        target: Optional[float],
        tsl: Optional[float],
        db: AsyncSession
    ) -> Dict[str, Any]:
        uid = str(user_id)
        positions = cls.get_user_positions(uid)
        position = next(
            (p for p in positions if p["id"] == position_id),
            None
        )
        if not position:
            return {
                "success": False,
                "error_type": "NOT_FOUND",
                "message": "Position not found"
            }


        
        if sl is not None:
            position["sl"] = sl
        if target is not None:
            position["target"] = target
        if tsl is not None:
            position["tsl"] = tsl

        try:
            from app.services.copy_trading_service import CopyTradingService
            broker_result = await db.execute(
                select(Broker).filter(
                    Broker.user_id == current_user_db_id, Broker.status == "active"
                )
            )
            brokers = broker_result.scalars().all()
            dhan_broker = next((b for b in brokers if b.broker_name.upper() == "DHAN"), None)
            broker = next((b for b in brokers if b.status == "active"), None)
            target_broker = dhan_broker if dhan_broker else broker
            if target_broker:
                CopyTradingService.replicate_limits_update_bg(
                    user_id=uid,
                    master_broker_id=target_broker.id,
                    symbol=position["symbol"],
                    sl=position.get("sl", 0.0),
                    target=position.get("target", 0.0),
                    tsl=position.get("tsl", 0.0)
                )
        except Exception as e:
            print(f"[PAPER_TRADING] Failed to trigger copy trading limits update: {e}")
            
        from app.services.kafka_service import KafkaServiceManager
        await KafkaServiceManager.publish_event(
            "order_events",
            uid,
            {
                "event_type": "LIMITS_UPDATED",
                "user_id": uid,
                "position_id": position_id,
                "symbol": position["symbol"],
                "sl": position.get("sl"),
                "target": position.get("target"),
                "tsl": position.get("tsl"),
                "timestamp": datetime.now().isoformat()
            }
        )
        cls.save_state()
        await cls.broadcast_updates(uid)
        return {
            "success": True,
            "message": f"Limits updated for {position['symbol']}",
            "position": position
        }

    @classmethod
    async def broadcast_updates(cls, user_id: str):
        uid = str(user_id)
        orders = cls.get_user_orders(uid)
        positions = cls.get_user_positions(uid)
        
        try:
            from app.api.v1.ws import ws_manager
            
            # Map positions using same fields as /positions API
            positions_res = []
            for pos in positions:
                positions_res.append({
                    "id": pos.get("id"),
                    "symbol": pos.get("symbol"),
                    "is_closed": pos.get("qty", 0) == 0,
                    "exchange": pos.get("exchange", "NSE"),
                    "type": pos.get("type", "BUY"),
                    "qty": pos.get("qty", 0),
                    "avgPrice": pos.get("avgPrice", 0.0),
                    "currentPrice": pos.get("currentPrice", 0.0),
                    "dayPnl": pos.get("pnl", 0.0),
                    "pnl": pos.get("pnl", 0.0),
                    "realizedPnl": pos.get("realizedPnl", 0.0),
                    "unrealizedPnl": pos.get("unrealizedPnl", 0.0),
                    "securityId": pos.get("securityId", ""),
                    "multiplier": 1.0,
                    "buyQty": pos.get("buyQty", 0),
                    "sellQty": pos.get("sellQty", 0),
                    "buyAvg": pos.get("buyAvg", 0.0),
                    "sellAvg": pos.get("sellAvg", 0.0),
                    "product": pos.get("product", "MARGIN"),
                    "slPrice": pos.get("sl", 0.0),
                    "targetPrice": pos.get("target", 0.0),
                    "trailingSL": pos.get("tsl", 0.0),
                    "is_rat": pos.get("is_rat", False),
                })
            
            # Map orders using same fields as /orders API
            orders_res = []
            for order in reversed(orders):
                orders_res.append({
                    "id": order.get("id"),
                    "symbol": order.get("symbol"),
                    "exchange": order.get("exchange", "NSE"),
                    "product": order.get("product", "MARGIN"),
                    "type": order.get("type"),
                    "qty": order.get("qty"),
                    "price": order.get("price"),
                    "status": order.get("status"),
                    "time": order.get("time"),
                    "is_rat": order.get("is_rat", False),
                    "sl_limit": order.get("sl_limit", 0.0),
                    "sl_trigger": order.get("sl_trigger", 0.0),
                    "order_type": order.get("order_type", "LIMIT"),
                    "trigger_price": order.get("trigger_price", 0.0),
                })
                
            await ws_manager.send_user_orders_update(uid, orders_res)
            await ws_manager.send_user_positions_update(uid, positions_res)
        except Exception as ws_err:
            print(f"[WS_BROADCAST] Error during execution updates: {ws_err}")
