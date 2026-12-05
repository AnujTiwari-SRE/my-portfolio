#!/usr/bin/env python3
"""Repair 37: lag (all screens) + island toast overlap + new-demo opener + Action Center scroll.
Applies the js/app.js and css/styles.css changes. Verifies every replacement count.
Run: python3 scripts/polish_repair37_lag_island_opener_actioncenter.py
"""
import io, sys

def rep(path, old, new, expect=1):
    s = io.open(path, encoding='utf-8').read()
    n = s.count(old)
    if n != expect:
        print('FAIL %s: expected %d of %r, found %d' % (path, expect, old[:70], n))
        sys.exit(1)
    io.open(path, 'w', encoding='utf-8').write(s.replace(old, new))
    print('ok %s: %r' % (path, old[:60].replace('\n', ' ')))

JS = 'js/app.js'
CSS = 'css/styles.css'

# ---------- Part B: positionToasts() + hooks ----------
rep(JS,
"function islOpen(){\n  const isl=document.getElementById('dyn-island'); if(!isl) return;\n  isl.style.height=(islClosedH()+ISL_ACT[ISL_CUR].h)+'px';\n  isl.classList.add('open'); ISL_OPEN=true;",
"function positionToasts(){\n  const box=document.getElementById('toasts'); if(!box) return;\n  const isl=document.getElementById('dyn-island');\n  if(isl && ISL_OPEN && ISL_ACT[ISL_CUR]){ box.style.top=(isl.offsetTop+islClosedH()+ISL_ACT[ISL_CUR].h+12)+'px'; } else { box.style.top=''; }\n}\n/* Repair 37: #toasts sits at a fixed top that clears the COLLAPSED island but overlaps the EXPANDED island body (the music pane reaches ~250px). When the island is open, push the toasts below its bottom; when closed, clear the inline top so the CSS default applies. */\nfunction islOpen(){\n  const isl=document.getElementById('dyn-island'); if(!isl) return;\n  isl.style.height=(islClosedH()+ISL_ACT[ISL_CUR].h)+'px';\n  isl.classList.add('open'); ISL_OPEN=true;\n  positionToasts();")

rep(JS,
"function islSetHeight(){\n  const isl=document.getElementById('dyn-island'); if(!isl||!ISL_OPEN) return;\n  isl.style.height=(islClosedH()+ISL_ACT[ISL_CUR].h)+'px';\n}",
"function islSetHeight(){\n  const isl=document.getElementById('dyn-island'); if(!isl||!ISL_OPEN) return;\n  isl.style.height=(islClosedH()+ISL_ACT[ISL_CUR].h)+'px';\n  positionToasts();\n}")

rep(JS,
"  ISL_OPEN=false;\n  paintIsland();\n}\nfunction islPulse()",
"  ISL_OPEN=false;\n  positionToasts();\n  paintIsland();\n}\nfunction islPulse()")

rep(JS,
"function showToastEl(n){\n  if(dndOn()) return;\n  const box=document.getElementById('toasts'); if(!box) return;",
"function showToastEl(n){\n  if(dndOn()) return;\n  const box=document.getElementById('toasts'); if(!box) return;\n  positionToasts();")

# ---------- Part C: opener from the new demo ----------
rep(JS,
"    const EDGE_REST=28, EDGE_HOVER=38, EDGE_ARM=55;",
"    const EDGE_REST=32, EDGE_HOVER=44, EDGE_ARM=55;")

