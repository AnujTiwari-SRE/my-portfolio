#!/usr/bin/env python3
"""Repair 11b: genie pivot — single element, no strips.

Re-watched the reference video (2026-12-03): the genie is ONE smooth,
continuous funnel — no visible blocks. The strip approach (Repair 9) cut
the window into 10 separate layers, and on the phone the layers rasterize
out of sync, so the funnel reads as blocks with tearing (the 1px overlap
in Repair 10 could not fix that — the layers themselves are the problem).

The funnel is now drawn on the window itself: a clip-path polygon sampled
from the same Compiz geometry (magiclamp.c — preShape, stretch,
postStretch, sigmoid x-pull) plus a translate+scale that carries it to
the dock icon. One layer, no seams, and the backdrop blur is off while
it runs (the blur was re-rendered on every clip change). The content is
clipped rather than stretched, but the silhouette is the true Magic Lamp
funnel and it stays smooth.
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

NEW_GENIE = """/* ---------- Repair 11: Magic Lamp, single element ----------
   Re-watched the reference video: the genie is one smooth, continuous
   funnel — no visible blocks. The strip approach cut the window into
   separate layers that rasterize out of sync on the phone, so the
   funnel read as blocks with tearing. Now the funnel is a clip-path
   polygon sampled from the same Compiz geometry, plus a
   translate+scale that carries it to the dock icon. One layer, no
   seams; the backdrop blur is off while it runs. */
const GENIE_CLIP_ROWS = 20; /* polygon points per side — a fine, smooth funnel outline */
function genieClipPoly(g, rect, icon, p){
  const left = [], right = [];
  for (let i = 0; i <= GENIE_CLIP_ROWS; i++){
    const r = genieRowGeom(g, rect, icon, i / GENIE_CLIP_ROWS, p);
    const y = Math.max(0, Math.min(rect.h, r.y - rect.y));
    left.push((r.xl - rect.x).toFixed(1) + 'px ' + y.toFixed(1) + 'px');
    right.push((r.xr - rect.x).toFixed(1) + 'px ' + y.toFixed(1) + 'px');
  }
  return 'polygon(' + left.join(',') + ',' + right.reverse().join(',') + ')';
}
function genieTeardown(el){
  if (el._genieRaf){ cancelAnimationFrame(el._genieRaf); el._genieRaf = 0; }
  el.style.clipPath = '';
  el.style.transform = '';
  el.style.transformOrigin = '';
  el.style.willChange = '';
  if (el._genieBlur !== undefined){
    el.style.backdropFilter = el._genieBlur;
    el.style.webkitBackdropFilter = el._genieBlurW;
    el._genieBlur = undefined;
  }
  el.style.visibility = '';
}
function genieRun(id, toMin){
  const el=windows[id]; if(!el) return;
  if(REDUCED_MOTION){ genieTeardown(el); el.style.display=toMin?'none':'flex'; el._genieP=toMin?1:0; updateTaskbar(); return; }
  genieTeardown(el);
  const rect0 = el.getBoundingClientRect();
  const rect = {x: rect0.left, y: rect0.top, w: rect0.width, h: rect0.height};
  const icon = dockIconRectFor(id);
  const g = genieGeom(rect, icon);
  /* Blur off while animating: it is re-rendered on every clip change. */
  el._genieBlur = el.style.backdropFilter; el._genieBlurW = el.style.webkitBackdropFilter;
  el.style.backdropFilter = 'none'; el.style.webkitBackdropFilter = 'none';
  el.style.willChange = 'transform, clip-path';
  el.style.transformOrigin = 'top left';
  const from=(typeof el._genieP==='number')?el._genieP:(toMin?0:1);
  const to=toMin?1:0;
  const start=performance.now(), DUR=800;
  const cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2;
  const icx = icon.x + icon.w / 2, icy = icon.y + icon.h / 2;
  const step=now=>{
    const p=clampN((now-start)/DUR,0,1);
    const cur=from+(to-from)*p;
    el._genieP=cur;
    el.style.clipPath = genieClipPoly(g, rect, icon, cur);
    /* Carry the funnel to the icon: shrink toward the icon's size and
       move the window's centre onto the icon's centre. */
    const s = 1 - cur * (1 - Math.min(1, icon.w / rect.w));
    const tx = (icx - cx) * cur - rect.w * (s - 1) / 2;
    const ty = (icy - cy) * cur - rect.h * (s - 1) / 2;
    el.style.transform = 'translate(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px) scale(' + s.toFixed(3) + ')';
    if(p<1){ el._genieRaf=requestAnimationFrame(step); return; }
    el._genieRaf=0;
    genieTeardown(el);
    if(toMin){ el.style.display='none'; updateTaskbar(); }
    else { el._genieP=0; focusWin(id); updateTaskbar(); }
  };
  el._genieRaf=requestAnimationFrame(step);
}
"""

# 1. Replace the strip-based genie (buildStrips..genieRun) with the new one.
replace_span("js/app.js", "function genieBuildStrips(el){", "function genieMinimize(id){", NEW_GENIE)

# 2. GENIE_ROWS is gone (the clip samples GENIE_CLIP_ROWS points instead).
patch("js/app.js",
  "const GENIE_ROWS = 11; /* Compiz default grid res is 100; 10 strips is smooth in a browser and a third fewer layers (Repair 9b) */",
  "/* GENIE_ROWS is gone (Repair 11): no strips any more — the funnel is a\n   clip-path polygon sampled at GENIE_CLIP_ROWS points per side. */")

# 3. The Repair 9 header comment mentions strips — correct it.
patch("js/app.js",
  "   distance from the icon. Rendered as horizontal strips (clones of the\n   window, transform-only) so it stays on the compositor at 60fps. */",
  "   distance from the icon. Repair 11 renders the outline as a clip-path\n   polygon on the window itself (one layer, no strips, no tearing). */")

# 4. Remove the now-unused strip CSS.
patch("css/styles.css",
  """.genie-layer{position:fixed;inset:0;pointer-events:none;z-index:6000}
.genie-strip{position:absolute;overflow:hidden;will-change:transform;transform-origin:top left;contain:paint}
.genie-clip{flex:none}
""",
  "")
patch("css/styles.css",
  """/* Repair 9b: the animation clones must NOT carry the window's live backdrop
   blur — one blur per strip/tile, re-rendered every frame, is what made the
   whole OS stutter during an animation. A solid glass background reads the
   same at animation speed. */
.genie-strip .window,.wob-tile .window{backdrop-filter:none !important;-webkit-backdrop-filter:none !important;background:rgba(35,38,51,.94) !important}""",
  """/* Repair 9b/11: a wobble tile must NOT carry the window's live backdrop
   blur — one blur per tile, re-rendered every frame, is what made the
   whole OS stutter during an animation. (The genie no longer uses strips.) */
.wob-tile .window{backdrop-filter:none !important;-webkit-backdrop-filter:none !important;background:rgba(35,38,51,.94) !important}""")

print("polish_repair11b_genie: ok")
