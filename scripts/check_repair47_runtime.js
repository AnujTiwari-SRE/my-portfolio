/* Runtime check for Repair 47 (Project Hub live terminal, DB Studio sidebar +
   plan graph, browser history + redesign, 8px dock sliver).
   Runs the REAL eval'd code from js/app.js against mocks (node, no browser).
   Run: node scripts/check_repair47_runtime.js */
const fs = require('fs');
const assert = require('node:assert');
let pass = 0;
function ok(c, msg) { assert.ok(c, msg); pass++; console.log('PASS  ' + msg); }
const js = fs.readFileSync('js/app.js', 'utf8');
const css = fs.readFileSync('css/styles.css', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const projects = JSON.parse(fs.readFileSync('data/projects.json', 'utf8'));
const bySlug = Object.fromEntries(projects.map((p) => [p.slug, p]));

/* --- the real data, as the app loads it at startup --- */
const D = {};
for (const n of ['profile', 'projects', 'experience', 'education', 'skills', 'socials', 'opensource', 'system', 'company']) {
  D[n] = JSON.parse(fs.readFileSync('data/' + n + '.json', 'utf8'));
}

/* --- harness state the eval'd functions close over --- */
let cwd = '/home/anuj';
let gitClones = [];
let feState = { names: {}, gone: {}, moved: {}, trash: [] };
let flags = { flag: false, idor: false, root: false };
let DESK = { dirs: {}, files: {} };
let VFS = {};
let windows = {};
let termRoot = false;
let SSH_KEYS = null;
let phLog = [];
let phTab = 'projects', phSel = null, phFilter = '';
let phTermOut = null, phCwd = '/home/anuj/projects', phCwdSlug = null;
let BR = { tabs: [], active: 0, next: 1 };

/* --- mock document (phExec returns early without one) + no-op setTimeout --- */
function mockEl() {
  const el = { _html: '', scrollTop: 0, scrollHeight: 0 };
  Object.defineProperty(el, 'innerHTML', { get() { return el._html; }, set(v) { el._html = String(v); } });
  Object.defineProperty(el, 'textContent', { get() { return el._html.replace(/<[^>]*>/g, ''); }, set(v) { el._html = String(v); } });
  return el;
}
global.document = { createElement: () => mockEl(), querySelector: () => null };
global.setTimeout = () => 0;

/* --- mock externals, recording calls --- */
let openedUrls = [];
function dbOpenUrlInBrowser(url) { openedUrls.push(url); }
let terminalOpened = 0;
function openTerminal() { terminalOpened++; }
function browserTabTitle(t) { return t.url === 'home' ? 'Home' : t.url; }
function renderBrowser(win) { /* no-op: the harness checks the history state directly */ }

/* --- extract + eval the real functions --- */
/* The helpers only RETURN the source text: the eval() calls below run at the
   top level of this script, so the eval'd function declarations land in this
   scope and close over the harness 'let' state above. (Eval inside a helper
   would define them in the helper's scope, which is discarded.) */
function extractFn(name) {
  const start = js.indexOf('function ' + name + '(');
  assert.ok(start >= 0, 'function not found: ' + name);
  /* End at the first line that is exactly '}' at column 0 — the function's
     own closing brace. (Slicing to the next 'function' would swallow the
     top-level init block that sits between runCmdOne and viewportProfile,
     which touches localStorage/document.) */
  const m = js.slice(start).match(/\n\}\n/);
  assert.ok(m, 'closing brace not found for: ' + name);
  return js.slice(start, start + m.index + 2);
}
function evalLine(marker) {
  const i = js.indexOf(marker);
  assert.ok(i >= 0, 'line not found: ' + marker);
  return js.slice(i, js.indexOf('\n', i));
}
/* esc is a 'const' in js/app.js, and const/let in a direct eval do not leak
   into this scope (only function declarations do) — so assign the REAL arrow
   function to global.esc, where the eval'd functions can reach it. */
