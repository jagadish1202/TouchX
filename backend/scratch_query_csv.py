import csv
import os

def main():
    csv_path = "c:/Projects/Touchx-React-Main/backend/data/api-scrip-master.csv"
    if not os.path.exists(csv_path):
        print("CSV does not exist")
        return
    
    with open(csv_path, mode="r", encoding="utf-8", errors="ignore") as f:
        reader = csv.reader(f)
        headers = next(reader)
        print("Headers:", headers)
        
        target_ids = {"57342", "63941"}
        for row in reader:
            if not row:
                continue
            if row[0] in target_ids:
                print(row)

if __name__ == "__main__":
    main()
