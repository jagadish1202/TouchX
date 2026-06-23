with open("app/services/market_data_service.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Print lines 87 to 110
for i in range(86, 109):
    if i < len(lines):
        print(f"{i+1}: {lines[i].strip()}")