rep(JS,
"    function edgeDraw(){ const d=Math.max(edgeD,0), H=100+d*.5, t=edgeCy-H, b=edgeCy+H;\n      const p='M0 '+t+' C0 '+(t+H*.6)+','+d+' '+(edgeCy-H*.5)+','+d+' '+edgeCy+' C'+d+' '+(edgeCy+H*.5)+',0 '+(b-H*.6)+',0 '+b;\n      if(edgeLine) edgeLine.setAttribute('d',p);\n      if(edgeFill) edgeFill.setAttribute('d',p+'Z');\n      const armed=edgeDrag&&edgeD>=EDGE_REST+30, s=.9+d/110+(armed?.15:0);\n      if(edgeCv){ edgeCv.setAttribute('transform','translate('+(d*.5+1)+' '+edgeCy+') scale('+s+')'); edgeCv.style.stroke=armed?'#fff':''; }\n      if(edgeHit) edgeHit.style.transform='translateY('+(edgeCy-105)+'px)'; }",
"    function edgeDraw(){ const d=Math.max(edgeD,0), H=150+d*.9, sk=Math.max(-.3,Math.min(.3,edgeVy/1500)), Hu=H*(1+sk), Hl=H*(1-sk), N=44;\n      let p='M0 '+(edgeCy-Hu).toFixed(1);\n      for(let i=1;i<=N;i++){ const w=i/N; p+=' L'+(d*(1-Math.cos(Math.PI*w))/2).toFixed(1)+' '+(edgeCy-Hu*(1-w)).toFixed(1); }\n      for(let i=1;i<=N;i++){ const w=1-i/N; p+=' L'+(d*(1-Math.cos(Math.PI*w))/2).toFixed(1)+' '+(edgeCy+Hl*(1-w)).toFixed(1); }\n      if(edgeLine) edgeLine.setAttribute('d',p);\n      if(edgeFill) edgeFill.setAttribute('d',p+'Z');\n      const armed=edgeDrag&&edgeD>=EDGE_REST+30, s=.7+d/110+(armed?.15:0);\n      if(edgeCv){ edgeCv.setAttribute('transform','translate('+(d*.5+1)+' '+edgeCy+') scale('+s+')'); edgeCv.style.stroke=armed?'#fff':''; }\n      if(edgeHit) edgeHit.style.transform='translateY('+(edgeCy-130)+'px)'; }")

rep(JS,
"edgeCyt=Math.min(Math.max(e.clientY,130),innerHeight-130);",
"edgeCyt=Math.min(Math.max(e.clientY,170),innerHeight-170);")

rep(JS,
"    const dockScheduleClose=()=>{ clearTimeout(dockCloseT); dockCloseT=setTimeout(()=>{ if(!dockBusy() && !sd.matches(':hover')) dockSetOpen(false); }, 450); };",
"    const dockScheduleClose=()=>{ if(window.matchMedia('(pointer: coarse)').matches) return; clearTimeout(dockCloseT); dockCloseT=setTimeout(()=>{ if(!dockBusy() && !sd.matches(':hover')) dockSetOpen(false); }, 450); };")

rep(JS,
"    setTimeout(()=>{ if(!sd.matches(':hover')){ dockOpenNow(); setTimeout(dockScheduleClose, 2200); } }, 700);",
"    setTimeout(()=>{ if(!sd.matches(':hover')){ dockOpenNow(); setTimeout(()=>{ if(window.matchMedia('(pointer: coarse)').matches){ if(!dockBusy()) dockSetOpen(false); } else dockScheduleClose(); }, 2200); } }, 700);")

rep(JS,
"    addEventListener('resize',()=>{ edgeCyt=edgeMid(); edgeKick(); });",
"    /* Repair 37: on touch there is no hover-leave, so the dock stays open until the user taps anywhere outside it (or the bump). Escape closes it too. The pin, an open icon menu, an active rename and a focused search all count as busy and keep it open. */\n    document.addEventListener('pointerdown',e=>{ if(!sd.classList.contains('open')) return; if(sd.contains(e.target)||(edgeHit&&edgeHit.contains(e.target))) return; if(!dockBusy()) dockSetOpen(false); });\n    document.addEventListener('keydown',e=>{ if(e.key!=='Escape'||!sd.classList.contains('open')) return; if(e.target&&e.target.id==='sd-search') return; if(!dockBusy()) dockSetOpen(false); });\n    addEventListener('resize',()=>{ edgeCyt=edgeMid(); edgeKick(); });")

