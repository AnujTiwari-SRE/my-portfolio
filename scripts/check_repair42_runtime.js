/* Runtime check for Repair 42 (Browser proxy + taskbar right-click menu).
   Extracts the real helpers from js/app.js and the real handleProxy from
   scripts/kv-worker.js and runs them against mocks.
   Run: node scripts/check_repair42_runtime.js */
const fs = require('fs');
const assert = require('node:assert');
let pass = 0;
function ok(c, msg) { assert.ok(c, msg); pass++; console.log('PASS  ' + msg); }
const js = fs.readFileSync('js/app.js', 'utf8');
const wk = fs.readFileSync('scripts/kv-worker.js', 'utf8');

/* ================= 1. Proxy URL helpers (client) ================= */
global.location = { origin: 'https://ciago-os.anuj-7af.workers.dev' };
/* Repair 46: browserProxyURL now guards via browserIsOwnOrigin — eval it first. */
eval(js.slice(js.indexOf('function browserIsOwnOrigin'), js.indexOf('function browserProxyURL')));
const clientSrc = js.slice(js.indexOf('function browserProxyURL'), js.indexOf('function browserHostInfo'));
eval(clientSrc);
ok(browserProxyURL('https://github.com/AnujTiwari-SRE') === 'https://ciago-os.anuj-7af.workers.dev/api/os/proxy?url=https%3A%2F%2Fgithub.com%2FAnujTiwari-SRE', 'proxy URL builder encodes the target');
const px = browserProxyURL('https://example.com/a?b=c&d=e');
ok(browserRealURL(px) === 'https://example.com/a?b=c&d=e', 'browserRealURL round-trips a proxy URL (query preserved)');
ok(browserRealURL('https://example.com/x') === 'https://example.com/x', 'browserRealURL leaves a normal URL unchanged');
ok(browserTabTitle({ url: px }) === 'example.com', 'the tab title is the REAL hostname while proxied');
ok(browserTabTitle({ url: 'https://www.google.com/search?q=x' }) === 'www.google.com', 'the tab title is the hostname for a normal tab');
ok(browserTabTitle({ url: 'home' }) === 'Home', 'the home tab title is Home');

/* ================= 2. Worker proxy handler ================= */
const JSON_HDR = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };
function jres(obj, status = 200) { return new Response(JSON.stringify(obj), { status, headers: JSON_HDR }); }
function clientIp() { return '1.2.3.4'; }
function rateLimited() { return false; }
const pubHosts = { 'example.com': true, 'other.example': true, 'redirect.example': true, 'file.example': true };
async function resolvePublic(host) {
  if (pubHosts[host]) return { ok: true, ips: ['93.184.216.34'] };
  return { ok: false, reason: 'blocked host' };
}
/* A functional HTMLRewriter mock: applies the registered handlers to the HTML
   string (head prepend + a href get/set), so the test proves what handleProxy
   asks the rewriter to do — the decisions are the real code's, not the mock's. */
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
const EXAMPLE_HTML = '<!doctype html><html><head><title>Example</title></head><body><a href="/about">About</a> <a href="https://other.example/x">Other</a> <a href="#top">Top</a></body></html>';
const fetch = async (u, o) => {
  if (u === 'https://redirect.example/') return new Response('', { status: 301, headers: { location: 'https://example.com/' } });
  if (u === 'https://example.com/') return new Response(EXAMPLE_HTML, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'x-frame-options': 'DENY', 'content-security-policy': "frame-ancestors 'none'" } });
  if (u === 'https://file.example/doc.pdf') return new Response('%PDF-1.4', { status: 200, headers: { 'content-type': 'application/pdf' } });
  return new Response('not found', { status: 404, headers: { 'content-type': 'text/html' } });
};
/* Repair 45: handleProxy now renders errors via proxyErrPage (defined just
   before handleProxy in the worker) — eval it too. */
