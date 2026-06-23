with open("../src/hooks/terminal/useTerminalWebSockets.js", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Find all occurrences of start or tickEngine
for i, line in enumerate(lines):
    if "tickengine" in line.lower() or "start" in line.lower():
        print(f"Line {i+1}: {line.strip()}")
