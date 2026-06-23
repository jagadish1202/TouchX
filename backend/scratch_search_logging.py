with open("app/main.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Find all occurrences of logging or logger
for i, line in enumerate(lines):
    if "logging" in line.lower() or "logger" in line.lower() or "log_config" in line.lower():
        print(f"Line {i+1}: {line.strip()}")
