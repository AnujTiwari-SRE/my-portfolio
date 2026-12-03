#!/usr/bin/env python3
"""Repair round 3 (user, 2026-12-03 15:00 IST — 8 images).

1. Start menu -> Launchpad layout (image 1), dark design kept: left column
   search + A-Z app list, right column Pinned Apps grid + Recent Apps
   (real recently-opened apps, tracked in route()).
2. Monitor alignment: the Processes/Services void is the stretched empty
   table — faint row-grid lines so it reads as a table, a hint row when
   fewer than 3 processes, and the Performance canvas now fills the view.
3. Tray hover: the whole tray was one pill — now each icon gets its own
   Windows-11-style hover highlight.
4. Clock click opens the Calendar app; the old Linux calendar popover is
   removed (its World Clocks move into the Calendar app sidebar).
5. Widgets like image 6: Network card gets a tall area-chart sparkline;
   Ciago Edge becomes a GPU card (real WebGPU adapter, honest note that
   utilisation is not measurable in-browser).
6. This PC tab (image 7 vs 8): User Folders in a 3-column grid, single
   click selects + previews (double-click opens), drive card kept honest
   (one real browser-storage drive — the reference's two disks are
   fictional, never invent them).
7. Files preview pane 35% -> 30% (min 260 -> 240px).
"""
import io

def patch(path, old, new, n=1):
    s = io.open(path, encoding='utf-8').read()
    assert old in s, 'NOT FOUND in %s: %s' % (path, old[:90])
    s = s.replace(old, new, n)
    io.open(path, 'w', encoding='utf-8').write(s)
    print('patched', path, '::', old[:60].replace('\n', ' '))

def patch_maybe(path, old, new, n=1):
    s = io.open(path, encoding='utf-8').read()
    if old not in s:
        print('skip (absent)', path, '::', old[:60].replace('\n', ' '))
        return
    s = s.replace(old, new, n)
    io.open(path, 'w', encoding='utf-8').write(s)
    print('patched', path, '::', old[:60].replace('\n', ' '))

# ---------------- 2. Monitor fill ----------------
patch('css/styles.css',
      ".tm-table-wrap{flex:1;min-height:0;overflow:auto}",
      ".tm-table-wrap{flex:1;min-height:0;overflow:auto;background:repeating-linear-gradient(to bottom, transparent 0, transparent 36px, rgba(255,255,255,.035) 36px, rgba(255,255,255,.035) 37px)}")
patch_maybe('scripts/new_taskman_calendar.css',
      ".tm-table-wrap{flex:1;min-height:0;overflow:auto}",
      ".tm-table-wrap{flex:1;min-height:0;overflow:auto;background:repeating-linear-gradient(to bottom, transparent 0, transparent 36px, rgba(255,255,255,.035) 36px, rgba(255,255,255,.035) 37px)}")
patch('css/styles.css',
      ".tm-canvas-wrap{position:relative}",
      ".tm-canvas-wrap{position:relative;flex:1;min-height:0}\n#tm-canvas{width:100%;height:100%;display:block}")
patch_maybe('scripts/new_taskman_calendar.css',
      ".tm-canvas-wrap{position:relative}",
      ".tm-canvas-wrap{position:relative;flex:1;min-height:0}\n#tm-canvas{width:100%;height:100%;display:block}")

old_rows = """    rowsEl.innerHTML=rows.map(r=>'<tr data-id="'+esc(r.id)+'" class="'+(selId===r.id?'sel':'')+'"><td>'+esc(r.name)+'</td><td>'+r.cpu.toFixed(1)+'%</td><td>'+r.mem.toFixed(1)+'%</td><td>'+r.disk.toFixed(1)+'%</td><td>'+r.net.toFixed(1)+' Mbps</td><td>Running</td></tr>').join('')||'<tr><td colspan="6" class="muted">No windows open.</td></tr>';"""
new_rows = """    let rowsHtml=rows.map(r=>'<tr data-id="'+esc(r.id)+'" class="'+(selId===r.id?'sel':'')+'"><td>'+esc(r.name)+'</td><td>'+r.cpu.toFixed(1)+'%</td><td>'+r.mem.toFixed(1)+'%</td><td>'+r.disk.toFixed(1)+'%</td><td>'+r.net.toFixed(1)+' Mbps</td><td>Running</td></tr>').join('');
    if(rows.length<3) rowsHtml+='<tr class="tm-hint"><td colspan="6" class="muted">Open an app or a window and it will show up here as a process.</td></tr>';
    rowsEl.innerHTML=rowsHtml||'<tr><td colspan="6" class="muted">No windows open.</td></tr>';"""
