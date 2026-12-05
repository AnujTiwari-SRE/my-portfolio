#!/usr/bin/env python3
"""Repair 46 revised, Step 0: re-add ONLY the Part 1 tests (same-origin fix)
to tests/test.js after the old Part 2 redesign was reverted. The Part 2
redesign tests are NOT restored — they are superseded by the Repair 46
revised tests (polish_repair46r_tests.py).
"""
PATH = 'tests/test.js'
src = open(PATH, encoding='utf-8').read()
assert "describe('Repair 46" not in src, 'a Repair 46 describe block already exists'

BLOCK = r'''
describe('Repair 46 — the site\'s own origin is never proxied', () => {
  const js = read('js/app.js');
  const wk = read('scripts/kv-worker.js');
  const fillFn = js.slice(js.indexOf('function browserFillPane'), js.indexOf('function renderBrowser'));
  test('browserIsOwnOrigin matches only the site\'s own origin', () => {
    assert.ok(js.includes('function browserIsOwnOrigin(url){'), 'the helper exists');
    assert.ok(js.includes('return new URL(url).origin===origin;'), 'it compares the parsed URL origin to location.origin');
    assert.ok(js.includes('catch(e){ return false; }'), 'an unparseable URL is not own-origin');
    assert.ok(js.includes("'https://ciago-os.anuj-7af.workers.dev'"), 'the live origin is the fallback when location is unavailable');
  });
  test('browserFillPane frames a same-origin URL directly — no HEAD check, no auto-proxy', () => {
    const skip = fillFn.indexOf("if(browserRealURL(url)!==url){ showFrame(); return; }");
    const own = fillFn.indexOf('if(browserIsOwnOrigin(url)){ showFrame(); return; }');
    assert.ok(skip !== -1 && own !== -1, 'both the proxy skip and the own-origin frame exist');
    assert.ok(own > skip, 'the own-origin check runs after the proxy-URL skip');
    assert.ok(own < fillFn.indexOf('browserHeadCheck(url, 0)'), 'the own-origin check runs BEFORE the HEAD check');
    assert.ok(fillFn.indexOf('browserHeadCheck(url, 0)') < fillFn.indexOf('browserNavTab(win, tab.id, browserProxyURL(url))'), 'the HEAD check and auto-proxy still follow for external sites');
  });
  test('browserProxyURL never builds a proxy URL for a same-origin target', () => {
    const fn = js.slice(js.indexOf('function browserProxyURL'), js.indexOf('function browserRealURL'));
    assert.ok(fn.includes('if(browserIsOwnOrigin(url)) return url;'), 'a same-origin target returns unchanged');
    assert.ok(fn.indexOf('if(browserIsOwnOrigin(url)) return url;') < fn.indexOf("return origin+'/api/os/proxy?url='"), 'the guard runs before the proxy URL is built');
  });
  test('the worker rejects its own origin with the 403 HTML error page', () => {
    assert.ok(wk.includes('if (pageUrl.hostname === url.hostname) return proxyErrPage("proxy: the site\'s own pages load directly — no proxy needed", pageUrl, 403);'), 'the worker refuses its own hostname with a 403 error page');
    assert.ok(wk.indexOf('pageUrl.hostname === url.hostname') < wk.indexOf('let cur = pageUrl;'), 'the guard runs before the fetch loop');
    assert.ok(wk.includes('function proxyErrPage(reason, realUrl, status)'), 'the error page helper is reused (HTML, not JSON)');
  });
});
'''

open(PATH, 'w', encoding='utf-8').write(src + BLOCK)
print('OK: Part 1 tests restored (4 tests)')
