#!/usr/bin/env python3
"""v17 C1: persistent ~/Desktop store + desktop icons + right-click context
menu + guestbook window + Files integration for Desktop paths."""
import re, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
JS = ROOT / 'js/app.js'
CSS = ROOT / 'css/styles.css'
js = JS.read_text()

# ---- 1. 'trash' icon: real Adwaita user-trash-symbolic, currentColor ----
A = pathlib.Path('/tmp/adwaita-extract/adwaita-icon-theme-51.0/Adwaita/symbolic/places/user-trash-symbolic.svg')
assert A.exists(), 'trash symbolic missing'
s = A.read_text().strip()
inner = re.sub(r'^<svg[^>]*>', '', s); inner = re.sub(r'</svg>\s*$', '', inner)
inner = re.sub(r'(fill|stroke)="#(?:000000|000|2e3436|2e3434|2e2e2e|222|242424|3a3a3a)"', r'\1="currentColor"', inner)
trash_svg = '<svg class="ic" viewBox="0 0 16 16" aria-hidden="true">' + inner + '</svg>'
q = chr(39)
pat = re.compile(r"^ " + q + "mail" + q + r":" + q + r"<svg.*$", re.M)
assert pat.search(js), 'mail entry not found'
m = pat.search(js)
js = js[:m.end()] + "\n 'trash':'" + trash_svg + "'," + js[m.end():]
print('trash icon added')

