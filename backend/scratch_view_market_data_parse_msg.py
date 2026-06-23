with open("app/services/market_data_service.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Print lines 2000 to 2070
for i in range(1999, 2069):
    if i < len(lines):
        print(f"{i+1}: {lines[i].strip()}")
