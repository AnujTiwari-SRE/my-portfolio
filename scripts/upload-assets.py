#!/usr/bin/env python3
"""Upload Adwaita icons (single KV keys) and subsetted fonts (base64 chunks) to the ciago-os-assets KV namespace."""
import base64, json, pathlib, subprocess, sys

NS = "b8172a8d07914c228da364614aa666d2"
ROOT = pathlib.Path("/home/hatch/workspace/ciago-os-portfolio")
CLI = "/opt/hatch/bin/cloudflare"
CHUNK = 60_000  # base64 chars per chunk; keeps the --arguments-json arg under the 128KB limit

def put(key, value):
    pairs = [{"key": key, "value": value}]
    code = ("async () => { return cloudflare.request({method: 'PUT', "
            "path: `/accounts/${accountId}/storage/kv/namespaces/" + NS + "/bulk`, "
            "body: " + json.dumps(pairs) + "}); }")
    r = subprocess.run([CLI, "execute", "--arguments-json", json.dumps({"code": code})],
                       capture_output=True, text=True, timeout=300)
    ok = '"success": true' in r.stdout or '"successful_key_count": 1' in r.stdout
    print(("OK " if ok else "FAIL ") + key, flush=True)
    return ok

all_ok = True
# 1. App icons + folder/doc/avatar as single keys
icons = sorted((ROOT / "public/icons/adwaita").glob("org.gnome.*.svg"))
icons += [ROOT / "public/icons/adwaita/folder.svg",
          ROOT / "public/icons/adwaita/x-office-document.svg",
          ROOT / "public/icons/adwaita/avatar-default.svg"]
for f in icons:
    all_ok &= put("icons/adwaita/" + f.name, f.read_text())
# 2. Fonts as base64 chunks
for f in sorted((ROOT / "public/fonts").glob("*.ttf")):
    b64 = base64.b64encode(f.read_bytes()).decode()
    chunks = [b64[i:i+CHUNK] for i in range(0, len(b64), CHUNK)]
    for i, c in enumerate(chunks):
        all_ok &= put("fonts/%s:%d" % (f.name, i), c)
print("ALL OK" if all_ok else "SOME FAILED")
sys.exit(0 if all_ok else 1)
