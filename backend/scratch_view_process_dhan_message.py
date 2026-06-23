with open("app/services/market_data_service.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Print lines 1298 to 1380
for i in range(1297, 1379):
    if i < len(lines):
        print(f"{i+1}: {lines[i].strip()}")
