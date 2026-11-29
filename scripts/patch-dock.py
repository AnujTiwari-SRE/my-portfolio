import pathlib

# ---------- js/app.js: dock (real icons, dots, Show Apps) + App Grid + focus tracking ----------
p = pathlib.Path('js/app.js'); s = p.read_text()

# focusedWin tracking
old = "let windows = {}, zTop = 10, winCount = 0, termHist = [], histIdx = -1, cwd = '/home/anuj';"
new = "let windows = {}, zTop = 10, winCount = 0, termHist = [], histIdx = -1, cwd = '/home/anuj', focusedWin = null;"
assert old in s; s = s.replace(old, new)

old = """function focusWin(id){ const el=windows[id]; if(!el)return; el.style.zIndex=++zTop; document.querySelectorAll('.task-btn[data-win]').forEach(b=>b.classList.toggle('active', b.dataset.win===id)); }"""
new = """function focusWin(id){ const el=windows[id]; if(!el)return; focusedWin=id; el.style.zIndex=++zTop; document.querySelectorAll('.task-btn[data-win]').forEach(b=>b.classList.toggle('active', b.dataset.win===id)); syncDockDots(); }"""
assert old in s; s = s.replace(old, new)

old = """function closeWin(id){ const el=windows[id]; if(el) el.remove(); delete windows[id]; updateTaskbar(); }"""
new = """function closeWin(id){ const el=windows[id]; if(el) el.remove(); delete windows[id]; if(focusedWin===id) focusedWin=null; updateTaskbar(); }
function syncDockDots(){
  const DW={home:'files'};
  document.querySelectorAll('#dock .dock-item[data-open]').forEach(b=>{
    const wid=DW[b.dataset.open]||b.dataset.open;
    const w=windows[wid];
    const vis=!!w && w.style.display!=='none';
    const min=!!w && !vis;
    b.classList.toggle('active', vis && focusedWin===wid);
    b.classList.toggle('running', vis && focusedWin!==wid);
    b.classList.toggle('minimized', min);
  });
}"""
assert old in s; s = s.replace(old, new)

old = """ $('#task-status').textContent = (flags.flag&&flags.idor&&flags.root)?'★ root unlocked — offer-letter.txt available':'ready · mode: '+mode; const DW={home:'files'}; document.querySelectorAll('#dock .dock-item').forEach(b=>{ const w=windows[DW[b.dataset.open]||b.dataset.open]; b.classList.toggle('active', !!w && w.style.display!=='none'); }); }"""
new = """ $('#task-status').textContent = (flags.flag&&flags.idor&&flags.root)?'★ root unlocked — offer-letter.txt available':'ready · mode: '+mode; syncDockDots(); }"""
assert old in s; s = s.replace(old, new)

# buildDock: real Adwaita app icons as <img>, separator + Show Apps, img-error fallback
old = """function buildDock(){
  const items=[[appIcon('home'),'Home','home'],[appIcon('terminal'),'Terminal','terminal'],[appIcon('folder'),'Projects','projects'],[appIcon('calculator'),'Calculator','calc'],[appIcon('note'),'Notes','notes'],[appIcon('calendar'),'Calendar','calendar'],[appIcon('chart'),'Monitor','monitor'],[appIcon('music'),'Music','music'],[appIcon('doc'),'README.txt','readme'],[appIcon('mail'),'Contact','contact']];
  $('#dock').innerHTML = items.map(([ico,l,id])=>'<button class="dock-item" data-open="'+id+'" title="'+l+'"><span class="ico">'+ico+'</span></button>').join('');"""
new = """const DOCK_ICONS={home:['icons/adwaita/org.gnome.Nautilus.svg','home'],terminal:['icons/adwaita/org.gnome.Terminal.svg','terminal'],projects:['icons/adwaita/org.gnome.Builder.svg','folder'],calc:['icons/adwaita/org.gnome.Calculator.svg','calculator'],notes:['icons/adwaita/org.gnome.TextEditor.svg','note'],calendar:['icons/adwaita/org.gnome.Calendar.svg','calendar'],monitor:['icons/adwaita/org.gnome.SystemMonitor.svg','chart'],music:['icons/adwaita/org.gnome.Music.svg','music'],readme:['icons/adwaita/x-office-document.svg','doc'],contact:['icons/adwaita/avatar-default.svg','mail']};
function buildDock(){
  const items=[['Home','home'],['Terminal','terminal'],['Projects','projects'],['Calculator','calc'],['Notes','notes'],['Calendar','calendar'],['Monitor','monitor'],['Music','music'],['README.txt','readme'],['Contact','contact']];
  $('#dock').innerHTML = items.map(([l,id])=>{ const [src,fb]=DOCK_ICONS[id]; return '<button class="dock-item" data-open="'+id+'" title="'+l+'"><span class="ico"><img src="'+src+'" alt="'+l+'" data-fallback="'+fb+'" draggable="false"></span></button>'; }).join('')
    +'<span class="dock-sep" aria-hidden="true"></span>'
    +'<button class="dock-item" data-apps="1" title="Show Applications"><span class="ico">'+icon('appGrid')+'</span></button>';"""
