import glob
import os
import re

preview_dir = r"c:\Users\abdal_03\OneDrive\Documents\TRYING STUFF\tester\quran-platform\stitch-preview"
login_files = glob.glob(os.path.join(preview_dir, "*تسجيل_الدخول*.html"))

colored_src = "https://lh3.googleusercontent.com/aida-public/AB6AXuD8DNwukYUo6MkWoVyxOn-Va_c8XwkPhVTXzuY83mdGvxMoLy140fxjKZZGyCchBhTCpEUYdWMYxNqGIMbC5f6GeuOrbk2vcVbipxJBU_z3TDa_WLVGKVoxBafJw89JHjURRINmehG3nXq7LavMbhIHWTX1fs-nffUemfLrzlEd7nKkdlLTl3zVXXhYPMCbV9ygUQRiX3xhr6nMK2nwvGTAv0oHLYvfdoAgcY6noyL9qgkieL0YZPt_ulqQus4tx_1a-E-LkxEhJBG3"

new_img_tag = f'<img alt="Mueen Logo" class="w-full h-full object-contain relative z-10" src="{colored_src}"/>'

# Regex to find <img alt="Mueen Logo" ... />
pattern = re.compile(r'<img[^>]*alt="Mueen Logo"[^>]*/>')

for file in login_files:
    with open(file, 'r', encoding='utf-8') as f:
        content = f.read()
    
    # Replace the matched img tag with the new one
    new_content = pattern.sub(new_img_tag, content)
    
    with open(file, 'w', encoding='utf-8') as f:
        f.write(new_content)
    
    print(f"Updated {os.path.basename(file)}")

print("All login logos updated.")
