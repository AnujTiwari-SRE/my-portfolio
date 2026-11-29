#!/usr/bin/env python3
"""v19 E1 patch: UI fixes the user asked for (before the 7 backend features).
1. Windows open centred at 75% of the viewport (was 640x440, top-left cascade).
2. Desktop icons draggable (pointer drag, positions persisted in DESK.pos).
3. Right-click on a desktop icon -> icon menu (Open / Open in Files / Rename /
   Move to Trash / Empty Trash) + deskMoveEntry/deskRename/emptyTrash.
4. App Grid: About (gear) and Scheduler (blob gear) no longer look like
   Settings (gear): About -> new 'info' icon, Scheduler -> new 'clock' icon.
5. Notification panel like real Fedora: notification cards (app icon + app
   name + time-ago + title + body + dismiss X), Do Not Disturb switch and
   Clear button in the footer; two realistic notifications seeded once.
6. index.html: #icon-menu, Copilot top-bar button + popover shell, #whatsnew card shell.
7. CSS for the above.
"""
import re

js = open('js/app.js').read()
html = open('index.html').read()
css = open('css/styles.css').read()

def rep(s, old, new, what):
    assert old in s, what + ' not found'
    return s.replace(old, new, 1)

# ---------------- 1. openWindow: centred 75% ----------------
old = "  el.style.width=(w||640)+'px'; el.style.height=(h||440)+'px';\n  el.style.left=(40+ (winCount%5)*36)+'px'; el.style.top=(30+(winCount%5)*28)+'px'; winCount++;"
new = ("  const W=w||Math.round(innerWidth*0.75), H=h||Math.round((innerHeight-30)*0.75);\n"
       "  el.style.width=W+'px'; el.style.height=H+'px';\n"
       "  el.style.left=Math.max(0,Math.round((innerWidth-W)/2))+'px'; el.style.top=Math.round(30+Math.max(0,(innerHeight-30-H)/2))+'px'; winCount++;")
js = rep(js, old, new, 'openWindow size/pos')
print('windows centred 75%')

# ---------------- 2. DESK.pos + move/rename/trash helpers ----------------
old = "if(!DESK||!DESK.dirs||!DESK.dirs['/home/anuj/Desktop']){ DESK=JSON.parse(JSON.stringify(DESK_DEFAULT)); }"
new = ("if(!DESK||!DESK.dirs||!DESK.dirs['/home/anuj/Desktop']){ DESK=JSON.parse(JSON.stringify(DESK_DEFAULT)); }\n"
       "if(!DESK.pos) DESK.pos={};")
js = rep(js, old, new, 'DESK.pos init')

old = "function deskRm(p){"
new = ("""function deskMoveEntry(oldPath, newPath){
  if(oldPath===newPath) return true;
  if(DESK.dirs[newPath]||DESK.files[newPath]) return false;
  const par=deskParent(oldPath), newPar=deskParent(newPath);
  const list=DESK.dirs[par]; if(!list||!DESK.dirs[newPar]) return false;
  const i=list.indexOf(deskName(oldPath)); if(i<0) return false;
  if(newPar===par) list[i]=deskName(newPath); else { list.splice(i,1); DESK.dirs[newPar].push(deskName(newPath)); }
  if(DESK.dirs[oldPath]){
    const dirs={}; Object.keys(DESK.dirs).forEach(k=>{ if(k===oldPath||k.startsWith(oldPath+'/')) dirs[newPath+k.slice(oldPath.length)]=DESK.dirs[k]; });
    Object.keys(DESK.dirs).forEach(k=>{ if(k===oldPath||k.startsWith(oldPath+'/')) delete DESK.dirs[k]; });
    Object.assign(DESK.dirs, dirs);
    Object.keys(DESK.files).forEach(k=>{ if(k.startsWith(oldPath+'/')){ DESK.files[newPath+k.slice(oldPath.length)]=DESK.files[k]; delete DESK.files[k]; } });
  } else if(DESK.files[oldPath]!==undefined){ DESK.files[newPath]=DESK.files[oldPath]; delete DESK.files[oldPath]; }
  Object.keys(DESK.pos||{}).forEach(k=>{ if(k===oldPath||k.startsWith(oldPath+'/')){ DESK.pos[newPath+k.slice(oldPath.length)]=DESK.pos[k]; delete DESK.pos[k]; } });
  saveDesk(); renderDesktopIcons(); return true;
}
function deskRename(oldPath, newName){
  newName=(newName||'').trim(); if(!newName||newName.includes('/')) return false;
  return deskMoveEntry(oldPath, deskParent(oldPath)+'/'+newName);
}
function deskMoveToTrash(path){
  if(path==='/home/anuj/Desktop/Trash') return false;
  const trash='/home/anuj/Desktop/Trash'; if(!DESK.dirs[trash]) DESK.dirs[trash]=[];
  const name=deskName(path); let dest=trash+'/'+name, n=1;
  while(DESK.dirs[dest]||DESK.files[dest]){ n++; dest=trash+'/'+name.replace(/(\\.[^.]+)?$/, ' ('+n+')$1'); }
  return deskMoveEntry(path, dest);
}
function emptyTrash(){ const t='/home/anuj/Desktop/Trash'; (DESK.dirs[t]||[]).slice().forEach(c=>deskRm(t+'/'+c)); toast('Trash emptied.'); }
function deskRm(p){""")
js = rep(js, old, new, 'desk move/rename/trash helpers')
print('desk move/rename/trash helpers')

