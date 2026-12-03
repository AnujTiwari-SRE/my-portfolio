#!/usr/bin/env python3
"""Repair 8 (part 3): the window animation engine in js/app.js.

Video reference (user's Fedora/GNOME recordings, watched frame by frame
+ a browser watch of the Drive files):
- Video 1: genie minimize/restore — the window funnels to a point at its
  own bottom-dock icon, sides curving concavely in, top staying wide,
  ~1-2s eased, content stretching along the funnel, no bounce. Terminal
  wobbles in place: top narrower than bottom, sides bow out, top sags,
  then straightens and settles with NO bounce.
- Video 2: overview — windows fly into a flat 2x2 grid, tilting in 3D
  perspective DURING the transition and settling FLAT, ~1-2s, app icon
  below each window. (The cube rotation is a workspace switch — Ciago OS
  has no workspaces, so it is not built.)
Timings here are tightened a little for a desktop that must stay snappy
(genie 800ms, overview 650ms, maximize 380ms, open 220ms, close 180ms).
Everything is interruptible: a new animation cancels the running one and
continues from the current visual state.
"""
import sys

def patch(path, old, new, count=1):
    s = open(path).read()
    assert s.count(old) == count, f"{path}: anchor not unique/found ({s.count(old)}): {old[:80]!r}"
    open(path, "w").write(s.replace(old, new, 1))
    print(f"  patched {path}: {old[:60]!r}...")

