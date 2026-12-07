/* Runtime check for Repair 46 revised (Project Hub + DB Studio redesign).
   Runs the REAL eval'd code against mocks: the worker's own-origin 403,
   browserFillPane (own-origin direct / external blocked auto-proxy),
   projectHubHTML per-project switching, the CoveStack droplet helpers at the
   real demo rates with KIRI state, and dbQuery / dbHighlightSQL / dbResultsHTML.
   Run: node scripts/check_repair46r_runtime.js */
const fs = require('fs');
const assert = require('node:assert');
let pass = 0;
function ok(c, msg) { assert.ok(c, msg); pass++; console.log('PASS  ' + msg); }
const js = fs.readFileSync('js/app.js', 'utf8');
const css = fs.readFileSync('css/styles.css', 'utf8');
const wk = fs.readFileSync('scripts/kv-worker.js', 'utf8');

/* --- Real data, as the app reads it --- */
const D = {
  projects: JSON.parse(fs.readFileSync('data/projects.json', 'utf8')),
  experience: JSON.parse(fs.readFileSync('data/experience.json', 'utf8')),
  skills: JSON.parse(fs.readFileSync('data/skills.json', 'utf8')),
};
global.location = { origin: 'https://ciago-os.anuj-7af.workers.dev' };
/* Repair 47: the hub terminal reads gitClones (phProjectDir) and termPath
   (phTermPrompt) — both live outside the eval'd slice, so define them here. */
let gitClones = [];
function termPath(c) { return c === '/home/anuj' ? '~' : ('~' + c.slice(10)); }
/* In-memory localStorage mock (CoveStack + KIRI state). */
const store = {};
global.localStorage = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; },
};
const escStart = js.indexOf('const esc = ') + 'const esc = '.length;
const esc = eval(js.slice(escStart, js.indexOf('\n', escStart)));

/* Repair 49: dbTreeHTML now calls icon() for the tree-row icons — eval
   the real ICONS + icon() first (same as the Repair 49 harness). */
eval(js.slice(js.indexOf('const ICONS={'), js.indexOf('/* ---------- Aero icons'))); // eslint-disable-line no-eval
/* --- Eval the real DB layer (dbTables..dbTermPush) --- */
eval(js.slice(js.indexOf('function dbTables(){'), js.indexOf('function openDBStudio(){')));
/* --- Eval the real CoveStack helpers (rates..covestackNodes + covestackMount) --- */
eval(js.slice(js.indexOf('const COVESTACK_VPC_POOL='), js.indexOf('function openCoveStack(){')));
/* --- Eval the real Project Hub render (projectHubHTML + friends) --- */
eval(js.slice(js.indexOf('/* ---------- Repair 46 revised — Project Hub'), js.indexOf('/* ---------- Step 5 — CoveStack')));

/* ================= Project Hub ================= */
ok(D.projects.length === 10, 'real data: 10 projects in data/projects.json');
let hub = projectHubHTML('projects', 'local-ci', '');
ok(hub.indexOf('Project: local-ci') !== -1, 'the hub shows the selected project section: local-ci');
ok(hub.indexOf('Go') !== -1 && hub.indexOf('CI/CD') !== -1, 'the local-ci section shows its real stack chips (Go, CI/CD)');
ok(hub.indexOf('https://github.com/Ciago-Technologies/local-ci') !== -1, 'the local-ci section links its real repo');
ok(hub.indexOf('class="ph-term-in"') !== -1, 'the build terminal is a live input (Repair 47 — the dead note is gone)');
for (const p of D.projects) {
  ok(hub.indexOf('<option value="' + p.slug + '"') !== -1, 'the phone dropdown has the real project: ' + p.slug);
  ok(hub.indexOf('data-ph-proj="' + p.slug + '"') !== -1, 'the sidebar lists the real project: ' + p.slug);
}
ok(hub.indexOf('aero-desktop-ui') === -1 && hub.indexOf('neural-inference-hub') === -1 && hub.indexOf('Alex Mercer') === -1, 'no fictional projects/people from the reference images render');
/* Switching projects switches the interaction section. */
hub = projectHubHTML('projects', 'osier', '');
ok(hub.indexOf('Project: Osier') !== -1, 'switching to osier shows ITS section');
ok(hub.indexOf('Project: local-ci') === -1, 'the old project section is gone after switching');
ok(hub.indexOf('Repo:') === -1, 'osier (private, no link) shows no Repo button, never an invented link');
ok(hub.indexOf('private') !== -1, 'the osier visibility badge says private');
hub = projectHubHTML('projects', 'campus-meet', '');
ok(hub.indexOf('https://campusmeet.mycloud.works') !== -1, 'campus-meet shows its real live URL');
ok(hub.indexOf('Repo:') === -1, 'campus-meet (no public repo) shows only the live link, no Repo button');
hub = projectHubHTML('projects', 'wexra', '');
ok(hub.indexOf('https://gitlab.com/ciago-technologies-group/wexra') !== -1, 'wexra shows its real GitLab URL');
/* The build log appends the command echo, and the terminal card carries the
   live-terminal note (Repair 47 — the dead note is gone). */
