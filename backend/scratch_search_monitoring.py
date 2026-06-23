with open("app/core/monitoring.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Find setup_logging definition
for i, line in enumerate(lines):
    if "def setup_logging" in line.lower():
        # print 30 lines
        for j in range(i, i+30):
            if j < len(lines):
                print(f"{j+1}: {lines[j].strip()}")
        break
