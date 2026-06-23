with open("app/services/market_data_service.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Print lines 226 to 276
for i in range(225, 275):
    if i < len(lines):
        print(f"{i+1}: {lines[i].strip()}")