# ---------------- 3. renderDesktopIcons: absolute + drag + icon menu ----------------
m = re.search(r"function renderDesktopIcons\(\)\{.*?^}\n", js, re.S | re.M)
assert m, 'renderDesktopIcons not found'
new_render = r"""function renderDesktopIcons(){
  const el=document.getElementById('desktop-icons'); if(!el) return;
  const items=deskList('/home/anuj/Desktop');
  el.innerHTML=items.map((name,i)=>{
    const p='/home/anuj/Desktop/'+name; const isDir=!!DESK.dirs[p];
    const spec=DESK_ICONS[name]||(isDir?['icons/adwaita/folder.svg','folder']:['icons/adwaita/x-office-document.svg','doc']);
    const ico=spec[0]?'<img src="'+spec[0]+'" alt="" draggable="false">':'<span class="dicon-sym">'+icon(spec[1])+'</span>';
    const pos=(DESK.pos&&DESK.pos[p])||{x:14,y:8+i*104};
    return '<button class="dicon" data-path="'+esc(p)+'" style="left:'+pos.x+'px;top:'+pos.y+'px">'+ico+'<span class="dicon-label">'+esc(name)+'</span></button>';
  }).join('');
  el.querySelectorAll('.dicon').forEach(b=>{
    const path=b.dataset.path;
    b.addEventListener('click',()=>{ if(b._dragged) return; el.querySelectorAll('.dicon').forEach(x=>x.classList.remove('sel')); b.classList.add('sel'); });
    b.addEventListener('dblclick',()=>{ if(b._dragged) return; openDesktopItem(path); });
    b.addEventListener('contextmenu',e=>{ e.preventDefault(); e.stopPropagation(); el.querySelectorAll('.dicon').forEach(x=>x.classList.remove('sel')); b.classList.add('sel'); openIconMenu(path, e.clientX, e.clientY); });
    b.addEventListener('pointerdown',e=>{
      if(e.button!==0||e.target.tagName==='INPUT') return;
      const sx=e.clientX, sy=e.clientY, ox=parseFloat(b.style.left)||0, oy=parseFloat(b.style.top)||0;
      const rect=el.getBoundingClientRect(); let moved=false;
      const mv=ev=>{ const dx=ev.clientX-sx, dy=ev.clientY-sy; if(!moved&&Math.hypot(dx,dy)<4) return; moved=true; b._dragged=true;
        b.style.left=Math.max(0,Math.min(innerWidth-100,ox+dx))+'px'; b.style.top=Math.max(0,Math.min(rect.height-100,oy+dy))+'px'; };
      const up=()=>{ document.removeEventListener('pointermove',mv); document.removeEventListener('pointerup',up);
        if(moved){ if(!DESK.pos) DESK.pos={}; DESK.pos[path]={x:parseFloat(b.style.left),y:parseFloat(b.style.top)}; saveDesk(); setTimeout(()=>{ b._dragged=false; },60); } };
      document.addEventListener('pointermove',mv); document.addEventListener('pointerup',up);
    });
  });
}
function iconMenuEl(){ return document.getElementById('icon-menu'); }
function hideIconMenu(){ const m=iconMenuEl(); if(m) m.classList.remove('open'); }
function openIconMenu(path, x, y){
  const m=iconMenuEl(); if(!m) return;
  const name=deskName(path); const isDir=!!DESK.dirs[path]; const isTrash=path==='/home/anuj/Desktop/Trash';
  const ext=name.includes('.')?name.slice(name.lastIndexOf('.')):'';
  let items='<button data-a="open">'+icon('file')+' Open</button>';
  if(isDir) items+='<button data-a="files">'+icon('folder')+' Open in Files</button>';
  items+='<button data-a="rename">'+icon('note')+' Rename…</button><hr>';
  if(isTrash) items+='<button data-a="empty">'+icon('trash')+' Empty Trash</button>';
  else items+='<button data-a="trash">'+icon('trash')+' Move to Trash</button>';
  m.innerHTML=items; m.classList.add('open');
  m.style.left=Math.min(x, innerWidth-240)+'px'; m.style.top=Math.min(y, innerHeight-220)+'px';
  m.querySelectorAll('button').forEach(b=>b.onclick=()=>{ hideIconMenu(); iconMenuAction(b.dataset.a, path); });
}
function iconMenuAction(a, path){
  if(a==='open') openDesktopItem(path);
  else if(a==='files') openFiles(path);
  else if(a==='rename') startIconRename(path);
  else if(a==='trash'){ if(deskMoveToTrash(path)) toast('Moved '+deskName(path)+' to Trash.'); }
  else if(a==='empty') emptyTrash();
}
function startIconRename(path){
  const b=document.querySelector('.dicon[data-path="'+path+'"]'); if(!b) return;
  const label=b.querySelector('.dicon-label'); if(!label) return;
  const name=deskName(path);
  const inp=document.createElement('input'); inp.className='dicon-rename'; inp.value=name; inp.setAttribute('aria-label','Rename');
  label.replaceWith(inp); inp.focus(); inp.select();
  let done=false;
  const commit=ok=>{ if(done) return; done=true; const v=inp.value.trim();
    if(ok&&v&&v!==name){ if(!deskRename(path,v)) toast('That name is already used.'); else toast('Renamed to '+v+'.'); }
    renderDesktopIcons(); };
  inp.addEventListener('keydown',e=>{ e.stopPropagation(); if(e.key==='Enter') commit(true); if(e.key==='Escape') commit(false); });
  inp.addEventListener('pointerdown',e=>e.stopPropagation());
  inp.addEventListener('click',e=>e.stopPropagation());
  inp.addEventListener('blur',()=>commit(true));
}
"""
js = js[:m.start()] + new_render + js[m.end():]
print('renderDesktopIcons rewritten (draggable + icon menu)')

