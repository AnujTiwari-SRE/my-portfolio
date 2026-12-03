#!/usr/bin/env python3
"""Repair 9 (part 1): the genie, rebuilt from the real Compiz Magic Lamp code.

Source (downloaded 2026-12-03, ~/workspace/compiz-src/):
- compiz-reloaded/compiz-plugins-main, src/animation/magiclamp.c
  (fxMagicLampInitGrid / fxMagicLampInit / fxMagicLampModelStep)
- include/compiz-animation.h lines 296-297: the exact sigmoids
    sigmoid(x)  = 1/(1+exp(-10*(x-0.5)))
    sigmoid2(x,s) = 1/(1+exp(-s*2*(x-0.5)))
- metadata/animation.xml.in: grid res default 100, max waves default 0
  (waves OFF by default, so the port has none), duration default 0.5s.

Compiz model: the window is a mesh (2 cols x N rows). Three phases:
preShape (p<0.22, the window shapes into the funnel, decelerated),
stretch (the rows slide toward the icon), postStretch (the whole stretched
shape slides the last bit into the icon). Each row's x is pulled toward the
icon's x by a normalized sigmoid of its distance from the icon.
The browser renders the mesh as horizontal strips (clones of the window,
transform-only, so it stays on the compositor at 60fps) instead of the
clip-path in Repair 8, which repaints the whole window every frame.
"""
import sys

def patch(path, old, new, count=1):
    s = open(path).read()
    assert s.count(old) == count, f"{path}: anchor not unique/found ({s.count(old)}): {old[:80]!r}"
    open(path, "w").write(s.replace(old, new, 1))
    print(f"  patched {path}: {old[:60]!r}...")

