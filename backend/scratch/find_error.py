import re

log_file = "backend.log"
with open(log_file, "r", encoding="utf-8", errors="ignore") as f:
    lines = f.readlines()

print(f"Total lines in log: {len(lines)}")

# Let's find any occurrences of "positions" and print lines around it or find exceptions.
tracebacks = []
current_tb = []
in_tb = False

for i, line in enumerate(lines[-20000:]): # look at last 20k lines
    if "Traceback" in line:
        in_tb = True
        current_tb = [f"Line {i}: {line}"]
    elif in_tb:
        current_tb.append(line)
        # tracebacks usually end with a line that doesn't start with space/tab and contains some error description
        # or if we see a new log format
        if not line.startswith(" ") and not line.startswith("\t") and len(current_tb) > 1:
            in_tb = False
            tracebacks.append("".join(current_tb))
            current_tb = []

print(f"Found {len(tracebacks)} tracebacks in the last 20,000 lines:")
for tb in tracebacks[-10:]: # print last 10 tracebacks
    print("-" * 50)
    print(tb)

# Let's also search for 500 error logs or logs containing "positions"
print("\nRecent logs containing '/positions':")
for i, line in enumerate(lines[-5000:]):
    if "/positions" in line or "positions" in line.lower() and "error" in line.lower():
        print(f"Line {len(lines)-5000+i}: {line.strip()}")
