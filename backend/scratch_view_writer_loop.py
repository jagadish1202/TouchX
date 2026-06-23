with open("app/api/v1/ws/manager.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Print lines 185 to 260
for i in range(184, 259):
    if i < len(lines):
        print(f"{i+1}: {lines[i].strip()}")