patch('scripts/new_monitor.js', old_rows, new_rows)
patch('js/app.js', old_rows, new_rows)

# ---------------- 3. Tray hover ----------------
patch('css/styles.css',
      "#tray-vol:hover{color:var(--green2)}",
      "#tray.tb-pill:hover{background:transparent}\n#tray>span,#tray>button{padding:4px;border-radius:6px;display:inline-flex;align-items:center;justify-content:center}\n#tray>span:hover,#tray>button:hover{background:rgba(255,255,255,.14)}")

# ---------------- 7. Preview width 35% -> 30% ----------------
patch('css/styles.css',
      ".file-preview{width:35%;min-width:260px;flex-shrink:0;",
      ".file-preview{width:30%;min-width:240px;flex-shrink:0;")

# ---------------- 5. Widgets: taller sparkline ----------------
patch('css/styles.css',
      ".wg-spark{width:100%;height:36px;display:block}",
      ".wg-spark{width:100%;height:54px;display:block}")

# ---------------- 6. This PC: 3-column folders grid ----------------
patch('js/app.js',
      "+'<div class=\"fe-sec\"><div class=\"fe-sec-h\">User Folders</div><div class=\"file-grid\">'",
      "+'<div class=\"fe-sec\"><div class=\"fe-sec-h\">User Folders</div><div class=\"file-grid fe-userfolders\">'")

old_nav = """  body.querySelectorAll('[data-nav-p]').forEach(b=>b.onclick=()=>renderFiles(win, b.dataset.navP));
  body.querySelectorAll('[data-nav-resume]').forEach(b=>b.onclick=()=>openResume());"""
new_nav = """  body.querySelectorAll('[data-nav-p]').forEach(b=>{ b.onclick=()=>{ body.querySelectorAll('.file-item').forEach(x=>x.classList.toggle('selected', x===b)); const sel=body.querySelector('.fe-sel'); if(sel) sel.textContent=b.querySelector('.nm').textContent; previewFolder(win, b.querySelector('.nm').textContent, b.dataset.navP); }; b.ondblclick=()=>renderFiles(win, b.dataset.navP); });
  body.querySelectorAll('[data-nav-resume]').forEach(b=>{ b.onclick=()=>{ body.querySelectorAll('.file-item').forEach(x=>x.classList.toggle('selected', x===b)); const sel=body.querySelector('.fe-sel'); if(sel) sel.textContent='Anuj_Resume.pdf'; renderPreview(win, 'Anuj_Resume.pdf', '/home/anuj'); }; b.ondblclick=()=>openResume(); });"""
patch('js/app.js', old_nav, new_nav)

preview_folder = """function previewFolder(win, label, path){
  const pane=win.querySelector('#file-preview'); if(!pane) return;
  pane.hidden=false;
  const items=fileList(path).concat(extraFolders[path]||[]);
  const rows=[['Type','Folder'],['Items',items.length+(items.length===1?' item':' items')],['Path',path],['Modified','Today'],['Git Status','<span class="pv-gitdot"></span> main'],['Permissions','drwxr-xr-x']];
  pane.innerHTML='<div class="pv-head"><span class="pv-ico">'+icon('folder')+'</span><div><b>'+esc(label)+'</b><span>Folder \\u2014 '+items.length+' items</span></div></div>'
    +'<h3>Information</h3><div class="pv-info">'+rows.map(([k,v])=>'<div class="pv-row"><span>'+k+'</span><span>'+v+'</span></div>').join('')+'</div>'
    +'<h3>Quick Actions</h3><div class="pv-actions"><button class="btn small" data-act="open">Open</button><button class="btn small" data-act="term">Open in Terminal</button></div>'
    +'<p class="pv-hint">Double-click to open</p>';
  pane.querySelector('[data-act="open"]').onclick=()=>renderFiles(win, path);
  pane.querySelector('[data-act="term"]').onclick=()=>openTerminal();
}
"""
patch('js/app.js', "function renderFilesBody(win, path){", preview_folder + "function renderFilesBody(win, path){")

