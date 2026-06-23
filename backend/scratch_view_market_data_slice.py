with open("app/services/market_data_service.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Print lines 1050 to 1090
for i in range(1049, 1089):
    if i < len(lines):
        print(f"{i+1}: {lines[i].strip()}")