GENIE = r"""/* ---------- Repair 9: Magic Lamp, ported from Compiz (magiclamp.c) ----------
   The window is a mesh (2 cols x GENIE_ROWS rows). Three phases: preShape
   (p<0.22, shapes into the funnel, decelerated), stretch (rows slide toward
   the icon), postStretch (the stretched shape slides the last bit in). Each
   row's x is pulled toward the icon's x by a normalized sigmoid of its
   distance from the icon. Rendered as horizontal strips (clones of the
   window, transform-only) so it stays on the compositor at 60fps. */
const GENIE_ROWS = 16; /* Compiz default grid res is 100; 16 rows is smooth in a browser */
const compizSigmoid = x => 1 / (1 + Math.exp(-10 * (x - 0.5)));
const compizSigmoid2 = (x, s) => 1 / (1 + Math.exp(-s * 2 * (x - 0.5)));
const compizDecelerate = p => { const x = 1 - p; return 1 - ((compizSigmoid2(0.5 + x * 0.25, 8) - compizSigmoid2(0.5, 8)) / (compizSigmoid2(0.75, 8) - compizSigmoid2(0.5, 8))); };
/* The window's own taskbar icon rect (the funnel narrows to its width). */
function dockIconRectFor(id){
  let sel=null;
  document.querySelectorAll('#taskbar-apps .dock-item[data-open]').forEach(b=>{
    const app=(b.dataset.open==='home')?'files':b.dataset.open;
    if(app===id) sel=b;
  });
  const t=sel||document.getElementById('task-start');
  if(!t) return {x:innerWidth/2-20, y:innerHeight-50, w:40, h:40};
  const r=t.getBoundingClientRect();
  return {x:r.left, y:r.top, w:r.width, h:r.height};
}
function genieGeom(rect, icon){
  const iconCloseEndY = icon.y;
  const iconFarEndY = icon.y + icon.h;
  const winFarEndY = rect.y;
  let winVisibleCloseEndY = rect.y + rect.h;
  if (winVisibleCloseEndY > iconCloseEndY) winVisibleCloseEndY = iconCloseEndY;
  const preShapePhaseEnd = 0.22;
  let stretchPhaseEnd = preShapePhaseEnd + (1 - preShapePhaseEnd) *
    (iconCloseEndY - winVisibleCloseEndY) / ((iconCloseEndY - winFarEndY) + (iconCloseEndY - winVisibleCloseEndY));
  if (stretchPhaseEnd < preShapePhaseEnd + 0.1) stretchPhaseEnd = preShapePhaseEnd + 0.1;
  return {iconCloseEndY, iconFarEndY, winFarEndY, preShapePhaseEnd, stretchPhaseEnd};
}
/* One mesh row (gridY 0=top, 1=bottom) at progress p: {y, xl, xr}. */
function genieRowGeom(g, rect, icon, gridY, p){
  const {iconCloseEndY, iconFarEndY, winFarEndY, preShapePhaseEnd, stretchPhaseEnd} = g;
  const origy = rect.y + gridY * rect.h;
  const icony = icon.y + icon.h * gridY;
  const stretchedPos = (1 - gridY) * origy + gridY * icony;
  let preShapeProgress = 0, stretchProgress = 0, postStretchProgress = 0;
  if (p < preShapePhaseEnd){
    preShapeProgress = p / preShapePhaseEnd;
    preShapeProgress = 1 - compizDecelerate(1 - preShapeProgress);
    stretchProgress = p / stretchPhaseEnd;
  } else if (p < stretchPhaseEnd){
    stretchProgress = p / stretchPhaseEnd;
  } else {
    postStretchProgress = (p - stretchPhaseEnd) / (1 - stretchPhaseEnd);
  }
  let y;
  if (p < stretchPhaseEnd) y = (1 - stretchProgress) * origy + stretchProgress * stretchedPos;
  else y = (1 - postStretchProgress) * stretchedPos + postStretchProgress * (stretchedPos + (iconCloseEndY - winFarEndY));
  const fx = (iconCloseEndY - y) / (iconCloseEndY - winFarEndY);
  const fy = (compizSigmoid(fx) - compizSigmoid(0)) / (compizSigmoid(1) - compizSigmoid(0));
  const targetL = fy * (rect.x - icon.x) + icon.x;
  const targetR = fy * ((rect.x + rect.w) - (icon.x + icon.w)) + (icon.x + icon.w);
  let xl, xr;
  if (p < preShapePhaseEnd){
    xl = (1 - preShapeProgress) * rect.x + preShapeProgress * targetL;
    xr = (1 - preShapeProgress) * (rect.x + rect.w) + preShapeProgress * targetR;
  } else { xl = targetL; xr = targetR; }
  if (y > iconFarEndY) y = iconFarEndY;
  return {y, xl, xr};
}
function genieBuildStrips(el){
  const r = el.getBoundingClientRect();
  const layer = document.createElement('div');
  layer.className = 'genie-layer';
  const rows = GENIE_ROWS, strips = [];
  const stripH = r.height / (rows - 1);
  for (let i = 0; i < rows - 1; i++){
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
    const s = document.createElement('div');
    s.className = 'genie-strip';
    s.style.width = r.width + 'px';
    s.style.height = stripH + 'px';
    s.style.left = r.left + 'px';
    s.style.top = (r.top + i * stripH) + 'px';
    const clip = document.createElement('div');
    clip.className = 'genie-clip';
    clip.style.width = r.width + 'px';
    clip.style.height = r.height + 'px';
    clip.style.marginTop = (-i * stripH) + 'px';
    clip.appendChild(tpl);
    s.appendChild(clip);
    layer.appendChild(s);
    strips.push(s);
  }
  document.body.appendChild(layer);
  return {layer, strips, rect: {x: r.left, y: r.top, w: r.width, h: r.height}, stripH};
}
function genieApplyStrips(built, g, rect, icon, p){
  const rows = GENIE_ROWS;
  const rowAt = gy => genieRowGeom(g, rect, icon, gy, p);
  for (let i = 0; i < built.strips.length; i++){
    const top = rowAt(i / (rows - 1));
    const bot = rowAt((i + 1) / (rows - 1));
    const mid = rowAt((i + 0.5) / (rows - 1));
    const sx = Math.max(0.001, (mid.xr - mid.xl) / rect.w);
    const sy = Math.max(0.001, (bot.y - top.y) / built.stripH);
    const dx = mid.xl - rect.x;
    const dy = top.y - (rect.y + i * built.stripH);
    built.strips[i].style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(' + sx.toFixed(3) + ',' + sy.toFixed(3) + ')';
  }
}
function genieTeardown(el){
  if (el._genieRaf){ cancelAnimationFrame(el._genieRaf); el._genieRaf = 0; }
  if (el._genieLayer){ el._genieLayer.remove(); el._genieLayer = null; }
  el.style.visibility = '';
}
"""

