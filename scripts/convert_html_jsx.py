import re
import os

def html_to_jsx(html_str):
    # Change class to className
    jsx_str = html_str.replace('class="', 'className="')
    # Change viewbox to viewBox
    jsx_str = jsx_str.replace('viewbox=', 'viewBox=')
    # Convert SVG stroke attributes
    jsx_str = jsx_str.replace('stroke-width=', 'strokeWidth=')
    jsx_str = jsx_str.replace('stroke-dasharray=', 'strokeDasharray=')
    jsx_str = jsx_str.replace('stroke-dashoffset=', 'strokeDashoffset=')
    jsx_str = jsx_str.replace('stroke-linecap=', 'strokeLinecap=')
    # Close img tags
    jsx_str = re.sub(r'(<img[^>]+)(?<!/)>', r'\1 />', jsx_str)
    
    # Replace inline styles. Example: style="font-variation-settings: 'FILL' 1;" 
    # to style={{ fontVariationSettings: "'FILL' 1" }}
    def style_replacer(match):
        style_str = match.group(1)
        styles = style_str.split(';')
        jsx_styles = []
        for style in styles:
            if not style.strip():
                continue
            key, val = style.split(':', 1)
            key = key.strip()
            val = val.strip()
            # camelCase the key
            parts = key.split('-')
            camel_key = parts[0] + ''.join(p.capitalize() for p in parts[1:])
            # Enclose val in quotes if not already
            if not (val.startswith("'") and val.endswith("'")) and not (val.startswith('"') and val.endswith('"')):
                val = f"'{val}'"
            jsx_styles.append(f"{camel_key}: {val}")
        return f"style={{{{ {', '.join(jsx_styles)} }}}}"
    
    jsx_str = re.sub(r'style="([^"]+)"', style_replacer, jsx_str)
    
    return jsx_str

with open('stitch-preview/لوحة_الطالب_-_مُعِين_(محدث).html', 'r', encoding='utf-8') as f:
    html = f.read()

# Extract <main>...</main>
match = re.search(r'<main[^>]*>([\s\S]*?)</main>', html, re.IGNORECASE)
if match:
    main_content = match.group(0)
    jsx_content = html_to_jsx(main_content)
    
    os.makedirs('scratch', exist_ok=True)
    with open('scratch/new_student_main.jsx', 'w', encoding='utf-8') as out:
        out.write(jsx_content)
    print("JSX created at scratch/new_student_main.jsx")
else:
    print("No <main> tag found")
