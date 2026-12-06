#!/usr/bin/env python3
"""Browser fix iteration 8: Proxy ON routes every external site through the
Ciago proxy (no HEAD check); Direct keeps the old behaviour. Also bumps the
deploy labels to Browser fix 7 / run 47670665963 and updates the pinning
assertions + the Repair 45/46 runtime harnesses (their framable/failed-check
tests now exercise Direct mode explicitly)."""
import sys

def patch(path, subs, counts=None):
    s = open(path, encoding='utf-8').read()
    for old, new in subs:
        n = s.count(old)
        assert n == 1, f'{path}: expected 1 occurrence, found {n}: {old[:90]!r}'
        s = s.replace(old, new)
    if counts:
        for needle, want in counts:
            n = s.count(needle)
            assert n == want, f'{path}: {needle!r} occurs {n} times, want {want}'
    open(path, 'w', encoding='utf-8').write(s)
    print(f'patched {path}')

def glob(path, pairs):
    s = open(path, encoding='utf-8').read()
    for old, new, want in pairs:
        n = s.count(old)
        assert n == want, f'{path}: {old!r} occurs {n} times, want {want}'
        s = s.replace(old, new)
    open(path, 'w', encoding='utf-8').write(s)
    print(f'labels bumped in {path}')

PX = "if(win._brProxyMode!=='direct'){ hideProg(); browserNavTab(win, tab.id, browserProxyURL(url), false, true); return; }"

# ---------------- js/app.js ----------------
patch('js/app.js', [
    # 1. The fix: Proxy ON branch before the HEAD check.
    ("""  if(browserIsOwnOrigin(url)){ showFrame(); return; }
  const timer=setTimeout(()=>{ if(!settled){ settled=true; hideProg(); pane.innerHTML=browserBlockedHTML(url,'no response within 6s — the site may block embedding or be unreachable'); bindBrowserPane(win,pane); } }, 6000);""",
     """  if(browserIsOwnOrigin(url)){ showFrame(); return; }
  /* Browser fix 8: Proxy ON routes EVERY external site through the Ciago
     proxy — no HEAD check. The HEAD check only ever decided whether to
     proxy; framing the real URL directly leaves module scripts without
     CORS in the opaque-origin sandbox, so the app never hydrates
     (ciagotech.com sends no framing headers, so it was never "blocked"
     and never proxied). Direct mode keeps the old behaviour below. */
  """ + PX + """
  const timer=setTimeout(()=>{ if(!settled){ settled=true; hideProg(); pane.innerHTML=browserBlockedHTML(url,'no response within 6s — the site may block embedding or be unreachable'); bindBrowserPane(win,pane); } }, 6000);"""),
    # 2. Home note.
    ("""    +'</div><p class="muted">Local demo browser — pages open in a sandboxed frame. Sites that block embedding are auto-proxied through the Ciago proxy.</p>'""",
     """    +'</div><p class="muted">Local demo browser — pages open in a sandboxed frame. Proxy ON routes sites through the Ciago proxy; Direct never proxies.</p>'"""),
    # 3. Secure Hub text.
    ("""Framing check (HEAD) before every page · blocked sites auto-proxy · sandboxed frame (scripts + forms only, no same-origin). No blocked count is kept.""",
     """Proxy ON routes sites through the Ciago proxy · Direct checks framing (HEAD) and never proxies · sandboxed frame (scripts + forms only, no same-origin). No blocked count is kept."""),
    # 4. Proxy pill title.
    ("""title="Proxy mode — ON auto-proxies blocked sites, Direct never proxies\"""",
     """title="Proxy mode — ON routes sites through the Ciago proxy, Direct never proxies\""""),
    # 5. Browser note under the panes.
    ("""    +'<p class="muted br-note">Local demo browser — not a full browser. Pages render in a sandboxed frame; sites that block embedding are auto-proxied.</p>'""",
     """    +'<p class="muted br-note">Local demo browser — not a full browser. Pages render in a sandboxed frame; Proxy ON routes sites through the Ciago proxy, Direct never proxies.</p>'"""),
    # 6. Proxy pill comment.
    ("""  /* Proxy pill: ON (default) auto-proxies blocked sites; Direct never
     auto-proxies — blocked sites show the card instead. The card's own
     "Open via Ciago Proxy" button still proxies that one navigation. */""",
     """  /* Proxy pill: ON (default) routes every external site through the Ciago
     proxy; Direct never proxies — it frames directly when allowed and shows
     the card when blocked. The card's own "Open via Ciago Proxy" button
     still proxies that one navigation. */"""),
    # 7. Proxy pill toasts.
    ("""toast(win._brProxyMode==='direct'?'Direct mode — blocked sites will show the card instead of auto-proxying.':'Proxy mode ON — blocked sites auto-proxy.');""",
     """toast(win._brProxyMode==='direct'?'Direct mode — sites frame directly when allowed; blocked sites show the card.':'Proxy mode ON — sites route through the Ciago proxy.');"""),
])
glob('js/app.js', [
    ('Browser fix 6', 'Browser fix 7', 2),
    ('47668482822', '47670665963', 5),
])

