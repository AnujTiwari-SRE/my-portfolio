#!/usr/bin/env python3
"""v17 C2+C3: GNOME notify store + toasts, Conky widget, presence/online pill,
wall polling, Fedora-exact calendar popover, Quick Settings layout fixes."""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
JS = ROOT / 'js/app.js'
js = JS.read_text()

# ---- 1. notify() replaces the plain toast(); notification store ----
old_toast = "function toast(m){ if(dndOn()) return; const t=document.createElement('div'); t.className='toast'; t.textContent=m; document.body.appendChild(t); setTimeout(()=>t.remove(),3200); }"
assert old_toast in js
js = js.replace(old_toast, r'''let NOTIFS=[];
try{ NOTIFS=JSON.parse(localStorage.getItem('ciago_notifs')||'[]'); }catch(e){ NOTIFS=[]; }
function saveNotifs(){ try{ localStorage.setItem('ciago_notifs', JSON.stringify(NOTIFS.slice(0,20))); }catch(e){} }
function notify(o){
  const n={t:Date.now(), title:o.title||'', body:o.body||'', icon:o.icon||'bell', category:o.category||'system'};
  NOTIFS.unshift(n); NOTIFS=NOTIFS.slice(0,20); saveNotifs();
  if(dndOn()) return;
  const box=document.getElementById('toasts'); if(!box) return;
  const t=document.createElement('div'); t.className='toast';
  t.innerHTML='<span>'+icon(n.icon)+'</span><div><b>'+esc(n.title)+'</b>'+(n.body?'<span>'+esc(n.body)+'</span>':'')+'</div>';
  box.appendChild(t); setTimeout(()=>{ if(t.parentNode) t.remove(); }, 5000);
  t.onclick=()=>t.remove();
}
function toast(m){ notify({title:m, body:'', icon:'bell', category:'system'}); }
function clearNotifs(){ NOTIFS=[]; saveNotifs(); }
/* ---------- Edge telemetry, presence, wall, Conky widget ---------- */
let SYSINFO=null, SYSINFO_T=0;
const SESSION_ID=(function(){ let id=null; try{ id=sessionStorage.getItem('ciago_session'); }catch(e){} if(!id){ id='s'+Date.now().toString(36)+Math.random().toString(36).slice(2,8); try{ sessionStorage.setItem('ciago_session', id); }catch(e){} } return id; })();
async function fetchSysinfo(force){
  if(SYSINFO && Date.now()-SYSINFO_T<60000 && !force) return SYSINFO;
  try{ const r=await fetch('/api/os/sysinfo'); if(!r.ok) throw 0; SYSINFO=await r.json(); SYSINFO_T=Date.now(); }catch(e){ SYSINFO=SYSINFO||{colo:null,country:null,health:[],github:{}}; }
  return SYSINFO;
}
async function presenceBeat(){
  const t0=performance.now();
  try{ await fetch('/api/os/presence',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:SESSION_ID})}); }catch(e){}
  try{ const r=await fetch('/api/os/presence'); const d=await r.json();
    const pill=document.getElementById('online-pill');
    if(pill){ if(d.online>1){ pill.style.display=''; pill.innerHTML=icon('mail')+' '+d.online+' online'; } else { pill.style.display='none'; } }
    return {online:d.online, ping:Math.round(performance.now()-t0)};
  }catch(e){ return null; }
}
let WALL_LAST=Date.now();
async function wallPoll(){
  try{ const r=await fetch('/api/os/wall?since='+WALL_LAST); const d=await r.json();
    (d.messages||[]).forEach(m=>{ if(m.from!==SESSION_ID) notify({title:'wall — broadcast', body:m.msg, icon:'bell', category:'wall'}); WALL_LAST=Math.max(WALL_LAST, m.t); });
  }catch(e){}
}
function conkyOn(){ try{ return localStorage.getItem('ciago_conky')!=='0'; }catch(e){ return true; } }
function setConky(on){ localStorage.setItem('ciago_conky', on?'1':'0'); refreshConky(); }
function renderConky(sys, ping, online){
  const el=document.getElementById('conky'); if(!el) return;
  if(!conkyOn()){ el.style.display='none'; return; }
  el.style.display='';
  const health=(sys&&sys.health)||[];
  const dots=health.length?health.map(h=>'<div class="svc"><span><span class="dot" style="background:'+(h.status==='up'?'#2ecc71':'#ef4444')+'"></span>'+esc(h.name)+'</span><b>'+(h.status==='up'?h.ms+' ms':'down')+'</b></div>').join(''):'<span class="muted">health check pending…</span>';
  el.innerHTML='<h4>Ciago Edge — live</h4>'
    +'<div class="row"><span>Edge colo</span><b>'+esc(sys&&sys.colo?sys.colo:'—')+'</b></div>'
    +'<div class="row"><span>Country</span><b>'+esc(sys&&sys.country?sys.country:'—')+'</b></div>'
    +'<div class="row"><span>Ping</span><b>'+(ping==null?'…':ping+' ms')+'</b></div>'
    +'<div class="row"><span>Online now</span><b>'+(online==null?'…':online)+'</b></div>'
    +'<div style="margin-top:6px">'+dots+'</div>';
}
async function refreshConky(){
  const sys=await fetchSysinfo();
  const pr=await presenceBeat();
  renderConky(sys, pr?pr.ping:null, pr?pr.online:null);
}''', 1)
print('notify + edge helpers inserted')

