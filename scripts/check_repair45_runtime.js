/* Runtime check for Repair 45 (auto-proxy default, worker 999 fix, HTML
   proxy error page, storage/cookie shim, bindBrowserPane find-by-id).
   Runs the REAL eval'd handleProxy against mock fetch responses, and the
   REAL browserFillPane / bindBrowserPane against DOM mocks.
   Run: node scripts/check_repair45_runtime.js */
const fs = require('fs');
const assert = require('node:assert');
let pass = 0;
function ok(c, msg) { assert.ok(c, msg); pass++; console.log('PASS  ' + msg); }
const js = fs.readFileSync('js/app.js', 'utf8');
const wk = fs.readFileSync('scripts/kv-worker.js', 'utf8');

/* --- source-level: the pieces are in place --- */
ok(js.includes('browserNavTab(win, tab.id, browserProxyURL(url), false, true)'), 'blocked sites auto-proxy to the proxy URL (replace, so Back works — Repair 47)');
ok(!js.includes('BR.tabs[BR.active]'), 'no handler indexes tabs by id (the dead-button bug is gone)');
ok(wk.includes('if (r.status < 200 || r.status > 599)'), 'the worker guards upstream statuses outside 200-599');
ok(wk.includes('function proxyErrPage(reason, realUrl, status)'), 'the HTML error-page helper exists');
ok(wk.includes('const PROXY_SHIM = `<script>(function(){'), 'the storage/cookie shim exists');
ok(!js.includes('allow-same-origin'), 'the iframe sandbox never gains allow-same-origin');

/* ================= Worker: handleProxy ================= */
const JSON_HDR = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };
function jres(obj, status = 200) { return new Response(JSON.stringify(obj), { status, headers: JSON_HDR }); }
function clientIp() { return '1.2.3.4'; }
function rateLimited() { return false; }
const pubHosts = { 'example.com': true, 'file.example': true, 'linkedin.example': true, 'err.example': true, 'redirect.example': true };
async function resolvePublic(host) {
  if (pubHosts[host]) return { ok: true, ips: ['93.184.216.34'] };
  return { ok: false, reason: 'blocked host' };
}
/* Functional HTMLRewriter mock (as in the Repair 42 check): applies the
   registered handlers to the HTML string, so the test proves what handleProxy
   asks the rewriter to do. prepend() inserts right after the <head> tag, so
   two prepends reproduce the real order (the second prepend ends up first). */
class HTMLRewriter {
  constructor() { this.handlers = {}; }
  on(sel, h) { this.handlers[sel] = h; return this; }
  async transform(res) {
    let html = await res.text();
    const headH = this.handlers['head'];
    if (headH) {
      const el = { prepend(content) { html = html.replace(/<head[^>]*>/i, (m) => m + content); } };
      headH.element(el);
    }
    const aH = this.handlers['a'];
    if (aH) {
      html = html.replace(/<a([^>]*?)href="([^"]*)"([^>]*)>/gi, (m, pre, href, post) => {
        let cur = href;
        const el = { getAttribute: () => cur, setAttribute: (k, v) => { if (k === 'href') cur = v; } };
        aH.element(el);
        return '<a' + pre + 'href="' + cur + '"' + post + '>';
      });
    }
    return new Response(html, { status: res.status, headers: res.headers });
  }
}
const GH_HTML = '<!doctype html><html><head><title>AnujTiwari-SRE</title><script src="https://github.githubassets.com/assets/app.js"></script></head><body><a href="/AnujTiwari-SRE?tab=repositories">Repos</a> <a href="https://example.com/x">Other</a> <a href="#top">Top</a></body></html>';
const workerFetch = async (u) => {
  if (u === 'https://linkedin.example/in/x') return { status: 999, headers: new Headers({ 'content-type': 'text/html; charset=utf-8' }) };
  if (u === 'https://redirect.example/') return new Response('', { status: 301, headers: { location: 'https://example.com/' } });
  if (u === 'https://example.com/') return new Response(GH_HTML, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'x-frame-options': 'DENY' } });
  if (u === 'https://file.example/doc.pdf') return new Response('%PDF-1.4', { status: 200, headers: { 'content-type': 'application/pdf' } });
  if (u === 'https://err.example/notfound') return new Response('<html><head><title>404</title></head><body>Not found here</body></html>', { status: 404, headers: { 'content-type': 'text/html' } });
  return new Response('not found', { status: 404, headers: { 'content-type': 'text/html' } });
};
global.fetch = workerFetch;
/* Eval the proxy section (PROXY_SHIM const + proxyErrPage + handleProxy).
   PROXY_SHIM is a const in the eval scope; handleProxy closes over it. */
