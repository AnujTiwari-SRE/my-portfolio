import pathlib

p = pathlib.Path('js/app.js'); s = p.read_text()

# ---------- 1. clock(): GNOME centre format "Nov 28  20:26" + refresh world clocks ----------
old = """function clock(){ try{ const now=new Date(); $('#clock').textContent = now.toLocaleString('en-IN',{timeZone:'Asia/Kolkata',weekday:'short',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',hour12:false}) + ' IST'; const d=$('#task-date'); if(d) d.textContent=now.toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',weekday:'short',day:'2-digit',month:'short',year:'numeric'}); }catch(e){ $('#clock').textContent = new Date().toLocaleString(); } }"""
new = """function clock(){ try{ const now=new Date(); const c=$('#clock'); if(c) c.textContent = now.toLocaleString('en-IN',{timeZone:'Asia/Kolkata',month:'short',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).replace(',', ''); const d=$('#task-date'); if(d) d.textContent=now.toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',weekday:'short',day:'2-digit',month:'short',year:'numeric'}); updateWorldClocks(); }catch(e){ const c=$('#clock'); if(c) c.textContent = new Date().toLocaleString(); } }
function istParts(){ const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'numeric',day:'numeric'}).formatToParts(new Date()); const o={}; parts.forEach(x=>o[x.type]=+x.value); return o; }
function updateWorldClocks(){ const el=document.getElementById('wc-times'); if(!el) return; const fmt=(tz)=>new Date().toLocaleTimeString('en-IN',{timeZone:tz,hour:'2-digit',minute:'2-digit',hour12:false}); el.innerHTML='<div class="wc-row"><span>Bengaluru (IST)</span><b>'+fmt('Asia/Kolkata')+'</b></div><div class="wc-row"><span>UTC</span><b>'+fmt('UTC')+'</b></div><div class="wc-row"><span>New York</span><b>'+fmt('America/New_York')+'</b></div>'; }"""
assert old in s; s = s.replace(old, new)

# ---------- 2. updateTray(): real battery-full-charged icon while charging + shutdown icon ----------
old = """  if(bt && navigator.getBattery){
    navigator.getBattery().then(b=>{
      const show=()=>{ battText=(b.charging?icon('bolt'):icon('battery'))+' '+Math.round(b.level*100)+'%'; bt.innerHTML=battText; bt.title='Battery '+Math.round(b.level*100)+(b.charging?'% (charging)':'%'); const cb=document.querySelector('#cc-batt'); if(cb) cb.innerHTML=battText; };"""
new = """  const pw=$('#tray-power'); if(pw) pw.innerHTML=icon('power');
  if(bt && navigator.getBattery){
    navigator.getBattery().then(b=>{
      const show=()=>{ battText=(b.charging?icon('battFull'):icon('battery'))+' '+Math.round(b.level*100)+'%'; bt.innerHTML=battText; bt.title='Battery '+Math.round(b.level*100)+(b.charging?'% (charging)':'%'); const cb=document.querySelector('#cc-batt'); if(cb) cb.innerHTML=battText; };"""
assert old in s; s = s.replace(old, new)

# ---------- 3. enterOS(): static topbar icons + workspace pill + clock popover + brand ----------
old = """function enterOS(m){ mode=m; localStorage.setItem('ciago_mode', m); $('#lock').style.display='none'; $('#desktop').classList.add('on'); clock(); updateTray(); const tv=$('#tray-vol'); if(tv) tv.onclick=()=>setSound(!soundOn()); const tray=$('#tray'); if(tray) tray.addEventListener('click', e=>{ if(e.target.closest('#tray-vol')) return; toggleCcPanel(); }); buildMenus(); buildDock(); updateTaskbar();"""
new = """function enterOS(m){ mode=m; localStorage.setItem('ciago_mode', m); $('#lock').style.display='none'; $('#desktop').classList.add('on'); clock(); updateTray();
  const bi=$('#brand-ico'); if(bi) bi.innerHTML=icon('emblemSys');
  const sb=$('#search-btn'); if(sb) sb.innerHTML=icon('search')+'<span class="tb-label"> Search (Ctrl+K)</span>';
  const ws=$('#ws-pill'); if(ws) ws.onclick=()=>toggleAppGrid();
  const ck=$('#clock'); if(ck) ck.onclick=e=>{ e.stopPropagation(); toggleCalPopover(); };
  const bb=$('#brand-btn'); if(bb) bb.onclick=()=>route('about');
  const tv=$('#tray-vol'); if(tv) tv.onclick=e=>{ e.stopPropagation(); setSound(!soundOn()); };
  const tray=$('#tray'); if(tray) tray.addEventListener('click', e=>{ if(e.target.closest('#tray-vol')) return; toggleCcPanel(); });
  buildMenus(); buildDock(); updateTaskbar();"""
assert old in s; s = s.replace(old, new)

# ---------- 4. buildMenus(): pan-down carets on the menu buttons ----------
old = """  document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{ document.querySelectorAll('.dropdown').forEach(d=>d.classList.remove('open')); route(b.dataset.open); });"""
new = """  document.querySelectorAll('.menu>button').forEach(b=>{ const labels={apps:'Applications',places:'Places',system:'System'}; b.innerHTML='<span class="tb-label">'+labels[b.dataset.menu]+'</span> '+icon('panDown'); });
  document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{ document.querySelectorAll('.dropdown').forEach(d=>d.classList.remove('open')); route(b.dataset.open); });"""
