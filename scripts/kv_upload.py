#!/usr/bin/env python3
"""Upload site files to the ciago-os-assets KV namespace by calling the
Cloudflare REST API directly, one PUT per key, verifying each response.

This replaces `wrangler kv bulk put` in the pipeline. The bulk command
failed twice (runs 2 and 3, 2026-11-29): it reported success but the
values never landed — run 2 wrote only the Gojo video chunks 0-4, run 3
wrote nothing at all, and the live site stayed on the old code. Per-key
PUTs are the method the old deploy scripts used and they always landed,
and a failed PUT here fails the step loudly instead of silently
half-applying.

INCREMENTAL (2026-11-30): the pipeline used to re-upload ALL 327 keys
on every push, and on 2026-11-30 the account hit Cloudflare's free-tier
limit of 1,000 KV puts/day (429 errors until the daily reset at 00:00
UTC). So this script now only uploads the keys whose content differs
from what the live site already serves: it fetches each file from the
live site over plain HTTP (no KV API reads, no token needed for the
diff) and compares bytes. A deploy that only touches js/css/index is
~7 PUTs; a video re-encode is ~200. Use --full to force a complete
re-upload (e.g. after a KV namespace problem).

Run 7 (2026-11-29) also showed the uploader must not die on the first
failed PUT: it now retries each PUT up to 3 times with exponential
backoff, a 120s timeout, and a 0.15s pause between PUTs to stay under
the write rate limit.

Usage (in the workflow, with the repo secrets as env vars):
  python3 scripts/kv_upload.py [--dry-run] [--full] [--live-url URL]
Env: CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID.
"""
import base64
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_kv_bulk import build_entries

NS = "b8172a8d07914c228da364614aa666d2"
API = "https://api.cloudflare.com/client/v4"
LIVE_URL = "https://ciago-os.anuj-7af.workers.dev"

# Retry / throttle (run 7, 2026-11-29): a transient API/network error on
# the very first PUT used to kill the whole deploy.
MAX_ATTEMPTS = 3
BACKOFF = (2, 5, 10)  # seconds before retry 1, 2, 3
PUT_TIMEOUT = 120
THROTTLE = 0.15  # seconds between PUTs
FETCH_TIMEOUT = 30


def put_value(token, account, key, value):
    url = (f"{API}/accounts/{account}/storage/kv/namespaces/{NS}/values/"
           f"{urllib.parse.quote(key, safe='')}")
    req = urllib.request.Request(url, data=value.encode(), method="PUT")
    req.add_header("Authorization", f"Bearer {token}")
    req.add_header("Content-Type", "text/plain")
    last_err = ""
    for attempt in range(1, MAX_ATTEMPTS + 1):
        try:
            with urllib.request.urlopen(req, timeout=PUT_TIMEOUT) as resp:
                payload = json.loads(resp.read().decode())
        except urllib.error.HTTPError as e:
            last_err = (f"HTTP {e.code}: "
                        f"{e.read().decode(errors='replace')[:300]}")
        except (urllib.error.URLError, TimeoutError, OSError) as e:
            last_err = f"network error: {e}"
        else:
            if payload.get("success"):
                return True, ""
            last_err = json.dumps(payload.get("errors", []))[:300]
        if attempt < MAX_ATTEMPTS:
            print(f"  retry {attempt}/{MAX_ATTEMPTS - 1} for {key} "
                  f"after {BACKOFF[attempt - 1]}s ({last_err})", flush=True)
            time.sleep(BACKOFF[attempt - 1])
    return False, last_err


def delete_value(token, account, key):
    """DELETE one KV key, with the same retry pattern as put_value."""
    url = (f"{API}/accounts/{account}/storage/kv/namespaces/{NS}/values/"
           f"{urllib.parse.quote(key, safe='')}")
    req = urllib.request.Request(url, method="DELETE")
    req.add_header("Authorization", f"Bearer {token}")
    last_err = ""
    for attempt in range(1, MAX_ATTEMPTS + 1):
        try:
            with urllib.request.urlopen(req, timeout=PUT_TIMEOUT) as resp:
                payload = json.loads(resp.read().decode())
        except urllib.error.HTTPError as e:
            last_err = (f"HTTP {e.code}: "
                        f"{e.read().decode(errors='replace')[:300]}")
        except (urllib.error.URLError, TimeoutError, OSError) as e:
            last_err = f"network error: {e}"
        else:
            if payload.get("success"):
                return True, ""
            last_err = json.dumps(payload.get("errors", []))[:300]
        if attempt < MAX_ATTEMPTS:
            time.sleep(BACKOFF[attempt - 1])
    return False, last_err


def delete_stale_chunks(token, account, base, new_count):
    """Delete trailing chunk keys (base:N, N >= new_count) left over
    from an older, longer version of a chunked file. A stale trailing
    chunk breaks the worker: it is concatenated after the new last
    chunk (which ends in base64 '=' padding), so atob() throws and the
    file serves a 500. Returns the list of deleted keys."""
    prefix = base + ":"
    url = (f"{API}/accounts/{account}/storage/kv/namespaces/{NS}/keys"
           f"?prefix={urllib.parse.quote(prefix, safe='')}&per_page=1000")
    req = urllib.request.Request(url)
    req.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(req, timeout=PUT_TIMEOUT) as resp:
            payload = json.loads(resp.read().decode())
    except Exception as e:  # noqa: BLE001 - listing failure is reported, not fatal
        print(f"  (could not list keys for {base}: {e}; stale chunks "
              f"not checked)", flush=True)
        return []
    deleted = []
    for item in payload.get("result", []) or []:
        name = item.get("name", "")
        if not name.startswith(prefix):
            continue
        tail = name[len(prefix):]
        if tail.isdigit() and int(tail) >= new_count:
            ok, err = delete_value(token, account, name)
            if ok:
                deleted.append(name)
            else:
                print(f"  (could not delete stale chunk {name}: {err})",
                      flush=True)
    return deleted


