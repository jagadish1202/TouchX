with open("app/api/v1/ws/router.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Print lines 93 to 120
for i in range(92, 119):
    if i < len(lines):
        print(f"{i+1}: {lines[i].strip()}")
