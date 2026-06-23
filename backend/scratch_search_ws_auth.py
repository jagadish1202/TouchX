with open("app/api/v1/ws/helpers.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Find all occurrences of get_user_from_token
for i, line in enumerate(lines):
    if "def get_user_from_token" in line.lower() or "get_user_from_token" in line.lower():
        # print 30 lines
        for j in range(i, i+30):
            if j < len(lines):
                print(f"{j+1}: {lines[j].strip()}")
        break