eval(wk.slice(wk.indexOf('/* ---------- /api/os/proxy'), wk.indexOf('async function handleApiOs')));
/* F3 (2026-12-11): /api/os/proxy now has the same Referer gate as /api/proxy.
   Real in-site requests always carry the site Referer, so the mock does too —
   the same pattern as check_proxy_scripts_runtime.js mkReq(target, referer). */
const mkReq = (method, target) => ({
  method,
  headers: new Headers({ Referer: 'https://ciago-os.anuj-7af.workers.dev/' }),
  url: 'https://ciago-os.anuj-7af.workers.dev/api/os/proxy?url=' + encodeURIComponent(target),
});
const mkUrl = (target) => new URL('https://ciago-os.anuj-7af.workers.dev/api/os/proxy?url=' + encodeURIComponent(target));

/* ================= Client: browserFillPane + bindBrowserPane ================= */
global.location = { origin: 'https://ciago-os.anuj-7af.workers.dev' };
const escStart = js.indexOf('const esc = ') + 'const esc = '.length;
const esc = eval(js.slice(escStart, js.indexOf('\n', escStart)));
/* Repair 46: browserProxyURL now guards via browserIsOwnOrigin — eval it first. */
eval(js.slice(js.indexOf('function browserIsOwnOrigin'), js.indexOf('function browserProxyURL')));
eval(js.slice(js.indexOf('function browserProxyURL'), js.indexOf('function browserHostInfo')));
/* Eval the browser helpers WITHOUT js/app.js's own `let BR` (it sits between
   browserHostInfo and browserBlockedHTML). If the eval declared BR, the
   eval'd bindBrowserPane / browserNavTab would close over that empty BR
   instead of the test BR below — the button test would see no tabs. So slice
   around it: frameBlocked..hostInfo, then blockedHTML..renderBrowser. */
eval(js.slice(js.indexOf('function browserFrameBlocked(h){'), js.indexOf('let BR={tabs:[], active:0, next:1};')));
eval(js.slice(js.indexOf('function browserBlockedHTML'), js.indexOf('function renderBrowser(win){')));
eval(js.slice(js.indexOf('function browserNavTab'), js.indexOf('function browserHist')));
/* BR + a renderBrowser stub (the real one needs a full DOM; the stub just
   re-fills the active tab, which is the part browserNavTab relies on). */
