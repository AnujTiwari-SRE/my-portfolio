#!/usr/bin/env python3
"""Start Menu -> centred floating panel (last image): search on top, Pinned
grid, Recommended (recent files & projects), footer with user on the left and
settings + power on the right. "All apps" toggles the full list. The Open
Windows section is dropped (the taskbar dots already show running apps).
"""
import io

APP = 'js/app.js'
CSS = 'css/styles.css'
s = io.open(APP, encoding='utf-8').read()

start = s.index('function renderAppGrid(){')
end = s.index("document.addEventListener('click', e=>{ const g=appGridEl();", start)

NEW = """function renderAppGrid(){
  const g=appGridEl(); if(!g) return;
  const pinnedTiles=AG_PINNED.map(id=>{ const a=AG_APPS.find(x=>x[1]===id); if(!a) return ''; const ico=a[2]==='avatar'?'<img class="ag-avatar" src="icons/adwaita/avatar-anuj.jpg" alt="">':aeroIcon(a[2]); return '<button class="ag-tile" data-open="'+id+'">'+ico+'<span>'+a[0]+'</span></button>'; }).join('');
  const appTiles=AG_APPS.map(([l,id,key])=>{ const ico=key==='avatar'?'<img class="ag-avatar" src="icons/adwaita/avatar-anuj.jpg" alt="">':aeroIcon(key); return '<button class="ag-tile" data-open="'+id+'">'+ico+'<span>'+l+'</span></button>'; }).join('');
  const recentRows=RECENT.map((r,i)=>{ const ico=r.kind==='project'?aeroIcon('projects'):aeroIcon('doc'); return '<button class="ag-recent-row" data-i="'+i+'">'+ico+'<span><b>'+esc(r.label)+'</b><em>'+(r.kind==='project'?'Project':'File')+'</em></span></button>'; }).join('');
  g.innerHTML='<div class="ag-panel">'
    +'<div class="ag-search"><input id="ag-input" placeholder="Type here to search" aria-label="Search applications"></div>'
    +'<h3 class="ag-h">Pinned <button class="ag-all-btn" id="ag-all-btn">All apps \\u203a</button></h3><div class="ag-grid" id="ag-pinned">'+pinnedTiles+'</div>'
    +'<div id="ag-all" hidden><h3 class="ag-h">All Applications</h3><div class="ag-grid" id="ag-apps">'+appTiles+'</div></div>'
    +'<div id="ag-rec">'
    +(recentRows?'<h3 class="ag-h">Recommended</h3><div class="ag-recent">'+recentRows+'</div>':'<h3 class="ag-h">Recommended</h3><p class="muted">Open an app or a file and it will show up here.</p>')
    +'</div>'
    +'<div class="ag-foot"><div class="ag-user"><img src="icons/adwaita/avatar-anuj.jpg" alt="Anuj Kumar Tiwari"><div><b>'+esc(D.profile.name||'Anuj Kumar Tiwari')+'</b><span>'+esc((D.profile.title||'Software Engineer')+' \\u00b7 '+(D.profile.location||'Bangalore, India'))+'</span></div></div>'
    +'<div class="ag-foot-btns"><button id="ag-settings-btn" title="Settings" aria-label="Settings">'+icon('gear')+'</button><button class="ag-pw" data-pw="shutdown" title="Shut down" aria-label="Shut down">'+icon('power')+'</button><button class="ag-pw" data-pw="restart" title="Restart" aria-label="Restart">'+icon('refresh')+'</button><button class="ag-pw" data-pw="lock" title="Lock" aria-label="Lock">'+icon('lock')+'</button></div></div>'
    +'</div>';
  g.querySelectorAll('.ag-tile[data-open]').forEach(b=>b.onclick=()=>{ hideAppGrid(); route(b.dataset.open); });
  g.querySelectorAll('.ag-recent-row').forEach(b=>b.onclick=()=>{ hideAppGrid(); openRecent(RECENT[+b.dataset.i]); });
  g.querySelectorAll('.ag-pw').forEach(b=>b.onclick=()=>{ const pw=b.dataset.pw; if(pw==='shutdown'){ hideAppGrid(); route('shutdown'); } else if(pw==='restart'){ location.reload(); } else if(pw==='lock'){ lockOS(); } });
  const setBtn=g.querySelector('#ag-settings-btn');
  if(setBtn) setBtn.onclick=()=>{ hideAppGrid(); route('settings'); };
  const allBtn=g.querySelector('#ag-all-btn'), allSec=g.querySelector('#ag-all'), pinned=g.querySelector('#ag-pinned'), rec=g.querySelector('#ag-rec');
  if(allBtn) allBtn.onclick=()=>{ const show=allSec.hidden; allSec.hidden=!show; pinned.style.display=show?'none':''; rec.style.display=show?'none':''; allBtn.textContent=show?'\\u2039 Pinned':'All apps \\u203a'; };
  const inp=g.querySelector('#ag-input');
  inp.oninput=()=>{ const q=inp.value.toLowerCase(); if(q && allSec.hidden){ allSec.hidden=false; pinned.style.display='none'; rec.style.display='none'; allBtn.textContent='\\u2039 Pinned'; } g.querySelectorAll('#ag-apps .ag-tile, #ag-pinned .ag-tile').forEach(t=>{ t.style.display=t.textContent.toLowerCase().includes(q)?'':'none'; }); };
  inp.onkeydown=e=>{ if(e.key==='Enter'){ const first=g.querySelector('#ag-apps .ag-tile:not([style*="none"])'); if(first){ hideAppGrid(); route(first.dataset.open); } } };
}
"""

