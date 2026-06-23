with open("../src/hooks/terminal/useTerminalWebSockets.js", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Find all occurrences of exchange
for i, line in enumerate(lines):
    if "exchange" in line.lower():
        print(f"Line {i+1}: {line.strip()}")