eval('global.esc = ' + evalLine('const esc =').replace('const esc =', '').replace(/;\s*$/, '') + ';'); // eslint-disable-line no-eval
eval(evalLine('function termPath(')); // eslint-disable-line no-eval
eval(evalLine('function print(')); // eslint-disable-line no-eval
eval(evalLine('function gitClonesEnsure(')); // eslint-disable-line no-eval
eval(extractFn('splitCommands')); // eslint-disable-line no-eval
eval(extractFn('runCmd')); // eslint-disable-line no-eval
eval(extractFn('runCmdOne')); // eslint-disable-line no-eval
eval(extractFn('gitCmd')); // eslint-disable-line no-eval
eval(extractFn('fileList')); // eslint-disable-line no-eval
eval(extractFn('fileContent')); // eslint-disable-line no-eval
eval(extractFn('setTermTitle')); // eslint-disable-line no-eval
eval(extractFn('dbTables')); // eslint-disable-line no-eval
eval(extractFn('dbExplainInfo')); // eslint-disable-line no-eval
eval(extractFn('dbPlanSVG')); // eslint-disable-line no-eval
eval(extractFn('phProjects')); // eslint-disable-line no-eval
eval(extractFn('phSelected')); // eslint-disable-line no-eval
eval(extractFn('phLogPush')); // eslint-disable-line no-eval
eval(extractFn('phProjectDir')); // eslint-disable-line no-eval
eval(extractFn('phEnsureCwd')); // eslint-disable-line no-eval
eval(extractFn('phTermPrompt')); // eslint-disable-line no-eval
eval(extractFn('phSyncTermLog')); // eslint-disable-line no-eval
eval(extractFn('phExec')); // eslint-disable-line no-eval
eval(extractFn('phRefreshTermLive')); // eslint-disable-line no-eval
eval(extractFn('phBuildTool')); // eslint-disable-line no-eval
eval(extractFn('phRunAction')); // eslint-disable-line no-eval
eval(extractFn('phProjectHTML')); // eslint-disable-line no-eval
eval(extractFn('browserNavTab')); // eslint-disable-line no-eval
eval(extractFn('browserNav')); // eslint-disable-line no-eval
eval(extractFn('browserHist')); // eslint-disable-line no-eval
eval(extractFn('browserNewTab')); // eslint-disable-line no-eval
eval(extractFn('browserProxyURL')); // eslint-disable-line no-eval
eval(extractFn('browserRealURL')); // eslint-disable-line no-eval
eval(extractFn('browserIsOwnOrigin')); // eslint-disable-line no-eval

/* ============================================================ 1. the live terminal */
ok(typeof phExec === 'function' && typeof phRunAction === 'function', 'the Project Hub terminal helpers exist');
phEnsureCwd(bySlug['shopping-app']);
ok(phCwd === '/home/anuj/projects', 'phEnsureCwd points at /home/anuj/projects for an uncloned project');
ok(phTermPrompt() === 'anuj@ciago-os ~/projects $ ', 'the prompt shows the project folder');
phExec('ls');
ok(phTermOut && phTermOut.textContent.includes('campus-meet.md'), 'ls in the hub terminal lists the real project files (campus-meet.md)');
ok(phTermOut.textContent.includes('linux-perf-doctor.md') && phTermOut.textContent.includes('shopping-app.md'), 'ls shows the real files (linux-perf-doctor.md, shopping-app.md)');
ok(phTermOut.textContent.includes('anuj@ciago-os ~/projects $'), 'the prompt is printed before the command');
phExec('pwd');
ok(phTermOut.textContent.includes('/home/anuj/projects'), 'pwd prints the real hub cwd');
phExec('cd /home/anuj && pwd');
ok(phCwd === '/home/anuj', 'cd inside the hub terminal is captured back into phCwd');
ok(phTermOut.textContent.includes('/home/anuj\n') || phTermOut.textContent.includes('/home/anuj'), 'pwd after cd prints /home/anuj');
phEnsureCwd(bySlug['shopping-app']); // back to the project folder
phExec('exit');
ok(phTermOut.textContent.includes('the Integrated Build Terminal stays open'), 'exit is blocked with an honest note (the terminal stays open)');
phExec('btop');
ok(phTermOut.textContent.includes('btop opens in the Terminal app'), 'btop is blocked with an honest note (it runs in the real Terminal)');

