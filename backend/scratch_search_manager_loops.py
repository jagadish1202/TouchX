with open("app/api/v1/ws/manager.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Find all method definitions
for i, line in enumerate(lines):
    if "def " in line:
        print(f"Line {i+1}: {line.strip()}")
