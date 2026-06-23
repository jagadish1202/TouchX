with open("../src/pages/TradingTerminalPage.jsx", "r", encoding="utf-8") as f:
    lines = f.readlines()
    
# Print lines 205 to 240
for i in range(204, 239):
    if i < len(lines):
        print(f"{i+1}: {lines[i].strip()}")
