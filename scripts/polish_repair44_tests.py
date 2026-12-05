#!/usr/bin/env python3
"""Repair 44 tests: update the Step 5 polish status-line assertion for the
deliberate change (plain <p> -> styled .db-status pill), and append the
Repair 44 describe blocks (browser unverifiable-check + DB Studio polish)."""
P_T = '/home/hatch/workspace/ciago-os-portfolio/tests/test.js'
t = open(P_T, encoding='utf-8').read()
orig = t

# ---- 1. Deliberate change: the status line is now a styled pill ----
old = """    assert.ok(js.includes("r.rows.length+' row(s)</b>") && js.includes("ms.toFixed(2)+' ms</p>"), 'every result shows its row count and measured exec time');"""
new = """    assert.ok(js.includes("r.rows.length+' row(s)</b>") && js.includes("ms.toFixed(2)+' ms</div>") && js.includes('<div class="db-status">'), 'every result shows its row count and measured exec time in a styled status bar');"""
assert old in t, 'status-line assertion anchor not found'
t = t.replace(old, new, 1)

# ---- 2. Append the Repair 44 blocks ----
add = r"""
describe('Repair 44 — Browser: a site that rejects the HEAD check shows the preview card', () => {
  const js = read('js/app.js');
  test('browserHeadCheck treats an unanswerable check as blocked, naming the status', () => {
    assert.ok(js.includes("if(!d || !d.headers){"), 'a response with no headers is handled, not thrown');
    assert.ok(js.includes("'the site answered '+st+' to the embedding check'"), 'the reason names the status when known');
    assert.ok(js.includes("'the site did not answer the embedding check"), 'a missing response gets an honest reason');
    assert.ok(js.includes("if(st && (st<200 || st>=400)) return {blocked:true, reason:'the site answered '+st+' to the embedding check'};"), 'a non-2xx/3xx status (405, 999, 403, 429, 5xx) is blocked');
    assert.ok(!js.includes("throw new Error('no headers')"), 'the old throw is gone');
  });
  test('the catch path shows the preview card and never frames the site blindly', () => {
    const fillFn = js.slice(js.indexOf('function browserFillPane'), js.indexOf('function renderBrowser'));
    const catchFn = fillFn.slice(fillFn.indexOf('}).catch(()=>{'));
    assert.ok(catchFn.includes("browserBlockedHTML(url,'could not verify whether this site allows embedding"), 'a failed check shows the preview card with an honest reason');
    assert.ok(!catchFn.includes('showFrame();'), 'the catch path never frames the site');
    assert.ok(catchFn.includes('bindBrowserPane(win,pane);'), 'the card buttons (proxy / retry) are bound');
  });
  test('redirect following and verifiable-blocked reasons are unchanged', () => {
    assert.ok(js.includes("return browserHeadCheck(next, (hops||0)+1);"), 'redirects are still followed client-side (up to 3 hops)');
    assert.ok(js.includes("return browserFrameBlocked(d.headers);"), 'a verifiable response still goes through the header check');
    assert.ok(js.includes("'X-Frame-Options: '+xfo"), 'a verifiable X-Frame-Options block keeps its reason');
    assert.ok(js.includes("reason:'Content-Security-Policy frame-ancestors'"), 'a verifiable CSP block keeps its reason');
    assert.ok(js.includes("if(browserRealURL(url)!==url){ showFrame(); return; }"), 'a proxied page still skips the HEAD check');
    assert.ok(js.includes("no response within 6s"), 'the 6s timeout path still shows the preview card');
  });
});

describe('Repair 44 — DB Studio UI polish', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  test('the results table is a styled .db-res with links and monospace slugs', () => {
    assert.ok(js.includes('<table class="db-res">'), 'the results table has the db-res class');
    assert.ok(js.includes("if(c==='url' && /^https?:"), 'url values become links (only http(s) values)');
    assert.ok(js.includes('class="db-link"') && js.includes('data-dblink='), 'url cells are db-link anchors carrying the URL');
    assert.ok(js.includes("if(c==='slug') return '<td class=\"db-slug\">'"), 'slug cells are monospace');
    assert.ok(js.includes('function dbOpenUrlInBrowser(url)'), 'the open-in-browser helper exists');
    assert.ok(js.includes("openBrowser();") && js.includes("const w=windows['browser'];") && js.includes('browserNav(w, url);'), 'the link opens the URL in the Ciago Browser app (no new tab)');
    assert.ok(css.includes('.db-res{') && css.includes('.db-res tbody tr:nth-child(even){') && css.includes('.db-res tbody tr:hover{'), 'zebra striping and row hover have styles');
    assert.ok(css.includes('.db-res th{position:sticky;top:0;'), 'the header is sticky');
    assert.ok(css.includes('.db-res td.db-slug{') && css.includes('.db-res a.db-link{'), 'slug and link cells have styles');
  });
  test('the schema sidebar shows real row counts, the status line is a pill, chips wrap, the query box has a cyan focus', () => {
    assert.ok(js.includes('<span class="db-count">') && js.includes('def.rows.length'), 'each table shows its real in-memory row count');
    assert.ok(js.includes('<div class="db-status">'), 'the status line is a styled bar, not a plain paragraph');
    assert.ok(js.includes('<div class="db-examples">'), 'the example chips sit in a flex container');
    assert.ok(js.includes('class="db-q"'), 'the query textarea has the db-q class');
    assert.ok(css.includes('.db-count{') && css.includes('.db-status{') && css.includes('.db-examples{display:flex;flex-wrap:wrap;'), 'the badge, status pill and chips container have styles');
    assert.ok(css.includes('.db-q:focus{border-color:#22d3ee;'), 'the query box gets a cyan focus border');
    const r44 = css.slice(css.indexOf('Repair 44 — DB Studio polish'));
    assert.ok(!r44.includes('backdrop-filter'), 'the new DB styles use no backdrop-filter blur');
  });
});
"""
assert "describe('Repair 44" not in t, 'Repair 44 tests already present'
t = t.rstrip('\n') + '\n' + add
assert t != orig
open(P_T, 'w', encoding='utf-8').write(t)
print('Repair 44 tests applied')