# ---------------- 4. Clock -> Calendar app; remove the old popover ----------------
patch('js/app.js',
      "ck.onclick=e=>{ e.stopPropagation(); toggleCalPopover(); };",
      "ck.onclick=e=>{ e.stopPropagation(); route('calendar'); };")
patch('js/app.js',
      "hideCcPanel(); hideCalPopover(); renderNotifs();",
      "hideCcPanel(); renderNotifs();")
patch('js/app.js',
      "function lockOS(){ hideCcPanel(); hideCalPopover(); hideAppGrid();",
      "function lockOS(){ hideCcPanel(); hideAppGrid();")
patch('js/app.js',
      "hideCcPanel(); hideCalPopover(); toggleCopilot();",
      "hideCcPanel(); toggleCopilot();")
patch('js/app.js',
      "hideAppGrid(); hideCcPanel(); hideCalPopover(); hideNotifBar();",
      "hideAppGrid(); hideCcPanel(); hideNotifBar();")
patch('js/app.js',
      "if(e.key==='Escape'){ $('#search-overlay').classList.remove('on'); hideCcPanel(); hideCalPopover(); hideAppGrid(); hideNotifBar(); closeQuickLook(); }",
      "if(e.key==='Escape'){ $('#search-overlay').classList.remove('on'); hideCcPanel(); hideAppGrid(); hideNotifBar(); closeQuickLook(); }")
patch('js/app.js',
      "||e.target.closest('#cal-popover')",
      "")

# delete the popover functions block (calPopoverEl ... renderCalPopover)
s = io.open('js/app.js', encoding='utf-8').read()
start = s.index('/* ---------- Calendar + world clocks + notifications popover (clock pill) ---------- */')
end = s.index("document.addEventListener('click', e=>{ const p=calPopoverEl();")
s = s[:start] + s[end:]
# rewrite the document click handler without the popover part
old_click = "document.addEventListener('click', e=>{ const p=calPopoverEl(); if(p && p.style.display!=='none' && !p.contains(e.target) && !e.target.closest('#clock')) hideCalPopover(); const cp=document.getElementById('copilot-popover');"
new_click = "document.addEventListener('click', e=>{ const cp=document.getElementById('copilot-popover');"
assert old_click in s, 'NOT FOUND: document click handler'
s = s.replace(old_click, new_click, 1)
io.open('js/app.js', 'w', encoding='utf-8').write(s)
print('patched js/app.js :: removed cal popover functions + handler')

# world clocks: fill the Calendar app sidebar too
old_wc = """function updateWorldClocks(){ const el=document.getElementById('wc-times'); if(!el) return; const fmt=(tz)=>new Date().toLocaleTimeString('en-IN',{timeZone:tz,hour:'2-digit',minute:'2-digit',hour12:false}); el.innerHTML='<div class="wc-row"><span>Bengaluru (IST)</span><b>'+fmt('Asia/Kolkata')+'</b></div><div class="wc-row"><span>UTC</span><b>'+fmt('UTC')+'</b></div><div class="wc-row"><span>New York</span><b>'+fmt('America/New_York')+'</b></div>'; }"""
new_wc = """function updateWorldClocks(){ const fmt=(tz)=>new Date().toLocaleTimeString('en-IN',{timeZone:tz,hour:'2-digit',minute:'2-digit',hour12:false}); const html='<div class="wc-row"><span>Bengaluru (IST)</span><b>'+fmt('Asia/Kolkata')+'</b></div><div class="wc-row"><span>UTC</span><b>'+fmt('UTC')+'</b></div><div class="wc-row"><span>New York</span><b>'+fmt('America/New_York')+'</b></div>'; const el=document.getElementById('wc-times'); if(el) el.innerHTML=html; const mc=document.getElementById('mc-wc'); if(mc) mc.innerHTML=html; }"""
patch('js/app.js', old_wc, new_wc)

patch('js/app.js',
      "+'<p class=\"muted\">No events scheduled \\u2014 this calendar has no events stored.</p></aside>'",
      "+'<p class=\"muted\">No events scheduled \\u2014 this calendar has no events stored.</p><p class=\"macal-side-h\">World Clocks</p><div id=\"mc-wc\"></div></aside>'")