assert old in s; s = s.replace(old, new)

# ---------- 5. Calendar popover (clock pill) ----------
old = """/* ---------- window manager ---------- */"""
new = """/* ---------- Calendar + world clocks + notifications popover (clock pill) ---------- */
function calPopoverEl(){ return document.getElementById('cal-popover'); }
function calPopoverOpen(){ const p=calPopoverEl(); return !!p && p.style.display!=='none'; }
function toggleCalPopover(){ const p=calPopoverEl(); if(!p) return; if(calPopoverOpen()){ hideCalPopover(); } else { hideCcPanel(); renderCalPopover(); p.style.display='block'; } }
function hideCalPopover(){ const p=calPopoverEl(); if(p) p.style.display='none'; }
function renderCalPopover(){
  const p=calPopoverEl(); if(!p) return;
  const t=istParts(); const first=new Date(t.year, t.month-1, 1); const startDow=first.getDay();
  const days=new Date(t.year, t.month, 0).getDate(); const prevDays=new Date(t.year, t.month-1, 0).getDate();
  let cells=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d=>'<span class="wd">'+d+'</span>').join('');
  for(let i=0;i<startDow;i++) cells+='<span class="oth">'+(prevDays-startDow+1+i)+'</span>';
  for(let d=1;d<=days;d++) cells+='<span class="'+(d===t.day?'today':'')+'">'+d+'</span>';
  const total=startDow+days; for(let i=total;i<42;i++) cells+='<span class="oth">'+(i-total+1)+'</span>';
  const monthName=new Date(t.year, t.month-1, 1).toLocaleString('en-IN',{month:'long',year:'numeric'});
  p.innerHTML='<h3>'+monthName+' — Bengaluru</h3><div class="cal-grid">'+cells+'</div>'
    +'<h3>World Clocks</h3><div id="wc-times"></div>'
    +'<h3 style="margin-top:12px">Notifications</h3><p class="muted">No new notifications.</p>';
  updateWorldClocks();
}
document.addEventListener('click', e=>{ const p=calPopoverEl(); if(p && p.style.display!=='none' && !p.contains(e.target) && !e.target.closest('#clock')) hideCalPopover(); });
/* ---------- window manager ---------- */"""
assert old in s; s = s.replace(old, new, 1)

# ---------- 6. Esc also closes the calendar popover; opening the panel closes it ----------
old = """  if(e.key==='Escape'){ $('#search-overlay').classList.remove('on'); hideCcPanel(); }"""
new = """  if(e.key==='Escape'){ $('#search-overlay').classList.remove('on'); hideCcPanel(); hideCalPopover(); hideAppGrid(); }"""
assert old in s; s = s.replace(old, new)

# ---------- 7. Quick Settings: Wallpaper switcher + Reset window layout pills ----------
old = """    +pill('airplane',icon('airplane'),'Airplane Mode',cc.airplane?'On':'Off',cc.airplane)
    +'</div>';"""
new = """    +pill('airplane',icon('airplane'),'Airplane Mode',cc.airplane?'On':'Off',cc.airplane)
    +pill('wallpaper',icon('image'),'Wallpaper',BG_LABELS[bgSettings.style]||bgSettings.style,false)
    +pill('reset',icon('refresh'),'Reset Layout','Minimize all windows',false)
    +'</div>';"""
assert old in s; s = s.replace(old, new)
old = """    else if(k==='airplane'){ cc.airplane=!cc.airplane; if(cc.airplane){ cc.wifiPrev=cc.wifi; cc.wifi=false; cc.bt=false; } else { cc.wifi=cc.wifiPrev; } }"""
new = """    else if(k==='airplane'){ cc.airplane=!cc.airplane; if(cc.airplane){ cc.wifiPrev=cc.wifi; cc.wifi=false; cc.bt=false; } else { cc.wifi=cc.wifiPrev; } }
    else if(k==='wallpaper'){ const styles=['itachi','matrix','network','grid','minimal']; bgSettings.style=styles[(styles.indexOf(bgSettings.style)+1)%styles.length]; saveBgSettings(); applyBackground(); toast('Wallpaper: '+(BG_LABELS[bgSettings.style]||bgSettings.style)); }
    else if(k==='reset'){ Object.values(windows).forEach(w=>w.style.display='none'); updateTaskbar(); toast('Window layout reset — all windows minimized.'); }"""
assert old in s; s = s.replace(old, new)
# BG_LABELS constant (next to BG_DEFAULTS)
old = """const BG_DEFAULTS={style:'itachi',emblem:'>_',rain:'medium'};"""
new = """const BG_DEFAULTS={style:'itachi',emblem:'>_',rain:'medium'};
const BG_LABELS={itachi:'Itachi Wallpaper',matrix:'Matrix Rain',network:'Network Only',grid:'Hex Grid Only',minimal:'Minimal Dark'};"""
assert old in s; s = s.replace(old, new)

p.write_text(s)
print('js top bar patched')
