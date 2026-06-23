with open("app/services/feed_handler_service.py", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Print lines 90 to 125
for i in range(89, 124):
    if i < len(lines):
        print(f"{i+1}: {lines[i].strip()}")
