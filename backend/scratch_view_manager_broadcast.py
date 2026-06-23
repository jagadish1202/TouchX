with open("app/api/v1/ws/manager.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Find the tick broadcaster task
for i, line in enumerate(lines):
    if "async def start_broadcaster" in line or "def start_broadcaster" in line or "broadcaster_loop" in line.lower():
        # print 80 lines
        for j in range(i, i+80):
            if j < len(lines):
                print(f"{j+1}: {lines[j].strip()}")
        break
