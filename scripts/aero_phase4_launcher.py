import re

# Aero Phase 4, part 1 — Start launcher (user, 2026-12-02 21:41 IST:
# "move to next phase of refactoring UI"). The Activities app grid
# becomes a Start-style launcher: user avatar + name, Pinned Apps,
# Recent Files & Projects (tracked in localStorage), Open Windows,
# All Applications, and a power row (Shut down / Restart / Lock).
# The Ciago logo still opens it; search still works.

js_path = "js/app.js"
js = open(js_path, encoding="utf-8").read()

# 1) Pinned apps + Recent tracking, right after AG_APPS.
anchor = "const AG_APPS=[['Terminal','terminal','terminal'],['Files','files','files'],['Projects','projects','projects'],['Scheduler Playground','scheduler','scheduler'],['Open Source','opensource','opensource'],['Calculator','calc','calc'],['Notes','notes','notes'],['Calendar','calendar','calendar'],['System Monitor','monitor','monitor'],['File Search','search','search'],['Music Player','music','music'],['Resume','resume','doc'],['About','about','about'],['Contact','contact','avatar'],['Settings','settings','settings']];"
assert js.count(anchor) == 1, "AG_APPS not found"
js = js.replace(anchor, anchor + """
const AG_PINNED=['terminal','files','projects','calc','notes','calendar','monitor','music'];
let RECENT=[];
try{ RECENT=JSON.parse(localStorage.getItem('ciago_recent')||'[]'); }catch(e){ RECENT=[]; }
function pushRecent(kind, label, slug){ RECENT=RECENT.filter(r=>!(r.kind===kind&&r.label===label)); RECENT.unshift({kind:kind,label:label,slug:slug}); RECENT=RECENT.slice(0,6); try{ localStorage.setItem('ciago_recent', JSON.stringify(RECENT)); }catch(e){} }
function openRecent(r){ if(r.kind==='project'){ openProject(r.slug); } else if(r.slug==='resume'){ openResume(); } else if(r.slug==='guestbook'){ openGuestbook(); } else { openFiles('/home/anuj'); } }""")

# 2) Hook the recent tracker into the three file/project openers.
old = "function openProject(slug){\n  const p=D.projects.find(x=>x.slug===slug); if(!p) return;"
assert js.count(old) == 1, "openProject not found"
js = js.replace(old, "function openProject(slug){\n  const p=D.projects.find(x=>x.slug===slug); if(!p) return;\n  pushRecent('project', p.name, slug);")

old = "function openResume(){ const win=openWindow('resume','Anuj_Resume.pdf',"
assert js.count(old) == 1, "openResume not found"
js = js.replace(old, "function openResume(){ pushRecent('file','Anuj_Resume.pdf','resume'); const win=openWindow('resume','Anuj_Resume.pdf',")

old = "async function openGuestbook(){\n  const win=openWindow('guestbook','guestbook.log — /var/log/guestbook.log','');"
assert js.count(old) == 1, "openGuestbook not found"
js = js.replace(old, "async function openGuestbook(){\n  pushRecent('file','guestbook.log','guestbook');\n  const win=openWindow('guestbook','guestbook.log — /var/log/guestbook.log','');")

