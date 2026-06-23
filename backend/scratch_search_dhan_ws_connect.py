with open("app/services/market_data_service.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Find all occurrences of connect or ws in market_data_service.py
for i, line in enumerate(lines):
    l = line.lower()
    if "_dhan_ws" in l or "connect" in l:
        print(f"Line {i+1}: {line.strip()}")
