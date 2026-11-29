#!/usr/bin/env python3
"""Bulk deploy for Ciago OS — packs as many KV writes as possible into
each Cloudflare CLI call, instead of one call per 60KB chunk.

Why the old path needed ~60 approval cards: the cloudflare CLI asks the
user to approve EVERY invocation, and put_chunked() ran one subprocess
per chunk.

Why not literally one call for everything: `cloudflare execute` takes its
code as ONE command-line argument, and Linux caps any single argument at
128KB (MAX_ARG_STRLEN). A video is ~1MB of base64, so one call cannot
carry a whole video, let alone all files. That is also why the old
all-in-one bulk attempt failed with "Argument list too long".

So this script packs ops into calls of up to ~120KB of argv each (usually
2 full 60KB chunks per call). The full verification deploy is 64 KV ops
in ~33 calls instead of ~64 — about half the approval cards. The only way
to get to a single call is wrangler's `kv bulk put`, which reads its
key/value list from a FILE instead of argv — that needs wrangler + its API
token wired up, which this environment does not have (the token lives in
the secure store for the cloudflare CLI only). Worth setting up for the
final deploy if the per-call approvals stay painful.

Same chunk keys/values as deploy.py's put_chunked(), so the worker serves
them identically. Worker deploy is separate: run
scripts/deploy-worker.py afterwards (1 call).
Verify afterwards with live curl sha256 vs local — judge deploys by the
hashes, never by this script's output. Wait ~2 min after KV writes
before verifying (KV is eventually consistent).
"""
import base64, json, pathlib, re, subprocess, sys

NS = "b8172a8d07914c228da364614aa666d2"
ROOT = pathlib.Path("/home/hatch/workspace/ciago-os-portfolio")
CLI = "/opt/hatch/bin/cloudflare"
CHUNK = 60_000
# Linux caps one argv string at 128KB (MAX_ARG_STRLEN); the CLI's
# --arguments-json value is one such string. Two full 60KB chunks plus the
# snippet wrapper come to ~121KB, so 2 chunks per call is the max that
# fits. (An earlier 120_000 threshold was off by a hair: 2 x 60,002 =
# 120,004 > 120,000, so every batch held 1 op — 48 calls, not ~28.)
MAX_ARGV = 126_000


def chunks_of(key, raw_bytes):
    b64 = base64.b64encode(raw_bytes).decode()
    return [(key + ":%d" % (i // CHUNK), b64[i:i + CHUNK])
            for i in range(0, len(b64), CHUNK)]


def snippet_for(ops):
    """One JS snippet that runs every op sequentially and reports which
    failed (a throw inside would abort the rest, so each op is caught)."""
    js_ops = []
    for method, key, body in ops:
        b = "null" if body is None else json.dumps(body)
        js_ops.append('["%s",%s,%s]' % (method, json.dumps(key), b))
    return (
        "async () => { const NS=%s; const ops=[%s]; const done=[]; const failed=[];"
        " for (const [m,k,v] of ops) { try { const o={method:m,"
        " path:`/accounts/${accountId}/storage/kv/namespaces/${NS}/values/${k}`};"
        " if(v!==null){o.body=v;o.contentType='text/plain';}"
        " await cloudflare.request(o); done.push(k); }"
        " catch(e){ failed.push(k); } }"
        " return {done:done.length, failed}; }"
        % (json.dumps(NS), ",".join(js_ops)))


def run_batch(name, ops):
    arg = json.dumps({"code": snippet_for(ops)})
    assert len(arg) < 130_000, f"{name}: batch argv {len(arg)} too long"
    r = subprocess.run([CLI, "execute", "--arguments-json", arg],
                       capture_output=True, text=True, timeout=1800)
    out = r.stdout
    # The CLI returns the snippet's result as escaped JSON inside a
    # {"content":[{"text":"..."}]} wrapper — there is no "success": true
    # envelope in this output form, so judge by the snippet's own report:
    # {"done": N, "failed": []} with N == number of ops in this batch.
    clean = out.replace('\\"', '"').replace("\\n", " ")
    m = re.search(r'"done":\s*(\d+)', clean)
    ok = (r.returncode == 0 and '"failed":[]' in clean
          and m is not None and int(m.group(1)) == len(ops))
    print(("  OK " if ok else "  FAIL ") + out[:300].replace("\n", " "), flush=True)
    if not ok:
        print("  STDERR", r.stderr[:500], flush=True)
    return ok


def run_group(name, ops):
    """Split ops into argv-sized batches (~2 chunks per call) and run them."""
    batches, cur, cur_len = [], [], 0
    for op in ops:
        est = len(json.dumps(op[2])) if op[2] else 0
        if cur and cur_len + est > MAX_ARGV:
            batches.append(cur)
            cur, cur_len = [], 0
        cur.append(op)
        cur_len += est
    if cur:
        batches.append(cur)
    print(f"[{name}] {len(ops)} ops in {len(batches)} calls", flush=True)
    ok = True
    for i, b in enumerate(batches):
        print(f"  batch {i + 1}/{len(batches)} ({len(b)} ops)", flush=True)
        ok &= run_batch(f"{name}#{i + 1}", b)
    return ok


def main():
    A = ROOT / "public" / "assets"
    vid = lambda n: [("PUT", k, v) for k, v in chunks_of("assets/" + n, (A / n).read_bytes())]  # noqa: E731
    ok = True
    ops = (vid("bg-video-rain.webm") + vid("bg-video-rain.jpg")
           + vid("bg-video-neon.webm") + vid("bg-video-neon.jpg")
           + vid("bg-video-gojo.webm") + vid("bg-video-gojo.jpg")
           + vid("bg-video-breach.webm") + vid("bg-video-breach.jpg"))
    ok &= run_group("videos", ops)
    ops = [
        ("PUT", "index.html", (ROOT / "index.html").read_text()),
        ("PUT", "css/styles.css", (ROOT / "css/styles.css").read_text()),
    ]
    ok &= run_group("code-text", ops)
    ops = [("PUT", k, v) for k, v in chunks_of("js/app.js", (ROOT / "js/app.js").read_bytes())]
    ops.append(("DELETE", "js/app.js", None))
    ok &= run_group("code-js", ops)
    print("BULK DONE" if ok else "BULK HAD FAILURES — check the groups above and verify by live hash", flush=True)
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
