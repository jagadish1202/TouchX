with open("app/services/market_data_service.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Print lines 135 to 165
for i in range(134, 164):
    if i < len(lines):
        print(f"{i+1}: {lines[i].strip()}")