# ---- 2. enterOS: start presence/conky/wall loops + edge-connected toast ----
old_enter = "  buildMenus(); buildDock(); renderDesktopIcons(); updateTaskbar();"
assert old_enter in js
js = js.replace(old_enter, """  buildMenus(); buildDock(); renderDesktopIcons(); updateTaskbar();
  refreshConky();
  fetchSysinfo(true).then(s=>{ if(s&&s.colo) notify({title:'Edge connected', body:'Served from ' + s.colo + (s.country?' · '+s.country:''), icon:'wifi', category:'edge'}); });
  if(!window.__osLoops){ window.__osLoops=1; setInterval(()=>{ refreshConky(); }, 30000); setInterval(()=>{ wallPoll(); }, 15000); }""", 1)
print('enterOS loops hooked')

# ---- 3. Fedora-exact calendar popover (two columns) ----
start = js.index("function renderCalPopover(){")
end = js.index("document.addEventListener('click', e=>{ const p=calPopoverEl();")
old_cal = js[start:end]
new_cal = r'''function renderCalPopover(){
  const p=calPopoverEl(); if(!p) return;
  const t=istParts();
  const now=new Date();
  const weekday=now.toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',weekday:'long'});
  const monthLong=new Date(t.year, t.month-1, 1).toLocaleString('en-IN',{month:'long'});
  const first=new Date(t.year, t.month-1, 1); const startDow=first.getDay();
  const days=new Date(t.year, t.month, 0).getDate(); const prevDays=new Date(t.year, t.month-1, 0).getDate();
  let cells=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d=>'<span class="wd">'+d+'</span>').join('');
  for(let i=0;i<startDow;i++) cells+='<span class="oth">'+(prevDays-startDow+1+i)+'</span>';
  for(let d=1;d<=days;d++) cells+='<span class="'+(d===t.day?'today':'')+'">'+d+'</span>';
  const total=startDow+days; for(let i=total;i<42;i++) cells+='<span class="oth">'+(i-total+1)+'</span>';
  const notifs=NOTIFS.slice(0,8);
  const left=notifs.length
    ? '<div class="notif-list">'+notifs.map(n=>'<div class="notif-item"><b>'+esc(n.title)+'</b><span>'+esc(n.body||'')+'</span></div>').join('')+'</div><button class="cal-clear" id="cal-clear">Clear All</button>'
    : icon('bell')+'<h4>No Notifications</h4><p>Notifications from Ciago OS appear here.</p>';
  p.innerHTML='<div class="cal-pop"><div class="cal-left">'+left+'</div>'
    +'<div class="cal-right"><div class="cal-date">'+esc(weekday)+'</div><div class="cal-big">'+monthLong+' '+t.day+' '+t.year+'</div>'
    +'<div class="cal-grid">'+cells+'</div>'
    +'<div class="cal-today-row"><b>Today</b><span>No Events</span></div>'
    +'<div id="wc-times" style="display:none"></div>'
    +'<div class="cal-actions"><button id="cal-wc">Add World Clocks…</button><button id="cal-wx">Select Weather Location…</button></div>'
    +'<p id="cal-wx-line" class="muted" style="display:none">Bengaluru — 28°C, clear (demo weather).</p>'
    +'</div></div>';
  updateWorldClocks();
  const wcBtn=p.querySelector('#cal-wc');
  wcBtn.onclick=()=>{ const w=p.querySelector('#wc-times'); const show=w.style.display==='none'; w.style.display=show?'':'none'; wcBtn.textContent=show?'Hide World Clocks…':'Add World Clocks…'; };
  p.querySelector('#cal-wx').onclick=()=>{ const l=p.querySelector('#cal-wx-line'); l.style.display=l.style.display==='none'?'':'none'; };
  const cl=p.querySelector('#cal-clear');
  if(cl) cl.onclick=()=>{ clearNotifs(); renderCalPopover(); };
}
'''
js = js[:start] + new_cal + js[end:]
print('calendar popover rewritten')

