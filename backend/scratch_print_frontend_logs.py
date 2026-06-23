with open("../frontend.log", "r", encoding="utf-8", errors="ignore") as f:
    lines = f.readlines()
    
# Print the last 100 lines
for l in lines[-100:]:
    print(l.strip())
