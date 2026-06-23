with open("app/api/v1/ws/router.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Find websocket_endpoint
for i, line in enumerate(lines):
    if "async def websocket_endpoint" in line or "websocket_endpoint" in line:
        # print 80 lines
        for j in range(i, i+80):
            if j < len(lines):
                print(f"{j+1}: {lines[j].strip()}")
        break