# Replace the Repair 8 genie block (dockIconCenterFor + geniePoly + genieRun) with the Compiz port.
OLD_GENIE = r"""/* The window's own taskbar icon (the genie funnels into it); Start logo as fallback. */
function dockIconCenterFor(id){
  let sel=null;
  document.querySelectorAll('#taskbar-apps .dock-item[data-open]').forEach(b=>{
    const app=(b.dataset.open==='home')?'files':b.dataset.open;
    if(app===id) sel=b;
  });
  const t=sel||document.getElementById('task-start');
  if(!t) return {x:innerWidth/2, y:innerHeight-30};
  const r=t.getBoundingClientRect();
  return {x:r.left+r.width/2, y:r.top+r.height/2};
}
/* Genie funnel polygon (local coords) for a window rect -> dock target, p 0=full, 1=pinched. */
function geniePoly(r, tx, ty, p){
  const e=easeInOutCubic(clampN(p,0,1));
  const lx=tx-r.x, ly=ty-r.y;
  const topW=r.w*(1-0.16*e), topCx=r.w/2+(lx-r.w/2)*e*0.55;
  const tipX=r.w/2+(lx-r.w/2)*e, tipY=r.h+(ly-r.h)*e;
  const L=(a,b,t)=>a+(b-a)*t;
  const pts=[
    [L(0,topCx-topW/2,e), 0],
    [L(r.w,topCx+topW/2,e), 0],
    [L(r.w,lx,e), L(r.h*0.42,tipY,e*0.85)],
    [L(r.w,lx,e), L(r.h*0.72,tipY,e*0.97)],
    [tipX, tipY],
    [L(0,lx,e), L(r.h*0.72,tipY,e*0.97)],
    [L(0,lx,e), L(r.h*0.42,tipY,e*0.85)]
  ];
  return 'polygon('+pts.map(q=>q[0].toFixed(1)+'px '+q[1].toFixed(1)+'px').join(',')+')';
}
function genieRun(id, toMin){
  const el=windows[id]; if(!el) return;
  if(REDUCED_MOTION){ el.style.display=toMin?'none':'flex'; el.style.clipPath=''; el.style.opacity=''; el._genieP=toMin?1:0; updateTaskbar(); return; }
  if(el._genieRaf) cancelAnimationFrame(el._genieRaf);
  const r=el.getBoundingClientRect();
  const t=dockIconCenterFor(id);
  const from=(typeof el._genieP==='number')?el._genieP:(toMin?0:1);
  const to=toMin?1:0;
  const start=performance.now(), DUR=800;
  const step=now=>{
    const p=clampN((now-start)/DUR,0,1);
    const cur=from+(to-from)*p;
    el._genieP=cur;
    el.style.clipPath=geniePoly(r,t.x,t.y,cur);
    el.style.opacity=toMin?(cur>0.7?String(1-(cur-0.7)/0.3):'1'):(cur<0.3?String(Math.max(0.05,cur/0.3)):'1');
    if(p<1){ el._genieRaf=requestAnimationFrame(step); return; }
    el._genieRaf=0;
    if(toMin){ el.style.display='none'; updateTaskbar(); }
    else { el.style.clipPath=''; el.style.opacity=''; el._genieP=0; focusWin(id); updateTaskbar(); }
  };
  el._genieRaf=requestAnimationFrame(step);
}"""
NEW_GENIE = GENIE + r"""function genieRun(id, toMin){
  const el=windows[id]; if(!el) return;
  if(REDUCED_MOTION){ genieTeardown(el); el.style.display=toMin?'none':'flex'; el._genieP=toMin?1:0; updateTaskbar(); return; }
  genieTeardown(el);
  const rect0 = el.getBoundingClientRect();
  const rect = {x: rect0.left, y: rect0.top, w: rect0.width, h: rect0.height};
  const icon = dockIconRectFor(id);
  const g = genieGeom(rect, icon);
  const built = genieBuildStrips(el);
  el._genieLayer = built.layer;
  el.style.visibility = 'hidden';
  const from=(typeof el._genieP==='number')?el._genieP:(toMin?0:1);
  const to=toMin?1:0;
  const start=performance.now(), DUR=800;
  const step=now=>{
    const p=clampN((now-start)/DUR,0,1);
    const cur=from+(to-from)*p;
    el._genieP=cur;
    genieApplyStrips(built, g, rect, icon, cur);
    if(p<1){ el._genieRaf=requestAnimationFrame(step); return; }
    el._genieRaf=0;
    genieTeardown(el);
    if(toMin){ el.style.display='none'; updateTaskbar(); }
    else { el._genieP=0; focusWin(id); updateTaskbar(); }
  };
  el._genieRaf=requestAnimationFrame(step);
}"""
patch("js/app.js", OLD_GENIE, NEW_GENIE)

# closeWin must tear the genie strips down (it referenced the old clip-path state).
OLD_CLOSE_TOP = """  if(el._genieRaf){ cancelAnimationFrame(el._genieRaf); el._genieRaf=0; }"""
NEW_CLOSE_TOP = """  genieTeardown(el);"""
patch("js/app.js", OLD_CLOSE_TOP, NEW_CLOSE_TOP)

# openOverview cancels a running genie the same way.
OLD_OV_GENIE = """    if(el._genieRaf){ cancelAnimationFrame(el._genieRaf); el._genieRaf=0; el.style.clipPath=''; el.style.opacity=''; }"""
NEW_OV_GENIE = """    genieTeardown(el);"""
patch("js/app.js", OLD_OV_GENIE, NEW_OV_GENIE)

# CSS for the strip layer (transform-only, compositor-friendly).
OLD_CSS = """#windows{perspective:1400px}"""
NEW_CSS = """#windows{perspective:1400px}
.genie-layer{position:fixed;inset:0;pointer-events:none;z-index:6000}
.genie-strip{position:absolute;overflow:hidden;will-change:transform;transform-origin:top left}
.genie-clip{flex:none}"""
patch("css/styles.css", OLD_CSS, NEW_CSS)

print("polish_repair9_genie: ok")
