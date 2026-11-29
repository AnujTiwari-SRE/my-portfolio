#!/usr/bin/env python3
"""Resume KV upload for Ciago OS using bulk writes (one approval per batch).
Already in KV (checked 2026-11-28): index.html, README.md, css/styles.css,
js/app.js, data/company.json, data/education.json, data/experience.json,
data/opensource.json, data/system.json.
"""
import base64, json, pathlib, subprocess, sys

NS = "b8172a8d07914c228da364614aa666d2"
ROOT = pathlib.Path("/home/hatch/workspace/ciago-os-portfolio")
CLI = "/opt/hatch/bin/cloudflare"

MISSING_TEXT = [
    "data/profile.json", "data/projects.json", "data/skills.json",
    "data/socials.json", "data/README.md",
    "projects/campus-meet.md", "projects/contribution-city.md",
    "projects/covestack-cloud.md", "projects/elitesand.md",
    "projects/linux-perf-doctor.md", "projects/local-ci.md",
    "projects/shopping-app.md", "projects/skills.md",
]

def cf(code):
    r = subprocess.run([CLI, "execute", "--arguments-json", json.dumps({"code": code})],
                       capture_output=True, text=True, timeout=300)
    ok = r.returncode == 0 and '"success": true' in r.stdout
    print(("OK " if ok else "FAIL ") + r.stdout[:500].replace("\n", " "), flush=True)
    if not ok:
        print("STDERR", r.stderr[:500], flush=True)
    return ok

def main():
    pairs = [{"key": rel, "value": (ROOT / rel).read_text()} for rel in MISSING_TEXT]
    print(f"BULK text {len(pairs)} files, {sum(len(p['value']) for p in pairs)} bytes", flush=True)
    code = ("async () => { return cloudflare.request({method: 'PUT', "
            "path: `/accounts/${accountId}/storage/kv/namespaces/" + NS + "/bulk`, "
            "body: " + json.dumps(pairs) + "}); }")
    cf(code)
    pdf = (ROOT / "public/Anuj_Resume.pdf").read_bytes()
    b64 = base64.b64encode(pdf).decode()
    half = (len(b64) + 1) // 2
    for i, chunk in enumerate([b64[:half], b64[half:]]):
        print(f"BULK pdf chunk {i} ({len(chunk)} chars)", flush=True)
        code = ("async () => { return cloudflare.request({method: 'PUT', "
                "path: `/accounts/${accountId}/storage/kv/namespaces/" + NS + "/bulk`, "
                "body: " + json.dumps([{"key": f"public/Anuj_Resume.pdf:{i}", "value": chunk}]) + "}); }")
        cf(code)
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
