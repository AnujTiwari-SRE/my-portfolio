#!/usr/bin/env python3
"""Repair 45, part 3: tests — append a describe('Repair 45 — ...') block to
tests/test.js asserting the auto-proxy default, the worker 999/status fix,
the HTML proxy error page, the storage/cookie shim, and the unchanged
base-tag / link-rewriting / home / already-proxied behaviour.
"""
P_T = '/home/hatch/workspace/ciago-os-portfolio/tests/test.js'
t = open(P_T, encoding='utf-8').read()
orig = t

block = """
describe('Repair 45 — the Ciago proxy is the DEFAULT (no card, no asking)', () => {
  const js = read('js/app.js');
  const wk = read('scripts/kv-worker.js');
  const fillFn = js.slice(js.indexOf('function browserFillPane'), js.indexOf('function renderBrowser'));
  const thenFn = fillFn.slice(fillFn.indexOf('.then(chk=>{'), fillFn.indexOf('}).catch(()=>{'));
  const catchFn = fillFn.slice(fillFn.indexOf('}).catch(()=>{'));
  test('a blocked site is auto-proxied — the tab navigates to the proxy URL, no card', () => {
    assert.ok(thenFn.includes('browserNavTab(win, tab.id, browserProxyURL(url))'), 'a blocked site navigates the tab straight to the proxy URL');
    assert.ok(!thenFn.includes('browserBlockedHTML'), 'the blocked path never renders the preview card');
    assert.ok(thenFn.includes('hideProg();'), 'the progress bar is hidden before navigating');
    assert.ok(thenFn.includes('showFrame();'), 'a framable site still frames directly');
  });
  test('the preview card is kept only for a failed check (catch) and the 6s timeout', () => {
    assert.ok(catchFn.includes("browserBlockedHTML(url,'could not verify whether this site allows embedding"), 'a failed check still shows the preview card with an honest reason');
    assert.ok(!catchFn.includes('showFrame();'), 'the catch path never frames the site blindly');
    assert.ok(fillFn.includes("browserBlockedHTML(url,'no response within 6s"), 'the 6s timeout path still shows the preview card');
    assert.ok(fillFn.includes("bindBrowserPane(win,pane);"), 'the card buttons (proxy / retry) are still bound where the card appears');
  });
  test('the home page and already-proxied URLs are never auto-proxied', () => {
    assert.ok(fillFn.includes("if(tab.url==='home')"), 'the home page returns before the HEAD check');
    assert.ok(fillFn.includes("if(browserRealURL(url)!==url){ showFrame(); return; }"), 'an already-proxied URL skips the HEAD check and frames directly (no re-proxy)');
    assert.ok(js.includes("try{ return new URL(browserRealURL(t.url)).hostname; }catch(e){ return t.url; }"), 'the tab title is the REAL hostname while proxied');
  });
  test('the iframe sandbox is unchanged — no allow-same-origin', () => {
    assert.ok(js.includes('sandbox="allow-scripts allow-forms"'), 'the iframe keeps its sandbox');
    assert.ok(!js.includes('allow-same-origin'), 'allow-same-origin is never added (proxied pages must not reach the parent origin)');
  });
  test('the worker returns a clean 502, not a 500 crash, for a status outside 200-599', () => {
    assert.ok(wk.includes('if (r.status < 200 || r.status > 599) return proxyErrPage("proxy: the site answered " + r.status + " (the site refused the request)", pageUrl, 502);'), 'an upstream status outside 200-599 (LinkedIn 999) returns a clean 502 naming the status');
    assert.ok(wk.indexOf('r.status < 200 || r.status > 599') < wk.indexOf('const out = new Response(r.body'), 'the range guard runs BEFORE the Response is constructed');
    assert.ok(wk.includes('function proxyErrPage(reason, realUrl, status)'), 'the HTML error-page helper exists');
  });
  test('a proxy failure returns a readable HTML error page with an Open Externally link', () => {
    assert.ok(wk.includes('Open Externally</a>'), 'the error page links out to the real site');
    assert.ok(wk.includes('target="_blank"'), 'the Open Externally link opens in a new tab');
    assert.ok(wk.includes('"content-type": "text/html; charset=utf-8"'), 'the error page is HTML, not JSON');
    assert.ok(wk.includes('return proxyErrPage("proxy: only text/html is proxied (got "'), 'a non-HTML upstream returns the HTML error page (415)');
    assert.ok(wk.includes('return proxyErrPage("proxy: " + res.reason, pageUrl, 403);'), 'an SSRF-blocked host returns the HTML error page (403)');
    assert.ok(wk.includes('return proxyErrPage("proxy: too many redirects", pageUrl, 502);'), 'too many redirects returns the HTML error page (502)');
  });
  test('the storage/cookie shim is injected as the first script in <head>', () => {
    assert.ok(wk.includes('const PROXY_SHIM = `<script>(function(){'), 'the shim is an inline script');
    const shim = wk.slice(wk.indexOf('const PROXY_SHIM'), wk.indexOf('`;', wk.indexOf('const PROXY_SHIM')));
    assert.ok(shim.includes("Object.defineProperty(window,'localStorage'"), 'the shim shadows localStorage');
    assert.ok(shim.includes("Object.defineProperty(window,'sessionStorage'"), 'the shim shadows sessionStorage');
    assert.ok(shim.includes("Object.defineProperty(document,'cookie'"), 'the shim shadows document.cookie');
    assert.ok(shim.includes('getItem') && shim.includes('setItem') && shim.includes('removeItem') && shim.includes('clear'), 'the shim is a full in-memory store (get/set/remove/clear)');
    assert.ok(shim.split('</script>').length === 2, 'the shim contains no premature </script> inside its code');
    const head = wk.slice(wk.indexOf('.on("head"'), wk.indexOf('.on("a"'));
    assert.ok(head.indexOf("el.prepend('<base href=") < head.indexOf('el.prepend(PROXY_SHIM'), 'the shim is prepended AFTER the base tag, so prepend puts it FIRST in <head>');
  });
  test('the base tag and link rewriting are unchanged', () => {
    assert.ok(wk.includes("el.prepend('<base href=\\\"' + base + '\\\">', { html: true });"), 'a <base> tag is still injected as the first child of <head>');
    assert.ok(wk.includes('el.setAttribute("href", "/api/os/proxy?url=" + encodeURIComponent(abs));'), 'links are still rewritten to stay inside the proxy');
    assert.ok(wk.includes('rateLimited(ip, "proxy", 10, 60 * 1000)'), 'the proxy rate limit (10/min) is unchanged');
    assert.ok(wk.includes('const res = await resolvePublic(cur.hostname);'), 'every hop is still validated with resolvePublic (SSRF guard)');
    assert.ok(wk.includes('hop === 5') && wk.includes('redirect: "manual"'), 'redirects are still followed manually, max 5 hops');
  });
});
"""
assert "describe('Repair 45" not in t, 'Repair 45 block already present'
t = t.rstrip() + '\n' + block
assert t != orig, 'no change made'
open(P_T, 'w', encoding='utf-8').write(t)
print('Repair 45 part 3 (tests) appended to tests/test.js')
