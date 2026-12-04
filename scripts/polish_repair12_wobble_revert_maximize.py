#!/usr/bin/env python3
"""Repair 12 (user, 2026-12-04 11:26 IST):
  "everything is good just revert back the dragging animation when it was
   tearing like the page but was very smooth transition. And still
   maximizing the screen windows is shuttering. Only the best part is
   minimizing the window is as what i wanted thats the best."

1. DRAG / WOBBLE REVERT: the user wants the OLD tile-based wobble back.
   Repair 11 rebuilt the wobble as a single-layer tilt (one rigid rotate
   on the window) because the 3x3 tiles rasterized out of sync and read
   as blocks with tearing on the phone. The user says the OLD one — the
   page-like tear, where the window bends like a sheet of paper — was a
   very smooth transition, and prefers it to the stiff tilt. So the
   spring-grid + 3x3 tile wobble from Repair 10 (d1c8a75) is restored
   wholesale: a 4x4 spring-mass grid whose top-middle anchor follows the
   pointer, each of the 9 tiles deformed by its own matrix from the grid
   points, so the window waves like a page instead of rotating rigidly.
   The one 11b protection kept: a full-screen window (the phone) drags
   FLAT with no wobble at all — wobbling the whole screen looks broken.
2. MAXIMIZE STUTTER: the FLIP toggled .max FIRST, so the browser
   re-laid-out and re-rasterized the whole window at full-screen size
   BEFORE the animation ran — on the phone that full-screen raster is
   the shutter. Now the layout change is deferred until the animation
   finishes, so the animation is a pure transform of the small raster
   (the same reason the genie is smooth). The target rect is the .max
   rect (left 0, top 0, full width, viewport minus the 60px taskbar);
   when restoring, the pre-max rect saved at maximize time is used.
3. THE GENIE (minimize) IS NOT TOUCHED — the user says it is the best
   part, exactly what they wanted.
"""
import re

def replace_span(path, start_marker, end_marker, new_text, label):
    s = open(path).read()
    i = s.index(start_marker)
    j = s.index(end_marker, i)
    old = s[i:j]
    open(path, "w").write(s[:i] + new_text + s[j:])
    print(f"  replaced {label}: {len(old)} chars -> {len(new_text)} chars")