# 3) Rewrite renderAppGrid as the Start launcher.
old = """function renderAppGrid(){
  const g=appGridEl(); if(!g) return;
  const winIds=Object.keys(windows).filter(id=>windows[id].style.display!=='none');
  const winTiles=winIds.map(id=>{ const t=windows[id].querySelector('.win-title-text').textContent; return '<button class="ag-tile" data-win="'+id+'"><span class="ag-win-ico">'+icon('grid')+'</span><span>'+esc(t)+'</span></button>'; }).join('');
  const appTiles=AG_APPS.map(([l,id,key])=>{ const ico=key==='avatar'?'<img class="ag-avatar" src="icons/adwaita/avatar-anuj.jpg" alt="">':aeroIcon(key); return '<button class="ag-tile" data-open="'+id+'">'+ico+'<span>'+l+'</span></button>'; }).join('');
  g.innerHTML='<div class="ag-search"><input id="ag-input" placeholder="Type to search" aria-label="Search applications"></div>'
    +(winTiles?'<h3 class="ag-h">Open Windows</h3><div class="ag-grid">'+winTiles+'</div>':'')
    +'<h3 class="ag-h">Applications</h3><div class="ag-grid" id="ag-apps">'+appTiles+'</div>';
  g.querySelectorAll('.ag-tile[data-win]').forEach(b=>b.onclick=()=>{ hideAppGrid(); const el=windows[b.dataset.win]; if(el){ el.style.display='flex'; focusWin(b.dataset.win); } });
  g.querySelectorAll('.ag-tile[data-open]').forEach(b=>b.onclick=()=>{ hideAppGrid(); route(b.dataset.open); });
  const inp=g.querySelector('#ag-input');
  inp.oninput=()=>{ const q=inp.value.toLowerCase(); g.querySelectorAll('#ag-apps .ag-tile').forEach(t=>{ t.style.display=t.textContent.toLowerCase().includes(q)?'':'none'; }); };
  inp.onkeydown=e=>{ if(e.key==='Enter'){ const first=g.querySelector('#ag-apps .ag-tile:not([style*="none"])'); if(first){ hideAppGrid(); route(first.dataset.open); } } };
}"""
assert js.count(old) == 1, "renderAppGrid not found"
js = js.replace(old, """function renderAppGrid(){
  const g=appGridEl(); if(!g) return;
  const winIds=Object.keys(windows).filter(id=>windows[id].style.display!=='none');
  const winTiles=winIds.map(id=>{ const t=windows[id].querySelector('.win-title-text').textContent; return '<button class="ag-tile" data-win="'+id+'"><span class="ag-win-ico">'+icon('grid')+'</span><span>'+esc(t)+'</span></button>'; }).join('');
  const pinnedTiles=AG_PINNED.map(id=>{ const a=AG_APPS.find(x=>x[1]===id); if(!a) return ''; const ico=a[2]==='avatar'?'<img class="ag-avatar" src="icons/adwaita/avatar-anuj.jpg" alt="">':aeroIcon(a[2]); return '<button class="ag-tile" data-open="'+id+'">'+ico+'<span>'+a[0]+'</span></button>'; }).join('');
  const appTiles=AG_APPS.map(([l,id,key])=>{ const ico=key==='avatar'?'<img class="ag-avatar" src="icons/adwaita/avatar-anuj.jpg" alt="">':aeroIcon(key); return '<button class="ag-tile" data-open="'+id+'">'+ico+'<span>'+l+'</span></button>'; }).join('');
  const recentRows=RECENT.map((r,i)=>{ const ico=r.kind==='project'?aeroIcon('projects'):aeroIcon('doc'); return '<button class="ag-recent-row" data-i="'+i+'">'+ico+'<span><b>'+esc(r.label)+'</b><em>'+(r.kind==='project'?'Project':'File')+'</em></span></button>'; }).join('');
  g.innerHTML='<div class="ag-user"><img src="icons/adwaita/avatar-anuj.jpg" alt="Anuj Kumar Tiwari"><div><b>'+esc(D.profile.name||'Anuj Kumar Tiwari')+'</b><span>'+esc((D.profile.title||'Software Engineer')+' · '+(D.profile.location||'Bangalore, India'))+'</span></div></div>'
    +'<div class="ag-search"><input id="ag-input" placeholder="Type to search" aria-label="Search applications"></div>'
    +'<h3 class="ag-h">Pinned Apps</h3><div class="ag-grid" id="ag-pinned">'+pinnedTiles+'</div>'
    +(recentRows?'<h3 class="ag-h">Recent Files &amp; Projects</h3><div class="ag-recent">'+recentRows+'</div>':'')
    +(winTiles?'<h3 class="ag-h">Open Windows</h3><div class="ag-grid">'+winTiles+'</div>':'')
    +'<h3 class="ag-h">All Applications</h3><div class="ag-grid" id="ag-apps">'+appTiles+'</div>'
    +'<div class="ag-power"><button class="ag-pw" data-pw="shutdown">'+icon('power')+' Shut down</button><button class="ag-pw" data-pw="restart">'+icon('refresh')+' Restart</button><button class="ag-pw" data-pw="lock">'+icon('lock')+' Lock</button></div>';
  g.querySelectorAll('.ag-tile[data-win]').forEach(b=>b.onclick=()=>{ hideAppGrid(); const el=windows[b.dataset.win]; if(el){ el.style.display='flex'; focusWin(b.dataset.win); } });
  g.querySelectorAll('.ag-tile[data-open]').forEach(b=>b.onclick=()=>{ hideAppGrid(); route(b.dataset.open); });
  g.querySelectorAll('.ag-recent-row').forEach(b=>b.onclick=()=>{ hideAppGrid(); openRecent(RECENT[+b.dataset.i]); });
  g.querySelectorAll('.ag-pw').forEach(b=>b.onclick=()=>{ const pw=b.dataset.pw; if(pw==='shutdown'){ hideAppGrid(); route('shutdown'); } else if(pw==='restart'){ location.reload(); } else if(pw==='lock'){ lockOS(); } });
  const inp=g.querySelector('#ag-input');
  inp.oninput=()=>{ const q=inp.value.toLowerCase(); g.querySelectorAll('#ag-apps .ag-tile, #ag-pinned .ag-tile').forEach(t=>{ t.style.display=t.textContent.toLowerCase().includes(q)?'':'none'; }); };
  inp.onkeydown=e=>{ if(e.key==='Enter'){ const first=g.querySelector('#ag-apps .ag-tile:not([style*="none"])'); if(first){ hideAppGrid(); route(first.dataset.open); } } };
}""")
open(js_path, "w", encoding="utf-8").write(js)
print("Start launcher built (avatar, pinned, recent, power)")

