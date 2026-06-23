with open("../src/pages/TradingTerminalPage.jsx", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Find OptionChain renders
for i, line in enumerate(lines):
    if "<OptionChain" in line:
        print(f"Line {i+1}: {line.strip()}")
