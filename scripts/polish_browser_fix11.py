#!/usr/bin/env python3
"""Browser button fix iteration 11: shim status diagnostic + apiproxy-js 60->240/min.
Patches kv-worker.js (PROXY_SHIM error listener re-fetches the failed URL and
beacons its HTTP status; script rate-limit bucket raised), bumps the deploy
labels to Browser fix 10 / run 47676677422, and updates the pinning assertions.
Run: python3 scripts/polish_browser_fix11.py"""
import pathlib

ROOT = pathlib.Path("/home/hatch/workspace/ciago-os-portfolio")

def patch(path, pairs, skip_if_absent=False):
    p = ROOT / path
    text = p.read_text()
    for old, new in pairs:
        if text.count(old) == 0 and skip_if_absent:
            print(f"  {path}: anchor already applied, skipping: {old[:60]!r}")
            continue
        assert text.count(old) == 1, f"{path}: anchor not unique/found ({text.count(old)}x): {old[:90]!r}"
        text = text.replace(old, new)
    p.write_text(text)
    print(f"patched {path}")

# ---------- 1. kv-worker.js ----------
OLD_LISTENER = (
    "window.addEventListener('error',function(ev){try{var msg='';if(ev.message){msg=ev.message;"
    "if(ev.filename){msg+=' @ '+ev.filename;if(ev.lineno){msg+=':'+ev.lineno;if(ev.colno){msg+=':'+ev.colno;}}}}"
    "else{var t=ev.target||ev.srcElement;if(t&&t!==window){msg='resource failed: '+(t.tagName||'').toLowerCase()+' '+(t.src||t.href||'');}"
    "else{msg='unknown error';}}_blog(msg);}catch(e){}},true);"
)
# Iteration 11 diagnostic: on a resource failure, re-fetch the SAME url with
# fetch({cache:'no-store'}) and beacon the HTTP status (+ first 200 chars of
# the body on a non-200). The error event carries no status, so without this
# the log can only name the failed url. If the re-fetch itself is rejected
# (e.g. a worker error response carries no ACAO, so CORS rejects the read),
# beacon that too — a rejection is itself the signal that the worker refused
# the url. Everything is try/catch-guarded; a failed re-fetch never throws.
NEW_LISTENER = (
    "window.addEventListener('error',function(ev){try{var msg='';if(ev.message){msg=ev.message;"
    "if(ev.filename){msg+=' @ '+ev.filename;if(ev.lineno){msg+=':'+ev.lineno;if(ev.colno){msg+=':'+ev.colno;}}}}"
    "else{var t=ev.target||ev.srcElement;if(t&&t!==window){var _fu=t.src||t.href||'';"
    "msg='resource failed: '+(t.tagName||'').toLowerCase()+' '+_fu;"
    "try{if(_fu&&typeof fetch!=='undefined'){fetch(_fu,{cache:'no-store'}).then(function(_r){"
    "try{var _s='resource status: '+_fu+' -> '+_r.status+' '+(_r.statusText||'');"
    "if(_r.status!==200){try{_r.text().then(function(_tx){try{_blog(_s+' | '+String(_tx||'').slice(0,200));}catch(e){}})"
    ".catch(function(){try{_blog(_s);}catch(e){}});}catch(e){try{_blog(_s);}catch(e){}}}"
    "else{try{_blog(_s);}catch(e){}}"
    "}catch(e){}}).catch(function(_er){try{_blog('resource status: '+_fu+' -> fetch failed: '+(_er&&_er.message?_er.message:String(_er)));}catch(e){}});"
    "}}catch(e){}}"
    "else{msg='unknown error';}}_blog(msg);}catch(e){}},true);"
)
patch("scripts/kv-worker.js", [
    (OLD_LISTENER, NEW_LISTENER),
    # script bucket 60/min -> 240/min (comment + ternary); document bucket stays 10/min
    ("modulepreload — get their own bounded bucket (60/min). Every fetch",
     "modulepreload — get their own bounded bucket (240/min). Every fetch"),
    ("isScriptFetch?'apiproxy-js':'apiproxy', isScriptFetch?60:10, 60*1000",
     "isScriptFetch?'apiproxy-js':'apiproxy', isScriptFetch?240:10, 60*1000"),
], skip_if_absent=True)