# ---- 4. Quick Settings: no % labels on sliders, Wi-Fi/Bluetooth subs like real Fedora ----
old_vol = """    +'<div class="cc-slider-row"><span>'+icon('volume')+'</span><input type="range" id="cc-vol" min="0" max="100" value="'+cc.volume+'" aria-label="Volume"><b id="cc-vol-v">'+cc.volume+'%</b></div>'
    +'<div class="cc-slider-row"><span>'+icon('sun')+'</span><input type="range" id="cc-bright" min="40" max="100" value="'+cc.brightness+'" aria-label="Brightness"><b id="cc-bright-v">'+cc.brightness+'%</b></div>'"""
assert old_vol in js
js = js.replace(old_vol, """    +'<div class="cc-slider-row"><span>'+icon('volume')+'</span><input type="range" id="cc-vol" min="0" max="100" value="'+cc.volume+'" aria-label="Volume"></div>'
    +'<div class="cc-slider-row"><span>'+icon('sun')+'</span><input type="range" id="cc-bright" min="40" max="100" value="'+cc.brightness+'" aria-label="Brightness"></div>'""", 1)
old_vu = "  vol.oninput=()=>{ cc.volume=+vol.value; saveCc(); applyVolume(); updateTray(); b.querySelector('#cc-vol-v').textContent=cc.volume+'%'; };"
assert old_vu in js
js = js.replace(old_vu, "  vol.oninput=()=>{ cc.volume=+vol.value; saveCc(); applyVolume(); updateTray(); };", 1)
old_bu = "  br.oninput=()=>{ cc.brightness=+br.value; saveCc(); applyCc(); b.querySelector('#cc-bright-v').textContent=cc.brightness+'%'; };"
assert old_bu in js
js = js.replace(old_bu, "  br.oninput=()=>{ cc.brightness=+br.value; saveCc(); applyCc(); };", 1)
old_wifi = """+pill('wifi',icon('wifi'),'Wi-Fi',cc.airplane?'Off \\u2014 Airplane Mode':(cc.wifi?"Anuj's S24 \\u00b7 demo":'Off'),cc.wifi&&!cc.airplane)"""
assert old_wifi in js
js = js.replace(old_wifi, """+pill('wifi',icon('wifi'),'Wi-Fi',cc.airplane?'Off \\u2014 Airplane Mode':(cc.wifi?"Anuj's S24":'Off'),cc.wifi&&!cc.airplane)""", 1)
old_bt = """+pill('bt',icon('bluetooth'),'Bluetooth',cc.bt?'On \\u00b7 no devices paired':'Off',cc.bt)"""
assert old_bt in js
js = js.replace(old_bt, """+pill('bt',icon('bluetooth'),'Bluetooth',cc.bt?'On':'Off',cc.bt)""", 1)
old_reset = """    +pill('reset',icon('refresh'),'Reset Layout','Minimize all',false)"""
assert old_reset in js
js = js.replace(old_reset, """    +pill('reset',icon('refresh'),'Reset Layout','Minimize all',false)
    +pill('conky',icon('gauge'),'Desktop Widget',conkyOn()?'On':'Off',conkyOn())""", 1)
old_wall = """    else if(k==='wallpaper'){ const styles=['itachi','matrix','network','grid','minimal']; bgSettings.style=styles[(styles.indexOf(bgSettings.style)+1)%styles.length]; saveBgSettings(); applyBackground(); toast('Wallpaper: '+(BG_LABELS[bgSettings.style]||bgSettings.style)); }"""
assert old_wall in js
js = js.replace(old_wall, old_wall + """
    else if(k==='conky'){ setConky(!conkyOn()); }""", 1)
print('Quick Settings layout fixed + Desktop Widget toggle added')

JS.write_text(js)
print('C2+C3 DONE')