css_path = "css/styles.css"
css = open(css_path, encoding="utf-8").read()
anchor = ".ag-h{color:var(--text);font-size:13px;font-weight:700;margin:18px 0 10px;width:min(860px,94vw)}"
assert css.count(anchor) == 1, "ag-h rule not found"
css = css.replace(anchor, anchor + """
.ag-user{display:flex;align-items:center;gap:14px;width:min(860px,94vw);margin-bottom:8px}
.ag-user img{width:56px;height:56px;border-radius:50%;object-fit:cover;border:2px solid rgba(255,255,255,.25)}
.ag-user b{display:block;font-size:17px;color:var(--text)}
.ag-user span{display:block;font-size:12px;color:var(--muted)}
.ag-recent{display:flex;flex-direction:column;gap:6px;width:min(860px,94vw)}
.ag-recent-row{display:flex;align-items:center;gap:12px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.08);border-radius:12px;padding:8px 12px;color:var(--text);cursor:pointer;text-align:left}
.ag-recent-row:hover{background:rgba(255,255,255,.12)}
.ag-recent-row .aero-ico{width:32px;height:32px;border-radius:8px;flex-shrink:0}
.ag-recent-row b{display:block;font-size:13px}
.ag-recent-row em{display:block;font-style:normal;font-size:11px;color:var(--muted)}
.ag-power{display:flex;gap:10px;justify-content:center;width:min(860px,94vw);margin-top:26px}
.ag-pw{display:flex;align-items:center;gap:8px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);border-radius:999px;padding:9px 18px;color:var(--text);font-size:13px;cursor:pointer}
.ag-pw:hover{background:rgba(255,255,255,.16)}
.ag-pw svg{width:15px;height:15px}""")
open(css_path, "w", encoding="utf-8").write(css)
print("launcher CSS added")

t_path = "tests/test.js"
t = open(t_path, encoding="utf-8").read()
anchor = "  test('taskbar is Windows-like: logo is the launcher, no desktop duplicates (user, 2026-12-02 21:19 IST)', () => {"
assert t.count(anchor) == 1, "launcher test anchor not found"
t = t.replace(anchor, """  test('Phase 4 Start launcher: avatar, Pinned Apps, Recent Files & Projects, power row', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    assert.ok(js.includes("const AG_PINNED=['terminal','files','projects','calc','notes','calendar','monitor','music']"), 'eight pinned apps');
    assert.ok(js.includes("localStorage.getItem('ciago_recent')"), 'recent items persist in this browser');
    assert.ok(js.includes("function pushRecent(kind, label, slug)"), 'opening a project or file records it as recent');
    assert.ok(js.includes("pushRecent('project', p.name, slug)"), 'opening a project records it');
    assert.ok(js.includes("pushRecent('file','Anuj_Resume.pdf','resume')"), 'opening the resume records it');
    assert.ok(js.includes('class="ag-user"'), 'launcher shows the user header');
    assert.ok(js.includes('icons/adwaita/avatar-anuj.jpg'), 'launcher header uses the real user photo');
    assert.ok(js.includes('Pinned Apps'), 'launcher has a Pinned Apps section');
    assert.ok(js.includes('Recent Files &amp; Projects'), 'launcher has a Recent Files & Projects section');
    assert.ok(js.includes('data-pw="shutdown"'), 'power row has Shut down');
    assert.ok(js.includes('data-pw="restart"'), 'power row has Restart');
    assert.ok(js.includes('data-pw="lock"'), 'power row has Lock');
    assert.ok(js.includes("pw==='shutdown'"), 'Shut down routes to the shutdown screen');
    assert.ok(js.includes('location.reload()'), 'Restart reloads the OS');
    assert.ok(css.includes('.ag-user img{width:56px;height:56px;border-radius:50%'), 'user avatar is a round photo');
    assert.ok(css.includes('.ag-power{'), 'power row is styled');
    assert.ok(!js.includes("['Projects','projects']") || js.includes("AG_PINNED"), 'no stale dock assertion here');
  });
""" + anchor)
open(t_path, "w", encoding="utf-8").write(t)
print("launcher tests added")