# hide icon menu on outside click / Esc (piggyback the ctx-menu hide path)
old = "function hideCtxMenu(){"
assert old in js, 'hideCtxMenu not found'
js = js.replace(old, "function hideCtxMenu(){ hideIconMenu();", 1)
print('icon menu hides with ctx menu')

# ---------------- 4. distinct app icons ----------------
old = "const AG_ICONS={scheduler:'activity',opensource:'code',search:'search',resume:'doc',about:'emblemSys'};"
assert old in js, 'AG_ICONS not found'
js = js.replace(old, "const AG_ICONS={scheduler:'clock',opensource:'code',search:'search',resume:'doc',about:'info'};", 1)
# add 'clock' + 'info' ICONS entries after the 'gauge' entry
m = re.search(r" 'gauge':'<svg[^>]*>.*?</svg>',\n", js)
assert m, 'gauge ICONS entry not found'
add = (" 'clock':'<svg class=\"ic\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M12 7v5l3.5 2\"/></svg>',\n"
       " 'info':'<svg class=\"ic\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M12 11v5\"/><circle cx=\"12\" cy=\"7.8\" r=\"1.15\" fill=\"currentColor\" stroke=\"none\"/></svg>',\n")
js = js[:m.end()] + add + js[m.end():]
# About in the desktop context menu: gear -> info
old = "'<button data-a=\"about\">'+icon('emblemSys')+' About Ciago OS</button>'"
assert old in js, 'ctx about icon not found'
js = js.replace(old, "'<button data-a=\"about\">'+icon('info')+' About Ciago OS</button>'", 1)
print('About/info + Scheduler/clock icons distinct')