# ---------------- tests/test.js ----------------
NEW_DESCRIBE = """
describe('Browser fix 8 — Proxy ON routes every external site through the proxy', () => {
  const js = read('js/app.js');
  const fillFn = js.slice(js.indexOf('function browserFillPane'), js.indexOf('function renderBrowser'));
  test('Proxy ON skips the HEAD check and proxies; Direct keeps the HEAD check', () => {
    const px = fillFn.indexOf("if(win._brProxyMode!=='direct'){ hideProg(); browserNavTab(win, tab.id, browserProxyURL(url), false, true); return; }");
    assert.ok(px !== -1, 'the Proxy ON branch exists');
    assert.ok(px < fillFn.indexOf('browserHeadCheck(url, 0)'), 'the Proxy ON branch runs before the HEAD check');
    assert.ok(fillFn.includes("if(win._brProxyMode==='direct'){ pane.innerHTML=browserBlockedHTML(url,"), 'Direct mode still shows the card instead of proxying after a blocked HEAD check');
    assert.ok(fillFn.includes("if(browserRealURL(url)!==url){ showFrame(); return; }"), 'an already-proxied URL still frames directly (no double-proxy)');
    assert.ok(fillFn.includes("if(browserIsOwnOrigin(url)){ showFrame(); return; }"), 'an own-origin URL still frames directly');
  });
  test('the user-facing text says Proxy ON routes sites through the proxy', () => {
    assert.ok(js.includes('title="Proxy mode — ON routes sites through the Ciago proxy, Direct never proxies"'), 'the proxy pill title says Proxy ON routes sites');
    assert.ok(js.includes('Proxy ON routes sites through the Ciago proxy · Direct checks framing (HEAD) and never proxies'), 'the Secure Hub text says Proxy ON routes sites');
    assert.ok(js.includes('Proxy ON routes sites through the Ciago proxy; Direct never proxies.'), 'the home note says Proxy ON routes sites');
    assert.ok(js.includes('Proxy ON routes sites through the Ciago proxy, Direct never proxies.'), 'the browser note says Proxy ON routes sites');
    assert.ok(!js.includes('auto-proxies blocked sites') && !js.includes('blocked sites auto-proxy') && !js.includes('are auto-proxied'), 'no stale "blocked sites auto-proxy" wording remains');
  });
  test('the deploy labels name Browser fix 7', () => {
    assert.ok(js.includes('47670665963'), 'Feeds + CI/CD name the Browser fix 7 deploy run');
    assert.ok(js.includes('Latest deploy — Browser fix 7 is live'), 'the Feeds card names Browser fix 7');
    assert.ok(js.includes('Last known deploy: <b>Browser fix 7</b>'), 'the Project Hub CI/CD tab names Browser fix 7');
    assert.ok(!js.includes('47668482822'), 'the old run number is gone from js/app.js');
  });
});

describe('Repair 46 — the site\\'s own origin is never proxied', () => {"""

patch('tests/test.js', [
    # Repair 45: the framable-site assertion is about the Direct path now.
    ("""    assert.ok(thenFn.includes('showFrame();'), 'a framable site still frames directly');""",
     """    assert.ok(thenFn.includes('showFrame();'), 'in Direct mode, a framable site still frames directly');"""),
    # Repair 46 ordering test: the Proxy ON branch now precedes the HEAD check.
    ("""  test('browserFillPane frames a same-origin URL directly — no HEAD check, no auto-proxy', () => {
    const skip = fillFn.indexOf("if(browserRealURL(url)!==url){ showFrame(); return; }");
    const own = fillFn.indexOf('if(browserIsOwnOrigin(url)){ showFrame(); return; }');
    assert.ok(skip !== -1 && own !== -1, 'both the proxy skip and the own-origin frame exist');
    assert.ok(own > skip, 'the own-origin check runs after the proxy-URL skip');
    assert.ok(own < fillFn.indexOf('browserHeadCheck(url, 0)'), 'the own-origin check runs BEFORE the HEAD check');
    assert.ok(fillFn.indexOf('browserHeadCheck(url, 0)') < fillFn.indexOf('browserNavTab(win, tab.id, browserProxyURL(url), false, true)'), 'the HEAD check and auto-proxy still follow for external sites');
  });""",
     """  test('browserFillPane frames a same-origin URL directly; Proxy ON proxies external sites without a HEAD check', () => {
    const skip = fillFn.indexOf("if(browserRealURL(url)!==url){ showFrame(); return; }");
    const own = fillFn.indexOf('if(browserIsOwnOrigin(url)){ showFrame(); return; }');
    const px = fillFn.indexOf("if(win._brProxyMode!=='direct'){ hideProg(); browserNavTab(win, tab.id, browserProxyURL(url), false, true); return; }");
    assert.ok(skip !== -1 && own !== -1 && px !== -1, 'the proxy skip, the own-origin frame and the Proxy ON branch exist');
    assert.ok(own > skip, 'the own-origin check runs after the proxy-URL skip');
    assert.ok(own < px && px < fillFn.indexOf('browserHeadCheck(url, 0)'), 'the Proxy ON branch runs after own-origin and BEFORE the HEAD check');
    assert.ok(fillFn.indexOf('browserHeadCheck(url, 0)') < fillFn.indexOf("if(win._brProxyMode==='direct'){ pane.innerHTML=browserBlockedHTML(url,"), 'the HEAD check and its Direct-mode card still follow for Direct mode');
  });"""),
    # Repair 46 revised: same ordering change.
    ("""    assert.ok(fillFn.indexOf('browserHeadCheck(url, 0)') < fillFn.indexOf('browserNavTab(win, tab.id, browserProxyURL(url), false, true)'), 'external blocked still auto-proxies after the HEAD check');""",
     """    const px = fillFn.indexOf("if(win._brProxyMode!=='direct'){ hideProg(); browserNavTab(win, tab.id, browserProxyURL(url), false, true); return; }");
    assert.ok(px !== -1 && own < px && px < fillFn.indexOf('browserHeadCheck(url, 0)'), 'Proxy ON routes an external site through the proxy before the HEAD check');
    assert.ok(fillFn.includes("if(win._brProxyMode==='direct'){ pane.innerHTML=browserBlockedHTML(url,"), 'Direct mode still shows the card instead of auto-proxying after the HEAD check');"""),
    # Insert the new Browser fix 8 describe before the Repair 46 describe.
    ("""describe('Repair 46 — the site\\'s own origin is never proxied', () => {""",
     NEW_DESCRIBE),
])
glob('tests/test.js', [
    ('Browser fix 6', 'Browser fix 7', 13),
    ('47668482822', '47670665963', 4),
])

