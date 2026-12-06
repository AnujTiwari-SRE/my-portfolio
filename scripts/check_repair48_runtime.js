/* Runtime check for Repair 48 (short dock opener, wider DB Studio sidebar +
   collapsible tree + icon rail, wider Project Hub panel).
   Runs the REAL eval'd code from js/app.js against mocks (node, no browser).
   Run: node scripts/check_repair48_runtime.js */
const fs = require('fs');
const assert = require('node:assert');
let pass = 0;
function ok(c, msg) { assert.ok(c, msg); pass++; console.log('PASS  ' + msg); }
const js = fs.readFileSync('js/app.js', 'utf8');
const css = fs.readFileSync('css/styles.css', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');

/* --- Real data, as the app reads it --- */
const D = {
  projects: JSON.parse(fs.readFileSync('data/projects.json', 'utf8')),
  experience: JSON.parse(fs.readFileSync('data/experience.json', 'utf8')),
  skills: JSON.parse(fs.readFileSync('data/skills.json', 'utf8')),
};
const escStart = js.indexOf('const esc = ') + 'const esc = '.length;
const esc = eval(js.slice(escStart, js.indexOf('\n', escStart))); // eslint-disable-line no-eval

/* ================= 1. the opener: short strip, File Explorer bg, chevron ================= */
ok(html.includes('<div id="sd-edge" aria-hidden="true"><svg class="sd-edge-chev"'), 'the opener div holds the centred chevron svg');
ok(html.includes('stroke="#22d3ee"'), 'the chevron is our cyan');
ok(css.includes('#sd-edge{position:fixed;left:0;top:50%;transform:translateY(-50%);width:8px;height:60vh;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:39;background:rgba(35,38,51,.78)'), 'the strip is 8px wide, short (60vh fallback), flex-centred, File Explorer background');
ok(!css.includes('linear-gradient(180deg,#22d3ee,#8b5cf6)'), 'the blue gradient is gone from the opener');
ok(!css.includes('filter:drop-shadow(0 0 8px rgba(34,211,238,.3))'), 'no glow on the strip');
ok(css.includes('#sd-edge-hit{position:fixed;left:0;top:50%;transform:translateY(-50%);width:24px;height:60vh'), 'the hit area is the same short height');
ok(css.includes('#side-dock.open ~ #sd-edge{opacity:0}'), 'the strip hides when the dock is open');
ok(js.includes('function edgeSize(){'), 'edgeSize exists');
ok(js.includes("window._edgeSize=edgeSize;"), 'edgeSize is exposed for dock re-renders');
ok(js.includes("addEventListener('resize',()=>{ edgeSize(); edgeOverlapSync(); });"), 'resize re-sizes the strip');

/* --- edgeSize behaviour: the REAL function, against mocks --- */
global.innerHeight = 800;
let mockPanel = { offsetHeight: 500 };
global.document = { getElementById: (id) => (id === 'side-dock-panel' ? mockPanel : null) };
let edgeEl = { style: {} };
let edgeHit = { style: {} };
const sizeStart = js.indexOf('    function edgeSize(){');
const sizeEnd = js.indexOf('\n    }', sizeStart) + 6;
eval(js.slice(sizeStart, sizeEnd).trim()); // defines edgeSize in this scope
edgeSize();
ok(edgeEl.style.height === '476px' && edgeHit.style.height === '476px', 'panel 500px -> strip 476px (panel minus 24px)');
mockPanel = { offsetHeight: 0 };
edgeSize();
ok(edgeEl.style.height === '480px', 'panel height 0 -> 60vh fallback (480px at 800px viewport)');
mockPanel = { offsetHeight: 100 };
edgeSize();
ok(edgeEl.style.height === '480px', 'panel height 100 (< 120) -> 60vh fallback');
mockPanel = { offsetHeight: 1000 };
edgeSize();
ok(edgeEl.style.height === '976px', 'panel 1000px -> strip 976px');
mockPanel = null;
edgeSize();
ok(edgeEl.style.height === '480px', 'no panel element at all -> 60vh fallback');
global.innerHeight = 600;
mockPanel = { offsetHeight: 0 };
edgeSize();
ok(edgeEl.style.height === '360px', '60vh fallback follows the viewport (600px -> 360px)');
global.innerHeight = 800;

/* --- edgeOverlapSync behaviour: the REAL function, short-strip geometry --- */
let windows = {};
let edgeOverlap = false;
let edgeHidden = false;
function edgeHide(v) { edgeHidden = v; }
function edgeSync() { edgeHide(edgeOverlap); } // dock closed in this harness
const fnStart = js.indexOf('    function edgeOverlapSync(){');
const fnEnd = js.indexOf('    function edgeSync()', fnStart);
eval(js.slice(fnStart, fnEnd).trim()); // defines edgeOverlapSync in this scope
const runSync = () => { edgeOverlapSync(); return edgeOverlap; };
const rect = (l, t, r, b) => ({ getBoundingClientRect: () => ({ left: l, top: t, right: r, bottom: b }), style: { display: 'flex' }, classList: { contains: () => false } });
edgeEl = null; // no sized element -> 60vh fallback, strip y 160..640
windows = {};
ok(runSync() === false, 'homescreen (no windows): strip visible');
windows = { files: rect(0, 0, 1920, 800) };
ok(runSync() === true, 'maximized window: strip hidden');
edgeOverlap = false;
windows = { notes: rect(0, 0, 800, 100) };
ok(runSync() === false, 'window covering only the top (ends y=100, strip starts y=160): strip visible');
edgeOverlap = false;
windows = { notes: rect(0, 300, 800, 500) };
ok(runSync() === true, 'window covering the strip in the middle: strip hidden');
edgeOverlap = false;
windows = { notes: rect(8, 0, 900, 800) };
ok(runSync() === false, 'window starting exactly at x=8 (just right of the strip): strip visible');
edgeEl = { offsetHeight: 476 }; // sized strip 476px (dock panel 500px minus 24px, as edgeSize sets it), y 162..638
edgeOverlap = false;
windows = { notes: rect(0, 0, 800, 162) };
ok(runSync() === false, 'sized strip (panel 500): window ending exactly at the strip top (y=162): strip visible');
edgeOverlap = false;
windows = { notes: rect(0, 0, 800, 200) };
ok(runSync() === true, 'sized strip (panel 500): window reaching y=200 overlaps the strip: strip hidden');
edgeEl = null;

/* ================= 2. the DB Studio tree: nested collapsible groups ================= */
/* Eval the real DB layer (dbTables..dbTermPush), as the Repair 46 revised
   harness does — the slice includes dbCollapsed + dbTreeHTML. NOTE: const/let
   in a direct eval do not leak into this scope, so dbCollapsed cannot be
   set from here — to test a collapsed state, re-eval the slice with the
   mutation appended (same eval, so it sees dbCollapsed); the re-defined
   dbTreeHTML closes over the mutated state. */
/* Repair 49: dbTreeHTML now calls icon() for the tree-row icons — eval
   the real ICONS + icon() first (same as the Repair 49 harness). */
eval(js.slice(js.indexOf('const ICONS={'), js.indexOf('/* ---------- Aero icons'))); // eslint-disable-line no-eval
const dbSlice = js.slice(js.indexOf('function dbTables(){'), js.indexOf('function openDBStudio(){'));
eval(dbSlice); // eslint-disable-line no-eval
let tree = dbTreeHTML();
ok(tree.includes('data-dbtoggle="conn"') && tree.includes('data-dbtoggle="local"') && tree.includes('data-dbtoggle="dbs"'), 'Connections / local / Databases have chevrons');
ok(tree.includes('data-dbtoggle="portfolio"') && tree.includes('data-dbtoggle="schemas"') && tree.includes('data-dbtoggle="public"'), 'portfolio / Schemas / public have chevrons');
ok(tree.includes('data-dbtoggle="tables"') && tree.includes('data-dbtoggle="views"') && tree.includes('data-dbtoggle="funcs"') && tree.includes('data-dbtoggle="relviews"'), 'Tables / Views / Functions / Relational Views have chevrons');
ok(tree.includes('data-dbtoggle="tbl:projects"') && tree.includes('data-dbtoggle="tbl:experience"') && tree.includes('data-dbtoggle="tbl:skills"'), 'each table has a chevron for its columns');
ok(!tree.includes('collapsed'), 'default state is expanded (no collapsed group)');
ok(tree.includes('ciago_local (in-memory)') && tree.includes('portfolio') && tree.includes('public'), 'the real connection path is intact');
ok(tree.includes('— none in this local demo'), 'Views / Functions honestly show none');
ok(tree.indexOf('users') === -1 && tree.indexOf('orders') === -1, 'no fictional tables from the reference image');
ok(tree.includes('<button class="db-tbl" data-dbt="projects"') && tree.includes('data-dbt="experience"') && tree.includes('data-dbt="skills"'), 'table-name buttons intact (click still builds the query)');
ok(tree.includes('data-dbc="projects.slug"') && tree.includes('data-dbc="skills.category"'), 'column buttons intact (click still inserts the column)');
eval(dbSlice + '\n dbCollapsed["tables"] = true;'); // eslint-disable-line no-eval
tree = dbTreeHTML();
ok(tree.includes('<div class="db-group collapsed" data-dbg="tables">'), 'collapsing Tables marks its group collapsed');
ok(tree.includes('data-dbt="projects"'), 'collapsing hides via CSS only — the table buttons are still in the HTML');
eval(dbSlice + '\n dbCollapsed["tables"] = true;\n dbCollapsed["tbl:projects"] = true;'); // eslint-disable-line no-eval
tree = dbTreeHTML();
ok(tree.includes('<div class="db-group collapsed" data-dbg="tbl:projects">'), 'collapsing a table marks its column group collapsed');
ok(tree.includes('data-dbc="projects.slug"'), 'a collapsed table still keeps its columns in the HTML');
eval(dbSlice); // reset: fresh dbCollapsed
tree = dbTreeHTML();
ok(!tree.includes('collapsed'), 'toggling back expands everything again');
ok(js.includes("const xg=e.target.closest('[data-dbtoggle]');"), 'the delegated click handler has the toggle branch');
const clickStart = js.indexOf('b._dbClick=(e)=>{');
const clickEnd = js.indexOf("b.addEventListener('click', b._dbClick);", clickStart);
const clickFn = js.slice(clickStart, clickEnd);
ok(clickFn.indexOf('[data-dbtoggle]') !== -1 && clickFn.indexOf('[data-dbtoggle]') < clickFn.indexOf('[data-dbt]'), 'the toggle branch runs before the table-name branch');
ok(js.includes("tree.querySelectorAll('.db-group[data-dbg^=\"tbl:\"]')"), 'the search filter works on nested table groups');
ok(css.includes('.db-tree.db-filtering .db-group.collapsed>.db-children{display:block}'), 'filtering forces collapsed groups open');

/* --- sidebar + rail: source + CSS --- */
ok(css.includes('.db-side{width:332px;flex-shrink:0;display:flex;flex-direction:row;overflow:hidden;overflow-x:hidden;border-right:1px solid var(--border);background:rgba(35,38,51,.72)}'), 'the sidebar is 332px (the opened dock width), same translucent background');
ok(css.includes('.db-side .db-tree-body{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;scrollbar-width:none}'), 'the tree body scrolls vertically only, with its scrollbar hidden (Repair 50)');
ok(css.includes('.db-tree{font-size:13px;overflow-x:hidden}'), 'the tree never scrolls on x');
ok(css.includes('.db-node{padding:3px 0;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'), 'tree rows stay on one line (no wrapping)');
ok(js.includes('class="db-rail"') && js.includes("icon('database')") && js.includes("icon('search')") && js.includes("icon('terminal')") && js.includes("icon('branch')") && js.includes("icon('info')") && js.includes("icon('gear')"), 'the icon rail exists with the image icons');
ok(js.includes('class="db-side-main"'), 'the rail sits beside the sidebar content');
ok(css.includes('.db-rail{flex-shrink:0;width:52px;'), 'the rail is a narrow 52px strip');
ok(js.includes("b.querySelectorAll('.db-rail-ico[data-db-mtab]')"), 'the tab handler syncs the rail active state');
ok(css.includes('.db-wrap[data-mtab="tree"] .db-panel-tree{display:block}'), 'rail view switching works on desktop');
ok(css.includes('.db-children{padding-left:14px}') && css.includes('.db-group.collapsed>.db-children{display:none}'), 'collapsed groups hide their children');
ok(css.includes('.db-chev svg{width:10px;height:10px;transition:transform .15s ease}'), 'the chevron rotates on toggle (transition only, no animation loop)');

/* ================= 3. the Project Hub side panel ================= */
ok(css.includes('.ph-side{width:280px;'), 'the panel is 280px on desktop');
ok(css.includes('.ph-side{width:190px}'), 'the tablet rail stays narrower');
ok(css.includes('.ph-side{display:none}'), 'the panel still hides on phones');

console.log('\nAll Repair 48 runtime checks passed (' + pass + ' checks).');