phLogPush('anuj@ciago-os ~/projects/wexra $ ls');
hub = projectHubHTML('projects', 'wexra', '');
ok(hub.indexOf('$ ls') !== -1, 'Run/Build/Debug append the command echo to the build terminal');
ok(hub.indexOf('Live terminal') !== -1, 'the terminal card carries the live-terminal note');
/* Sidebar search filters the list (sidebar only, not the main section). */
hub = projectHubHTML('projects', 'local-ci', 'go');
const side = hub.slice(hub.indexOf('<div class="ph-list">'), hub.indexOf('<h3>Server Environments</h3>'));
ok(side.indexOf('data-ph-proj="local-ci"') !== -1, 'filter "go" keeps local-ci (Go stack)');
ok(side.indexOf('data-ph-proj="osier"') === -1, 'filter "go" hides osier (Rust only)');
/* The other tabs. */
hub = projectHubHTML('env', 'local-ci', '');
ok(hub.indexOf('id="ph-env"') !== -1, 'the Environments tab has the mount point for the CoveStack control plane');
hub = projectHubHTML('packages', 'local-ci', '');
ok(hub.indexOf('Package Management') !== -1 && hub.indexOf('elitesand') !== -1 && hub.indexOf('Actors') !== -1, 'Package Management lists the real stacks (elitesand: Rust, Actors, …)');
hub = projectHubHTML('git', 'local-ci', '');
ok(hub.indexOf('Git &amp; Repos') !== -1, 'the Git & Repos tab exists');
ok(hub.indexOf('— no public repo link') === -1 && hub.indexOf('Repo:') === -1, 'the Git tab shows a plain — for osier / campus-meet (Repair 47 — the note is gone)');
hub = projectHubHTML('cicd', 'local-ci', '');
ok(hub.indexOf('Deploy Ciago OS to Cloudflare Workers') !== -1, 'CI/CD names the real deploy workflow');
ok(hub.indexOf('47753685925') !== -1, 'CI/CD names the real last deploy run (Muse.ai replication)');
ok(hub.indexOf('AnujTiwari-SRE/my-portfolio') !== -1, 'CI/CD names the real repo');

/* ================= Environments: droplets at the real demo rates + KIRI ================= */
let st = covestackLoad();
ok(st.droplets.length === 0, 'CoveStack starts empty');
let r = covestackCreate(st, 'local-ci', 'small');
ok(r.ok === true, 'a droplet is created for a real project');
ok(r.droplet.name === 'local-ci-1', 'the droplet is named local-ci-1');
ok(r.droplet.cidr === '10.0.0.0/24', 'the droplet takes the first VPC CIDR from the pool');
ok(r.droplet.ip === '10.0.0.11', 'the droplet gets an IP in its VPC subnet');
ok(r.droplet.status === 'provisioning', 'a new droplet starts provisioning');
let cost = covestackCost(covestackLoad().droplets);
ok(cost.hourly === 0.02 && cost.monthly === 14.6, 'the real demo rate: small $0.02/h, $14.60/mo (730h)');
ok(covestackCreate(covestackLoad(), 'no-such-project', 'small').ok === false, 'an unknown project is refused, not created');
ok(covestackSetStatus(covestackLoad(), r.droplet.id, 'running') === true, 'the droplet can be started');
cost = covestackCost(covestackLoad().droplets);
ok(cost.running === 1, 'one droplet is running');
ok(covestackSetStatus(covestackLoad(), r.droplet.id, 'stopped') === true, 'the droplet can be stopped');
ok(covestackDelete(covestackLoad(), r.droplet.id) === true, 'the droplet can be deleted');
ok(covestackLoad().droplets.length === 0, 'the droplet is gone after delete');
ok(covestackNodes().up === false, 'with no kiri state the k3d cluster reads DOWN');
store.ciago_kiri = JSON.stringify({ cluster: true, containers: [{ name: 'ciago-os', image: 'ciago-os:latest', status: 'running' }] });
const nodes = covestackNodes();
ok(nodes.up === true && nodes.containers.length === 1 && nodes.containers[0].name === 'ciago-os', 'with kiri state the cluster reads UP with its real containers');

