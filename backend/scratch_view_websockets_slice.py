with open("../src/hooks/terminal/useTerminalWebSockets.js", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Print lines 200 to 225
for i in range(199, 224):
    if i < len(lines):
        print(f"{i+1}: {lines[i].strip()}")
