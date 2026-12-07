/* Runtime check for Browser fix 8 (Proxy ON routes every external site
   through the Ciago proxy; Direct keeps the HEAD check). Runs the REAL
   eval'd browserFillPane against DOM mocks and proves the navigation
   decision in each mode. Run: node scripts/check_browser_proxy_mode_runtime.js */
const fs = require('fs');
const assert = require('node:assert');
let pass = 0;
function ok(c, msg) { assert.ok(c, msg); pass++; console.log('PASS  ' + msg); }
const js = fs.readFileSync('js/app.js', 'utf8');
const fillFn = js.slice(js.indexOf('function browserFillPane'), js.indexOf('function renderBrowser'));

/* --- source-level: the decision and the wording are in place --- */
const px = fillFn.indexOf("if(win._brProxyMode!=='direct'){ hideProg(); browserNavTab(win, tab.id, browserProxyURL(url), false, true); return; }");
ok(px !== -1, 'the Proxy ON branch exists in browserFillPane');
ok(px > fillFn.indexOf('if(browserIsOwnOrigin(url)){ showFrame(); return; }'), 'the Proxy ON branch runs after the own-origin frame');
ok(px < fillFn.indexOf('browserHeadCheck(url, 0)'), 'the Proxy ON branch runs BEFORE the HEAD check');
ok(fillFn.includes("if(win._brProxyMode==='direct'){ pane.innerHTML=browserBlockedHTML(url,"), 'Direct mode still shows the card instead of proxying after a blocked HEAD check');
ok(fillFn.includes("if(browserRealURL(url)!==url){ showFrame(); return; }"), 'an already-proxied URL still frames directly (no double-proxy)');
ok(js.includes('title="Proxy mode — ON routes sites through the Ciago proxy, Direct never proxies"'), 'the proxy pill title says Proxy ON routes sites');
ok(js.includes('Proxy ON routes sites through the Ciago proxy · Direct checks framing (HEAD) and never proxies'), 'the Secure Hub text says Proxy ON routes sites');
ok(js.includes('Proxy ON routes sites through the Ciago proxy; Direct never proxies.'), 'the home note says Proxy ON routes sites');
ok(!js.includes('auto-proxies blocked sites') && !js.includes('blocked sites auto-proxy') && !js.includes('are auto-proxied'), 'no stale "blocked sites auto-proxy" wording remains');
ok(js.includes('Latest deploy — Muse.ai replication is live'), 'the Feeds card names Muse.ai replication');
ok(js.includes('Last known deploy: <b>Muse.ai replication</b>'), 'the Project Hub CI/CD tab names Muse.ai replication');
ok(js.includes('47753685925'), 'Feeds + CI/CD name the Muse.ai replication deploy run');
ok(!js.includes('47668482822'), 'the old run number is gone from js/app.js');
ok(js.includes('sandbox="allow-scripts allow-forms allow-popups"'), 'the iframe keeps its sandbox');
ok(!js.includes('allow-same-origin'), 'the iframe sandbox never gains allow-same-origin');

/* ================= Client: the REAL browserFillPane against DOM mocks ================= */
global.location = { origin: 'https://ciago-os.anuj-7af.workers.dev' };
const escStart = js.indexOf('const esc = ') + 'const esc = '.length;
const esc = eval(js.slice(escStart, js.indexOf('\n', escStart)));
/* The external-profile card reads the portfolio data (D) — mock the real shape. */
const D = { profile: { name: 'Anuj Kumar Tiwari', title: 'Software Engineer', location: 'Bangalore, India' }, socials: [{ label: 'LinkedIn', url: 'https://www.linkedin.com/in/anuj-kumar-tiwari-770a84238' }] };
eval(js.slice(js.indexOf('function browserIsOwnOrigin'), js.indexOf('function browserRealURL')));
eval(js.slice(js.indexOf('function browserFrameBlocked(h){'), js.indexOf('let BR={tabs:[], active:0, next:1};')));
eval(js.slice(js.indexOf('function browserBlockedHTML'), js.indexOf('function renderBrowser(win){')));
eval(js.slice(js.indexOf('function browserNavTab'), js.indexOf('function browserHist')));
let BR = { tabs: [], active: 0, next: 1 };
function renderBrowser(w) {
  const t = BR.tabs.find(x => x.id === BR.active);
  if (t) browserFillPane(w, t);
}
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
function resetTabs(url) {
  for (const k in panes) delete panes[k];
  BR = { tabs: [{ id: 1, url, title: '', hist: [url], hi: 0 }], active: 1, next: 2 };
  return BR.tabs[0];
}
let canned = {};
let headCalls = 0;
const clientFetch = async (url, opts) => {
  headCalls++;
  let target = '';
  try { target = JSON.parse(opts.body).target; } catch (e) {}
  const d = canned[target];
  if (!d) throw new Error('no canned response for ' + target);
  return { json: async () => d };
};
const tick = () => new Promise(r => setTimeout(r, 50));
const proxyOf = (u) => browserProxyURL(u);

