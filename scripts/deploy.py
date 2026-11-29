#!/usr/bin/env python3
"""Lean deploy for Ciago OS: uploads only the files that change every
release (index.html, css/styles.css, js/app.js as base64 chunks) and
deploys scripts/kv-worker.js with the ASSETS KV binding.

Durable replacement for the /tmp/upload-*.py helpers (those are wiped on
VM restart). Run: python3 scripts/deploy.py
Verify afterwards with live curl sha256 vs local sha256 — judge deploys
by the hashes, never by this script's output. After any KV write, wait
~2 minutes before verifying (KV is eventually consistent).
"""
import base64, json, pathlib, subprocess

NS = "b8172a8d07914c228da364614aa666d2"
ROOT = pathlib.Path("/home/hatch/workspace/ciago-os-portfolio")
CLI = "/opt/hatch/bin/cloudflare"

def cf(code):
    r = subprocess.run([CLI, "execute", "--arguments-json", json.dumps({"code": code})],
                       capture_output=True, text=True, timeout=300)
    # The CLI wraps the API JSON inside a text field, so "success" arrives
    # escaped as \"success\": true — accept either form (the old check
    # false-negatived every KV PUT even though it succeeded).
    ok = r.returncode == 0 and ('"success": true' in r.stdout or '\\"success\\": true' in r.stdout)
    print(("OK " if ok else "FAIL ") + r.stdout[:200].replace("\n", " "), flush=True)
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
    b64 = base64.b64encode(raw_bytes).decode()
    CHUNK = 60_000
    n = 0
    for i in range(0, len(b64), CHUNK):
        put(key + ":%d" % (i // CHUNK), b64[i:i + CHUNK])
        n += 1
    print(f"  {key}: {n} chunks", flush=True)
    delete_key(key)  # a stale single value would shadow the chunks

def main():
    import sys
    no_worker = "--no-worker" in sys.argv
    print("PUT index.html", flush=True)
    put("index.html", (ROOT / "index.html").read_text())
    print("PUT css/styles.css", flush=True)
    put("css/styles.css", (ROOT / "css/styles.css").read_text())
    print("PUT js/app.js as base64 chunks", flush=True)
    put_chunked("js/app.js", (ROOT / "js/app.js").read_bytes())
    if no_worker:
        print("DONE (worker skipped)", flush=True)
        return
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
