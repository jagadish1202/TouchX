with open("app/services/market_data_service.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Print lines 525 to 565
for i in range(524, 564):
    if i < len(lines):
        print(f"{i+1}: {lines[i].strip()}")