# ---------- 1. Restore the tile-based wobble (JS) ----------
WOBBLE_NEW = """/* ---------- Repair 9: Wobbly Windows (Compiz wobbly.c) ----------
   The Compiz model (4x4 spring grid, MASS 15, friction 3, spring_k 8,
   anchor-only pointer follow) is documented in ~/workspace/compiz-src/.
   Repair 12: REVERTED to the Repair 10 tile version at the user's
   request (2026-12-04) — the single-layer tilt from Repair 11 was a
   rigid rotate and felt stiff; the tile version bends the window like
   a page (each of the 9 tiles deformed by its own matrix from the
   spring grid), which the user says was a very smooth transition.
   The one 11b protection kept: a full-screen window drags FLAT. */
const WOB_GRID = 4, WOB_MASS = 15, WOB_FRICTION = 3, WOB_K = 8;
function wobbleModel(rect){
  const cw = rect.w / (WOB_GRID - 1), ch = rect.h / (WOB_GRID - 1);
  const pts = [];
  for (let gy = 0; gy < WOB_GRID; gy++) for (let gx = 0; gx < WOB_GRID; gx++)
    pts.push({x: rect.x + gx * cw, y: rect.y + gy * ch, vx: 0, vy: 0, fx: 0, fy: 0, immobile: false, rx: gx * cw, ry: gy * ch});
  const springs = [];
  const at = (gx, gy) => pts[gy * WOB_GRID + gx];
  for (let gy = 0; gy < WOB_GRID; gy++) for (let gx = 0; gx < WOB_GRID; gx++){
    if (gx > 0) springs.push({a: at(gx - 1, gy), b: at(gx, gy), ox: cw, oy: 0});
    if (gy > 0) springs.push({a: at(gx, gy - 1), b: at(gx, gy), ox: 0, oy: ch});
  }
  const anchor = at(1, 0); /* top-middle point: the titlebar grab (modelSetTopAnchor) */
  anchor.immobile = true;
  return {pts, springs, anchor, steps: 0, cw, ch};
}
function wobbleStep(m, dt){
  m.steps += dt / 15;
  let steps = Math.floor(m.steps); m.steps -= steps;
  if (!steps) return 0;
  let velSum = 0;
  for (let s = 0; s < steps; s++){
    for (const sp of m.springs){
      const dax = 0.5 * (sp.b.x - sp.a.x - sp.ox), day = 0.5 * (sp.b.y - sp.a.y - sp.oy);
      const dbx = 0.5 * (sp.a.x - sp.b.x + sp.ox), dby = 0.5 * (sp.a.y - sp.b.y + sp.oy);
      sp.a.fx += WOB_K * dax; sp.a.fy += WOB_K * day;
      sp.b.fx += WOB_K * dbx; sp.b.fy += WOB_K * dby;
    }
    for (const p of m.pts){
      if (p.immobile){ p.vx = p.vy = 0; p.fx = p.fy = 0; continue; }
      p.fx -= WOB_FRICTION * p.vx; p.fy -= WOB_FRICTION * p.vy;
      p.vx += p.fx / WOB_MASS; p.vy += p.fy / WOB_MASS;
      p.x += p.vx; p.y += p.vy;
      p.fx = p.fy = 0;
      velSum += Math.abs(p.vx) + Math.abs(p.vy);
    }
  }
  return velSum;
}
function wobbleBuildTiles(el){
  const r = el.getBoundingClientRect();
  const layer = document.createElement('div');
  layer.className = 'wob-layer';
  const tw = r.width / 3, th = r.height / 3, tiles = [];
  for (let gy = 0; gy < 3; gy++) for (let gx = 0; gx < 3; gx++){
    const tpl = el.cloneNode(true);
    tpl.removeAttribute('id');
    tpl.style.cssText = '';
    tpl.style.position = 'static';
    tpl.style.margin = '0';
    tpl.style.width = r.width + 'px';
    tpl.style.height = r.height + 'px';
    tpl.style.transform = 'none';
    tpl.style.visibility = 'visible';
    tpl.style.display = 'flex';
    tpl.style.zIndex = 'auto';
    const t = document.createElement('div');
    t.className = 'wob-tile';
    t.style.width = (tw + 2) + 'px'; /* Repair 10: 1px overhang each side, same tearing fix as the genie strips */
    t.style.height = (th + 2) + 'px';
    t.style.left = (r.left + gx * tw - 1) + 'px';
    t.style.top = (r.top + gy * th - 1) + 'px';
    const clip = document.createElement('div');
    clip.className = 'wob-clip';
    clip.style.width = r.width + 'px';
    clip.style.height = r.height + 'px';
    clip.style.marginLeft = (-gx * tw + 1) + 'px';
    clip.style.marginTop = (-gy * th + 1) + 'px';
    clip.appendChild(tpl);
    t.appendChild(clip);
    layer.appendChild(t);
    tiles.push({el: t, gx, gy, tw, th, left: r.left + gx * tw, top: r.top + gy * th});
  }
  document.body.appendChild(layer);
  return {layer, tiles, rect: {x: r.left, y: r.top, w: r.width, h: r.height}};
}
function wobbleRenderTiles(built, m){
  const at = (gx, gy) => m.pts[gy * WOB_GRID + gx];
  for (const t of built.tiles){
    const A = at(t.gx, t.gy), B = at(t.gx + 1, t.gy), C = at(t.gx, t.gy + 1);
    const a = (B.x - A.x) / t.tw, b = (B.y - A.y) / t.tw;
    const c = (C.x - A.x) / t.th, d = (C.y - A.y) / t.th;
    const e = A.x - t.left, f = A.y - t.top;
    t.el.style.transform = 'matrix(' + a.toFixed(4) + ',' + b.toFixed(4) + ',' + c.toFixed(4) + ',' + d.toFixed(4) + ',' + e.toFixed(1) + ',' + f.toFixed(1) + ')';
  }
}
/* How far the grid is from its rest shape (relative to the anchor). */
function wobbleRestError(m){
  let err = 0;
  for (const p of m.pts){
    const rx = m.anchor.x + (p.rx - m.anchor.rx), ry = m.anchor.y + (p.ry - m.anchor.ry);
    err = Math.max(err, Math.abs(p.x - rx), Math.abs(p.y - ry), Math.abs(p.vx), Math.abs(p.vy));
  }
  return err;
}
function wobbleTeardown(el, commit){
  const w = el._wob; if (!w) return;
  if (w.raf){ cancelAnimationFrame(w.raf); w.raf = 0; }
  if (w.layer){ w.layer.remove(); w.layer = null; }
  el.style.visibility = '';
  el.style.transform = '';
  el.style.transformOrigin = '';
  el.style.willChange = '';
  if (commit && w.origin){
    el.style.left = Math.max(0, w.origin.x + w.totalDx) + 'px';
    el.style.top = Math.max(0, w.origin.y + w.totalDy) + 'px';
  }
  el._wob = null; el._wobOrigin = null;
}
function wobbleFrame(el){
  const w = el._wob; if (!w) return;
  const now = performance.now();
  const dt = clampN(now - (w.last || now), 0.1, 50); w.last = now;
  if (w.flat){
    /* Repair 12 (kept from 11b): a full-screen window has no room to
       wobble — it drags flat, just a translate. */
    if (w.pendX || w.pendY){ w.totalDx += w.pendX; w.totalDy += w.pendY; w.pendX = 0; w.pendY = 0; }
    el.style.transform = 'translate3d(' + w.totalDx.toFixed(1) + 'px,' + w.totalDy.toFixed(1) + 'px,0)';
    if (!w.dragging){
      const done = w.onSettle; w.onSettle = null;
      wobbleTeardown(el, true);
      if (done) done();
      return;
    }
    w.raf = requestAnimationFrame(() => wobbleFrame(el));
    return;
  }
  if (w.pendX || w.pendY){
    /* wobblyWindowMoveNotify: while grabbed, ONLY the anchor moves with the
       pointer; the springs drag the rest of the grid after it (the lag). */
    w.model.anchor.x += w.pendX; w.model.anchor.y += w.pendY;
    w.totalDx += w.pendX; w.totalDy += w.pendY;
    w.pendX = 0; w.pendY = 0;
  }
  const vel = wobbleStep(w.model, dt);
  wobbleRenderTiles(w.built, w.model);
  if (!w.dragging){
    if (vel < 0.5 && wobbleRestError(w.model) < 0.6){
      const done = w.onSettle; w.onSettle = null;
      wobbleTeardown(el, true);
      if (done) done();
      return;
    }
  }
  w.raf = requestAnimationFrame(() => wobbleFrame(el));
}
function wobbleStartDrag(el, sx, sy, ox, oy){
  const r = el.getBoundingClientRect();
  /* A full-screen window (the phone) has no room to wobble — it drags
     flat, just a translate. */
  const flat = r.width >= innerWidth - 4 && r.height >= innerHeight - 100;
  if (flat){
    el._wob = {flat: true, raf: 0, pendX: 0, pendY: 0, totalDx: 0, totalDy: 0, last: 0, lastX: sx, lastY: sy, dragging: true, origin: {x: ox, y: oy}, onSettle: null};
    el.style.willChange = 'transform';
    el._wob.raf = requestAnimationFrame(() => wobbleFrame(el));
    return;
  }
  const model = wobbleModel({x: r.left, y: r.top, w: r.width, h: r.height});
  const built = wobbleBuildTiles(el);
  el.style.visibility = 'hidden';
  el._wob = {model, built, layer: built.layer, raf: 0, pendX: 0, pendY: 0, totalDx: 0, totalDy: 0, last: 0, lastX: sx, lastY: sy, dragging: true, origin: {x: ox, y: oy}, onSettle: null};
  wobbleRenderTiles(built, model);
  el._wob.raf = requestAnimationFrame(() => wobbleFrame(el));
}
"""