ENGINE = r"""/* ---------- Repair 8: window animations (genie / wobble / spring / overview) ----------
   Video reference: the user's Fedora/GNOME recordings — genie funnels to the
   window's own bottom-dock icon, wobble settles flat with no bounce, overview
   tilts in 3D only during the transition and lands flat. Every animation is
   interruptible: starting a new one cancels the running one and continues
   from the current visual state. */
const REDUCED_MOTION = typeof matchMedia==='function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const easeInOutCubic = p => p<0.5 ? 4*p*p*p : 1-Math.pow(-2*p+2,3)/2;
const clampN = (v,a,b) => Math.max(a,Math.min(b,v));
/* The window's own taskbar icon (the genie funnels into it); Start logo as fallback. */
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
}
function genieMinimize(id){ const el=windows[id]; if(!el||el.style.display==='none') return; genieRun(id,true); }
function genieRestore(id){ const el=windows[id]; if(!el) return; el.style.display='flex'; genieRun(id,false); }
/* Wobble: the window lags the pointer on a critically-damped spring (no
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
}
/* Maximize / unmaximize: FLIP with a spring ease + a slight wobble. */
function toggleMaxSpring(id){
  const el=windows[id]; if(!el) return;
  if(el._maxAnim){ el._maxAnim.cancel(); el._maxAnim=null; }
  if(el._wob&&el._wob.raf&&el._wobOrigin) wobbleCommitTop(el,el._wobOrigin.x,el._wobOrigin.y);
  if(REDUCED_MOTION){ el.classList.toggle('max'); return; }
  const r0=el.getBoundingClientRect();
  el.classList.toggle('max');
  const r1=el.getBoundingClientRect();
  const dx=r0.left-r1.left, dy=r0.top-r1.top, sx=r0.width/r1.width, sy=r0.height/r1.height;
  el.style.transformOrigin='top left';
  const from='translate('+dx.toFixed(1)+'px,'+dy.toFixed(1)+'px) scale('+sx.toFixed(3)+','+sy.toFixed(3)+') rotate(-0.5deg)';
  const mid='translate('+(dx*0.55).toFixed(1)+'px,'+(dy*0.55).toFixed(1)+'px) scale('+((sx+(1-sx)*0.45)).toFixed(3)+','+((sy+(1-sy)*0.45)).toFixed(3)+') rotate(0.3deg)';
  const anim=el.animate([{transform:from,offset:0},{transform:mid,offset:0.45},{transform:'none',offset:1}],{duration:380,easing:'cubic-bezier(0.34,1.35,0.64,1)',fill:'backwards'});
  el._maxAnim=anim;
  const done=()=>{ el.style.transform=''; el.style.transformOrigin=''; el._maxAnim=null; };
  anim.onfinish=done; anim.oncancel=done;
}
/* Open / close: quick scale + fade (WAAPI, so a re-open mid-close reverses instead of recreating). */
function animWinIn(el){
  if(REDUCED_MOTION) return;
  if(el._closeAnim){ el._closeAnim.cancel(); el._closeAnim=null; }
  const a=el.animate([{opacity:0,transform:'scale(.94) translateY(10px)'},{opacity:1,transform:'scale(1) translateY(0)'}],{duration:220,easing:'cubic-bezier(0.22,1,0.36,1)'});
  el._openAnim=a; const done=()=>{ el._openAnim=null; }; a.onfinish=done; a.oncancel=done;
}
/* ---------- Activities overview ---------- */
let overviewOpen=false, overviewWins=[];
function overviewAppIcon(id){
  const a=AG_APPS.find(x=>x[1]===id);
  const k=a?a[2]:'doc';
  return k==='avatar' ? '<img src="icons/adwaita/avatar-anuj.jpg" alt="">' : aeroIcon(k);
}
function openOverview(){
  const list=Object.entries(windows).filter(([id,el])=>el.style.display!=='none'&&!el.classList.contains('closing'));
  if(!list.length){ toast('No open windows — open an app first.'); return; }
  const ov=document.getElementById('overview'); if(!ov) return;
  overviewOpen=true; overviewWins=list.map(([id,el])=>({id,el}));
  const btn=document.getElementById('task-overview'); if(btn) btn.classList.add('active');
  ov.style.display='block';
  if(!ov._wired){ ov._wired=true; ov.addEventListener('click',e=>{ if(e.target===ov) closeOverview(); }); }
  const inp=document.getElementById('ov-search'); if(inp) inp.value='';
  const area={x:24,y:96,w:innerWidth-48,h:innerHeight-60-120};
  const n=list.length, cols=n<=1?1:(n<=4?2:3), rows=Math.ceil(n/cols);
  const slotW=area.w/cols, slotH=area.h/rows;
  const labels=document.getElementById('ov-labels'); if(labels) labels.innerHTML='';
  list.forEach(([id,el],i)=>{
    if(el._genieRaf){ cancelAnimationFrame(el._genieRaf); el._genieRaf=0; el.style.clipPath=''; el.style.opacity=''; }
    if(el._wob&&el._wob.raf&&el._wobOrigin) wobbleCommitTop(el,el._wobOrigin.x,el._wobOrigin.y);
    const r=el.getBoundingClientRect();
    const sc=Math.min(slotW*0.86/r.width, slotH*0.78/r.height, 0.92);
    const col=i%cols, row=Math.floor(i/cols);
    const cx=area.x+slotW*(col+0.5), cy=area.y+slotH*(row+0.5);
    const tx=cx-(r.left+r.width/2), ty=cy-(r.top+r.height/2);
    const tilt=REDUCED_MOTION?0:(cols>1?(col===0?6:(col===cols-1?-6:0)):0);
    el._ovOrig={z:el.style.zIndex};
    el.style.zIndex=5000+i;
    el.classList.add('ov');
    const dur=REDUCED_MOTION?300:650, delay=REDUCED_MOTION?0:i*45;
    const anim=el.animate([
      {transform:'none',offset:0},
      {transform:'translate('+(tx*0.5).toFixed(1)+'px,'+(ty*0.5).toFixed(1)+'px) scale('+((1+(sc-1)*0.5)).toFixed(3)+') rotateY('+tilt+'deg) rotateX(4deg)',offset:0.5},
      {transform:'translate('+tx.toFixed(1)+'px,'+ty.toFixed(1)+'px) scale('+sc.toFixed(3)+')',offset:1}
    ],{duration:dur,delay:delay,easing:'cubic-bezier(0.22,1,0.36,1)',fill:'forwards'});
    el._ovAnim=anim;
    anim.onfinish=()=>{ el.style.transform='translate('+tx.toFixed(1)+'px,'+ty.toFixed(1)+'px) scale('+sc.toFixed(3)+')'; el._ovAnim=null; };
    anim.oncancel=()=>{ el._ovAnim=null; };
    el._ovClick=()=>closeOverview(id);
    el.addEventListener('click',el._ovClick);
    if(labels){
      const title=(el.querySelector('.win-title-text')||{}).textContent||id;
      const b=document.createElement('button');
      b.className='ov-label'; b.dataset.win=id;
      b.style.left=cx+'px'; b.style.top=(cy+r.height*sc/2+12)+'px';
      b.innerHTML='<span class="ov-ico">'+overviewAppIcon(id)+'</span><span>'+esc(title)+'</span>';
      b.onclick=()=>closeOverview(id);
      labels.appendChild(b);
    }
  });
  if(inp){
    inp.oninput=()=>{
      const q=inp.value.trim().toLowerCase();
      overviewWins.forEach(({id,el})=>{
        const title=((el.querySelector('.win-title-text')||{}).textContent||id).toLowerCase();
        const hit=!q||title.includes(q);
        el.style.opacity=hit?'':'0.25';
        const lab=labels&&labels.querySelector('[data-win="'+id+'"]');
        if(lab) lab.style.opacity=hit?'':'0.3';
      });
    };
    inp.onkeydown=e=>{ if(e.key==='Enter'){ const first=overviewWins.find(({el})=>el.style.opacity!=='0.25'); if(first) closeOverview(first.id); } };
  }
}
function closeOverview(focusId){
  if(!overviewOpen) return;
  overviewOpen=false;
  const ov=document.getElementById('overview'); if(ov) ov.style.display='none';
  const btn=document.getElementById('task-overview'); if(btn) btn.classList.remove('active');
  const labels=document.getElementById('ov-labels'); if(labels) labels.innerHTML='';
  overviewWins.forEach(({id,el})=>{
    if(!document.contains(el)) return;
    if(el._ovAnim){ el._ovAnim.cancel(); el._ovAnim=null; }
    if(el._ovClick){ el.removeEventListener('click',el._ovClick); el._ovClick=null; }
    el.classList.remove('ov');
    el.style.opacity='';
    const cur=el.style.transform||'none';
    const anim=el.animate([{transform:cur,offset:0},{transform:'none',offset:1}],{duration:REDUCED_MOTION?200:450,easing:'cubic-bezier(0.22,1,0.36,1)',fill:'forwards'});
    const done=()=>{ el.style.transform=''; el.style.zIndex=el._ovOrig?el._ovOrig.z:''; el._ovOrig=null; };
    anim.onfinish=done; anim.oncancel=done;
  });
  overviewWins=[];
  if(focusId) focusWin(focusId);
  updateTaskbar();
}
function toggleOverview(){ overviewOpen?closeOverview():openOverview(); }
"""