# ---------- 2. js/app.js deploy labels ----------
p = ROOT / "js/app.js"
t = p.read_text()
if "Browser fix 10" in t and "47676677422" in t:
    print("js/app.js already patched, skipping")
else:
    assert t.count("Browser fix 9") == 2, t.count("Browser fix 9")
    assert t.count("47674814909") == 5, t.count("47674814909")
    t = t.replace("Browser fix 9", "Browser fix 10").replace("47674814909", "47676677422")
    p.write_text(t)
    print("patched js/app.js")

# ---------- 3. tests/test.js ----------
p = ROOT / "tests/test.js"
t = p.read_text()
if "Browser fix 10 is live" in t and "47676677422" in t:
    print("tests/test.js labels already patched, skipping")
else:
    assert t.count("Browser fix 9") == 19, t.count("Browser fix 9")
    assert t.count("47674814909") == 5, t.count("47674814909")
    t = t.replace("Browser fix 9", "Browser fix 10").replace("47674814909", "47676677422")
    p.write_text(t)
    print("patched tests/test.js labels")
if "isScriptFetch?240:10" in t:
    print("tests/test.js rate-limit test already patched, skipping")
else:
    assert "isScriptFetch?60:10" in t
    t = t.replace(
        "test('3. script fetches get their own rate-limit bucket (60/min), documents keep 10/min', () => {",
        "test('3. script fetches get their own rate-limit bucket (240/min), documents keep 10/min', () => {")
    t = t.replace(
        "assert.ok(wk.includes('isScriptFetch?60:10'), 'scripts get 60/min, documents keep 10/min');",
        "assert.ok(wk.includes('isScriptFetch?240:10'), 'scripts get 240/min, documents keep 10/min');")
    p.write_text(t)
    print("patched tests/test.js rate-limit test")

# ---------- 4. harness label pins + the two 60/min bucket pins ----------
for path in [
    "scripts/check_browser_proxy_mode_runtime.js",
    "scripts/check_build2_runtime.js",
    "scripts/check_repair51_runtime.js",
    "scripts/check_repair52_runtime.js",
    "scripts/check_repair46r_runtime.js",
]:
    p = ROOT / path
    t = p.read_text()
    if "Browser fix 10" in t and "47676677422" in t:
        print(f"{path} already patched, skipping")
        continue
    n9, nrun = t.count("Browser fix 9"), t.count("47674814909")
    assert n9 > 0 and nrun > 0, f"{path}: no label pins found"
    t = t.replace("Browser fix 9", "Browser fix 10").replace("47674814909", "47676677422")
    p.write_text(t)
    print(f"patched {path} ({n9} label + {nrun} run refs)")

patch("scripts/check_proxy_scripts_runtime.js", [
    ("ok(rateCalls.length === 1 && rateCalls[0].route === 'apiproxy-js' && rateCalls[0].max === 60, 'a script fetch uses the apiproxy-js bucket at 60/min');",
     "ok(rateCalls.length === 1 && rateCalls[0].route === 'apiproxy-js' && rateCalls[0].max === 240, 'a script fetch uses the apiproxy-js bucket at 240/min');"),
    ("ok(rateCalls.length === 1 && rateCalls[0].route === 'apiproxy-js' && rateCalls[0].max === 60, 'a chunk import uses the apiproxy-js bucket at 60/min');",
     "ok(rateCalls.length === 1 && rateCalls[0].route === 'apiproxy-js' && rateCalls[0].max === 240, 'a chunk import uses the apiproxy-js bucket at 240/min');"),
])
print("done")