# ---------------- 5. Fedora notification panel ----------------
# seed two realistic notifications once (exactly the ones in the user's Fedora screenshot)
old = "try{ NOTIFS=JSON.parse(localStorage.getItem('ciago_notifs')||'[]'); }catch(e){ NOTIFS=[]; }"
new = ("""try{ NOTIFS=JSON.parse(localStorage.getItem('ciago_notifs')||'[]'); }catch(e){ NOTIFS=[]; }
const NOTIF_APP={system:'Ciago OS',edge:'Ciago OS',mail:'Mail',guestbook:'Guestbook',wall:'Messages',files:'Files',software:'Software',music:'Music',terminal:'Terminal',scheduler:'Scheduler'};
function timeAgo(t){ const s=Math.max(0,Math.floor((Date.now()-t)/1000)); if(s<60) return 'Just now'; const m=Math.floor(s/60); if(m<60) return m+(m===1?' minute ago':' minutes ago'); const h=Math.floor(m/60); if(h<24) return h+(h===1?' hour ago':' hours ago'); return Math.floor(h/24)+'d ago'; }
if(!localStorage.getItem('ciago_notifs_seeded')&&NOTIFS.length===0){
  NOTIFS=[
    {t:Date.now(), title:'File Operations', body:'All file operations have been completed', icon:'folder', category:'files'},
    {t:Date.now()-5*60*1000, title:'Software Updates Downloaded', body:'Software updates have been downloaded and are ready to install', icon:'refresh', category:'software'},
  ]; saveNotifs(); localStorage.setItem('ciago_notifs_seeded','1');
}""")
js = rep(js, old, new, 'notif seed + helpers')
# rewrite the left column of renderCalPopover
old = """  const notifs=NOTIFS.slice(0,8);
  const left=notifs.length
    ? '<div class="notif-list">'+notifs.map(n=>'<div class="notif-item"><b>'+esc(n.title)+'</b><span>'+esc(n.body||'')+'</span></div>').join('')+'</div><button class="cal-clear" id="cal-clear">Clear All</button>'
    : icon('bell')+'<h4>No Notifications</h4><p>Notifications from Ciago OS appear here.</p>';"""
new = """  const notifs=NOTIFS.slice(0,8);
  const left=(notifs.length
    ? '<div class="notif-list">'+notifs.map((n,i)=>{
        const app=NOTIF_APP[n.category]||'Ciago OS';
        return '<div class="notif-card"><div class="notif-head"><span class="notif-app-ico">'+icon(n.icon||'bell')+'</span><b>'+esc(app)+'</b><span class="notif-time">'+esc(timeAgo(n.t))+'</span><button class="notif-x" data-i="'+i+'" aria-label="Dismiss notification">\\u00d7</button></div><div class="notif-title">'+esc(n.title)+'</div>'+(n.body?'<div class="notif-body">'+esc(n.body)+'</div>':'')+'</div>';
      }).join('')+'</div>'
    : '<div class="cal-empty">'+icon('bell')+'<h4>No Notifications</h4><p>Notifications from Ciago OS appear here.</p></div>')
    + '<div class="notif-foot"><button id="cal-dnd" class="dnd-switch" role="switch" aria-checked="'+(dndOn()?'true':'false')+'"><span>Do Not Disturb</span><i class="'+(dndOn()?'on':'')+'"></i></button>'
    + (notifs.length?'<button class="cal-clear" id="cal-clear">Clear</button>':'') + '</div>';"""
js = rep(js, old, new, 'notif left column')
# wire dismiss + DND after the Clear wiring
old = """  const cl=p.querySelector('#cal-clear');
  if(cl) cl.onclick=()=>{ clearNotifs(); renderCalPopover(); };"""
new = """  const cl=p.querySelector('#cal-clear');
  if(cl) cl.onclick=()=>{ clearNotifs(); renderCalPopover(); };
  p.querySelectorAll('.notif-x').forEach(x=>x.onclick=()=>{ NOTIFS.splice(+x.dataset.i,1); saveNotifs(); renderCalPopover(); });
  const dndBtn=p.querySelector('#cal-dnd');
  if(dndBtn) dndBtn.onclick=()=>{ cc.dnd=!cc.dnd; saveCc(); renderCalPopover(); };"""
js = rep(js, old, new, 'notif dismiss + DND wiring')
print('Fedora notification panel')

