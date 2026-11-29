#!/usr/bin/env python3
"""Upload every site file to the ciago-os-assets KV namespace by calling the
Cloudflare REST API directly, one PUT per key, verifying each response.

This replaces `wrangler kv bulk put` in the pipeline. The bulk command
failed twice (runs 2 and 3, 2026-11-29): it reported success but the
values never landed — run 2 wrote only the Gojo video chunks 0-4, run 3
wrote nothing at all, and the live site stayed on the old code. Per-key
PUTs are the method the old deploy scripts used and they always landed,
and a failed PUT here fails the step loudly instead of silently
half-applying.

Usage (in the workflow, with the repo secrets as env vars):
  python3 scripts/kv_upload.py [--dry-run]
Env: CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID.
"""
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_kv_bulk import build_entries

NS = "b8172a8d07914c228da364614aa666d2"
API = "https://api.cloudflare.com/client/v4"


def put_value(token, account, key, value):
    url = (f"{API}/accounts/{account}/storage/kv/namespaces/{NS}/values/"
           f"{urllib.parse.quote(key, safe='')}")
    req = urllib.request.Request(url, data=value.encode(), method="PUT")
    req.add_header("Authorization", f"Bearer {token}")
    req.add_header("Content-Type", "text/plain")
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            payload = json.loads(resp.read().decode())
    except urllib.error.HTTPError as e:
        return False, f"HTTP {e.code}: {e.read().decode(errors='replace')[:300]}"
    if payload.get("success"):
        return True, ""
    return False, json.dumps(payload.get("errors", []))[:300]


def main():
    dry_run = "--dry-run" in sys.argv
    token = os.environ.get("CLOUDFLARE_API_TOKEN", "")
    account = os.environ.get("CLOUDFLARE_ACCOUNT_ID", "")
    if not dry_run and (not token or not account):
        raise SystemExit("kv_upload: CLOUDFLARE_API_TOKEN and "
                         "CLOUDFLARE_ACCOUNT_ID must be set")
    entries = build_entries()
    print(f"kv_upload: {len(entries)} keys to upload"
          + (" (dry run)" if dry_run else ""))
    for i, e in enumerate(entries, 1):
        if dry_run:
            continue
        ok, err = put_value(token, account, e["key"], e["value"])
        if not ok:
            raise SystemExit(f"kv_upload: PUT {e['key']} failed: {err}")
        if i % 25 == 0 or i == len(entries):
            print(f"  {i}/{len(entries)} uploaded")
    print(f"kv_upload: done, {len(entries)} keys"
          + (" (dry run, nothing uploaded)" if dry_run else " uploaded and verified"))


if __name__ == "__main__":
    main()
