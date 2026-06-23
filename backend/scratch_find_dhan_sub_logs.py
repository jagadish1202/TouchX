import os

log_files = [f for f in os.listdir(".") if f.endswith(".log")]
for log in log_files:
    print(f"Searching in {log}:")
    with open(log, "r", encoding="utf-8", errors="ignore") as f:
        lines = f.readlines()
    for l in lines:
        if "Sent Dhan WS subscription" in l or "Dhan WS subscription" in l or "Dhan WS" in l:
            print(l.strip())
