#!/usr/bin/env python3
"""Iteration 9: rewritten URLs in proxied HTML must be ABSOLUTE.

Relative /api/proxy?url=... URLs in proxied HTML resolve against the
injected <base href="<upstream>"> and point at <upstream>/api/proxy?...,
which 404s there — the modulepreload links failed, the entry module never
loaded, the app never hydrated (error log: "resource failed: link
https://ciagotech.com/api/proxy?url=..."). Prepend the request origin so
every rewritten URL is absolute; rewriteJsImports stays relative (module
specifiers resolve against the referring module URL, not <base>).
Also bumps the deploy labels to Browser fix 8 / run 47672927323.
"""
import sys

def rep(path, old, new, count=None):
    with open(path, encoding='utf-8') as f:
        s = f.read()
    n = s.count(old)
    if count is not None and n != count:
        print(f'FAIL {path}: expected {count} occurrences of {old!r}, found {n}')
        sys.exit(1)
    if n == 0:
        print(f'FAIL {path}: not found: {old!r}')
        sys.exit(1)
    s = s.replace(old, new)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(s)
    print(f'ok {path}: {n}x {old[:60]!r}')

WK = 'scripts/kv-worker.js'
# --- worker: handleProxy (/api/os/proxy) link rewrite -> absolute ---
rep(WK, 'el.setAttribute("href", "/api/os/proxy?url=" + encodeURIComponent(abs));',
    'el.setAttribute("href", url.origin + "/api/os/proxy?url=" + encodeURIComponent(abs));', 1)
# --- worker: handleApiProxy HTMLRewriter -> absolute (a + link href, form action, script src) ---
rep(WK, "el.setAttribute('href', '/api/proxy?url='+encodeURIComponent(abs));",
    "el.setAttribute('href', url.origin+'/api/proxy?url='+encodeURIComponent(abs));", 2)
rep(WK, "el.setAttribute('action', '/api/proxy?url='+encodeURIComponent(abs));",
    "el.setAttribute('action', url.origin+'/api/proxy?url='+encodeURIComponent(abs));", 1)
rep(WK, "el.setAttribute('src', '/api/proxy?url='+encodeURIComponent(abs));",
    "el.setAttribute('src', url.origin+'/api/proxy?url='+encodeURIComponent(abs));", 1)
# --- worker: iteration-9 comments ---
rep(WK, '  const rw = new HTMLRewriter()\n    .on("head",',
    '  /* Browser button fix, iteration 9 (same as /api/proxy): the rewritten\n'
    '     link must be ABSOLUTE — a relative /api/os/proxy?url= resolves\n'
    '     against the injected <base> and points at the upstream, where it\n'
    '     404s. The origin is derived from the incoming request URL. */\n'
    '  const rw = new HTMLRewriter()\n    .on("head",', 1)
rep(WK, "  const rw=new HTMLRewriter()\n    .on('head',",
    '  /* Browser button fix, iteration 9: rewritten URLs in proxied HTML are\n'
    '     ABSOLUTE (request origin + /api/proxy?url=...). Relative proxy URLs\n'
    '     resolve against the injected <base href="<upstream>">, so they pointed\n'
    '     at <upstream>/api/proxy?... and 404\'d there — the modulepreload links\n'
    '     failed, the entry module never loaded, the app never hydrated (the\n'
    '     error log\'s "resource failed: link https://ciagotech.com/api/proxy?url=..."\n'
    '     entries). The origin is derived from the incoming request URL, so the\n'
    '     Pages preview works too. rewriteJsImports stays relative — module\n'
    '     specifiers resolve against the referring module\'s URL, not <base>. */\n'
    '  const rw=new HTMLRewriter()\n    .on(\'head\',', 1)

T = 'tests/test.js'
# --- tests: source pins for the absolute rewrites ---
rep(T, 'el.setAttribute("href", "/api/os/proxy?url=" + encodeURIComponent(abs));',
    'el.setAttribute("href", url.origin + "/api/os/proxy?url=" + encodeURIComponent(abs));', 2)
rep(T, "el.setAttribute('href', '/api/proxy?url='+encodeURIComponent(abs));",
    "el.setAttribute('href', url.origin+'/api/proxy?url='+encodeURIComponent(abs));", 3)
rep(T, "el.setAttribute('href', '/api/proxy?url='+encodeURIComponent(abs))",
    "el.setAttribute('href', url.origin+'/api/proxy?url='+encodeURIComponent(abs))", 1)
rep(T, "el.setAttribute('src', '/api/proxy?url='+encodeURIComponent(abs))",
    "el.setAttribute('src', url.origin+'/api/proxy?url='+encodeURIComponent(abs))", 1)
# --- tests: new iteration-9 test, inserted before test 2 of the proxy-scripts describe ---
NEW_TEST = """  test('13. iteration 9: rewritten URLs in proxied HTML are ABSOLUTE (request origin + /api/proxy?url=...)', () => {
    /* A relative /api/proxy?url= in proxied HTML resolves against the
       injected <base href="<upstream>"> and points at the upstream, where
       it 404s — the modulepreload links failed, the entry module never
       loaded, the app never hydrated (error log: "resource failed: link
       https://ciagotech.com/api/proxy?url=..."). */
    assert.ok(wk.includes("el.setAttribute('href', url.origin+'/api/proxy?url='+encodeURIComponent(abs));"), 'link hrefs (a + modulepreload) are rewritten to absolute worker-origin proxy URLs');
    assert.ok(wk.includes("el.setAttribute('action', url.origin+'/api/proxy?url='+encodeURIComponent(abs));"), 'form actions are rewritten to absolute proxy URLs');
    assert.ok(wk.includes("el.setAttribute('src', url.origin+'/api/proxy?url='+encodeURIComponent(abs));"), 'script srcs are rewritten to absolute proxy URLs');
    assert.ok(!wk.includes("el.setAttribute('href', '/api/proxy?url='") && !wk.includes("el.setAttribute('action', '/api/proxy?url='") && !wk.includes("el.setAttribute('src', '/api/proxy?url='"), 'no relative proxy URL survives in any HTMLRewriter setAttribute');
    assert.ok(wk.includes("return '/api/proxy?url='+encodeURIComponent(abs);"), 'rewriteJsImports stays relative — module specifiers resolve against the referring module URL, not <base>');
  });
"""
rep(T, "  test('2. proxied JavaScript is served with Access-Control-Allow-Origin: *', () => {",
    NEW_TEST + "  test('2. proxied JavaScript is served with Access-Control-Allow-Origin: *', () => {", 1)
# --- tests: deploy labels ---
rep(T, 'Browser fix 7', 'Browser fix 8', 19)
rep(T, '47670665963', '47672927323', 5)

# --- js/app.js: deploy labels ---
rep('js/app.js', 'Browser fix 7', 'Browser fix 8', 2)
rep('js/app.js', '47670665963', '47672927323', 5)

# --- runtime harnesses: deploy labels ---
for path, n_fix, n_run in [
    ('scripts/check_browser_proxy_mode_runtime.js', 5, 1),
    ('scripts/check_build2_runtime.js', 5, 1),
    ('scripts/check_repair46r_runtime.js', 1, 1),
    ('scripts/check_repair51_runtime.js', 5, 4),
    ('scripts/check_repair52_runtime.js', 6, 1),
]:
    rep(path, 'Browser fix 7', 'Browser fix 8', n_fix)
    rep(path, '47670665963', '47672927323', n_run)

print('ALL PATCHES APPLIED')
