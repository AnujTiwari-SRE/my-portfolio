#!/usr/bin/env python3
"""Repair round 3, part 2 — the steps after the openCalendar anchor fix.

The first script applied the monitor/tray/preview/This-PC/popover/world-clock
patches, then failed on the Calendar sidebar anchor (the file uses a literal
em-dash, not the \\u2014 escape). This script finishes the rest.
"""
import io

def patch(path, old, new, n=1):
    s = io.open(path, encoding='utf-8').read()
    assert old in s, 'NOT FOUND in %s: %s' % (path, old[:90])
    s = s.replace(old, new, n)
    io.open(path, 'w', encoding='utf-8').write(s)
    print('patched', path, '::', old[:60].replace('\n', ' '))

# Calendar app sidebar: World Clocks section (literal em-dash in the file)
patch('js/app.js',
      "+'<p class=\"muted\">No events scheduled — this calendar has no events stored.</p></aside>'",
      "+'<p class=\"muted\">No events scheduled — this calendar has no events stored.</p><p class=\"macal-side-h\">World Clocks</p><div id=\"mc-wc\"></div></aside>'")
patch('js/app.js',
      "+'</div><div id=\"mc-grid\"></div><div class=\"macal-detail\" id=\"mc-detail\"></div></div></div>';",
      "+'</div><div id=\"mc-grid\"></div><div class=\"macal-detail\" id=\"mc-detail\"></div></div></div>';\n  updateWorldClocks();")

# index.html: drop the popover element, retitle the clock, wg-edge -> wg-gpu
patch('index.html',
      '  <div id="cal-popover" class="gnome-pop" role="dialog" aria-label="Calendar and world clocks" style="display:none"></div>\n',
      '')
patch('index.html',
      '<button id="clock" class="tb-pill tb-clock" title="Calendar and world clocks">—</button>',
      '<button id="clock" class="tb-pill tb-clock" title="Calendar">—</button>')
patch('index.html',
      '<div id="wg-edge" class="widget" aria-label="Edge status widget"></div>',
      '<div id="wg-gpu" class="widget" aria-label="GPU widget"></div>')

# Widgets: GPU card + area sparkline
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

# Start menu -> Launchpad layout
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
