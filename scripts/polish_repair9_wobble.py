#!/usr/bin/env python3
"""Repair 9 (part 2): the wobble, rebuilt from the real Compiz Wobbly code.

Source (downloaded 2026-12-03, ~/workspace/compiz-src/):
- compiz-reloaded/compiz, plugins/wobbly.c
- metadata/wobbly.xml.in: friction default 3, spring_k default 8,
  grid_resolution default 8.
- The model: a 4x4 grid of points (GRID_WIDTH/HEIGHT 4), springs only
  between horizontal and vertical neighbours (modelInitSprings), MASS 15,
  substeps of 15ms (modelStep), force reset each substep (modelStepObject),
  the anchor is the top-middle point for a titlebar grab (modelSetTopAnchor)
  and it is immobile while the rest of the grid is pulled by the springs.
  The window is translated by the pointer delta (modelMove) and the springs
  make the far parts lag behind; on release the springs pull it back to rest.
- Rendered as 3x3 tiles (the quads between the 4x4 points), each a clone of
  the window, positioned with a CSS matrix() from the affine fit of its
  three corners. Transform-only, so it stays on the compositor.
"""
import sys

def patch(path, old, new, count=1):
    s = open(path).read()
    assert s.count(old) == count, f"{path}: anchor not unique/found ({s.count(old)}): {old[:80]!r}"
    open(path, "w").write(s.replace(old, new, 1))
    print(f"  patched {path}: {old[:60]!r}...")

WOBBLE = r"""/* ---------- Repair 9: Wobbly Windows, ported from Compiz (wobbly.c) ----------
   4x4 spring grid, MASS 15, friction 3, spring_k 8, 15ms substeps; the
   top-middle point is the anchor for a titlebar grab (modelSetTopAnchor)
   and stays put while the springs pull the rest of the grid. The window
   is translated by the pointer delta (modelMove) and the far parts lag.
   Rendered as 3x3 tiles, each a clone of the window, with a CSS matrix()
   from the affine fit of its three corners. */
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
    t.style.width = tw + 'px';
    t.style.height = th + 'px';
    t.style.left = (r.left + gx * tw) + 'px';
    t.style.top = (r.top + gy * th) + 'px';
    const clip = document.createElement('div');
    clip.className = 'wob-clip';
    clip.style.width = r.width + 'px';
    clip.style.height = r.height + 'px';
    clip.style.marginLeft = (-gx * tw) + 'px';
    clip.style.marginTop = (-gy * th) + 'px';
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
  if (w.pendX || w.pendY){
    for (const p of w.model.pts){ p.x += w.pendX; p.y += w.pendY; }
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
  const model = wobbleModel({x: r.left, y: r.top, w: r.width, h: r.height});
  const built = wobbleBuildTiles(el);
  el.style.visibility = 'hidden';
  el._wob = {model, built, layer: built.layer, raf: 0, pendX: 0, pendY: 0, totalDx: 0, totalDy: 0, last: 0, lastX: sx, lastY: sy, dragging: true, origin: {x: ox, y: oy}, onSettle: null};
  wobbleRenderTiles(built, model);
  el._wob.raf = requestAnimationFrame(() => wobbleFrame(el));
}"""

OLD_WOBBLE = r"""/* Wobble: the window lags the pointer on a critically-damped spring (no
   bounce, like the video) and shears/tilts with its velocity. */
function wobbleState(){ return {x:0,y:0,vx:0,vy:0,tx:0,ty:0,raf:0,last:0,gen:0,onRest:null}; }
function wobbleApply(el,w){
  const rot=clampN(w.vx*0.045,-5,5), sk=clampN(w.vx*0.02,-2.5,2.5);
  el.style.transform='translate3d('+w.x.toFixed(1)+'px,'+w.y.toFixed(1)+'px,0) rotate('+rot.toFixed(2)+'deg) skewX('+sk.toFixed(2)+'deg)';
}
function wobbleLoop(el,w){
  const now=performance.now();
  const dt=clampN((now-(w.last||now))/1000,0.001,0.05); w.last=now;
  const k=200, c=28;
  w.vx+=((w.tx-w.x)*k-w.vx*c)*dt; w.vy+=((w.ty-w.y)*k-w.vy*c)*dt;
  w.x+=w.vx*dt; w.y+=w.vy*dt;
  wobbleApply(el,w);
  const rest=Math.abs(w.tx-w.x)<0.6&&Math.abs(w.ty-w.y)<0.6&&Math.abs(w.vx)<6&&Math.abs(w.vy)<6;
  if(rest){ w.raf=0; const cb=w.onRest; w.onRest=null; w.x=w.tx; w.y=w.ty; w.vx=w.vy=0; wobbleApply(el,w); if(cb) cb(); return; }
  w.raf=requestAnimationFrame(()=>wobbleLoop(el,w));
}
function wobbleCommitTop(el, ox, oy){
  const w=el._wob; if(!w) return;
  if(w.raf){ cancelAnimationFrame(w.raf); w.raf=0; }
  w.onRest=null;
  el.style.left=Math.max(0,ox+w.x)+'px'; el.style.top=Math.max(0,oy+w.y)+'px';
  el.style.transform=''; w.x=w.y=w.vx=w.vy=w.tx=w.ty=0; el._wobOrigin=null;
}"""
patch("js/app.js", OLD_WOBBLE, WOBBLE)