# ---- 2. Desktop store + icons + context menu + guestbook (before window manager) ----
block = r'''
/* ---------- Persistent ~/Desktop store (synced with Files + Terminal) ---------- */
const DESK_KEY='ciago_desktop';
const DESK_DEFAULT={dirs:{'/home/anuj/Desktop':['README.md','Projects','Resume.pdf','guestbook.log','Trash'],'/home/anuj/Desktop/Trash':[]},files:{'/home/anuj/Desktop/README.md':'# Ciago OS\n\nWelcome to Ciago OS 1.0 — Anuj Kumar Tiwari\'s portfolio as a desktop.\n\nDouble-click Projects to browse the work, Resume.pdf for the CV, and guestbook.log to sign the guestbook.\n'}};
let DESK=null;
try{ DESK=JSON.parse(localStorage.getItem(DESK_KEY)||'null'); }catch(e){ DESK=null; }
if(!DESK||!DESK.dirs||!DESK.dirs['/home/anuj/Desktop']){ DESK=JSON.parse(JSON.stringify(DESK_DEFAULT)); }
function saveDesk(){ try{ localStorage.setItem(DESK_KEY, JSON.stringify(DESK)); }catch(e){} }
function deskList(p){ return (DESK.dirs[p]||[]).slice(); }
function deskName(p){ return p.slice(p.lastIndexOf('/')+1); }
function deskParent(p){ const i=p.lastIndexOf('/'); return i<=0?'/':p.slice(0,i); }
function deskWrite(p, content){ DESK.files[p]=String(content); const par=deskParent(p); if(DESK.dirs[par]&&!DESK.dirs[par].includes(deskName(p))) DESK.dirs[par].push(deskName(p)); saveDesk(); renderDesktopIcons(); }
function deskMkdir(p){ if(DESK.dirs[p]||DESK.files[p]) return false; DESK.dirs[p]=[]; const par=deskParent(p); if(DESK.dirs[par]) DESK.dirs[par].push(deskName(p)); saveDesk(); renderDesktopIcons(); return true; }
function deskRm(p){ if(DESK.dirs[p]){ DESK.dirs[p].slice().forEach(c=>deskRm(p+'/'+c)); delete DESK.dirs[p]; } delete DESK.files[p]; const par=deskParent(p); if(DESK.dirs[par]){ const i=DESK.dirs[par].indexOf(deskName(p)); if(i>=0) DESK.dirs[par].splice(i,1); } saveDesk(); renderDesktopIcons(); return true; }
const DESK_ICONS={'README.md':['icons/adwaita/x-office-document.svg','doc'],'Projects':['icons/adwaita/org.gnome.Nautilus.svg','folder'],'Resume.pdf':['icons/adwaita/x-office-document.svg','doc'],'guestbook.log':['icons/adwaita/org.gnome.TextEditor.svg','note'],'Trash':[null,'trash']};
function renderDesktopIcons(){
  const el=document.getElementById('desktop-icons'); if(!el) return;
  el.innerHTML=deskList('/home/anuj/Desktop').map(name=>{
    const p='/home/anuj/Desktop/'+name; const isDir=!!DESK.dirs[p];
    const spec=DESK_ICONS[name]||(isDir?['icons/adwaita/folder.svg','folder']:['icons/adwaita/x-office-document.svg','doc']);
    const ico=spec[0]?'<img src="'+spec[0]+'" alt="" draggable="false">':'<span class="dicon-sym">'+icon(spec[1])+'</span>';
    return '<button class="dicon" data-path="'+esc(p)+'">'+ico+'<span class="dicon-label">'+esc(name)+'</span></button>';
  }).join('');
  el.querySelectorAll('.dicon').forEach(b=>{
    b.addEventListener('click',()=>{ el.querySelectorAll('.dicon').forEach(x=>x.classList.remove('sel')); b.classList.add('sel'); });
    b.addEventListener('dblclick',()=>openDesktopItem(b.dataset.path));
  });
}
function selectDesktopIcon(path){ const el=document.getElementById('desktop-icons'); if(!el) return; el.querySelectorAll('.dicon').forEach(x=>x.classList.toggle('sel', x.dataset.path===path)); }
function openDesktopItem(path){
  const name=deskName(path);
  if(name==='README.md') return route('readme');
  if(name==='Projects') return openFiles('/home/anuj/projects');
  if(name==='Resume.pdf') return openResume();
  if(name==='guestbook.log') return openGuestbook();
  if(name==='Trash') return openFiles('/home/anuj/Desktop/Trash');
  if(DESK.dirs[path]) return openFiles(path);
  openFiles('/home/anuj/Desktop');
}
/* ---------- Desktop right-click context menu (Libadwaita popover) ---------- */
function ctxMenuEl(){ return document.getElementById('ctx-menu'); }
function openCtxMenu(x,y){
  const m=ctxMenuEl(); if(!m) return;
  m.innerHTML='<button data-a="terminal">'+icon('terminal')+' Open Terminal Here</button>'
    +'<button data-a="newfile">'+icon('file')+' New File</button>'
    +'<button data-a="newfolder">'+icon('folder')+' New Folder</button><hr>'
    +'<button data-a="wallpaper">'+icon('image')+' Change Wallpaper</button>'
    +'<button data-a="monitor">'+icon('chart')+' System Monitor</button>'
    +'<button data-a="about">'+icon('emblemSys')+' About Ciago OS</button>';
  m.classList.add('open');
  m.style.left=Math.min(x, innerWidth-240)+'px';
  m.style.top=Math.min(y, innerHeight-260)+'px';
  m.querySelectorAll('button').forEach(b=>b.onclick=()=>{ hideCtxMenu(); ctxMenuAction(b.dataset.a); });
}
function hideCtxMenu(){ const m=ctxMenuEl(); if(m) m.classList.remove('open'); }
function cycleWallpaper(){ const order=['itachi','matrix','network','grid','minimal']; const i=order.indexOf(bgSettings.style); bgSettings.style=order[(i+1)%order.length]; saveBgSettings(); applyBackground(); toast('Wallpaper: '+(BG_LABELS[bgSettings.style]||bgSettings.style)); }
function ctxMenuAction(a){
  if(a==='terminal'){ openTerminal(); cwd='/home/anuj/Desktop'; setTermTitle(); }
  else if(a==='newfile'){ let n='Untitled.txt', i=2; while(DESK.files['/home/anuj/Desktop/'+n]||DESK.dirs['/home/anuj/Desktop/'+n]){ n='Untitled '+i+'.txt'; i++; } deskWrite('/home/anuj/Desktop/'+n, ''); selectDesktopIcon('/home/anuj/Desktop/'+n); toast('Created '+n+' on the Desktop.'); }
  else if(a==='newfolder'){ let n='New Folder', i=2; while(DESK.files['/home/anuj/Desktop/'+n]||DESK.dirs['/home/anuj/Desktop/'+n]){ n='New Folder '+i; i++; } deskMkdir('/home/anuj/Desktop/'+n); selectDesktopIcon('/home/anuj/Desktop/'+n); toast('Created folder '+n+'.'); }
  else if(a==='wallpaper'){ cycleWallpaper(); }
  else if(a==='monitor'){ route('monitor'); }
  else if(a==='about'){ route('about'); }
}
document.addEventListener('contextmenu', e=>{
  const main=document.getElementById('main');
  if(!main||!main.contains(e.target)) return;
  if(e.target.closest('.window')||e.target.closest('#dock')||e.target.closest('#topbar')||e.target.closest('#cc-panel')||e.target.closest('#cal-popover')||e.target.closest('#app-grid')||e.target.closest('#desktop-icons')) return;
  e.preventDefault(); hideCcPanel(); hideCalPopover(); openCtxMenu(e.clientX, e.clientY);
});
document.addEventListener('click', e=>{ const m=ctxMenuEl(); if(m&&m.classList.contains('open')&&!m.contains(e.target)) hideCtxMenu(); });
/* ---------- Guestbook window (live /api/os/guestbook) ---------- */
async function openGuestbook(){
  const win=openWindow('guestbook','guestbook.log — /var/log/guestbook.log','',620,460);
  const b=win.querySelector('.win-body');
  b.innerHTML='<h3>'+icon('note')+' Guestbook — visitors of Ciago OS</h3><p class="muted">Real entries stored on the edge. Sign it here, or in the terminal with <code>echo "hello" &gt;&gt; /var/log/guestbook.log</code>.</p><div id="gb-list"><p class="muted">Loading…</p></div><div style="display:flex;gap:8px;margin-top:12px"><input id="gb-name" placeholder="Your name" style="width:130px" aria-label="Your name"><input id="gb-msg" placeholder="Say hello (max 160 chars)" style="flex:1" aria-label="Message"><button class="btn" id="gb-sign">Sign</button></div>';
  const render=async()=>{
    try{ const r=await fetch('/api/os/guestbook'); const d=await r.json();
      b.querySelector('#gb-list').innerHTML=d.entries&&d.entries.length?d.entries.map(e=>'<p><b>'+esc(e.name)+'</b> <span class="muted">'+new Date(e.t).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})+'</span><br>'+esc(e.msg)+'</p>').join(''):'<p class="muted">No entries yet — be the first.</p>';
    }catch(e){ b.querySelector('#gb-list').innerHTML='<p class="muted">Could not load the guestbook (offline?).</p>'; }
  };
  render();
  const sign=async()=>{
    const name=b.querySelector('#gb-name').value.trim()||'guest';
    const msg=b.querySelector('#gb-msg').value.trim();
    if(!msg){ toast('Write a message first.'); return; }
    try{ const r=await fetch('/api/os/guestbook',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:name,message:msg})});
      const d=await r.json();
      if(!r.ok){ toast(d.error||'Could not sign the guestbook.'); return; }
      b.querySelector('#gb-msg').value=''; render(); notify({title:'Guestbook signed',body:name+': '+msg,icon:'note',category:'guestbook'});
    }catch(e){ toast('Could not sign the guestbook.'); }
  };
  b.querySelector('#gb-sign').onclick=sign;
  b.querySelector('#gb-msg').addEventListener('keydown',e=>{ if(e.key==='Enter') sign(); });
}
'''
anchor = "/* ---------- window manager ---------- */"
assert anchor in js
js = js.replace(anchor, block + anchor, 1)
print('C1 block inserted')

