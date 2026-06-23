with open("../src/services/TickEngine.js", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Print lines 220 to 300
for i in range(219, 299):
    if i < len(lines):
        print(f"{i+1}: {lines[i].strip()}")
