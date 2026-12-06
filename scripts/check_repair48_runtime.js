/* Runtime check for Repair 48 (wider DB Studio sidebar +
   collapsible tree + icon rail, wider Project Hub panel).
   Repair 52: the opener section now checks the curved bump (edgeDraw).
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

/* ================= 1. the opener: curved bump back, File Explorer bg, chevron (Repair 52) ================= */
ok(html.includes('<svg id="sd-edge" aria-hidden="true"><path id="sd-edge-fill"'), 'the opener is an svg bump with a fill path');
ok(html.includes('fill="rgba(35,38,51,.78)"'), 'the bump fill is the File Explorer black-translucent value');
ok(!html.includes('id="sdEdgeGrad"') && !html.includes('id="sd-edge-line"'), 'no gradient def, no gradient line');
ok(html.includes('class="sd-edge-chev"') && html.includes('stroke="#22d3ee"'), 'the cyan chevron sits at the bump tip');
ok(css.includes('#sd-edge{position:fixed;left:0;top:0;width:160px;height:100%;pointer-events:none;overflow:visible;z-index:39'), 'the bump container is a full-height svg, no background, no flex');
ok(!css.includes('linear-gradient(180deg,#22d3ee,#8b5cf6)'), 'the blue gradient is gone from the opener');
ok(!css.includes('filter:drop-shadow(0 0 8px rgba(34,211,238,.3))'), 'no glow on the bump');
ok(css.includes('#sd-edge-hit{position:fixed;left:0;top:50%;transform:translateY(-50%);width:46px;height:210px'), 'the hit area is 46x210');
ok(css.includes('#side-dock.open ~ #sd-edge{opacity:0}'), 'the bump hides when the dock is open');
ok(js.includes('function edgeDraw(){') && js.includes('const EDGE_D=28;'), 'edgeDraw exists and draws the static 28px curve');
ok(!js.includes('function edgeSize(){') && !js.includes('window._edgeSize'), 'edgeSize is gone — the fixed curve needs no sizing');
ok(js.includes("addEventListener('resize',()=>{ edgeDraw(); edgeOverlapSync(); });"), 'resize re-draws the static curve');

/* --- edgeDraw behaviour: the REAL function, against mocks --- */
global.innerHeight = 800;
const EDGE_D = 28; // edgeDraw closes over this in the real code
const attrs = {};
function mockPath() { return { setAttribute: (k, v) => { attrs[k] = v; } }; }
let mockFill = mockPath(), mockCv = mockPath();
global.document = { getElementById: (id) => (id === 'sd-edge-fill' ? mockFill : id === 'sd-edge-cv' ? mockCv : null) };
const drawStart = js.indexOf('    function edgeDraw(){');
const drawEnd = js.indexOf('\n    }', drawStart) + 6;
eval(js.slice(drawStart, drawEnd).trim()); // defines edgeDraw in this scope
edgeDraw();
ok(attrs.d === 'M0 286 C0 354.4,28 343,28 400 C28 457,0 445.6,0 514Z', 'innerHeight 800: the fill path is the Repair 34 bezier bump, y 286..514');
ok(attrs.transform === 'translate(15 400) scale(1.155)', 'innerHeight 800: the chevron sits at the bump tip (x 15, y 400)');
global.innerHeight = 600;
edgeDraw();
ok(attrs.d === 'M0 186 C0 254.39999999999998,28 243,28 300 C28 357,0 345.6,0 414Z', 'innerHeight 600: the curve re-centres on the viewport, y 186..414');
ok(attrs.transform === 'translate(15 300) scale(1.155)', 'innerHeight 600: the chevron follows the centre');
global.innerHeight = 800;

/* --- edgeOverlapSync behaviour: the REAL function, curve geometry --- */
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
windows = {};
ok(runSync() === false, 'homescreen (no windows): bump visible');
windows = { files: rect(0, 0, 1920, 800) };
ok(runSync() === true, 'maximized window: bump hidden');
edgeOverlap = false;
windows = { notes: rect(0, 0, 800, 100) };
ok(runSync() === false, 'window covering only the top (ends y=100, curve starts y=286): bump visible');
edgeOverlap = false;
windows = { notes: rect(0, 300, 800, 500) };
ok(runSync() === true, 'window covering the curve in the middle: bump hidden');
edgeOverlap = false;
windows = { notes: rect(28, 0, 900, 800) };
ok(runSync() === false, 'window starting exactly at x=28 (just right of the curve): bump visible');
edgeOverlap = false;
windows = { notes: rect(0, 0, 800, 286) };
ok(runSync() === false, 'window ending exactly at the curve top (y=286): bump visible');
edgeOverlap = false;
windows = { notes: rect(0, 0, 800, 287) };
ok(runSync() === true, 'window reaching y=287 overlaps the curve: bump hidden');
edgeOverlap = false;
const minWin = rect(0, 0, 1920, 800); minWin.style.display = 'none';
windows = { files: minWin };
ok(runSync() === false, 'minimized window (display none): bump visible');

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
