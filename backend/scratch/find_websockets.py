with open(r"c:\Projects\Touchx-React-Main\backend\app\services\market_data_service.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
for idx, line in enumerate(lines):
    if "websockets.connect" in line:
        print(f"Line {idx+1}: {line.strip()}")
        # print 5 lines before and after
        for i in range(max(0, idx-5), min(len(lines), idx+6)):
            print(f"  {i+1}: {lines[i]}", end="")
        print("-" * 40)