patch("js/app.js", "/* ---------- window manager ---------- */", ENGINE + "/* ---------- window manager ---------- */")

# 2. Restore path in openWindow: revive a closing window instead of recreating it;
#    a minimized window comes back through the genie.
OLD_RESTORE = """  if(windows[id]){ const el=windows[id]; if(el.classList.contains('closing')){ el.remove(); delete windows[id]; } else { el.classList.remove('genie'); el.style.display='flex'; el.style.animation='none'; void el.offsetWidth; el.style.animation=''; focusWin(id); return el; } }"""
NEW_RESTORE = """  if(windows[id]){ const el=windows[id];
    if(el.classList.contains('closing')){ if(el._closeTimer) clearTimeout(el._closeTimer); if(el._closeAnim) el._closeAnim.cancel(); el.classList.remove('closing'); el.style.display='flex'; el.style.opacity=''; el.style.transform=''; animWinIn(el); focusWin(id); return el; }
    if(el.style.display==='none'){ genieRestore(id); return el; }
    el.style.display='flex'; focusWin(id); return el; }"""
patch("js/app.js", OLD_RESTORE, NEW_RESTORE)

# 3. Open animation on creation.
OLD_APPEND = """  $('#windows').appendChild(el); windows[id]=el; focusWin(id);"""
NEW_APPEND = """  $('#windows').appendChild(el); windows[id]=el; focusWin(id); animWinIn(el);"""
patch("js/app.js", OLD_APPEND, NEW_APPEND)

