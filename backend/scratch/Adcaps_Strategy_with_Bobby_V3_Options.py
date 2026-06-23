# --- Adcaps Strategy with Bobby V3 ---
# Converted from Pine Script V6 to Python (Pandas-based)
# Upgraded to support Option Premium values based execution

import pandas as pd
import numpy as np
from datetime import datetime, time, timedelta

# --- TimeFrame Type ---
class TimeFrame:
    def __init__(self, name, start, end, exit, enabled=True):
        self.name = name
        self.start = start
        self.end = end
        self.exit = exit
        self.enabled = enabled
        self.is_over = False

# --- Class Definition ---
class AdcapsStrategy:
    def __init__(self, 
                 stop_loss_pct=75.0, 
                 risk_reward_ratio=2.0, 
                 risk_percent=2.5, 
                 short_position=True,
                 equity=500000,
                 show_visuals=True,
                 line_extension_bars=1,
                 debug_logs=True,
                 t1_bool=True, t2_bool=True, t3_bool=True, t4_bool=True,
                 t5_bool=True, t6_bool=True, t7_bool=True, t8_bool=True,
                 t9_bool=True, t10_bool=True, t11_bool=True, t12_bool=True,
                 lot_size=75, fixed_quantity=None,
                 
                 # --- Options-Specific Configurations ---
                 execution_basis='option_premium',  # 'index_spot' or 'option_premium'
                 target_in_premium_pct=True         # If True, target and SL are % of option premium. If False, absolute points.
                 ):
        """
        Adcaps Strategy with Bobby V3
        
        Initialization handling Inputs, Time Windows, and Options Configurations.
        """
        # --- Inputs & Configuration ---
        self.stop_loss_pct = stop_loss_pct / 100.0
        self.risk_reward_ratio = risk_reward_ratio
        self.risk_percent = risk_percent / 100.0
        self.short_position = short_position
        self.equity = equity
        self.show_visuals = show_visuals
        self.line_extension_bars = line_extension_bars
        self.debug_logs = debug_logs
        self.lot_size = lot_size
        self.fixed_quantity = fixed_quantity
        
        # --- Options Parameters ---
        self.execution_basis = execution_basis
        self.target_in_premium_pct = target_in_premium_pct
        
        # --- Initialize Time Windows (t1 to t12) ---
        all_windows = [
            TimeFrame("t1",  time(9, 35),  time(9, 45),  time(10, 0),  t1_bool),
            TimeFrame("t2",  time(9, 50),  time(10, 0),  time(10, 30), t2_bool),
            TimeFrame("t3",  time(10, 35), time(10, 45), time(11, 0),  t3_bool),
            TimeFrame("t4",  time(10, 50), time(11, 0),  time(11, 30), t4_bool),
            TimeFrame("t5",  time(11, 35), time(11, 45), time(12, 0),  t5_bool),
            TimeFrame("t6",  time(11, 50), time(12, 0),  time(12, 30), t6_bool),
            TimeFrame("t7",  time(12, 35), time(12, 45), time(13, 0),  t7_bool),
            TimeFrame("t8",  time(12, 50), time(13, 0),  time(13, 30), t8_bool),
            TimeFrame("t9",  time(13, 35), time(13, 45), time(14, 0),  t9_bool),
            TimeFrame("t10", time(13, 50), time(14, 0),  time(14, 30), t10_bool),
            TimeFrame("t11", time(14, 35), time(14, 45), time(15, 0),  t11_bool),
            TimeFrame("t12", time(14, 50), time(15, 0),  time(15, 30), t12_bool),
        ]
        
        # Filter enabled windows
        self.windows = [win for win in all_windows if win.enabled]

    # --- Signal Calculation Logic ---
    def calculate_signals(self, df, timeframe_multiplier=5):
        """
        Main calculation loop for identifying entries and exits.
        Supports both Index Spot and Option Premium breakout logic.
        
        If execution_basis is 'option_premium':
        - Long entries trade Call Option (CE) premium breakout.
        - Short entries trade Put Option (PE) premium breakout.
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
        
        results = []
        
        # --- State Tracking ---
        # Spot/Asset High/Lows
        session_high = None
        session_low = None
        
        # Options High/Lows (only used if execution_basis == 'option_premium')
        # We track Call Option (CE) and Put Option (PE) columns if present in df.
        # Expected column format: 'ce_high', 'ce_low', 'pe_high', 'pe_low', 'ce_close', 'pe_close'
        ce_session_high = None
        ce_session_low = None
        pe_session_high = None
        pe_session_low = None
        
        active_window = None
        
        # --- Main Event Loop ---
        for i, row in df.iterrows():
            # --- Time Management ---
            curr_datetime = row['datetime']
            current_time = curr_datetime.time()
            
            # Identify Active Window
            current_window = None
            for win in self.windows:
                if win.start <= current_time < win.end:
                    current_window = win
                    break
            
            # --- Active Session Logic ---
            is_active = current_window is not None
            
            if is_active:
                if active_window != current_window:
                    # New Window Starting
                    session_high = row['high']
                    session_low = row['low']
                    
                    if self.execution_basis == 'option_premium':
                        ce_session_high = row.get('ce_high', row['high'])  # fallback to spot if option col not present
                        ce_session_low = row.get('ce_low', row['low'])
                        pe_session_high = row.get('pe_high', row['high'])
                        pe_session_low = row.get('pe_low', row['low'])
                        
                    active_window = current_window
                    if self.debug_logs:
                        print(f"[{curr_datetime}] Started session: {active_window.name}")
                else:
                    # --- Session High/Low Tracking ---
                    session_high = max(session_high, row['high'])
                    session_low = min(session_low, row['low'])
                    
                    if self.execution_basis == 'option_premium':
                        ce_session_high = max(ce_session_high, row.get('ce_high', row['high']))
                        ce_session_low = min(ce_session_low, row.get('ce_low', row['low']))
                        pe_session_high = max(pe_session_high, row.get('pe_high', row['high']))
                        pe_session_low = min(pe_session_low, row.get('pe_low', row['low']))
            else:
                # --- Entry & Order Logic ---
                # Check if exactly one bar after a session just finished
                if active_window:
                    if self.debug_logs:
                        print(f"[{curr_datetime}] Session {active_window.name} ended.")

                    if self.execution_basis == 'option_premium':
                        # --- Option Premium Breakout Logic ---
                        ce_range = ce_session_high - ce_session_low
                        pe_range = pe_session_high - pe_session_low
                        
                        # --- Position Sizing for Call Option (CE) ---
                        if ce_range > 0:
                            risk_amt = self.equity * self.risk_percent
                            if self.fixed_quantity:
                                ce_quantity = self.fixed_quantity
                            else:
                                # Risk calculations based on option premium SL distance
                                num_lots = round((risk_amt / (ce_range * self.stop_loss_pct)) / self.lot_size)
                                ce_quantity = max(1, num_lots) * self.lot_size
                                
                            # Long CE Entry: Triggered when Call Premium breaks above Call session high
                            ce_entry = ce_session_high
                            
                            if self.target_in_premium_pct:
                                # Target & SL calculated as a percentage of entry premium
                                ce_stop = ce_entry - (ce_entry * self.stop_loss_pct)
                                ce_target = ce_entry + (ce_entry * self.stop_loss_pct * self.risk_reward_ratio)
                            else:
                                # Target & SL calculated using the option session range
                                ce_stop = ce_entry - (ce_range * self.stop_loss_pct)
                                ce_target = ce_entry + (ce_range * self.stop_loss_pct * self.risk_reward_ratio)
                                
                            results.append({
                                "window": active_window.name,
                                "type": "LONG_CE",
                                "entry": ce_entry,
                                "stop": ce_stop,
                                "target": ce_target,
                                "quantity": ce_quantity,
                                "exit_time": active_window.exit,
                                "trigger_time": curr_datetime,
                                "instrument": f"CALL_OPTION_{active_window.name}"
                            })

                        # --- Position Sizing for Put Option (PE) ---
                        if pe_range > 0 and self.short_position:
                            risk_amt = self.equity * self.risk_percent
                            if self.fixed_quantity:
                                pe_quantity = self.fixed_quantity
                            else:
                                num_lots = round((risk_amt / (pe_range * self.stop_loss_pct)) / self.lot_size)
                                pe_quantity = max(1, num_lots) * self.lot_size
                                
                            # Short PE Entry: Triggered when Put Premium breaks above Put session high
                            pe_entry = pe_session_high
                            
                            if self.target_in_premium_pct:
                                pe_stop = pe_entry - (pe_entry * self.stop_loss_pct)
                                pe_target = pe_entry + (pe_entry * self.stop_loss_pct * self.risk_reward_ratio)
                            else:
                                pe_stop = pe_entry - (pe_range * self.stop_loss_pct)
                                pe_target = pe_entry + (pe_range * self.stop_loss_pct * self.risk_reward_ratio)
                                
                            results.append({
                                "window": active_window.name,
                                "type": "BUY_PE",
                                "entry": pe_entry,
                                "stop": pe_stop,
                                "target": pe_target,
                                "quantity": pe_quantity,
                                "exit_time": active_window.exit,
                                "trigger_time": curr_datetime,
                                "instrument": f"PUT_OPTION_{active_window.name}"
                            })

                    else:
                        # --- Original Index Spot Breakout Logic ---
                        session_range = session_high - session_low
                        if session_range > 0:
                            risk_amt = self.equity * self.risk_percent
                            if self.fixed_quantity:
                                quantity = self.fixed_quantity
                            else:
                                num_lots = round((risk_amt / (session_range * self.stop_loss_pct)) / self.lot_size)
                                quantity = num_lots * self.lot_size
                            
                            long_entry = session_high
                            long_stop = long_entry - (session_range * self.stop_loss_pct)
                            long_target = long_entry + (session_range * self.stop_loss_pct * self.risk_reward_ratio)
                            
                            results.append({
                                "window": active_window.name,
                                "type": "LONG",
                                "entry": long_entry,
                                "stop": long_stop,
                                "target": long_target,
                                "quantity": quantity,
                                "exit_time": active_window.exit,
                                "trigger_time": curr_datetime,
                                "instrument": "INDEX_SPOT"
                            })
                            
                            if self.short_position:
                                short_entry = session_low
                                short_stop = short_entry + (session_range * self.stop_loss_pct)
                                short_target = short_entry - (session_range * self.stop_loss_pct * self.risk_reward_ratio)
                                
                                results.append({
                                    "window": active_window.name,
                                    "type": "SHORT",
                                    "entry": short_entry,
                                    "stop": short_stop,
                                    "target": short_target,
                                    "quantity": quantity,
                                    "exit_time": active_window.exit,
                                    "trigger_time": curr_datetime,
                                    "instrument": "INDEX_SPOT"
                                })
                            
                    # --- Reset Session State ---
                    active_window = None
                    session_high = None
                    session_low = None
                    ce_session_high = None
                    ce_session_low = None
                    pe_session_high = None
                    pe_session_low = None
        
        return pd.DataFrame(results)
