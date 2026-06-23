with open("app/api/v1/ws/manager.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Print lines 400 to 450
for i in range(399, 449):
    if i < len(lines):
        print(f"{i+1}: {lines[i].strip()}")