# ---------------- 6. index.html: icon menu, copilot button/popover, whatsnew card ----------------
old = '  <div id="ctx-menu" role="menu" aria-label="Desktop menu"></div>'
assert old in html, 'ctx-menu div not found'
html = html.replace(old, old + '\n  <div id="icon-menu" role="menu" aria-label="Icon menu"></div>', 1)
old = '      <button class="tb-pill" id="search-btn" title="Ctrl+K">Search (Ctrl+K)</button>'
assert old in html, 'search-btn not found'
html = html.replace(old, old + '\n      <button class="tb-pill" id="copilot-btn" title="Ask Copilot — AI help about this portfolio"><svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style="width:14px;height:14px;vertical-align:-2px"><path d="M12 2l1.9 6.1L20 10l-6.1 1.9L12 18l-1.9-6.1L4 10l6.1-1.9z"/></svg> Copilot</button>', 1)
old = '  <div id="cal-popover" class="gnome-pop" role="dialog" aria-label="Calendar, world clocks and notifications" style="display:none"></div>'
assert old in html, 'cal-popover div not found'
html = html.replace(old, old + '\n  <div id="copilot-popover" class="gnome-pop" role="dialog" aria-label="Copilot" style="display:none"></div>', 1)
old = '    <div id="conky" style="display:none" aria-label="Live system status"></div>'
assert old in html, 'conky div not found'
html = html.replace(old, old + '\n    <div id="whatsnew" style="display:none" aria-label="What is new"></div>', 1)
print('index.html shells added')

# ---------------- 7. CSS ----------------
old = "#desktop-icons{position:fixed;left:14px;top:44px;bottom:120px;width:104px;display:flex;flex-direction:column;flex-wrap:wrap;gap:4px;z-index:5;align-content:flex-start}"
new = "#desktop-icons{position:fixed;left:0;top:44px;right:0;bottom:120px;z-index:5;pointer-events:none}"
css = rep(css, old, new, '#desktop-icons container')
old = ".dicon{width:96px;padding:8px 4px 6px;border-radius:10px;text-align:center;color:#fff;cursor:default;background:transparent;border:1px solid transparent;font:inherit}"
new = (".dicon{position:absolute;width:96px;padding:8px 4px 6px;border-radius:10px;text-align:center;color:#fff;cursor:default;background:transparent;border:1px solid transparent;font:inherit;pointer-events:auto;touch-action:none}\n"
       ".dicon-rename{width:88px;font:inherit;font-size:12px;text-align:center;background:#1e1e22;color:#fff;border:1px solid #3584e4;border-radius:6px;padding:2px 4px;margin-top:4px;outline:none}")