eval(wk.slice(wk.indexOf('function proxyErrPage'), wk.indexOf('async function handleProxy')));
eval(wk.slice(wk.indexOf('const PROXY_SHIM = '), wk.indexOf('function proxyErrPage')).replace('const PROXY_SHIM = ', 'global.PROXY_SHIM = '));
const proxySrc = wk.slice(wk.indexOf('async function handleProxy'), wk.indexOf('async function handleApiOs'));
eval(proxySrc);
const mkReq = (method, target) => ({
  method,
  headers: new Headers(),
  url: 'https://ciago-os.anuj-7af.workers.dev/api/os/proxy?url=' + encodeURIComponent(target),
});
const mkUrl = (target) => new URL('https://ciago-os.anuj-7af.workers.dev/api/os/proxy?url=' + encodeURIComponent(target));
(async () => {
  // Non-GET is rejected.
  let r = await handleProxy(mkReq('POST', 'https://example.com/'), {}, mkUrl('https://example.com/'));
  ok(r.status === 405, 'a POST to the proxy is rejected (405)');
  // A private/blocked host is rejected (SSRF guard).
  r = await handleProxy(mkReq('GET', 'https://localhost/'), {}, mkUrl('https://localhost/'));
  ok(r.status === 403 && (await r.text()).includes('blocked host'), 'a private host is rejected (403, blocked host)');
  // A non-HTML content-type is rejected with the type named.
  r = await handleProxy(mkReq('GET', 'https://file.example/doc.pdf'), {}, mkUrl('https://file.example/doc.pdf'));
  ok(r.status === 415 && (await r.text()).includes('application/pdf'), 'a PDF is rejected with 415 naming the type');
  // A successful proxy: framing headers stripped, base injected, links rewritten.
  r = await handleProxy(mkReq('GET', 'https://example.com/'), {}, mkUrl('https://example.com/'));
  ok(r.status === 200, 'a public HTML page proxies with 200');
  ok(r.headers.get('content-type').includes('text/html'), 'the proxied response is text/html');
  ok(!r.headers.get('x-frame-options') && !r.headers.get('content-security-policy'), 'no framing headers are forwarded (the page can be framed)');
  const body = await r.text();
  ok(body.includes('<base href="https://example.com/">'), 'a <base> tag for the origin is injected as the first child of <head>');
  ok(body.includes('href="/api/os/proxy?url=https%3A%2F%2Fexample.com%2Fabout"'), 'a relative link is rewritten to a proxy URL');
  ok(body.includes('href="/api/os/proxy?url=https%3A%2F%2Fother.example%2Fx"'), 'an absolute link is rewritten to a proxy URL');
  ok(body.includes('href="#top"'), 'an in-page anchor is left alone');
  // A redirect is followed and the FINAL URL becomes the base.
  r = await handleProxy(mkReq('GET', 'https://redirect.example/'), {}, mkUrl('https://redirect.example/'));
  ok(r.status === 200, 'a 301 is followed to the final page');
  const rb = await r.text();
  ok(rb.includes('<base href="https://example.com/">'), 'the base tag uses the FINAL URL after the redirect');

  /* ================= 3. Taskbar pins ================= */
  const store = {};
  global.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; } };
  const AG_APPS = [['Terminal', 'terminal', 'terminal'], ['Files', 'files', 'files'], ['Projects', 'projects', 'projects'], ['Calculator', 'calc', 'calc'], ['Notes', 'notes', 'notes'], ['Calendar', 'calendar', 'calendar'], ['System Monitor', 'monitor', 'monitor'], ['Music Player', 'music', 'music'], ['Contact', 'contact', 'avatar'], ['Ciago Browser', 'browser', 'browser'], ['DB Studio', 'dbstudio', 'dbstudio']];
  const DOCK_ICONS = { home: 'files', terminal: 'terminal', calc: 'calc', notes: 'notes', calendar: 'calendar', monitor: 'monitor', music: 'music', contact: 'avatar', copilot: 'copilot', widgets: 'widgets' };
  const aeroIcon = (k) => '<i>' + k + '</i>';
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  let syncCalls = 0; const syncDockDots = () => { syncCalls++; };
  class FakeDock {
    constructor() { this._items = []; this._html = ''; }
    querySelectorAll() { return this._items.map((id) => ({ dataset: { open: id } })); }
    set innerHTML(h) { this._html = h; this._items = [...h.matchAll(/data-open="([^"]+)"/g)].map((m) => m[1]); }
    get innerHTML() { return this._html; }
  }
  const dockEl = new FakeDock();
  global.windows = {};
  const $ = (sel) => (sel === '#taskbar-apps' ? dockEl : null);
  const tbSrc = js.slice(js.indexOf('const TASKBAR_DEFAULT='), js.indexOf('function buildDock'));
  eval(tbSrc);
  ok(JSON.stringify(getTaskbarPins()) === JSON.stringify(['home', 'terminal', 'calc', 'notes', 'calendar', 'monitor', 'music', 'contact']), 'the default taskbar is the current taskbar (Home first, Contact last)');
  pinTaskbarApp('browser');
  ok(getTaskbarPins().includes('browser') && JSON.parse(store['ciago_pinned']).includes('browser'), 'pinning appends the app and persists it in ciago_pinned');
  pinTaskbarApp('browser');
  ok(getTaskbarPins().filter((x) => x === 'browser').length === 1, 'pinning twice does not duplicate');
  renderTaskbarApps();
  ok(JSON.stringify(dockEl._items) === JSON.stringify(['home', 'terminal', 'calc', 'notes', 'calendar', 'monitor', 'music', 'contact', 'browser', 'copilot', 'widgets']), 'the taskbar renders pinned + user-pinned + the fixed ChatGPT/Widgets buttons');
  // A running-but-unpinned app appears on the taskbar.
  global.windows = { dbstudio: { style: { display: 'flex' }, classList: { contains: () => false } } };
  renderTaskbarApps();
  ok(dockEl._items.includes('dbstudio') && dockEl._items.indexOf('dbstudio') > dockEl._items.indexOf('browser'), 'a running unpinned app appears after the pinned apps');
  // Closing it removes it from the taskbar.
  global.windows = {};
  renderTaskbarApps();
  ok(!dockEl._items.includes('dbstudio'), 'closing the app removes it from the taskbar');
  // Unpinning removes it from the taskbar but NOT from the launcher.
  unpinTaskbarApp('music');
  ok(!getTaskbarPins().includes('music') && !JSON.parse(store['ciago_pinned']).includes('music'), 'unpinning removes the app from the taskbar pins');
  ok(AG_APPS.some((a) => a[1] === 'music'), 'the app is still in AG_APPS (openable from the launcher)');
  renderTaskbarApps();
  ok(!dockEl._items.includes('music'), 'the unpinned app is gone from the taskbar');
  // A minimized (display none) window does not appear as running.
  global.windows = { browser: { style: { display: 'none' }, classList: { contains: () => false } } };
  unpinTaskbarApp('browser');
  renderTaskbarApps();
  ok(!dockEl._items.includes('browser'), 'a minimized window does not appear as a running app');
  console.log('\nAll Repair 42 runtime checks passed (' + pass + ' checks).');
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