def base_key(key):
    """'js/app.js:3' -> 'js/app.js'; a single value key is unchanged."""
    head, sep, tail = key.rpartition(":")
    if sep and tail.isdigit():
        return head
    return key


def chunk_index(key):
    """'js/app.js:3' -> 3; a single value key -> -1 (sorts first)."""
    head, sep, tail = key.rpartition(":")
    if sep and tail.isdigit():
        return int(tail)
    return -1


def group_entries(entries):
    """entries -> {base key: [entries in chunk order]}.

    Chunks are sorted NUMERICALLY by their index. Sorting the keys as
    plain strings would put ':10' before ':2' and reassemble the file
    in the wrong order (same length, wrong bytes) — that bug made the
    diff flag every video as changed even when it matched live.
    """
    groups = {}
    for e in entries:
        groups.setdefault(base_key(e["key"]), []).append(e)
    for g in groups.values():
        g.sort(key=lambda e: chunk_index(e["key"]))
    return groups


def local_bytes(entries):
    """The full bytes a base key serves, reassembled from its entries."""
    if len(entries) == 1 and not entries[0]["base64"]:
        return entries[0]["value"].encode("utf-8")
    parts = []
    for e in entries:
        if e["base64"]:
            parts.append(base64.b64decode(e["value"]))
        else:
            parts.append(e["value"].encode("utf-8"))
    return b"".join(parts)


def live_url_for(base, live_url):
    """KV key -> the URL the worker serves it at.

    The resume PDF keeps its public/ prefix as a KV key, but the worker
    serves it at /Anuj_Resume.pdf; every other key is served at /<key>.
    """
    if base == "public/Anuj_Resume.pdf":
        return live_url + "/Anuj_Resume.pdf"
    return live_url + "/" + base


def fetch_live(base, live_url):
    """Bytes the live site serves for a base key, or None if it cannot
    be fetched (missing key, site down, ...). A missing key makes the
    worker return the index.html SPA fallback, which is still bytes —
    it just will not match the local file, so the key gets uploaded.

    Uses curl, not urllib: this VM reaches the internet through an
    egress proxy that closes urllib's connections, while curl works
    (and curl is also present on the GitHub runner)."""
    url = live_url_for(base, live_url)
    try:
        p = subprocess.run(
            ["curl", "-s", "-f", "--max-time", str(FETCH_TIMEOUT),
             "-A", "kv-upload-diff", url],
            capture_output=True, timeout=FETCH_TIMEOUT + 10)
    except Exception as e:  # noqa: BLE001 - any fetch failure = upload it
        print(f"  (could not fetch {url}: {e}; will upload)", flush=True)
        return None
    if p.returncode != 0:
        print(f"  (could not fetch {url}: curl exit {p.returncode}; "
              f"will upload)", flush=True)
        return None
    return p.stdout


def changed_bases(entries, live_url, full):
    """Base keys whose live content differs from local (or all, --full)."""
    groups = group_entries(entries)
    if full:
        return groups, len(groups)
    changed = {}
    for base, g in groups.items():
        live = fetch_live(base, live_url)
        if live is None or live != local_bytes(g):
            changed[base] = g
    return changed, len(groups)


def main():
    args = sys.argv[1:]
    dry_run = "--dry-run" in args
    full = "--full" in args
    live_url = LIVE_URL
    for a in args:
        if a.startswith("--live-url="):
            live_url = a.split("=", 1)[1].rstrip("/")
    token = os.environ.get("CLOUDFLARE_API_TOKEN", "")
    account = os.environ.get("CLOUDFLARE_ACCOUNT_ID", "")
    if not dry_run and (not token or not account):
        raise SystemExit("kv_upload: CLOUDFLARE_API_TOKEN and "
                         "CLOUDFLARE_ACCOUNT_ID must be set")
    entries = build_entries()
    changed, n_bases = changed_bases(entries, live_url, full)
    to_upload = [e for g in changed.values() for e in g]
    print(f"kv_upload: {len(entries)} keys in {n_bases} files; "
          f"{len(changed)} files changed, {len(to_upload)} keys to upload"
          + (" (dry run)" if dry_run else "")
          + (" (full upload)" if full else ""))
    if dry_run:
        for base in sorted(changed):
            print(f"  would upload: {base} "
                  f"({len(changed[base])} keys)")
        print(f"kv_upload: done, {len(to_upload)} keys "
              "(dry run, nothing uploaded)")
        return
    for i, e in enumerate(to_upload, 1):
        ok, err = put_value(token, account, e["key"], e["value"])
        if not ok:
            raise SystemExit(f"kv_upload: PUT {e['key']} failed after "
                             f"{MAX_ATTEMPTS} attempts: {err}")
        if i < len(to_upload):
            time.sleep(THROTTLE)
        if i % 25 == 0 or i == len(to_upload):
            print(f"  {i}/{len(to_upload)} uploaded")
    for base, g in changed.items():
        chunked = [e for e in g if e.get("base64")]
        if chunked:
            gone = delete_stale_chunks(token, account, base, len(g))
            for k in gone:
                print(f"  deleted stale chunk: {k}")
    print(f"kv_upload: done, {len(to_upload)} keys uploaded and verified "
          f"({len(changed)} files changed of {n_bases})")


if __name__ == "__main__":
    main()