patch('js/app.js',
      "+'</div><div id=\"mc-grid\"></div><div class=\"macal-detail\" id=\"mc-detail\"></div></div></div>';",
      "+'</div><div id=\"mc-grid\"></div><div class=\"macal-detail\" id=\"mc-detail\"></div></div></div>';\n  updateWorldClocks();")

# index.html: drop the popover element, retitle the clock
patch('index.html',
      '  <div id="cal-popover" class="gnome-pop" role="dialog" aria-label="Calendar and world clocks" style="display:none"></div>\n',
      '')
patch('index.html',
      '<button id="clock" class="tb-pill tb-clock" title="Calendar and world clocks">—</button>',
      '<button id="clock" class="tb-pill tb-clock" title="Calendar">—</button>')
patch('index.html',
      '<div id="wg-edge" class="widget" aria-label="Edge status widget"></div>',
      '<div id="wg-gpu" class="widget" aria-label="GPU widget"></div>')

# ---------------- 5. Widgets: GPU card + area sparkline ----------------
old_edge = """  const edge=document.getElementById('wg-edge'); if(edge) edge.innerHTML='<div class="ck-head"><span class="ck-dot"></span><span>Ciago Edge</span><span class="ck-live">LIVE</span></div><div class="wg-big"><b>'+esc(sys&&sys.colo?sys.colo:'—')+'</b></div><p class="wg-note">'+upCount+'/'+health.length+' services up</p>';"""
new_edge = """  const gpu=document.getElementById('wg-gpu'); if(gpu) renderGpuCard(); if(!gpuLoading) loadGpuInfo();"""
patch('js/app.js', old_edge, new_edge)

old_spark_fn = """function netSparkSVG(){
  if(pingHist.length<2) return '<span class="muted">collecting ping…</span>';
  const lo=Math.min.apply(null,pingHist), hi=Math.max.apply(null,pingHist), span=Math.max(5,hi-lo);
  const pts=pingHist.map((p,i)=>{ const x=(i/(pingHist.length-1)*120).toFixed(1); const y=(30-((p-lo)/span)*26).toFixed(1); return x+','+y; }).join(' ');
  return '<svg class="wg-spark" viewBox="0 0 120 36" preserveAspectRatio="none" aria-hidden="true"><polyline points="'+pts+'" fill="none" stroke="#60CDFF" stroke-width="2"/></svg>';
}"""
new_spark_fn = """function netSparkSVG(){
  if(pingHist.length<2) return '<span class="muted">collecting ping…</span>';
  const lo=Math.min.apply(null,pingHist), hi=Math.max.apply(null,pingHist), span=Math.max(5,hi-lo);
  const xy=pingHist.map((p,i)=>[+(i/(pingHist.length-1)*120).toFixed(1), +(50-((p-lo)/span)*44).toFixed(1)]);
  const pts=xy.map(p=>p[0]+','+p[1]).join(' ');
  const area='M'+xy[0][0]+',54 L'+xy.map(p=>p[0]+','+p[1]).join(' L')+' L'+xy[xy.length-1][0]+',54 Z';
  return '<svg class="wg-spark" viewBox="0 0 120 54" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="wg-spark-grad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#60CDFF" stop-opacity=".35"/><stop offset="1" stop-color="#60CDFF" stop-opacity="0"/></linearGradient></defs><path d="'+area+'" fill="url(#wg-spark-grad)"/><polyline points="'+pts+'" fill="none" stroke="#60CDFF" stroke-width="2"/></svg>';
}
let gpuInfo=null, gpuLoading=false;
function renderGpuCard(){
  const el=document.getElementById('wg-gpu'); if(!el) return;
  el.innerHTML='<div class="wg-head"><span>'+icon('gauge')+' GPU</span></div><div class="wg-big"><b>'+esc(gpuInfo||'Checking…')+'</b></div><p class="wg-note">Utilisation not measurable in-browser</p>';
}
function loadGpuInfo(){
  if(gpuLoading) return; gpuLoading=true;
  const done=(txt)=>{ gpuInfo=txt; renderGpuCard(); };
  try{
    if(!navigator.gpu){ done('WebGPU unavailable'); return; }
    navigator.gpu.requestAdapter().then(async ad=>{
      if(!ad){ done('No adapter'); return; }
      let info=null;
      try{ info=ad.requestAdapterInfo?await ad.requestAdapterInfo():ad.info; }catch(e){}
      const v=info&&info.vendor?info.vendor+' ':''; const d=info&&info.device?info.device:(info&&info.architecture?info.architecture:'GPU');
      done((v+d).trim()||'GPU');
    }).catch(()=>done('WebGPU unavailable'));
  }catch(e){ done('WebGPU unavailable'); }
}"""
patch('js/app.js', old_spark_fn, new_spark_fn)

