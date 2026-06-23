with open("app/services/market_data_service.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Find all occurrences of MCX
for i, line in enumerate(lines):
    if "mcx" in line.lower():
        print(f"Line {i+1}: {line.strip()}")