css = rep(css, old, new, '.dicon absolute + rename input')
# icon menu mirrors ctx menu
old = "#ctx-menu{position:fixed;z-index:9000;min-width:230px;background:#28282d;border:1px solid rgba(255,255,255,.1);border-radius:14px;padding:6px;box-shadow:0 12px 32px rgba(0,0,0,.55);display:none}"
new = old + "\n#icon-menu{position:fixed;z-index:9000;min-width:220px;background:#28282d;border:1px solid rgba(255,255,255,.1);border-radius:14px;padding:6px;box-shadow:0 12px 32px rgba(0,0,0,.55);display:none}\n#icon-menu.open{display:block}\n#icon-menu button{display:flex;width:100%;gap:10px;align-items:center;padding:8px 10px;border-radius:8px;background:none;border:0;color:#f4f4f5;font-size:13.5px;text-align:left;cursor:pointer;font:inherit}\n#icon-menu button:hover{background:rgba(255,255,255,.1)}\n#icon-menu button .ic{width:16px;height:16px;flex:none}\n#icon-menu hr{border:0;border-top:1px solid rgba(255,255,255,.09);margin:5px 4px}"
css = rep(css, old, new, '#icon-menu css')
# notification cards (replace the old simple list rules)
old = ".cal-left .notif-list{width:100%;text-align:left;overflow-y:auto;max-height:300px}\n.cal-left .notif-item{padding:8px;border-radius:10px;background:rgba(255,255,255,.05);margin-bottom:6px;color:#e8e8e8}\n.cal-left .notif-item b{display:block;font-size:13px}\n.cal-left .notif-item span{font-size:12px;color:#b9b9b9}"
new = (".cal-left{align-items:stretch;justify-content:flex-start;text-align:left}\n"
       ".cal-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;flex:1;color:#9a9996}\n"
       ".cal-empty .ic{width:44px;height:44px;opacity:.6;margin-bottom:10px}\n"
       ".cal-empty h4{color:#e8e8e8;margin:0 0 4px;font-size:14px}\n"
       ".cal-empty p{margin:2px 0;font-size:12.5px}\n"
       ".notif-list{width:100%;text-align:left;overflow-y:auto;max-height:300px;display:flex;flex-direction:column;gap:8px}\n"
       ".notif-card{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.08);border-radius:12px;padding:10px 12px}\n"
       ".notif-head{display:flex;align-items:center;gap:6px;font-size:12px;color:#c9c9cf}\n"
       ".notif-app-ico{display:inline-flex}.notif-app-ico .ic{width:14px;height:14px}\n"
       ".notif-head b{color:#fff;font-weight:600}\n"
       ".notif-time{margin-left:auto;color:#9a9aa2;font-size:11px;white-space:nowrap}\n"
       ".notif-x{margin-left:6px;background:transparent;border:none;color:#9a9aa2;font-size:16px;line-height:1;cursor:pointer;padding:2px 5px;border-radius:6px}\n"
       ".notif-x:hover{background:rgba(255,255,255,.12);color:#fff}\n"
       ".notif-title{font-weight:700;font-size:13px;margin-top:6px;color:#fff}\n"
       ".notif-body{font-size:12px;color:#c9c9cf;margin-top:2px;line-height:1.35}\n"
       ".notif-foot{display:flex;align-items:center;justify-content:space-between;margin-top:10px;gap:8px}\n"
       ".dnd-switch{display:flex;align-items:center;gap:8px;background:transparent;border:none;color:#e8e8ec;font-size:12px;cursor:pointer;padding:4px 2px;font:inherit}\n"
       ".dnd-switch i{width:32px;height:18px;border-radius:10px;background:rgba(255,255,255,.18);position:relative;display:inline-block;transition:background .15s;flex:none}\n"
       ".dnd-switch i::after{content:'';position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:#fff;transition:left .15s}\n"
       ".dnd-switch i.on{background:#3584e4}\n"
       ".dnd-switch i.on::after{left:16px}\n"
       ".cal-clear{background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.12);color:#fff;border-radius:8px;padding:5px 12px;font-size:12px;cursor:pointer}")
css = rep(css, old, new, 'notif card css')
# copilot popover + whatsnew card
old = "#online-pill{font-variant-numeric:tabular-nums}"
new = (old + "\n"
       "#copilot-popover{width:380px;max-width:94vw;padding:14px}\n"
       "#copilot-popover h3{margin:0 0 8px;font-size:14px}\n"
       "#copilot-popover .co-row{display:flex;gap:8px}\n"
       "#copilot-popover input{flex:1;background:#1e1e22;border:1px solid rgba(255,255,255,.15);border-radius:9px;color:#fff;padding:9px 11px;font:inherit;font-size:13.5px;outline:none}\n"
       "#copilot-popover input:focus{border-color:#3584e4}\n"
       "#copilot-popover .co-ans{margin-top:10px;font-size:13.5px;line-height:1.5;color:#e8e8e8;white-space:pre-wrap}\n"
       "#copilot-popover .co-hint{margin-top:8px;font-size:12px;color:#9a9996}\n"
       "#whatsnew{position:fixed;left:130px;top:44px;width:330px;max-width:86vw;z-index:6;background:rgba(30,30,34,.92);border:1px solid rgba(255,255,255,.12);border-radius:16px;padding:14px;color:#f4f4f5;box-shadow:0 12px 32px rgba(0,0,0,.45);backdrop-filter:blur(12px)}\n"
       "#whatsnew h3{margin:0 0 4px;font-size:14px}\n"
       "#whatsnew .wn-sub{font-size:12px;color:#9a9996;margin-bottom:8px}\n"
       "#whatsnew .wn-item{padding:8px 0;border-top:1px solid rgba(255,255,255,.08);font-size:13px;line-height:1.45}\n"
       "#whatsnew .wn-item b{display:block;font-size:13px}\n"
       "#whatsnew .wn-item span{color:#9a9996;font-size:12px}")
css = rep(css, old, new, 'copilot + whatsnew css')
# mobile: desktop-icons container keeps working (absolute icons use inline left/top)
old = "  #desktop-icons{left:6px;top:40px;width:88px}"
new = "  #desktop-icons{top:40px}"
css = rep(css, old, new, 'mobile desktop-icons')

open('js/app.js', 'w').write(js)
open('index.html', 'w').write(html)
open('css/styles.css', 'w').write(css)
print('E1 DONE')
