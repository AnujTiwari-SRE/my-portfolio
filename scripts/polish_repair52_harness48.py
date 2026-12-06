"""Repair 52 patch 5/6: scripts/check_repair48_runtime.js — rewrite section 1
(the short-strip opener + edgeSize behaviour + short-strip overlap) for the
curved bump + edgeDraw behaviour + curve overlap. edgeDraw is extracted from
the REAL js/app.js and run against mocks: it closes over EDGE_D in the real
code, so the harness defines it before eval. Expected path strings are the
exact JS float output (verified in node: at 600px the 254.4 term prints
254.39999999999998)."""
import io

NEW_SECTION_1 = r"""/* ================= 1. the opener: curved bump back, File Explorer bg, chevron (Repair 52) ================= */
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

"""

with io.open('scripts/check_repair48_runtime.js', encoding='utf-8') as f:
    s = f.read()
start = s.index("/* ================= 1. the opener: short strip, File Explorer bg, chevron ================= */")
assert start != -1, 'section 1 header not found'
end_marker = "/* ================= 2. the DB Studio tree: nested collapsible groups ================= */"
end = s.index(end_marker, start)
assert end > start, 'section 2 header not found'
s = s[:start] + NEW_SECTION_1 + s[end:]
# header comment: the opener is no longer the short strip
s = s.replace("/* Runtime check for Repair 48 (short dock opener, wider DB Studio sidebar +\n   collapsible tree + icon rail, wider Project Hub panel).",
              "/* Runtime check for Repair 48 (wider DB Studio sidebar +\n   collapsible tree + icon rail, wider Project Hub panel).\n   Repair 52: the opener section now checks the curved bump (edgeDraw).")
with io.open('scripts/check_repair48_runtime.js', 'w', encoding='utf-8') as f:
    f.write(s)
print('Repair 52 patch 5 done')