s = s[:start] + NEW + s[end:]
io.open(APP, 'w', encoding='utf-8').write(s)

css = io.open(CSS, encoding='utf-8').read()
old = "#app-grid{position:fixed;inset:0;z-index:8000;background:rgba(10,10,10,.82);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);display:none;flex-direction:column;align-items:center;padding:48px 20px 90px;overflow-y:auto}"
new = "#app-grid{position:fixed;inset:0;z-index:8000;background:transparent;display:none;flex-direction:column;align-items:center;justify-content:flex-end;padding:0 20px 68px;overflow-y:auto}"
assert old in css; css = css.replace(old, new, 1)
assert '.ag-panel{' not in css
css += """
/* Start Menu — centred floating panel (last image) */
.ag-panel{width:min(640px,94vw);max-height:calc(100vh - 140px);overflow-y:auto;background:rgba(35,38,51,.92);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);border:1px solid rgba(255,255,255,.16);border-radius:20px;box-shadow:0 20px 50px rgba(0,0,0,.65);padding:24px;box-sizing:border-box}
.ag-panel .ag-search{width:100%;margin-bottom:8px}
.ag-panel .ag-search input{text-align:left}
.ag-panel .ag-h{width:auto;margin:16px 0 10px;display:flex;justify-content:space-between;align-items:center}
.ag-all-btn{background:none;border:0;color:var(--text);cursor:pointer;font-size:12px;padding:2px 6px;border-radius:6px}
.ag-all-btn:hover{background:rgba(255,255,255,.12)}
.ag-panel .ag-grid{width:auto}
#ag-pinned{grid-template-columns:repeat(4,1fr)}
.ag-panel .ag-recent{width:auto}
.ag-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:22px;padding-top:16px;border-top:1px solid var(--divider)}
.ag-panel .ag-user{width:auto;margin:0}
.ag-panel .ag-user img{width:40px;height:40px}
.ag-panel .ag-user b{font-size:14px}
.ag-panel .ag-user span{font-size:11px}
.ag-foot-btns{display:flex;gap:6px;flex:none}
.ag-foot-btns button{width:34px;height:34px;border-radius:50%;border:0;background:transparent;color:var(--text);cursor:pointer;display:flex;align-items:center;justify-content:center}
.ag-foot-btns button:hover{background:rgba(255,255,255,.12)}
.ag-foot-btns button:focus-visible{outline:2px solid var(--green);outline-offset:1px}
.ag-foot-btns svg{width:16px;height:16px}
.ag-panel .ag-pw{padding:0}
"""
io.open(CSS, 'w', encoding='utf-8').write(css)
print('start menu done')
