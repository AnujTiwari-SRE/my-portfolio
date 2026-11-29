#!/usr/bin/env python3
"""One-off upload of the user's avatar photo to the ciago-os-assets KV
namespace, as base64 chunks (same format the worker serves .jpg files in).
Run once; the file stays in the repo for future full deploys.
"""
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from deploy import put_chunked  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
key = "icons/adwaita/avatar-anuj.jpg"
data = (ROOT / "public" / key).read_bytes()
print(f"uploading {key} ({len(data)} bytes)")
put_chunked(key, data)
print("AVATAR UPLOADED")
