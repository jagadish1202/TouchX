# --- AlgoCPR Time Trader Strategy ---
# Converted from Pine Script V6 to Python (Pandas-based)
# Upgraded to support Option Premium values based execution

import pandas as pd
import numpy as np
from datetime import datetime, time, timedelta

class AlgoCPRTimeTrader:
    def __init__(self,
                 timeframe='5m',
                 start_hour='09:30',
                 target_points=50.0,
                 stop_loss_points=25.0,
                 lot_size=75,
                 equity=500000,
                 risk_percent=2.5,
                 fixed_quantity=None,
                 debug_logs=True,
                 
                 # Options Settings
                 execution_basis='option_premium',  # 'index_spot' or 'option_premium'
                 target_in_premium_pct=True         # If True, target and SL are % of option premium. If False, absolute points.
                 ):
        """
        AlgoCPR Time Trader Strategy with CPR Level Breach and Time Trigger.
        """
        self.timeframe = timeframe
        h, m = map(int, start_hour.split(':'))
        self.start_time = time(h, m)
        self.target_points = target_points
        self.stop_loss_points = stop_loss_points
        self.lot_size = lot_size
        self.equity = equity
        self.risk_percent = risk_percent / 100.0
        self.fixed_quantity = fixed_quantity
        self.debug_logs = debug_logs
        self.execution_basis = execution_basis
        self.target_in_premium_pct = target_in_premium_pct

    def calculate_cpr_levels(self, prev_high, prev_low, prev_close):
        """
        Calculates the central pivot range (CPR) levels.
        """
        pivot = (prev_high + prev_low + prev_close) / 3.0
        bc = (prev_high + prev_low) / 2.0
        tc = (pivot - bc) + pivot
        
        cpr_top = max(tc, bc)
        cpr_bottom = min(tc, bc)
        
        return pivot, cpr_top, cpr_bottom

    def calculate_signals(self, df, prev_high, prev_low, prev_close, timeframe_multiplier=5):
        """
        Main calculation loop for identifying entries and exits.
        
        Triggers:
        - Long/Call: Close crosses above cpr_top after start_time.
        - Short/Put: Close crosses below cpr_bottom after start_time.
        """
        # --- Check for 5-minute Chart ---
        if timeframe_multiplier != 5:
            if self.debug_logs:
                print(f"Strategy only valid for 5-minute charts. Current: {timeframe_multiplier}m")
            return pd.DataFrame()

        # Data Pre-processing
        if 'datetime' not in df.columns:
            df = df.reset_index()
            if 'index' in df.columns:
                df = df.rename(columns={'index': 'datetime'})

        # Calculate levels
        pivot, cpr_top, cpr_bottom = self.calculate_cpr_levels(prev_high, prev_low, prev_close)
        if self.debug_logs:
            print(f"Calculated CPR Levels -> TC/Top: {cpr_top:.2f}, Pivot: {pivot:.2f}, BC/Bottom: {cpr_bottom:.2f}")

        results = []
        position_open = False
        
        for i in range(1, len(df)):
            row = df.iloc[i]
            prev_row = df.iloc[i - 1]
            curr_datetime = row['datetime']
            current_time = curr_datetime.time()
            
            # --- Time Filter ---
            if current_time < self.start_time:
                continue

            # Skip if we already have an open position in this session simulation
            if position_open:
                continue

            # Spot values
            close_price = row['close']
            prev_close_price = prev_row['close']
            
            # --- Bullish Breakout (Crosses above CPR Top) ---
            if prev_close_price <= cpr_top and close_price > cpr_top:
                position_open = True
                
                if self.execution_basis == 'option_premium':
                    # Trade Call Option (CE) premium
                    ce_entry = row.get('ce_close', close_price)
                    
                    if self.fixed_quantity:
                        quantity = self.fixed_quantity
                    else:
                        risk_amt = self.equity * self.risk_percent
                        sl_dist = ce_entry * (self.stop_loss_points / 100.0) if self.target_in_premium_pct else self.stop_loss_points
                        num_lots = round((risk_amt / sl_dist) / self.lot_size)
                        quantity = max(1, num_lots) * self.lot_size

                    if self.target_in_premium_pct:
                        ce_stop = ce_entry - (ce_entry * (self.stop_loss_points / 100.0))
                        ce_target = ce_entry + (ce_entry * (self.target_points / 100.0))
                    else:
                        ce_stop = ce_entry - self.stop_loss_points
                        ce_target = ce_entry + self.target_points

                    results.append({
                        "type": "LONG_CE",
                        "entry": ce_entry,
                        "stop": ce_stop,
                        "target": ce_target,
                        "quantity": quantity,
                        "trigger_time": curr_datetime,
                        "instrument": "CALL_OPTION"
                    })
                    if self.debug_logs:
                        print(f"[{curr_datetime}] Long CE Triggered. Entry: {ce_entry:.2f}, SL: {ce_stop:.2f}, Target: {ce_target:.2f}")
                
                else:
                    # Trade Index Spot
                    if self.fixed_quantity:
                        quantity = self.fixed_quantity
                    else:
                        risk_amt = self.equity * self.risk_percent
                        num_lots = round((risk_amt / self.stop_loss_points) / self.lot_size)
                        quantity = max(1, num_lots) * self.lot_size

                    long_entry = close_price
                    long_stop = long_entry - self.stop_loss_points
                    long_target = long_entry + self.target_points

                    results.append({
                        "type": "LONG",
                        "entry": long_entry,
                        "stop": long_stop,
                        "target": long_target,
                        "quantity": quantity,
                        "trigger_time": curr_datetime,
                        "instrument": "INDEX_SPOT"
                    })
                    if self.debug_logs:
                        print(f"[{curr_datetime}] Index Spot Long Triggered. Entry: {long_entry:.2f}, SL: {long_stop:.2f}, Target: {long_target:.2f}")

            # --- Bearish Breakout (Crosses below CPR Bottom) ---
            elif prev_close_price >= cpr_bottom and close_price < cpr_bottom:
                position_open = True
                
                if self.execution_basis == 'option_premium':
                    # Trade Put Option (PE) premium
                    pe_entry = row.get('pe_close', close_price)
                    
                    if self.fixed_quantity:
                        quantity = self.fixed_quantity
                    else:
                        risk_amt = self.equity * self.risk_percent
                        sl_dist = pe_entry * (self.stop_loss_points / 100.0) if self.target_in_premium_pct else self.stop_loss_points
                        num_lots = round((risk_amt / sl_dist) / self.lot_size)
                        quantity = max(1, num_lots) * self.lot_size

                    if self.target_in_premium_pct:
                        pe_stop = pe_entry - (pe_entry * (self.stop_loss_points / 100.0))
                        pe_target = pe_entry + (pe_entry * (self.target_points / 100.0))
                    else:
                        pe_stop = pe_entry - self.stop_loss_points
                        pe_target = pe_entry + self.target_points

                    results.append({
                        "type": "BUY_PE",
                        "entry": pe_entry,
                        "stop": pe_stop,
                        "target": pe_target,
                        "quantity": quantity,
                        "trigger_time": curr_datetime,
                        "instrument": "PUT_OPTION"
                    })
                    if self.debug_logs:
                        print(f"[{curr_datetime}] Buy PE Triggered. Entry: {pe_entry:.2f}, SL: {pe_stop:.2f}, Target: {pe_target:.2f}")
                
                else:
                    # Trade Index Spot
                    if self.fixed_quantity:
                        quantity = self.fixed_quantity
                    else:
                        risk_amt = self.equity * self.risk_percent
                        num_lots = round((risk_amt / self.stop_loss_points) / self.lot_size)
                        quantity = max(1, num_lots) * self.lot_size

                    short_entry = close_price
                    short_stop = short_entry + self.stop_loss_points
                    short_target = short_entry - self.target_points

                    results.append({
                        "type": "SHORT",
                        "entry": short_entry,
                        "stop": short_stop,
                        "target": short_target,
                        "quantity": quantity,
                        "trigger_time": curr_datetime,
                        "instrument": "INDEX_SPOT"
                    })
                    if self.debug_logs:
                        print(f"[{curr_datetime}] Index Spot Short Triggered. Entry: {short_entry:.2f}, SL: {short_stop:.2f}, Target: {short_target:.2f}")

        return pd.DataFrame(results)