# 4. Minimize button -> real genie. Maximize button -> spring FLIP.
OLD_MIN = """  el.querySelector('[data-a="min"]').onclick=()=>{ if(el.classList.contains('genie')) return; el.classList.add('genie'); setTimeout(()=>{ el.style.display='none'; el.classList.remove('genie'); updateTaskbar(); },450); };"""
NEW_MIN = """  el.querySelector('[data-a="min"]').onclick=()=>genieMinimize(id);"""
patch("js/app.js", OLD_MIN, NEW_MIN)
OLD_MAX = """  el.querySelector('[data-a="max"]').onclick=()=>el.classList.toggle('max');"""
NEW_MAX = """  el.querySelector('[data-a="max"]').onclick=()=>toggleMaxSpring(id);"""
patch("js/app.js", OLD_MAX, NEW_MAX)

# 5. Resize grip: commit a running wobble settle first (needs the stored origin).
OLD_GRIP = """    const mv=ev=>{ el.style.width=Math.max(320,Math.min(innerWidth-16,ow+ev.clientX-sx))+'px'; el.style.height=Math.max(200,Math.min(innerHeight-96,oh+ev.clientY-sy))+'px'; };"""
NEW_GRIP = """    if(el._wob&&el._wob.raf&&el._wobOrigin) wobbleCommitTop(el,el._wobOrigin.x,el._wobOrigin.y);
    const mv=ev=>{ el.style.width=Math.max(320,Math.min(innerWidth-16,ow+ev.clientX-sx))+'px'; el.style.height=Math.max(200,Math.min(innerHeight-96,oh+ev.clientY-sy))+'px'; };"""
patch("js/app.js", OLD_GRIP, NEW_GRIP)

# 6. Wobble drag: replace the drag declaration + the three listeners.
OLD_DECL = """  const bar=el.querySelector('.win-title'); let sx,sy,ox,oy,drag=false,dragArmed=false,snapSide=null,dx=0,dy=0,rafId=0;"""
NEW_DECL = """  const bar=el.querySelector('.win-title'); let sx,sy,ox,oy,drag=false,dragArmed=false,snapSide=null,dx=0,dy=0;
  if(!el._wob) el._wob=wobbleState();"""
patch("js/app.js", OLD_DECL, NEW_DECL)

OLD_DRAG = """  bar.addEventListener('mousedown',e=>{ if(e.target.closest('button'))return; dragArmed=true; sx=e.clientX; sy=e.clientY; ox=el.offsetLeft; oy=el.offsetTop; dx=0; dy=0; });
  document.addEventListener('mousemove',e=>{ if(dragArmed && !drag && Math.hypot(e.clientX-sx,e.clientY-sy)>3){ drag=true; el.classList.add('dragging'); el.classList.remove('max'); } if(!drag)return; dx=Math.max(-ox,e.clientX-sx); dy=Math.max(-oy,e.clientY-sy); if(!rafId) rafId=requestAnimationFrame(()=>{ rafId=0; el.style.transform='translate3d('+dx+'px,'+dy+'px,0)'; }); if(e.clientX<=4) showSnap('left'); else if(e.clientX>=innerWidth-4) showSnap('right'); else if(innerWidth>=1920 && e.clientY<=4) showSnap('center'); else showSnap(null); });
  document.addEventListener('mouseup',()=>{ if(!dragArmed && !drag) return; dragArmed=false; if(!drag) return; drag=false; if(rafId){ cancelAnimationFrame(rafId); rafId=0; } el.classList.remove('dragging'); el.style.left=Math.max(0,ox+dx)+'px'; el.style.top=Math.max(0,oy+dy)+'px'; el.style.transform=''; if(snapSide){ const wide=innerWidth>=1920;
    if(snapSide==='center'){ el.style.left='33.33%'; el.style.width='33.33%'; }
    else if(wide){ el.style.left=snapSide==='left'?'0px':'66.66%'; el.style.width='33.33%'; }
    else { el.style.left=snapSide==='left'?'0px':'50%'; el.style.width='50%'; }
    el.style.top='30px'; el.style.height='calc(100vh - 30px)'; focusWin(id); } showSnap(null); });"""
