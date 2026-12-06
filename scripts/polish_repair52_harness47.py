"""Repair 52 patch 4/6: scripts/check_repair47_runtime.js — rewrite section 6
(the 8px sliver opener) for the curved bump: markup/CSS assertions, and the
overlap cases with the curve geometry (x 0-28, y viewport centre +-114px).
The extracted edgeOverlapSync closes over EDGE_D in the real code, so the
harness defines it before eval. The Repair 48 sized-strip cases are gone
(no edgeSize any more)."""
import io

NEW_SECTION_6 = r"""/* ============================================================ 6. the curved bump opener (Repair 52) */
ok(html.includes('<svg id="sd-edge" aria-hidden="true"><path id="sd-edge-fill"'), 'the opener is an svg bump with a fill path');
ok(html.includes('fill="rgba(35,38,51,.78)"'), 'the bump fill is the File Explorer black-translucent value');
ok(!html.includes('id="sdEdgeGrad"') && !html.includes('id="sd-edge-line"'), 'no gradient def, no gradient line');
ok(html.includes('class="sd-edge-chev"') && html.includes('stroke="#22d3ee"'), 'the cyan chevron sits at the bump tip');
ok(css.includes('#sd-edge{position:fixed;left:0;top:0;width:160px;height:100%;pointer-events:none;overflow:visible;z-index:39'), 'the bump container is a full-height svg, no background, no flex');
ok(!css.includes('filter:drop-shadow(0 0 8px rgba(34,211,238,.3))'), 'no glow on the bump');
ok(!html.includes('sd-grip') && !css.includes('sd-grip') && !js.includes('sd-grip'), 'no grip element anywhere');
ok(!js.includes('const EDGE_REST=32') && !js.includes('function edgeTick(t)') && !js.includes('function edgeKick()') && !js.includes('edgeDrag') && !js.includes('function edgeSize(){'), 'no spring physics, no drag, no edgeSize — nothing per-frame');
ok(css.includes('#side-dock.open ~ #sd-edge{opacity:0}'), 'the bump hides when the dock is open');
/* the overlap sync still works, with the curve geometry (x 0-28, y viewport
   centre +-114px — at innerHeight 800: y 286..514). The extracted function
   closes over EDGE_D in the real code, so the harness defines it. */
global.innerHeight = 800;
const EDGE_D = 28;
windows = {};
let edgeOverlap = false;
let edgeHidden = false;
function edgeHide(v) { edgeHidden = v; }
function edgeSync() { edgeHide(edgeOverlap); } // dock closed in this harness
const fnStart = js.indexOf('    function edgeOverlapSync(){');
const fnEnd = js.indexOf('    function edgeSync()', fnStart);
eval(js.slice(fnStart, fnEnd).trim()); // defines edgeOverlapSync in this scope
const runSync = () => { edgeOverlapSync(); return edgeOverlap; };
const rect = (l, t, r, b) => ({ getBoundingClientRect: () => ({ left: l, top: t, right: r, bottom: b }), style: { display: 'flex' }, classList: { contains: () => false } });
ok(runSync() === false, 'homescreen (no windows): bump visible');
windows = { files: rect(0, 0, 1920, 800) };
ok(runSync() === true, 'maximized window (full desktop): bump hidden');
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
windows = { files: rect(0, 0, 800, 514) };
ok(runSync() === true, 'window covering the left edge down to y=514 (curve bottom): bump hidden');
edgeOverlap = false;
windows = { notes: rect(0, 0, 800, 200) };
ok(runSync() === false, 'window ending at y=200, above the curve (starts y=286): bump visible');
edgeOverlap = false;
const minWin = rect(0, 0, 1920, 800); minWin.style.display = 'none';
windows = { files: minWin };
ok(runSync() === false, 'minimized window (display none): bump visible');

"""

with io.open('scripts/check_repair47_runtime.js', encoding='utf-8') as f:
    s = f.read()
start = s.index("/* ============================================================ 6. the 8px sliver opener */")
assert start != -1, 'section 6 header not found'
end_marker = "console.log('\\nAll Repair 47 runtime checks passed (' + pass + ' checks).');"
end = s.index(end_marker, start)
assert end > start, 'end marker not found'
s = s[:start] + NEW_SECTION_6 + s[end:]
# the header comment still says "8px dock sliver" — fix it
s = s.replace("   Project Hub live terminal, DB Studio sidebar +\n   plan graph, browser history + redesign, 8px dock sliver).",
              "   Project Hub live terminal, DB Studio sidebar +\n   plan graph, browser history + redesign, 8px dock sliver\n   (Repair 52: the opener is the curved bump again).")
with io.open('scripts/check_repair47_runtime.js', 'w', encoding='utf-8') as f:
    f.write(s)
print('Repair 52 patch 4 done')