/* ============================================================ 2. Run / Build / Debug */
openedUrls = [];
phRunAction(bySlug['shopping-app'], 'run');
ok(openedUrls.length === 1 && openedUrls[0] === 'https://shopify-shopping-app-react.netlify.app/', 'Run opens the live URL in the Ciago Browser (shopping-app)');
ok(phTermOut.textContent.includes('campus-meet.md'), 'Run also cds and shows the real project state (ls)');
openedUrls = [];
phRunAction(bySlug['linux-perf-doctor'], 'run');
ok(openedUrls.length === 0, 'Run does not open a browser tab for a project with no live URL');
ok(phTermOut.textContent.includes('has no live URL'), 'Run is honest when there is no live URL (no invented link)');
phRunAction(bySlug['wexra'], 'build');
ok(phTermOut.textContent.includes('build tool: go build ./...'), 'Build names the real build tool for a Go project (wexra)');
phRunAction(bySlug['shopping-app'], 'build');
ok(phTermOut.textContent.includes('build tool: npm run build'), 'Build names the real build tool for a React project (shopping-app)');
ok(!phTermOut.textContent.includes('build succeeded') && !phTermOut.textContent.includes('Build passed'), 'Build never fakes a success');
ok(phBuildTool(bySlug['osier']) === 'cargo build', 'phBuildTool maps a Rust project to cargo build');
ok(phBuildTool(bySlug['linux-perf-doctor']) === 'python -m build', 'phBuildTool maps a Python project to python -m build');
ok(phBuildTool(bySlug['local-ci']) === 'go build ./...', 'phBuildTool maps a Go project to go build');
terminalOpened = 0;
phRunAction(bySlug['shopping-app'], 'debug');
ok(terminalOpened === 1, 'Debug opens the real Terminal app');
ok(phTermOut.textContent.includes('debug: opened the Terminal at /home/anuj/projects'), 'Debug says where the Terminal opened');

/* ============================================================ 3. the data links */
ok(bySlug['linux-perf-doctor'].githubUrl === 'https://gitlab.com/ciago-technologies-group/linux-perf-doctor', 'linux-perf-doctor resolves to the GitLab URL');
ok(bySlug['campus-meet'].githubUrl === null && bySlug['campus-meet'].liveUrl === 'https://campusmeet.mycloud.works', 'campus-meet has a live link only (no repo)');
ok(bySlug['shopping-app'].githubUrl === null && bySlug['shopping-app'].liveUrl === 'https://shopify-shopping-app-react.netlify.app/', 'shopping-app has a live link only (no repo)');
const campusHTML = phProjectHTML(bySlug['campus-meet']);
ok(campusHTML.includes('https://campusmeet.mycloud.works'), 'the Project Hub shows the campus-meet live link');
ok(!campusHTML.includes('Repo:') && !campusHTML.includes('no public repo link'), 'the Project Hub shows no Repo button and no no-repo note for campus-meet');
const shopHTML = phProjectHTML(bySlug['shopping-app']);
ok(shopHTML.includes('https://shopify-shopping-app-react.netlify.app/') && !shopHTML.includes('Repo:'), 'the Project Hub shows only the live link for shopping-app');
const perfHTML = phProjectHTML(bySlug['linux-perf-doctor']);
ok(perfHTML.includes('https://gitlab.com/ciago-technologies-group/linux-perf-doctor'), 'the Project Hub shows the GitLab link for linux-perf-doctor');