let BR = { tabs: [], active: 0, next: 1 };
function renderBrowser(w) {
  const t = BR.tabs.find(x => x.id === BR.active);
  if (t) browserFillPane(w, t);
}
/* Minimal DOM: panes keyed by tab id, a progress pill, and card buttons. */
function makePane(id) {
  const pane = {
    id: 'br-pane-' + id,
    innerHTML: '',
    dataset: {},
    _iframe: { addEventListener() {} },
    _btns: {},
    querySelector(sel) {
      if (sel === 'iframe') return this._iframe;
      return null;
    },
    querySelectorAll(sel) {
      if (sel === '[data-br-proxy]') { if (!this._btns.proxy) this._btns.proxy = {}; return [this._btns.proxy]; }
      if (sel === '[data-br-retry]') { if (!this._btns.retry) this._btns.retry = {}; return [this._btns.retry]; }
      return [];
    },
  };
  return pane;
}
const panes = {};
const win = {
  _brProgTok: 0,
  _brProxyMode: 'on',
  querySelector(sel) {
    if (sel === '#br-progress') return { style: {} };
    if (sel && sel.indexOf('#br-pane-') === 0) {
      const id = +sel.slice('#br-pane-'.length);
      if (!panes[id]) panes[id] = makePane(id);
      return panes[id];
    }
    return null;
  },
};
function resetTabs(url, extra) {
  for (const k in panes) delete panes[k];
  BR = { tabs: [{ id: 1, url, title: '', hist: [url], hi: 0 }], active: 1, next: 2 };
  if (extra) { BR.tabs.push(extra); BR.next = extra.id + 1; }
  return BR.tabs[0];
}
let canned = {};
const clientFetch = async (url, opts) => {
  let target = '';
  try { target = JSON.parse(opts.body).target; } catch (e) {}
  const d = canned[target];
  if (!d) throw new Error('no canned response for ' + target);
  return { json: async () => d };
};
const tick = () => new Promise(r => setTimeout(r, 50));

