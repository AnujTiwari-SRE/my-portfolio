#!/usr/bin/env python3
"""Repair 38 Part 3 — Wobble 'tear': replace the 9-tile clone render with a
single-layer clip-path polygon on the window itself.

The spring model is UNCHANGED (WOB_GRID=4, MASS=15, FRICTION=3, K=8,
wobbleModel/wobbleStep/wobbleRestError, the drag feel, the flat path,
the settle condition). Only the RENDERING changes: no more
wobbleBuildTiles (9 cloned tiles, each with its own matrix — adjacent
tiles moved differently, so seams/'tear' appeared between them). Now
wobbleRenderClip applies ONE clip-path polygon (the grid's outer ring,
in the window's own box coordinates) + the drag translate to the window
element itself — the same proven pattern as the genie's single
clip-path polygon. Two cheap style writes per frame, no clones, no
extra layers, content intact. The dead tile CSS rules go too.
"""
import sys

P = 'js/app.js'
s = open(P, encoding='utf-8').read()

# 1) Rewrite the Repair 9 header comment (it describes the tile version).
old_comment = """/* ---------- Repair 9: Wobbly Windows (Compiz wobbly.c) ----------
   The Compiz model (4x4 spring grid, MASS 15, friction 3, spring_k 8,
   anchor-only pointer follow) is documented in ~/workspace/compiz-src/.
   Repair 12: REVERTED to the Repair 10 tile version at the user's
   request (2026-12-04) — the single-layer tilt from Repair 11 was a
   rigid rotate and felt stiff; the tile version bends the window like
   a page (each of the 9 tiles deformed by its own matrix from the
   spring grid), which the user says was a very smooth transition.
   The one 11b protection kept: a full-screen window drags FLAT. */"""
new_comment = """/* ---------- Repair 9: Wobbly Windows (Compiz wobbly.c) ----------
   The Compiz model (4x4 spring grid, MASS 15, friction 3, spring_k 8,
   anchor-only pointer follow) is documented in ~/workspace/compiz-src/.
   Repair 38: the spring model is UNCHANGED (same grid, same constants,
   same drag feel the user likes), but the window is no longer cloned
   into 9 tiles — adjacent tiles moved differently, so visible seams
   ("tear") appeared between them. Now the window stays ONE element and
   only its OUTLINE wobbles: each frame a single clip-path polygon
   (the grid's outer ring) plus the drag translate, the same proven
   pattern as the genie's single clip-path polygon. No tiles, no seams,
   content intact. A full-screen window still drags FLAT. */"""
assert s.count(old_comment) == 1, 'wobble header comment not found/unique'
s = s.replace(old_comment, new_comment)

# 2) Replace wobbleBuildTiles + wobbleRenderTiles with wobbleRenderClip.
#    Anchor: from the start of wobbleBuildTiles to the rest-error comment.
start = s.index('function wobbleBuildTiles(el){')
end = s.index('/* How far the grid is from its rest shape (relative to the anchor). */')
new_render = """/* Single-layer wobble render: one clip-path polygon (the grid's outer
   ring, in the window's own box coordinates) + the drag translate.
   Two cheap style writes per frame, no clones, no extra layers. The
   polygon points are grid points minus the drag-start rect minus the
   drag translate, so the visible outline follows the spring grid. */
function wobbleRenderClip(el, m, rect, dx, dy){
  const at=(gx,gy)=>m.pts[gy*WOB_GRID+gx];
  const ring=[[0,0],[1,0],[2,0],[3,0],[3,1],[3,2],[3,3],[2,3],[1,3],[0,3],[0,2],[0,1]];
  let s='polygon(';
  for(let i=0;i<ring.length;i++){
    const p=at(ring[i][0],ring[i][1]);
    if(i) s+=',';
    s+=(p.x-rect.x-dx).toFixed(1)+'px '+(p.y-rect.y-dy).toFixed(1)+'px';
  }
  el.style.clipPath=s+')';
  el.style.transform='translate3d('+dx.toFixed(1)+'px,'+dy.toFixed(1)+'px,0)';
}
"""
s = s[:start] + new_render + s[end:]

# 3) wobbleTeardown: no layer to remove, no visibility to restore;
#    clear the clip-path instead.
old_td = """  if (w.layer){ w.layer.remove(); w.layer = null; }
  el.style.visibility = '';
  el.style.transform = '';"""
new_td = """  el.style.clipPath = '';
  el.style.transform = '';"""
