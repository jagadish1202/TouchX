with open("app/api/v1/brokers/market.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Print lines 2477 to 2600
for i in range(2476, 2599):
    if i < len(lines):
        print(f"{i+1}: {lines[i].strip()}")
