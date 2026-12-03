#!/usr/bin/env python3
"""Repair 11c: wobble pivot — single element, no tiles.

Re-watched the reference video (2026-12-03): the wobble is one smooth,
continuous bend — no visible blocks. The 3x3 tile grid (Repair 9) cut
the window into 9 layers, and on the phone they rasterize out of sync,
so the bend reads as blocks with tearing (the 1px overlap in Repair 10
could not fix that — the layers themselves are the problem).

The bend is now a single transform on the window itself: a tilt +
skew driven by the drag velocity, pivoting around the grab point like
holding a sheet of rubber, easing back to flat on release with no
overshoot (the video settles flat). One layer, compositor-only, no seams.
"""
import sys

def replace_span(path, start_marker, end_marker, new_text):
    s = open(path).read()
    a = s.index(start_marker)
    b = s.index(end_marker, a)
    open(path, "w").write(s[:a] + new_text + s[b:])
    print(f"  replaced span in {path}: {start_marker[:50]!r} .. {end_marker[:40]!r}")

def patch(path, old, new, count=1):
    s = open(path).read()
    assert s.count(old) == count, f"{path}: anchor not unique/found ({s.count(old)}): {old[:90]!r}"
    open(path, "w").write(s.replace(old, new, 1))
    print(f"  patched {path}: {old[:60]!r}...")

NEW_WOBBLE = """/* ---------- Repair 11: Wobbly Windows, single element ----------
   Re-watched the reference video: the wobble is one smooth, continuous
   bend — no visible blocks. The 3x3 tile grid cut the window into 9
   layers that rasterize out of sync on the phone, so the bend read as
   blocks with tearing. Now the bend is a single transform on the window
   itself: a tilt + skew driven by the drag velocity, pivoting around
   the grab point, easing back to flat on release with no overshoot
   (the video settles flat). One layer, compositor-only, no seams. */
const WOB_MAX_ROT = 6, WOB_MAX_SKEW = 3;
function wobbleStartDrag(el, sx, sy, ox, oy){
  const r = el.getBoundingClientRect();
  el._wob = {dragging: true, origin: {x: ox, y: oy}, lastX: sx, lastY: sy, last: performance.now(), vx: 0, vy: 0, rot: 0, sk: 0, totalDx: 0, totalDy: 0, raf: 0, onSettle: null};
  el.style.willChange = 'transform';
  /* Pivot around the grab point, like holding a sheet of rubber. */
  el.style.transformOrigin = ((sx - r.left) / r.width * 100).toFixed(1) + '% ' + ((sy - r.top) / r.height * 100).toFixed(1) + '%';
  el._wob.raf = requestAnimationFrame(() => wobbleFrame(el));
}
function wobbleFrame(el){
  const w = el._wob; if (!w) return;
  /* Velocity decays when the pointer stops, so the tilt eases back. */
  w.vx *= 0.82; w.vy *= 0.82;
  const targetRot = clampN(w.vx * 5, -WOB_MAX_ROT, WOB_MAX_ROT);
  const targetSk = clampN(w.vy * 2.5, -WOB_MAX_SKEW, WOB_MAX_SKEW);
  w.rot += (targetRot - w.rot) * 0.3;
  w.sk += (targetSk - w.sk) * 0.3;
  el.style.transform = 'translate3d(' + w.totalDx.toFixed(1) + 'px,' + w.totalDy.toFixed(1) + 'px,0) rotate(' + w.rot.toFixed(2) + 'deg) skewX(' + w.sk.toFixed(2) + 'deg)';
  if (!w.dragging){
    if (Math.abs(w.rot) < 0.05 && Math.abs(w.sk) < 0.05 && Math.abs(w.vx) < 0.01 && Math.abs(w.vy) < 0.01){
      const done = w.onSettle; w.onSettle = null;
      wobbleTeardown(el, true);
      if (done) done();
      return;
    }
  }
  w.raf = requestAnimationFrame(() => wobbleFrame(el));
}
function wobbleTeardown(el, commit){
  const w = el._wob; if (!w) return;
  if (w.raf){ cancelAnimationFrame(w.raf); w.raf = 0; }
  el.style.transform = '';
  el.style.transformOrigin = '';
  el.style.willChange = '';
  if (commit && w.origin){
    el.style.left = Math.max(0, w.origin.x + w.totalDx) + 'px';
    el.style.top = Math.max(0, w.origin.y + w.totalDy) + 'px';
  }
  el._wob = null; el._wobOrigin = null;
}
"""

# 1. Replace the tile-based wobble (model..startDrag) with the new one.
replace_span("js/app.js", "function wobbleModel(rect){", "/* Maximize / unmaximize:", NEW_WOBBLE)

# 2. The drag handler: feed velocity + total displacement into the wobble,
#    instead of accumulating pointer deltas into a spring model.
patch("js/app.js",
  "    else if(el._wob){ const w=el._wob; w.pendX += e.clientX - w.lastX; w.pendY += e.clientY - w.lastY; w.lastX = e.clientX; w.lastY = e.clientY; }",
  "    else if(el._wob){ const w=el._wob; const now=performance.now(); const dt=Math.max(1, now - w.last); w.vx=(e.clientX - w.lastX)/dt; w.vy=(e.clientY - w.lastY)/dt; w.last=now; w.lastX=e.clientX; w.lastY=e.clientY; w.totalDx=dx; w.totalDy=dy; }")

# 3. The Repair 9 wobble header comment mentions the grid/tiles — correct it.
patch("js/app.js",
  "/* ---------- Repair 9: Wobbly Windows, ported from Compiz (wobbly.c) ----------\n   4x4 spring grid, MASS 15, friction 3, spring_k 8, 15ms substeps; the\n   top-middle point is the anchor for a titlebar grab (modelSetTopAnchor)\n   and stays put while the springs pull the rest of the grid. The window\n   is translated by the pointer delta (modelMove) and the far parts lag.\n   Rendered as 3x3 tiles, each a clone of the window, with a CSS matrix()\n   from the affine fit of its three corners. */",
  "/* ---------- Repair 9: Wobbly Windows (Compiz wobbly.c) ----------\n   The Compiz model (4x4 spring grid, MASS 15, friction 3, spring_k 8,\n   anchor-only pointer follow) is documented in ~/workspace/compiz-src/.\n   Repair 11 renders it as a single tilt+skew transform on the window\n   itself — the 3x3 tile grid read as blocks with tearing on the phone. */")

# 4. Remove the now-unused tile CSS.
patch("css/styles.css",
  """.wob-layer{position:fixed;inset:0;pointer-events:none;z-index:6000}
.wob-tile{position:absolute;overflow:hidden;will-change:transform;transform-origin:top left;contain:paint}
.wob-clip{flex:none}
""",
  "")
patch("css/styles.css",
  """/* Repair 9b/11: a wobble tile must NOT carry the window's live backdrop
   blur — one blur per tile, re-rendered every frame, is what made the
   whole OS stutter during an animation. (The genie no longer uses strips.) */
.wob-tile .window{backdrop-filter:none !important;-webkit-backdrop-filter:none !important;background:rgba(35,38,51,.94) !important}""",
  "")

print("polish_repair11c_wobble: ok")