assert old in s; s = s.replace(old, new)

old = """  document.querySelectorAll('#dock [data-open]').forEach(b=>b.onclick=()=>route(b.dataset.open));
}"""
new = """  document.querySelectorAll('#dock [data-open]').forEach(b=>b.onclick=()=>route(b.dataset.open));
  const appsBtn=document.querySelector('#dock [data-apps]'); if(appsBtn) appsBtn.onclick=()=>toggleAppGrid();
  const dock=$('#dock');
  if(dock && !dock.dataset.errBound){ dock.dataset.errBound='1'; dock.addEventListener('error', e=>{ const t=e.target; if(t && t.tagName==='IMG' && t.dataset.fallback){ t.outerHTML=appIcon(t.dataset.fallback); } }, true); }
}
/* ---------- Activities overview / App Grid (Show Applications) ---------- */
const AG_APPS=[['Terminal','terminal','icons/adwaita/org.gnome.Terminal.svg'],['Files','files','icons/adwaita/org.gnome.Nautilus.svg'],['Projects','projects','icons/adwaita/org.gnome.Builder.svg'],['Scheduler Playground','scheduler',null],['Open Source','opensource',null],['Calculator','calc','icons/adwaita/org.gnome.Calculator.svg'],['Notes','notes','icons/adwaita/org.gnome.TextEditor.svg'],['Calendar','calendar','icons/adwaita/org.gnome.Calendar.svg'],['System Monitor','monitor','icons/adwaita/org.gnome.SystemMonitor.svg'],['File Search','search',null],['Music Player','music','icons/adwaita/org.gnome.Music.svg'],['Resume','resume',null],['About','about',null],['Contact','contact','icons/adwaita/avatar-default.svg'],['Settings','settings','icons/adwaita/org.gnome.Settings.svg']];
const AG_ICONS={scheduler:'activity',opensource:'code',search:'search',resume:'doc',about:'emblemSys'};
function appGridEl(){ return document.getElementById('app-grid'); }
function appGridOpen(){ const g=appGridEl(); return !!g && g.classList.contains('open'); }
function toggleAppGrid(){ if(appGridOpen()){ hideAppGrid(); } else { renderAppGrid(); appGridEl().classList.add('open'); const inp=document.getElementById('ag-input'); if(inp){ inp.value=''; inp.focus(); } } }
function hideAppGrid(){ const g=appGridEl(); if(g) g.classList.remove('open'); }
function renderAppGrid(){
  const g=appGridEl(); if(!g) return;
  const winIds=Object.keys(windows).filter(id=>windows[id].style.display!=='none');
  const winTiles=winIds.map(id=>{ const t=windows[id].querySelector('.win-title-text').textContent; return '<button class="ag-tile" data-win="'+id+'"><span class="ag-win-ico">'+icon('grid')+'</span><span>'+esc(t)+'</span></button>'; }).join('');
  const appTiles=AG_APPS.map(([l,id,src])=>{ const ico=src?'<img src="'+src+'" alt="">':'<span class="ag-sym">'+icon(AG_ICONS[id]||'grid')+'</span>'; return '<button class="ag-tile" data-open="'+id+'">'+ico+'<span>'+l+'</span></button>'; }).join('');
  g.innerHTML='<div class="ag-search"><input id="ag-input" placeholder="Type to search applications…" aria-label="Search applications"></div>'
    +(winTiles?'<h3 class="ag-h">Open Windows</h3><div class="ag-grid">'+winTiles+'</div>':'')
    +'<h3 class="ag-h">Applications</h3><div class="ag-grid" id="ag-apps">'+appTiles+'</div>';
  g.querySelectorAll('.ag-tile[data-win]').forEach(b=>b.onclick=()=>{ hideAppGrid(); const el=windows[b.dataset.win]; if(el){ el.style.display='flex'; focusWin(b.dataset.win); } });
  g.querySelectorAll('.ag-tile[data-open]').forEach(b=>b.onclick=()=>{ hideAppGrid(); route(b.dataset.open); });
  const inp=g.querySelector('#ag-input');
  inp.oninput=()=>{ const q=inp.value.toLowerCase(); g.querySelectorAll('#ag-apps .ag-tile').forEach(t=>{ t.style.display=t.textContent.toLowerCase().includes(q)?'':'none'; }); };
  inp.onkeydown=e=>{ if(e.key==='Enter'){ const first=g.querySelector('#ag-apps .ag-tile:not([style*="none"])'); if(first){ hideAppGrid(); route(first.dataset.open); } } };
}
document.addEventListener('click', e=>{ const g=appGridEl(); if(g && g.classList.contains('open') && e.target===g) hideAppGrid(); });"""
assert old in s; s = s.replace(old, new)
p.write_text(s)
print('js dock + app grid patched')