# ---------------- 1. Start menu -> Launchpad layout ----------------
patch('js/app.js',
      "function appGridEl(){ return document.getElementById('app-grid'); }",
      """let RECENT_APPS=[];
try{ RECENT_APPS=JSON.parse(localStorage.getItem('ciago_recent_apps')||'[]'); }catch(e){ RECENT_APPS=[]; }
function pushRecentApp(id){ const a=AG_APPS.find(x=>x[1]===id); if(!a) return; RECENT_APPS=RECENT_APPS.filter(x=>x!==id); RECENT_APPS.unshift(id); RECENT_APPS=RECENT_APPS.slice(0,8); try{ localStorage.setItem('ciago_recent_apps', JSON.stringify(RECENT_APPS)); }catch(e){} }
function appGridEl(){ return document.getElementById('app-grid'); }""")
patch('js/app.js',
      "function route(id){\n  if(id==='terminal') return openTerminal();",
      "function route(id){\n  if(AG_APPS.some(a=>a[1]===id)) pushRecentApp(id);\n  if(id==='terminal') return openTerminal();")

s = io.open('js/app.js', encoding='utf-8').read()
start = s.index('function renderAppGrid(){')
end = s.index("document.addEventListener('click', e=>{ const g=appGridEl();")
new_fn = """function renderAppGrid(){
  const g=appGridEl(); if(!g) return;
  const sorted=[...AG_APPS].sort((a,b)=>a[0].localeCompare(b[0]));
  let azHtml='', curL='';
  sorted.forEach(([l,id,key])=>{ const L=l[0].toUpperCase(); if(L!==curL){ curL=L; azHtml+='<div class="ag-az-h">'+L+'</div>'; } const ico=key==='avatar'?'<img class="ag-avatar ag-az-av" src="icons/adwaita/avatar-anuj.jpg" alt="">':aeroIcon(key); azHtml+='<button class="ag-az-row" data-open="'+id+'">'+ico+'<span>'+l+'</span></button>'; });
  const pinnedTiles=AG_PINNED.map(id=>{ const a=AG_APPS.find(x=>x[1]===id); if(!a) return ''; const ico=a[2]==='avatar'?'<img class="ag-avatar" src="icons/adwaita/avatar-anuj.jpg" alt="">':aeroIcon(a[2]); return '<button class="ag-tile" data-open="'+id+'">'+ico+'<span>'+a[0]+'</span></button>'; }).join('');
  const recentRows=RECENT_APPS.map(id=>{ const a=AG_APPS.find(x=>x[1]===id); if(!a) return ''; const ico=a[2]==='avatar'?'<img class="ag-avatar ag-az-av" src="icons/adwaita/avatar-anuj.jpg" alt="">':aeroIcon(a[2]); return '<button class="ag-az-row" data-open="'+id+'">'+ico+'<span>'+a[0]+'</span></button>'; }).join('');
  g.innerHTML='<div class="ag-panel ag-launch-panel">'
    +'<div class="ag-launch">'
    +'<div class="ag-az"><div class="ag-search"><input id="ag-input" placeholder="Search" aria-label="Search applications"></div><div class="ag-az-list" id="ag-az-list">'+azHtml+'</div></div>'
    +'<div class="ag-right"><h3 class="ag-h">Pinned Apps</h3><div class="ag-grid" id="ag-pinned">'+pinnedTiles+'</div>'
    +'<h3 class="ag-h">Recent Apps</h3>'+(recentRows?'<div class="ag-recent-apps">'+recentRows+'</div>':'<p class="muted">Open an app and it will show up here.</p>')
    +'</div></div>'
    +'<div class="ag-foot"><div class="ag-user"><img src="icons/adwaita/avatar-anuj.jpg" alt="Anuj Kumar Tiwari"><div><b>'+esc(D.profile.name||'Anuj Kumar Tiwari')+'</b><span>'+esc((D.profile.title||'Software Engineer')+' \\u00b7 '+(D.profile.location||'Bangalore, India'))+'</span></div></div>'
    +'<div class="ag-foot-btns"><button id="ag-settings-btn" title="Settings" aria-label="Settings">'+icon('gear')+'</button><button class="ag-pw" data-pw="shutdown" title="Shut down" aria-label="Shut down">'+icon('power')+'</button><button class="ag-pw" data-pw="restart" title="Restart" aria-label="Restart">'+icon('refresh')+'</button><button class="ag-pw" data-pw="lock" title="Lock" aria-label="Lock">'+icon('lock')+'</button></div></div>'
    +'</div>';
  g.querySelectorAll('.ag-tile[data-open], .ag-az-row[data-open]').forEach(b=>b.onclick=()=>{ hideAppGrid(); route(b.dataset.open); });
  g.querySelectorAll('.ag-pw').forEach(b=>b.onclick=()=>{ const pw=b.dataset.pw; if(pw==='shutdown'){ hideAppGrid(); route('shutdown'); } else if(pw==='restart'){ location.reload(); } else if(pw==='lock'){ lockOS(); } });
  const setBtn=g.querySelector('#ag-settings-btn');
  if(setBtn) setBtn.onclick=()=>{ hideAppGrid(); route('settings'); };
  const inp=g.querySelector('#ag-input');
  inp.oninput=()=>{ const q=inp.value.toLowerCase(); const list=g.querySelector('#ag-az-list'); list.querySelectorAll('.ag-az-row').forEach(r=>{ r.style.display=(!q||r.textContent.toLowerCase().includes(q))?'':'none'; }); list.querySelectorAll('.ag-az-h').forEach(h=>{ let n=h.nextElementSibling, vis=false; while(n&&!n.classList.contains('ag-az-h')){ if(n.style.display!=='none'){ vis=true; break; } n=n.nextElementSibling; } h.style.display=vis?'':'none'; }); };
  inp.onkeydown=e=>{ if(e.key==='Enter'){ const first=g.querySelector('#ag-az-list .ag-az-row:not([style*="none"])'); if(first){ hideAppGrid(); route(first.dataset.open); } } };
}
"""
s = s[:start] + new_fn + s[end:]
io.open('js/app.js', 'w', encoding='utf-8').write(s)
print('patched js/app.js :: renderAppGrid -> Launchpad layout')

