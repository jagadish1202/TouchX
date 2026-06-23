import csv
import os
import sys

# Define LOT_SIZE_FALLBACKS exactly as in dhan_instruments.py
LOT_SIZE_FALLBACKS = {
    "NIFTY": 65,
    "BANKNIFTY": 30,
    "FINNIFTY": 60,
    "MIDCPNIFTY": 120,
    "SENSEX": 20,
    "BANKEX": 30,
    "RELIANCE": 250,
    "TCS": 175,
    "HDFCBANK": 550,
    "INFY": 400,
    "ICICIBANK": 700,
    "SBIN": 750,
    "BHARTIARTL": 950,
    "ITC": 1600,
    "AXISBANK": 625,
    "LT": 300,
    "TATASTEEL": 5500,
    "WIPRO": 1500,
    "KOTAKBANK": 400,
    "MARUTI": 50,
    "CRUDEOIL": 100,
    "GOLD": 100
}

local_csv_path = "app/data/api-scrip-master.csv"

def test_parse():
    if not os.path.exists(local_csv_path):
        print(f"File not found at: {local_csv_path}")
        return

    print(f"Parsing {local_csv_path}...")
    with open(local_csv_path, mode="r", encoding="utf-8", errors="ignore") as f:
        reader = csv.reader(f)
        try:
            headers = next(reader)
        except StopIteration:
            print("Empty file")
            return
        
        print(f"Headers: {headers}")
        header_map = {h.upper().strip(): idx for idx, h in enumerate(headers)}
        
        def get_col_index(*keys, default=0):
            for k in keys:
                val = header_map.get(k)
                if val is not None:
                    return val
            return default

        sec_id_idx = get_col_index("SEM_SMST_SECURITY_ID", "SECURITY_ID", default=0)
        exch_idx = get_col_index("SEM_EXM_EXCH_ID", "EXCH_ID", default=1)
        trading_symbol_idx = get_col_index("SEM_TRADING_SYMBOL", "TRADING_SYMBOL", default=5)
        symbol_name_idx = get_col_index("SM_SYMBOL_NAME", "SYMBOL_NAME", default=7)
        lot_size_idx = get_col_index("SEM_LOT_UNITS", "LOT_SIZE", default=9)

        print(f"Indices: sec_id={sec_id_idx}, exch={exch_idx}, trading_symbol={trading_symbol_idx}, symbol_name={symbol_name_idx}, lot_size={lot_size_idx}")

        count = 0
        total_rows = 0
        exceptions = {}
        matched_exchanges = {}

        for row in reader:
            total_rows += 1
            max_required_idx = max(sec_id_idx, exch_idx, trading_symbol_idx, symbol_name_idx, lot_size_idx)
            if not row or len(row) <= max_required_idx:
                continue
            
            try:
                trading_symbol = row[trading_symbol_idx].strip()
                exch = row[exch_idx].strip().upper()
                sym_name = row[symbol_name_idx].strip().upper()
                
                matched_exchanges[exch] = matched_exchanges.get(exch, 0) + 1

                # Only keep relevant records (NSE, BSE, MCX)
                if exch not in ["NSE", "BSE", "MCX", "MCX_FO", "MCX_COMM", "NSE_FNO", "BSE_FNO"]:
                    continue

                sym_name_clean = sym_name.strip().upper().replace(" ", "").replace("-", "")
                if sym_name_clean not in LOT_SIZE_FALLBACKS:
                    continue

                lot_size = int(row[lot_size_idx].strip() or 1)
                sec_id = row[sec_id_idx].strip()
                
                count += 1
                if count <= 5:
                    print(f"Matched row {count}: {row}")
            except Exception as e:
                err_str = str(e)
                exceptions[err_str] = exceptions.get(err_str, 0) + 1

        print(f"\nTotal rows processed: {total_rows}")
        print(f"Total matched records: {count}")
        print(f"Exchanges seen in data: {matched_exchanges}")
        print(f"Exceptions caught: {exceptions}")

if __name__ == "__main__":
    test_parse()
