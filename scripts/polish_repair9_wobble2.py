#!/usr/bin/env python3
"""Repair 9 (part 2b): the remaining wobble patches (the first script stopped
at the resize grip, whose line is identical to openOverview's)."""
import sys

def patch(path, old, new, count=1):
    s = open(path).read()
    assert s.count(old) == count, f"{path}: anchor not unique/found ({s.count(old)}): {old[:80]!r}"
    open(path, "w").write(s.replace(old, new, 1))
    print(f"  patched {path}: {old[:60]!r}...")

# (Resize grip + openOverview already applied by the previous run.)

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

# CSS for the wobble layer/tiles.
patch("css/styles.css",
  ".genie-clip{flex:none}",
  ".genie-clip{flex:none}\n.wob-layer{position:fixed;inset:0;pointer-events:none;z-index:6000}\n.wob-tile{position:absolute;overflow:hidden;will-change:transform;transform-origin:top left}\n.wob-clip{flex:none}")

print("polish_repair9_wobble2: ok")
