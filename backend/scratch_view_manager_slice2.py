with open("app/api/v1/ws/manager.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Print lines 450 to 500
for i in range(449, 499):
    if i < len(lines):
        print(f"{i+1}: {lines[i].strip()}")