replace_span("js/app.js",
  "/* ---------- Repair 9: Wobbly Windows (Compiz wobbly.c) ----------",
  "/* Maximize / unmaximize: FLIP.",
  WOBBLE_NEW, "wobble block (Repair 11 single-layer tilt -> Repair 10 tiles)")

# ---------- 2. Drag mousemove: feed the anchor (pendX/pendY), not velocity ----------
def patch(path, old, new, count=1):
    s = open(path).read()
    n = s.count(old)
    assert n == count, f"{path}: anchor not unique/found ({n}): {old[:100]!r}"
    open(path, "w").write(s.replace(old, new, 1))
    print(f"  patched: {old[:70]!r}...")

patch("js/app.js",
  "    else if(el._wob){ const w=el._wob; const now=performance.now(); const dt=Math.max(1, now - w.last); const ivx=(e.clientX - w.lastX)/dt, ivy=(e.clientY - w.lastY)/dt; w.vx=w.vx*0.6+ivx*0.4; w.vy=w.vy*0.6+ivy*0.4; w.last=now; w.lastX=e.clientX; w.lastY=e.clientY; w.totalDx=dx; w.totalDy=dy; }",
  "    else if(el._wob){ const w=el._wob; w.pendX += e.clientX - w.lastX; w.pendY += e.clientY - w.lastY; w.lastX = e.clientX; w.lastY = e.clientY; } /* Repair 12: the tile wobble moves ONLY the anchor with the pointer; the springs drag the rest (the lag is the wobble) */")

