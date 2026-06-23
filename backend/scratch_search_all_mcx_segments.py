import os

# Walk backend and search for MCX_COMM and MCX_FO
for root, dirs, files in os.walk("."):
    # skip virtualenv, .git, etc
    if "venv" in root or ".git" in root or "__pycache__" in root or ".agents" in root:
        continue
    for file in files:
        if file.endswith(".py") or file.endswith(".js") or file.endswith(".json") or file.endswith(".jsx"):
            path = os.path.join(root, file)
            try:
                with open(path, "r", encoding="utf-8", errors="ignore") as f:
                    content = f.read()
                if "MCX_FO" in content or "MCX_COMM" in content:
                    print(f"File: {path}")
                    for i, line in enumerate(content.split("\n")):
                        if "MCX_FO" in line or "MCX_COMM" in line:
                            print(f"  {i+1}: {line.strip()}")
            except Exception:
                pass
