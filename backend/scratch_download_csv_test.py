import httpx
import csv

def main():
    url = "https://images.dhan.co/api-data/api-scrip-master.csv"
    print("Downloading stream from", url)
    target_ids = {"57342", "63941"}
    
    with httpx.stream("GET", url) as r:
        lines = r.iter_lines()
        reader = csv.reader(lines)
        headers = next(reader)
        
        found = 0
        for row in reader:
            if not row or len(row) <= 15:
                continue
            if row[2] in target_ids:
                print("Found target row:", {headers[i]: row[i] for i in range(len(headers))})
                found += 1
                if found == len(target_ids):
                    break

if __name__ == "__main__":
    main()
