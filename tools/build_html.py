"""Build docs/SIGIL_SYSTEM.html (single self-contained page, figures inlined) from the markdown."""
import os
import re

import markdown

ROOT = os.path.join(os.path.dirname(__file__), "..", "docs")
src = open(os.path.join(ROOT, "SIGIL_SYSTEM.md"), encoding="utf-8").read()

html = markdown.markdown(src, extensions=["tables", "fenced_code", "toc", "sane_lists"])


def inline(m):
    alt, path = m.group(1), m.group(2)
    svg = open(os.path.join(ROOT, path), encoding="utf-8").read()
    svg = re.sub(r'width="\d+" height="\d+"', 'preserveAspectRatio="xMidYMid meet"', svg, count=1)
    cls = ' class="ex"' if os.path.basename(path).startswith("ex_") else ""
    return f'<figure{cls}>{svg}<figcaption>{alt}</figcaption></figure>'


html = re.sub(r'<p><img alt="([^"]*)" src="([^"]+\.svg)" ?/?></p>', inline, html)

CSS = """
:root{--ink:#2a2119;--soft:#6b5d4f;--paper:#f6eedb;--paper2:#efe4c9;--rule:#c9b48a;--accent:#d4532a}
*{box-sizing:border-box}
body{margin:0;background:#e9dfc7;color:var(--ink);font:17px/1.6 Georgia,'Iowan Old Style','Palatino Linotype',serif}
main{max-width:1060px;margin:0 auto;background:var(--paper);padding:56px 64px 96px;box-shadow:0 0 40px rgba(60,40,10,.12)}
h1{font-size:46px;line-height:1.1;margin:0 0 4px;letter-spacing:.5px}
h1+h3{margin-top:0;font-weight:normal;font-style:italic;color:var(--soft);font-size:22px}
h2{font-size:30px;margin:64px 0 12px;padding-top:18px;border-top:1px solid var(--rule)}
h3{font-size:21px;margin:36px 0 8px}
a{color:#8a3a18}
blockquote{margin:16px 0;padding:10px 18px;background:var(--paper2);border-left:3px solid var(--rule);color:var(--ink)}
blockquote p{margin:6px 0}
table{border-collapse:collapse;width:100%;margin:16px 0 22px;font-size:14.5px;line-height:1.45}
th{text-align:left;background:var(--paper2);border-bottom:2px solid var(--rule);padding:7px 9px;font-family:'Helvetica Neue',Arial,sans-serif;font-size:13px;letter-spacing:.2px}
td{border-bottom:1px solid #e2d4b4;padding:7px 9px;vertical-align:top}
tr:hover td{background:rgba(201,180,138,.12)}
code{font-family:Menlo,Consolas,monospace;font-size:.86em;background:var(--paper2);padding:1px 4px;border-radius:3px}
pre{background:#2a2119;color:#f3e7cc;padding:16px 18px;border-radius:8px;overflow:auto;font-size:13px;line-height:1.5}
pre code{background:none;color:inherit;padding:0}
figure{margin:22px -20px 26px;text-align:center}
figure svg{width:100%;height:auto;display:block;border-radius:8px}
figcaption{font-size:13.5px;color:var(--soft);font-style:italic;margin-top:6px;padding:0 24px}
hr{display:none}
figure.ex{float:right;width:300px;margin:0 0 14px 28px}
figure.ex figcaption{padding:0 4px;font-size:12.5px}
h2,h3,h4{clear:both}
h4{font-size:18px;margin:28px 0 6px}
@media (max-width:800px){figure.ex{float:none;width:70%;margin:12px auto}}
.toc-note{color:var(--soft)}
@media (max-width:800px){main{padding:28px 18px}figure{margin:16px -8px}h1{font-size:34px}table{font-size:13px;display:block;overflow-x:auto}}
"""

page = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>The Architect's Grammar — a sigil drawing system</title>
<style>{CSS}</style></head>
<body><main>
{html}
</main></body></html>"""

open(os.path.join(ROOT, "SIGIL_SYSTEM.html"), "w", encoding="utf-8").write(page)
print("wrote docs/SIGIL_SYSTEM.html", len(page) // 1024, "KB")
