import csv
import os

def main():
    csv_path = "c:\\Projects\\Touchx-React-Main\\backend\\app\\data\\api-scrip-master.csv"
    if not os.path.exists(csv_path):
        print(f"File not found: {csv_path}")
        return
        
    with open(csv_path, mode="r", encoding="utf-8", errors="ignore") as f:
        reader = csv.reader(f)
        try:
            headers = next(reader)
            header_map = {h.upper().strip(): idx for idx, h in enumerate(headers)}
            
            sec_id_idx = header_map.get("SEM_SMST_SECURITY_ID", 0)
            exch_idx = header_map.get("SEM_EXM_EXCH_ID", 1)
            trading_symbol_idx = header_map.get("SEM_TRADING_SYMBOL", 5)
            symbol_name_idx = header_map.get("SM_SYMBOL_NAME", 7)
            lot_size_idx = header_map.get("SEM_LOT_UNITS", 9)
            
            print("Searching for NIFTY and 23350 matches:")
            matches = 0
            for row in reader:
                if len(row) <= max(sec_id_idx, exch_idx, trading_symbol_idx, symbol_name_idx, lot_size_idx):
                    continue
                trading_symbol = row[trading_symbol_idx].strip()
                exch = row[exch_idx].strip().upper()
                sym_name = row[symbol_name_idx].strip().upper()
                
                if "NIFTY" in sym_name and "23350" in trading_symbol:
                    print(f"Row: Exch={exch}, SymName={sym_name}, TradingSymbol={trading_symbol}, SecID={row[sec_id_idx]}, LotSize={row[lot_size_idx]}")
                    matches += 1
                    if matches >= 20:
                        break
            print(f"Total matches found: {matches}")
        except Exception as e:
            print(f"Error reading CSV: {e}")

if __name__ == '__main__':
    main()

