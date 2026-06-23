with open("app/api/v1/brokers/market.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Print lines 2465 to 2476
for i in range(2464, 2475):
    if i < len(lines):
        print(f"{i+1}: {lines[i].strip()}")
