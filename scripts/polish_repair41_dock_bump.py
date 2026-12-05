#!/usr/bin/env python3
"""Repair 41: the side-dock edge bump should only be visible on the homescreen
and when no app overlaps it — NOT when an app is opened full-size (maximized)
or covering the left edge.
Root cause: the bump's only hide rule was "dock is open". It stayed visible
over maximized windows and any window covering the left edge.
Fix: an overlap check (any visible window whose rect intersects the bump's
left-edge strip hides the bump) plus a dock-open flag, combined into one
edgeSync(). The sync runs whenever a window's visibility or geometry settles:
updateTaskbar() (open/close/minimize/restore/layout reset), toggleMaxSpring
(maximize/unmaximize), drag end, resize end, and viewport resize.
"""
P_JS = '/home/hatch/workspace/ciago-os-portfolio/js/app.js'
js = open(P_JS, encoding='utf-8').read()
orig = js

# ---- 1. renderSideDock: overlap check + combined sync, exposed globally ----
old_hide = """    function edgeHide(v){ edgeHidden=v; if(edgeHit) edgeHit.setAttribute('aria-expanded', v?'true':'false'); edgeKick(); }"""
new_hide = """    function edgeHide(v){ edgeHidden=v; if(edgeHit) edgeHit.setAttribute('aria-expanded', v?'true':'false'); edgeKick(); }
    /* Repair 41: the bump is only visible on the homescreen and when no app
       overlaps it. A maximized window covers the whole desktop, so it always
       overlaps; a floating window only hides the bump when it actually
       covers the bump's left-edge strip (x 0-64, the bump's height around
       its centre). */
    let edgeDockOpen=false, edgeOverlap=false;
    function edgeOverlapSync(){
      let hit=false;
      const bx1=64, by0=edgeCy-150, by1=edgeCy+150;
      for(const id in windows){
        const w=windows[id];
        if(!w || w.style.display==='none' || w.classList.contains('closing')) continue;
        const r=w.getBoundingClientRect();
        if(r.left<bx1 && r.right>0 && r.top<by1 && r.bottom>by0){ hit=true; break; }
      }
      if(hit!==edgeOverlap){ edgeOverlap=hit; edgeSync(); }
    }
    function edgeSync(){ edgeHide(edgeDockOpen || edgeOverlap); }
    window._edgeOverlapSync=edgeOverlapSync;"""
assert old_hide in js, 'edgeHide not found'
js = js.replace(old_hide, new_hide, 1)

old_dockset = """    const dockSetOpen=open=>{
      const was=sd.classList.contains('open');
      sd.classList.toggle('open', open);
      edgeHide(open); /* Repair 34: the bump hides when the dock is open */"""
new_dockset = """    const dockSetOpen=open=>{
      const was=sd.classList.contains('open');
      sd.classList.toggle('open', open);
      edgeDockOpen=open; edgeSync(); /* Repair 34+41: the bump hides when the dock is open OR an app overlaps it */"""
assert old_dockset in js, 'dockSetOpen not found'
js = js.replace(old_dockset, new_dockset, 1)

# Viewport resize: re-check overlap (the bump recentres and windows may move).
old_resize = """    addEventListener('resize',()=>{ edgeCyt=edgeMid(); edgeKick(); });"""
new_resize = """    addEventListener('resize',()=>{ edgeCyt=edgeMid(); edgeKick(); edgeOverlapSync(); });"""
assert old_resize in js, 'resize listener not found'
js = js.replace(old_resize, new_resize, 1)

# Initial state at the end of renderSideDock (no windows open -> bump shows).
old_init = """    edgeDraw(); edgeKick();
    const panel=document.getElementById('side-dock-panel');"""
new_init = """    edgeDraw(); edgeKick(); edgeOverlapSync();
    const panel=document.getElementById('side-dock-panel');"""
assert old_init in js, 'renderSideDock init not found'
js = js.replace(old_init, new_init, 1)

# ---- 2. updateTaskbar: visibility changes settle here (open/close/min/restore) ----
old_ut = "function updateTaskbar(){ syncDockDots(); }"
new_ut = "function updateTaskbar(){ syncDockDots(); if(window._edgeOverlapSync) window._edgeOverlapSync(); }"
assert old_ut in js, 'updateTaskbar not found'
js = js.replace(old_ut, new_ut, 1)