/* ================= DB Studio ================= */
const go = dbQuery("SELECT slug, stack FROM projects WHERE stack LIKE '%Go%'");
ok(go.ok === true, 'the real query parses: SELECT slug, stack FROM projects WHERE stack LIKE \'%Go%\'');
ok(go.rows.map(x => x.slug).join(',') === 'local-ci,covestack-cloud,wexra', 'the Go query returns exactly the Go-stack projects: ' + go.rows.map(x => x.slug).join(','));
const sk = dbQuery('SELECT * FROM skills');
ok(sk.ok === true && sk.rows.length === 57, 'the skills table has 57 real rows (4 pages at 15/page) — 57 since the new Linux/SRE resume (2026-12-07)');
ok(dbQuery('SELECT * FROM orders').ok === false, 'there is no orders table to query');
const hi = dbHighlightSQL("SELECT slug FROM projects WHERE stack LIKE '%Go%'");
ok(hi.indexOf('<span class="syn-kw">SELECT</span>') !== -1, 'SELECT is highlighted as a keyword (.syn-kw)');
ok(hi.indexOf('<span class="syn-kw">FROM</span>') !== -1 && hi.indexOf('<span class="syn-kw">WHERE</span>') !== -1, 'FROM / WHERE are highlighted as keywords');
ok(hi.indexOf("<span class=\"syn-str\">'%Go%'</span>") !== -1, 'the string literal is highlighted (.syn-str)');
ok(dbHighlightSQL('SELECT x FROM t LIMIT 50;').indexOf('<span class="syn-const">50</span>') !== -1, 'numbers are highlighted (.syn-const)');
const info = dbExplainInfo("SELECT slug, stack FROM projects WHERE stack LIKE '%Go%'");
ok(info.ok === true && info.table === 'projects' && info.cols === 'slug, stack' && info.where === "stack LIKE '%Go%'" && info.rows === 10, 'Explain Plan shows the real parse: table projects, cols slug/stack, WHERE, 10 rows');
const fake = { cols: ['name', 'category'], rows: Array.from({ length: 20 }, (_, i) => ({ name: 'skill-' + (i + 1), category: 'Test' })) };
let page = dbResultsHTML(fake, 1.23, 0);
ok(page.indexOf('<span class="db-type">TEXT</span>') !== -1, 'every column header shows its TEXT type');
ok(page.indexOf('Page 1 of 2 (Show 1-15)') !== -1, 'page 1 of 2 shows rows 1-15');
ok(page.indexOf('skill-15') !== -1 && page.indexOf('skill-16') === -1, 'page 1 holds rows 1-15 only');
page = dbResultsHTML(fake, 1.23, 1);
ok(page.indexOf('Page 2 of 2 (Show 16-20)') !== -1, 'page 2 of 2 shows rows 16-20');
ok(page.indexOf('skill-20') !== -1 && page.indexOf('skill-1<') === -1, 'page 2 holds rows 16-20 only');
const tree = dbTreeHTML();
ok(tree.indexOf('ciago_local (in-memory)') !== -1, 'the tree has the honest local node');
ok(tree.indexOf('projects') !== -1 && tree.indexOf('experience') !== -1 && tree.indexOf('skills') !== -1, 'the tree lists the three real tables');
ok(tree.indexOf('— none in this local demo') !== -1, 'Views / Functions show none in this local demo');
ok(tree.indexOf('orders') === -1, 'the tree has no fictional orders table');
const bench = dbBench('SELECT * FROM projects', 200);
ok(bench.runs === 200 && bench.ops > 0 && bench.p50 > 0, 'the benchmark really runs 200 times and measures ops/sec + p50');

/* ================= New CSS: no blur, no new motion ================= */
const r46css = css.slice(css.indexOf('Repair 46 revised'), css.indexOf('Repair 47 - Browser Aero layout'));
ok(r46css.indexOf('backdrop-filter') === -1, 'the new CSS has no backdrop-filter');
ok(r46css.indexOf('@keyframes') === -1, 'the new CSS adds no animations');
ok(r46css.indexOf('@media (max-width:1199px)') !== -1 && r46css.indexOf('@media (max-width:839px)') !== -1 && r46css.indexOf('@media (max-width:479px)') !== -1, 'the new CSS has the 1199 / 839 / 479 breakpoints');