# toggleMaxSpring + resize grip: the old wobbleCommitTop calls become the new teardown.
patch("js/app.js",
  "  if(el._wob&&el._wob.raf&&el._wobOrigin) wobbleCommitTop(el,el._wobOrigin.x,el._wobOrigin.y);\n  if(REDUCED_MOTION){ el.classList.toggle('max'); return; }",
  "  if(el._wob) wobbleTeardown(el,true);\n  if(REDUCED_MOTION){ el.classList.toggle('max'); return; }")
patch("js/app.js",
  "    if(el._wob&&el._wob.raf&&el._wobOrigin) wobbleCommitTop(el,el._wobOrigin.x,el._wobOrigin.y);",
  "    if(el._wob) wobbleTeardown(el,true);")

# The drag handlers: replace the whole-window spring with the grid + tiles.
OLD_BAR = """  const bar=el.querySelector('.win-title'); let sx,sy,ox,oy,drag=false,dragArmed=false,snapSide=null,dx=0,dy=0;
  if(!el._wob) el._wob=wobbleState();
  function showSnap(side){ snapSide=side; const p=document.getElementById('snap-preview'); if(!p) return; p.style.display=side?'block':'none'; p.classList.toggle('left', side==='left'); p.classList.toggle('right', side==='right'); p.classList.toggle('center', side==='center'); }
  bar.addEventListener('mousedown',e=>{ if(overviewOpen) return; if(e.target.closest('button'))return;
    if(el._wob&&el._wob.raf){ el._wob.onRest=null; el._wob.gen++; wobbleCommitTop(el,ox,oy); }
    dragArmed=true; sx=e.clientX; sy=e.clientY; ox=el.offsetLeft; oy=el.offsetTop; dx=0; dy=0; });
  document.addEventListener('mousemove',e=>{ if(overviewOpen) return;
    if(dragArmed && !drag && Math.hypot(e.clientX-sx,e.clientY-sy)>3){ drag=true; el.classList.add('dragging'); el.classList.remove('max');
      const w=el._wob; w.gen++; w.onRest=null; w.x=w.y=w.vx=w.vy=0; w.tx=0; w.ty=0; w.last=0;
      if(!REDUCED_MOTION){ const r=el.getBoundingClientRect(); el.style.transformOrigin=(((sx-r.left)/r.width*100).toFixed(1))+'% '+(((sy-r.top)/r.height*100).toFixed(1))+'%'; }
      if(!w.raf) w.raf=requestAnimationFrame(()=>wobbleLoop(el,w)); }
    if(!drag)return; dx=Math.max(-ox,e.clientX-sx); dy=Math.max(-oy,e.clientY-sy);
    if(REDUCED_MOTION){ el.style.transform='translate3d('+dx+'px,'+dy+'px,0)'; }
    else { const w=el._wob; w.tx=dx; w.ty=dy; }
    if(e.clientX<=4) showSnap('left'); else if(e.clientX>=innerWidth-4) showSnap('right'); else if(innerWidth>=1920 && e.clientY<=4) showSnap('center'); else showSnap(null); });
  document.addEventListener('mouseup',()=>{ if(!dragArmed && !drag) return; dragArmed=false; if(!drag) return; drag=false; el.classList.remove('dragging');
    if(snapSide){ const w=el._wob; if(w.raf){ cancelAnimationFrame(w.raf); w.raf=0; } w.onRest=null; w.x=w.y=w.vx=w.vy=w.tx=w.ty=0; el.style.transform=''; el.style.transformOrigin='';
      const wide=innerWidth>=1920;
      if(snapSide==='center'){ el.style.left='33.33%'; el.style.width='33.33%'; }
      else if(wide){ el.style.left=snapSide==='left'?'0px':'66.66%'; el.style.width='33.33%'; }
      else { el.style.left=snapSide==='left'?'0px':'50%'; el.style.width='50%'; }
      el.style.top='30px'; el.style.height='calc(100vh - 30px)'; focusWin(id); showSnap(null); return; }
    showSnap(null);
    if(REDUCED_MOTION){ el.style.left=Math.max(0,ox+dx)+'px'; el.style.top=Math.max(0,oy+dy)+'px'; el.style.transform=''; return; }
    const w=el._wob, gen=w.gen; el._wobOrigin={x:ox,y:oy}; w.tx=dx; w.ty=dy;
    w.onRest=()=>{ if(w.gen!==gen) return; el.style.left=Math.max(0,ox+dx)+'px'; el.style.top=Math.max(0,oy+dy)+'px'; el.style.transform=''; el.style.transformOrigin=''; w.x=w.y=w.vx=w.vy=w.tx=w.ty=0; el._wobOrigin=null; };
    if(!w.raf) w.raf=requestAnimationFrame(()=>wobbleLoop(el,w)); });"""
