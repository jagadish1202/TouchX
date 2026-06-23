with open("app/services/market_data_service.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Print lines 1380 to 1420
for i in range(1379, 1419):
    if i < len(lines):
        print(f"{i+1}: {lines[i].strip()}")
