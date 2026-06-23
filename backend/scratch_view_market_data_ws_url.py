with open("app/services/market_data_service.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Print lines 610 to 633
for i in range(609, 632):
    if i < len(lines):
        print(f"{i+1}: {lines[i].strip()}")