NEW_BAR = """  const bar=el.querySelector('.win-title'); let sx,sy,ox,oy,drag=false,dragArmed=false,snapSide=null,dx=0,dy=0;
  function showSnap(side){ snapSide=side; const p=document.getElementById('snap-preview'); if(!p) return; p.style.display=side?'block':'none'; p.classList.toggle('left', side==='left'); p.classList.toggle('right', side==='right'); p.classList.toggle('center', side==='center'); }
  bar.addEventListener('mousedown',e=>{ if(overviewOpen) return; if(e.target.closest('button'))return;
    if(el._wob) wobbleTeardown(el,true);
    dragArmed=true; sx=e.clientX; sy=e.clientY; ox=el.offsetLeft; oy=el.offsetTop; dx=0; dy=0; });
  document.addEventListener('mousemove',e=>{ if(overviewOpen) return;
    if(dragArmed && !drag && Math.hypot(e.clientX-sx,e.clientY-sy)>3){ drag=true; el.classList.add('dragging'); el.classList.remove('max');
      if(!REDUCED_MOTION) wobbleStartDrag(el,sx,sy,ox,oy); }
    if(!drag)return; dx=Math.max(-ox,e.clientX-sx); dy=Math.max(-oy,e.clientY-sy);
    if(REDUCED_MOTION){ el.style.transform='translate3d('+dx+'px,'+dy+'px,0)'; }
    else if(el._wob){ const w=el._wob; w.pendX += e.clientX - w.lastX; w.pendY += e.clientY - w.lastY; w.lastX = e.clientX; w.lastY = e.clientY; }
    if(e.clientX<=4) showSnap('left'); else if(e.clientX>=innerWidth-4) showSnap('right'); else if(innerWidth>=1920 && e.clientY<=4) showSnap('center'); else showSnap(null); });
  document.addEventListener('mouseup',()=>{ if(!dragArmed && !drag) return; dragArmed=false; if(!drag) return; drag=false; el.classList.remove('dragging');
    if(snapSide){ if(el._wob) wobbleTeardown(el,false);
      const wide=innerWidth>=1920;
      if(snapSide==='center'){ el.style.left='33.33%'; el.style.width='33.33%'; }
      else if(wide){ el.style.left=snapSide==='left'?'0px':'66.66%'; el.style.width='33.33%'; }
      else { el.style.left=snapSide==='left'?'0px':'50%'; el.style.width='50%'; }
      el.style.top='30px'; el.style.height='calc(100vh - 30px)'; focusWin(id); showSnap(null); return; }
    showSnap(null);
    if(REDUCED_MOTION){ el.style.left=Math.max(0,ox+dx)+'px'; el.style.top=Math.max(0,oy+dy)+'px'; el.style.transform=''; return; }
    if(el._wob){ el._wob.dragging=false; } });"""
patch("js/app.js", OLD_BAR, NEW_BAR)

# openOverview must also tear the wobble tiles down (it referenced the old state).
patch("js/app.js",
  "    if(el._wob&&el._wob.raf){ el._wob.onRest=null; el._wob.gen++; wobbleCommitTop(el,el.offsetLeft,el.offsetTop); }",
  "    if(el._wob) wobbleTeardown(el,true);")

# CSS for the wobble layer/tiles.
OLD_CSS = """.genie-clip{flex:none}"""
NEW_CSS = """.genie-clip{flex:none}
.wob-layer{position:fixed;inset:0;pointer-events:none;z-index:6000}
.wob-tile{position:absolute;overflow:hidden;will-change:transform;transform-origin:top left}
.wob-clip{flex:none}"""
patch("css/styles.css", OLD_CSS, NEW_CSS)

print("polish_repair9_wobble: ok")
