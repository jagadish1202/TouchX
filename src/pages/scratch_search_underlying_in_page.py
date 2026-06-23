with open("TradingTerminalPage.jsx", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Find all occurrences of underlying
for i, line in enumerate(lines):
    if "underlying" in line.lower():
        print(f"Line {i+1}: {line.strip()}")
