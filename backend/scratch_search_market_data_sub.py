with open("app/services/market_data_service.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Find all occurrences of subscribe
for i, line in enumerate(lines):
    l = line.lower()
    if "subscribe" in l or "sub_symbols" in l or "add_symbol" in l:
        if "def " in line or "class" in line or "ws" in l:
            print(f"Line {i+1}: {line.strip()}")
