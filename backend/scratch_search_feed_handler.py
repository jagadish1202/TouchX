with open("app/services/feed_handler_service.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Find handle_tick
for i, line in enumerate(lines):
    if "def handle_tick" in line.lower() or "handle_tick" in line.lower():
        # print 30 lines
        for j in range(i, i+30):
            if j < len(lines):
                print(f"{j+1}: {lines[j].strip()}")
        break