# ---------------- runtime harnesses: mode handling ----------------
patch('scripts/check_repair45_runtime.js', [
    ("""const win = {
  _brProgTok: 0,""",
     """const win = {
  _brProgTok: 0,
  _brProxyMode: 'on',"""),
    ("""  // 7. A blocked site auto-proxies: the tab URL becomes the proxy URL.
  canned = { 'https://github.com/AnujTiwari-SRE': { status: 200, headers: { 'x-frame-options': 'deny' } } };""",
     """  // 7. A blocked site auto-proxies (Proxy ON: the HEAD check is skipped entirely).
  win._brProxyMode = 'on';
  canned = { 'https://github.com/AnujTiwari-SRE': { status: 200, headers: { 'x-frame-options': 'deny' } } };"""),
    ("""  // 8. A framable site still frames directly (no proxy).
  canned = { 'https://example.com/': { status: 200, headers: {} } };""",
     """  // 8. A framable site still frames directly in Direct mode (no proxy).
  win._brProxyMode = 'direct';
  canned = { 'https://example.com/': { status: 200, headers: {} } };"""),
    ("""  // 9. A failed check still shows the preview card (and does not proxy).
  global.fetch = async () => { throw new Error('edge unreachable'); };""",
     """  // 9. A failed check still shows the preview card in Direct mode (and does not proxy).
  win._brProxyMode = 'direct';
  global.fetch = async () => { throw new Error('edge unreachable'); };"""),
    ("""  ok(tab.url === 'https://github.com/AnujTiwari-SRE', 'a failed check does not navigate away');

  /* ---------- Client checks: the card buttons resolve the tab by id ---------- */""",
     """  ok(tab.url === 'https://github.com/AnujTiwari-SRE', 'a failed check does not navigate away');
  win._brProxyMode = 'on'; // restore the default for the button tests

  /* ---------- Client checks: the card buttons resolve the tab by id ---------- */"""),
])
patch('scripts/check_repair46_runtime.js', [
    ("""const win = {
  _brProgTok: 0,""",
     """const win = {
  _brProgTok: 0,
  _brProxyMode: 'on',"""),
    ("""  // 4. External blocked URL: still auto-proxies.
  headCalls = 0;""",
     """  // 4. External blocked URL: still auto-proxies in Direct mode (one HEAD check).
  win._brProxyMode = 'direct';
  headCalls = 0;"""),
    ("""  // 5. External framable URL: frames directly, no proxy.
  headCalls = 0;""",
     """  // 5. External framable URL: frames directly, no proxy (Direct mode).
  win._brProxyMode = 'direct';
  headCalls = 0;"""),
    ("""  ok(headCalls === 1, 'one HEAD check ran for the framable site');""",
     """  ok(headCalls === 1, 'one HEAD check ran for the framable site');
  win._brProxyMode = 'on'; // restore the default"""),
])

# ---------------- runtime harnesses: label bumps ----------------
glob('scripts/check_build2_runtime.js', [
    ('Browser fix 6', 'Browser fix 7', 3),
    ('47668482822', '47670665963', 1),
])
glob('scripts/check_repair51_runtime.js', [
    ('Browser fix 6', 'Browser fix 7', 3),
    ('47668482822', '47670665963', 2),
])
glob('scripts/check_repair52_runtime.js', [
    ('Browser fix 6', 'Browser fix 7', 4),
    ('47668482822', '47670665963', 1),
])
glob('scripts/check_repair46r_runtime.js', [
    ('Browser fix 6', 'Browser fix 7', 1),
    ('47668482822', '47670665963', 1),
])

print('ALL PATCHES APPLIED')
