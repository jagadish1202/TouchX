with open("../src/services/TickEngine.js", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Find all occurrences of SET_SYMBOLS and updateSymbols
for i, line in enumerate(lines):
    if "set_symbols" in line.lower() or "updatesymbols" in line.lower():
        print(f"Line {i+1}: {line.strip()}")
