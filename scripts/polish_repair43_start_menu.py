#!/usr/bin/env python3
"""Repair 43: right-click context menu in the Start menu / app launcher.
- The Pinned Apps grid becomes dynamic (localStorage ciago_start_pinned,
  defaulting to AG_PINNED); Pin to Start / Unpin from Start manage it.
- One delegated contextmenu on #app-grid (renderAppGrid rebuilds innerHTML
  each open, so a per-render binding would be lost). Menu reuses #icon-menu
  and its existing click-outside + Escape closers, exactly like the Repair 42
  taskbar menu. Items: Open / Pin to taskbar / Remove from taskbar / Pin to
  Start / Unpin from Start / Remove from recent (recent rows only) /
  Close window (only when the app has an open window).
- App id -> window id differs only for resume (pdfviewer) and search
  (filesearch); everything else is 1:1.
"""
P_JS = '/home/hatch/workspace/ciago-os-portfolio/js/app.js'
js = open(P_JS, encoding='utf-8').read()
orig = js

# ---- 1. Start pinned-list helpers (after AG_PINNED) ----
old = "const AG_PINNED=['terminal','files','projects','calc','notes','calendar','monitor','music'];"
new = old + """
/* ---------- Repair 43: Start menu pins + right-click menu ---------- */
/* The pinned apps grid is dynamic: the pinned-start list lives in
   localStorage (ciago_start_pinned) and defaults to AG_PINNED in its
   current order. Unpinning never removes the app from AG_APPS or from the
   alphabetical list. */
let START_PINS=null;
function getStartPins(){
  if(START_PINS) return START_PINS;
  try{ const p=JSON.parse(localStorage.getItem('ciago_start_pinned')||'null'); if(Array.isArray(p) && p.length){ START_PINS=p.filter(id=>AG_APPS.some(a=>a[1]===id)); return START_PINS; } }catch(e){}
  START_PINS=[...AG_PINNED];
  return START_PINS;
}
function setStartPins(list){ START_PINS=list; try{ localStorage.setItem('ciago_start_pinned', JSON.stringify(list)); }catch(e){} }
function startIsPinned(id){ return getStartPins().includes(id); }
function pinStartApp(id){ const pins=getStartPins(); if(!pins.includes(id)){ pins.push(id); setStartPins(pins); } renderAppGrid(); }
function unpinStartApp(id){ const pins=getStartPins(); const i=pins.indexOf(id); if(i>=0){ pins.splice(i,1); setStartPins(pins); } renderAppGrid(); }
function removeRecentApp(id){ RECENT_APPS=RECENT_APPS.filter(x=>x!==id); try{ localStorage.setItem('ciago_recent_apps', JSON.stringify(RECENT_APPS)); }catch(e){} renderAppGrid(); }
/* App id -> window id: only resume (the PDF viewer) and search differ. */
function startWindowId(id){ return {resume:'pdfviewer', search:'filesearch'}[id]||id; }
function startHasWindow(id){ const w=windows[startWindowId(id)]; return !!w && w.style.display!=='none' && !w.classList.contains('closing'); }"""
assert old in js, 'AG_PINNED not found'
js = js.replace(old, new, 1)

# ---- 2. renderAppGrid: Pinned grid from the dynamic list ----
old = "  const pinnedTiles=AG_PINNED.map(id=>{"
new = "  const pinnedTiles=getStartPins().map(id=>{"
assert old in js, 'pinnedTiles not found'
js = js.replace(old, new, 1)

# ---- 3. Menu builder / opener / action (before route) ----
old = "function route(id){"
new = """function startMenuItems(id, isRecent){
  const items=[{a:'open', label:'Open'}];
  const tbPinned=getTaskbarPins().includes(id);
  items.push({a: tbPinned?'unpin-taskbar':'pin-taskbar', label: tbPinned?'Remove from taskbar':'Pin to taskbar'});
  const stPinned=startIsPinned(id);
  items.push({a: stPinned?'unpin-start':'pin-start', label: stPinned?'Unpin from Start':'Pin to Start'});
  if(isRecent) items.push({a:'remove-recent', label:'Remove from recent'});
  if(startHasWindow(id)) items.push({a:'close', label:'Close window'});
  return items;
}
function openStartMenu(appId, isRecent, x, y){
  if(overviewOpen) return; /* never open while the overview is open */
  if(!AG_APPS.some(a=>a[1]===appId)) return; /* only real apps */
  const m=iconMenuEl(); if(!m) return;
  const items=startMenuItems(appId, isRecent);
  m.innerHTML=items.map(it=>'<button data-a="'+it.a+'">'+icon(it.a==='open'?'file':(it.a==='close'||it.a==='remove-recent')?'trash':'grid')+' '+it.label+'</button>').join('');
  m.classList.add('open');
  m.style.left=Math.min(x, innerWidth-240)+'px'; m.style.top=Math.min(y, innerHeight-220)+'px';
  m.querySelectorAll('button').forEach(b=>b.onclick=()=>{ hideIconMenu(); startMenuAction(b.dataset.a, appId); });
}
function startMenuAction(a, appId){
  if(a==='open'){ hideAppGrid(); route(appId); }
  else if(a==='pin-taskbar') pinTaskbarApp(appId);
  else if(a==='unpin-taskbar') unpinTaskbarApp(appId);
  else if(a==='pin-start') pinStartApp(appId);
  else if(a==='unpin-start') unpinStartApp(appId);
  else if(a==='remove-recent') removeRecentApp(appId);
  else if(a==='close'){ const wid=startWindowId(appId); if(windows[wid]) closeWin(wid); }
}
function route(id){"""
assert old in js, 'route() not found'
js = js.replace(old, new, 1)

# ---- 4. One delegated contextmenu on #app-grid, attached once in buildDock ----
old = """  dock.addEventListener('contextmenu', e=>{
    const b=e.target.closest('.dock-item'); if(!b) return;
    e.preventDefault(); /* right-clicking ChatGPT/Widgets shows no menu (and no browser menu) */
    openTaskbarMenu(b.dataset.open, e.clientX, e.clientY);
  });"""
new = old + """
  /* Repair 43: one delegated right-click on the launcher — renderAppGrid()
     rebuilds innerHTML each time it opens, so a per-render binding would be
     lost. Only app items show a menu; the search box, user footer and power
     buttons keep the browser menu. */
  const grid=appGridEl();
  if(grid) grid.addEventListener('contextmenu', e=>{
    const b=e.target.closest('.ag-tile[data-open], .ag-az-row[data-open]');
    if(!b) return;
    e.preventDefault();
    openStartMenu(b.dataset.open, !!b.closest('.ag-recent-apps'), e.clientX, e.clientY);
  });"""
assert old in js, 'taskbar contextmenu binding not found'
js = js.replace(old, new, 1)

assert js != orig
open(P_JS, 'w', encoding='utf-8').write(js)
print('Repair 43 patch applied')
