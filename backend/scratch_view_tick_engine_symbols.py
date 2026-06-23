with open("../src/services/TickEngine.js", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Find setSymbols
for i, line in enumerate(lines):
    if "setsymbols" in line.lower():
        # print 50 lines
        for j in range(i, i+50):
            if j < len(lines):
                print(f"{j+1}: {lines[j].strip()}")
        break
