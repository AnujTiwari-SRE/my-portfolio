#!/usr/bin/env python3
"""Upload the 2 Step 3 video wallpapers + their poster frames to the
ciago-os-assets KV namespace as base64 chunks (same format the worker
serves .webm/.jpg files in).

Uses put_chunked() from deploy.py (per-chunk PUTs — the bulk single-call
upload failed with "Argument list too long" for the v23 wallpapers).
Run ONLY at the final deploy; verifies nothing itself — verify afterwards
with curl sha256 vs local.
"""
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from deploy import put_chunked  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent

FILES = [
    "bg-video-rain.webm",
    "bg-video-rain.jpg",
    "bg-video-neon.webm",
    "bg-video-neon.jpg",
    "bg-video-gojo.webm",
    "bg-video-gojo.jpg",
    "bg-video-breach.webm",
    "bg-video-breach.jpg",
]


def main():
    for name in FILES:
        key = "assets/" + name
        data = (ROOT / "public" / "assets" / name).read_bytes()
        print(f"uploading {key} ({len(data)} bytes)", flush=True)
        put_chunked(key, data)
    print("VIDEOS UPLOADED")


if __name__ == "__main__":
    main()