# ---------- css/styles.css: GNOME Dash geometry + dots + app grid ----------
p = pathlib.Path('css/styles.css'); s = p.read_text()
old = """#dock{position:fixed;left:50%;bottom:10px;transform:translateX(-50%);width:auto;max-width:calc(100vw - 16px);padding:8px 12px;display:flex;flex-direction:row;gap:8px;align-items:center;z-index:60;background:color-mix(in srgb,var(--panel) 88%,transparent);border:1px solid var(--border);border-radius:18px;box-shadow:0 12px 32px rgba(0,0,0,.55);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);overflow-x:auto}
.dock-item{background:transparent;border:0;color:var(--text);width:52px;padding:8px 0 6px;border-radius:12px;text-align:center;transition:transform .15s ease,background .15s ease,outline-color .15s ease;position:relative;flex-shrink:0}
.dock-item:hover,.dock-item.active{background:color-mix(in srgb,var(--green) 16%,transparent);outline:1px solid var(--border);transform:translateY(-2px) scale(1.03)}
.dock-item .ico{display:block}
.dock-item .ico svg{width:40px;height:40px}
.dock-item.active::after{content:'';position:absolute;left:50%;bottom:1px;transform:translateX(-50%);width:6px;height:6px;border-radius:50%;background:var(--green)}
#dock-tip{position:fixed;z-index:70;background:var(--panel);border:1px solid var(--border);color:var(--text);padding:5px 10px;border-radius:6px;font-size:12px;font-weight:600;pointer-events:none;opacity:0;transition:opacity .12s ease;transform:translate(-50%,-100%);white-space:nowrap;box-shadow:0 4px 16px rgba(0,0,0,.4)}"""
new = """#dock{position:fixed;left:50%;bottom:10px;transform:translateX(-50%);width:auto;max-width:calc(100vw - 16px);padding:10px;display:flex;flex-direction:row;gap:6px;align-items:center;z-index:60;background:color-mix(in srgb,#222226 85%,transparent);border:1px solid rgba(255,255,255,.1);border-radius:20px;box-shadow:0 12px 32px rgba(0,0,0,.55);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);overflow-x:auto}
.dock-item{background:transparent;border:0;color:var(--text);width:56px;padding:4px 0 6px;border-radius:14px;text-align:center;transition:transform .18s cubic-bezier(.34,1.56,.64,1),background .15s ease;position:relative;flex-shrink:0}
.dock-item:hover{background:rgba(255,255,255,.12);transform:translateY(-4px) scale(1.1)}
.dock-item.active{background:rgba(255,255,255,.1)}
.dock-item .ico{display:block}
.dock-item .ico svg{width:44px;height:44px}
.dock-item .ico img{width:44px;height:44px;filter:drop-shadow(0 2px 4px rgba(0,0,0,.4))}
.dock-item.minimized .ico{opacity:.5}
.dock-item.active::after,.dock-item.running::after,.dock-item.minimized::after{content:'';position:absolute;left:50%;bottom:1px;transform:translateX(-50%);width:4px;height:4px;border-radius:50%}
.dock-item.active::after{background:var(--green)}
.dock-item.running::after,.dock-item.minimized::after{background:rgba(255,255,255,.85)}
.dock-sep{width:1px;height:28px;background:rgba(255,255,255,.12);margin:0 4px;flex-shrink:0}
#dock-tip{position:fixed;z-index:70;background:rgba(24,24,27,.95);border:1px solid rgba(255,255,255,.1);color:var(--text);padding:4px 12px;border-radius:999px;font-size:12px;font-weight:600;pointer-events:none;opacity:0;transition:opacity .12s ease;transform:translate(-50%,-100%);white-space:nowrap;box-shadow:0 4px 16px rgba(0,0,0,.4)}
#app-grid{position:fixed;inset:0;z-index:8000;background:rgba(10,10,10,.82);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);display:none;flex-direction:column;align-items:center;padding:48px 20px 90px;overflow-y:auto}
#app-grid.open{display:flex}
.ag-search{width:min(480px,90vw);margin-bottom:26px}
.ag-search input{width:100%;background:#28282d;border:1px solid rgba(255,255,255,.12);border-radius:999px;padding:10px 18px;font-size:14px;color:var(--text);text-align:center}
.ag-h{color:var(--text);font-size:13px;font-weight:700;margin:18px 0 10px;width:min(860px,94vw)}
.ag-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:14px;width:min(860px,94vw)}
.ag-tile{background:transparent;border:0;color:var(--text);text-align:center;padding:12px 6px;border-radius:14px;cursor:pointer}
.ag-tile:hover{background:rgba(255,255,255,.1)}
.ag-tile img{width:56px;height:56px;filter:drop-shadow(0 4px 8px rgba(0,0,0,.5))}
.ag-tile .ag-sym{display:block}
.ag-tile .ag-sym svg,.ag-tile .ag-win-ico svg{width:56px;height:56px}
.ag-tile span{display:block;font-size:12px;margin-top:6px}
.ag-tile .ag-win-ico{display:block;color:var(--green2)}"""
assert old in s; s = s.replace(old, new)
# mobile dock icon size for the new 44px icons
s = s.replace(".dock-item .ico svg{width:34px;height:34px}", ".dock-item .ico svg,.dock-item .ico img{width:34px;height:34px}")
p.write_text(s)
print('css dock + app grid patched')
