import csv
from collections import Counter

def run_diagnostics():
    csv_path = "app/data/zerodha-instruments.csv"
    
    exchanges = Counter()
    segments = Counter()
    nifty_count = 0
    infy_count = 0
    total_rows = 0
    
    with open(csv_path, "r", encoding="utf-8", errors="ignore") as f:
        reader = csv.reader(f)
        try:
            headers = next(reader)
        except StopIteration:
            headers = []
            
        header_map = {h.strip(): idx for idx, h in enumerate(headers)}
        exchange_idx = header_map.get("exchange", 11)
        segment_idx = header_map.get("segment", 10)
        symbol_idx = header_map.get("tradingsymbol", 2)
        
        for row in reader:
            if not row:
                continue
            total_rows += 1
            
            ex = row[exchange_idx].strip() if exchange_idx < len(row) else "UNKNOWN"
            seg = row[segment_idx].strip() if segment_idx < len(row) else "UNKNOWN"
            sym = row[symbol_idx].strip() if symbol_idx < len(row) else "UNKNOWN"
            
            exchanges[ex] += 1
            segments[seg] += 1
            
            if "NIFTY" in sym.upper():
                nifty_count += 1
            if "INFY" in sym.upper():
                infy_count += 1
                
    with open("csv_diagnostics.txt", "w") as out:
        out.write(f"Total Rows (excluding header): {total_rows}\n")
        out.write(f"Headers: {headers}\n")
        out.write(f"Exchanges: {dict(exchanges)}\n")
        out.write(f"Segments: {dict(segments)}\n")
        out.write(f"NIFTY occurrences: {nifty_count}\n")
        out.write(f"INFY occurrences: {infy_count}\n")

if __name__ == "__main__":
    run_diagnostics()
