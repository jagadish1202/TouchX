with open("app/api/v1/ws/router.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Print lines 120 to 145
for i in range(119, 144):
    if i < len(lines):
        print(f"{i+1}: {lines[i].strip()}")
