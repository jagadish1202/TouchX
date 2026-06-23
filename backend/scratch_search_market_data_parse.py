with open("app/services/market_data_service.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Find Dhan message parser
for i, line in enumerate(lines):
    l = line.lower()
    if "def run_dhan_ws" in l or "async def run_dhan_ws" in l:
        # print 80 lines from here
        for j in range(i, i+80):
            if j < len(lines):
                print(f"{j+1}: {lines[j].strip()}")
        break
