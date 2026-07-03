import json
import urllib.request
import os

output_file = r"C:\Users\abdal_03\.gemini\antigravity-ide\brain\70f087da-bf0b-4f7b-8931-e55bf40b5fef\.system_generated\steps\263\output.txt"
preview_dir = r"C:\Users\abdal_03\OneDrive\Documents\TRYING STUFF\tester\quran-platform\stitch-preview"

os.makedirs(preview_dir, exist_ok=True)

with open(output_file, 'r', encoding='utf-8') as f:
    data = json.load(f)

screens = data.get('screens', [])
index_html_links = []

for idx, screen in enumerate(screens):
    title = screen.get('title', f"screen_{idx}").replace('/', '_').replace('\\', '_').replace(' ', '_').replace(':', '_')
    html_code = screen.get('htmlCode', {})
    download_url = html_code.get('downloadUrl')
    
    if download_url:
        file_path = os.path.join(preview_dir, f"{title}.html")
        print(f"Downloading {title}.html...")
        try:
            req = urllib.request.Request(download_url, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(req) as response:
                content = response.read()
                with open(file_path, 'wb') as out_file:
                    out_file.write(content)
            index_html_links.append(f"<li><a href='{title}.html'>{title}</a></li>")
        except Exception as e:
            print(f"Failed to download {title}: {e}")

# Create an index.html file with links to all screens
index_path = os.path.join(preview_dir, 'index.html')
with open(index_path, 'w', encoding='utf-8') as f:
    f.write("<!DOCTYPE html><html><head><meta charset='utf-8'><title>Mueen App Screens</title></head><body><h1>Mueen App Screens (Stitch)</h1><ul>")
    f.write("\n".join(index_html_links))
    f.write("</ul></body></html>")

print("Finished downloading screens.")