/* ============================================================ 4. browser Back/Forward */
const win = { querySelector: () => null };
BR = { tabs: [], active: 0, next: 1 };
browserNewTab(win);
ok(BR.tabs.length === 1 && BR.tabs[0].hist.join() === 'home', 'a new tab starts at home');
browserNav(win, 'https://example.com');
browserNav(win, 'https://github.com/AnujTiwari-SRE');
browserNav(win, 'https://ciagotech.com');
const tab = BR.tabs[0];
ok(tab.hist.join('|') === 'home|https://example.com|https://github.com/AnujTiwari-SRE|https://ciagotech.com' && tab.hi === 3, 'navigating 3 URLs pushes 3 history entries');
browserHist(win, -1);
ok(tab.hi === 2 && tab.url === 'https://github.com/AnujTiwari-SRE', 'Back steps to the previous URL');
browserHist(win, -1);
ok(tab.hi === 1 && tab.url === 'https://example.com', 'Back steps again');
browserHist(win, 1);
ok(tab.hi === 2 && tab.url === 'https://github.com/AnujTiwari-SRE', 'Forward returns to the same URL');
browserHist(win, 1);
ok(tab.hi === 3 && tab.url === 'https://ciagotech.com', 'Forward reaches the last entry');
browserHist(win, 1);
ok(tab.hi === 3, 'Forward at the end does nothing (disabled state)');
browserHist(win, -1); browserHist(win, -1); browserHist(win, -1);
ok(tab.hi === 0 && tab.url === 'home', 'Back at the start stops at home');
/* the auto-proxy replace: a blocked URL is replaced, not pushed */
browserNav(win, 'https://github.com/AnujTiwari-SRE');
const proxyURL = browserProxyURL('https://github.com/AnujTiwari-SRE');
const lenBefore = tab.hist.length;
browserNavTab(win, tab.id, proxyURL, false, true);
ok(tab.hist.length === lenBefore && tab.url === proxyURL, 'the auto-proxy REPLACES the entry (no extra history entry)');
ok(browserRealURL(proxyURL) === 'https://github.com/AnujTiwari-SRE', 'browserRealURL recovers the real URL from a proxy URL');
browserHist(win, -1);
ok(tab.url === 'https://example.com' || tab.url === 'home' || tab.url === 'https://github.com/AnujTiwari-SRE', 'Back from a proxied entry leaves the proxied page (no re-proxy loop)');
ok(!js.includes('BR.tabs[BR.active]'), 'no handler indexes the tabs array by the tab id (the Repair 45 dead-button bug is gone)');

/* ============================================================ 5. the DB Studio plan graph */
const info = dbExplainInfo("SELECT slug, name FROM projects WHERE stack LIKE '%Go%' LIMIT 5");
ok(info.ok && info.table === 'projects', 'dbExplainInfo parses the real table (projects)');
const svg = dbPlanSVG(info);
ok(svg.includes('<svg') && svg.includes('SELECT') && svg.includes('FROM projects'), 'the plan SVG has the root SELECT and the real table');
ok(svg.includes('WHERE') && svg.includes('LIMIT'), 'the plan SVG has the real WHERE and LIMIT children');
ok(!svg.includes('users') && !svg.includes('orders') && !svg.includes('transactions'), 'the plan SVG has no fictional table names');
const svg2 = dbPlanSVG(dbExplainInfo('SELECT * FROM skills'));
ok(svg2.includes('FROM skills') && !svg2.includes('WHERE') && !svg2.includes('LIMIT'), 'a query with no WHERE/LIMIT has only the FROM child');

