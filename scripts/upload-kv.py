#!/usr/bin/env python3
"""Upload Ciago OS static files to Cloudflare KV (namespace ciago-os-assets)
then deploy the tiny KV-backed Worker. Each CLI call is one file (<128KB arg).
Run: python3 scripts/upload-kv.py
"""
import base64, json, pathlib, subprocess, sys

NS = "b8172a8d07914c228da364614aa666d2"
ROOT = pathlib.Path("/home/hatch/workspace/ciago-os-portfolio")
CLI = "/opt/hatch/bin/cloudflare"

FILES = [
    "index.html", "README.md",
    "css/styles.css", "js/app.js",
    "data/company.json", "data/education.json", "data/experience.json",
    "data/opensource.json", "data/profile.json", "data/projects.json",
    "data/skills.json", "data/socials.json", "data/system.json", "data/README.md",
    "projects/campus-meet.md", "projects/contribution-city.md",
    "projects/covestack-cloud.md", "projects/elitesand.md",
    "projects/linux-perf-doctor.md", "projects/local-ci.md",
    "projects/shopping-app.md", "projects/skills.md",
]

def cf(code):
    r = subprocess.run([CLI, "execute", "--arguments-json", json.dumps({"code": code})],
                       capture_output=True, text=True, timeout=300)
    ok = r.returncode == 0 and '"success": true' in r.stdout
    print(("OK " if ok else "FAIL ") + r.stdout[:300].replace("\n", " "), flush=True)
    if not ok:
        print("STDERR", r.stderr[:500], flush=True)
    return ok

def put(key, content, ctype="text/plain"):
    code = ("async () => { return cloudflare.request({method: 'PUT', "
            "path: `/accounts/${accountId}/storage/kv/namespaces/" + NS + "/values/" + key + "`, "
            "body: " + json.dumps(content) + ", contentType: '" + ctype + "'}); }")
    return cf(code)

def delete_key(key):
    code = ("async () => { return cloudflare.request({method: 'DELETE', "
            "path: `/accounts/${accountId}/storage/kv/namespaces/" + NS + "/values/" + key + "`}); }")
    return cf(code)

def put_chunked(key, raw_bytes):
    # js/app.js is now 133KB — over the 128KB per-arg limit as one value.
    # Store it as base64 chunks (key:0, key:1, ...); the worker's generic
    # branch reassembles chunks when no single value exists for the key.
    b64 = base64.b64encode(raw_bytes).decode()
    CHUNK = 60_000
    for i in range(0, len(b64), CHUNK):
        put(key + ":%d" % (i // CHUNK), b64[i:i + CHUNK])
    delete_key(key)  # a stale single value would shadow the chunks

def main():
    for rel in FILES:
        if rel == "js/app.js":
            print("PUT js/app.js as base64 chunks", flush=True)
            put_chunked("js/app.js", (ROOT / rel).read_bytes())
            continue
        content = (ROOT / rel).read_text()
        print(f"PUT {rel} ({len(content)} bytes)", flush=True)
        put(rel, content)
    # PDF as two base64 chunks (each < 128KB arg)
    pdf = (ROOT / "public/Anuj_Resume.pdf").read_bytes()
    b64 = base64.b64encode(pdf).decode()
    print(f"PUT public/Anuj_Resume.pdf ({len(pdf)} bytes -> {len(b64)} b64)", flush=True)
    half = (len(b64) + 1) // 2
    put("public/Anuj_Resume.pdf:0", b64[:half])
    put("public/Anuj_Resume.pdf:1", b64[half:])
    # Deploy worker
    worker = (ROOT / "scripts/kv-worker.js").read_text()
    print(f"DEPLOY worker ({len(worker)} bytes)", flush=True)
    code = ("async () => { const code = " + json.dumps(worker) +
            "; const metadata = {main_module: 'kv-worker.js', bindings: "
            "[{type: 'kv_namespace', name: 'ASSETS', namespace_id: '" + NS + "'}]}; "
            "const form = new FormData(); "
            "form.append('metadata', new Blob([JSON.stringify(metadata)], {type: 'application/json'})); "
            "form.append('kv-worker.js', new Blob([code], {type: 'application/javascript+module'}), 'kv-worker.js'); "
            "return cloudflare.request({method: 'PUT', path: `/accounts/${accountId}/workers/scripts/ciago-os`, body: form}); }")
    cf(code)
    print("DONE", flush=True)

if __name__ == "__main__":
    main()