# ---------- 3. Mouseup: the tile wobble settles in its own frame loop ----------
patch("js/app.js",
  """    if(el._wob){ el._wob.dragging=false;
      /* Repair 11c: fallback — if the frame loop is stalled (throttled
         rAF), force the window flat 600ms after release. The identity
         guard means a new drag started in between is never torn down. */
      const w=el._wob; setTimeout(()=>{ if(el._wob===w) wobbleTeardown(el,true); },600); } });""",
  "    if(el._wob){ el._wob.dragging=false; } }); /* Repair 12: the tile wobble settles in its frame loop (velocity + rest error) — no forced timeout */")

# ---------- 4. Maximize: defer the .max layout change until the animation finishes ----------
MAX_NEW = """/* Maximize / unmaximize. Repair 12: the FLIP toggled .max FIRST, so the
   browser re-laid-out and re-rasterized the whole window at full-screen
   size BEFORE the animation ran — on the phone that full-screen raster
   is the shutter the user still feels. Now the layout change is deferred
   until the animation finishes, so the animation is a pure transform of
   the small raster (the same reason the genie is smooth — and the genie
   is NOT touched here). The target is the .max rect (left 0, top 0, full
   width, viewport minus the 60px taskbar); when restoring, the pre-max
   rect saved at maximize time is used. No rotation (a rotated layer is
   re-rasterized every frame), the window is promoted to its own layer
   once, 250ms, no overshoot. */
function toggleMaxSpring(id){
  const el=windows[id]; if(!el) return;
  if(el._maxAnim){ el._maxAnim.cancel(); el._maxAnim=null; }
  if(el._wob) wobbleTeardown(el,true);
  if(REDUCED_MOTION){ el.classList.toggle('max'); return; }
  const r0=el.getBoundingClientRect();
  const maximizing=!el.classList.contains('max');
  let r1;
  if(maximizing){
    r1={left:0, top:0, width:innerWidth, height:innerHeight-60};
    el._preMaxRect={left:r0.left, top:r0.top, width:r0.width, height:r0.height};
  } else {
    r1=el._preMaxRect || null;
    if(!r1){
      /* Fallback (a window maximized before this build): measure the
         restored rect with one synchronous toggle — one reflow, no paint. */
      el.classList.remove('max');
      const rr=el.getBoundingClientRect();
      r1={left:rr.left, top:rr.top, width:rr.width, height:rr.height};
      el.classList.add('max');
    }
  }
  /* On the phone the window is already full-screen, so .max changes
     nothing — but the FLIP still ran (a layout + layer promotion for a
     transform that goes nowhere), which is the hitch felt as lag.
     If the rect barely moved, just toggle the class and stop. */
  if(Math.abs(r0.width-r1.width)<2 && Math.abs(r0.height-r1.height)<2 && Math.abs(r0.left-r1.left)<2 && Math.abs(r0.top-r1.top)<2){ el.classList.toggle('max'); return; }
  const dx=r0.left-r1.left, dy=r0.top-r1.top, sx=r0.width/r1.width, sy=r0.height/r1.height;
  el.style.transformOrigin='top left';
  el.style.willChange='transform';
  /* The window's backdrop blur (24px) is the lag — while it scales, the
     browser re-blurs the whole wallpaper every frame. Turn the blur off
     for the 250ms, turn it back on when done (same trick as the genie). */
  const savedBlur=el.style.backdropFilter, savedBlurW=el.style.webkitBackdropFilter;
  el.style.backdropFilter='none'; el.style.webkitBackdropFilter='none';
  const from='translate('+dx.toFixed(1)+'px,'+dy.toFixed(1)+'px) scale('+sx.toFixed(3)+','+sy.toFixed(3)+')';
  const mid='translate('+(dx*0.55).toFixed(1)+'px,'+(dy*0.55).toFixed(1)+'px) scale('+((sx+(1-sx)*0.45)).toFixed(3)+','+((sy+(1-sy)*0.45)).toFixed(3)+')';
  const anim=el.animate([{transform:from,offset:0},{transform:mid,offset:0.45},{transform:'none',offset:1}],{duration:250,easing:'cubic-bezier(0.22,1,0.36,1)',fill:'backwards'});
  el._maxAnim=anim;
  const done=()=>{ el.classList.toggle('max'); /* apply the layout now that the window is visually there */
    el.style.transform=''; el.style.transformOrigin=''; el.style.willChange=''; el.style.backdropFilter=savedBlur||''; el.style.webkitBackdropFilter=savedBlurW||''; el._maxAnim=null; };
  anim.onfinish=done; anim.oncancel=done;
}
"""