assert s.count(old_td) == 1, 'wobbleTeardown anchor not found/unique'
s = s.replace(old_td, new_td)

# 4) wobbleFrame: render the clip, not the tiles.
old_fr = "  const vel = wobbleStep(w.model, dt);\n  wobbleRenderTiles(w.built, w.model);"
new_fr = "  const vel = wobbleStep(w.model, dt);\n  wobbleRenderClip(el, w.model, w.rect, w.totalDx, w.totalDy);"
assert s.count(old_fr) == 1, 'wobbleFrame anchor not found/unique'
s = s.replace(old_fr, new_fr)

# 5) wobbleStartDrag: no tile layer, no hiding the element; keep the
#    window visible and render the clip from the rest model. The rect
#    (drag-start bounding box) is stored for the clip-path math.
old_sd = """  const model = wobbleModel({x: r.left, y: r.top, w: r.width, h: r.height});
  const built = wobbleBuildTiles(el);
  el.style.visibility = 'hidden';
  el._wob = {model, built, layer: built.layer, raf: 0, pendX: 0, pendY: 0, totalDx: 0, totalDy: 0, last: 0, lastX: sx, lastY: sy, dragging: true, origin: {x: ox, y: oy}, onSettle: null};
  wobbleRenderTiles(built, model);
  el._wob.raf = requestAnimationFrame(() => wobbleFrame(el));"""
new_sd = """  const model = wobbleModel({x: r.left, y: r.top, w: r.width, h: r.height});
  const rect = {x: r.left, y: r.top, w: r.width, h: r.height};
  el._wob = {model, rect, raf: 0, pendX: 0, pendY: 0, totalDx: 0, totalDy: 0, last: 0, lastX: sx, lastY: sy, dragging: true, origin: {x: ox, y: oy}, onSettle: null};
  el.style.willChange = 'transform';
  wobbleRenderClip(el, model, rect, 0, 0);
  el._wob.raf = requestAnimationFrame(() => wobbleFrame(el));"""
assert s.count(old_sd) == 1, 'wobbleStartDrag anchor not found/unique'
s = s.replace(old_sd, new_sd)

# 6) Fix the stale 'tile wobble' comment in the drag mousemove handler.
old_cmt = "/* Repair 12: the tile wobble moves ONLY the anchor with the pointer; the springs drag the rest (the lag is the wobble) */"
new_cmt = "/* the wobble moves ONLY the anchor with the pointer; the springs drag the rest (the lag is the wobble) */"
assert s.count(old_cmt) == 1, 'drag comment anchor not found/unique'
s = s.replace(old_cmt, new_cmt)

open(P, 'w', encoding='utf-8').write(s)
print('Part 3 JS applied: tiles gone, single clip-path wobble render')

# 7) CSS: remove the dead tile rules (the layer/tile/clip classes no
#    longer exist) and the .wob-tile selector from the blur rule.
C = 'css/styles.css'
c = open(C, encoding='utf-8').read()
old_css = """.wob-layer{position:fixed;inset:0;pointer-events:none;z-index:6000}
.wob-tile{position:absolute;overflow:hidden;will-change:transform;transform-origin:top left;contain:paint}
.wob-clip{flex:none}
"""
assert c.count(old_css) == 1, 'tile CSS block not found/unique'
c = c.replace(old_css, '')
old_blur = ".genie-strip .window,.wob-tile .window{backdrop-filter:none !important;-webkit-backdrop-filter:none !important;background:rgba(35,38,51,.94) !important}"
new_blur = ".genie-strip .window{backdrop-filter:none !important;-webkit-backdrop-filter:none !important;background:rgba(35,38,51,.94) !important}"
assert c.count(old_blur) == 1, 'wobble blur CSS not found/unique'
c = c.replace(old_blur, new_blur)
old_cmt2 = """/* Repair 9b: the animation clones must NOT carry the window's live backdrop
   blur — one blur per strip/tile, re-rendered every frame, is what made the
   whole OS stutter during an animation. A solid glass background reads the
   same at animation speed. */"""
new_cmt2 = """/* Repair 9b: the animation clone must NOT carry the window's live backdrop
   blur — one blur per strip, re-rendered every frame, is what made the
   whole OS stutter during an animation. A solid glass background reads the
   same at animation speed. */"""
assert c.count(old_cmt2) == 1, 'blur CSS comment not found/unique'
c = c.replace(old_cmt2, new_cmt2)
open(C, 'w', encoding='utf-8').write(c)
print('Part 3 CSS applied: dead tile rules removed')