(async () => {
  global.fetch = clientFetch;
  /* (a) Proxy ON + an external unblocked URL (ciagotech.com, no framing
     headers): the iframe src IS the proxy URL — this is the bug that kept
     the shim out of the page. No HEAD check runs at all. */
  win._brProxyMode = 'on';
  headCalls = 0;
  canned = { 'https://ciagotech.com/': { status: 200, headers: {} } };
  let tab = resetTabs('https://ciagotech.com/');
  browserFillPane(win, tab);
  await tick();
  ok(tab.url === proxyOf('https://ciagotech.com/'), 'Proxy ON: an unblocked external site navigates the tab to the proxy URL');
  ok(headCalls === 0, 'Proxy ON: no HEAD check runs for the unblocked site');
  ok(panes[1].innerHTML.indexOf('<iframe') !== -1, 'Proxy ON: the proxied page is framed');
  ok(panes[1].innerHTML.indexOf('src="' + proxyOf('https://ciagotech.com/') + '"') !== -1, 'Proxy ON: the iframe src is the proxy URL');
  ok(panes[1].innerHTML.indexOf('br-blocked') === -1, 'Proxy ON: no preview card is shown');

  /* Proxy ON + a site that WOULD block: still proxied, still no HEAD check. */
  headCalls = 0;
  canned = { 'https://github.com/AnujTiwari-SRE': { status: 200, headers: { 'x-frame-options': 'DENY' } } };
  tab = resetTabs('https://github.com/AnujTiwari-SRE');
  browserFillPane(win, tab);
  await tick();
  ok(tab.url === proxyOf('https://github.com/AnujTiwari-SRE'), 'Proxy ON: a blocked site also navigates straight to the proxy URL');
  ok(headCalls === 0, 'Proxy ON: no HEAD check runs for the blocked site either');

  /* (b) Direct mode + the same unblocked URL: the iframe src is the REAL URL. */
  win._brProxyMode = 'direct';
  headCalls = 0;
  canned = { 'https://ciagotech.com/': { status: 200, headers: {} } };
  tab = resetTabs('https://ciagotech.com/');
  browserFillPane(win, tab);
  await tick();
  ok(tab.url === 'https://ciagotech.com/', 'Direct: an unblocked site keeps its real URL (no proxy)');
  ok(headCalls === 1, 'Direct: exactly one HEAD check ran for the unblocked site');
  ok(panes[1].innerHTML.indexOf('src="https://ciagotech.com/"') !== -1, 'Direct: the iframe src is the real URL');
  ok(panes[1].innerHTML.indexOf('/api/proxy?url=') === -1, 'Direct: no proxy URL appears anywhere');

  /* (c) Direct mode + a blocked URL: the preview card, not the proxy, not the frame. */
  headCalls = 0;
  canned = { 'https://github.com/AnujTiwari-SRE': { status: 200, headers: { 'x-frame-options': 'DENY' } } };
  tab = resetTabs('https://github.com/AnujTiwari-SRE');
  browserFillPane(win, tab);
  await tick();
  ok(panes[1].innerHTML.indexOf('br-blocked') !== -1, 'Direct: a blocked site shows the preview card');
  ok(panes[1].innerHTML.indexOf('<iframe') === -1, 'Direct: a blocked site is not framed');
  ok(tab.url === 'https://github.com/AnujTiwari-SRE', 'Direct: a blocked site does not navigate away');
  ok(headCalls === 1, 'Direct: exactly one HEAD check ran for the blocked site');

  /* Direct mode + a failed HEAD check: the card with an honest reason. */
  headCalls = 0;
  global.fetch = async () => { throw new Error('edge unreachable'); };
  tab = resetTabs('https://github.com/AnujTiwari-SRE');
  browserFillPane(win, tab);
  await tick();
  ok(panes[1].innerHTML.indexOf('br-blocked') !== -1, 'Direct: a failed check shows the preview card');
  ok(panes[1].innerHTML.indexOf('could not verify') !== -1, 'Direct: the card names the failed check honestly');
  ok(tab.url === 'https://github.com/AnujTiwari-SRE', 'Direct: a failed check does not navigate away');
  global.fetch = clientFetch;

  /* (d) An already-proxy URL is never double-proxied, in either mode. */
  const pxUrl = proxyOf('https://ciagotech.com/');
  win._brProxyMode = 'on';
  headCalls = 0;
  tab = resetTabs(pxUrl);
  browserFillPane(win, tab);
  await tick();
  ok(tab.url === pxUrl, 'Proxy ON: an already-proxy URL keeps its URL (no re-proxy)');
  ok((panes[1].innerHTML.match(/\/api\/proxy\?url=/g) || []).length === 1, 'Proxy ON: the iframe src holds exactly one proxy prefix');
  ok(panes[1].innerHTML.indexOf('%2Fapi%2Fproxy') === -1, 'Proxy ON: the proxy URL is not nested inside another proxy URL');
  ok(headCalls === 0, 'Proxy ON: no HEAD check runs for an already-proxy URL');
  win._brProxyMode = 'direct';
  tab = resetTabs(pxUrl);
  browserFillPane(win, tab);
  await tick();
  ok(tab.url === pxUrl && panes[1].innerHTML.indexOf('src="' + pxUrl + '"') !== -1, 'Direct: an already-proxy URL frames as-is');

  /* (e) An own-origin URL frames directly in both modes. */
  win._brProxyMode = 'on';
  headCalls = 0;
  tab = resetTabs('https://ciago-os.anuj-7af.workers.dev/');
  browserFillPane(win, tab);
  await tick();
  ok(panes[1].innerHTML.indexOf('<iframe') !== -1 && panes[1].innerHTML.indexOf('/api/proxy') === -1, 'Proxy ON: an own-origin URL frames directly, never proxied');
  ok(headCalls === 0, 'Proxy ON: no HEAD check runs for an own-origin URL');
  ok(tab.url === 'https://ciago-os.anuj-7af.workers.dev/', 'Proxy ON: the tab URL stays the real own-origin URL');
  win._brProxyMode = 'direct';
  headCalls = 0;
  tab = resetTabs('https://ciago-os.anuj-7af.workers.dev/');
  browserFillPane(win, tab);
  await tick();
  ok(panes[1].innerHTML.indexOf('<iframe') !== -1 && panes[1].innerHTML.indexOf('/api/proxy') === -1, 'Direct: an own-origin URL frames directly, never proxied');
  ok(headCalls === 0, 'Direct: no HEAD check runs for an own-origin URL');

  /* (f) The external-profile fast-path still fires first, in both modes. */
  win._brProxyMode = 'on';
  headCalls = 0;
  tab = resetTabs('https://www.linkedin.com/in/anuj-kumar-tiwari-770a84238');
  browserFillPane(win, tab);
  await tick();
  ok(panes[1].innerHTML.indexOf('External Profile') !== -1, 'Proxy ON: LinkedIn shows the External Profile card');
  ok(panes[1].innerHTML.indexOf('Open in New Tab') !== -1, 'Proxy ON: the card offers Open in New Tab');
  ok(panes[1].innerHTML.indexOf('br-profile') !== -1 && panes[1].innerHTML.indexOf('assets/MyPic.jpeg') !== -1 && panes[1].innerHTML.indexOf('Anuj Kumar Tiwari') !== -1, 'Proxy ON: the card uses Anuj\'s own photo and name, not the deprecated badge');
  ok(panes[1].innerHTML.indexOf('<iframe') === -1, 'Proxy ON: the profile is not framed');
  ok(tab.url === 'https://www.linkedin.com/in/anuj-kumar-tiwari-770a84238', 'Proxy ON: the profile does not navigate to the proxy');
  ok(headCalls === 0, 'Proxy ON: no HEAD check runs for the profile card');
  win._brProxyMode = 'direct';
  tab = resetTabs('https://www.linkedin.com/in/anuj-kumar-tiwari-770a84238');
  browserFillPane(win, tab);
  await tick();
  ok(panes[1].innerHTML.indexOf('External Profile') !== -1, 'Direct: LinkedIn still shows the External Profile card first');

  console.log('\nAll Browser fix 8 runtime checks passed (' + pass + ' checks).');
  process.exit(0);
})().catch((e) => { console.error('RUNTIME CHECK FAILED:', e); process.exit(1); });
