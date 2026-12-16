#!/usr/bin/env python3
"""Render effect contact sheets in headless Chrome (SDS §24.9).

    python3 tools/fx_frames.py scenarios.json out.jpg

scenarios.json is a list of { name, casts: [{ spec, at, x, y }], shots: [seconds] } (see
demo/tests/fx_frames.html). Prints the laws each scenario set off."""
import base64, http.server, json, re, subprocess, sys, threading, urllib.parse, functools, os

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "demo")
scen, out = sys.argv[1], sys.argv[2]
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=root)
handler.log_message = lambda *a: None
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{srv.server_port}/tests/fx_frames.html#" + urllib.parse.quote(open(scen).read())
chrome = os.environ.get("CHROME", "google-chrome")
dom = subprocess.run([chrome, "--headless=new", "--no-sandbox", "--disable-gpu-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
                      "--virtual-time-budget=120000", "--run-all-compositor-stages-before-draw", "--dump-dom", url],
                     capture_output=True, text=True, timeout=600).stdout
srv.shutdown()
m = re.search(r'id="sheet" src="data:image/jpeg;base64,([^"]+)"', dom)
if not m: sys.exit("no sheet rendered:\n" + dom[:2000])
open(out, "wb").write(base64.b64decode(m.group(1)))
laws = re.search(r'<pre id="laws">(.*?)</pre>', dom, re.S)
if laws:
    import html
    for s, f in zip(json.load(open(scen)), json.loads(html.unescape(laws.group(1)))): print(f"{s['name']}: {f['laws']}")
