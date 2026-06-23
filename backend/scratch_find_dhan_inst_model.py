with open("app/db/models.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Find all occurrences of DhanInstrument
for i, line in enumerate(lines):
    if "class dhaninstrument" in line.lower() or "dhaninstrument" in line.lower():
        # print 30 lines
        for j in range(i, i+30):
            if j < len(lines):
                print(f"{j+1}: {lines[j].strip()}")
        break