# ---- 3. toggleMaxSpring: geometry changes when the .max class toggles ----
old_rm = "  if(REDUCED_MOTION){ el.classList.toggle('max'); return; }"
new_rm = "  if(REDUCED_MOTION){ el.classList.toggle('max'); if(window._edgeOverlapSync) window._edgeOverlapSync(); return; }"
assert old_rm in js, 'toggleMaxSpring reduced-motion path not found'
js = js.replace(old_rm, new_rm, 1)

old_bare = "  if(Math.abs(r0.width-r1.width)<2 && Math.abs(r0.height-r1.height)<2 && Math.abs(r0.left-r1.left)<2 && Math.abs(r0.top-r1.top)<2){ el.classList.toggle('max'); return; }"
new_bare = "  if(Math.abs(r0.width-r1.width)<2 && Math.abs(r0.height-r1.height)<2 && Math.abs(r0.left-r1.left)<2 && Math.abs(r0.top-r1.top)<2){ el.classList.toggle('max'); if(window._edgeOverlapSync) window._edgeOverlapSync(); return; }"
assert old_bare in js, 'toggleMaxSpring bare-move path not found'
js = js.replace(old_bare, new_bare, 1)

old_done = """  const done=()=>{ el.classList.toggle('max'); /* apply the layout now that the window is visually there */
    el.style.transform=''; el.style.transformOrigin=''; el.style.willChange=''; el.style.backdropFilter=savedBlur||''; el.style.webkitBackdropFilter=savedBlurW||''; el._maxAnim=null; };"""
new_done = """  const done=()=>{ el.classList.toggle('max'); /* apply the layout now that the window is visually there */
    el.style.transform=''; el.style.transformOrigin=''; el.style.willChange=''; el.style.backdropFilter=savedBlur||''; el.style.webkitBackdropFilter=savedBlurW||''; el._maxAnim=null; if(window._edgeOverlapSync) window._edgeOverlapSync(); };"""
assert old_done in js, 'toggleMaxSpring done() not found'
js = js.replace(old_done, new_done, 1)

# ---- 4. Drag end: position settles (snap path + reduced-motion path + wobble path) ----
old_snap = "      else { el.style.left=snapSide==='left'?'0px':'50%'; el.style.width='50%'; }\n      el.style.top='30px'; el.style.height='calc(100vh - 30px)'; focusWin(id); showSnap(null); return; }"
new_snap = "      else { el.style.left=snapSide==='left'?'0px':'50%'; el.style.width='50%'; }\n      el.style.top='30px'; el.style.height='calc(100vh - 30px)'; focusWin(id); showSnap(null); if(window._edgeOverlapSync) window._edgeOverlapSync(); return; }"
assert old_snap in js, 'drag snap path not found'
js = js.replace(old_snap, new_snap, 1)

old_rmdrag = "    if(REDUCED_MOTION){ el.style.left=Math.max(0,ox+dx)+'px'; el.style.top=Math.max(0,oy+dy)+'px'; el.style.transform=''; return; }"
new_rmdrag = "    if(REDUCED_MOTION){ el.style.left=Math.max(0,ox+dx)+'px'; el.style.top=Math.max(0,oy+dy)+'px'; el.style.transform=''; if(window._edgeOverlapSync) window._edgeOverlapSync(); return; }"
assert old_rmdrag in js, 'drag reduced-motion path not found'
js = js.replace(old_rmdrag, new_rmdrag, 1)

old_wob = "    if(el._wob){ el._wob.dragging=false; } }); /* Repair 12: the tile wobble settles in its frame loop (velocity + rest error) — no forced timeout */"
new_wob = "    if(el._wob){ el._wob.dragging=false; } if(window._edgeOverlapSync) window._edgeOverlapSync(); }); /* Repair 12: the tile wobble settles in its frame loop (velocity + rest error) — no forced timeout */"
assert old_wob in js, 'drag wobble path not found'
js = js.replace(old_wob, new_wob, 1)

# ---- 5. Resize grip end ----
old_up = "    const up=()=>{ document.removeEventListener('pointermove',mv); document.removeEventListener('pointerup',up); };"
new_up = "    const up=()=>{ document.removeEventListener('pointermove',mv); document.removeEventListener('pointerup',up); if(window._edgeOverlapSync) window._edgeOverlapSync(); };"
assert old_up in js, 'resize grip up not found'
js = js.replace(old_up, new_up, 1)

assert js != orig
open(P_JS, 'w', encoding='utf-8').write(js)
print('Repair 41 patch applied')
