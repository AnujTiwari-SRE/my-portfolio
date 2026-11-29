#!/usr/bin/env python3
"""Upload only js/app.js (base64 chunks) to the ciago-os KV namespace.

Used when index.html and css/styles.css are already live and current but
the js chunks are stale — e.g. when a full deploy.py run dies on the slow
css PUT (300s subprocess timeout) before reaching the js step. The css PUT
usually lands server-side despite the timeout; judge everything by live
hash afterwards, never by this script's output.
Run: python3 scripts/upload-js-only.py
"""
import pathlib, sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from deploy import ROOT, put_chunked

if __name__ == "__main__":
    print("PUT js/app.js as base64 chunks", flush=True)
    put_chunked("js/app.js", (ROOT / "js/app.js").read_bytes())
    print("JS UPLOADED", flush=True)
