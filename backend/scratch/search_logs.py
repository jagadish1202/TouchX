import re

log_path = r"c:\Projects\Touchx-React-Main\backend\backend.log"
print("Searching logs...")

patterns = {
    "historical": re.compile(r"historical", re.IGNORECASE),
    "upstox": re.compile(r"upstox", re.IGNORECASE),
    "charts": re.compile(r"charts", re.IGNORECASE),
    "error_exc": re.compile(r"error|exception|fail", re.IGNORECASE)
}

try:
    with open(log_path, "r", encoding="utf-8", errors="ignore") as f:
        lines = f.readlines()
        
    print(f"Total lines in log: {len(lines)}")
    matches = []
    for idx, line in enumerate(lines):
        matched_keys = [k for k, p in patterns.items() if p.search(line)]
        if matched_keys:
            matches.append((idx+1, matched_keys, line.strip()))
            
    print(f"Total matches: {len(matches)}")
    # Print the last 50 matches to see the latest errors
    for idx, keys, line in matches[-50:]:
        print(f"Line {idx} {keys}: {line}")
except Exception as e:
    print(f"Error: {e}")
