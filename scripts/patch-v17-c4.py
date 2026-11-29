#!/usr/bin/env python3
"""v17 C4: fast systemd boot splash, GDM lock screen (Super+L), window snap
zones, hot corner, App Grid dock-on-top, remove stale .toast CSS."""
import pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
JS = ROOT / 'js/app.js'
CSS = ROOT / 'css/styles.css'
HTML = ROOT / 'index.html'
js = JS.read_text()

# ---- 1. Boot: systemd-style lines, ~110ms each (<1.5s), skippable, once per session ----
old_boot = """const bootLines = ['[ OK ] Ciago OS 1.0 (security edition) — kernel loaded','[ OK ] Mounting /home/anuj … resume found','2019  Diploma, Computer Science — Hanswahini Institute, Prayagraj','2022  B.Tech CSE — Shri Ramswaroop Memorial University, Lucknow (7.4/10)','2024  Synapsesphere — React Native app, 5,000 installs in 30 days','2025  Microtex — e-commerce +25% checkout, credential platform for 3,000 users','2026  Reliance Jio — WebSocket dashboard for 1,200 users, sub-second refresh','2026  Founded Ciago Technologies — ciagotech.com','2026  CDAC — IT Infrastructure, Systems and Security, Bangalore','[ OK ] Scheduler ready: fill local first, burst overflow to cloud','[ OK ] Type "help" in the terminal, or open Projects.'];
let bi=0; const bootTimer=setInterval(()=>{ if(bi<bootLines.length){ $('#boot-log').textContent += bootLines[bi++]+'\\n'; } else { clearInterval(bootTimer); $('#boot-enter').style.display='inline-block'; } },260);"""
assert old_boot in js
js = js.replace(old_boot, """const bootLines = ['[ OK ] Ciago OS 1.0 (security edition) — kernel loaded','[ OK ] Mounted /home/anuj — resume found','[ OK ] 2019  Diploma, Computer Science — Hanswahini Institute, Prayagraj','[ OK ] 2022  B.Tech CSE — Shri Ramswaroop Memorial University, Lucknow (7.4/10)','[ OK ] 2024  Synapsesphere — React Native app, 5,000 installs in 30 days','[ OK ] 2025  Microtex — e-commerce +25% checkout, credential platform for 3,000 users','[ OK ] 2026  Reliance Jio — WebSocket dashboard for 1,200 users, sub-second refresh','[ OK ] 2026  Founded Ciago Technologies — ciagotech.com','[ OK ] 2026  CDAC — IT Infrastructure, Systems and Security, Bangalore','[ OK ] Scheduler ready: fill local first, burst overflow to cloud','[ OK ] Reached target Ciago Edge Desktop'];
let bi=0, bootDone=false;
function finishBoot(){ if(bootDone) return; bootDone=true; clearInterval(bootTimer); $('#boot-enter').style.display='inline-block'; }
const bootTimer=setInterval(()=>{ if(bi<bootLines.length){ $('#boot-log').textContent += bootLines[bi++]+'\\n'; } else { finishBoot(); } },110);
$('#boot').addEventListener('click', finishBoot);
document.addEventListener('keydown', function bootSkip(e){ if(!bootDone && (e.key==='Enter'||e.key===' '||e.key==='Escape')){ finishBoot(); } }, {once:false});
if(sessionStorage.getItem('ciago_boot')==='1'){ bi=bootLines.length; $('#boot-log').textContent=bootLines.join('\\n')+'\\n'; finishBoot(); }
else { sessionStorage.setItem('ciago_boot','1'); }""", 1)
print('boot splash fast + skippable + once per session')

# ---- 2. GDM lock screen (session lock, distinct from the mode-picker lock) ----
old_lock = "function lockOS(){ hideCcPanel(); const desk=document.getElementById('desktop'); if(desk) desk.classList.remove('on'); showLock(); }"
assert old_lock in js
js = js.replace(old_lock, """function lockOS(){ hideCcPanel(); hideCalPopover(); hideAppGrid(); const desk=document.getElementById('desktop'); if(desk) desk.classList.remove('on'); showGdmLock(); }
function showGdmLock(){
  const now=new Date();
  const c=document.getElementById('lock-clock'); if(c) c.textContent=now.toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hour12:false});
  const d=document.getElementById('lock-date'); if(d) d.textContent=now.toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',weekday:'long',day:'numeric',month:'long',year:'numeric'});
  const l=document.getElementById('lock-screen'); if(l) l.classList.add('open');
}
function unlockGdm(){ const l=document.getElementById('lock-screen'); if(l) l.classList.remove('open'); const desk=document.getElementById('desktop'); if(desk) desk.classList.add('on'); }
document.addEventListener('keydown', e=>{
  if(e.metaKey && (e.key.toLowerCase()==='l')){ e.preventDefault(); const desk=document.getElementById('desktop'); if(desk&&desk.classList.contains('on')) lockOS(); }
});
let __metaDownAt=0, __metaUsed=false;
document.addEventListener('keydown', e=>{ if(e.key==='Meta'){ __metaDownAt=Date.now(); __metaUsed=false; } else if(e.metaKey){ __metaUsed=true; } });
document.addEventListener('keyup', e=>{ if(e.key==='Meta'&&__metaDownAt&&!__metaUsed&&Date.now()-__metaDownAt<400){ const desk=document.getElementById('desktop'); if(desk&&desk.classList.contains('on')) toggleAppGrid(); } __metaDownAt=0; });""", 1)
print('GDM lock + Super+L + Super toggle added')

