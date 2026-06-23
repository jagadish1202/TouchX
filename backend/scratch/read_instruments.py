import json
import os

data_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "app", "data", "angelone-instruments.json")
print("Reading file:", data_path)
print("File exists:", os.path.exists(data_path))

if os.path.exists(data_path):
    with open(data_path, "r", encoding="utf-8", errors="ignore") as f:
        data = json.load(f)
    print("Total items:", len(data))
    
    option_types = set()
    options = []
    for item in data:
        inst_type = item.get("instrumenttype")
        symbol = item.get("symbol", "")
        if inst_type:
            option_types.add(inst_type)
        if inst_type in ("OPTIDX", "OPTSTK") or symbol.endswith("CE") or symbol.endswith("PE"):
            options.append(item)
            if len(options) <= 5:
                print("Found Option Contract:", item)
                
    print("Found option types in JSON:", option_types)
    print("Total option contracts found:", len(options))