replace_span("js/app.js",
  "/* Maximize / unmaximize: FLIP.",
  "/* Open / close: quick scale + fade",
  MAX_NEW, "toggleMaxSpring (deferred .max layout)")

# ---------- 5. Restore the wobble tile CSS ----------
def patch_css(old, new):
    s = open("css/styles.css").read()
    assert s.count(old) == 1, f"css anchor not unique/found: {old[:80]!r}"
    open("css/styles.css", "w").write(s.replace(old, new, 1))
    print(f"  patched css: {old[:60]!r}...")

patch_css(
  ".window{position:absolute;background:rgba(35,38,51,.78);",
  """.wob-layer{position:fixed;inset:0;pointer-events:none;z-index:6000}
.wob-tile{position:absolute;overflow:hidden;will-change:transform;transform-origin:top left;contain:paint}
.wob-clip{flex:none}
/* Repair 9b: the animation clones must NOT carry the window's live backdrop
   blur — one blur per strip/tile, re-rendered every frame, is what made the
   whole OS stutter during an animation. A solid glass background reads the
   same at animation speed. */
.genie-strip .window,.wob-tile .window{backdrop-filter:none !important;-webkit-backdrop-filter:none !important;background:rgba(35,38,51,.94) !important}
.window{position:absolute;background:rgba(35,38,51,.78);""")

print("polish_repair12_wobble_revert_maximize: ok")