# ---- 3. Hot corner (350ms dwell) + unlock button wiring (append near enterOS bindings) ----
old_unlock = "$('#lock-recruiter').onclick=()=>enterOS('recruiter'); $('#lock-hacker').onclick=()=>enterOS('hacker');"
assert old_unlock in js
js = js.replace(old_unlock, old_unlock + """
const __unlockBtn=document.getElementById('lock-unlock'); if(__unlockBtn) __unlockBtn.onclick=()=>unlockGdm();
let __hotTimer=null;
const __hot=document.getElementById('hot-corner');
if(__hot){ __hot.addEventListener('mouseenter',()=>{ __hotTimer=setTimeout(()=>{ const desk=document.getElementById('desktop'); if(desk&&desk.classList.contains('on')) toggleAppGrid(); },350); }); __hot.addEventListener('mouseleave',()=>{ if(__hotTimer){ clearTimeout(__hotTimer); __hotTimer=null; } }); }""", 1)
print('hot corner + unlock wired')

# ---- 4. Snap zones in the window drag handler ----
old_drag = """  const bar=el.querySelector('.win-title'); let sx,sy,ox,oy,drag=false;
  bar.addEventListener('mousedown',e=>{ if(e.target.tagName==='BUTTON')return; drag=true; sx=e.clientX; sy=e.clientY; ox=el.offsetLeft; oy=el.offsetTop; });
  document.addEventListener('mousemove',e=>{ if(!drag)return; el.classList.remove('max'); el.style.left=Math.max(0,ox+e.clientX-sx)+'px'; el.style.top=Math.max(0,oy+e.clientY-sy)+'px'; });
  document.addEventListener('mouseup',()=>drag=false);"""
assert old_drag in js
js = js.replace(old_drag, """  const bar=el.querySelector('.win-title'); let sx,sy,ox,oy,drag=false,snapSide=null;
  function showSnap(side){ snapSide=side; const p=document.getElementById('snap-preview'); if(!p) return; p.style.display=side?'block':'none'; p.classList.toggle('left', side==='left'); p.classList.toggle('right', side==='right'); }
  bar.addEventListener('mousedown',e=>{ if(e.target.tagName==='BUTTON')return; drag=true; sx=e.clientX; sy=e.clientY; ox=el.offsetLeft; oy=el.offsetTop; });
  document.addEventListener('mousemove',e=>{ if(!drag)return; el.classList.remove('max'); el.style.left=Math.max(0,ox+e.clientX-sx)+'px'; el.style.top=Math.max(0,oy+e.clientY-sy)+'px'; if(e.clientX<=4) showSnap('left'); else if(e.clientX>=innerWidth-4) showSnap('right'); else showSnap(null); });
  document.addEventListener('mouseup',()=>{ if(!drag) return; drag=false; if(snapSide){ el.style.left=snapSide==='left'?'0px':'50%'; el.style.top='30px'; el.style.width='50%'; el.style.height='calc(100vh - 30px)'; focusWin(id); } showSnap(null); });""", 1)
print('snap zones added')

# ---- 5. App Grid: dock stays visible above the overlay ----
old_tog = "function toggleAppGrid(){ const g=appGridEl(); if(!g) return; if(appGridOpen()){ hideAppGrid(); } else { renderAppGrid(); g.classList.add('open'); g.style.display='flex';"
assert old_tog in js
js = js.replace(old_tog, "function toggleAppGrid(){ const g=appGridEl(); if(!g) return; if(appGridOpen()){ hideAppGrid(); } else { renderAppGrid(); g.classList.add('open'); g.style.display='flex'; const dk=document.getElementById('dock'); if(dk) dk.classList.add('dock-on-top');", 1)
old_hide = "function hideAppGrid(){ const g=appGridEl(); if(g){ g.classList.remove('open'); g.style.display='none'; } }"
assert old_hide in js
js = js.replace(old_hide, "function hideAppGrid(){ const g=appGridEl(); if(g){ g.classList.remove('open'); g.style.display='none'; } const dk=document.getElementById('dock'); if(dk) dk.classList.remove('dock-on-top'); }", 1)
print('dock-on-top for App Grid')

# ---- 6. App Grid search placeholder: "Type to search" like real GNOME ----
old_search = "const inp=document.getElementById('ag-input');"
# find the search input placeholder in renderAppGrid
m = re.search(r"placeholder=\"[^\"]*\"", js)
print('search placeholder found:', m.group(0) if m else None)
if m and 'Type to search applications' in m.group(0):
    js = js.replace(m.group(0), 'placeholder="Type to search"', 1)
    print('search placeholder shortened')

JS.write_text(js)

# ---- 7. CSS: remove the stale old .toast rule (conflicts with the new pill toasts) ----
css = CSS.read_text()
old_css = ".toast{position:fixed;right:16px;bottom:52px;background:var(--green);color:#00150a;padding:10px 14px;border-radius:6px;z-index:10001;font-weight:700}\n"
assert old_css in css, 'old toast css not found'
css = css.replace(old_css, '', 1)
CSS.write_text(css)
print('stale .toast CSS removed')

# ---- 8. index.html: drop the unused #boot-splash div (boot uses #boot) ----
html = HTML.read_text()
old_div = '    <div id="boot-splash" role="dialog" aria-label="Boot log"><span class="skip">click or press any key to skip</span></div>\n'
assert old_div in html
html = html.replace(old_div, '', 1)
HTML.write_text(html)
print('unused #boot-splash div removed')
print('C4 DONE')
