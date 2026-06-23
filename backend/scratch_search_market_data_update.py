with open("app/services/market_data_service.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Find all occurrences of update_active_symbols
for i, line in enumerate(lines):
    if "def update_active_symbols" in line.lower():
        print(f"Line {i+1}: {line.strip()}")