(async () => {
  /* The eval'd handleProxy / browserHeadCheck resolve `fetch` at CALL time
     via the global, so point it at the right mock for each section. */
  global.fetch = workerFetch;
  /* ---------- Worker checks ---------- */
  // 0. F3 (2026-12-11): the Referer gate — same check as /api/proxy. A request
  // with no site Referer (and no signed token) is refused with a 403 JSON
  // before any fetch happens; an evil Referer is refused the same way.
  const noRefReq = { method: 'GET', headers: new Headers(), url: 'https://ciago-os.anuj-7af.workers.dev/api/os/proxy?url=' + encodeURIComponent('https://example.com/') };
  let r = await handleProxy(noRefReq, {}, mkUrl('https://example.com/'));
  ok(r.status === 403, 'a request with no site Referer is refused with 403');
  let body = await r.text();
  ok(/bad referer/.test(body), 'the 403 names the Referer gate: ' + body.slice(0, 120));
  const evilReq = { method: 'GET', headers: new Headers({ Referer: 'https://evil.example/' }), url: 'https://ciago-os.anuj-7af.workers.dev/api/os/proxy?url=' + encodeURIComponent('https://example.com/') };
  r = await handleProxy(evilReq, {}, mkUrl('https://example.com/'));
  ok(r.status === 403, 'a request with an off-site Referer is refused with 403');
  body = await r.text();
  ok(/bad referer/.test(body), 'the evil-Referer 403 names the gate');

  // 1. LinkedIn's 999: a clean 502, not a 500 crash, with a clear message.
  r = await handleProxy(mkReq('GET', 'https://linkedin.example/in/x'), {}, mkUrl('https://linkedin.example/in/x'));
  ok(r.status === 502, 'a 999 upstream returns a clean 502 (not a 500 crash)');
  body = await r.text();
  ok(/the site answered 999/.test(body), 'the 502 names the 999 status: ' + body.slice(0, 120));
  ok(body.indexOf('<!doctype html>') === 0 && body.indexOf('Open Externally') !== -1, 'the 502 is a readable HTML error page with an Open Externally link');
  ok(body.indexOf('https://linkedin.example/in/x') !== -1, 'the error page links to the real URL');

  // 2. A 200 HTML page: base tag + link rewriting + the shim, shim first.
  r = await handleProxy(mkReq('GET', 'https://example.com/'), {}, mkUrl('https://example.com/'));
  ok(r.status === 200, 'a framable HTML page proxies with 200');
  body = await r.text();
  ok(body.indexOf('<base href="https://example.com/"') !== -1, 'the base tag is injected');
  ok(body.indexOf('<script>(function(){') !== -1, 'the storage/cookie shim script is injected');
  ok(body.indexOf('<script>(function(){') < body.indexOf('<base href='), 'the shim comes BEFORE the base tag (first in <head>)');
  ok(body.indexOf('<base href=') < body.indexOf('<script src="https://github.githubassets.com'), 'the shim and base come before the site\'s own scripts');
  ok(body.indexOf('/api/os/proxy?url=https%3A%2F%2Fexample.com%2FAnujTiwari-SRE') !== -1, 'a relative link is rewritten to stay inside the proxy');
  ok(body.indexOf('href="#top"') !== -1, 'an in-page # anchor is left alone');
  // The shim itself must run: extract it and execute it against a fake
  // opaque-origin window where storage access throws.
  const shimSrc = body.slice(body.indexOf('<script>(function(){'), body.indexOf('</script>', body.indexOf('<script>(function(){')));
  const throwingStore = new Proxy({}, { get() { throw new Error('SecurityError: Access is denied'); } });
  const fakeWindow = {};
  Object.defineProperty(fakeWindow, 'localStorage', { get() { throw new Error('SecurityError'); }, configurable: true });
  Object.defineProperty(fakeWindow, 'sessionStorage', { get() { throw new Error('SecurityError'); }, configurable: true });
  const fakeDocument = {};
  const shimFn = new Function('window', 'document', shimSrc.replace(/^<script>/, ''));
  shimFn(fakeWindow, fakeDocument);
  fakeWindow.localStorage.setItem('k', 'v');
  ok(fakeWindow.localStorage.getItem('k') === 'v', 'the shim localStorage stores and reads back (in-memory)');
  ok(fakeWindow.localStorage.getItem('missing') === null, 'the shim localStorage returns null for a missing key');
  fakeWindow.sessionStorage.setItem('a', '1');
  ok(fakeWindow.sessionStorage.length === 1, 'the shim sessionStorage tracks length');
  fakeDocument.cookie = 'theme=dark; path=/';
  ok(fakeDocument.cookie.indexOf('theme=dark') !== -1, 'the shim document.cookie stores and reads back');

  // 3. A non-HTML upstream: 415 as a readable HTML error page.
  r = await handleProxy(mkReq('GET', 'https://file.example/doc.pdf'), {}, mkUrl('https://file.example/doc.pdf'));
  ok(r.status === 415, 'a PDF upstream returns 415');
  body = await r.text();
  ok(body.indexOf('<!doctype html>') === 0 && /only text\/html is proxied/.test(body), 'the 415 is an HTML error page naming the type');
  ok(body.indexOf('{"error"') === -1, 'the 415 is not raw JSON');

  // 4. An SSRF-blocked host: 403 as a readable HTML error page.
  r = await handleProxy(mkReq('GET', 'https://blocked.example/'), {}, mkUrl('https://blocked.example/'));
  ok(r.status === 403, 'a blocked host returns 403');
  body = await r.text();
  ok(body.indexOf('<!doctype html>') === 0 && /blocked host/.test(body), 'the 403 is an HTML error page naming the reason');

  // 5. A 4xx/5xx with text/html still serves the site's own error page.
  r = await handleProxy(mkReq('GET', 'https://err.example/notfound'), {}, mkUrl('https://err.example/notfound'));
  ok(r.status === 404, 'a 404 HTML page keeps its 404 status');
  body = await r.text();
  ok(body.indexOf('Not found here') !== -1, 'the site\'s own 404 page content is served');

  // 6. A redirect chain still works (base tag uses the final URL).
  r = await handleProxy(mkReq('GET', 'https://redirect.example/'), {}, mkUrl('https://redirect.example/'));
  ok(r.status === 200, 'a 301 to a public host is followed');
  body = await r.text();
  ok(body.indexOf('<base href="https://example.com/"') !== -1, 'the base tag uses the final URL after the redirect');

  /* ---------- Client checks: auto-proxy ---------- */
  global.fetch = clientFetch;
  // 7. A blocked site auto-proxies (Proxy ON: the HEAD check is skipped entirely).
  win._brProxyMode = 'on';
  canned = { 'https://github.com/AnujTiwari-SRE': { status: 200, headers: { 'x-frame-options': 'deny' } } };
  let tab = resetTabs('https://github.com/AnujTiwari-SRE');
  browserFillPane(win, tab);
  await tick();
  ok(tab.url === browserProxyURL('https://github.com/AnujTiwari-SRE'), 'a blocked site navigates the tab to the proxy URL');
  ok(panes[1].innerHTML.indexOf('<iframe') !== -1, 'the proxied page is framed');
  ok(panes[1].innerHTML.indexOf('br-blocked') === -1, 'no preview card is shown for a blocked site');
  ok(tab.title === 'github.com', 'the tab title is the real hostname while proxied');

  // 8. A framable site still frames directly in Direct mode (no proxy).
  win._brProxyMode = 'direct';
  canned = { 'https://example.com/': { status: 200, headers: {} } };
  tab = resetTabs('https://example.com/');
  browserFillPane(win, tab);
  await tick();
  ok(tab.url === 'https://example.com/', 'a framable site keeps its real URL (no proxy)');
  ok(panes[1].innerHTML.indexOf('<iframe') !== -1 && panes[1].innerHTML.indexOf('https://example.com/') !== -1, 'a framable site is framed directly');

  // 9. A failed check still shows the preview card in Direct mode (and does not proxy).
  win._brProxyMode = 'direct';
  global.fetch = async () => { throw new Error('edge unreachable'); };
  tab = resetTabs('https://github.com/AnujTiwari-SRE');
  browserFillPane(win, tab);
  await tick();
  ok(panes[1].innerHTML.indexOf('br-blocked') !== -1, 'a failed check shows the preview card');
  ok(tab.url === 'https://github.com/AnujTiwari-SRE', 'a failed check does not navigate away');
  win._brProxyMode = 'on'; // restore the default for the button tests

  /* ---------- Client checks: the card buttons resolve the tab by id ---------- */
  // 10. First tab: id 1 sits at index 0 — the old BR.tabs[BR.active] was undefined.
  global.fetch = clientFetch;
  canned = { 'https://github.com/AnujTiwari-SRE': { status: 200, headers: { 'x-frame-options': 'deny' } } };
  tab = resetTabs('https://github.com/AnujTiwari-SRE');
  const pane = win.querySelector('#br-pane-1');
  bindBrowserPane(win, pane);
  ok(typeof pane._btns.proxy.onclick === 'function', 'the proxy button gets a handler');
  pane._btns.proxy.onclick();
  await tick();
  ok(tab.url === browserProxyURL('https://github.com/AnujTiwari-SRE'), 'the proxy button navigates the FIRST tab (id 1 at index 0) to the proxy URL');
  ok(panes[1].innerHTML.indexOf('<iframe') !== -1, 'the button click frames the proxied page');

  // 11. After a tab is closed, indices shift but ids do not.
  tab = resetTabs('https://github.com/AnujTiwari-SRE',
    { id: 3, url: 'https://example.com/', title: '', hist: ['https://example.com/'], hi: 0 });
  BR.active = 3; // tab 2 was closed; the active tab (id 3) is at index 1
  const pane3 = win.querySelector('#br-pane-3');
  bindBrowserPane(win, pane3);
  pane3._btns.proxy.onclick();
  await tick();
  ok(BR.tabs[1].url === browserProxyURL('https://example.com/'), 'the proxy button resolves the tab by id after a close (id 3 at index 1)');
  ok(BR.tabs[0].url === 'https://github.com/AnujTiwari-SRE', 'the other tab is untouched');

  // 12. The retry button resolves the tab by id too (force re-navigation).
  const before = BR.tabs[1].hist.length;
  pane3._btns.retry.onclick();
  await tick();
  ok(BR.tabs[1].hist.length === before + 1, 'the retry button re-navigates the active tab by id (history grows)');

  console.log('\nAll Repair 45 runtime checks passed (' + pass + ' checks).');
  process.exit(0);
})().catch((e) => { console.error('RUNTIME CHECK FAILED:', e); process.exit(1); });
