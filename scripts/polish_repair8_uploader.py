#!/usr/bin/env python3
"""Repair 8: kv_upload.py must delete stale trailing chunks.

Root cause of the 2026-12-03 site outage (js/app.js 500, error 1101):
the 7b js needed 7 chunks (0-6); the 7c js shrank to 6 chunks (0-5).
The incremental uploader PUT the 6 new chunks but left the stale
js/app.js:6 in KV. The worker concatenates chunk 6 after chunk 5
(which ends in '=='), so atob() sees '=' mid-string and throws.
Fix: after uploading a changed chunked file, list its keys and DELETE
any chunk index >= the new chunk count.
"""
import re
import sys

PATH = "scripts/kv_upload.py"
s = open(PATH).read()

# 1. Add the delete helpers after put_value (anchor on the end of put_value:
#    the line '    return False, last_err' followed by two blank lines and 'def base_key').
anchor = """    return False, last_err


def base_key(key):"""
helpers = """    return False, last_err


def delete_value(token, account, key):
    \"\"\"DELETE one KV key, with the same retry pattern as put_value.\"\"\"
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
    \"\"\"Delete trailing chunk keys (base:N, N >= new_count) left over
    from an older, longer version of a chunked file. A stale trailing
    chunk breaks the worker: it is concatenated after the new last
    chunk (which ends in base64 '=' padding), so atob() throws and the
    file serves a 500. Returns the list of deleted keys.\"\"\"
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


def base_key(key):"""
assert s.count(anchor) == 1, "put_value anchor not unique"
s = s.replace(anchor, helpers, 1)

# 2. Call it after the upload loop, before the final 'done' print.
anchor2 = """        if i % 25 == 0 or i == len(to_upload):
            print(f"  {i}/{len(to_upload)} uploaded")
    print(f"kv_upload: done, {len(to_upload)} keys uploaded and verified "
          f"({len(changed)} files changed of {n_bases})")"""
replacement2 = """        if i % 25 == 0 or i == len(to_upload):
            print(f"  {i}/{len(to_upload)} uploaded")
    for base, g in changed.items():
        chunked = [e for e in g if e.get("base64")]
        if chunked:
            gone = delete_stale_chunks(token, account, base, len(g))
            for k in gone:
                print(f"  deleted stale chunk: {k}")
    print(f"kv_upload: done, {len(to_upload)} keys uploaded and verified "
          f"({len(changed)} files changed of {n_bases})")"""
assert s.count(anchor2) == 1, "upload-loop anchor not unique"
s = s.replace(anchor2, replacement2, 1)

open(PATH, "w").write(s)
print("polish_repair8_uploader: ok")
