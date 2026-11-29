#!/usr/bin/env python3
"""Deploy only scripts/kv-worker.js to Cloudflare (worker ciago-os, ASSETS
KV binding). Use after scripts/deploy.py if the worker step was skipped by
a timeout, or when only the worker changed.
Run: python3 scripts/deploy-worker.py
"""
import json, pathlib, subprocess

NS = "b8172a8d07914c228da364614aa666d2"
ROOT = pathlib.Path("/home/hatch/workspace/ciago-os-portfolio")
CLI = "/opt/hatch/bin/cloudflare"

worker = (ROOT / "scripts/kv-worker.js").read_text()
print(f"DEPLOY worker ({len(worker)} bytes)", flush=True)
code = ("async () => { const code = " + json.dumps(worker) +
        "; const metadata = {main_module: 'kv-worker.js', bindings: "
        "[{type: 'kv_namespace', name: 'ASSETS', namespace_id: '" + NS + "'}]}; "
        "const form = new FormData(); "
        "form.append('metadata', new Blob([JSON.stringify(metadata)], {type: 'application/json'})); "
        "form.append('kv-worker.js', new Blob([code], {type: 'application/javascript+module'}), 'kv-worker.js'); "
        "return cloudflare.request({method: 'PUT', path: `/accounts/${accountId}/workers/scripts/ciago-os`, body: form}); }")
r = subprocess.run([CLI, "execute", "--arguments-json", json.dumps({"code": code})],
                   capture_output=True, text=True, timeout=300)
print(r.stdout[:300].replace("\n", " "), flush=True)
print("STDERR", r.stderr[:300], flush=True)
print("DONE", flush=True)
