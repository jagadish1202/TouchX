import csv
import os

base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
csv_path = os.path.join(base_dir, 'app', 'data', 'api-scrip-master.csv')
if not os.path.exists(csv_path):
    print("CSV does not exist!")
    exit(1)

with open(csv_path, 'r', encoding='utf-8', errors='ignore') as f:
    r = csv.reader(f)
    header = next(r)
    h = {name.strip(): idx for idx, name in enumerate(header)}
    print('Headers:', h)
    inst_types = set()
    exchanges = set()
    segments = set()
    eq_count = 0
    examples = []
    for row in r:
        if not row or len(row) <= max(h.values()): continue
        exch = row[h['SEM_EXM_EXCH_ID']].strip()
        segment = row[h['SEM_SEGMENT']].strip()
        inst_type = row[h['SEM_EXCH_INSTRUMENT_TYPE']].strip()
        trading_symbol = row[h['SEM_TRADING_SYMBOL']].strip()
        expiry = row[h['SEM_EXPIRY_DATE']].strip()
        if exch in ('NSE', 'BSE') and not expiry:
            inst_types.add(inst_type)
            exchanges.add(exch)
            segments.add(segment)
            eq_count += 1
            if len(examples) < 15:
                examples.append((exch, segment, inst_type, trading_symbol, row[h['SM_SYMBOL_NAME']].strip()))
    print('Exchanges:', exchanges)
    print('Segments:', segments)
    print('Instrument Types:', inst_types)
    print('Total Count without expiry:', eq_count)
    print('Examples (First 15):')
    for ex in examples:
        print(ex)
