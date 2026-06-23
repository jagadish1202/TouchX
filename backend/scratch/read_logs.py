import os

log_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "backend.log")
if not os.path.exists(log_path):
    print(f"Log file not found at {log_path}")
else:
    with open(log_path, "r", encoding="utf-8", errors="ignore") as f:
        lines = f.readlines()
        print(f"Showing last 150 lines of {log_path}:\n")
        for line in lines[-150:]:
            print(line, end="")
