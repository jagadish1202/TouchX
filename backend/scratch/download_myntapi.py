import urllib.request
import json
import tarfile
import zipfile
import io
import os

def main():
    package_name = "myntapi"
    pypi_url = f"https://pypi.org/pypi/{package_name}/json"
    
    print(f"Fetching metadata for {package_name} from PyPI...")
    try:
        with urllib.request.urlopen(pypi_url) as response:
            metadata = json.loads(response.read().decode())
    except Exception as e:
        print(f"Failed to fetch package metadata: {e}")
        return

    # Get the latest release URLs
    latest_version = metadata["info"]["version"]
    print(f"Latest version: {latest_version}")
    
    urls = metadata["releases"][latest_version]
    download_url = None
    file_type = None
    
    for url_info in urls:
        if url_info["filename"].endswith(".tar.gz"):
            download_url = url_info["url"]
            file_type = "tar.gz"
            break
        elif url_info["filename"].endswith(".whl") or url_info["filename"].endswith(".zip"):
            download_url = url_info["url"]
            file_type = "zip"
            break
            
    if not download_url:
        print("No suitable download URL found.")
        return
        
    print(f"Downloading package from {download_url}...")
    try:
        with urllib.request.urlopen(download_url) as response:
            package_data = response.read()
    except Exception as e:
        print(f"Failed to download package: {e}")
        return

    print("Extracting files...")
    if file_type == "tar.gz":
        with tarfile.open(fileobj=io.BytesIO(package_data), mode="r:gz") as tar:
            for member in tar.getmembers():
                if "app_oauth.py" in member.name or "mynt.py" in member.name or "main.py" in member.name or "__init__.py" in member.name:
                    print(f"\n--- File: {member.name} ---")
                    f = tar.extractfile(member)
                    if f:
                        print(f.read().decode(errors="ignore"))
    else:
        with zipfile.ZipFile(io.BytesIO(package_data)) as z:
            for name in z.namelist():
                if "app_oauth.py" in name or "mynt.py" in name or "main.py" in name or "__init__.py" in name:
                    print(f"\n--- File: {name} ---")
                    with z.open(name) as f:
                        print(f.read().decode(errors="ignore"))

if __name__ == "__main__":
    main()