/* ================= Part 1: worker + client (trimmed Repair 45 harness) ================= */
const JSON_HDR = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };
function jres(obj, status = 200) { return new Response(JSON.stringify(obj), { status, headers: JSON_HDR }); }
function clientIp() { return '1.2.3.4'; }
function rateLimited() { return false; }
const pubHosts = { 'example.com': true };
async function resolvePublic(host) {
  if (pubHosts[host]) return { ok: true, ips: ['93.184.216.34'] };
  return { ok: false, reason: 'blocked host' };
}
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
    return new Response(html, { status: res.status, headers: res.headers });
  }
}
const workerFetch = async (u) => {
  if (u === 'https://example.com/') return new Response('<html><head><title>x</title></head><body>hi</body></html>', { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } });
  return new Response('not found', { status: 404, headers: { 'content-type': 'text/html' } });
};
global.fetch = workerFetch;
eval(wk.slice(wk.indexOf('/* ---------- /api/os/proxy'), wk.indexOf('async function handleApiOs')));
const mkReq = (method, target) => ({
  method,
  headers: new Headers(),
  url: 'https://ciago-os.anuj-7af.workers.dev/api/os/proxy?url=' + encodeURIComponent(target),
});
const mkUrl = (target) => new URL('https://ciago-os.anuj-7af.workers.dev/api/os/proxy?url=' + encodeURIComponent(target));

/* Repair 46: browserProxyURL now guards via browserIsOwnOrigin — eval it first. */
eval(js.slice(js.indexOf('function browserIsOwnOrigin'), js.indexOf('function browserProxyURL')));
eval(js.slice(js.indexOf('function browserProxyURL'), js.indexOf('function browserHostInfo')));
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
    querySelectorAll() { return []; },
  };
  return pane;
}
const panes = {};
const win = {
  _brProgTok: 0,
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
const clientFetch = async (url, opts) => {
  let target = '';
  try { target = JSON.parse(opts.body).target; } catch (e) {}
  const d = canned[target];
  if (!d) throw new Error('no canned response for ' + target);
  return { json: async () => d };
};
const tick = () => new Promise(r => setTimeout(r, 50));

(async () => {
  /* Worker: its own origin is rejected with the 403 HTML error page. */
  let r = await handleProxy(mkReq('GET', 'https://ciago-os.anuj-7af.workers.dev/data/projects.json'), {}, mkUrl('https://ciago-os.anuj-7af.workers.dev/data/projects.json'));
  ok(r.status === 403, 'the worker rejects its own origin with 403');
  let body = await r.text();
  ok(body.indexOf('<!doctype html>') === 0 && /no proxy needed/.test(body), 'the 403 is a readable HTML error page, not JSON');

  /* Client: an own-origin URL frames directly — no HEAD check at all. */
  global.fetch = async () => { throw new Error('HEAD check must not run for own-origin'); };
  let tab = resetTabs('https://ciago-os.anuj-7af.workers.dev/data/projects.json');
  browserFillPane(win, tab);
  await tick();
  ok(tab.url === 'https://ciago-os.anuj-7af.workers.dev/data/projects.json', 'an own-origin URL keeps its real URL (no proxy)');
  ok(panes[1].innerHTML.indexOf('<iframe') !== -1, 'an own-origin URL is framed directly');

  /* Client: an external blocked site still auto-proxies. */
  global.fetch = clientFetch;
  canned = { 'https://github.com/AnujTiwari-SRE': { status: 200, headers: { 'x-frame-options': 'deny' } } };
  tab = resetTabs('https://github.com/AnujTiwari-SRE');
  browserFillPane(win, tab);
  await tick();
  ok(tab.url === browserProxyURL('https://github.com/AnujTiwari-SRE'), 'a blocked external site navigates the tab to the proxy URL');
  ok(panes[1].innerHTML.indexOf('<iframe') !== -1, 'the proxied page is framed');
  ok(panes[1].innerHTML.indexOf('br-blocked') === -1, 'no preview card is shown for a blocked site');

  console.log('\nAll Repair 46 revised runtime checks passed (' + pass + ' checks).');
  process.exit(0);
})().catch((e) => { console.error('RUNTIME CHECK FAILED:', e); process.exit(1); });