# ---------- Part D: Action Center shows as flex ----------
rep(JS,
"function toggleNotifBar(){ const b=notifBarEl(); if(!b) return; if(notifBarOpen()){ hideNotifBar(); } else { renderNotifs(); b.style.display='block'; } }",
"function toggleNotifBar(){ const b=notifBarEl(); if(!b) return; if(notifBarOpen()){ hideNotifBar(); } else { renderNotifs(); b.style.display='flex'; } }")

rep(JS,
"function toggleCcPanel(){ const p=ccPanelEl(); if(!p) return; if(ccPanelOpen()){ hideCcPanel(); } else { renderCcPanel(); p.style.display='block'; p.classList.add('open'); } }",
"function toggleCcPanel(){ const p=ccPanelEl(); if(!p) return; if(ccPanelOpen()){ hideCcPanel(); } else { renderCcPanel(); p.style.display='flex'; p.classList.add('open'); } }")

rep(JS,
"function ccPanelOpen(){ const p=ccPanelEl(); return !!p && (p.classList.contains('open') || p.style.display==='block'); }",
"function ccPanelOpen(){ const p=ccPanelEl(); return !!p && (p.classList.contains('open') || p.style.display==='block' || p.style.display==='flex'); }")

# ---------- Part A (revised): no blur on windows + dock panel, ALL screens ----------
rep(CSS,
"@media (pointer: coarse){\n  #side-dock-panel{backdrop-filter:blur(8px) saturate(1.2);-webkit-backdrop-filter:blur(8px) saturate(1.2)}\n}",
"@media (pointer: coarse){\n  #side-dock-panel{backdrop-filter:blur(8px) saturate(1.2);-webkit-backdrop-filter:blur(8px) saturate(1.2)}\n}\n\n/* Repair 37 — lag (ALL screens, desktop included): the backdrop blur over the playing video is re-computed every frame and compounds when a window is already open and the dock slides in. Remove it entirely from windows and the dock panel; a nearly-opaque background keeps them solid. The other surfaces (island, Action Center, taskbar, toasts) keep their glass blur. */\n.window,#side-dock-panel{backdrop-filter:none;-webkit-backdrop-filter:none;background:rgba(35,38,51,.94)}")

# ---------- Part C: hit area 260px ----------
rep(CSS,
"#sd-edge-hit{position:fixed;left:0;top:0;width:46px;height:210px;z-index:41;cursor:grab;touch-action:none}",
"#sd-edge-hit{position:fixed;left:0;top:0;width:46px;height:260px;z-index:41;cursor:grab;touch-action:none}")

# ---------- Part D: Action Center flex column, 92px gap, list 140px ----------
rep(CSS,
"max-height:calc(100vh - 60px);overflow-y:auto;overflow-x:hidden;background:rgba(35,38,51,.78);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);border:1px solid rgba(255,255,255,.16);border-radius:20px;",
"max-height:calc(100vh - 92px);overflow:hidden;flex-direction:column;background:rgba(35,38,51,.78);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);border:1px solid rgba(255,255,255,.16);border-radius:20px;")

rep(CSS,
"#action-center.open{display:block}",
"#action-center.open{display:flex}")

rep(CSS,
".ac-sec{margin-bottom:16px}\n.ac-sec:last-child{margin-bottom:0}",
".ac-sec{margin-bottom:16px}\n.ac-sec:last-child{margin-bottom:0}\n#action-center>.ac-sec:nth-of-type(1){flex:1 1 auto;min-height:0;display:flex;flex-direction:column;overflow:hidden}\n#action-center>.ac-sec:nth-of-type(2){flex:none}")

rep(CSS,
".notif-list{width:100%;text-align:left;overflow-y:auto;max-height:300px;display:flex;flex-direction:column;gap:8px;scrollbar-width:none}",
".notif-list{width:100%;text-align:left;overflow-y:auto;max-height:140px;flex:1 1 auto;min-height:0;display:flex;flex-direction:column;gap:8px;scrollbar-width:none}")

print('Repair 37 js+css patch applied.')
