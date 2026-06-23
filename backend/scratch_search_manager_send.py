with open("app/api/v1/ws/manager.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Find all occurrences of send in manager.py
for i, line in enumerate(lines):
    if "send" in line.lower() or "write" in line.lower() or "put" in line.lower():
        print(f"Line {i+1}: {line.strip()}")