NEW_DRAG = """  bar.addEventListener('mousedown',e=>{ if(overviewOpen) return; if(e.target.closest('button'))return;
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
patch("js/app.js", OLD_DRAG, NEW_DRAG)

# 7. closeWin -> WAAPI scale+fade, cancellable.
OLD_CLOSE = """function closeWin(id){ const el=windows[id]; if(!el) return; if(el.classList.contains('closing')) return; el.classList.add('closing'); setTimeout(()=>{ el.remove(); delete windows[id]; if(focusedWin===id) focusedWin=null; updateTaskbar(); },180); }"""
NEW_CLOSE = """function closeWin(id){ const el=windows[id]; if(!el) return; if(el.classList.contains('closing')) return;
  if(el._genieRaf){ cancelAnimationFrame(el._genieRaf); el._genieRaf=0; }
  if(el._openAnim){ el._openAnim.cancel(); el._openAnim=null; }
  el.classList.add('closing');
  if(REDUCED_MOTION){ el.remove(); delete windows[id]; if(focusedWin===id) focusedWin=null; updateTaskbar(); return; }
  const anim=el.animate([{opacity:1,transform:'scale(1) translateY(0)'},{opacity:0,transform:'scale(.96) translateY(8px)'}],{duration:180,easing:'cubic-bezier(0.22,1,0.36,1)',fill:'forwards'});
  el._closeAnim=anim;
  el._closeTimer=setTimeout(()=>{ el.remove(); delete windows[id]; if(focusedWin===id) focusedWin=null; updateTaskbar(); },180); }"""
patch("js/app.js", OLD_CLOSE, NEW_CLOSE)

# 8. route('overview'), taskbar wiring, Esc closes the overview, spotlight entries.
OLD_ROUTE = """  if(id==='restart'){ location.reload(); return; }"""
NEW_ROUTE = """  if(id==='overview') return toggleOverview();
  if(id==='restart'){ location.reload(); return; }"""
patch("js/app.js", OLD_ROUTE, NEW_ROUTE)
OLD_WIRE = """$('#task-search').onclick=()=>openSpotlight();"""
NEW_WIRE = """$('#task-search').onclick=()=>openSpotlight();
const taskOv=$('#task-overview'); if(taskOv) taskOv.onclick=()=>toggleOverview();"""
patch("js/app.js", OLD_WIRE, NEW_WIRE)
OLD_ESC = """  if(e.key==='Escape'){ $('#search-overlay').classList.remove('on'); hideCcPanel(); hideAppGrid(); hideNotifBar(); closeQuickLook(); }"""
NEW_ESC = """  if(e.key==='Escape'){ $('#search-overlay').classList.remove('on'); hideCcPanel(); hideAppGrid(); hideNotifBar(); closeQuickLook(); closeOverview(); }"""
patch("js/app.js", OLD_ESC, NEW_ESC)
# Spotlight + palette app lists (both carry the same list literal).
OLD_LIST = """[['Calculator','calc'],['Notes','notes'],['Calendar','calendar'],['System Monitor','monitor'],['File Search','search'],['Music Player','music'],['Action Center','control'],['Settings','settings'],['Scheduler Playground','scheduler']]"""
NEW_LIST = """[['Calculator','calc'],['Notes','notes'],['Calendar','calendar'],['System Monitor','monitor'],['File Search','search'],['Music Player','music'],['Action Center','control'],['Overview','overview'],['Settings','settings'],['Scheduler Playground','scheduler']]"""
s = open("js/app.js").read()
n = s.count(OLD_LIST)
assert n == 2, f"spotlight list count {n} (expected 2)"
open("js/app.js", "w").write(s.replace(OLD_LIST, NEW_LIST))
print("  patched js/app.js: spotlight/palette lists (2 places)")

# 9. Dock caption in renderSideDock.
OLD_DOCK = """  dock.innerHTML=items.map(name=>{"""
NEW_DOCK = """  dock.innerHTML='<div class="sd-cap">Applications</div><div class="sd-cap-sep"></div>'+items.map(name=>{"""
patch("js/app.js", OLD_DOCK, NEW_DOCK)

# 10. #windows needs perspective for the overview's rotateX/rotateY.
OLD_WIN = """.window{position:absolute;"""
NEW_WIN = """#windows{perspective:1400px}
.window{position:absolute;"""
patch("css/styles.css", OLD_WIN, NEW_WIN)

print("polish_repair8_anim: ok")