# ---------------- CSS: Launchpad + This PC folders grid ----------------
css = io.open('css/styles.css', encoding='utf-8').read()
css += """
/* Start menu — Launchpad layout (user, 2026-12-03): A-Z list + Pinned + Recent Apps, dark design kept */
.ag-panel.ag-launch-panel{width:min(680px,94vw)}
.ag-launch{display:flex;gap:20px;min-height:0}
.ag-az{width:232px;flex:none;display:flex;flex-direction:column;min-height:0}
.ag-az .ag-search{margin-bottom:8px}
.ag-az-list{overflow-y:auto;max-height:calc(100vh - 330px);min-height:200px;padding-right:4px}
.ag-az-h{font-size:12px;font-weight:700;color:var(--text-secondary);padding:10px 8px 4px}
.ag-az-row{display:flex;align-items:center;gap:10px;width:100%;background:transparent;border:0;color:var(--text);cursor:pointer;font-size:13.5px;padding:6px 8px;border-radius:8px;text-align:left}
.ag-az-row:hover{background:rgba(255,255,255,.08)}
.ag-az-row .aero-ico{width:28px;height:28px;border-radius:8px;flex:none}
.ag-az-row .aero-ico svg{width:16px;height:16px}
.ag-az-row .ag-az-av{width:28px;height:28px;border-radius:50%}
.ag-right{flex:1;min-width:0}
.ag-right>.ag-h:first-child{margin-top:0}
.ag-recent-apps{display:flex;flex-direction:column;gap:2px}
/* This PC — User Folders in a 3-column grid like the reference */
.fe-userfolders{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
"""
io.open('css/styles.css', 'w', encoding='utf-8').write(css)
print('patched css/styles.css :: Launchpad + This PC grid CSS')

print('repair 3 done')
