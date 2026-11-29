#!/usr/bin/env python3
"""Upload the Ciago OS logo PNG to the ciago-os KV namespace (chunked).

Run: python3 scripts/upload-logo.py
Judge by live hash afterwards, never by this script's output.
"""
import pathlib, sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from deploy import ROOT, put_chunked

if __name__ == "__main__":
    print("PUT icons/ciago-os-logo.png as base64 chunks", flush=True)
    put_chunked("icons/ciago-os-logo.png", (ROOT / "public/icons/ciago-os-logo.png").read_bytes())
    print("LOGO UPLOADED", flush=True)
