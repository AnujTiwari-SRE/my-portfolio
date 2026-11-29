#!/usr/bin/env python3
"""Upload the 5 v23 wallpaper JPEGs to the ciago-os-assets KV namespace as
base64 chunks (same format the worker serves .jpg files in).

One cloudflare CLI call per image (all of that image's chunks in one
execute) instead of one call per chunk, to keep the approval count down.
Verifies nothing itself — verify afterwards with curl sha256 vs local.
On a bulk failure for an image, falls back to the proven per-chunk
put_chunked() from deploy.py.
"""
import base64
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from deploy import NS, cf, put_chunked  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
CHUNK = 60_000

IMAGES = [
    "bg-assassin.jpg",
    "bg-hacker.jpg",
    "bg-anime.jpg",
    "bg-skull.jpg",
    "bg-mystic.jpg",
]


def put_bulk(key, raw_bytes):
    """All chunks of one file in a single cloudflare execute call."""
    b64 = base64.b64encode(raw_bytes).decode()
    parts = [(f"{key}:{i // CHUNK}", b64[i:i + CHUNK])
             for i in range(0, len(b64), CHUNK)]
    items = ", ".join(
        "[" + json.dumps(k) + ", " + json.dumps(v) + "]" for k, v in parts)
    code = (
        "async () => { const items = [" + items + "]; let last = null; "
        "for (const [k, v] of items) { "
        "last = await cloudflare.request({method: 'PUT', "
        "path: `/accounts/${accountId}/storage/kv/namespaces/" + NS + "/values/` + k, "
        "body: v}); "
        "if (!last.success) return last; } return last; }"
    )
    return cf(code)


def main():
    for name in IMAGES:
        key = "assets/" + name
        data = (ROOT / "public" / "assets" / name).read_bytes()
        print(f"uploading {key} ({len(data)} bytes)", flush=True)
        put_chunked(key, data)
    print("WALLPAPERS UPLOADED")


if __name__ == "__main__":
    main()