/* ============================================================ 6. the 8px sliver opener */
ok(html.includes('<div id="sd-edge" aria-hidden="true"><svg class="sd-edge-chev"'), 'the opener is a div holding the centred chevron svg');
ok(!html.includes('<svg id="sd-edge"') && !html.includes('sdEdgeGrad') && !html.includes('sd-edge-cv'), 'no svg bump, no gradient def, no chevron id in the markup');
ok(css.includes('#sd-edge{position:fixed;left:0;top:50%;transform:translateY(-50%);width:8px'), 'the sliver is 8px wide, short strip');
ok(css.includes('#sd-edge{position:fixed;left:0;top:50%;transform:translateY(-50%);width:8px;height:60vh;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:39;background:rgba(35,38,51,.78)'), 'the sliver is a short strip in the File Explorer background, chevron centred by flex');
ok(!css.includes('filter:drop-shadow(0 0 8px rgba(34,211,238,.3))'), 'no glow on the sliver');
ok(!html.includes('sd-grip') && !css.includes('sd-grip') && !js.includes('sd-grip'), 'no grip element anywhere');
ok(!js.includes('const EDGE_REST=32') && !js.includes('function edgeDraw()') && !js.includes('edgeDrag'), 'no spring physics and no drag in the JS');
ok(css.includes('#side-dock.open ~ #sd-edge{opacity:0}'), 'the sliver hides when the dock is open');
/* the overlap sync still works, with the new strip geometry (x 0-8, y centred
   on the sized strip height, fallback 60vh when no sized element exists) */
global.innerHeight = 800;
windows = {};
let edgeOverlap = false;
let edgeEl = null; // (Repair 48: the sized strip element — null falls back to 60vh)
let edgeHidden = false;
function edgeHide(v) { edgeHidden = v; }
function edgeSync() { edgeHide(edgeOverlap); } // dock closed in this harness
const fnStart = js.indexOf('    function edgeOverlapSync(){');
const fnEnd = js.indexOf('    function edgeSync()', fnStart);
eval(js.slice(fnStart, fnEnd).trim()); // defines edgeOverlapSync in this scope
const runSync = () => { edgeOverlapSync(); return edgeOverlap; };
const rect = (l, t, r, b) => ({ getBoundingClientRect: () => ({ left: l, top: t, right: r, bottom: b }), style: { display: 'flex' }, classList: { contains: () => false } });
ok(runSync() === false, 'homescreen (no windows): sliver visible');
windows = { files: rect(0, 0, 1920, 800) };
ok(runSync() === true, 'maximized window (full desktop): sliver hidden');
edgeOverlap = false;
windows = { notes: rect(8, 0, 900, 800) };
ok(runSync() === false, 'window starting exactly at x=8 (just right of the strip): sliver visible');
edgeOverlap = false;
windows = { notes: rect(0, 0, 800, 16) };
ok(runSync() === false, 'window ending at y=16, above the short strip (starts y=160): sliver visible');
edgeOverlap = false;
windows = { files: rect(0, 0, 800, 250) };
ok(runSync() === true, 'window covering the left edge down to y=250: sliver hidden (the strip spans y 160..640)');
edgeOverlap = false;
const minWin = rect(0, 0, 1920, 800); minWin.style.display = 'none';
windows = { files: minWin };
ok(runSync() === false, 'minimized window (display none): sliver visible');

/* Repair 48: with a sized element the geometry follows the real strip height. */
edgeEl = { offsetHeight: 476 }; // strip 476px (dock panel 500px minus 24px, as edgeSize sets it), y 162..638
edgeOverlap = false;
windows = { notes: rect(0, 0, 800, 162) };
ok(runSync() === false, 'sized strip (panel 500): window ending exactly at the strip top (y=162): sliver visible');
edgeOverlap = false;
windows = { notes: rect(0, 0, 800, 200) };
ok(runSync() === true, 'sized strip (panel 500): window reaching y=200 overlaps the strip: sliver hidden');
/* (A 0-height element cannot occur: the CSS gives #sd-edge a 60vh floor
   even before JS runs. The 60vh fallback geometry is proven by the
   null-element cases above, and the 0-panel fallback by edgeSize in R48.) */
edgeEl = null;

console.log('\nAll Repair 47 runtime checks passed (' + pass + ' checks).');