# ---- 3. hook renderDesktopIcons into enterOS ----
old = "  buildMenus(); buildDock(); updateTaskbar();"
assert old in js
js = js.replace(old, "  buildMenus(); buildDock(); renderDesktopIcons(); updateTaskbar();", 1)
print('enterOS hook added')

# ---- 4. Files app reads Desktop paths from the persistent store ----
old_fl = """function fileList(path){
  if(path==='/home/anuj/projects') return D.projects.map(p=>p.slug+'.md');
  return VFS[path]||[];
}"""
assert old_fl in js
js = js.replace(old_fl, """function fileList(path){
  if(path==='/home/anuj/projects') return D.projects.map(p=>p.slug+'.md');
  if(path.indexOf('/home/anuj/Desktop')===0) return deskList(path);
  return VFS[path]||[];
}""", 1)
print('fileList wired to Desktop store')

JS.write_text(js)

# ---- 5. CSS: desktop icon symbol size + label ----
css = CSS.read_text()
if '.dicon-sym' not in css:
    CSS.write_text(css + "\n.dicon-sym .ic{width:48px;height:48px;filter:drop-shadow(0 2px 4px rgba(0,0,0,.55))}\n.dicon-label{display:block;font-size:12px;line-height:1.25;text-shadow:0 1px 3px rgba(0,0,0,.85);word-break:break-word;margin-top:4px}\n")
    print('CSS dicon rules added')
print('C1 DONE')
