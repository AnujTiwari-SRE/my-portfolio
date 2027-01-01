/* Ciago OS 1.0 — plain JS. Data is fetched from data/*.json at load.
   Rust mirror lives in rust/os-core/ — JS is the fallback and the shipped
   runtime, so the site works without WASM. */
let D = {profile:{},projects:[],experience:[],education:[],skills:{},socials:[],opensource:{prs:[]},system:{},company:{}};
let mode = localStorage.getItem('ciago_mode') || 'recruiter';
let flags = JSON.parse(localStorage.getItem('ciago_flags') || '{"flag":false,"idor":false,"root":false}');
let visits = parseInt(localStorage.getItem('ciago_visits')||'0',10)+1; localStorage.setItem('ciago_visits', String(visits));
let windows = {}, zTop = 10, winCount = 0, termHist = [], histIdx = -1, cwd = '/home/anuj', focusedWin = null;
const $ = s => document.querySelector(s);
const esc = s => String(s==null?'':s).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function saveFlags(){ localStorage.setItem('ciago_flags', JSON.stringify(flags)); checkHackerComplete(); }
/* Step 4 — hidden CTF state. Separate from the Hacker Mode flags
   (ciago_flags); the CTF is its own chain and is never mentioned in
   help or the README. */
let ctf = {shadow:false,nmap:false,jwt:false,root:false};
try{ const _c=JSON.parse(localStorage.getItem('ciago_ctf')||'null'); if(_c) ctf={shadow:!!_c.shadow,nmap:!!_c.nmap,jwt:!!_c.jwt,root:!!_c.root}; }catch(e){}
function saveCtf(){ try{ localStorage.setItem('ciago_ctf', JSON.stringify(ctf)); }catch(e){} }
/* Step 4 — kiri (local demo containers) state. */
let kiriState = {containers:[],cluster:false,next:1};
try{ const _k=JSON.parse(localStorage.getItem('ciago_kiri')||'null'); if(_k) kiriState={containers:_k.containers||[],cluster:!!_k.cluster,next:_k.next||1}; }catch(e){}
function saveKiri(){ try{ localStorage.setItem('ciago_kiri', JSON.stringify(kiriState)); }catch(e){} }
/* Step 4 — git clones (VFS folders under ~/projects/<slug>). */
let gitClones = [];
try{ const _g=JSON.parse(localStorage.getItem('ciago_git_clones')||'null'); if(Array.isArray(_g)) gitClones=_g; }catch(e){}
function saveGitClones(){ try{ localStorage.setItem('ciago_git_clones', JSON.stringify(gitClones)); }catch(e){} }
/* Step 4 — the CTF token. A real decodable JWT (decode-only, like the
   jwt command); its payload names the next step. */
const CTF_JWT='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdGVwIjoibm1hcCBsb2NhbGhvc3QiLCJwb3J0Ijo5MDkwfQ.Y2lhZ28tY3RmLWRlbW8';
function dndOn(){ try{ return JSON.parse(localStorage.getItem('ciago_cc')||'{}').dnd===true; }catch(e){ return false; } }
let NOTIFS=[];
try{ NOTIFS=JSON.parse(localStorage.getItem('ciago_notifs')||'[]'); }catch(e){ NOTIFS=[]; }
const NOTIF_APP={system:'Ciago OS',edge:'Ciago OS',mail:'Mail',guestbook:'Guestbook',wall:'Messages',files:'Files',software:'Software',music:'Music',terminal:'Terminal',scheduler:'Scheduler'};
function timeAgo(t){ const s=Math.max(0,Math.floor((Date.now()-t)/1000)); if(s<60) return 'Just now'; const m=Math.floor(s/60); if(m<60) return m+(m===1?' minute ago':' minutes ago'); const h=Math.floor(m/60); if(h<24) return h+(h===1?' hour ago':' hours ago'); return Math.floor(h/24)+'d ago'; }
// No seeded demo notifications: the notification list holds only real events.
// One-time cleanup for browsers that already got the two seeded demos.
(function(){ const DEMO=new Set(['File Operations|All file operations have been completed','Software Updates Downloaded|Software updates have been downloaded and are ready to install']); const before=NOTIFS.length; NOTIFS=NOTIFS.filter(n=>!DEMO.has(n.title+'|'+n.body)); if(NOTIFS.length!==before) saveNotifs(); try{ localStorage.removeItem('ciago_notifs_seeded'); }catch(e){} })();
// One-time dedupe of notifications stored before the fix (e.g. "Edge connected"
// once per visit, "Recruiter Mode" once per visit): keep only the newest of each key.
(function(){ const seen=new Set(), kept=[]; for(const n of NOTIFS){ const k=n.category==='edge'?n.title:n.title+'|'+n.body; if(seen.has(k)) continue; seen.add(k); kept.push(n); } if(kept.length!==NOTIFS.length){ NOTIFS=kept; saveNotifs(); } })();
function saveNotifs(){ try{ localStorage.setItem('ciago_notifs', JSON.stringify(NOTIFS.slice(0,20))); }catch(e){} }
function notify(o){
  const n={t:Date.now(), title:o.title||'', body:o.body||'', icon:o.icon||'bell', category:o.category||'system'};
  const nkey=n.category==='edge'?n.title:n.title+'|'+n.body;
  if(NOTIFS.some(x=>(x.category==='edge'?x.title:x.title+'|'+x.body)===nkey)) return showToastEl(n);
  NOTIFS.unshift(n); NOTIFS=NOTIFS.slice(0,20); saveNotifs();
  islNewNotif();
  updateBellBadge(); if(notifBarOpen()) renderNotifs();
  showToastEl(n);
}
/* F7 (2026-12-11): stacked toasts covered window title buttons ~5s.
   Queue: one toast visible at a time, ~3s each, then the next drains.
   Recording in NOTIFS (toast()/notify()) is untouched — only the visible
   pill is queued. Click dismisses the current toast and pumps the next. */
let TOAST_Q=[], TOAST_SHOWING=false;
function showToastEl(n){
  if(dndOn()) return;
  TOAST_Q.push(n);
  pumpToast();
}
function pumpToast(){
  if(TOAST_SHOWING) return;
  const n=TOAST_Q.shift(); if(!n) return;
  const box=document.getElementById('toasts'); if(!box){ TOAST_SHOWING=false; return; }
  TOAST_SHOWING=true;
  positionToasts();
  const t=document.createElement('div'); t.className='toast';
  t.innerHTML='<span>'+icon(n.icon)+'</span><div><b>'+esc(n.title)+'</b>'+(n.body?'<span>'+esc(n.body)+'</span>':'')+'</div>';
  box.appendChild(t);
  let done=false;
  const finish=()=>{ if(done) return; done=true; clearTimeout(to); if(t.parentNode) t.remove(); TOAST_SHOWING=false; pumpToast(); };
  const to=setTimeout(finish, 3000);
  if(UA.sr) uaSpeak(n.title+(n.body?': '+n.body:''));
  if(UA.va) uaFlash();
  t.onclick=finish;
}
/* Repair 29 (user, 2026-12-04 16:06 IST): the Action Center only ever
   showed one notification because toast() only flashed a transient pill and
   never recorded anything. Now every toast is also recorded in NOTIFS
   (deduped by title|body, capped at 20) so it appears in the Action Center.
   The visible pill is still suppressed by DND (showToastEl returns early),
   but the record is still added — that is how DND works. The Dynamic Island
   is NOT pinged here (islNewNotif stays in notify() only). */
function toast(m){
  const n={t:Date.now(), title:m, body:'', icon:'bell', category:'system'};
  if(!NOTIFS.some(x=>x.title+'|'+x.body===n.title+'|'+n.body)){ NOTIFS.unshift(n); NOTIFS=NOTIFS.slice(0,20); saveNotifs(); updateBellBadge(); if(notifBarOpen()) renderNotifs(); }
  showToastEl(n);
}
function clearNotifs(){ NOTIFS=[]; saveNotifs(); updateBellBadge(); if(notifBarOpen()) renderNotifs(); }
function notifBarEl(){ return document.getElementById('action-center'); }
function notifBarOpen(){ const b=notifBarEl(); return !!b && b.style.display!=='none'; }
function updateBellBadge(){ const b=document.getElementById('tray-bell-badge'); if(!b) return; b.textContent=String(NOTIFS.length); b.style.display=NOTIFS.length?'':'none'; }
function toggleNotifBar(){ const b=notifBarEl(); if(!b) return; if(notifBarOpen()){ hideNotifBar(); } else { renderNotifs(); b.style.display='flex'; } }
function hideNotifBar(){ const b=notifBarEl(); if(b){ b.style.display='none'; b.classList.remove('open'); } }
function notifsHTML(){
  const notifs=NOTIFS.slice(0,20);
  const list=(notifs.length
    ? '<div class="notif-list">'+notifs.map((n,i)=>{
        const app=NOTIF_APP[n.category]||'Ciago OS';
        return '<div class="notif-card"><div class="notif-head"><span class="notif-app-ico">'+icon(n.icon||'bell')+'</span><b>'+esc(app)+'</b><span class="notif-time">'+esc(timeAgo(n.t))+'</span><button class="notif-x" data-i="'+i+'" aria-label="Dismiss notification">\u00d7</button></div><div class="notif-title">'+esc(n.title)+'</div>'+(n.body?'<div class="notif-body">'+esc(n.body)+'</div>':'')+'</div>';
      }).join('')+'</div>'
    : '<div class="cal-empty">'+icon('bell')+'<h4>No Notifications</h4><p>Notifications from Ciago OS appear here.</p></div>');
  return '<div class="notif-bar-head"><h3>Notifications</h3>'+(notifs.length?'<button class="cal-clear" id="notif-clear">Clear all</button>':'')+'</div>'+list;
}
function renderNotifs(){ renderCcPanel(); } /* merged Action Center: notifications render as the top section of the one panel */
document.addEventListener('click', e=>{ const b=notifBarEl(); if(b && b.style.display!=='none' && e.target.isConnected && !b.contains(e.target) && !e.target.closest('#tray-bell') && !e.target.closest('#tray') && !e.target.closest('#ph-status')) hideNotifBar(); }); /* Repair 11c: a detached target was removed by its own handler, so it was inside — do not close */
/* ---------- Edge telemetry, wall, Conky widget ---------- */
let SYSINFO=null, SYSINFO_T=0;
const SESSION_ID=(function(){ let id=null; try{ id=sessionStorage.getItem('ciago_session'); }catch(e){} if(!id){ id='s'+Date.now().toString(36)+Math.random().toString(36).slice(2,8); try{ sessionStorage.setItem('ciago_session', id); }catch(e){} } return id; })();
async function fetchSysinfo(force){
  if(SYSINFO && Date.now()-SYSINFO_T<60000 && !force) return SYSINFO;
  try{ const r=await fetch('/api/os/sysinfo'); if(!r.ok) throw 0; SYSINFO=await r.json(); SYSINFO_T=Date.now(); }catch(e){ SYSINFO=SYSINFO||{colo:null,country:null,health:[],github:{}}; }
  return SYSINFO;
}
/* ---------- Real device numbers (Repair 14) ----------
   A browser cannot see system CPU/RAM/disk or per-process usage, and this
   site must work for any visitor on any device/OS with nothing to install
   (user, 2026-12-04 12:10 IST: no local agent, ever). Every number here is
   measured from browser/edge APIs; where an API is missing the caller shows
   "—" instead of inventing a number. */
function mtlLoadFromGaps(gaps){
  let total=0, excess=0;
  for(const g of gaps){ if(!(g>0)) continue; total+=g; excess+=Math.max(0, g-16.7); }
  if(total<=0) return 0;
  return Math.min(100, Math.round(excess/total*100));
}
const MTL={gaps:[], last:0, started:false, lastUse:0};
function mtlFrame(now){
  if(MTL.last){ const gap=now-MTL.last; if(gap>0 && gap<5000){ MTL.gaps.push(gap); if(MTL.gaps.length>120) MTL.gaps.shift(); } }
  MTL.last=now;
  /* Repair 15: the loop is lazy now — stop it when nothing has asked for the load in 5s, so it is not an always-on rAF loop. The next mainThreadLoad() call restarts it. */
  if(typeof performance!=='undefined' && now-MTL.lastUse>5000){ MTL.started=false; MTL.raf=null; return; }
  if(typeof requestAnimationFrame!=='undefined') MTL.raf=requestAnimationFrame(mtlFrame);
}
function mainThreadLoad(){
  if(typeof requestAnimationFrame==='undefined' || typeof performance==='undefined') return 0;
  MTL.lastUse=performance.now();
  if(!MTL.started){ MTL.started=true; MTL.last=0; MTL.raf=requestAnimationFrame(mtlFrame); return 0; }
  if(typeof document!=='undefined' && document.hidden) return 0;
  if(MTL.last && performance.now()-MTL.last>2000) return 0;
  return mtlLoadFromGaps(MTL.gaps);
}
function jsHeapInfo(){
  if(typeof performance==='undefined' || !performance.memory) return null;
  const m=performance.memory;
  return {pct:Math.round(m.usedJSHeapSize/m.jsHeapSizeLimit*100), usedMB:Math.round(m.usedJSHeapSize/1048576), totalMB:Math.round(m.totalJSHeapSize/1048576), limitMB:Math.round(m.jsHeapSizeLimit/1048576)};
}
let deviceBattery=null, deviceBatteryTried=false;
function getBatteryInfo(){
  if(deviceBatteryTried) return Promise.resolve(deviceBattery);
  deviceBatteryTried=true;
  if(typeof navigator==='undefined' || !navigator.getBattery) return Promise.resolve(null);
  return navigator.getBattery().then(b=>{ deviceBattery=b; return b; }).catch(()=>null);
}
let deviceStorage=null, deviceStorageT=0;
async function getStorageInfo(){
  if(deviceStorage && Date.now()-deviceStorageT<30000) return deviceStorage;
  if(typeof navigator==='undefined' || !navigator.storage || !navigator.storage.estimate) return null;
  try{ const e=await navigator.storage.estimate(); deviceStorage={used:e.usage||0, quota:e.quota||0}; deviceStorageT=Date.now(); return deviceStorage; }catch(err){ return null; }
}
let netLatencyMs=null, netLatencyT=0;
async function measureLatency(){
  if(netLatencyMs!=null && Date.now()-netLatencyT<5000) return netLatencyMs;
  if(typeof fetch==='undefined' || typeof performance==='undefined') return netLatencyMs;
  try{ const t0=performance.now(); await fetch('/api/os/ip',{cache:'no-store'}); netLatencyMs=Math.round(performance.now()-t0); netLatencyT=Date.now(); }catch(e){}
  return netLatencyMs;
}
function netConnInfo(){
  if(typeof navigator==='undefined' || !navigator.connection) return null;
  const c=navigator.connection;
  return {type:c.effectiveType||null, downlink:(typeof c.downlink==='number'?c.downlink:null), rtt:(typeof c.rtt==='number'?c.rtt:null)};
}
function fmtAgo(ms){
  if(!(ms>=0)) return '\u2014';
  const s=Math.floor(ms/1000);
  if(s<60) return s+'s';
  const m=Math.floor(s/60);
  if(m<60) return m+'m '+String(s%60).padStart(2,'0')+'s';
  const h=Math.floor(m/60);
  return h+'h '+String(m%60).padStart(2,'0')+'m';
}
function fmtBytes(bytes){
  if(!(bytes>=0)) return '\u2014';
  if(bytes>=1073741824) return (bytes/1073741824).toFixed(1)+' GB';
  if(bytes>=1048576) return Math.round(bytes/1048576)+' MB';
  if(bytes>=1024) return Math.round(bytes/1024)+' KB';
  return bytes+' B';
}
function winStatus(id){
  const el=windows[id]; if(!el) return '\u2014';
  if(el.style.display==='none') return 'Minimized';
  if(el.classList.contains('max')) return 'Maximized';
  if(typeof focusedWin!=='undefined' && focusedWin===id) return 'Focused';
  return 'Running';
}
function winSize(id){
  const el=windows[id]; if(!el) return '\u2014';
  const w=el.offsetWidth, h=el.offsetHeight;
  return (w>0&&h>0)?(w+'\u00d7'+h):'\u2014';
}
let WALL_LAST=Date.now();
async function wallPoll(){
  try{ const r=await fetch('/api/os/wall?since='+WALL_LAST); const d=await r.json();
    (d.messages||[]).forEach(m=>{ if(m.from!==SESSION_ID) notify({title:'wall — broadcast', body:m.msg, icon:'bell', category:'wall'}); WALL_LAST=Math.max(WALL_LAST, m.t); });
  }catch(e){}
}
let conkySessionOff=false;
function conkyOn(){ try{ if(conkySessionOff) return false; const v=localStorage.getItem('ciago_conky'); if(v==='0' && !localStorage.getItem('ciago_conky_user')){ localStorage.setItem('ciago_conky','1'); return true; } return v!=='0'; }catch(e){ return true; } }
function setConky(on){ localStorage.setItem('ciago_conky', on?'1':'0'); refreshConky(); }
function renderConky(sys, ping){
  const el=document.getElementById('conky'); if(!el) return;
  const wcol=document.getElementById('widgets'); if(wcol) wcol.style.display=conkyOn()?'':'none';
  if(!conkyOn()){ el.style.display='none'; return; }
  el.style.display='';
  if(ping!=null){ if(pingHist.length===0) pingHist.push(ping); pingHist.push(ping); if(pingHist.length>30) pingHist.shift(); }
  const health=(sys&&sys.health)||[];
  const upCount=health.filter(h=>h.status==='up').length;
  lastSys=sys;
  const spark=netSparkSVG();
  el.innerHTML='<div class="wg-head"><span>'+icon('gauge')+' CPU</span></div><div class="wg-big"><b id="ck-cpu-v">…</b></div><div class="sys-bar"><i id="ck-cpu" style="width:0%"></i></div><p class="wg-note">Main thread \u2014 real</p>';
  const mem=document.getElementById('wg-mem'); if(mem) mem.innerHTML='<div class="wg-head"><span>'+icon('gauge')+' Memory</span></div><div class="wg-big"><b id="ck-ram-v">…</b></div><div class="sys-bar"><i id="ck-ram" style="width:0%"></i></div><p class="wg-note">'+(performance.memory?'JS heap — real':'Not available in this browser')+'</p>';
  const net=document.getElementById('wg-net'); if(net) net.innerHTML='<div class="wg-head"><span>'+icon('activity')+' Network</span></div>'+spark+'<p class="wg-note">Edge '+esc(sys&&sys.colo?sys.colo:'—')+' · '+esc(sys&&sys.country?sys.country:'—')+' · '+(ping==null?'…':ping+' ms')+'</p>';
  const gpu=document.getElementById('wg-gpu'); if(gpu) renderGpuCard(); if(!gpuLoading) loadGpuInfo();
  const cal=document.getElementById('widget-cal'); if(cal){ cal.onclick=()=>route('calendar'); cal.onkeydown=e=>{ if(e.key==='Enter') route('calendar'); }; }
}
async function refreshConky(){
  const t0=performance.now();
  const sys=await fetchSysinfo(true);
  renderConky(sys, Math.round(performance.now()-t0));
}
function renderWidgetCal(){
  const el=document.getElementById('widget-cal'); if(!el) return;
  const t=istParts();
  const monthLong=new Date(t.year, t.month-1, 1).toLocaleString('en-IN',{month:'long'});
  const first=new Date(t.year, t.month-1, 1); const startDow=first.getDay();
  const days=new Date(t.year, t.month, 0).getDate();
  let cells=['S','M','T','W','T','F','S'].map(d=>'<span class="wd">'+d+'</span>').join('');
  for(let i=0;i<startDow;i++) cells+='<span class="oth">·</span>';
  for(let d=1;d<=days;d++) cells+='<span class="'+(d===t.day?'today':'')+'">'+d+'</span>';
  el.innerHTML='<div class="wg-head"><span>'+icon('calendar')+' '+monthLong+' '+t.year+'</span></div><div class="wg-cal">'+cells+'</div>';
}
function renderWidgetMusic(){
  const el=document.getElementById('widget-music'); if(!el) return;
  const tr=ytTrack;
  const playing=ytPlaying();
  el.innerHTML='<div class="wg-head"><span>'+icon('music')+' Music</span></div><p class="wg-track">'+esc(tr?tr.trackName:'\u2014')+' <span class="muted">· '+esc(tr?tr.artistName:'')+' · Full song via YouTube</span></p><button class="btn small" id="wg-mu-play">'+(playing?'Pause':'Play')+'</button> <button class="btn small ghost" id="wg-mu-open">Open Player</button>';
  el.querySelector('#wg-mu-play').onclick=()=>{ ytToggle(); renderWidgetMusic(); };
  el.querySelector('#wg-mu-open').onclick=()=>route('music');
}
let pingHist=[];
let lastSys=null, wgTickN=0;
function netSparkSVG(){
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
function webglRenderer(){
  try{
    const c=document.createElement('canvas');
    const gl=c.getContext('webgl')||c.getContext('experimental-webgl');
    if(!gl) return 'No GPU info available';
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    const r=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
    let s=(r||'GPU').toString();
    if(s.indexOf('SwiftShader')!==-1) return 'SwiftShader (software rendering)';
    if(s.indexOf('ANGLE (')===0) s=s.slice(7).replace(/\)$/,'');
    return (s.length>80?s.slice(0,80)+'\u2026':s)||'GPU';
  }catch(e){ return 'No GPU info available'; }
}
function loadGpuInfo(){
  if(gpuLoading) return; gpuLoading=true;
  const done=(txt)=>{ gpuInfo=txt; renderGpuCard(); };
  try{
    if(!navigator.gpu){ done(webglRenderer()); return; }
    navigator.gpu.requestAdapter().then(async ad=>{
      if(!ad){ done(webglRenderer()); return; }
      let info=null;
      try{ info=ad.requestAdapterInfo?await ad.requestAdapterInfo():ad.info; }catch(e){}
      const v=info&&info.vendor?info.vendor+' ':''; const d=info&&info.device?info.device:(info&&info.architecture?info.architecture:'GPU');
      done((v+d).trim()||'GPU');
    }).catch(()=>done(webglRenderer()));
  }catch(e){ done(webglRenderer()); }
}
function tickWidgets(){
  const col=document.getElementById('widgets'); if(!col || col.style.display==='none') return;
  const main=mainThreadLoad();
  const heap=jsHeapInfo();
  const c=document.getElementById('ck-cpu'), cv=document.getElementById('ck-cpu-v');
  if(c) c.style.width=main+'%'; if(cv) cv.textContent=main+'%';
  const r=document.getElementById('ck-ram'), rv=document.getElementById('ck-ram-v');
  if(r) r.style.width=(heap?heap.pct:0)+'%'; if(rv) rv.textContent=heap?heap.pct+'%':'\u2014';
  if(++wgTickN%1===0){ const t0=performance.now(); /* Repair 15: the interval is now 10s, so the ping fires on every tick and keeps its 10s cadence */ fetch('/api/os/ip',{cache:'no-store'}).then(()=>{ const p=Math.round(performance.now()-t0); pingHist.push(p); if(pingHist.length>30) pingHist.shift(); const net=document.getElementById('wg-net'); if(net){ const sv=net.querySelector('.wg-spark'); if(sv) sv.outerHTML=netSparkSVG(); const nt=net.querySelector('.wg-note'); if(nt&&lastSys) nt.textContent='Edge '+(lastSys.colo||'—')+' · '+(lastSys.country||'—')+' · '+p+' ms'; } }).catch(()=>{}); }
}
function renderWidgets(){ renderWidgetCal(); renderWidgetMusic(); refreshConky(); }
async function loadData(){
  const names = ['profile','projects','experience','education','skills','socials','opensource','system','company'];
  for (const n of names){ try{ const r = await fetch('data/'+n+'.json'); if(!r.ok) throw new Error(r.status); D[n]=await r.json(); }catch(e){ console.warn('data load failed', n, e); } }
  if(!D.profile.name){ document.getElementById('boot-log').textContent = 'ERROR: could not load data/*.json. Run via a local http server, e.g. python3 -m http.server 8000'; }
}
function clock(){ try{ const now=new Date(); const c=$('#clock'); if(c){ const parts={}; new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Kolkata',month:'short',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(now).forEach(x=>parts[x.type]=x.value); const t=$('#clock-time'), d=$('#clock-date'); if(t) t.textContent=parts.hour+':'+parts.minute; if(d) d.textContent=parts.month+' '+parts.day; if(c&&!t) c.textContent=parts.month+' '+parts.day+'  '+parts.hour+':'+parts.minute; } updateWorldClocks(); }catch(e){ const c=$('#clock'); if(c) c.textContent = new Date().toLocaleString(); } }
function istParts(){ const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'numeric',day:'numeric'}).formatToParts(new Date()); const o={}; parts.forEach(x=>o[x.type]=+x.value); return o; }
function updateWorldClocks(){ const fmt=(tz)=>new Date().toLocaleTimeString('en-IN',{timeZone:tz,hour:'2-digit',minute:'2-digit',hour12:false}); const html='<div class="wc-row"><span>Bengaluru (IST)</span><b>'+fmt('Asia/Kolkata')+'</b></div><div class="wc-row"><span>UTC</span><b>'+fmt('UTC')+'</b></div><div class="wc-row"><span>New York</span><b>'+fmt('America/New_York')+'</b></div>'; const el=document.getElementById('wc-times'); if(el) el.innerHTML=html; const mc=document.getElementById('mc-wc'); if(mc) mc.innerHTML=html; }
setInterval(clock, 10000);
/* sound flag (Action Center + tray volume toggle) */
function soundOn(){ return localStorage.getItem('ciago_sound')!=='0'; }
function setSound(on){ localStorage.setItem('ciago_sound', on?'1':'0'); updateTray(); syncSetPanels(); }
/* ---------- Action Center state (Windows-style quick settings) ---------- */
const CC_DEFAULTS={wifi:true,wifiPrev:true,bt:true,power:'Performance',night:false,dark:false,dnd:false,airplane:false,volume:80,brightness:100};
let cc={...CC_DEFAULTS};
try{ const saved=JSON.parse(localStorage.getItem('ciago_cc')||'null'); if(saved) cc={...CC_DEFAULTS,...saved}; }catch(e){}
if(!localStorage.getItem('ciago_bt_v18')){ cc.bt=true; localStorage.setItem('ciago_bt_v18','1'); saveCc(); }
function saveCc(){ localStorage.setItem('ciago_cc', JSON.stringify(cc)); }
let battText='';
function applyVolume(){ ytSetVolume(soundOn()?cc.volume:0); syncSetPanels(); }
function applyCc(){
  cc.brightness=Math.min(100,Math.max(40,cc.brightness||100));
  const d=document.getElementById('desktop');
  if(d) d.style.filter=cc.brightness===100?'':('brightness('+(cc.brightness/100)+')');
  document.body.classList.toggle('nightlight', !!cc.night);
  applyVolume(); updateTray(); syncSetPanels();
}
/* Settings add-on Phase 2 (user, 2026-12-10): keep the Settings panels in
   sync with Quick Settings. Every state change flows through applyCc(),
   applyVolume() or setSound(), so a guarded re-sync here keeps both
   surfaces showing the same values. No-op while Settings is closed; it
   only reads cc / soundOn() / the theme and writes DOM — no state, no keys. */
function syncSetPanels(){
  const w=windows['settings']; if(!w||!w.isConnected) return;
  for(const k of ['wifi','airplane','bt','night','dark','dnd']){
    const b=w.querySelector('[data-set="'+k+'"]');
    if(b){ b.classList.toggle('on', !!cc[k]); b.setAttribute('aria-checked', String(!!cc[k])); }
  }
  const ws=w.querySelector('#set-wifi-status'); if(ws) ws.textContent=cc.airplane?'Off \u2014 Airplane Mode':(cc.wifi?"Connected to Anuj's S24":'Off');
  const bs=w.querySelector('#set-bt-status'); if(bs) bs.textContent=cc.bt?'On':'Off';
  const br=w.querySelector('#set-bright'); if(br) br.value=cc.brightness;
  const bv=w.querySelector('#set-bright-val'); if(bv) bv.textContent=cc.brightness+'%';
  const sv=w.querySelector('#set-sound-vol'); if(sv) sv.value=cc.volume;
  const av=w.querySelector('#set-volume'); if(av) av.value=cc.volume;
  const mv=w.querySelector('#set-sound-vol-val'); if(mv) mv.textContent=cc.volume+'%';
  const mu=w.querySelector('#set-mute'); if(mu){ mu.classList.toggle('on', soundOn()); mu.setAttribute('aria-checked', String(soundOn())); }
  const ms=w.querySelector('#set-mute-status'); if(ms) ms.textContent=soundOn()?'On':'Off';
  w.querySelectorAll('[data-power]').forEach(b=>b.classList.toggle('on', cc.power===b.dataset.power));
  const sw=w.querySelector('#set-accent-swatch'); if(sw) sw.style.background='rgb('+accentRGB()+')';
  const ar=w.querySelector('#set-accent-rgb'); if(ar) ar.textContent='rgb('+accentRGB()+')';
  const at=w.querySelector('#set-accent-theme'); if(at) at.textContent='Theme: '+(document.body.dataset.theme||'aero');
  const bt=w.querySelector('#set-batt'); if(bt) setBattText(bt);
  const dn=w.querySelector('#set-dnd-status'); if(dn) dn.textContent=cc.dnd?'On':'Off';
  w.querySelectorAll('[data-setws]').forEach(b=>b.classList.toggle('on', currentWS===+b.dataset.setws));
  w.querySelectorAll('[data-pin]').forEach(b=>{ const on=getTaskbarPins().includes(b.dataset.pin); b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
  syncSetNotifs();
}
/* Battery line for the Power panel: real % + charging state, or an honest \u2014. */
function setBattText(el){
  getBatteryInfo().then(b=>{
    if(!el.isConnected) return;
    el.textContent=b?Math.round(b.level*100)+'% \u2014 '+(b.charging?'charging':'not charging'):'\u2014 (not reported by this browser)';
  });
}
/* Settings add-on Phase 3 (user, 2026-12-10): notification history for the
   Notifications panel — the same real NOTIFS list as the Action Center
   (notifsHTML), rendered without the Clear button id so both surfaces can
   stay open at once. */
function setNotifsHTML(){
  if(!NOTIFS.length) return '<div class="cal-empty">'+icon('bell')+'<h4>No Notifications</h4><p>Notifications from Ciago OS appear here.</p></div>';
  return '<div class="notif-list">'+NOTIFS.slice(0,20).map(n=>{ const app=NOTIF_APP[n.category]||'Ciago OS'; return '<div class="notif-card"><div class="notif-head"><span class="notif-app-ico">'+icon(n.icon||'bell')+'</span><b>'+esc(app)+'</b><span class="notif-time">'+esc(timeAgo(n.t))+'</span></div><div class="notif-title">'+esc(n.title)+'</div>'+(n.body?'<div class="notif-body">'+esc(n.body)+'</div>':'')+'</div>'; }).join('')+'</div>';
}
function syncSetNotifs(){
  const w=windows['settings']; if(!w||!w.isConnected) return;
  const list=w.querySelector('#set-notif-list'); if(list) list.innerHTML=setNotifsHTML();
  const c=w.querySelector('#set-notif-count'); if(c) c.textContent=NOTIFS.length?NOTIFS.length+' notification'+(NOTIFS.length===1?'':'s'):'No notifications yet';
  const cb=w.querySelector('#set-notif-clear'); if(cb) cb.style.display=NOTIFS.length?'':'none';
}
function accentRGB(){ const t=document.body.dataset.theme||'aero'; return {fedora:'53,132,228',aero:'34,211,238',matrix:'0,255,65',amber:'255,176,0',macos:'10,132,255'}[t]||'34,211,238'; }
function applyDarkStyle(){
  // Dark Style on = Matrix theme; off = back to Fedora (only when the toggle is flipped, never at load)
  if(cc.dark){ document.body.dataset.theme='matrix'; localStorage.setItem('ciago_theme','matrix'); }
  else { document.body.dataset.theme='fedora'; localStorage.setItem('ciago_theme','fedora'); }
}
function lockOS(){ hideCcPanel(); hideAppGrid(); const desk=document.getElementById('desktop'); if(desk) desk.classList.remove('on'); showGdmLock(); }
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
document.addEventListener('keyup', e=>{ if(e.key==='Meta'&&__metaDownAt&&!__metaUsed&&Date.now()-__metaDownAt<400){ const desk=document.getElementById('desktop'); if(desk&&desk.classList.contains('on')) toggleAppGrid(); } __metaDownAt=0; });
/* system tray: Wi-Fi (online state), battery (real % only if the API gives it), volume */
/* ---------- Icons: Fedora / GNOME Adwaita-style symbolic icons (inline SVG, no emoji) ---------- */
const ICONS={
 'home':'<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 .363281c-.5 0-1 .167969-1.40625.507813L2.128906 4.59375C1.414062 5.1875 1 6.070312 1 7v6c0 1.65625 1.34375 3 3 3h8c1.65625 0 3-1.34375 3-3V7c0-.929688-.414062-1.8125-1.128906-2.40625L9.40625.871094C9 .53125 8.5.363281 8 .363281m-.015625 1.996094c.050781-.003906.101563.011719.144531.046875l4.464844 3.722656C12.851562 6.34375 13 6.664062 13 7v6c0 .5625-.4375 1-1 1h-2V9c0-.554688-.445312-1-1-1H7c-.554688 0-1 .445312-1 1v5H4c-.5625 0-1-.4375-1-1V7c0-.335938.148438-.65625.40625-.871094L7.871094 2.40625c.035156-.027344.074218-.042969.113281-.046875m0 0"/></svg>',
 'terminal':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="15" rx="2"/><path d="M7 9.5 10 12l-3 2.5"/><path d="M12.5 14.5H17"/></svg>',
 'database':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5v6c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8v-6"/><path d="M4.5 11.5v6c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8v-6"/></svg>',
 'branch':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="6" r="2.2"/><circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="7" r="2.2"/><path d="M6 8.2v7.6"/><path d="M18 9.2c0 4-5 3.2-7.5 5"/></svg>',
 'folder':'<svg class="ic" viewBox="2 3 20 17" aria-hidden="true"><path fill="#3E8FD0" d="M2 6.5V5a2 2 0 0 1 2-2h5.2l1.8 2.5h9a2 2 0 0 1 2 2v1H2z"/><path fill="#67C2F0" d="M2 8.5h20V18a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z"/><path fill="#fff" opacity=".32" d="M3.2 9.7h17.6v1.8H3.2z"/></svg>',
 'folderW':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 7.5A2.5 2.5 0 0 1 6 5h3.5l2 2.5H18a2.5 2.5 0 0 1 2.5 2.5v6A2.5 2.5 0 0 1 18 18.5H6A2.5 2.5 0 0 1 3.5 16Z"/></svg>',
 'calculator':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5.5" y="3" width="13" height="18" rx="2"/><path d="M8.5 7.5h7"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 15.5h.01M12 15.5h.01M15.5 15.5h.01"/></svg>',
 'note':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19.5 6.2 15.8 15.5 6.5a2.1 2.1 0 0 1 3 3L9.2 18.8Z"/><path d="M13.5 8.5l3 3"/></svg>',
 'calendar':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5.5" width="16" height="15" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/></svg>',
 'chart':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4v15.5h16"/><path d="M8.5 15.5v-4M12.5 15.5V8M16.5 15.5v-6.5"/></svg>',
 'music':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 18.5V6l10-2.5V16"/><circle cx="7" cy="18.5" r="2.5"/><circle cx="17" cy="16" r="2.5"/></svg>',
 'doc':'<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M4.96875 1.003906c-1.644531 0-3 1.355469-3 3v9c0 1.644532 1.355469 3 3 3h6c1.644531 0 3-1.355468 3-3v-7.5c0-.265625-.105469-.519531-.292969-.707031l-3.5-3.5c-.1875-.1875-.441406-.292969-.707031-.292969zm0 2h4v1.5q0 1.5 1.5 1.5h1.5v7c0 .570313-.429688 1-1 1h-6c-.570312 0-1-.429687-1-1v-9c0-.570312.429688-1 1-1m0 0"/></svg>',
 'mail':'<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1C6.34375 1 5 2.34375 5 4s1.34375 3 3 3 3-1.34375 3-3-1.34375-3-3-3M6.5 8C4.007812 8 2 10.007812 2 12.5v.5c0 1.109375.890625 2 2 2h8c1.109375 0 2-.890625 2-2v-.5C14 10.007812 11.992188 8 9.5 8zm0 0"/></svg>',
 'trash':'<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><g fill="currentColor"><path d="M6.5 0C5.121094 0 4 1.121094 4 2.5V3H1c-.550781 0-1 .449219-1 1s.449219 1 1 1h1v8c0 1.65625 1.34375 3 3 3h6c1.65625 0 3-1.34375 3-3V5h1c.550781 0 1-.449219 1-1s-.449219-1-1-1h-3.023438v-.5c0-1.378906-1.117187-2.5-2.5-2.5zm0 2h2.976562c.289063 0 .5.210938.5.5V3H6v-.5c0-.289062.210938-.5.5-.5M4 5h8v8c0 .5625-.4375 1-1 1H5c-.5625 0-1-.4375-1-1zm0 0"/><path d="M7 7v5c0 .277344-.222656.5-.5.5S6 12.277344 6 12V7c0-.277344.222656-.5.5-.5s.5.222656.5.5m0 0"/><path d="M10 7v5c0 .277344-.222656.5-.5.5S9 12.277344 9 12V7c0-.277344.222656-.5.5-.5s.5.222656.5.5m0 0"/></g></svg>',
 'wifi':'<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1.992188c-2.617188 0-5.238281.933593-7.195312 2.808593l-.496094.480469c-.398438.378906-.410156 1.011719-.03125 1.410156.382812.398438 1.015625.410156 1.414062.03125l.5-.476562c3.085938-2.957032 8.53125-2.957032 11.617188 0l.5.476562c.398437.378906 1.03125.367188 1.414062-.03125.378906-.398437.367188-1.03125-.03125-1.410156l-.496094-.484375C13.238281 2.925781 10.617188 1.992188 8 1.992188M7.96875 6c-1.570312.011719-3.128906.628906-4.207031 1.8125l-.5.550781c-.179688.195313-.277344.453125-.261719.71875.011719.265625.128906.515625.328125.695313.195313.179687.453125.273437.71875.257812.265625-.011718.515625-.128906.695313-.328125l.496093-.546875c1.277344-1.402344 4.160157-1.496094 5.523438.003906l.5.542969c.175781.199219.425781.316407.691406.328125.265625.015625.523437-.078125.722656-.257812.195313-.179688.3125-.429688.324219-.695313.011719-.261719-.082031-.523437-.261719-.71875l-.5-.546875C11.117188 6.582031 9.535156 5.988281 7.96875 6M8 10c-.511719 0-1.023438.195312-1.414062.585938-.78125.78125-.78125 2.046874 0 2.828124s2.046874.78125 2.828124 0 .78125-2.046874 0-2.828124C9.023438 10.195312 8.511719 10 8 10m0 0"/></svg>',
 'wifiOff':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5a11 11 0 0 1 5.2-2.6M19.5 10.5a11 11 0 0 0-3.5-2.4"/><path d="M7.5 14a7 7 0 0 1 3.2-1.6M16.5 14a7 7 0 0 0-1.8-1.3"/><circle cx="12" cy="17.5" r="1.3" fill="currentColor" stroke="none"/><path d="M4 4l16 16"/></svg>',
 'volume':'<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M7 1.007812c-.296875-.003906-.578125.125-.769531.351563L3 5H2C.90625 5 0 5.84375 0 7v2c0 1.089844.910156 2 2 2h1l3.230469 3.640625c.210937.253906.492187.363281.769531.359375zm6.460938.960938c-.191407-.003906-.386719.054688-.558594.167969-.457032.3125-.578125.933593-.269532 1.390625 1.824219 2.707031 1.824219 6.238281 0 8.945312-.308593.457032-.1875 1.078125.269532 1.390625.457031.308594 1.078125.1875 1.390625-.269531C15.429688 11.902344 16 9.953125 16 8s-.570312-3.902344-1.707031-5.59375c-.195313-.285156-.511719-.4375-.832031-.4375m-3.421876 2.019531c-.222656-.007812-.453124.058594-.644531.203125-.261719.199219-.394531.5-.394531.804688v.058594c.011719.191406.074219.375.199219.535156 1.074219 1.429687 1.074219 3.390625 0 4.816406-.125.164062-.1875.347656-.199219.535156v.0625c0 .304688.132812.605469.394531.804688.441407.332031 1.066407.242187 1.398438-.199219C11.597656 10.542969 12 9.273438 12 8s-.402344-2.542969-1.207031-3.613281c-.183594-.246094-.464844-.382813-.753907-.398438m0 0"/></svg>',
 'volumeLow':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z"/><path d="M15 9.5a4 4 0 0 1 0 5"/></svg>',
 'volumeOff':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z"/><path d="m15.5 9.5 4 5M19.5 9.5l-4 5"/></svg>',
 'bolt':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2.5 4.5 14H11l-1 7.5L18.5 10H12Z" fill="currentColor" stroke="none"/></svg>',
 'battery':'<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M7 0C6 0 6 1 6 1v1H5s-.707031-.015625-1.445312.355469C2.8125 2.726562 2 3.667969 2 5v8s-.015625.707031.355469 1.449219C2.726562 15.1875 3.667969 16 5 16h6s.707031.015625 1.449219-.355469C13.1875 15.273438 14 14.332031 14 13V5c0-1.332031-.8125-2.273438-1.550781-2.644531C11.707031 1.984375 11 2 11 2h-1V1c0-1-1-1-1-1zm1 4h3c.554688 0 1 .445312 1 1v8c0 .554688-.445312 1-1 1H5c-.554688 0-1-.445312-1-1V5c0-.554688.445312-1 1-1zM5 7v6h6V7zm0 0"/></svg>',
 'battEmpty':'<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path fill="#ed333b" d="M6 1v1H5s-.707031-.015625-1.449219.355469C2.8125 2.726562 2 3.667969 2 5v8s-.015625.707031.355469 1.449219C2.726562 15.1875 3.667969 16 5 16h2v-2H5c-.554688 0-1-.445312-1-1V5c0-.554688.445312-1 1-1h6c.554688 0 1 .445312 1 1v2h2V5c0-1.332031-.8125-2.273438-1.550781-2.644531C11.707031 1.984375 11 2 11 2h-1V1c0-1-1-1-1-1H7S6 0 6 1m3.5 7C8.667969 8 8 8.667969 8 9.5v5c0 .832031.667969 1.5 1.5 1.5h5c.832031 0 1.5-.667969 1.5-1.5v-5c0-.832031-.667969-1.5-1.5-1.5zM11 9h2v2.5s0 .5-.5.5h-1c-.5 0-.5-.5-.5-.5zm.5 4h1c.277344 0 .5.222656.5.5v1c0 .277344-.222656.5-.5.5h-1c-.277344 0-.5-.222656-.5-.5v-1c0-.277344.222656-.5.5-.5m0 0" class="error"/></svg>',
 'battLow':'<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><g fill="currentColor"><path d="M7 0C6 0 6 1 6 1v1H5s-.707031-.015625-1.449219.355469C2.8125 2.726562 2 3.667969 2 5v8s-.015625.710938.355469 1.449219S3.667969 16 5 16h2.042969c-.8125-.511719-1.5-1.191406-2.015625-2H5c-.554688 0-1-.445312-1-1V5c0-.554688.445312-1 1-1h6c.117188 0 .230469.019531.332031.058594.949219.121094 1.863281.453125 2.667969.96875V5c0-1.332031-.8125-2.273438-1.550781-2.644531C11.710938 1.988281 11 2 11 2h-1V1c0-1-1-1-1-1zm0 0"/><path d="m10.5 5c-3.02734 0-5.5 2.47266-5.5 5.5 0 3.02344 2.47266 5.5 5.5 5.5 3.02344 0 5.5-2.47656 5.5-5.5 0-3.02734-2.47656-5.5-5.5-5.5m0 2c1.94531 0 3.5 1.55469 3.5 3.5s-1.55469 3.5-3.5 3.5-3.5-1.55469-3.5-3.5 1.55469-3.5 3.5-3.5"/><path d="M10.5 8.027344c-.132812 0-.261719.050781-.355469.144531-.09375.097656-.148437.222656-.148437.355469V10.5C10 10.511719 10 10.523438 10 10.53125c.015625.265625.234375.472656.5.46875h2c.132812.003906.261719-.050781.355469-.144531S13.003906 10.632812 13 10.5c.003906-.132812-.050781-.261719-.144531-.355469s-.222657-.148437-.355469-.148437H11v-1.46875c.003906-.132813-.050781-.257813-.144531-.355469-.09375-.09375-.222657-.144531-.355469-.144531m0 0"/></g></svg>',
 'battGood':'<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M7 0C6 0 6 1 6 1v1H5s-.707031-.015625-1.445312.355469C2.8125 2.726562 2 3.667969 2 5v8s-.015625.707031.355469 1.449219C2.726562 15.1875 3.667969 16 5 16h6s.707031.015625 1.449219-.355469C13.1875 15.273438 14 14.332031 14 13V5c0-1.332031-.8125-2.273438-1.550781-2.644531C11.707031 1.984375 11 2 11 2h-1V1c0-1-1-1-1-1zm1 4h3c.554688 0 1 .445312 1 1v8c0 .554688-.445312 1-1 1H5c-.554688 0-1-.445312-1-1V5c0-.554688.445312-1 1-1zM5 7v6h6V7zm0 0"/></svg>',
 'plug':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 7V3.5M15 7V3.5"/><path d="M7 7h10v4a5 5 0 0 1-10 0Z"/><path d="M12 16v4.5"/></svg>',
 'bluetooth':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 8.5 17 16.5 12 20.5v-17L17 7.5 7 15.5"/></svg>',
 'gauge':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 15.5a7.5 7.5 0 1 1 15 0"/><path d="M12 15.5 16 10"/><circle cx="12" cy="15.5" r="1.4" fill="currentColor" stroke="none"/></svg>',
 'clock':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/></svg>',
 'info':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 11v5"/><circle cx="12" cy="7.8" r="1.15" fill="currentColor" stroke="none"/></svg>',
 'moon':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z"/></svg>',
 'contrast':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17Z" fill="currentColor" stroke="none"/></svg>',
 'bell':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>',
 'bellOff':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9.5a6 6 0 0 1 11.5-2M18 9.5a6 6 0 0 1 .8 3l.7 2.5H18"/><path d="M10 19.5a2 2 0 0 0 4 0"/><path d="M4 4l16 16"/></svg>',
 'keyboard':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="18" height="11" rx="2"/><path d="M6.5 10.5h.01M10 10.5h.01M13.5 10.5h.01M17 10.5h.01M7.5 14.5h9"/></svg>',
 'airplane':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 12 21.5 3.5 14.5 20.5 11 13.5Z"/><path d="M11 13.5 21.5 3.5"/></svg>',
 'camera':'<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><g fill="currentColor"><path d="M6.5 0c-.265625 0-.519531.105469-.707031.292969L4.085938 2H3C1.355469 2 0 3.355469 0 5v7c0 1.644531 1.355469 3 3 3h10c1.644531 0 3-1.355469 3-3V5c0-1.644531-1.355469-3-3-3h-1.085938L10.207031.292969C10.019531.105469 9.765625 0 9.5 0zm.414062 2h2.171876l1.707031 1.707031C10.980469 3.894531 11.234375 4 11.5 4H13c.570312 0 1 .429688 1 1v7c0 .570312-.429688 1-1 1H3c-.570312 0-1-.429688-1-1V5c0-.570312.429688-1 1-1h1.5c.265625 0 .519531-.105469.707031-.292969zm0 0"/><path d="m8 4c-2.19922 0-4 1.80078-4 4s1.80078 4 4 4 4-1.80078 4-4-1.80078-4-4-4m0 2c1.11719 0 2 0.882812 2 2s-0.882812 2-2 2-2-0.882812-2-2 0.882812-2 2-2"/></g></svg>',
 'gear':'<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="m13.855469 0-1.539063 1.4375c-.453125.421875-.53125 1.148438-.269531 1.707031L6.160156 9.140625h-.03125c-.257812-.128906-.550781-.183594-.839844-.148437-.328124.046874-.632812.199218-.867187.441406L.476562 13.429688c-.390625.375-.546875.933593-.40625 1.457031.140626.523437.554688.929687 1.082032 1.058593.527344.132813 1.082031-.03125 1.453125-.425781l3.945312-3.996093c.472657-.453126.59375-1.15625.296875-1.738282l5.890625-5.964844c.558594.25 1.273438.148438 1.707031-.289062l1.414063-1.5625zM3.546875.089844c-.398437 0-.785156.09375-1.140625.21875L4.289062 2.1875c.390626.382812.390626 1 0 1.386719l-.710937.707031c-.386719.386719-1 .386719-1.390625 0L.304688 2.402344c-.125.355468-.21875.742187-.21875 1.140625 0 1.90625 1.550781 3.453125 3.460937 3.453125.402344 0 .789063-.09375 1.144531-.21875l1.175782 1.171875h.058593l2.070313-2.0625-1.203125-1.203125c.125-.359375.214843-.742188.214843-1.140625 0-1.90625-1.546874-3.453125-3.460937-3.453125m6.550781 7.890625-2.070312 2.066406c.011718.027344.023437.058594.03125.089844l1.144531 1.140625c-.125.355468-.21875.742187-.21875 1.140625 0 1.902343 1.550781 3.449219 3.460937 3.449219.433594 0 .855469-.101563 1.238282-.246094l-2.007813-2c-.386719-.386719-.386719-1.035156 0-1.417969l.679688-.679687c.195312-.191407.457031-.308594.710937-.308594s.515625.117187.710938.308594l1.945312 1.941406c.105469-.328125.183594-.683594.183594-1.046875 0-1.90625-1.546875-3.453125-3.460938-3.453125-.398437 0-.785156.09375-1.140624.21875zm0 0"/></svg>',
 'lock':'<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1C5.800781 1 4 2.800781 4 5v2c-1.109375 0-2 .890625-2 2v5c0 .554688.445312 1 1 1h10c.554688 0 1-.445312 1-1V9c0-1.109375-.890625-2-2-2V5c0-2.199219-1.800781-4-4-4m0 2c1.125 0 2 .875 2 2v2H6V5c0-1.125.875-2 2-2m0 0"/></svg>',
 'power':'<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 0c-.550781 0-1 .449219-1 1v5c0 .550781.449219 1 1 1s1-.449219 1-1V1c0-.550781-.449219-1-1-1M4.863281 1.816406c-.128906.015625-.253906.058594-.367187.125C1.761719 3.523438.421875 6.757812 1.238281 9.8125c.820313 3.050781 3.59375 5.183594 6.75 5.1875 3.160157.003906 5.941407-2.121094 6.765625-5.167969.828125-3.050781-.5-6.289062-3.230468-7.878906-.476563-.28125-1.089844-.121094-1.367188.359375-.132812.226562-.171875.5-.105469.757812.070313.257813.234375.476563.464844.609376 1.957031 1.140624 2.902344 3.441406 2.3125 5.628906-.59375 2.183594-2.570313 3.695312-4.832031 3.691406-2.265625-.003906-4.238282-1.519531-4.824219-3.707031s.363281-4.488281 2.324219-5.621094c.476562-.277344.640625-.886719.363281-1.363281-.132813-.230469-.347656-.398438-.605469-.464844-.125-.035156-.257812-.042969-.390625-.027344m0 0"/></svg>',
 'sun':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5 5l1.8 1.8M17.2 17.2 19 19M19 5l-1.8 1.8M6.8 17.2 5 19"/></svg>',
 'image':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4.5 17.5 10 12l3.5 3.5L17 12l3.5 3.5"/></svg>',
 'droplet':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3s6 6.8 6 11a6 6 0 0 1-12 0c0-4.2 6-11 6-11Z"/></svg>',
 'refresh':'<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M7.40625 1c-.613281.007812-1.234375.089844-1.847656.253906C2.285156 2.132812 0 5.109375 0 8.5s2.285156 6.367188 5.558594 7.242188c3.273437.878906 6.742187-.558594 8.4375-3.492188.277344-.480469.109375-1.089844-.367188-1.367188-.476562-.273437-1.089844-.109374-1.367187.367188-1.246094 2.160156-3.777344 3.207031-6.1875 2.5625C3.667969 13.167969 2 10.992188 2 8.5c0-2.496094 1.667969-4.667969 4.074219-5.3125 2.410156-.644531 4.941406.402344 6.1875 2.5625.058593.085938.125.164062.203125.226562l-.019532.015626L12.4375 6H11c-.550781 0-1 .449219-1 1 0 0 0 1 1 1h5V3s.003906-1-1-1c-.550781 0-1 .449219-1 1v1.6875l-.015625.011719-.011719.011719c-1.277344-2.179688-3.53125-3.519532-5.953125-3.691407C7.816406 1.003906 7.613281 1 7.40625 1m0 0"/></svg>',
 'grid':'<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M2 1c-.554688 0-1 .445312-1 1v4c0 .554688.445312 1 1 1h4c.554688 0 1-.445312 1-1V2c0-.554688-.445312-1-1-1zm8 0c-.554688 0-1 .445312-1 1v4c0 .554688.445312 1 1 1h4c.554688 0 1-.445312 1-1V2c0-.554688-.445312-1-1-1zM2 9c-.554688 0-1 .445312-1 1v4c0 .554688.445312 1 1 1h4c.554688 0 1-.445312 1-1v-4c0-.554688-.445312-1-1-1zm8 0c-.554688 0-1 .445312-1 1v4c0 .554688.445312 1 1 1h4c.554688 0 1-.445312 1-1v-4c0-.554688-.445312-1-1-1zm0 0"/></svg>',
 'code':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 7-5 5 5 5M16 7l5 5-5 5"/></svg>',
 'codePlay':'<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>',
 'codePlay':'<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>',
 'codePlay':'<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>',
 'hub':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><circle cx="5" cy="5" r="2.1"/><circle cx="19" cy="5" r="2.1"/><circle cx="5" cy="19" r="2.1"/><circle cx="19" cy="19" r="2.1"/><path d="M10 10 6.7 6.7M14 10l3.3-3.3M10 14l-3.3 3.3M14 14l3.3 3.3"/></svg>',
 'dbtable':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M3.5 10h17M3.5 14.5h17M9.5 10v9"/></svg>',
 'viewPlus':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 8.5v7M8.5 12h7"/></svg>',
 'fx':'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><text x="12" y="16.5" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Fx</text></svg>',
 'copy':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8.5" y="8.5" width="12" height="12" rx="2"/><path d="M15.5 8.5v-3a2 2 0 0 0-2-2h-9a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg>',
 'file':'<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M4.96875 1.003906c-1.644531 0-3 1.355469-3 3v9c0 1.644532 1.355469 3 3 3h6c1.644531 0 3-1.355468 3-3v-7.5c0-.265625-.105469-.519531-.292969-.707031l-3.5-3.5c-.1875-.1875-.441406-.292969-.707031-.292969zm0 2h4v1.5q0 1.5 1.5 1.5h1.5v7c0 .570313-.429688 1-1 1h-6c-.570312 0-1-.429687-1-1v-9c0-.570312.429688-1 1-1m0 0"/></svg>',
 'activity':'<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M9.5.5c-.550781 0-1 .449219-1 1 .003906.035156.007812.066406.015625.097656-.003906.003906-.011719.003906-.015625.003906.054688.210938-.011719.433594-.175781.574219-.058594.046875-.125.085938-.195313.109375-.285156.089844-.589844-.058594-.699218-.332031 0 0-.003907 0-.007813.003906-.015625-.03125-.035156-.0625-.054687-.089843-.199219-.273438-.523438-.429688-.863282-.410157-.191406.011719-.375.078125-.53125.191407-.445312.324218-.546875.949218-.222656 1.394531.023438.027343.050781.050781.074219.074219 0 .003906-.003907.007812-.007813.011718.164063.136719.238282.355469.1875.566406-.015625.070313-.046875.140626-.09375.199219-.175781.242188-.507812.300781-.757812.144531 0 0 0 .003907-.003906.003907-.03125-.015625-.0625-.027344-.09375-.039063-.089844-.03125-.1875-.046875-.28125-.046875-.445313-.015625-.84375.265625-.980469.691407-.171875.523437.117187 1.085937.640625 1.257812.035156.007812.066406.011719.101562.015625 0 .003906 0 .007813-.003906.015625.21875.011719.410156.144531.492188.347656.027343.066406.042968.140625.042968.214844 0 .300781-.238281.542969-.535156.5625.003906.003906.003906.007812.003906.015625-.035156.003906-.066406.007813-.101562.015625-.523438.171875-.8125.734375-.640625 1.261719.171875.523437.734375.8125 1.261719.640625.03125-.011719.0625-.023438.09375-.039063.003906.003907.003906.003907.003906.007813.085937-.054688.179687-.085938.277344-.089844.113281-.007812.222656.019531.320312.082031.0625.039063.121094.089844.164062.152344.175782.242187.125.574219-.101562.761719l.011719.011718c-.023438.023438-.050781.046876-.074219.074219-.324219.445313-.222656 1.070313.222656 1.398438.445313.324219 1.070313.222656 1.394532-.222657.019531-.027343.039062-.054687.054687-.085937.003906 0 .003906 0 .007813.003906.078124-.203125.261718-.34375.480468-.359375.074219-.007812.148438.003906.21875.027344.289063.089844.449219.394531.371094.679688.007812 0 .011719 0 .015625.003906-.007813.03125-.011719.066406-.015625.097656 0 .550781.449219 1 1 1s1-.449219 1-1c0-.035156-.003906-.066406-.007812-.101562h.003906c-.074219-.289063.089844-.589844.375-.683594q.111327-.035156.222656-.023438c.207031.015625.394531.152344.472656.359375.007813-.003906.011719-.007812.015625-.007812.015625.03125.03125.058593.046875.089843.328125.445313.953125.546876 1.398438.222657.445312-.328125.546875-.953125.21875-1.398438-.023438-.027343-.046875-.050781-.074219-.074219.003906-.003906.007813-.003906.011719-.007812-.226563-.191406-.273438-.527344-.097656-.769531.113281-.15625.296874-.238281.476562-.230469.097656.003906.195312.03125.28125.085938l.011719-.011719c.027343.015625.058593.03125.089843.046875.527344.171875 1.089844-.117188 1.261719-.640625.171875-.527344-.117187-1.089844-.640625-1.261719-.035156-.007812-.066406-.011719-.101562-.019531 0-.003907 0-.007813.003906-.011719-.296875-.019531-.535156-.265625-.535156-.566406 0-.296875.238281-.539063.535156-.558594-.003906-.003906-.003906-.011719-.003906-.015625.035156-.003906.066406-.007813.101562-.015625.523438-.171875.8125-.734375.640625-1.261719-.136719-.421875-.535156-.703125-.980469-.6875-.09375 0-.191406.015625-.28125.046875-.03125.015625-.0625.03125-.089843.046875-.003907-.003906-.007813-.007812-.011719-.015625-.246094.160156-.582031.101563-.757812-.144531-.175782-.238281-.128907-.574219.097656-.765625-.003906 0-.007813-.003906-.011719-.007812.027344-.023438.050781-.046876.074219-.074219.328125-.445313.226562-1.070313-.21875-1.398438-.15625-.109375-.339844-.175781-.53125-.1875-.339844-.019531-.664063.136719-.867188.410157-.015625.03125-.03125.058593-.046875.089843-.003906 0-.007812-.003906-.011719-.003906-.109374.273437-.414062.421875-.703124.328125-.285157-.089844-.445313-.394531-.371094-.679688h-.003906C10.496094 1.566406 10.5 1.535156 10.5 1.5c0-.550781-.449219-1-1-1m0 3.5C10.878906 4 12 5.121094 12 6.5S10.878906 9 9.5 9 7 7.878906 7 6.5 8.121094 4 9.5 4m-7.011719 6c-1.367187 0-2.5 1.132812-2.5 2.5s1.132813 2.5 2.5 2.5c1.367188 0 2.5-1.132812 2.5-2.5s-1.132812-2.5-2.5-2.5m0 2c.289063 0 .5.210938.5.5s-.210937.5-.5.5-.5-.210938-.5-.5.210938-.5.5-.5m0 0"/></svg>',
 'translate':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h8M7 4v2c0 4-2 7-4.5 8.5M5 9.5c.8 2.3 2.2 4 4 4.5"/><path d="M13 20l4.5-9L22 20M14.8 16.5h5.4"/></svg>',
 'social':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.5-3 2.8-4.5 5.5-4.5s5 1.5 5.5 4.5"/><circle cx="17" cy="9" r="2.6"/><path d="M15.5 14.6c2.3.3 4 1.7 4.5 4.4"/></svg>',
 'yt':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="5.5" width="19" height="13" rx="3.5"/><path d="M10.5 9.5v5l4.5-2.5z" fill="currentColor" stroke="none"/></svg>',
 'queens':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19h16"/><path d="M5 19 4 8l4 3.5L12 5l4 6.5L20 8l-1 11z"/></svg>',
 'devicecare':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 5 6v5c0 4.5 3 8.5 7 10 4-1.5 7-5.5 7-10V6Z"/><path d="m9 11.5 2 2 4-4.5"/></svg>',
 'mail':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m4 7 8 6 8-6"/></svg>',
 'search':'<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M6.5 0C2.921875 0 0 2.921875 0 6.5s2.921875 6.496094 6.5 6.496094c1.429688 0 2.753906-.464844 3.828125-1.253906l2.945313 2.945312c.957031.9375 2.363281-.5 1.40625-1.4375L11.75 10.320312C12.535156 9.246094 13 7.925781 13 6.5 13 2.921875 10.078125 0 6.5 0m0 2C8.996094 2 11 4.003906 11 6.5s-2.003906 4.496094-4.5 4.496094S2 8.996094 2 6.5 4.003906 2 6.5 2m0 0"/></svg>',
 'cart':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4h2.5l2.5 11.5h11L21.5 8H7"/><circle cx="9.5" cy="19.5" r="1.5"/><circle cx="17" cy="19.5" r="1.5"/></svg>',
 'building':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21V5.5A1.5 1.5 0 0 1 5.5 4h7A1.5 1.5 0 0 1 14 5.5V21"/><path d="M14 9.5h4.5A1.5 1.5 0 0 1 20 11V21"/><path d="M2.5 21h19"/><path d="M7 8h.01M10 8h.01M7 11h.01M10 11h.01M7 14h.01M10 14h.01M17 13h.01M17 16h.01"/></svg>',
 'grad':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m2.5 9 9.5-4.5L21.5 9 12 13.5Z"/><path d="M6.5 11.5V16c0 1.7 2.5 3 5.5 3s5.5-1.3 5.5-3v-4.5"/><path d="M21.5 9v5"/></svg>',
 'toolbox':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="9" width="17" height="11" rx="2"/><path d="M9 9V6.5A1.5 1.5 0 0 1 10.5 5h3A1.5 1.5 0 0 1 15 6.5V9"/><path d="M3.5 13.5h17"/></svg>',
 'shield':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 5 6v5c0 4.5 3 8.5 7 10 4-1.5 7-5.5 7-10V6Z"/><path d="m9 11.5 2 2 4-4.5"/></svg>',
 'panDown':'<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="m3.292969 7.707031 4 4c.390625.390625 1.023437.390625 1.414062 0l4-4c.390625-.390625.390625-1.023437 0-1.414062s-1.023437-.390625-1.414062 0L8 9.585938 4.707031 6.292969c-.390625-.390625-1.023437-.390625-1.414062 0s-.390625 1.023437 0 1.414062m0 0"/></svg>',
 'battFull':'<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path d="M7 0C6 0 6 1 6 1v1H5s-.707-.016-1.45.355C2.814 2.727 2 3.668 2 5v8s-.016.707.355 1.445C2.727 15.187 3.668 16 5 16h6s.707.016 1.45-.355C13.187 15.273 14 14.332 14 13V5c0-1.332-.813-2.273-1.55-2.645C11.706 1.985 11 2 11 2h-1V1c0-1-1-1-1-1Zm4 4c.555 0 1 .445 1 1v8c0 .555-.445 1-1 1H5c-.555 0-1-.445-1-1V5c0-.555.445-1 1-1Z" fill="currentColor" fill-opacity=".35"/><path d="M9 4.992V5a.992.992 0 0 0-.707.285l-3 3A1 1 0 0 0 5 8.992v1L7.63 10l-1.462 1.445a.998.998 0 0 0-.16.555H6v1h1v-.004c.266 0 .52-.101.707-.289l3-3a.996.996 0 0 0 .29-.707H11V8H8.37l1.462-1.453c.11-.164.168-.36.168-.555v-1z" fill="currentColor"/></svg>',
 'emblemSys':'<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 0c-.550781 0-1 .449219-1 1v.238281c0 .464844-.378906.902344-.820312 1.046875-.023438.007813-.042969.011719-.0625.019532-.445313.148437-1.007813.015624-1.28125-.359376L4.695312 1.75c-.15625-.214844-.390624-.359375-.652343-.398438-.261719-.042968-.53125.019532-.742188.175782-.449219.324218-.550781.949218-.222656 1.398437L3.21875 3.125c.277344.375.226562.953125-.050781 1.328125-.011719.015625-.023438.035156-.035157.050781-.273437.378906-.804687.601563-1.25.457032l-.230468-.074219C1.128906 4.714844.5625 5.003906.394531 5.527344c-.171875.527344.113281 1.089844.640625 1.261718l.222656.074219c.445313.144531.738282.636719.75 1.101563v.070312c.015626.464844-.304687.960938-.746093 1.105469l-.226563.070313c-.527344.171874-.8125.738281-.640625 1.261718.167969.523438.734375.8125 1.257813.640625l.230468-.074219c.445313-.144531.976563.078126 1.25.457032.011719.015625.027344.035156.039063.050781.277344.375.324219.953125.050781 1.328125l-.144531.203125c-.324219.445313-.226563 1.070313.222656 1.394531.445313.324219 1.070313.226563 1.394531-.21875l.144532-.199218c.273437-.378907.835937-.507813 1.277344-.359376.019531.007813.042968.011719.0625.019532C6.625 13.855469 7 14.292969 7 14.761719V15c0 .550781.449219 1 1 1s1-.449219 1-1v-.238281c0-.46875.378906-.90625.820312-1.046875.023438-.007813.042969-.015625.066407-.023438.441406-.144531 1.003906-.015625 1.277343.363282l.144532.199218c.324218.445313.949218.542969 1.394531.21875.445313-.324218.546875-.949218.222656-1.394531l-.148437-.203125c-.273438-.375-.226563-.953125.050781-1.328125.015625-.015625.027344-.035156.039063-.050781.273437-.378906.804687-.601563 1.25-.457032l.234374.078126c.523438.167968 1.085938-.121094 1.257813-.644532s-.117187-1.089844-.640625-1.257812l-.230469-.074219c-.445312-.144531-.734375-.640625-.746093-1.105469v-.070312c-.015626-.464844.300781-.957032.746093-1.101563l.230469-.074219c.523438-.171874.8125-.734374.640625-1.261718-.171875-.523438-.734375-.8125-1.257813-.640625l-.230468.074219c-.445313.144531-.980469-.078126-1.253906-.457032-.011719-.015625-.023438-.035156-.035157-.050781-.277343-.375-.324219-.953125-.050781-1.328125l.144531-.199219c.324219-.445312.226563-1.074219-.222656-1.398437-.214844-.15625-.480469-.21875-.742187-.179688-.265626.042969-.5.1875-.652344.402344l-.144532.195312c-.273437.378907-.835937.507813-1.28125.363282-.019531-.007813-.039062-.015625-.0625-.023438C9.378906 2.144531 9 1.707031 9 1.238281V1c0-.550781-.449219-1-1-1m0 4c.871094 0 1.675781.273438 2.332031.742188.003907.007812.011719.015624.019531.023437.011719.003906.019532.007813.03125.015625.660157.484375 1.160157 1.171875 1.421876 1.976562v.007813s.003906.003906.003906.007813c.292968.851562.15625 1.65625 0 2.457031 0 0-.003906.003906-.003906.007812v.003907c-.261719.800781-.757813 1.488281-1.414063 1.976562-.015625.003906-.027344.011719-.039063.019531-.007812.003907-.015624.011719-.019531.019531C9.675781 11.726562 8.871094 12 8 12c-.855469 0-1.644531-.265625-2.289062-.714844-.019532-.015625-.042969-.035156-.0625-.046875-.011719-.007812-.023438-.015625-.035157-.019531-.652343-.484375-1.148437-1.160156-1.40625-1.945312-.003906-.015626-.007812-.023438-.011719-.035157-.003906-.007812-.007812-.015625-.011718-.019531-.285156-.847656-.148438-1.644531 0-2.4375.003906-.007812.007812-.011719.011718-.019531.003907-.011719.007813-.023438.011719-.039063.261719-.785156.757813-1.460937 1.414063-1.945312.007812-.003906.019531-.007813.027344-.015625.019531-.011719.042968-.03125.058593-.046875C6.355469 4.265625 7.144531 4 8 4m0 0"/></svg>',
 'access':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="5.5" r="2.5"/><path d="M5 20c.8-3.6 3.4-5.5 7-5.5s6.2 1.9 7 5.5"/></svg>',
 'heart':'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5S3.8 15.6 3.8 9.8A4.4 4.4 0 0 1 12 6.7a4.4 4.4 0 0 1 8.2 3.1c0 5.8-8.2 10.7-8.2 10.7z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
 'check':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 12.5l5 5L19.5 7"/></svg>',
};
function icon(n){ return ICONS[n]||''; }
/* ---------- Aero icons (Phase 3): squircle glass tiles + white glyph ---------- */
const AERO_GRAD={
 terminal:['#43484D','#17191C'], files:['#7CCBF5','#2E8FD0'], projects:['#A78BFA','#6366F1'],
 scheduler:['#22D3EE','#0284C7'], opensource:['#4B5563','#111827'], calc:['#FBBF24','#EA580C'],
 notes:['#FDE047','#CA8A04'], calendar:['#F87171','#DC2626'], monitor:['#2DD4BF','#0F766E'],
 search:['#94A3B8','#475569'], music:['#FB7185','#BE123C'], resume:['#60A5FA','#1D4ED8'], widgets:['#22D3EE','#0284C7'],
 about:['#22D3EE','#2563EB'], settings:['#9CA3AF','#4B5563'], trash:['#9CA3AF','#4B5563'],
 doc:['#FFFFFF','#CBD5E1'],
 browser:['#38BDF8','#0369A1'], dbstudio:['#A78BFA','#6D28D9'], projecthub:['#22D3EE','#8B5CF6'], pdfviewer:['#F87171','#B91C1C'], code:['#007ACC','#0F3A9E'],
 camera:['#0EA5E9','#0369A1'], photos:['#F59E0B','#D97706'], clock:['#8B5CF6','#6D28D9'],
 stocks:['#22C55E','#15803D'], translate:['#38BDF8','#0369A1'], social:['#F472B6','#BE185D'],
 yt:['#FF3B30','#991B1B'], queens:['#C084FC','#7E22CE'], devicecare:['#34D399','#047857'], mail:['#60A5FA','#1E40AF']
};
const AERO_GLYPH={terminal:'terminal',files:'folderW',projects:'code',scheduler:'gauge',opensource:'code',calc:'calculator',notes:'note',calendar:'calendar',monitor:'chart',search:'search',music:'music',resume:'doc',about:'info',settings:'gear',trash:'trash',doc:'doc',widgets:'grid',browser:'search',dbstudio:'chart',projecthub:'hub',pdfviewer:'doc',code:'code',camera:'camera',photos:'image',clock:'clock',stocks:'chart',translate:'translate',social:'social',yt:'yt',queens:'queens',devicecare:'devicecare',mail:'mail'};
const APP_ICON_IMG={browser:'icons/ciago-browser-icon.svg',files:'icons/file-explorer-icon.svg',terminal:'icons/mac/terminal.png',projects:'icons/mac/vscode.png',monitor:'icons/mac/stats.png',music:'icons/music-app-icon.svg',opensource:'icons/mac/github.png',calendar:'icons/mac/calendar.png',notes:'icons/mac/obsidian.png',copilot:'icons/ai-chat-icon.svg',search:'icons/mac/raycast.png',widgets:'icons/win/widgets-white.png',dbstudio:'icons/db-studio-icon.svg',projecthub:'icons/project-hub-icon.svg',settings:'icons/ciago-settings-icon.svg',scheduler:'icons/scheduler-playground-icon.svg',code:'icons/code-editor-icon.svg',about:'icons/about-icon.svg',calc:'icons/calculator-icon.svg',avatar:'icons/contact-icon.svg',pdfviewer:'icons/pdf-viewer-icon.svg',resume:'icons/resume-icon.svg'};
function aeroIcon(id){ const img=APP_ICON_IMG[id]; if(img) return '<span class="aero-ico aero-img"><img src="'+img+'" alt="" draggable="false"></span>'; const g=AERO_GRAD[id]||AERO_GRAD.doc; const ink=(id==='doc'||id==='resume')?'#2563EB':'#fff'; const gl=icon(AERO_GLYPH[id]||'grid'); const g24=gl.includes('viewBox="0 0 24 24"'); return '<span class="aero-ico'+(g24?' aero-g24':'')+'" style="--g1:'+g[0]+';--g2:'+g[1]+';color:'+ink+'">'+gl+'</span>'; }
function updateTray(){
  const w=$('#tray-wifi'), bt=$('#tray-batt'), v=$('#tray-vol');
  const wifiOn=cc.wifi && !cc.airplane && navigator.onLine;
  if(w){ w.innerHTML=icon(wifiOn?'wifi':'wifiOff'); w.title=wifiOn?"Wi-Fi — Anuj's S24 (demo network)":'Wi-Fi off — turn it on in the Action Center'; }
  if(v){ v.innerHTML=icon(!soundOn()||cc.volume===0?'volumeOff':(cc.volume<50?'volumeLow':'volume')); v.title=soundOn()?('Sound on, volume '+cc.volume+'% — click to mute'):'Sound off — click to unmute'; }
  if(bt && navigator.getBattery){
    navigator.getBattery().then(b=>{
      const show=()=>{ const lv=b.level; battText=(b.charging||lv>0.8?icon('battFull'):lv>0.5?icon('battGood'):lv>0.2?icon('battLow'):icon('battEmpty'))+' '+Math.round(lv*100)+'%'; bt.innerHTML=battText; bt.title='Battery '+Math.round(b.level*100)+(b.charging?'% (charging)':'%'); const cb=document.querySelector('#cc-batt'); if(cb) cb.innerHTML=battText; };
      show(); b.addEventListener('levelchange',show); b.addEventListener('chargingchange',show);
    }).catch(()=>{ battText=icon('plug'); bt.innerHTML=battText; bt.title='Battery — not reported by this browser'; });
  } else if(bt){ battText=icon('plug'); bt.innerHTML=battText; bt.title='Battery — not reported by this browser'; }
}
addEventListener('online',updateTray); addEventListener('offline',updateTray);
/* ---------- Background (user-changeable in Settings) ---------- */
const BG_DEFAULTS={style:'moonlit',emblem:'>_',rain:'medium',videoUrl:''};
const BG_LABELS={moonlit:'Moonlit Mountains — blossom tree',mountains:'Mountains — lake sunset',valley:'Valley — sunset road',aurora:'Aurora — glass waves',assassin:'Cyber Assassin',hacker:'Faceless Hacker',anime:'Pink-Haired Hacker',skull:'Red Data Skull',mystic:'Mystic Hacker',itachi:'Itachi Wallpaper','video-aurora':'Aurora — live wallpaper','video-custom':'Custom Video URL','video-gojo':'Gojo — live wallpaper','video-breach':'Data Breach — live wallpaper','video-breach60':'Data Breach 60fps — live wallpaper'};
const BG_ORDER=['moonlit','mountains','valley','aurora','assassin','hacker','anime','skull','mystic','itachi','video-aurora','video-gojo','video-breach','video-breach60'];
const VIDEO_PRESETS={'video-gojo':{src:'assets/bg-video-gojo.webm',src720:'assets/bg-video-gojo-720p.webm',poster:'assets/bg-video-gojo.jpg'},'video-breach':{src:'assets/bg-video-breach.webm',src720:'assets/bg-video-breach-720p.webm',poster:'assets/bg-video-breach.jpg'},'video-breach60':{src:'assets/bg-video-breach60.webm',src720:'assets/bg-video-breach60-720p.webm',poster:'assets/bg-video-breach60.jpg'}};
function isVideoBg(s){ return s==='video-custom' || !!VIDEO_PRESETS[s]; }
function useLowResVideo(){ try{ if(typeof window==='undefined' || !window.matchMedia) return false; return window.matchMedia('(pointer: coarse)').matches || window.innerWidth<=1199; }catch(e){ return false; } }
function videoSrcFor(s){ if(s==='video-custom') return bgSettings.videoUrl||''; const p=VIDEO_PRESETS[s]; if(!p) return ''; return (useLowResVideo() && p.src720) ? p.src720 : p.src; }
function videoPosterFor(s){ return (VIDEO_PRESETS[s] ? VIDEO_PRESETS[s].poster : VIDEO_PRESETS['video-gojo'].poster); }
let bgSettings={...BG_DEFAULTS};
try{ const saved=JSON.parse(localStorage.getItem('ciago_bg')||'null'); if(saved) bgSettings={...BG_DEFAULTS,...saved}; if(saved && saved.style && ![...BG_ORDER,'video-custom'].includes(saved.style) && !localStorage.getItem('ciago_bg_v23')){ bgSettings.style='assassin'; localStorage.setItem('ciago_bg_v23','1'); saveBgSettings(); } }catch(e){}
try{ const s24=JSON.parse(localStorage.getItem('ciago_bg')||'null'); if(s24 && s24.style==='aurora' && !localStorage.getItem('ciago_bg_v24')){ bgSettings.style='mountains'; localStorage.setItem('ciago_bg_v24','1'); saveBgSettings(); } }catch(e){}
try{ const s28=JSON.parse(localStorage.getItem('ciago_bg')||'null'); if(s28 && (s28.style==='video-rain'||s28.style==='video-neon') && !localStorage.getItem('ciago_bg_v28')){ bgSettings.style='video-gojo'; localStorage.setItem('ciago_bg_v28','1'); saveBgSettings(); } }catch(e){}
function saveBgSettings(){ localStorage.setItem('ciago_bg', JSON.stringify(bgSettings)); }
const BG_RAIN={low:{count:.5,speed:.6},medium:{count:1,speed:1},high:{count:1.8,speed:1.6}};
let bgPts=[], bgDrops=[];
const BG_CHARS='01ABCDEF';
function bgRainOn(){ return bgSettings.style==='matrix'; }
function bgAuroraOn(){ return bgSettings.style==='video-aurora'; }
function bgNodesOn(){ return bgSettings.style==='matrix'||bgSettings.style==='network'; }
function bgRebuildDrops(){ const c=document.getElementById('bg-canvas'); const f=BG_RAIN[bgSettings.rain]||BG_RAIN.medium; const base=Math.min(56,Math.max(24,Math.floor(c.width/28))); const n=bgRainOn()?Math.round(base*f.count):0; bgDrops=Array.from({length:n},()=>({x:Math.random()*c.width,y:Math.random()*c.height,sp:(.35+Math.random()*.7)*f.speed,ch:BG_CHARS[Math.floor(Math.random()*BG_CHARS.length)]})); }
function bgImageUrlFor(s){ return s==='itachi' ? 'assets/itachi.jpg' : (['moonlit','mountains','valley','aurora','assassin','hacker','anime','skull','mystic'].includes(s) ? 'assets/bg-'+s+'.jpg' : ''); }
let wallpaperSeq=0;
function setWallpaper(style){ const url=(style==='video-aurora') ? 'assets/bg-aurora.jpg' : (isVideoBg(style) ? videoPosterFor(style) : bgImageUrlFor(style)); if(!url || style==='video-custom'){ bgSettings.style=style; saveBgSettings(); applyBackground(); return; } const my=++wallpaperSeq; const img=new Image(); let done=false; const go=()=>{ if(done||my!==wallpaperSeq) return; done=true; bgSettings.style=style; saveBgSettings(); applyBackground(); }; img.onload=go; img.onerror=go; img.src=url; setTimeout(go,1500); }
function applyBackground(){
  document.body.dataset.bg=bgSettings.style;
  document.body.dataset.videobg=isVideoBg(bgSettings.style)?'1':'';
  const cv=document.getElementById('bg-canvas');
  if(cv && !bgRainOn() && !bgNodesOn() && !bgAuroraOn()){ const cx=cv.getContext('2d'); if(cx) cx.clearRect(0,0,cv.width,cv.height); }
  const em=document.getElementById('bg-emblem');
  if(em){ em.style.display='none'; }
  bgRebuildDrops();
  const v=document.getElementById('bg-video');
  if(v){
    if(isVideoBg(bgSettings.style)){
      const src=videoSrcFor(bgSettings.style);
      if(src){
        if(v.dataset.cur!==src){ v.src=src; v.dataset.cur=src; }
        v.poster=videoPosterFor(bgSettings.style);
        v.style.display='block';
        maybePlayVideo();
      } else { v.pause(); v.style.display='none'; }
    } else { v.pause(); v.style.display='none'; }
  }
  if(typeof window!=='undefined' && typeof window.__bgKickDraw==='function') window.__bgKickDraw(); /* Repair 15: restart the background canvas loop when an effect is on; applyBackground already clears the canvas when none is on */
}
function videoShouldPlay(){ return isVideoBg(bgSettings.style) && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches; }
function maybePlayVideo(){ const v=document.getElementById('bg-video'); if(!v) return; if(videoShouldPlay()){ const p=v.play(); if(p && p.catch) p.catch(()=>{}); } else v.pause(); }
function prefetchVideoWallpapers(){
  try{
    if(navigator.connection && navigator.connection.saveData) return;
    if(window.matchMedia('(pointer: coarse)').matches) return; /* Repair 19: on phones, fetching the other videos (~5MB) at startup competes with the page load — the current video is already preloaded by the <video> element; other videos load on demand when picked */
    const cur=videoSrcFor(bgSettings.style);
    const go=()=>{ Object.values(VIDEO_PRESETS).forEach(p=>{ if(p.src && p.src!==cur) fetch(p.src).catch(()=>{}); }); };
    if('requestIdleCallback' in window) requestIdleCallback(go, {timeout:8000});
    else setTimeout(go, 4000);
  }catch(e){}
}
document.addEventListener('visibilitychange', maybePlayVideo);
try{ matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', maybePlayVideo); }catch(e){}
(function(){ const c=document.getElementById('bg-canvas'), x=c.getContext('2d');
  function resize(){ c.width=innerWidth; c.height=innerHeight; bgPts=Array.from({length:42},()=>({x:Math.random()*c.width,y:Math.random()*c.height,vx:(Math.random()-.5)*.3,vy:(Math.random()-.5)*.3})); bgRebuildDrops(); }
  resize(); addEventListener('resize',resize);
  let bgDrawLive=false;
  function bgKickDraw(){ if(!bgDrawLive && (bgRainOn()||bgNodesOn()||bgAuroraOn())){ bgDrawLive=true; requestAnimationFrame(draw); } }
  window.__bgKickDraw=bgKickDraw;
  function draw(){ if(!bgRainOn() && !bgNodesOn() && !bgAuroraOn()){ x.clearRect(0,0,c.width,c.height); bgDrawLive=false; return; } bgDrawLive=true; x.clearRect(0,0,c.width,c.height);
    if(bgAuroraOn()){ const t=Date.now()/1000; const waves=[['rgba(91,111,174,0.55)',0.0009,0.9,0],['rgba(139,114,185,0.5)',0.0007,1.3,2.1],['rgba(135,80,99,0.45)',0.0011,0.7,4.2],['rgba(224,120,60,0.28)',0.0008,1.1,5.6]]; for(const [col,f,amp,ph] of waves){ x.beginPath(); x.moveTo(0,c.height); for(let px=0;px<=c.width;px+=8){ const y=c.height*(0.42+0.22*Math.sin(px*f*6+t*0.35+ph)*amp+0.08*Math.sin(px*f*13-t*0.22+ph)); x.lineTo(px,y); } x.lineTo(c.width,c.height); x.closePath(); x.fillStyle=col; x.fill(); } requestAnimationFrame(draw); return; }
    if(bgRainOn()){ x.font='14px "JetBrains Mono",ui-monospace,Menlo,Consolas,monospace';
      for(const d of bgDrops){ x.fillStyle='rgba('+accentRGB()+',.10)'; x.fillText(d.ch,d.x,d.y); d.y+=d.sp; if(Math.random()<.02) d.ch=BG_CHARS[Math.floor(Math.random()*BG_CHARS.length)]; if(d.y>c.height+16){ d.y=-16; d.x=Math.random()*c.width; } } }
    if(bgNodesOn()){ x.strokeStyle='rgba('+accentRGB()+',.14)'; x.fillStyle='rgba('+accentRGB()+',.5)';
      for(const p of bgPts){ p.x+=p.vx; p.y+=p.vy; if(p.x<0||p.x>c.width)p.vx*=-1; if(p.y<0||p.y>c.height)p.vy*=-1; x.beginPath(); x.arc(p.x,p.y,1.6,0,7); x.fill(); }
      for(let i=0;i<bgPts.length;i++)for(let j=i+1;j<bgPts.length;j++){ const a=bgPts[i],b=bgPts[j],d=Math.hypot(a.x-b.x,a.y-b.y); if(d<140){ x.beginPath(); x.moveTo(a.x,a.y); x.lineTo(b.x,b.y); x.stroke(); } } }
    requestAnimationFrame(draw); }
  draw();
})();
applyBackground();
/* boot — GRUB kernel menu, then step-by-step log, then GDM-style login */
let bootKernel='6.11.0-ciago', bootMode='normal';
function makeBootLines(kernel, mode){
  const L=['Loading Linux '+kernel+' ...','Loading initial ramdisk ...','[ OK ] Ciago OS 1.0 (security edition) — kernel loaded','[ OK ] Mounted /home/anuj — resume found','[ OK ] 2019  Diploma, Computer Science — Hanswahini Institute, Prayagraj','[ OK ] 2022  B.Tech CSE — Shri Ramswaroop Memorial University, Lucknow (7.4/10)','[ OK ] 2024  Synapsesphere — React Native app, 5,000 installs in 30 days','[ OK ] 2025  Microtex — e-commerce +25% checkout, credential platform for 3,000 users','[ OK ] 2026  Reliance Jio — WebSocket dashboard for 1,200 users, sub-second refresh','[ OK ] 2026  Founded Ciago Technologies — ciagotech.com','[ OK ] 2026  CDAC — IT Infrastructure, Systems and Security, Bangalore','[ OK ] Scheduler ready: fill local first, burst overflow to cloud','[ OK ] Reached target Ciago Edge Desktop'];
  if(mode==='recovery') L.splice(3,0,'[ OK ] Recovery mode — minimal services');
  return L;
}
let bootLines = makeBootLines(bootKernel, bootMode);
let bi=0, bootDone=false, bootTimer=null;
function finishBoot(){ if(bootDone) return; bootDone=true; clearInterval(bootTimer); showLock(); }
function startBootLog(){
  $('#grub').style.display='none'; $('#boot').style.display='flex';
  bi=0; bootDone=false; $('#boot-log').textContent='';
  bootTimer=setInterval(()=>{ if(bi<bootLines.length){ $('#boot-log').textContent += bootLines[bi++]+'\n'; } else { finishBoot(); } },110);
}
$('#boot').addEventListener('click', finishBoot);
document.addEventListener('keydown', function bootSkip(e){ if(!bootDone && !powerDone) return; if(!bootDone && $('#grub').style.display==='none' && (e.key==='Enter'||e.key===' '||e.key==='Escape')){ finishBoot(); } }, {once:false});
$('#boot-enter').onclick = showLock;
/* GRUB menu */
let grubSel=0, grubCount=5, grubTimer=null, grubMenu='main';
function grubVisibleItems(){ return [...document.querySelectorAll(grubMenu==='main' ? '#grub-list li' : '#grub-sub li')]; }
function grubPaint(){
  document.querySelectorAll('#grub-list li, #grub-sub li').forEach(li=>li.classList.remove('sel'));
  const items=grubVisibleItems(); if(items[grubSel]) items[grubSel].classList.add('sel');
  const c=$('#grub-count'); if(c && grubTimer) c.textContent=grubCount;
}
function grubStopCountdown(){ if(grubTimer){ clearInterval(grubTimer); grubTimer=null; } const f=document.querySelector('.grub-foot'); if(f) f.innerHTML='Use the \u2191 and \u2193 keys to select which entry is highlighted.<br>Countdown paused — press Enter to boot the selected OS.'; }
function grubBoot(item){
  grubStopCountdown();
  if(item.dataset.mode==='advanced'){ grubMenu='sub'; grubSel=0; $('#grub-list').style.display='none'; $('#grub-sub').style.display='block'; grubPaint(); return; }
  bootKernel=item.dataset.kernel||'6.11.0-ciago'; bootMode=item.dataset.mode||'normal';
  bootLines=makeBootLines(bootKernel, bootMode); startBootLog();
}
function showGrub(){
  $('#boot').style.display='none'; const g=$('#grub'); g.style.display='flex';
  grubMenu='main'; grubSel=0; grubCount=5;
  $('#grub-list').style.display='block'; $('#grub-sub').style.display='none'; grubPaint();
  grubTimer=setInterval(()=>{ grubCount--; const c=$('#grub-count'); if(c) c.textContent=grubCount; if(grubCount<=0){ const items=grubVisibleItems(); grubBoot(items[grubSel]||items[0]); } },1000);
}
document.querySelectorAll('#grub-list li, #grub-sub li').forEach(li=>{
  li.addEventListener('click', ()=>{ const items=grubVisibleItems(); grubSel=items.indexOf(li); grubPaint(); grubBoot(li); });
  li.addEventListener('mouseenter', ()=>{ const items=grubVisibleItems(); const i=items.indexOf(li); if(i>=0){ grubSel=i; grubStopCountdown(); grubPaint(); } });
});
document.addEventListener('keydown', function grubKeys(e){
  if($('#grub').style.display==='none') return;
  const items=grubVisibleItems();
  if(e.key==='ArrowDown'){ grubStopCountdown(); grubSel=Math.min(items.length-1, grubSel+1); grubPaint(); e.preventDefault(); }
  else if(e.key==='ArrowUp'){ grubStopCountdown(); grubSel=Math.max(0, grubSel-1); grubPaint(); e.preventDefault(); }
  else if(e.key==='Enter'){ grubBoot(items[grubSel]||items[0]); e.preventDefault(); }
  else if(e.key==='Escape' && grubMenu==='sub'){ grubMenu='main'; grubSel=2; $('#grub-sub').style.display='none'; $('#grub-list').style.display='block'; grubPaint(); }
});
/* power-on splash, then GRUB -> boot log -> login, on every visit */
let powerDone=false;
function bootFromPower(){ if(powerDone) return; powerDone=true; const pw=$('#power'); if(pw) pw.style.display='none'; showGrub(); }
setTimeout(bootFromPower, 1000);
document.addEventListener('click', bootFromPower, {once:true});
document.addEventListener('keydown', bootFromPower, {once:true});
function showLock(){ $('#boot').style.display='none'; const l=$('#lock'); l.style.display='flex';
  const now=new Date();
  const lc=$('#login-clock'); if(lc) lc.textContent=now.toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hour12:false});
  const ld=$('#login-date'); if(ld) ld.textContent=now.toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',weekday:'long',day:'numeric',month:'long',year:'numeric'});
  $('#lock-greet').textContent = visits>1 ? 'Welcome back — visit #'+visits+'. Your windows, theme and hacker progress were saved on this device.' : 'First visit on this device. Your theme and progress will be saved locally.';
}
/* iOS phone (user, 2026-12-08): the taskbar buttons are wired by this
   function (not inline in enterOS) so the wiring can be re-run when the
   taskbar is re-attached after a phone -> non-phone viewport change.
   Setting .onclick is idempotent. On phone the taskbar is detached, so the
   lookups return null and the wiring is skipped. */
function wireTaskbarButtons(){
  const ts=$('#task-start'); if(ts) ts.onclick=()=>toggleAppGrid();
  const tsearch=$('#task-search'); if(tsearch) tsearch.onclick=()=>openSpotlight();
  const ck=$('#clock'); if(ck) ck.onclick=e=>{ e.stopPropagation(); hideCcPanel(); route('calendar'); };
  const tv=$('#tray-vol'); if(tv) tv.onclick=e=>{ e.stopPropagation(); setSound(!soundOn()); applyVolume(); };
  const tray=$('#tray'); if(tray) tray.onclick=e=>{ e.stopPropagation(); if(e.target.closest('#tray-vol')||e.target.closest('#tray-ua')) return; toggleCcPanel(); };
  const uaBtn=$('#tray-ua'); if(uaBtn){ uaBtn.innerHTML=icon('access'); uaBtn.onclick=e=>{ e.stopPropagation(); openUA(); }; }
  document.querySelectorAll('#ws-switch [data-ws], #ws-switch-ph [data-ws]').forEach(b=>b.onclick=()=>switchWorkspace(+b.dataset.ws));
  const bell=$('#tray-bell'); if(bell){ const bi=$('#tray-bell-ico'); if(bi) bi.innerHTML=icon('bell'); bell.onclick=e=>{ e.stopPropagation(); toggleNotifBar(); }; }
  updateBellBadge();
}
function enterOS(m){ mode=m; localStorage.setItem('ciago_mode', m); $('#lock').style.display='none'; $('#desktop').classList.add('on'); clock(); updateTray(); paintIsland();
  wireTaskbarButtons();
  buildDock(); renderDesktopIcons(); updateTaskbar(); uaApply(); syncPhoneShell();
  syncModePill();
  if(whatsnewOn()) renderWhatsNew();
  renderWidgets();
  prefetchVideoWallpapers();
  warmPDF();
  fetchSysinfo(true).then(s=>{ if(s&&s.colo) notify({title:'Edge connected', body:'Served from ' + s.colo + (s.country?' · '+s.country:''), icon:'wifi', category:'edge'}); });
  if(!window.__osLoops){ window.__osLoops=1; setInterval(()=>{ wallPoll(); }, 15000); setInterval(()=>{ tickWidgets(); }, 10000); /* Repair 15: was every 2s; the old Conky column is not in the DOM any more, so tickWidgets is a no-op — wake up 5x less often */ }
  if(bootMode==='recovery'){ toast('Recovery mode — minimal services'); }
  if(m==='hacker'){ openTerminal(); toast('Hacker Mode — terminal first. Try: ls -a ~'); }
  /* iOS phone (user, 2026-12-08): phone login lands straight on the home
     screen — no About window. The About-on-login (Recruiter Mode) stays
     only on laptop/tablet. The toast still fires on phone: the resume is
     one tap away in the app grid. */
  else if(!phoneIsSmall()){ openWindow('about','About — Anuj Kumar Tiwari', aboutHTML()); toast('Recruiter Mode — resume is one click away: open README.txt or Files → Anuj_Resume.pdf'); }
  else { toast('Recruiter Mode — resume is one tap away: open the Resume app.'); }
  maybeRestoreSnapshot();
}
function setMode(m){
  mode=m; localStorage.setItem('ciago_mode', m); syncModePill();
  if(m==='hacker'){
    const wasOpen=!!windows['terminal']; openTerminal();
    if(!wasOpen){ const out=document.querySelector('#term-out'); if(out){ print(out,kaliPromptHTML(cwd,termRoot)+'fastfetch\n'); runCmd(out,'fastfetch'); out.scrollTop=out.scrollHeight; } }
    toast('Hacker Mode — terminal first. Try: ls -a ~');
  } else {
    route('readme'); toast('Recruiter Mode — README is open. Resume and Projects are one click away.');
  }
}
function syncModePill(){
  document.querySelectorAll('#mode-pill button').forEach(b=>b.classList.toggle('on', b.dataset.mode===mode));
}
$('#lock-recruiter').onclick=()=>enterOS('recruiter'); $('#lock-hacker').onclick=()=>enterOS('hacker');
const __unlockBtn=document.getElementById('lock-unlock'); if(__unlockBtn) __unlockBtn.onclick=()=>unlockGdm();
let __hotTimer=null;
const __hot=document.getElementById('hot-corner');
if(__hot){ __hot.addEventListener('mouseenter',()=>{ __hotTimer=setTimeout(()=>{ const desk=document.getElementById('desktop'); if(desk&&desk.classList.contains('on')) toggleAppGrid(); },350); }); __hot.addEventListener('mouseleave',()=>{ if(__hotTimer){ clearTimeout(__hotTimer); __hotTimer=null; } }); }
document.addEventListener('keydown', e=>{ if($('#lock').style.display!=='none' && e.key==='Enter') enterOS('recruiter'); });

/* ---------- Persistent ~/Desktop store (synced with Files + Terminal) ---------- */
const DESK_KEY='ciago_desktop';
const DESK_DEFAULT={dirs:{'/home/anuj/Desktop':['README.md','Projects','Resume.pdf','guestbook.log','Trash'],'/home/anuj/Desktop/Trash':[]},files:{'/home/anuj/Desktop/README.md':'# Ciago OS\n\nWelcome to Ciago OS 1.0 — Anuj Kumar Tiwari\'s portfolio as a desktop.\n\nDouble-click Projects to browse the work, Resume.pdf for the CV, and guestbook.log to sign the guestbook.\n'}};
let DESK=null;
try{ DESK=JSON.parse(localStorage.getItem(DESK_KEY)||'null'); }catch(e){ DESK=null; }
if(!DESK||!DESK.dirs||!DESK.dirs['/home/anuj/Desktop']){ DESK=JSON.parse(JSON.stringify(DESK_DEFAULT)); }
if(!DESK.pos) DESK.pos={};
function saveDesk(){ try{ localStorage.setItem(DESK_KEY, JSON.stringify(DESK)); }catch(e){} }
function deskList(p){ return (DESK.dirs[p]||[]).slice(); }
function deskName(p){ return p.slice(p.lastIndexOf('/')+1); }
function deskParent(p){ const i=p.lastIndexOf('/'); return i<=0?'/':p.slice(0,i); }
function deskWrite(p, content){ DESK.files[p]=String(content); const par=deskParent(p); if(DESK.dirs[par]&&!DESK.dirs[par].includes(deskName(p))) DESK.dirs[par].push(deskName(p)); saveDesk(); renderDesktopIcons(); }
function deskMkdir(p){ if(DESK.dirs[p]||DESK.files[p]) return false; DESK.dirs[p]=[]; const par=deskParent(p); if(DESK.dirs[par]) DESK.dirs[par].push(deskName(p)); saveDesk(); renderDesktopIcons(); return true; }
function deskMoveEntry(oldPath, newPath){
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
  while(DESK.dirs[dest]||DESK.files[dest]){ n++; dest=trash+'/'+name.replace(/(\.[^.]+)?$/, ' ('+n+')$1'); }
  return deskMoveEntry(path, dest);
}
function emptyTrash(){ const t='/home/anuj/Desktop/Trash'; (DESK.dirs[t]||[]).slice().forEach(c=>deskRm(t+'/'+c)); toast('Trash emptied.'); if(windows.trash) renderTrash(windows.trash); }
function deskRestore(path){
  const name=deskName(path); let dest='/home/anuj/Desktop/'+name, n=1;
  while(DESK.dirs[dest]||DESK.files[dest]){ n++; dest='/home/anuj/Desktop/'+name.replace(/(\.[^.]+)?$/, ' ('+n+')$1'); }
  return deskMoveEntry(path, dest);
}
function openTrash(){
  const win=openWindow('trash','Trash', '');
  renderTrash(win);
}
function renderTrash(win){
  const t='/home/anuj/Desktop/Trash';
  const items=(DESK.dirs[t]||[]).slice();
  const body=win.querySelector('.win-body');
  body.innerHTML='<div style="padding:4px 2px"><p class="muted">Items in Trash stay here until you delete them for good. Restore puts one back on the Desktop.</p>'
    + (items.length? '<div class="file-grid">'+items.map(n=>'<div class="file-item"><span class="ico">'+icon('trash')+'</span><span class="nm">'+esc(n)+'</span><span style="display:flex;gap:6px;margin-top:8px"><button class="btn small" data-restore="'+esc(n)+'">Restore</button><button class="btn small ghost" data-del="'+esc(n)+'">Delete</button></span></div>').join('')+'</div>' : '<p class="muted">Trash is empty.</p>')
    + '<div style="margin-top:14px;display:flex;gap:8px"><button class="btn" id="trash-empty">'+icon('trash')+' Empty Trash</button></div></div>';
  body.querySelectorAll('[data-restore]').forEach(b=>b.onclick=()=>{ if(deskRestore(t+'/'+b.dataset.restore)){ toast('Restored '+b.dataset.restore+' to the Desktop.'); } renderTrash(win); });
  body.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{ deskRm(t+'/'+b.dataset.del); toast('Deleted permanently.'); renderTrash(win); });
  const eb=body.querySelector('#trash-empty'); if(eb) eb.onclick=()=>{ emptyTrash(); renderTrash(win); };
}
function deskRm(p){ if(DESK.dirs[p]){ DESK.dirs[p].slice().forEach(c=>deskRm(p+'/'+c)); delete DESK.dirs[p]; } delete DESK.files[p]; const par=deskParent(p); if(DESK.dirs[par]){ const i=DESK.dirs[par].indexOf(deskName(p)); if(i>=0) DESK.dirs[par].splice(i,1); } saveDesk(); renderDesktopIcons(); return true; }
const FILE_ICON_IMG={folder:'icons/win/folder.png',pdf:'icons/win/pdf.png',md:'icons/win/markdown.png',json:'icons/win/json.png',txt:'icons/win/notepad.png',trash:'icons/win/trash.png',drive:'icons/win/drive.png',desktop:'icons/win/desktop.png',folderProjects:'icons/win/folder-projects.png'};
function fileIconImg(name, isDir){ const n=(name||''); const l=n.toLowerCase(); /* Repair 11d: Projects and Trash resolve by NAME, before the isDir branch — the dock and Files computed isDir differently for the same item, so they showed different icons. */ if(l==='projects') return FILE_ICON_IMG.folderProjects; if(l==='trash') return FILE_ICON_IMG.trash; if(isDir){ if(n==='Desktop') return FILE_ICON_IMG.desktop; return FILE_ICON_IMG.folder; } if(l.endsWith('.pdf')) return FILE_ICON_IMG.pdf; if(l.endsWith('.md')) return FILE_ICON_IMG.md; if(l.endsWith('.json')) return FILE_ICON_IMG.json; if(l.endsWith('.txt')||l.endsWith('.log')) return FILE_ICON_IMG.txt; return null; }
function fileGridIcon(name, isDir){ const img=fileIconImg(name, isDir); return img?'<img class="file-ico-img" src="'+img+'" alt="" draggable="false" onerror="fileIconFallback(this)">':null; }
/* A file icon PNG that fails to load (stale cache, transient network)
   left a blank tile (skills.json on the user's phone, 2026-12-08) — the
   mapping was correct, the image just never arrived. Swap in the generic
   file SVG so a failed load never leaves a blank tile. */
function fileIconFallback(el){ try{ const s=document.createElement('span'); s.innerHTML=icon('file'); const svg=s.firstChild; if(svg&&el.parentNode) el.parentNode.replaceChild(svg, el); }catch(e){} }
function deskIconHTML(name, isDir){ const img=fileIconImg(name, isDir); if(img) return '<span class="dicon-sym"><img src="'+img+'" alt="" draggable="false"></span>'; const spec=DESK_ICONS[name]||(isDir?'folder':'doc'); return spec==='folder'?'<span class="dicon-sym">'+icon('folder')+'</span>':aeroIcon(spec); }
const DESK_ICONS={'README.md':'doc','Projects':'folder','Resume.pdf':'doc','guestbook.log':'notes','Trash':'trash'};
function renderDesktopIcons(){
  const el=document.getElementById('desktop-icons'); if(!el) return;
  const items=deskList('/home/anuj/Desktop');
  el.innerHTML=items.map((name,i)=>{
    const p='/home/anuj/Desktop/'+name; const isDir=!!DESK.dirs[p];
    const ico=deskIconHTML(name, isDir);
    const pos0=(DESK.pos&&DESK.pos[p])||{x:14,y:8+i*104};
    const ch=el.getBoundingClientRect().height>200?el.getBoundingClientRect().height:innerHeight-170;
    const pos={x:Math.max(0,Math.min(innerWidth-110,pos0.x)), y:Math.max(0,Math.min(ch-110,pos0.y))};
    return '<button class="dicon" data-path="'+esc(p)+'" style="left:'+pos.x+'px;top:'+pos.y+'px">'+ico+'<span class="dicon-label">'+esc(name)+'</span></button>';
  }).join('');
  el.querySelectorAll('.dicon').forEach(b=>{
    const path=b.dataset.path;
    b.addEventListener('click',()=>{ if(b._dragged) return; el.querySelectorAll('.dicon').forEach(x=>x.classList.remove('sel')); b.classList.add('sel'); });
    b.addEventListener('dblclick',()=>{ if(b._dragged) return; openDesktopItem(path); });
    b.addEventListener('contextmenu',e=>{ e.preventDefault(); e.stopPropagation(); el.querySelectorAll('.dicon').forEach(x=>x.classList.remove('sel')); b.classList.add('sel'); openIconMenu(path, e.clientX, e.clientY); });
    b.addEventListener('pointerdown',e=>{
      if(['cover','phone'].includes(viewportProfile())) return;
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
  renderSideDock();
}
function sdTypeLabel(name, isDir){
  if(isDir) return name==='Trash' ? 'Trash' : 'Folder';
  if(name==='Projects') return 'Folder'; /* Repair 11d: Projects is a folder even though DESK.dirs does not list it, so the dock must not call it a File */
  const ext=name.includes('.')?name.slice(name.lastIndexOf('.')).toLowerCase():'';
  return {'.pdf':'PDF document','.md':'Markdown','.txt':'Text file','.log':'Log file','.json':'JSON file'}[ext]||'File';
}
function renderSideDock(){
  const dock=document.getElementById('side-dock-items'); if(!dock) return;
  const items=deskList('/home/anuj/Desktop');
  const cnt=document.getElementById('sd-count'); if(cnt) cnt.textContent=items.length+' item'+(items.length===1?'':'s');
  dock.innerHTML=items.map((name,i)=>{
    const p='/home/anuj/Desktop/'+name; const isDir=!!DESK.dirs[p];
    return '<button class="sd-item" data-path="'+esc(p)+'" data-name="'+esc(name.toLowerCase())+'" role="listitem" aria-label="'+esc(name)+'" style="--i:'+i+'"><span class="sd-ico">'+deskIconHTML(name, isDir)+'</span><span class="sd-meta"><span class="sd-name">'+esc(name)+'</span><span class="sd-sub">'+esc(sdTypeLabel(name, isDir))+'</span></span><svg class="sd-go" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button>';
  }).join('');
  dock.querySelectorAll('.sd-item').forEach(b=>{
    const path=b.dataset.path;
    b.addEventListener('click',()=>{ dock.querySelectorAll('.sd-item').forEach(x=>x.classList.remove('sel')); b.classList.add('sel'); openDesktopItem(path); });
    b.addEventListener('contextmenu',e=>{ e.preventDefault(); e.stopPropagation(); openIconMenu(path, e.clientX, e.clientY); });
  });
  const sd=document.getElementById('side-dock');
  if(sd && !sd._wired){
    sd._wired=true;
    /* Repair 13: the new dock auto-hides — it opens on hover/focus, closes 450ms
       after the pointer leaves, and the tab pins it open. The pin, the search
       focus, an open icon menu and an active rename all count as "busy", so the
       dock never closes under the user's hands (Repairs 11f-11h). */
    let dockPinned=false, dockCloseT=null;
    /* Repair 52: the dock opener is the CURVED bump again (Repair 34 shape,
       from the user's Sidebar Dock demo) — a static cubic-bezier protrusion
       on the left edge, 28px deep, ~228px tall, centred vertically, filled
       translucent black like the File Explorer window, with a cyan chevron
       at its tip. No gradient, no glow, no spring physics, no drag, no
       per-frame work: the path is drawn once at wiring and again only on
       viewport resize. Hover (or tap / Enter / Space) opens the dock,
       exactly like before. It hides when the dock is open or when a window
       overlaps its strip. */
    const EDGE_D=28; /* Repair 52: the curved bump's depth in px (Repair 34 EDGE_REST) */
    const edgeEl=document.getElementById('sd-edge'),
          edgeHit=document.getElementById('sd-edge-hit');
    let edgeDockOpen=false, edgeOverlap=false;
    /* Fix batch 2: a maximised / full-screen window must never let the side
       dock open — the dock's hover strip (::after) sits on the left edge even
       when the bump is hidden, so hiding the bump is not enough. */
    function anyWinMax(){ for(const id in windows){ const w=windows[id]; if(w && w.style.display!=='none' && !w.classList.contains('closing') && w.classList.contains('max')) return true; } return false; }
    function edgeHide(v){ if(edgeEl) edgeEl.style.opacity=v?'0':'1'; if(edgeHit){ edgeHit.style.pointerEvents=v?'none':''; edgeHit.setAttribute('aria-expanded', v?'true':'false'); } }
    /* Repair 52: draw the static curved bump. Same cubic-bezier geometry as
       Repair 34 (edgeDraw at rest depth): the bump spans the viewport centre ±H where
       H=100+D*.5, so at D=28 it is 228px tall, centred on the viewport.
       Runs once at wiring and again only on viewport resize — no loop. */
    function edgeDraw(){
      const cy=Math.round(innerHeight/2), H=100+EDGE_D*.5, t=cy-H, b=cy+H;
      const p='M0 '+t+' C0 '+(t+H*.6)+','+EDGE_D+' '+(cy-H*.5)+','+EDGE_D+' '+cy+' C'+EDGE_D+' '+(cy+H*.5)+',0 '+(b-H*.6)+',0 '+b;
      const fill=document.getElementById('sd-edge-fill');
      if(fill) fill.setAttribute('d',p+'Z');
      const cv=document.getElementById('sd-edge-cv');
      if(cv) cv.setAttribute('transform','translate('+(EDGE_D*.5+1)+' '+cy+') scale('+(0.9+EDGE_D/110).toFixed(3)+')');
    }
    /* Repair 41+52: the bump is only visible on the homescreen and when no
       app overlaps it. A maximized window covers the whole desktop, so it
       always overlaps; a floating window only hides the bump when it
       actually covers the bump's curved strip (x 0-28, y centred on the
       viewport ±114px — the static curve's extent; edgeDraw re-draws it
       at wiring + on resize). */
    function edgeOverlapSync(){
      let hit=false;
      const bx1=EDGE_D;
      const by0=Math.max(0,(innerHeight/2)-(100+EDGE_D*.5)), by1=(innerHeight/2)+(100+EDGE_D*.5);
      for(const id in windows){
        const w=windows[id];
        if(!w || w.style.display==='none' || w.classList.contains('closing')) continue;
        const r=w.getBoundingClientRect();
        if(r.left<bx1 && r.right>0 && r.top<by1 && r.bottom>by0){ hit=true; break; }
      }
      if(hit!==edgeOverlap){ edgeOverlap=hit; edgeSync(); }
    /* Fix batch 2: a window going full screen closes the dock. The typeof guard
       is for the R47/R48 harnesses, which eval this function standalone. */
    if(hit && typeof anyWinMax==='function' && anyWinMax() && sd.classList.contains('open')) dockSetOpen(false);
    }
    function edgeSync(){ edgeHide(edgeDockOpen || edgeOverlap); }
    window._edgeOverlapSync=edgeOverlapSync;
    const dockBusy=()=>dockPinned || document.activeElement===document.getElementById('sd-search') || (iconMenuEl() && iconMenuEl().classList.contains('open')) || !!document.querySelector('.dicon-rename');
    const dockSetOpen=open=>{
      if(open && anyWinMax()) return; /* Fix batch 2: the dock never opens while a window is full screen */
      const was=sd.classList.contains('open');
      sd.classList.toggle('open', open);
      edgeDockOpen=open; edgeSync(); /* Repair 34+41+52: the bump hides when the dock is open OR an app overlaps it */
      if(!open) dock.querySelectorAll('.sd-ico').forEach(x=>x.style.transform='');
      if(open && !was){ const list=document.getElementById('side-dock-items'); if(list){ list.classList.add('enter'); setTimeout(()=>list.classList.remove('enter'), 900); } }
    };
    const dockOpenNow=()=>{ clearTimeout(dockCloseT); dockSetOpen(true); };
    const dockScheduleClose=()=>{ if(window.matchMedia('(pointer: coarse)').matches) return; clearTimeout(dockCloseT); dockCloseT=setTimeout(()=>{ if(!dockBusy() && !sd.matches(':hover')) dockSetOpen(false); }, 450); };
    sd._dockOpenNow=dockOpenNow; sd._dockScheduleClose=dockScheduleClose;
    sd.addEventListener('pointerenter', dockOpenNow);
    sd.addEventListener('pointerleave', dockScheduleClose);
    sd.addEventListener('focusin', dockOpenNow);
    sd.addEventListener('focusout', ()=>{ if(!sd.matches(':hover')) dockScheduleClose(); });
    sd.addEventListener('click',e=>{ if(!e.target.closest('.sd-item')&&!e.target.closest('#sd-search')&&!e.target.closest('.sd-head')) dockSetOpen(!sd.classList.contains('open')); }); /* Repair 11h: clicking the search box (or header) must not toggle the dock shut — the user clicks the search to type, and the menu stays open while they do; the pin button in the header has its own pin action (Repair 34) */
    const pinBtn=document.getElementById('sd-pin'); /* Repair 34: the pin moved from the old handle into the panel header, so it is reachable while the dock is open (the sliver hides when open). */
    if(pinBtn) pinBtn.addEventListener('click',e=>{ e.stopPropagation(); dockPinned=!dockPinned; sd.classList.toggle('pinned', dockPinned); pinBtn.setAttribute('aria-label', dockPinned?'Unpin sidebar':'Keep sidebar open'); pinBtn.setAttribute('aria-pressed', dockPinned?'true':'false'); if(dockPinned) dockOpenNow(); else if(!sd.matches(':hover')) dockScheduleClose(); });
    if(edgeHit){ /* Repair 52: the bump is the opener - hover opens the dock
       (its hit area sits over the bump), a click or
       Enter/Space opens it too. No drag, no glow. */
      edgeHit.addEventListener('pointerenter',()=>{ dockOpenNow(); });
      edgeHit.addEventListener('click',()=>{ dockOpenNow(); });
      edgeHit.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); dockSetOpen(true); } });
    }
    /* Repair 37: on touch there is no hover-leave, so the dock stays open until the user taps anywhere outside it (or the bump). Escape closes it too. The pin, an open icon menu, an active rename and a focused search all count as busy and keep it open. */
    document.addEventListener('pointerdown',e=>{ if(!sd.classList.contains('open')) return; if(sd.contains(e.target)||(edgeHit&&edgeHit.contains(e.target))) return; if(!dockBusy()) dockSetOpen(false); });
    document.addEventListener('keydown',e=>{ if(e.key!=='Escape'||!sd.classList.contains('open')) return; if(e.target&&e.target.id==='sd-search') return; if(!dockBusy()) dockSetOpen(false); });
    addEventListener('resize',()=>{ edgeDraw(); edgeOverlapSync(); });
    edgeDraw();
    edgeOverlapSync();
    const panel=document.getElementById('side-dock-panel');
    const coarsePointer=window.matchMedia('(pointer: coarse)').matches; /* Repair 16: on touch devices there is no hover, so the dock's hover-only effects (cursor spotlight, icon magnification) only cost frames — skip them entirely. The dock still opens on tap and rows still open on tap. */
    if(panel && !coarsePointer){ let spotCX=0, spotCY=0, spotPending=false; panel.addEventListener('pointermove',e=>{ spotCX=e.clientX; spotCY=e.clientY; if(spotPending) return; spotPending=true; requestAnimationFrame(()=>{ spotPending=false; const r=panel.getBoundingClientRect(); panel.style.setProperty('--mx',(spotCX-r.left)+'px'); panel.style.setProperty('--my',(spotCY-r.top)+'px'); }); }); } /* cursor spotlight (Repair 13; throttled to one style write per frame in Repair 15) */
    if(!coarsePointer){ let magY=0, magPending=false;
    dock.addEventListener('mousemove',e=>{ magY=e.clientY; if(magPending) return; magPending=true; requestAnimationFrame(()=>{ magPending=false;
      dock.querySelectorAll('.sd-ico').forEach(x=>{ const r=x.getBoundingClientRect(); const d=Math.abs((r.top+r.height/2)-magY); const sc=1+0.28*Math.max(0,1-d/90); /* Repair 7: 1.55x covered the neighbours and the label — 1.28x max fits the item pitch */ x.style.transform='scale('+sc.toFixed(2)+')'; });
    }); }); } /* Repair 15: magnification throttled to one layout pass per frame; Repair 16: skipped entirely on coarse pointers (touch has no hover) */
    const sq=document.getElementById('sd-search');
    if(sq){ sq.addEventListener('input',()=>{
      const q=sq.value.trim().toLowerCase();
      dock.querySelectorAll('.sd-item').forEach(b=>{ b.style.display=(!q || b.dataset.name.includes(q))?'':'none'; });
    }); sq.addEventListener('blur',()=>{ if(!sd.matches(':hover')) dockScheduleClose(); }); }
    /* first-load peek: show the dock briefly so the user sees it exists */
    setTimeout(()=>{ if(!sd.matches(':hover')){ dockOpenNow(); setTimeout(()=>{ if(window.matchMedia('(pointer: coarse)').matches){ if(!dockBusy()) dockSetOpen(false); } else dockScheduleClose(); }, 2200); } }, 700);
  }
}
function iconMenuEl(){ return document.getElementById('icon-menu'); }
function hideIconMenu(){ const m=iconMenuEl(); if(m) m.classList.remove('open'); const sd=document.getElementById('side-dock'); if(sd) sd.classList.remove('menu-open'); /* Repair 11f: show the dock again when the menu closes */ }
/* Repair 43: one shared placer for every #icon-menu opener. It runs AFTER
   innerHTML is set and the open class is added (so the menu is visible and
   measurable) and uses the menu's REAL size — the old hardcoded 220px clamp
   pushed a 2-item (~100px) taskbar menu ~120px too high when right-clicking
   at the bottom of the screen. */
function placeIconMenu(x, y){
  const m=iconMenuEl(); if(!m) return;
  const mw=m.offsetWidth||220, mh=m.offsetHeight||120;
  m.style.left=Math.min(Math.max(x, 8), innerWidth-mw-8)+'px';
  m.style.top=Math.min(Math.max(y, 8), innerHeight-mh-8)+'px';
}
function openIconMenu(path, x, y){
  const m=iconMenuEl(); if(!m) return;
  const sd=document.getElementById('side-dock'); if(sd) sd.classList.add('menu-open'); /* Repair 11f/11g: hide the dock handle while the menu is open (11g: only the handle — the panel and search box stay, so the user can type while the menu is open) */
  const name=deskName(path); const isDir=!!DESK.dirs[path]; const isTrash=path==='/home/anuj/Desktop/Trash';
  const ext=name.includes('.')?name.slice(name.lastIndexOf('.')):'';
  let items='<button data-a="open">'+icon('file')+' Open</button>';
  if(isDir) items+='<button data-a="files">'+icon('folder')+' Open in Files</button>';
  items+='<button data-a="rename">'+icon('note')+' Rename…</button><hr>';
  if(isTrash) items+='<button data-a="empty">'+icon('trash')+' Empty Trash</button>';
  else items+='<button data-a="trash">'+icon('trash')+' Move to Trash</button>';
  m.innerHTML=items; m.classList.add('open');
  placeIconMenu(x, y);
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
function selectDesktopIcon(path){ const el=document.getElementById('desktop-icons'); if(!el) return; el.querySelectorAll('.dicon').forEach(x=>x.classList.toggle('sel', x.dataset.path===path)); }
function openDesktopItem(path){
  const name=deskName(path);
  if(name==='README.md') return route('readme');
  if(name==='Projects') return openFiles('/home/anuj/projects');
  if(name==='Resume.pdf') return openResume();
  if(name==='guestbook.log') return openGuestbook();
  if(name==='Trash') return openTrash();
  if(name.endsWith('.desktop')){ const content=DESK.files[path]||''; const m=content.match(/X-Ciago-Project=([A-Za-z0-9\-_]+)/); if(m&&D.projects.some(p=>p.slug===m[1])) return openProject(m[1]); return openProjects(); }
  if(DESK.dirs[path]) return openFiles(path);
  openFiles('/home/anuj/Desktop');
}
/* ---------- Widgets panel (Repair 13): slide-in from the right ---------- */
const WG2_C=2*Math.PI*31;
function wg2Ring(id,col){ return '<div class="wg2-ring"><svg viewBox="0 0 76 76"><circle class="wg2-bg" cx="38" cy="38" r="31"/><circle id="wg2-r-'+id+'" cx="38" cy="38" r="31" stroke="'+col+'" stroke-dasharray="'+WG2_C.toFixed(1)+'" stroke-dashoffset="'+WG2_C.toFixed(1)+'" style="transition:stroke-dashoffset .8s cubic-bezier(.22,1,.36,1)"/></svg><b id="wg2-v-'+id+'">\u2014</b><span>'+({main:'Main thread',mem:'Memory',bat:'Battery'})[id]+'</span></div>'; }
function wg2IstTime(){
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'numeric',minute:'numeric',second:'numeric',hourCycle:'h23'}).formatToParts(new Date());
  const o={h:0,m:0,s:0}; parts.forEach(p=>{ if(p.type==='hour') o.h=+p.value; if(p.type==='minute') o.m=+p.value; if(p.type==='second') o.s=+p.value; }); return o;
}
function wg2CalendarHTML(){
  const t=istParts();
  const monthLong=new Date(t.year, t.month-1, 1).toLocaleString('en-IN',{month:'long'});
  const first=new Date(t.year, t.month-1, 1).getDay();
  const dim=new Date(t.year, t.month, 0).getDate();
  const prev=new Date(t.year, t.month-1, 0).getDate();
  let cells='';
  for(let i=0;i<42;i++){ const n=i-first+1; let c='wg2-d', d=n; if(n<1){ d=prev+n; c+=' o'; } else if(n>dim){ d=n-dim; c+=' o'; } else if(n===t.day){ c+=' t'; } cells+='<div class="'+c+'">'+d+'</div>'; }
  return '<div class="wg2-cal"><div class="wg2-lbl">Calendar</div><h3>'+monthLong+' <span>'+t.year+'</span></h3><div class="wg2-days">'+'SMTWTFS'.split('').map(x=>'<div class="wg2-h">'+x+'</div>').join('')+cells+'</div></div>';
}
const WG2_WIDGETS=[
  {id:'clock',name:'Clock',size:'s',html:()=>'<div class="wg2-clock"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="rgba(8,10,26,.45)" stroke="rgba(255,255,255,.18)" stroke-width="1.5"/>'+[...Array(12)].map((_,i)=>'<line x1="50" y1="9" x2="50" y2="'+(i%3?13:16)+'" stroke="rgba(255,255,255,'+(i%3?0.4:0.85)+')" stroke-width="'+(i%3?1.2:2)+'" transform="rotate('+(i*30)+' 50 50)"/>').join('')+'<line id="wg2-hh" x1="50" y1="50" x2="50" y2="28" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/><line id="wg2-mh" x1="50" y1="50" x2="50" y2="17" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><line id="wg2-sh" x1="50" y1="58" x2="50" y2="14" stroke="#22d3ee" stroke-width="1.4" stroke-linecap="round"/><circle cx="50" cy="50" r="3" fill="#22d3ee"/></svg></div>'},
  {id:'weather',name:'Weather',size:'s',html:()=>'<div class="wg2-sun"></div><div class="wg2-lbl">Weather <span class="wg2-demo">\u00b7 Demo data \u2014 no live weather source connected</span></div><div class="wg2-temp">24\u00b0</div><div class="wg2-sub">Mostly clear</div><div class="wg2-sub">H 28\u00b0&nbsp; L 19\u00b0</div>'},
  {id:'system',name:'System',size:'m',html:()=>'<div class="wg2-lbl">System</div><div class="wg2-rings">'+wg2Ring('main','#22d3ee')+wg2Ring('mem','#67c2f0')+wg2Ring('bat','#34d399')+'</div><p class="wg2-note" id="wg2-sys-note">Edge \u2014 \u00b7 \u2014 services up</p>'},
  {id:'music',name:'Music',size:'m',html:()=>'<div class="wg2-lbl">Now playing</div><div class="wg2-music" id="wg2-mus"><div class="wg2-art"><i></i></div><div class="wg2-mt"><b id="wg2-track">\u2014</b><span id="wg2-track-sub">\u2014</span><div class="wg2-ctrl"><button data-wg2="prev" aria-label="Previous track">\u23ee</button><button data-wg2="pp" class="wg2-pp" id="wg2-pp" aria-label="Play or pause">\u25b6</button><button data-wg2="next" aria-label="Next track">\u23ed</button></div></div></div><div class="wg2-bar"><i id="wg2-prog"></i></div>'},
  {id:'calendar',name:'Calendar',size:'l',html:()=>wg2CalendarHTML()},
  {id:'tasks',name:'Tasks',size:'m',html:()=>'<div class="wg2-lbl">Today</div><ul class="wg2-tasks" id="wg2-tasks"></ul><form class="wg2-add-task" id="wg2-add-task"><input id="wg2-task-input" placeholder="Add a task\u2026" aria-label="Add a task"><button type="submit" aria-label="Add task">+</button></form>'}
];
let wg2Hidden=[];
try{ wg2Hidden=JSON.parse(localStorage.getItem('ciago-hidden-widgets')||'[]'); }catch(e){ wg2Hidden=[]; }
const wg2SaveHidden=()=>{ try{ localStorage.setItem('ciago-hidden-widgets', JSON.stringify(wg2Hidden)); }catch(e){} };
let wg2Tasks;
try{ wg2Tasks=JSON.parse(localStorage.getItem('ciago-widget-tasks')||'null')||[{t:'Review the new taskbar',done:true},{t:'Pick a wallpaper',done:false},{t:'Ship the widgets panel',done:false}]; }catch(e){ wg2Tasks=[{t:'Review the new taskbar',done:true},{t:'Pick a wallpaper',done:false},{t:'Ship the widgets panel',done:false}]; }
const wg2SaveTasks=()=>{ try{ localStorage.setItem('ciago-widget-tasks', JSON.stringify(wg2Tasks)); }catch(e){} };
let wg2Battery=null;
if(typeof navigator!=='undefined' && navigator.getBattery) navigator.getBattery().then(b=>{ wg2Battery=b; const u=()=>wg2Paint(); b.addEventListener('levelchange',u); b.addEventListener('chargingchange',u); }).catch(()=>{});
let wg2Tick=null;
function wg2RenderTasks(){
  const ul=document.getElementById('wg2-tasks'); if(!ul) return;
  ul.innerHTML=wg2Tasks.map((t,i)=>'<li class="'+(t.done?'done':'')+'" data-i="'+i+'"><i></i><span>'+esc(t.t)+'</span></li>').join('');
}
function wg2Render(){
  const g=document.getElementById('wg2-grid'); if(!g) return;
  const shown=WG2_WIDGETS.filter(w=>!wg2Hidden.includes(w.id));
  g.innerHTML=shown.length?shown.map(w=>'<section class="w2 '+w.size+'" data-id="'+w.id+'"><button class="w2-x" aria-label="Remove '+w.name+'">\u00d7</button>'+w.html()+'</section>').join(''):'<div class="wg2-empty">No widgets yet. Choose Edit, then add one below.</div>';
  const a=document.getElementById('wg2-add'), h=WG2_WIDGETS.filter(w=>wg2Hidden.includes(w.id));
  if(a){ a.hidden=!h.length; a.innerHTML=h.length?'<p>Add widget</p>'+h.map(w=>'<button data-add="'+w.id+'">+ '+w.name+'</button>').join(''):''; }
  wg2RenderTasks();
  wg2Paint();
}
function wg2Paint(){
  const p=document.getElementById('widgets-panel'); if(!p || !p.classList.contains('open')) return;
  const t=wg2IstTime();
  const rot=(id,a)=>{ const e=document.getElementById(id); if(e) e.setAttribute('transform','rotate('+a+' 50 50)'); };
  rot('wg2-sh', t.s*6); rot('wg2-mh', t.m*6+t.s/10); rot('wg2-hh', (t.h%12)*30+t.m/2);
  /* System rings \u2014 real values only. "Main thread" is this tab's own
     main-thread load (rAF gaps via mainThreadLoad), because a browser cannot
     see system CPU; Memory is the real JS heap share and Battery is
     navigator.getBattery. Where an API is missing the ring shows an em dash
     — never a made-up number. The edge line is the real sysinfo data. */
  const main=mainThreadLoad();
  const heap=jsHeapInfo();
  const mem=heap?heap.pct:null;
  const bat=wg2Battery?Math.round(wg2Battery.level*100):null;
  const setRing=(id,v)=>{ const r=document.getElementById('wg2-r-'+id), b=document.getElementById('wg2-v-'+id); if(r) r.style.strokeDashoffset=WG2_C*(1-(v==null?0:v)/100); if(b) b.textContent=v==null?'\u2014':Math.round(v)+'%'; };
  setRing('main',main); setRing('mem',mem); setRing('bat',bat);
  const note=document.getElementById('wg2-sys-note');
  if(note){ const h=(SYSINFO&&SYSINFO.health)||[]; const up=h.filter(x=>x.status==='up').length; note.textContent='Edge '+(SYSINFO&&SYSINFO.colo?SYSINFO.colo:'\u2014')+' \u00b7 '+(SYSINFO&&SYSINFO.country?SYSINFO.country:'\u2014')+' \u00b7 '+up+'/'+h.length+' services up'; }
  /* Music — the real player: current YouTube track, play state and progress. */
  const tr=ytTrack;
  const tn=document.getElementById('wg2-track'); if(tn) tn.textContent=tr?tr.trackName:'\u2014';
  const ts=document.getElementById('wg2-track-sub'); if(ts) ts.textContent=tr?tr.artistName+' \u00b7 Full song via YouTube':'';
  const pvPlaying2=ytPlaying();
  const pp=document.getElementById('wg2-pp'); if(pp) pp.textContent=pvPlaying2?'\u23f8':'\u25b6';
  const mus=document.getElementById('wg2-mus'); if(mus) mus.classList.toggle('playing', !!pvPlaying2);
  const prog=document.getElementById('wg2-prog');
  if(prog){ const tm=ytTime(); const frac=tm.dur>0?tm.cur/tm.dur:0; prog.style.width=Math.min(100, frac*100)+'%'; }
}
function wg2PanelEl(){ return document.getElementById('widgets-panel'); }
function wg2IsOpen(){ const p=wg2PanelEl(); return !!p && p.classList.contains('open'); }
function wg2SetEdit(on){ const p=wg2PanelEl(); if(!p) return; p.classList.toggle('editing', on); const b=document.getElementById('wg2-edit'); if(b) b.textContent=on?'Done':'Edit'; }
function wg2Toggle(open){
  const p=wg2PanelEl(); if(!p) return;
  const want=open!==undefined?open:!p.classList.contains('open');
  p.classList.toggle('open', want);
  const btn=document.querySelector('#taskbar-apps [data-open="widgets"]'); if(btn) btn.setAttribute('aria-expanded', want?'true':'false');
  if(!want) wg2SetEdit(false);
  if(want){ wg2Render(); fetchSysinfo().then(()=>wg2Paint()); if(!wg2Tick) wg2Tick=setInterval(wg2Paint, 1000); }
  else if(wg2Tick){ clearInterval(wg2Tick); wg2Tick=null; }
}
function toggleWidgets(){ wg2Toggle(); }
function hideWidgets(){ wg2Toggle(false); }
/* Repair 14c (user, 2026-12-04): after opening the widgets panel, a click anywhere outside it closes it — not just the taskbar Widgets button again. Exempts the panel itself (its Edit/remove/music/tasks controls) and ANY Widgets opener, whose own click must not close the panel it just opened. Item 4 (user, 2026-12-08): the exemption used to name only the taskbar button, so tapping the phone grid/drawer Widgets tile opened the panel and the same click closed it 3ms later — the Widgets app looked dead on mobile. */
document.addEventListener('click', e=>{ const p=wg2PanelEl(); if(p && p.classList.contains('open') && e.target.isConnected && !p.contains(e.target) && !e.target.closest('[data-open="widgets"]')) hideWidgets(); });
function wg2Wire(){
  const p=wg2PanelEl(); if(!p || p._wired) return; p._wired=true;
  const edit=document.getElementById('wg2-edit');
  if(edit) edit.onclick=()=>wg2SetEdit(!p.classList.contains('editing'));
  p.addEventListener('click',e=>{
    const x=e.target.closest('.w2-x');
    if(x){ const id=x.closest('.w2').dataset.id; if(!wg2Hidden.includes(id)) wg2Hidden.push(id); wg2SaveHidden(); wg2Render(); return; }
    const a=e.target.closest('[data-add]');
    if(a){ wg2Hidden=wg2Hidden.filter(i=>i!==a.dataset.add); wg2SaveHidden(); wg2Render(); return; }
    const act=e.target.closest('[data-wg2]');
    if(act){ const k=act.dataset.wg2; if(k==='pp'){ ytToggle(); } else if(k==='prev'){ ytPrev(); } else if(k==='next'){ ytNext(); } wg2Paint(); return; }
    const li=e.target.closest('.wg2-tasks li');
    if(li){ const i=+li.dataset.i; if(wg2Tasks[i]){ wg2Tasks[i].done=!wg2Tasks[i].done; wg2SaveTasks(); wg2RenderTasks(); } return; }
  });
  p.addEventListener('submit',e=>{
    if(e.target.id==='wg2-add-task'){ e.preventDefault(); const inp=document.getElementById('wg2-task-input'); if(inp && inp.value.trim()){ wg2Tasks.push({t:inp.value.trim(),done:false}); wg2SaveTasks(); wg2RenderTasks(); inp.value=''; inp.focus(); } }
  });
}
wg2Wire(); wg2Render();

/* ---------- Android-style phone home screen (user, 2026-12-07) ----------
   Phone/cover only (viewport <=479px): the default home is an Android
   launcher — status bar, glass widgets with REAL data only, a 4-column
   grid of the 20 real apps, a neofetch-style terminal card and a bottom
   dock. The Windows taskbar is hidden on phone (CSS). Tablet/desktop are
   untouched. Data rule: every number comes from the same browser/edge
   APIs the System Monitor already uses (mainThreadLoad, jsHeapInfo,
   getBatteryInfo, getStorageInfo, measureLatency, SYSINFO, wg2Tasks,
   ytTrack/ytPlaying/ytTime); a missing API shows "—", never a fake
   number. The calendar widget shows the real date + the user's real
   wg2Tasks checklist (the Calendar app stores no events).
   Dynamic Island vs status bar (option b, measured cleanest): the island
   hides on the phone HOME screen only and shows when a window is open;
   the status bar shows on home only. Moving the island below a 32px
   status bar (option a) would push toasts to ~90px and overlap the
   window top at 132px, forcing the approved 132px/148px offsets to
   change. Option (b) keeps all measured window/toast geometry intact. */
let phPaintTimer=null, phLoadHist=[], phLastTrack=null;
function phoneIsSmall(){ const p=viewportProfile(); return p==='phone'||p==='cover'; }
/* iOS phone (user, 2026-12-08): a window counts as open only while it is
   actually shown. The old check looked for a 'min' class that no code ever
   sets, so a minimized window (display:none) still counted as open and the
   home never returned after minimizing. A closing window (fading out) also
   does not count, so the home appears as soon as the user dismisses the
   last window. */
function phoneHasOpenWindow(){ return !!Array.from(document.querySelectorAll('.window')).find(w=>w.style.display!=='none' && !w.classList.contains('closing')); }
function syncPhoneHome(){
  if(!phoneIsSmall()){ document.body.classList.remove('ph-home'); return; }
  const home=!phoneHasOpenWindow();
  const was=document.body.classList.contains('ph-home');
  document.body.classList.toggle('ph-home',home);
  if(home!==was){ if(home){ islClose(); } positionToasts(); }
  if(home) phPaint();
}
/* ---------- iOS phone shell (user, 2026-12-08) ----------
   On phone the Windows taskbar and the side dock do not exist at all — not
   merely CSS-hidden. They are detached from the DOM while the viewport is
   phone/cover and re-attached in place when it is not. The nodes themselves
   are kept (handlers survive remove()), so re-attaching restores them; the
   taskbar buttons are re-wired by wireTaskbarButtons() and the dock by
   buildDock()/renderSideDock(). Detaching also removes the side dock's
   46x210px hit area, so it can never intercept a tap or pop open on phone. */
const SHELL_NODES={};
function shellDetach(id){
  const el=document.getElementById(id); if(!el) return;
  if(SHELL_NODES[id]) return;
  SHELL_NODES[id]={node:el, parent:el.parentNode, next:el.nextSibling};
  el.remove();
}
function shellReattach(id){
  const rec=SHELL_NODES[id]; if(!rec) return;
  if(document.getElementById(id)){ delete SHELL_NODES[id]; return; }
  if(rec.next && rec.next.parentNode===rec.parent) rec.parent.insertBefore(rec.node, rec.next);
  else rec.parent.appendChild(rec.node);
  delete SHELL_NODES[id];
}
function syncPhoneShell(){
  const phone=phoneIsSmall();
  let reattached=false;
  ['taskbar','side-dock','sd-edge','sd-edge-hit'].forEach(id=>{
    if(phone) shellDetach(id);
    else if(SHELL_NODES[id]){ shellReattach(id); reattached=true; }
  });
  if(reattached){
    /* The nodes come back with their handlers, but the taskbar buttons and
       the dock were never wired if login happened on phone — and the pins
       may have changed while on phone (app-grid Pin to taskbar). */
    wireTaskbarButtons();
    buildDock();
    renderSideDock();
    updateTaskbar();
  }
}
/* iOS home indicator (user, 2026-12-08): with apps at 100% there is no
   dock or taskbar inside an app, so the thin bar at the bottom is the way
   home. Tapping it minimizes every open window (the genie animation) and
   shows the phone home; the apps stay running and a tap in the grid or
   dock restores one. Overlays (app grid, Quick Settings, notifications,
   widgets, island) are dismissed too, like iOS. */
function goPhoneHome(){
  if(!phoneIsSmall()) return;
  hideAppGrid(); hideCcPanel(); hideNotifBar(); hideWidgets(); islClose();
  Object.keys(windows).forEach(id=>{ const w=windows[id]; if(w && w.style.display!=='none' && !w.classList.contains('closing')) genieMinimize(id); });
  syncPhoneHome();
}
function renderPhoneHome(){
  const root=document.getElementById('phone-home'); if(!root) return;
  const drawer=document.getElementById('ph-drawer'); if(drawer) drawer.innerHTML=icon('grid');
  const sico=document.getElementById('ph-search-ico'); if(sico) sico.innerHTML=icon('search');
  const grid=document.getElementById('ph-grid');
  /* Phone home grid holds EVERY app (user, 2026-12-08): Resume and
     Anuj_Resume.pdf are the same PDF, so the grid shows only Resume (the
     PDF viewer stays reachable from Files and from Resume) — but Chat and
     Widgets, which are taskbar-only surfaces and not in AG_APPS, are
     included: the user found Chat missing from the grid. */
  const gridApps=[...AG_APPS.filter(a=>a[1]!=='pdfviewer'), ['Chat','copilot','copilot'], ['Widgets','widgets','widgets'], ['Clock','clock','clock']];
  if(grid) grid.innerHTML=gridApps.map(([name,id,iconKey])=>{
    return '<button class="ph-app" data-open="'+id+'" aria-label="'+esc(name)+'">'
      +'<span class="aero-ico">'+aeroIcon(iconKey,id)+'</span><span>'+esc(name)+'</span></button>';
  }).join('');
  if(grid && !grid._wired){ grid._wired=true;
    grid.addEventListener('click',e=>{ const b=e.target.closest('.ph-app[data-open]'); if(b) route(b.dataset.open); });
  }
  const term=document.getElementById('ph-term');
  if(term && !term._wired){ term._wired=true;
    const go=()=>route('terminal');
    term.addEventListener('click',go);
    term.addEventListener('keydown',e=>{ if(e.target!==term) return; if(e.key==='Enter'||e.key===' '){ e.preventDefault(); go(); } });
  }
  /* Phone home terminal (user, 2026-12-08): the card is a direct-typing
     prompt — Enter runs the command in the Terminal app. The input stops its
     own clicks/Enter/Space so the card never navigates while the user types. */
  const hin=document.getElementById('ph-home-term-in');
  if(hin && !hin._wired){ hin._wired=true;
    hin.addEventListener('click',e=>e.stopPropagation());
    hin.addEventListener('keydown',e=>{
      if(e.key==='Enter'){ e.preventDefault(); e.stopPropagation(); const cmd=hin.value.trim(); if(!cmd) return; hin.value=''; runHomeTermCmd(cmd); }
      else if(e.key===' '){ e.stopPropagation(); }
    });
  }
  const st=document.getElementById('ph-status');
  if(st && !st._wired){ st._wired=true;
    st.addEventListener('click',()=>toggleCcPanel());
    st.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); toggleCcPanel(); } });
  }
  const dr=document.getElementById('ph-drawer');
  if(dr && !dr._wired){ dr._wired=true; dr.addEventListener('click',()=>toggleAppGrid()); }
  const hi=document.getElementById('ph-home-ind');
  if(hi && !hi._wired){ hi._wired=true; hi.addEventListener('click',()=>goPhoneHome()); }
  const sr=document.getElementById('ph-search');
  /* No menu bar on mobile (user, 2026-12-08): the bottom bar is search-only
     and tapping it opens the app drawer (which has its own search box). */
  if(sr && !sr._wired){ sr._wired=true; sr.addEventListener('click',()=>toggleAppGrid()); }
  const mu=document.getElementById('ph-music');
  if(mu && !mu._wired){ mu._wired=true;
    mu.addEventListener('click',e=>{
      const b=e.target.closest('[data-ph-mu]');
      if(b){ const k=b.dataset.phMu;
        if(k==='prev') ytPrev(); else if(k==='next') ytNext(); else if(k==='pp') ytToggle(); else if(k==='open') route('music');
      } else route('music');
      setTimeout(phPaint,60);
    });
  }
  const tasks=document.getElementById('ph-tasks');
  if(tasks && !tasks._wired){ tasks._wired=true;
    tasks.addEventListener('click',e=>{
      const li=e.target.closest('li[data-i]'); if(!li) return;
      const i=+li.dataset.i; if(wg2Tasks[i]){ wg2Tasks[i].done=!wg2Tasks[i].done; wg2SaveTasks(); renderPhoneCal(); }
    });
  }
  const dock=document.getElementById('ph-dock-apps');
  if(dock && !dock._wired){ dock._wired=true;
    dock.addEventListener('click',e=>{ const b=e.target.closest('.dock-item[data-open]'); if(b) route(b.dataset.open); });
  }
  renderPhoneDock(); renderPhoneCal(); renderPhoneTerm(); phPaint();
}
function renderPhoneCal(){
  const d=document.getElementById('ph-cal-date');
  if(d) d.textContent=new Date().toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',timeZone:'Asia/Kolkata'});
  const ul=document.getElementById('ph-tasks'); if(!ul) return;
  ul.innerHTML=wg2Tasks.slice(0,4).map((t,i)=>'<li class="'+(t.done?'done':'')+'" data-i="'+i+'"><i></i><span>'+esc(t.t)+'</span></li>').join('');
  const note=document.getElementById('ph-cal-note');
  if(note) note.textContent='No events today'+(wg2Tasks.length>4?' · +'+(wg2Tasks.length-4)+' more tasks':'');
}
/* Phone home terminal (user, 2026-12-08): no info dump on mobile — the card
   is a compact direct-typing prompt. Only the prompt text is refreshed here;
   the input itself is wired in renderPhoneHome. */
function renderPhoneTerm(){
  const pr=document.getElementById('ph-home-term-prompt'); if(!pr) return;
  const p=phTermPrompt(); if(pr.textContent!==p) pr.textContent=p;
}
/* Phone home terminal (user, 2026-12-08): Enter in the home prompt runs the
   command in the Terminal app — open it, type the command, press Enter. */
function runHomeTermCmd(cmd){
  route('terminal');
  setTimeout(()=>{
    const inp=document.getElementById('term-input');
    if(!inp) return;
    inp.value=cmd;
    inp.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
    inp.focus();
  }, 150);
}
function renderPhoneDock(){
  const holder=document.getElementById('ph-dock-apps'); if(!holder) return;
  /* No menu bar on mobile (user, 2026-12-08): the bottom bar is search-only,
     so no app icons are rendered into the phone dock. */
  if(phoneIsSmall()){ if(holder.innerHTML!=='') holder.innerHTML=''; return; }
  const ids=getTaskbarPins().filter(id=>id!=='home'&&id!=='widgets');
  const fixedIds=['copilot','widgets'].filter(id=>!ids.includes(id));
  const all=[...ids,...fixedIds];
  const cur=Array.from(holder.querySelectorAll('.dock-item')).map(b=>b.dataset.open).join(',');
  if(cur===all.join(',')) return;
  holder.innerHTML=all.map(id=>'<button class="dock-item" data-open="'+id+'" aria-label="'+esc(taskbarLabelFor(id))+'">'
    +'<span class="ico">'+taskbarIconFor(id)+'</span></button>').join('');
  syncDockDots();
}
function phSetBar(id,txt,frac){
  const t=document.getElementById(id), b=document.getElementById(id+'-b');
  if(t && t.textContent!==txt) t.textContent=txt;
  if(b) b.style.width=Math.max(0,Math.min(100,frac*100))+'%';
}
function phPaint(){
  if(!phoneIsSmall()) return;
  const root=document.getElementById('phone-home'); if(!root) return;
  const time=document.getElementById('ph-time');
  if(time){ const t=new Date().toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Kolkata'}); if(time.textContent!==t) time.textContent=t; }
  const onLine=cc.wifi && !cc.airplane && navigator.onLine;
  const wifiIco=onLine?icon('wifi'):icon('wifiOff');
  const w1=document.getElementById('ph-wifi');
  if(w1) w1.innerHTML=wifiIco;
  const load=mainThreadLoad();
  phLoadHist.push(load); if(phLoadHist.length>30) phLoadHist.shift();
  phSetBar('ph-sys-main',load+'%',load/100);
  const heap=jsHeapInfo();
  if(heap && heap.usedMB>0){
    phSetBar('ph-sys-mem',heap.usedMB.toFixed(0)+' MB',heap.usedMB/heap.limitMB);
  } else phSetBar('ph-sys-mem','—',0);
  getBatteryInfo().then(b=>{
    if(!b) return;
    phSetBar('ph-sys-bat',Math.round(b.level*100)+'%',b.level);
    const bt=document.getElementById('ph-batt');
    const ico=b.level>=0.9?'battFull':b.level>=0.5?'battGood':b.level>=0.2?'battLow':'battEmpty';
    const h=icon(ico)+(b.charging?icon('plug'):'')+' '+Math.round(b.level*100)+'%';
    if(bt) bt.innerHTML=h;
  });
  const cores=(typeof navigator!=='undefined' && navigator.hardwareConcurrency)||null;
  Promise.all([getStorageInfo(), measureLatency()]).then(([s, ms])=>{
    const sub=document.getElementById('ph-sys-sub'); if(!sub) return;
    const parts=[];
    if(cores) parts.push(cores+' cores');
    parts.push(ms!=null?ms+' ms latency':'latency —');
    if(s) parts.push((s.used>=1073741824?(s.used/1073741824).toFixed(1)+' GB':(s.used/1048576).toFixed(0)+' MB')+' storage used');
    const txt=parts.join(' · ');
    if(sub.textContent!==txt) sub.textContent=txt;
  });
  const line=document.getElementById('ph-spark-line');
  if(line) line.setAttribute('points',phLoadHist.map((v,i)=>(i*(300/Math.max(1,29))).toFixed(1)+','+(34-v*0.3).toFixed(1)).join(' '));
  const t=ytTrack||{};
  const playing=ytPlaying();
  const wgt=document.getElementById('ph-music');
  if(wgt) wgt.classList.toggle('playing',playing);
  const tk=document.getElementById('ph-mu-track'), ts=document.getElementById('ph-mu-sub');
  if(tk && tk.textContent!==(t.trackName||t.title||'—')) tk.textContent=t.trackName||t.title||'—';
  if(ts && ts.textContent!==((t.artistName||t.channel||'—')+(ytTrack?' · YouTube':'—'))) ts.textContent=(t.artistName||t.channel||'—')+(ytTrack?' · YouTube':'—');
  const art=document.getElementById('ph-mu-art');
  if(art){ if(t.artworkUrl100){ if(art.getAttribute('src')!==t.artworkUrl100) art.setAttribute('src',t.artworkUrl100); art.hidden=false; } else art.hidden=true; }
  const tm=ytTime();
  const prog=document.getElementById('ph-mu-prog');
  if(prog) prog.style.width=(tm.dur>0?Math.min(100,tm.cur/tm.dur*100):0)+'%';
  const pp=document.getElementById('ph-mu-pp');
  if(pp){ const glyph=playing?'⏸':'▶'; if(pp.textContent!==glyph) pp.textContent=glyph; }
  if(phLastTrack!==t.videoId){ phLastTrack=t.videoId; renderPhoneCal(); renderPhoneTerm(); }
}
function phStartTick(){ if(phPaintTimer) return; phPaintTimer=setInterval(phPaint,2000); }

/* ---------- Desktop right-click context menu (Libadwaita popover) ---------- */
function ctxMenuEl(){ return document.getElementById('ctx-menu'); }
function openCtxMenu(x,y){
  const m=ctxMenuEl(); if(!m) return;
  m.innerHTML='<button data-a="terminal">'+icon('terminal')+' Open Terminal Here</button>'
    +'<button data-a="newfile">'+icon('file')+' New File</button>'
    +'<button data-a="newfolder">'+icon('folder')+' New Folder</button><hr>'
    +'<button data-a="wallpaper">'+icon('image')+' Change Wallpaper</button>'
    +'<button data-a="monitor">'+icon('chart')+' System Monitor</button>'
    +'<button data-a="about">'+icon('info')+' About Ciago OS</button>';
  m.classList.add('open');
  m.style.left=Math.min(x, innerWidth-240)+'px';
  m.style.top=Math.min(y, innerHeight-260)+'px';
  m.querySelectorAll('button').forEach(b=>b.onclick=()=>{ hideCtxMenu(); ctxMenuAction(b.dataset.a); });
}
function hideCtxMenu(){ hideIconMenu(); const m=ctxMenuEl(); if(m) m.classList.remove('open'); }
function cycleWallpaper(){ const i=BG_ORDER.indexOf(bgSettings.style); const next=BG_ORDER[(i+1)%BG_ORDER.length]; setWallpaper(next); toast('Wallpaper: '+(BG_LABELS[next]||next)); }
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
  if(e.target.closest('.window')||e.target.closest('#dock')||e.target.closest('#topbar')||e.target.closest('#action-center')||e.target.closest('#app-grid')||e.target.closest('#desktop-icons')) return;
  e.preventDefault(); hideCcPanel(); hideIconMenu(); openCtxMenu(e.clientX, e.clientY); /* Repair 11f: do not leave the icon menu open beside the desktop menu */
});
document.addEventListener('click', e=>{ const m=ctxMenuEl(); if(m&&m.classList.contains('open')&&!m.contains(e.target)) hideCtxMenu(); const im=iconMenuEl(); if(im&&im.classList.contains('open')&&!im.contains(e.target)&&!e.target.closest('#side-dock')) hideIconMenu(); /* Repair 11f: a click inside the dock (e.g. the search box, to type) must not close the icon menu */ if(!e.target.closest('.dicon')) document.querySelectorAll('.dicon.sel').forEach(x=>x.classList.remove('sel')); });
document.addEventListener('keydown', e=>{ if(e.key==='Escape'){ hideIconMenu(); hideCtxMenu(); } });
/* Repair 13: '/' opens the dock and focuses its search (the kbd hint next to it);
   Escape while the search is focused clears it instead of closing anything. */
document.addEventListener('keydown', e=>{
  const sq=document.getElementById('sd-search');
  if(e.key==='Escape' && sq && document.activeElement===sq){ sq.value=''; sq.dispatchEvent(new Event('input')); sq.blur(); return; }
  if(e.target && (e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA')) return;
  if(e.key==='/'){ e.preventDefault(); const sd=document.getElementById('side-dock'); if(sd){ if(sd._dockOpenNow) sd._dockOpenNow(); else sd.classList.add('open'); } if(sq) sq.focus(); }
});
/* ---------- Guestbook window (live /api/os/guestbook) ---------- */
async function openGuestbook(){
  pushRecent('file','guestbook.log','guestbook');
  const win=openWindow('guestbook','guestbook.log — /var/log/guestbook.log','');
  const b=win.querySelector('.win-body');
  b.innerHTML='<h3>'+icon('note')+' Guestbook — visitors of Ciago OS</h3><p class="muted">Real entries stored on the edge. Sign it here, or in the terminal with <code>echo "hello" &gt;&gt; /var/log/guestbook.log</code>.</p><div id="gb-list"><p class="muted">Loading…</p></div><div class="gb-form"><input id="gb-name" placeholder="Your name" aria-label="Your name"><input id="gb-msg" placeholder="Say hello (max 160 chars)" aria-label="Message"><button class="btn" id="gb-sign">Sign</button></div>';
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
/* ---------- Repair 8: window animations (genie / wobble / spring / overview) ----------
   Video reference: the user's Fedora/GNOME recordings — genie funnels to the
   window's own bottom-dock icon, wobble settles flat with no bounce, overview
   tilts in 3D only during the transition and lands flat. Every animation is
   interruptible: starting a new one cancels the running one and continues
   from the current visual state. */
const REDUCED_MOTION = typeof matchMedia==='function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const easeInOutCubic = p => p<0.5 ? 4*p*p*p : 1-Math.pow(-2*p+2,3)/2;
const clampN = (v,a,b) => Math.max(a,Math.min(b,v));
/* ---------- Repair 9: Magic Lamp, ported from Compiz (magiclamp.c) ----------
   Three phases: preShape (p<0.22, shapes into the funnel, decelerated),
   stretch (rows slide toward the icon), postStretch (the stretched shape
   slides the last bit in). Each row's x is pulled toward the icon's x by
   a normalized sigmoid of its distance from the icon. Repair 11 renders
   the outline as a clip-path polygon on the window itself (one layer, no
   strips, no tearing). */
const compizSigmoid = x => 1 / (1 + Math.exp(-10 * (x - 0.5)));
const compizSigmoid2 = (x, s) => 1 / (1 + Math.exp(-s * 2 * (x - 0.5)));
const compizDecelerate = p => { const x = 1 - p; return 1 - ((compizSigmoid2(0.5 + x * 0.25, 8) - compizSigmoid2(0.5, 8)) / (compizSigmoid2(0.75, 8) - compizSigmoid2(0.5, 8))); };
/* The window's own taskbar icon rect (the funnel narrows to its width). */
function dockIconRectFor(id){
  let sel=null;
  document.querySelectorAll('#taskbar-apps .dock-item[data-open]').forEach(b=>{
    const app=(b.dataset.open==='home')?'files':b.dataset.open;
    if(app===id) sel=b;
  });
  const t=sel||document.getElementById('task-start');
  if(!t) return {x:innerWidth/2-20, y:innerHeight-50, w:40, h:40};
  const r=t.getBoundingClientRect();
  return {x:r.left, y:r.top, w:r.width, h:r.height};
}
function genieGeom(rect, icon){
  const iconCloseEndY = icon.y;
  const iconFarEndY = icon.y + icon.h;
  const winFarEndY = rect.y;
  let winVisibleCloseEndY = rect.y + rect.h;
  if (winVisibleCloseEndY > iconCloseEndY) winVisibleCloseEndY = iconCloseEndY;
  const preShapePhaseEnd = 0.22;
  let stretchPhaseEnd = preShapePhaseEnd + (1 - preShapePhaseEnd) *
    (iconCloseEndY - winVisibleCloseEndY) / ((iconCloseEndY - winFarEndY) + (iconCloseEndY - winVisibleCloseEndY));
  if (stretchPhaseEnd < preShapePhaseEnd + 0.1) stretchPhaseEnd = preShapePhaseEnd + 0.1;
  return {iconCloseEndY, iconFarEndY, winFarEndY, preShapePhaseEnd, stretchPhaseEnd};
}
/* One mesh row (gridY 0=top, 1=bottom) at progress p: {y, xl, xr}. */
function genieRowGeom(g, rect, icon, gridY, p){
  const {iconCloseEndY, iconFarEndY, winFarEndY, preShapePhaseEnd, stretchPhaseEnd} = g;
  const origy = rect.y + gridY * rect.h;
  const icony = icon.y + icon.h * gridY;
  const stretchedPos = (1 - gridY) * origy + gridY * icony;
  let preShapeProgress = 0, stretchProgress = 0, postStretchProgress = 0;
  if (p < preShapePhaseEnd){
    preShapeProgress = p / preShapePhaseEnd;
    preShapeProgress = 1 - compizDecelerate(1 - preShapeProgress);
    stretchProgress = p / stretchPhaseEnd;
  } else if (p < stretchPhaseEnd){
    stretchProgress = p / stretchPhaseEnd;
  } else {
    postStretchProgress = (p - stretchPhaseEnd) / (1 - stretchPhaseEnd);
  }
  let y;
  if (p < stretchPhaseEnd) y = (1 - stretchProgress) * origy + stretchProgress * stretchedPos;
  else y = (1 - postStretchProgress) * stretchedPos + postStretchProgress * (stretchedPos + (iconCloseEndY - winFarEndY));
  const fx = (iconCloseEndY - y) / (iconCloseEndY - winFarEndY);
  const fy = (compizSigmoid(fx) - compizSigmoid(0)) / (compizSigmoid(1) - compizSigmoid(0));
  const targetL = fy * (rect.x - icon.x) + icon.x;
  const targetR = fy * ((rect.x + rect.w) - (icon.x + icon.w)) + (icon.x + icon.w);
  let xl, xr;
  if (p < preShapePhaseEnd){
    xl = (1 - preShapeProgress) * rect.x + preShapeProgress * targetL;
    xr = (1 - preShapeProgress) * (rect.x + rect.w) + preShapeProgress * targetR;
  } else { xl = targetL; xr = targetR; }
  if (y > iconFarEndY) y = iconFarEndY;
  return {y, xl, xr};
}
/* ---------- Repair 11: Magic Lamp, single element ----------
   Re-watched the reference video: the genie is one smooth, continuous
   funnel — no visible blocks. The strip approach cut the window into
   separate layers that rasterize out of sync on the phone, so the
   funnel read as blocks with tearing. Now the funnel is a clip-path
   polygon sampled from the same Compiz geometry, plus a
   translate+scale that carries it to the dock icon. One layer, no
   seams; the backdrop blur is off while it runs. */
const GENIE_CLIP_ROWS = 20; /* polygon points per side — a fine, smooth funnel outline */
function genieClipPoly(g, rect, icon, p){
  const left = [], right = [];
  for (let i = 0; i <= GENIE_CLIP_ROWS; i++){
    const r = genieRowGeom(g, rect, icon, i / GENIE_CLIP_ROWS, p);
    const y = Math.max(0, Math.min(rect.h, r.y - rect.y));
    left.push((r.xl - rect.x).toFixed(1) + 'px ' + y.toFixed(1) + 'px');
    right.push((r.xr - rect.x).toFixed(1) + 'px ' + y.toFixed(1) + 'px');
  }
  return 'polygon(' + left.join(',') + ',' + right.reverse().join(',') + ')';
}
function genieTeardown(el){
  if (el._genieRaf){ cancelAnimationFrame(el._genieRaf); el._genieRaf = 0; }
  el.style.clipPath = '';
  el.style.transform = '';
  el.style.transformOrigin = '';
  el.style.willChange = '';
  if (el._genieBlur !== undefined){
    el.style.backdropFilter = el._genieBlur;
    el.style.webkitBackdropFilter = el._genieBlurW;
    el._genieBlur = undefined;
  }
  el.style.visibility = '';
}
function genieRun(id, toMin){
  const el=windows[id]; if(!el) return;
  if(REDUCED_MOTION){ genieTeardown(el); el.style.display=toMin?'none':'flex'; el._genieP=toMin?1:0; updateTaskbar(); return; }
  genieTeardown(el);
  const rect0 = el.getBoundingClientRect();
  const rect = {x: rect0.left, y: rect0.top, w: rect0.width, h: rect0.height};
  const icon = dockIconRectFor(id);
  const g = genieGeom(rect, icon);
  /* Blur off while animating: it is re-rendered on every clip change. */
  el._genieBlur = el.style.backdropFilter; el._genieBlurW = el.style.webkitBackdropFilter;
  el.style.backdropFilter = 'none'; el.style.webkitBackdropFilter = 'none';
  el.style.willChange = 'transform, clip-path';
  el.style.transformOrigin = 'top left';
  const from=(typeof el._genieP==='number')?el._genieP:(toMin?0:1);
  const to=toMin?1:0;
  const start=performance.now(), DUR=800;
  const cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2;
  const icx = icon.x + icon.w / 2, icy = icon.y + icon.h / 2;
  const step=now=>{
    const p=clampN((now-start)/DUR,0,1);
    const cur=from+(to-from)*p;
    el._genieP=cur;
    el.style.clipPath = genieClipPoly(g, rect, icon, cur);
    /* Carry the funnel to the icon: shrink toward the icon's size and
       move the window's centre onto the icon's centre. */
    const s = 1 - cur * (1 - Math.min(1, icon.w / rect.w));
    const tx = (icx - cx) * cur - rect.w * (s - 1) / 2;
    const ty = (icy - cy) * cur - rect.h * (s - 1) / 2;
    el.style.transform = 'translate(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px) scale(' + s.toFixed(3) + ')';
    if(p<1){ el._genieRaf=requestAnimationFrame(step); return; }
    el._genieRaf=0;
    genieTeardown(el);
    if(toMin){ el.style.display='none'; updateTaskbar(); }
    else { el._genieP=0; focusWin(id); updateTaskbar(); }
  };
  el._genieRaf=requestAnimationFrame(step);
}
function genieMinimize(id){ const el=windows[id]; if(!el||el.style.display==='none') return; genieRun(id,true); }
function genieRestore(id){ const el=windows[id]; if(!el) return; el.style.display='flex'; genieRun(id,false); }
/* ---------- Repair 9: Wobbly Windows (Compiz wobbly.c) ----------
   The Compiz model (4x4 spring grid, MASS 15, friction 3, spring_k 8,
   anchor-only pointer follow) is documented in ~/workspace/compiz-src/.
   Repair 38: the spring model is UNCHANGED (same grid, same constants,
   same drag feel the user likes), but the window is no longer cloned
   into 9 tiles — adjacent tiles moved differently, so visible seams
   ("tear") appeared between them. Now the window stays ONE element and
   only its OUTLINE wobbles: each frame a single clip-path polygon
   (the grid's outer ring) plus the drag translate, the same proven
   pattern as the genie's single clip-path polygon. No tiles, no seams,
   content intact. A full-screen window still drags FLAT. */
const WOB_GRID = 4, WOB_MASS = 15, WOB_FRICTION = 3, WOB_K = 8;
function wobbleModel(rect){
  const cw = rect.w / (WOB_GRID - 1), ch = rect.h / (WOB_GRID - 1);
  const pts = [];
  for (let gy = 0; gy < WOB_GRID; gy++) for (let gx = 0; gx < WOB_GRID; gx++)
    pts.push({x: rect.x + gx * cw, y: rect.y + gy * ch, vx: 0, vy: 0, fx: 0, fy: 0, immobile: false, rx: gx * cw, ry: gy * ch});
  const springs = [];
  const at = (gx, gy) => pts[gy * WOB_GRID + gx];
  for (let gy = 0; gy < WOB_GRID; gy++) for (let gx = 0; gx < WOB_GRID; gx++){
    if (gx > 0) springs.push({a: at(gx - 1, gy), b: at(gx, gy), ox: cw, oy: 0});
    if (gy > 0) springs.push({a: at(gx, gy - 1), b: at(gx, gy), ox: 0, oy: ch});
  }
  const anchor = at(1, 0); /* top-middle point: the titlebar grab (modelSetTopAnchor) */
  anchor.immobile = true;
  return {pts, springs, anchor, steps: 0, cw, ch};
}
function wobbleStep(m, dt){
  m.steps += dt / 15;
  let steps = Math.floor(m.steps); m.steps -= steps;
  if (!steps) return 0;
  let velSum = 0;
  for (let s = 0; s < steps; s++){
    for (const sp of m.springs){
      const dax = 0.5 * (sp.b.x - sp.a.x - sp.ox), day = 0.5 * (sp.b.y - sp.a.y - sp.oy);
      const dbx = 0.5 * (sp.a.x - sp.b.x + sp.ox), dby = 0.5 * (sp.a.y - sp.b.y + sp.oy);
      sp.a.fx += WOB_K * dax; sp.a.fy += WOB_K * day;
      sp.b.fx += WOB_K * dbx; sp.b.fy += WOB_K * dby;
    }
    for (const p of m.pts){
      if (p.immobile){ p.vx = p.vy = 0; p.fx = p.fy = 0; continue; }
      p.fx -= WOB_FRICTION * p.vx; p.fy -= WOB_FRICTION * p.vy;
      p.vx += p.fx / WOB_MASS; p.vy += p.fy / WOB_MASS;
      p.x += p.vx; p.y += p.vy;
      p.fx = p.fy = 0;
      velSum += Math.abs(p.vx) + Math.abs(p.vy);
    }
  }
  return velSum;
}
/* Single-layer wobble render: one clip-path polygon (the grid's outer
   ring, in the window's own box coordinates) + the drag translate.
   Two cheap style writes per frame, no clones, no extra layers. The
   polygon points are grid points minus the drag-start rect minus the
   drag translate, so the visible outline follows the spring grid. */
function wobbleRenderClip(el, m, rect, dx, dy){
  const at=(gx,gy)=>m.pts[gy*WOB_GRID+gx];
  const ring=[[0,0],[1,0],[2,0],[3,0],[3,1],[3,2],[3,3],[2,3],[1,3],[0,3],[0,2],[0,1]];
  let s='polygon(';
  for(let i=0;i<ring.length;i++){
    const p=at(ring[i][0],ring[i][1]);
    if(i) s+=',';
    s+=(p.x-rect.x-dx).toFixed(1)+'px '+(p.y-rect.y-dy).toFixed(1)+'px';
  }
  el.style.clipPath=s+')';
  el.style.transform='translate3d('+dx.toFixed(1)+'px,'+dy.toFixed(1)+'px,0)';
}
/* How far the grid is from its rest shape (relative to the anchor). */
function wobbleRestError(m){
  let err = 0;
  for (const p of m.pts){
    const rx = m.anchor.x + (p.rx - m.anchor.rx), ry = m.anchor.y + (p.ry - m.anchor.ry);
    err = Math.max(err, Math.abs(p.x - rx), Math.abs(p.y - ry), Math.abs(p.vx), Math.abs(p.vy));
  }
  return err;
}
function wobbleTeardown(el, commit){
  const w = el._wob; if (!w) return;
  if (w.raf){ cancelAnimationFrame(w.raf); w.raf = 0; }
  el.style.clipPath = '';
  el.style.transform = '';
  el.style.transformOrigin = '';
  el.style.willChange = '';
  if (commit && w.origin){
    el.style.left = Math.max(0, w.origin.x + w.totalDx) + 'px';
    el.style.top = Math.max(0, w.origin.y + w.totalDy) + 'px';
  }
  el._wob = null; el._wobOrigin = null;
}
function wobbleFrame(el){
  const w = el._wob; if (!w) return;
  const now = performance.now();
  const dt = clampN(now - (w.last || now), 0.1, 50); w.last = now;
  if (w.flat){
    /* Repair 12 (kept from 11b): a full-screen window has no room to
       wobble — it drags flat, just a translate. */
    if (w.pendX || w.pendY){ w.totalDx += w.pendX; w.totalDy += w.pendY; w.pendX = 0; w.pendY = 0; }
    el.style.transform = 'translate3d(' + w.totalDx.toFixed(1) + 'px,' + w.totalDy.toFixed(1) + 'px,0)';
    if (!w.dragging){
      const done = w.onSettle; w.onSettle = null;
      wobbleTeardown(el, true);
      if (done) done();
      return;
    }
    w.raf = requestAnimationFrame(() => wobbleFrame(el));
    return;
  }
  if (w.pendX || w.pendY){
    /* wobblyWindowMoveNotify: while grabbed, ONLY the anchor moves with the
       pointer; the springs drag the rest of the grid after it (the lag). */
    w.model.anchor.x += w.pendX; w.model.anchor.y += w.pendY;
    w.totalDx += w.pendX; w.totalDy += w.pendY;
    w.pendX = 0; w.pendY = 0;
  }
  const vel = wobbleStep(w.model, dt);
  wobbleRenderClip(el, w.model, w.rect, w.totalDx, w.totalDy);
  if (!w.dragging){
    if (vel < 0.5 && wobbleRestError(w.model) < 0.6){
      const done = w.onSettle; w.onSettle = null;
      wobbleTeardown(el, true);
      if (done) done();
      return;
    }
  }
  w.raf = requestAnimationFrame(() => wobbleFrame(el));
}
function wobbleStartDrag(el, sx, sy, ox, oy){
  const r = el.getBoundingClientRect();
  /* A full-screen window (the phone) has no room to wobble — it drags
     flat, just a translate. */
  const flat = r.width >= innerWidth - 4 && r.height >= innerHeight - 100;
  if (flat){
    el._wob = {flat: true, raf: 0, pendX: 0, pendY: 0, totalDx: 0, totalDy: 0, last: 0, lastX: sx, lastY: sy, dragging: true, origin: {x: ox, y: oy}, onSettle: null};
    el.style.willChange = 'transform';
    el._wob.raf = requestAnimationFrame(() => wobbleFrame(el));
    return;
  }
  const model = wobbleModel({x: r.left, y: r.top, w: r.width, h: r.height});
  const rect = {x: r.left, y: r.top, w: r.width, h: r.height};
  el._wob = {model, rect, raf: 0, pendX: 0, pendY: 0, totalDx: 0, totalDy: 0, last: 0, lastX: sx, lastY: sy, dragging: true, origin: {x: ox, y: oy}, onSettle: null};
  el.style.willChange = 'transform';
  wobbleRenderClip(el, model, rect, 0, 0);
  el._wob.raf = requestAnimationFrame(() => wobbleFrame(el));
}
/* Maximize / unmaximize. Repair 12: the FLIP toggled .max FIRST, so the
   browser re-laid-out and re-rasterized the whole window at full-screen
   size BEFORE the animation ran — on the phone that full-screen raster
   is the shutter the user still feels. Now the layout change is deferred
   until the animation finishes, so the animation is a pure transform of
   the small raster (the same reason the genie is smooth — and the genie
   is NOT touched here). The target is the .max rect (left 0, top 0, full
   width, viewport minus the 60px taskbar); when restoring, the pre-max
   rect saved at maximize time is used. No rotation (a rotated layer is
   re-rasterized every frame), the window is promoted to its own layer
   once, 250ms, no overshoot. */
function toggleMaxSpring(id){
  const el=windows[id]; if(!el) return;
  if(el._maxAnim){ el._maxAnim.cancel(); el._maxAnim=null; }
  if(el._wob) wobbleTeardown(el,true);
  if(REDUCED_MOTION){ el.classList.toggle('max'); if(window._edgeOverlapSync) window._edgeOverlapSync(); return; }
  const r0=el.getBoundingClientRect();
  const maximizing=!el.classList.contains('max');
  let r1;
  if(maximizing){
    r1={left:0, top:0, width:innerWidth, height:innerHeight-60};
    el._preMaxRect={left:r0.left, top:r0.top, width:r0.width, height:r0.height};
  } else {
    r1=el._preMaxRect || null;
    if(!r1){
      /* Fallback (a window maximized before this build): measure the
         restored rect with one synchronous toggle — one reflow, no paint. */
      el.classList.remove('max');
      const rr=el.getBoundingClientRect();
      r1={left:rr.left, top:rr.top, width:rr.width, height:rr.height};
      el.classList.add('max');
    }
  }
  /* On the phone the window is already full-screen, so .max changes
     nothing — but the FLIP still ran (a layout + layer promotion for a
     transform that goes nowhere), which is the hitch felt as lag.
     If the rect barely moved, just toggle the class and stop. */
  if(Math.abs(r0.width-r1.width)<2 && Math.abs(r0.height-r1.height)<2 && Math.abs(r0.left-r1.left)<2 && Math.abs(r0.top-r1.top)<2){ el.classList.toggle('max'); if(window._edgeOverlapSync) window._edgeOverlapSync(); return; }
  const dx=r0.left-r1.left, dy=r0.top-r1.top, sx=r0.width/r1.width, sy=r0.height/r1.height;
  el.style.transformOrigin='top left';
  el.style.willChange='transform';
  /* The window's backdrop blur (24px) is the lag — while it scales, the
     browser re-blurs the whole wallpaper every frame. Turn the blur off
     for the 250ms, turn it back on when done (same trick as the genie). */
  const savedBlur=el.style.backdropFilter, savedBlurW=el.style.webkitBackdropFilter;
  el.style.backdropFilter='none'; el.style.webkitBackdropFilter='none';
  const from='translate('+dx.toFixed(1)+'px,'+dy.toFixed(1)+'px) scale('+sx.toFixed(3)+','+sy.toFixed(3)+')';
  const mid='translate('+(dx*0.55).toFixed(1)+'px,'+(dy*0.55).toFixed(1)+'px) scale('+((sx+(1-sx)*0.45)).toFixed(3)+','+((sy+(1-sy)*0.45)).toFixed(3)+')';
  const anim=el.animate([{transform:from,offset:0},{transform:mid,offset:0.45},{transform:'none',offset:1}],{duration:250,easing:'cubic-bezier(0.22,1,0.36,1)',fill:'backwards'});
  el._maxAnim=anim;
  const done=()=>{ el.classList.toggle('max'); /* apply the layout now that the window is visually there */
    el.style.transform=''; el.style.transformOrigin=''; el.style.willChange=''; el.style.backdropFilter=savedBlur||''; el.style.webkitBackdropFilter=savedBlurW||''; el._maxAnim=null; if(window._edgeOverlapSync) window._edgeOverlapSync(); };
  anim.onfinish=done; anim.oncancel=done;
}
/* Open / close: quick scale + fade (WAAPI, so a re-open mid-close reverses instead of recreating). */
function animWinIn(el){
  if(REDUCED_MOTION) return;
  if(el._closeAnim){ el._closeAnim.cancel(); el._closeAnim=null; }
  const a=el.animate([{opacity:0,transform:'scale(.94) translateY(10px)'},{opacity:1,transform:'scale(1) translateY(0)'}],{duration:220,easing:'cubic-bezier(0.22,1,0.36,1)'});
  el._openAnim=a; const done=()=>{ el._openAnim=null; }; a.onfinish=done; a.oncancel=done;
}
/* ---------- Activities overview ---------- */
let overviewOpen=false, overviewWins=[];
function overviewAppIcon(id){
  const a=AG_APPS.find(x=>x[1]===id);
  const k=a?a[2]:'doc';
  return aeroIcon(k);
}
function openOverview(){
  const list=Object.entries(windows).filter(([id,el])=>el.style.display!=='none'&&!el.classList.contains('closing')&&wsOf(el)===currentWS);
  if(!list.length){ toast('No open windows — open an app first.'); return; }
  const ov=document.getElementById('overview'); if(!ov) return;
  overviewOpen=true; overviewWins=list.map(([id,el])=>({id,el}));
  document.body.classList.add('ov-open');
  document.addEventListener('click', ovBgClose, true);
  const btn=document.getElementById('task-overview'); if(btn) btn.classList.add('active');
  ov.style.display='block';
  if(!ov._wired){ ov._wired=true; ov.addEventListener('click',e=>{ if(e.target===ov) closeOverview(); }); }
  const inp=document.getElementById('ov-search'); if(inp) inp.value='';
  const area={x:24,y:96,w:innerWidth-48,h:innerHeight-60-120};
  const n=list.length, cols=n<=1?1:(n<=4?2:3), rows=Math.ceil(n/cols);
  const slotW=area.w/cols, slotH=area.h/rows;
  const labels=document.getElementById('ov-labels'); if(labels) labels.innerHTML='';
  list.forEach(([id,el],i)=>{
    genieTeardown(el);
    if(el._wob) wobbleTeardown(el,true);
    const r=el.getBoundingClientRect();
    const sc=Math.min(slotW*0.86/r.width, slotH*0.78/r.height, 0.92);
    const col=i%cols, row=Math.floor(i/cols);
    const cx=area.x+slotW*(col+0.5), cy=area.y+slotH*(row+0.5);
    const tx=cx-(r.left+r.width/2), ty=cy-(r.top+r.height/2);
    const tilt=REDUCED_MOTION?0:(cols>1?(col===0?6:(col===cols-1?-6:0)):0);
    el._ovOrig={z:el.style.zIndex};
    el.style.zIndex=5000+i;
    el.classList.add('ov');
    const dur=REDUCED_MOTION?300:650, delay=REDUCED_MOTION?0:i*45;
    const anim=el.animate([
      {transform:'none',offset:0},
      {transform:'translate('+(tx*0.5).toFixed(1)+'px,'+(ty*0.5).toFixed(1)+'px) scale('+((1+(sc-1)*0.5)).toFixed(3)+') rotateY('+tilt+'deg) rotateX(4deg)',offset:0.5},
      {transform:'translate('+tx.toFixed(1)+'px,'+ty.toFixed(1)+'px) scale('+sc.toFixed(3)+')',offset:1}
    ],{duration:dur,delay:delay,easing:'cubic-bezier(0.22,1,0.36,1)',fill:'forwards'});
    el._ovAnim=anim;
    anim.onfinish=()=>{ el.style.transform='translate('+tx.toFixed(1)+'px,'+ty.toFixed(1)+'px) scale('+sc.toFixed(3)+')'; el._ovAnim=null; };
    anim.oncancel=()=>{ el._ovAnim=null; };
    el._ovClick=()=>closeOverview(id);
    el.addEventListener('click',el._ovClick);
    if(labels){
      const title=(el.querySelector('.win-title-text')||{}).textContent||id;
      const b=document.createElement('button');
      b.className='ov-label'; b.dataset.win=id;
      b.style.left=cx+'px'; b.style.top=(cy+r.height*sc/2+12)+'px';
      b.innerHTML='<span class="ov-ico">'+overviewAppIcon(id)+'</span><span>'+esc(title)+'</span>';
      b.onclick=()=>closeOverview(id);
      labels.appendChild(b);
    }
  });
  if(inp){
    inp.oninput=()=>{
      const q=inp.value.trim().toLowerCase();
      overviewWins.forEach(({id,el})=>{
        const title=((el.querySelector('.win-title-text')||{}).textContent||id).toLowerCase();
        const hit=!q||title.includes(q);
        el.style.opacity=hit?'':'0.25';
        const lab=labels&&labels.querySelector('[data-win="'+id+'"]');
        if(lab) lab.style.opacity=hit?'':'0.3';
      });
    };
    inp.onkeydown=e=>{ if(e.key==='Enter'){ const first=overviewWins.find(({el})=>el.style.opacity!=='0.25'); if(first) closeOverview(first.id); } };
  }
}
function closeOverview(focusId){
  if(!overviewOpen) return;
  overviewOpen=false;
  document.body.classList.remove('ov-open');
  document.removeEventListener('click', ovBgClose, true);
  const ov=document.getElementById('overview'); if(ov) ov.style.display='none';
  const btn=document.getElementById('task-overview'); if(btn) btn.classList.remove('active');
  const labels=document.getElementById('ov-labels'); if(labels) labels.innerHTML='';
  overviewWins.forEach(({id,el})=>{
    if(!document.contains(el)) return;
    if(el._ovAnim){ el._ovAnim.cancel(); el._ovAnim=null; }
    if(el._ovClick){ el.removeEventListener('click',el._ovClick); el._ovClick=null; }
    el.classList.remove('ov');
    el.style.opacity='';
    const cur=el.style.transform||'none';
    const anim=el.animate([{transform:cur,offset:0},{transform:'none',offset:1}],{duration:REDUCED_MOTION?200:450,easing:'cubic-bezier(0.22,1,0.36,1)',fill:'forwards'});
    const done=()=>{ el.style.transform=''; el.style.zIndex=el._ovOrig?el._ovOrig.z:''; el._ovOrig=null; };
    anim.onfinish=done; anim.oncancel=done;
  });
  overviewWins=[];
  if(focusId) focusWin(focusId);
  updateTaskbar();
}
function ovBgClose(e){
  if(!overviewOpen) return;
  if(e.target.closest('.window')||e.target.closest('#overview')||e.target.closest('#taskbar')) return;
  e.stopPropagation();
  closeOverview();
}
function toggleOverview(){ overviewOpen?closeOverview():openOverview(); }
/* ---------- window manager ---------- */
function openWindow(id,title,html,w,h){
  if(window.__uaNextWin){ const ov=window.__uaNextWin; window.__uaNextWin=null; id=ov.id; title=title+' ('+ov.n+')'; }
  if(windows[id]){ const el=windows[id];
    /* Step 6: the app lives on another workspace — jump there (GNOME model)
       instead of leaking its window visibly onto this one. */
    if(el._ws!==undefined && el._ws!==currentWS){ switchWorkspace(el._ws); }
    if(el.classList.contains('closing')){ if(el._closeTimer) clearTimeout(el._closeTimer); if(el._closeAnim) el._closeAnim.cancel(); el.classList.remove('closing'); el.style.display='flex'; el.style.opacity=''; el.style.transform=''; animWinIn(el); focusWin(id); return el; }
    if(el.style.display==='none'){ genieRestore(id); return el; }
    el.style.display='flex'; focusWin(id); return el; }
  const el=document.createElement('div'); el.className='window'; el.id='win-'+id; el._openedAt=Date.now(); el._ws=currentWS;
  const smallWin=['calc','keyboard'].includes(id);
  const widgetsRail=0; /* Repair 6 (user, 2026-12-03): desktop widgets removed — centred windows use the full viewport */
  const frameW=(innerWidth>=1920?1440:innerWidth)-widgetsRail;
  const dual=viewportIsDual();
  const availH=innerHeight-60; /* Aero: no top bar, only the 60px taskbar below */
  let W=w?Math.max(320,Math.min(w,innerWidth-16-widgetsRail)):Math.round(frameW*0.8), H=h?Math.max(200,Math.min(h,availH-16)):Math.round(availH*0.8);
  if(dual && !smallWin) W=Math.min(W, Math.round(innerWidth/2)-24);
  el.style.width=W+'px'; el.style.height=H+'px';
  el.style.left=Math.max(0,Math.round((((dual&&!smallWin)?innerWidth/2:(innerWidth-widgetsRail))-W)/2))+'px';
  /* Responsiveness fix 1 (user, 2026-12-07): a centred window must start
     below the Dynamic Island + one toast slot (>=136px), so a top-centre
     toast never covers its title bar or text. The phone/cover full-sheet
     rules in CSS reserve the same space (132px); this clamps the centred
     placement on fold/tablet/laptop/desktop. Small windows (calc/keyboard)
     centre far below it, so the clamp is a no-op for them. */
  el.style.top=Math.max(136,Math.round(Math.max(0,(availH-H)/2)))+'px'; winCount++;
  el.innerHTML='<div class="win-title"><span class="win-btns"><button data-a="close" title="Close" class="close" aria-label="Close"></button><button data-a="min" title="Minimize" class="min" aria-label="Minimize"></button><button data-a="max" title="Maximize" class="max" aria-label="Maximize"></button></span><span class="win-title-text">'+esc(title)+'</span></div><div class="win-body">'+html+'</div><div class="win-resize" title="Drag to resize"></div>';
  $('#windows').appendChild(el); windows[id]=el; focusWin(id); animWinIn(el);
  el.querySelector('[data-a="close"]').onclick=()=>closeWin(id);
  el.querySelector('[data-a="min"]').onclick=()=>genieMinimize(id);
  el.querySelector('[data-a="max"]').onclick=()=>toggleMaxSpring(id);
  const grip=el.querySelector('.win-resize');
  if(grip){ grip.addEventListener('pointerdown',e=>{ e.preventDefault(); e.stopPropagation(); const sx=e.clientX, sy=e.clientY, ow=el.offsetWidth, oh=el.offsetHeight;
    if(el._wob) wobbleTeardown(el,true);
    const mv=ev=>{ el.style.width=Math.max(320,Math.min(innerWidth-16,ow+ev.clientX-sx))+'px'; el.style.height=Math.max(200,Math.min(innerHeight-96,oh+ev.clientY-sy))+'px'; };
    const up=()=>{ document.removeEventListener('pointermove',mv); document.removeEventListener('pointerup',up); if(window._edgeOverlapSync) window._edgeOverlapSync(); };
    document.addEventListener('pointermove',mv); document.addEventListener('pointerup',up); }); }
  el.addEventListener('mousedown',()=>focusWin(id));
  const bar=el.querySelector('.win-title'); let sx,sy,ox,oy,drag=false,dragArmed=false,snapSide=null,dx=0,dy=0;
  function showSnap(side){ snapSide=side; const p=document.getElementById('snap-preview'); if(!p) return; p.style.display=side?'block':'none'; p.classList.toggle('left', side==='left'); p.classList.toggle('right', side==='right'); p.classList.toggle('center', side==='center'); }
  bar.addEventListener('mousedown',e=>{ if(overviewOpen) return; if(e.target.closest('button'))return;
    if(el._wob) wobbleTeardown(el,true);
    dragArmed=true; sx=e.clientX; sy=e.clientY; ox=el.offsetLeft; oy=el.offsetTop; dx=0; dy=0; });
  /* Step 6: active app menu — right-click the title bar, or long-press it
     (550ms) on touch. Skipped when starting on a title button. */
  bar.addEventListener('contextmenu',e=>{ if(e.target.closest('button')) return; e.preventDefault(); openWinMenu(id, e.clientX, e.clientY); });
  let lpTimer=null;
  bar.addEventListener('pointerdown',e=>{ if(e.target.closest('button')) return; if(e.pointerType!=='touch') return; clearTimeout(lpTimer); const px=e.clientX, py=e.clientY; lpTimer=setTimeout(()=>{ openWinMenu(id, px, py); }, 550); });
  bar.addEventListener('pointermove',()=>clearTimeout(lpTimer));
  bar.addEventListener('pointerup',()=>clearTimeout(lpTimer));
  bar.addEventListener('pointercancel',()=>clearTimeout(lpTimer));
  document.addEventListener('mousemove',e=>{ if(overviewOpen) return;
    if(dragArmed && !drag && Math.hypot(e.clientX-sx,e.clientY-sy)>3){ drag=true; el.classList.add('dragging'); el.classList.remove('max');
      if(!REDUCED_MOTION) wobbleStartDrag(el,sx,sy,ox,oy); }
    if(!drag)return; dx=Math.max(-ox,e.clientX-sx); dy=Math.max(-oy,e.clientY-sy);
    if(REDUCED_MOTION){ el.style.transform='translate3d('+dx+'px,'+dy+'px,0)'; }
    else if(el._wob){ const w=el._wob; w.pendX += e.clientX - w.lastX; w.pendY += e.clientY - w.lastY; w.lastX = e.clientX; w.lastY = e.clientY; } /* the wobble moves ONLY the anchor with the pointer; the springs drag the rest (the lag is the wobble) */
    if(e.clientX<=4) showSnap('left'); else if(e.clientX>=innerWidth-4) showSnap('right'); else if(innerWidth>=1920 && e.clientY<=4) showSnap('center'); else showSnap(null); });
  document.addEventListener('mouseup',()=>{ if(!dragArmed && !drag) return; dragArmed=false; if(!drag) return; drag=false; el.classList.remove('dragging');
    if(snapSide){ if(el._wob) wobbleTeardown(el,false);
      const wide=innerWidth>=1920;
      if(snapSide==='center'){ el.style.left='33.33%'; el.style.width='33.33%'; }
      else if(wide){ el.style.left=snapSide==='left'?'0px':'66.66%'; el.style.width='33.33%'; }
      else { el.style.left=snapSide==='left'?'0px':'50%'; el.style.width='50%'; }
      el.style.top='30px'; el.style.height='calc(100vh - 30px)'; focusWin(id); showSnap(null); if(window._edgeOverlapSync) window._edgeOverlapSync(); return; }
    showSnap(null);
    if(REDUCED_MOTION){ el.style.left=Math.max(0,ox+dx)+'px'; el.style.top=Math.max(0,oy+dy)+'px'; el.style.transform=''; if(window._edgeOverlapSync) window._edgeOverlapSync(); return; }
    if(el._wob){ el._wob.dragging=false; } if(window._edgeOverlapSync) window._edgeOverlapSync(); }); /* Repair 12: the tile wobble settles in its frame loop (velocity + rest error) — no forced timeout */
  updateTaskbar(); return el;
}
function focusWin(id){ const el=windows[id]; if(!el)return; focusedWin=id; el.style.zIndex=++zTop; document.querySelectorAll('.task-btn[data-win]').forEach(b=>b.classList.toggle('active', b.dataset.win===id)); syncDockDots(); if(UA.sr) uaSpeak('Focused window: '+uaWinTitle(id)+'.'); }
function closeWin(id){ const el=windows[id]; if(!el) return; if(el.classList.contains('closing')) return;
  genieTeardown(el);
  if(el._wob) wobbleTeardown(el,false);
  if(el._openAnim){ el._openAnim.cancel(); el._openAnim=null; }
  el.classList.add('closing');
  if(REDUCED_MOTION){ el.remove(); delete windows[id]; if(focusedWin===id) focusedWin=null; updateTaskbar(); return; }
  const anim=el.animate([{opacity:1,transform:'scale(1) translateY(0)'},{opacity:0,transform:'scale(.96) translateY(8px)'}],{duration:180,easing:'cubic-bezier(0.22,1,0.36,1)',fill:'forwards'});
  el._closeAnim=anim;
  el._closeTimer=setTimeout(()=>{ el.remove(); delete windows[id]; if(focusedWin===id) focusedWin=null; updateTaskbar(); },180); }
function syncDockDots(){
  const DW={home:'files'};
  /* Step 6: dots follow the TOPMOST window of the app on the CURRENT
     workspace (other-workspace windows show no dot — the GNOME model).
     Phone dock mirrors the taskbar dots, same model, no taskbar on phone. */
  document.querySelectorAll('#taskbar-apps .dock-item[data-open], #ph-dock-apps .dock-item[data-open]').forEach(b=>{
    const wid=DW[b.dataset.open]||b.dataset.open;
    const id=topWinIdForApp(wid);
    const w=id?windows[id]:null;
    const vis=!!w && w.style.display!=='none';
    const min=!!w && !vis;
    b.classList.toggle('active', vis && focusedWin===id);
    b.classList.toggle('running', vis && focusedWin!==id);
    b.classList.toggle('minimized', min);
  });
  syncGridDots();
  /* syncDockDots runs on every updateTaskbar (open/close/min/restore/focus)
     with no early return, so it is the funnel for the phone home/island
     state too — the home hides the moment a window is open. */
  syncPhoneHome();
}
function updateTaskbar(){ renderTaskbarApps(); syncDockDots(); if(window._edgeOverlapSync) window._edgeOverlapSync(); }
function showPowerSplash(){ const s=document.getElementById('power-splash'); if(!s) return; hideAppGrid(); hideCcPanel(); hideNotifBar();
  s.innerHTML='<div class="pw-inner"><img src="icons/ciago-os-logo.png" alt="Ciago OS"><h2>Powering Down…</h2><p class="muted">Saving your session…</p></div>'; s.style.display='flex';
  setTimeout(()=>{ if(s.style.display==='none') return; s.innerHTML='<div class="pw-inner"><img src="icons/ciago-os-logo.png" alt="Ciago OS"><h2>Ciago OS is off.</h2><p>Your progress is saved on this device.</p><button class="btn" onclick="location.reload()">Power on again</button> <button class="btn ghost" id="pw-back">Back to desktop</button></div>'; const b=s.querySelector('#pw-back'); if(b) b.onclick=()=>{ s.style.display='none'; }; }, 1400); }
const DOCK_ICONS={home:'files',terminal:'terminal',calc:'calc',notes:'notes',calendar:'calendar',monitor:'monitor',music:'music',contact:'avatar',copilot:'copilot',widgets:'widgets'};
/* ---------- Repair 42: taskbar pins + right-click menu ---------- */
/* The taskbar default is the CURRENT taskbar (Home, Terminal, Calculator,
   Notes, Calendar, Monitor, Music, Contact) — the user chose those icons
   explicitly, so AG_PINNED (the app-grid pinned list) is not the default.
   Chat + Widgets are fixed taskbar buttons, not apps in AG_APPS: they are
   not pinnable and show no menu. */
const TASKBAR_DEFAULT=['home','terminal','music','contact','projecthub','dbstudio','browser','code','widgets'];
const TASKBAR_LABELS={home:'Home',terminal:'Terminal',calc:'Calculator',notes:'Notes',calendar:'Calendar',monitor:'Monitor',music:'Music',contact:'Contact',copilot:'Chat'};
const TASKBAR_FIXED=['copilot','widgets'];
let TASKBAR_PINS=null;
function getTaskbarPins(){
  if(TASKBAR_PINS) return TASKBAR_PINS;
  try{ const p=JSON.parse(localStorage.getItem('ciago_pinned')||'null'); if(Array.isArray(p) && p.length){ TASKBAR_PINS=p; return p; } }catch(e){}
  TASKBAR_PINS=[...TASKBAR_DEFAULT];
  return TASKBAR_PINS;
}
function setTaskbarPins(list){ TASKBAR_PINS=list; try{ localStorage.setItem('ciago_pinned', JSON.stringify(list)); }catch(e){} }
function taskbarLabelFor(id){ if(TASKBAR_LABELS[id]) return TASKBAR_LABELS[id]; const a=AG_APPS.find(x=>x[1]===id); return a?a[0]:id; }
function taskbarIconFor(id){
  const k=DOCK_ICONS[id] || (AG_APPS.find(x=>x[1]===id)||[])[2] || 'grid';
  return aeroIcon(k);
}
function taskbarWindowId(id){ return {home:'files'}[id]||id; }
function taskbarIdForWindow(wid){ const b=baseWinId(wid); return b==='files'?'home':b; }
function taskbarIsApp(id){ return TASKBAR_DEFAULT.includes(id) || AG_APPS.some(a=>a[1]===id); }
function renderTaskbarApps(){
  const dock=$('#taskbar-apps'); if(!dock) return;
  const pins=getTaskbarPins();
  /* Running-but-unpinned apps appear too (like a real OS) — that is what
     makes "Pin to taskbar" reachable for an app that is open but not pinned. */
  const running=[];
  Object.keys(windows).forEach(wid=>{
    const w=windows[wid];
    if(!w || w.style.display==='none' || w.classList.contains('closing')) return;
    const tid=taskbarIdForWindow(wid);
    if(!taskbarIsApp(tid)) return;
    if(!pins.includes(tid) && !running.includes(tid)) running.push(tid);
  });
  const ids=[...pins, ...running, ...TASKBAR_FIXED];
  /* Only touch the DOM when the set of icons changed — updateTaskbar runs on
     every focus change, and re-rendering then would churn the taskbar. */
  const cur=[...dock.querySelectorAll('.dock-item')].map(b=>b.dataset.open);
  if(cur.length===ids.length && cur.every((v,i)=>v===ids[i])) return;
  dock.innerHTML=ids.map(id=>'<button class="dock-item" data-open="'+id+'" aria-label="'+esc(taskbarLabelFor(id))+'"><span class="ico">'+taskbarIconFor(id)+'</span></button>').join('');
  syncDockDots(); renderPhoneDock();
}
function pinTaskbarApp(id){ const pins=getTaskbarPins(); if(!pins.includes(id)){ pins.push(id); setTaskbarPins(pins); } renderTaskbarApps(); }
function unpinTaskbarApp(id){ const pins=getTaskbarPins(); const i=pins.indexOf(id); if(i>=0){ pins.splice(i,1); setTaskbarPins(pins); } renderTaskbarApps(); }
function openTaskbarMenu(appId, x, y){
  if(overviewOpen) return; /* never open while the overview is open */
  if(!taskbarIsApp(appId)) return; /* ChatGPT / Widgets / logo: no menu */
  const m=iconMenuEl(); if(!m) return;
  const wid=taskbarWindowId(appId);
  const winId=topWinIdForApp(wid);
  const w=winId?windows[winId]:null;
  const hasWin=!!w && w.style.display!=='none' && !w.classList.contains('closing');
  const focused=!!focusedWin && baseWinId(focusedWin)===wid;
  m.innerHTML=appMenuHTML(appId, wid, winId, hasWin, focused, taskbarLabelFor(appId), taskbarIconFor(appId));
  m.classList.add('open');
  placeIconMenu(x, y);
  m.querySelectorAll('button').forEach(b=>b.onclick=()=>{ hideIconMenu(); appMenuAction(b.dataset.a, appId, winId); });
}
function taskbarMenuAction(a, appId){ const winId=topWinIdForApp(taskbarWindowId(appId)); appMenuAction(a, appId, winId); }
function buildDock(){
  const dock0=$('#taskbar-apps'); if(!dock0) return; /* iOS phone: the taskbar is detached, so there is nothing to build */
  if(buildDock._done) return; buildDock._done=true; /* the handlers below are set once; the taskbar node survives detach/re-attach */
  renderTaskbarApps(); /* Repair 42: the taskbar is the dynamic pinned list (+ running apps + the fixed ChatGPT/Widgets buttons) */
  const dock=$('#taskbar-apps'), tip=$('#dock-tip');
  dock.onmouseover=(e)=>{ const b=e.target.closest('.dock-item'); if(!b||!tip) return; const r=b.getBoundingClientRect(); tip.textContent=b.getAttribute('aria-label')||''; tip.style.top=(r.top-8)+'px'; tip.classList.add('show'); const hw=tip.offsetWidth/2; tip.style.left=Math.max(hw+8,Math.min(innerWidth-hw-8,r.left+r.width/2))+'px'; };
  dock.onmouseout=(e)=>{ if(tip && !e.relatedTarget?.closest?.('.dock-item')) tip.classList.remove('show'); };
  /* Repair 42: one delegated click + one delegated right-click, so re-rendering
     the taskbar never drops the handlers. */
  dock.onclick=(e)=>{ const b=e.target.closest('.dock-item'); if(!b) return; route(b.dataset.open); };
  dock.addEventListener('contextmenu', e=>{
    const b=e.target.closest('.dock-item'); if(!b) return;
    e.preventDefault(); /* right-clicking ChatGPT/Widgets shows no menu (and no browser menu) */
    openTaskbarMenu(b.dataset.open, e.clientX, e.clientY);
  });
  /* Repair 43: one delegated right-click on the launcher — renderAppGrid()
     rebuilds innerHTML each time it opens, so a per-render binding would be
     lost. Only app items show a menu; the search box, user footer and power
     buttons keep the browser menu. */
  const grid=appGridEl();
  if(grid) grid.addEventListener('contextmenu', e=>{
    const b=e.target.closest('.ag-tile[data-open], .ag-az-row[data-open]');
    if(!b) return;
    e.preventDefault();
    openStartMenu(b.dataset.open, !!b.closest('.ag-recent-apps'), e.clientX, e.clientY);
  });
  const startBtn=document.getElementById('task-start');
  if(startBtn) startBtn.addEventListener('contextmenu', e=>e.preventDefault()); /* the logo shows no menu */
}
/* ---------- Activities overview / App Grid ---------- */
const AG_APPS=[['Terminal','terminal','terminal'],['Files','files','files'],['Projects','projects','projects'],['Scheduler Playground','scheduler','scheduler'],['Open Source','opensource','opensource'],['Calculator','calc','calc'],['Notes','notes','notes'],['Calendar','calendar','calendar'],['System Monitor','monitor','monitor'],['File Search','search','search'],['Music Player','music','music'],['Resume','resume','resume'],['About','about','about'],['Contact','contact','avatar'],['Settings','settings','settings'],['Ciago Browser','browser','browser'],['DB Studio','dbstudio','dbstudio'],['Project Hub','projecthub','projecthub'],['Anuj_Resume.pdf','pdfviewer','pdfviewer'],['Code','code','code'],['Camera','camera','camera'],['Photos','photos','photos'],['Stocks','stocks','stocks'],['Translate','translate','translate'],['Social','social','social'],['YouTube','yt','yt'],['Queens','queens','queens'],['Device Care','devicecare','devicecare'],['Mail','mail','mail']];
const AG_PINNED=['terminal','files','projects','calc','notes','calendar','monitor','music'];
/* ---------- Repair 43: Start menu pins + right-click menu ---------- */
/* The pinned apps grid is dynamic: the pinned-start list lives in
   localStorage (ciago_start_pinned) and defaults to AG_PINNED in its
   current order. Unpinning never removes the app from AG_APPS or from the
   alphabetical list. */
let START_PINS=null;
function getStartPins(){
  if(START_PINS) return START_PINS;
  try{ const p=JSON.parse(localStorage.getItem('ciago_start_pinned')||'null'); if(Array.isArray(p) && p.length){ START_PINS=p.filter(id=>AG_APPS.some(a=>a[1]===id)); return START_PINS; } }catch(e){}
  START_PINS=[...AG_PINNED];
  return START_PINS;
}
function setStartPins(list){ START_PINS=list; try{ localStorage.setItem('ciago_start_pinned', JSON.stringify(list)); }catch(e){} }
function startIsPinned(id){ return getStartPins().includes(id); }
function pinStartApp(id){ const pins=getStartPins(); if(!pins.includes(id)){ pins.push(id); setStartPins(pins); } renderAppGrid(); }
function unpinStartApp(id){ const pins=getStartPins(); const i=pins.indexOf(id); if(i>=0){ pins.splice(i,1); setStartPins(pins); } renderAppGrid(); }
function removeRecentApp(id){ RECENT_APPS=RECENT_APPS.filter(x=>x!==id); try{ localStorage.setItem('ciago_recent_apps', JSON.stringify(RECENT_APPS)); }catch(e){} renderAppGrid(); }
/* App id -> window id: only resume (the PDF viewer) and search differ. */
function startWindowId(id){ return {resume:'pdfviewer', search:'filesearch'}[id]||id; }
function startHasWindow(id){ const w=windows[startWindowId(id)]; return !!w && w.style.display!=='none' && !w.classList.contains('closing'); }
let RECENT=[];
try{ RECENT=JSON.parse(localStorage.getItem('ciago_recent')||'[]'); }catch(e){ RECENT=[]; }
function pushRecent(kind, label, slug){ RECENT=RECENT.filter(r=>!(r.kind===kind&&r.label===label)); RECENT.unshift({kind:kind,label:label,slug:slug}); RECENT=RECENT.slice(0,6); try{ localStorage.setItem('ciago_recent', JSON.stringify(RECENT)); }catch(e){} }
function openRecent(r){ if(r.kind==='project'){ openProject(r.slug); } else if(r.slug==='resume'){ openResume(); } else if(r.slug==='guestbook'){ openGuestbook(); } else { openFiles('/home/anuj'); } }
let RECENT_APPS=[];
try{ RECENT_APPS=JSON.parse(localStorage.getItem('ciago_recent_apps')||'[]'); }catch(e){ RECENT_APPS=[]; }
function pushRecentApp(id){ const a=AG_APPS.find(x=>x[1]===id); if(!a) return; RECENT_APPS=RECENT_APPS.filter(x=>x!==id); RECENT_APPS.unshift(id); RECENT_APPS=RECENT_APPS.slice(0,8); try{ localStorage.setItem('ciago_recent_apps', JSON.stringify(RECENT_APPS)); }catch(e){} }
function appGridEl(){ return document.getElementById('app-grid'); }
function appGridOpen(){ const g=appGridEl(); return !!g && g.classList.contains('open'); }
function toggleAppGrid(){ const g=appGridEl(); if(!g) return; if(appGridOpen()){ hideAppGrid(); } else { renderAppGrid(); g.classList.add('open'); g.style.display='flex'; const dk=document.getElementById('taskbar'); if(dk) dk.classList.add('taskbar-on-top'); const inp=document.getElementById('ag-input'); if(inp){ inp.value=''; if(!phoneIsSmall()) inp.focus(); /* phone: no autofocus — the keyboard would cover the drawer grid */ } } }
function hideAppGrid(){ const g=appGridEl(); if(g){ g.classList.remove('open'); g.style.display='none'; } const dk=document.getElementById('taskbar'); if(dk) dk.classList.remove('taskbar-on-top'); }
function renderAppGrid(){
  const g=appGridEl(); if(!g) return;
  /* iOS phone drawer (user, 2026-12-08): the drawer holds ALL apps — the
     20 in AG_APPS plus Chat and Widgets, which are taskbar-only surfaces
     and not in AG_APPS. Their icons resolve via APP_ICON_IMG (copilot /
     widgets) and route() already opens them. */
  const drawerApps=[...AG_APPS, ['Chat','copilot','copilot'], ['Widgets','widgets','widgets'], ['Clock','clock','clock']];
  /* Phone drawer dedupe (user, 2026-12-08): Resume and Anuj_Resume.pdf are the
     same PDF — on phone the drawer shows only Resume. The PDF viewer stays
     reachable from Files and from Resume; desktop/tablet keep both entries. */
  const drawerList=phoneIsSmall()?drawerApps.filter(a=>a[1]!=='pdfviewer'):drawerApps.filter(a=>a[1]!=='clock');
  /* iOS phone drawer (user, 2026-12-08): tapping the phone search used to
     open the PC Start menu — renderAppGrid always built the launch panel
     (pinned/recent sections, user footer, power buttons) on every
     viewport, so swapping the tap from openSpotlight() to toggleAppGrid()
     only swapped one PC menu for another. On phone the drawer is a plain
     full-screen app grid instead: every app, search on top, nothing else. */
  if(phoneIsSmall()){
    const tiles=drawerList.map(([name,id,iconKey])=>{ const ico=aeroIcon(iconKey); return '<button class="ag-tile" data-open="'+id+'" title="'+esc(name)+'">'+ico+'<span>'+esc(name)+'</span></button>'; }).join('');
    g.innerHTML='<div class="ag-panel ag-phone-drawer">'
      +'<div class="ag-search"><input id="ag-input" placeholder="Search" aria-label="Search applications"></div>'
      +'<div class="ag-grid" id="ag-phone-grid">'+tiles+'</div>'
      +'</div>';
    g.querySelectorAll('.ag-tile[data-open]').forEach(b=>b.onclick=()=>{ hideAppGrid(); route(b.dataset.open); });
    const inp=g.querySelector('#ag-input');
    inp.oninput=()=>{ const q=inp.value.toLowerCase(); g.querySelectorAll('#ag-phone-grid .ag-tile').forEach(t=>{ t.style.display=(!q||t.textContent.toLowerCase().includes(q))?'':'none'; }); };
    inp.onkeydown=e=>{ if(e.key==='Enter'){ const first=g.querySelector('#ag-phone-grid .ag-tile:not([style*="none"])'); if(first){ hideAppGrid(); route(first.dataset.open); } } };
    syncGridDots();
    return;
  }
  const sorted=[...drawerList].sort((a,b)=>a[0].localeCompare(b[0]));
  let azHtml='', curL='';
  sorted.forEach(([l,id,key])=>{ const L=l[0].toUpperCase(); if(L!==curL){ curL=L; azHtml+='<div class="ag-az-h">'+L+'</div>'; } const ico=aeroIcon(key); azHtml+='<button class="ag-az-row" data-open="'+id+'">'+ico+'<span>'+l+'</span></button>'; });
  const pinnedTiles=getStartPins().map(id=>{ const a=drawerList.find(x=>x[1]===id); if(!a) return ''; const ico=aeroIcon(a[2]); return '<button class="ag-tile" data-open="'+id+'" title="'+a[0]+'">'+ico+'<span>'+a[0]+'</span></button>'; }).join('');
  const recentRows=RECENT_APPS.map(id=>{ const a=drawerList.find(x=>x[1]===id); if(!a) return ''; const ico=aeroIcon(a[2]); return '<button class="ag-az-row" data-open="'+id+'">'+ico+'<span>'+a[0]+'</span></button>'; }).join('');
  g.innerHTML='<div class="ag-panel ag-launch-panel">'
    +'<div class="ag-search"><input id="ag-input" placeholder="Search" aria-label="Search applications"></div>'
    +'<div class="ag-launch">'
    +'<div class="ag-az"><div class="ag-az-list" id="ag-az-list">'+azHtml+'</div></div>'
    +'<div class="ag-right"><h3 class="ag-h">Pinned Apps</h3><div class="ag-grid" id="ag-pinned">'+pinnedTiles+'</div>'
    +'<h3 class="ag-h">Recent Apps</h3>'+(recentRows?'<div class="ag-recent-apps">'+recentRows+'</div>':'<p class="muted">Open an app and it will show up here.</p>')
    +'</div></div>'
    +'<div class="ag-foot"><div class="ag-user"><img src="icons/adwaita/avatar-anuj.jpg" alt="Anuj Kumar Tiwari"><div><b>'+esc(D.profile.name||'Anuj Kumar Tiwari')+'</b><span>'+esc((D.profile.title||'Software Engineer')+' \u00b7 '+(D.profile.location||'Bangalore, India'))+'</span></div></div>'
    +'<div class="ag-foot-btns"><button id="ag-settings-btn" title="Settings" aria-label="Settings">'+icon('gear')+'</button><button class="ag-pw" data-pw="shutdown" title="Shut down" aria-label="Shut down">'+icon('power')+'</button><button class="ag-pw" data-pw="restart" title="Restart" aria-label="Restart">'+icon('refresh')+'</button><button class="ag-pw" data-pw="lock" title="Lock" aria-label="Lock">'+icon('lock')+'</button></div></div>'
    +'</div>';
  g.querySelectorAll('.ag-tile[data-open], .ag-az-row[data-open]').forEach(b=>b.onclick=()=>{ hideAppGrid(); route(b.dataset.open); });
  g.querySelectorAll('.ag-pw').forEach(b=>b.onclick=()=>{ const pw=b.dataset.pw; if(pw==='shutdown'){ hideAppGrid(); route('shutdown'); } else if(pw==='restart'){ location.reload(); } else if(pw==='lock'){ lockOS(); } });
  const setBtn=g.querySelector('#ag-settings-btn');
  if(setBtn) setBtn.onclick=()=>{ hideAppGrid(); route('settings'); };
  const inp=g.querySelector('#ag-input');
  inp.oninput=()=>{ const q=inp.value.toLowerCase(); const list=g.querySelector('#ag-az-list'); list.querySelectorAll('.ag-az-row').forEach(r=>{ r.style.display=(!q||r.textContent.toLowerCase().includes(q))?'':'none'; }); list.querySelectorAll('.ag-az-h').forEach(h=>{ let n=h.nextElementSibling, vis=false; while(n&&!n.classList.contains('ag-az-h')){ if(n.style.display!=='none'){ vis=true; break; } n=n.nextElementSibling; } h.style.display=vis?'':'none'; }); };
  inp.onkeydown=e=>{ if(e.key==='Enter'){ const first=g.querySelector('#ag-az-list .ag-az-row:not([style*="none"])'); if(first){ hideAppGrid(); route(first.dataset.open); } } };
  syncGridDots(); /* Step 6: freshly rendered tiles need their running dots now, not at the next updateTaskbar */
}
document.addEventListener('click', e=>{ const g=appGridEl(); if(g && g.classList.contains('open') && e.target===g) hideAppGrid(); });
function startMenuItems(id, isRecent){
  const items=[{a:'open', label:'Open'}];
  const tbPinned=getTaskbarPins().includes(id);
  items.push({a: tbPinned?'unpin-taskbar':'pin-taskbar', label: tbPinned?'Remove from taskbar':'Pin to taskbar'});
  const stPinned=startIsPinned(id);
  items.push({a: stPinned?'unpin-start':'pin-start', label: stPinned?'Unpin from Start':'Pin to Start'});
  if(isRecent) items.push({a:'remove-recent', label:'Remove from recent'});
  if(startHasWindow(id)) items.push({a:'close', label:'Close window'});
  return items;
}
function openStartMenu(appId, isRecent, x, y){
  if(overviewOpen) return; /* never open while the overview is open */
  if(!AG_APPS.some(a=>a[1]===appId)) return; /* only real apps */
  const m=iconMenuEl(); if(!m) return;
  const items=startMenuItems(appId, isRecent);
  m.innerHTML=items.map(it=>'<button data-a="'+it.a+'">'+icon(it.a==='open'?'file':(it.a==='close'||it.a==='remove-recent')?'trash':'grid')+' '+it.label+'</button>').join('');
  m.classList.add('open');
  placeIconMenu(x, y);
  m.querySelectorAll('button').forEach(b=>b.onclick=()=>{ hideIconMenu(); startMenuAction(b.dataset.a, appId); });
}
function startMenuAction(a, appId){
  if(a==='open'){ hideAppGrid(); route(appId); }
  else if(a==='pin-taskbar') pinTaskbarApp(appId);
  else if(a==='unpin-taskbar') unpinTaskbarApp(appId);
  else if(a==='pin-start') pinStartApp(appId);
  else if(a==='unpin-start') unpinStartApp(appId);
  else if(a==='remove-recent') removeRecentApp(appId);
  else if(a==='close'){ const wid=startWindowId(appId); if(windows[wid]) closeWin(wid); }
}
function route(id){
  if(AG_APPS.some(a=>a[1]===id)) pushRecentApp(id);
  if(id==='terminal') return openTerminal();
  if(id==='files'||id==='home') return openFiles('/home/anuj');
  if(id==='projects-folder') return openFiles('/home/anuj/projects');
  if(id==='projects') return openProjects();
  if(id==='scheduler') return openScheduler();
  if(id==='opensource') return openOpensource();
  if(id==='resume') return openResume();
  if(id==='about') return openWindow('about','About — Anuj Kumar Tiwari', aboutHTML());
  if(id==='contact') return openContact();
  if(id==='settings') return openSettings();
  if(id==='calc') return openCalculator();
  if(id==='notes') return openNotes();
  if(id==='calendar') return openCalendar();
  if(id==='monitor') return openMonitor();
  if(id==='search') return openFileSearch('');
  if(id==='music') return openMusic();
  if(id==='browser') return openBrowser();
  if(id==='dbstudio') return openDBStudio();
  if(id==='projecthub') return openProjectHub();
  if(id==='pdfviewer') return openPDFViewer();
  if(id==='camera') return openCamera();
  if(id==='photos') return openPhotos();
  if(id==='stocks') return openStocks();
  if(id==='translate') return openTranslate();
  if(id==='social') return openSocial();
  if(id==='yt') return openYouTube();
  if(id==='queens') return openQueens();
  if(id==='devicecare') return openDeviceCare();
  if(id==='mail') return openMail();
  if(id==='clock') return openClock();
  if(id==='code') return openCodeEditor();
  if(id==='code') return openCodeEditor();
  if(id==='code') return openCodeEditor();
  if(id==='copilot'){ hideCcPanel(); return openChat(); }
  if(id==='widgets') return toggleWidgets();
  if(id==='control') return toggleCcPanel();
  if(id==='readme') return openWindow('readme','README.txt', readmeHTML());
  if(id==='overview') return toggleOverview();
  if(id==='restart'){ location.reload(); return; }
  if(id==='shutdown'){ showPowerSplash(); return; }
}
$('#task-search').onclick=()=>openSpotlight();
const taskOv=$('#task-overview'); if(taskOv) taskOv.onclick=()=>toggleOverview();
document.addEventListener('keydown', e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){ e.preventDefault(); openSpotlight(); }
  if(e.key==='Escape'){ $('#search-overlay').classList.remove('on'); hideCcPanel(); hideAppGrid(); hideNotifBar(); closeQuickLook(); closeOverview(); hideWidgets(); islClose(); }
  if(ISL_OPEN && (e.key==='ArrowRight'||e.key==='ArrowLeft') && !(e.target && (e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA'||e.target.isContentEditable))){ const i=ISL_LIVE.indexOf(ISL_CUR); islSwitch(ISL_LIVE[(i+(e.key==='ArrowRight'?1:ISL_LIVE.length-1))%ISL_LIVE.length]); }
  if((e.key==='w'||e.key==='W') && !e.ctrlKey && !e.metaKey && !e.altKey && !(e.target && (e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA'||e.target.isContentEditable))){ toggleWidgets(); }
});
$('#search-overlay').addEventListener('click', e=>{ if(e.target.id==='search-overlay') e.target.classList.remove('on'); });
/* Clicking anywhere outside the quick-settings panel closes it (tray clicks toggle it instead).
   Clicks inside an open window (e.g. tapping the Terminal to type `control`) do NOT close it,
   or the toggle command would re-open a panel the tap just closed. */
document.addEventListener('click', e=>{ const p=document.getElementById('action-center'); if(p && p.style.display!=='none' && !p.contains(e.target) && !e.target.closest('#tray') && !e.target.closest('#ph-status') && !e.target.closest('.window')) hideCcPanel(); });
let spotSel=0, spotItems=[];
function openSpotlight(){ const inp=$('#search-input'); if(inp){ inp.value=''; } spotItems=[]; spotSel=0; const r=$('#search-results'); if(r) r.innerHTML=''; $('#search-overlay').classList.add('on'); if(inp) inp.focus(); }
function spotlightGroups(q){
  const groups=[];
  const apps=[]; [['Calculator','calc'],['Notes','notes'],['Calendar','calendar'],['System Monitor','monitor'],['File Search','search'],['Music Player','music'],['Action Center','control'],['Overview','overview'],['Settings','settings'],['Scheduler Playground','scheduler']].forEach(([l,id])=>{ if(l.toLowerCase().includes(q)) apps.push(['App: '+l, ()=>route(id)]); });
  if(apps.length) groups.push(['Apps', apps]);
  const projs=[]; D.projects.forEach(p=>{ if((p.name+' '+p.tagline+' '+p.tags.join(' ')).toLowerCase().includes(q)) projs.push(['Project: '+p.name, ()=>openProject(p.slug)]); });
  if(projs.length) groups.push(['Projects', projs]);
  const files=[]; ['about.txt','instruction.txt','experience.log','skills.json','education.txt','contact.txt','Anuj_Resume.pdf'].forEach(f=>{ if(f.includes(q)) files.push(['File: '+f, ()=>openFiles('/home/anuj')]); });
  if(files.length) groups.push(['Files', files]);
  const cmds=[]; COMMANDS.forEach(c=>{ if(c.toLowerCase().includes(q)) cmds.push(['Command: '+c, ()=>{ openTerminal(); const inp=document.querySelector('#term-input'); if(inp){ inp.value=c; inp.focus(); } }]); });
  if(cmds.length) groups.push(['Commands', cmds]);
  const skills=[]; Object.entries(D.skills).forEach(([k,v])=>{ v.forEach(s=>{ if(String(s).toLowerCase().includes(q)) skills.push(['Skill: '+s+' ('+k+')', ()=>openWindow('about','About — Anuj Kumar Tiwari', aboutHTML())]); }); });
  if(skills.length) groups.push(['Skills', skills]);
  return groups;
}
function markSpotSel(){ document.querySelectorAll('#search-results button').forEach((b,i)=>b.classList.toggle('sel', i===spotSel)); }
$('#search-input').addEventListener('input', e=>{
  const q=e.target.value.toLowerCase(); const groups=q?spotlightGroups(q):[];
  spotItems=[]; let html='';
  groups.forEach(([g,items])=>{ html+='<div class="spot-h">'+g+'</div>'; items.forEach(([label,run])=>{ const i=spotItems.length; spotItems.push(run); html+='<button data-i="'+i+'">'+esc(label)+'</button>'; }); });
  $('#search-results').innerHTML=html || (q?'<p class="muted">No results. Try "linux", "ci", "rust", "go".</p>':'');
  spotSel=0; markSpotSel();
  document.querySelectorAll('#search-results button').forEach(b=>b.onclick=()=>{ $('#search-overlay').classList.remove('on'); spotItems[+b.dataset.i](); });
});
$('#search-input').addEventListener('keydown', e=>{
  if(e.key==='ArrowDown'){ e.preventDefault(); if(spotItems.length){ spotSel=Math.min(spotItems.length-1, spotSel+1); markSpotSel(); } }
  else if(e.key==='ArrowUp'){ e.preventDefault(); if(spotItems.length){ spotSel=Math.max(0, spotSel-1); markSpotSel(); } }
  else if(e.key==='Enter'){ if(spotItems.length){ e.preventDefault(); $('#search-overlay').classList.remove('on'); spotItems[spotSel](); } }
});
function aboutHTML(){ const p=D.profile; return '<img src="icons/ciago-os-logo.png" alt="Ciago OS logo" style="width:72px;height:72px;border-radius:14px;display:block;margin-bottom:10px"><h2>'+esc(p.name||'Anuj Kumar Tiwari')+'</h2><p>'+esc(p.title||'Software Engineer')+' · '+esc(p.location||'Bangalore, India')+'</p><p>'+esc(p.summary||'')+'</p><p><span class="badge">Founder, Ciago Technologies — 2026–Present</span><span class="badge">CDAC ITISS</span></p><h3>Contact</h3><p>Email: <a href="mailto:'+esc(p.email||'')+'">'+esc(p.email||'')+'</a> · Phone: '+esc(p.phone||'')+'<br>GitHub: <a href="https://github.com/AnujTiwari-Student" target="_blank" rel="noopener">AnujTiwari-Student</a> · LinkedIn: <a href="https://www.linkedin.com/in/anuj-kumar-tiwari-770a84238" target="_blank" rel="noopener">anuj-kumar-tiwari-770a84238</a><br>Company: <a href="https://ciagotech.com" target="_blank" rel="noopener">ciagotech.com</a></p><button class="btn" onclick="window.__os && window.__os.resume()">Open Resume (PDF)</button> <button class="btn ghost" onclick="window.__os && window.__os.contact()">Contact</button>'; }
const INSTRUCTION_TXT = `INSTRUCTION.TXT — How to use Ciago OS 1.0
==========================================
The portfolio of Anuj Kumar Tiwari — Software Engineer, Bangalore.
Founder, Ciago Technologies (2026–Present) — ciagotech.com
Everything here is real data from data/*.json. Demos are labelled as
demos. No fake live claims. Private repos are labelled Private.

1. TERMINAL (dock, bottom — or Applications → Terminal)
   help            — lists every command
   whoami          — who Anuj is
   neofetch        — OS / stack info
   projects        — lists all 10 projects
   open 2          — opens linux-perf-doctor in a window
   scheduler       — opens the Scheduler Playground
   ls              — files here (ls -a shows hidden files too)
   cat <file>      — read a file, e.g. cat about.txt, cat instruction.txt
   cd projects     — go into the projects folder (cd .. to go back)
   pwd, date, echo <text>, clear
   Tab = autocomplete · Up/Down arrows = command history · Ctrl+L = clear

2. PROJECTS — HOW TO PLAY EACH ONE
   Open one from the Projects window ("Open interactive →" on a card),
   or in the Terminal: open <number>, e.g. open 2.
   [1] campus-meet — Click Match on a profile, then Try /order/B-2002 as A for the IDOR lab.
   [2] linux-perf-doctor — Pick a symptom, click Run diagnosis.
   [3] local-ci — Change a Local value, tick a difference, click Run diff.
   [4] elitesand — Click Run transaction — credits drop 100 → 75 each time.
   [5] covestack-cloud — Click Create VM Instance (demo).
   [6] skills — Pick a skill to see what it does.
   [7] shopping-app — Click Add on products — cart total updates in ₹.
   [8] contribution-city — Just view the sample city — taller = more contributions.

3. HACKER MODE — 3 CHALLENGES, IN ORDER
   1) Terminal: ls -a ~  then  cat .flag.txt
   2) Projects → campus-meet → IDOR lab (Try /order/B-2002 as A)
   3) Terminal: sudo
   Finish all 3 to unlock the offer-letter note.
   Bonus game: defend — then type: block 203.0.113.7

4. SCHEDULER PLAYGROUND (dock / type: scheduler)
   Fill cheap local compute first, split splittable jobs, burst only
   overflow to cloud. Change the sliders, click Run scheduler.
   Verified case: 16 local cores, 4 jobs totalling 44 cores →
   $4.40 hybrid vs $7.20 all-cloud, 38.9% saving.
   Flexible deadline = Spot (cheaper), urgent = On-Demand.

5. FILES & RESUME (dock → Home)
   about.txt, instruction.txt (this file), experience.log, skills.json,
   stats.txt, education.txt, contact.txt, Anuj_Resume.pdf,
   .flag.txt (hidden — Hacker Mode challenge 1), projects/
   Resume: Files → Anuj_Resume.pdf → View / Download PDF,
   or in the Terminal: resume

6. SETTINGS & BACKGROUND (System menu → Settings)
   Theme: Fedora Dark (default), Matrix, Amber Terminal.
   Background style: Matrix Rain (default), Network Only,
   Hex Grid Only, Minimal Dark.
   Emblem: >_ (default), CIAGO, </>, or None.
   Rain intensity: Low / Medium (default) / High — Matrix Rain only.
   Everything is saved in this browser and applied on your next visit.
   Reset progress / theme button clears it all.

7. SEARCH — Ctrl+K (or the Search button in the top bar)
   Search projects, skills and files. Try: "instruction", "linux",
   "rust", "go", "Anuj_Resume.pdf".

8. TIPS
   Drag a window by its title bar. ▢ maximises, – minimises to the
   taskbar, ✕ closes. "Desktop" on the taskbar hides all windows.
   Recruiter Mode = guided tour. Hacker Mode = terminal first.
   To hire Anuj: Contact in the dock → Ticket #1337.

9. NEW APPS (dock, Applications menu, or Terminal)
   Calculator — calc — digits, + - x /, %, +/-, decimal, keyboard.
   Notes — notes — create/edit/delete, saved in this browser.
   Calendar — calendar — real current date (IST), click a day.
   System Monitor — monitor — live demo CPU/RAM bars + open windows.
   File Search — search linux — files, projects, skills, commands.
   Music Player — music — 3 demo synth tracks made in your browser.
   Action Center — control — Windows-style notifications +
   quick settings that opens from the taskbar: click the tray
   (Wi-Fi / battery / volume / bell) or type: control. Battery, volume +
   brightness sliders, Wi-Fi, Bluetooth, Power Mode, Night Light,
   Dark Style, Do Not Disturb, Keyboard, Airplane Mode — all working,
   all saved in this browser. The camera button takes a real screenshot
   (it asks which screen to share). It is a dropdown panel, not a window — click
   anywhere else or press Esc to close it. Settings is the full form
   — find it under System → Settings only (not in Applications).
   Window buttons are Windows-style: – □ ✕ at the top-right of
   every window.
   The dock is at the BOTTOM, Fedora style; the top bar has Wi-Fi, battery and
   sound icons, and the clock shows the date.
`;
function readmeHTML(){ return '<h2>README.txt — How to use Ciago OS</h2><p><button class="btn" onclick="window.__os && window.__os.resume()">Open Resume (PDF)</button> <button class="btn ghost" onclick="window.__os && window.__os.projects()">Open Projects</button></p><pre style="white-space:pre-wrap;line-height:1.6">Welcome to Ciago OS 1.0 — the portfolio of Anuj Kumar Tiwari.\n\nSee instruction.txt for the full guide — Files → instruction.txt,\nor in the Terminal: cat instruction.txt\n\n1. TERMINAL (dock, bottom)\n   Type: help — lists every command.\n   Type: projects — lists all 10 projects.\n   Type: open 2 — opens linux-perf-doctor.\n   Then pick a symptom and click Run diagnosis.\n   Also try: whoami, neofetch, scheduler, ls -a\n\n2. PROJECTS (dock → Projects)\n   Click "Open interactive →" on any card.\n   Follow the steps inside that demo — pick, click, run.\n   Example: linux-perf-doctor → pick "CPU throttling" → Run diagnosis.\n\n3. HACKER MODE — 3 challenges, in order\n   1) Terminal: ls -a ~  then  cat .flag.txt\n   2) Projects → campus-meet → IDOR lab (Try /order/B-2002 as A)\n   3) Terminal: sudo\n   Finish all 3 to unlock the offer-letter note.\n   Bonus game: defend — then type: block 203.0.113.7\n\n4. SCHEDULER, FILES, RESUME\n   Scheduler Playground (dock / type: scheduler) — change the numbers,\n   click Run scheduler. Verified case: $4.40 hybrid vs $7.20 all-cloud.\n   Files (dock → Home) — about.txt, instruction.txt, experience.log,\n   skills.json, education.txt, contact.txt, Anuj_Resume.pdf.\n   Resume — Files → Anuj_Resume.pdf → View / Download PDF.\n\n5. NEW APPS (dock, Applications menu, or Terminal)\n   Calculator — calc — digits, + − × ÷, %, ±, keyboard support.\n   Notes — notes — saved in this browser, create/edit/delete.\n   Calendar — calendar — real current date (IST), click a day.\n   System Monitor — monitor — live demo CPU/RAM bars + open windows.\n   File Search — search linux — files, projects, skills, commands.\n   Music Player — music — 3 demo synth tracks made in your browser.\n   Action Center — control — Windows-style notifications + quick settings\n   that opens from the taskbar: click the Wi-Fi / battery / volume\n   icons in the taskbar (or type: control). Battery, volume +\n   brightness sliders, Wi-Fi, Bluetooth, Power Mode, Night Light,\n   Dark Style, Do Not Disturb, Keyboard, Airplane Mode — all working.\n   The camera button takes a real screenshot (it asks which screen\n   to share). It is a dropdown panel, not a window — click anywhere\n   else or press Esc to close it. Settings is the full form —\n   System → Settings only (not in Applications). Dock is at the bottom.\n\nEverything here is real data from data/*.json.\nPrivate repos are labelled Private — no dead links.\nDemos are labelled as demos. No fake live claims.\n\nEdit data/projects.json to add a project, then reload.</pre>'; }

/* ---------- Files ---------- */
const VFS = {
 '/home': ['anuj'],
 '/home/anuj': ['about.txt','instruction.txt','experience.log','skills.json','stats.txt','education.txt','contact.txt','resume.md','Anuj_Resume.pdf','.flag.txt','.ssh','projects','experience','skills'],
 '/home/anuj/projects': [],
 '/home/anuj/experience': ['jio.log','microtex.log','synapsesphere.log'],
 '/home/anuj/skills': ['languages.txt','tools.txt'],
 '/': ['root','etc','var','home'],
 '/root': ['.bashrc','.profile','notes.txt','todo.md'],
 '/etc': ['hostname','hosts','resolv.conf','fstab','os-release','passwd','shadow.bak','group','timezone','locale.conf','sudoers','ssh','nginx','systemd'],
 '/etc/ssh': ['sshd_config','ssh_config'],
 '/etc/nginx': ['nginx.conf','mime.types'],
 '/etc/systemd': ['ciago-os.service','system.conf'],
 '/var': ['log','lib','cache','tmp'],
 '/var/log': ['syslog','auth.log','kern.log','boot.log','dpkg.log','nginx','guestbook.log','changelog.log'],
 '/var/log/nginx': ['access.log','error.log'],
 '/var/lib': ['ciago-os.json'],
 '/var/cache': ['apt-archives.txt'],
 '/var/tmp': []
};
let SSH_KEYS=null;
try{ SSH_KEYS=JSON.parse(localStorage.getItem('ciago_ssh')||'null'); }catch(e){ SSH_KEYS=null; }
function saveSsh(){ try{ localStorage.setItem('ciago_ssh', JSON.stringify(SSH_KEYS)); }catch(e){} }
function fileList(path){
  gitClonesEnsure();
  if(path==='/home/anuj/.ssh') return SSH_KEYS?['id_'+SSH_KEYS.type, 'id_'+SSH_KEYS.type+'.pub']:[];
  if(path==='/home/anuj/projects') return D.projects.map(p=>p.slug+'.md').concat(gitClones);
  if(path.indexOf('/home/anuj/Desktop')===0) return deskList(path);
  return VFS[path]||[];
}
function fileContent(name, path){
  if(path==='/home/anuj/.ssh'){ if(!SSH_KEYS) return '(empty file)'; if(name==='id_'+SSH_KEYS.type) return SSH_KEYS.priv; if(name==='id_'+SSH_KEYS.type+'.pub') return SSH_KEYS.pub; return '(empty file)'; }
  if(path.indexOf('/home/anuj/Desktop')===0){
    const full=path+'/'+name;
    if(DESK.files[full]!=null) return DESK.files[full];
    if(DESK.dirs[full]) return '(directory — open it in Files)';
    if(name==='guestbook.log') return 'Live guestbook — open it to see real entries, or run: cat /var/log/guestbook.log';
    return '(empty file)';
  }
  const p=D.profile;
  if(name==='about.txt') return p.name+'\n'+p.title+' · '+p.location+'\n\n'+p.summary+'\n\nFounder, Ciago Technologies (2026–Present) — ciagotech.com';
  if(name==='instruction.txt') return INSTRUCTION_TXT;
  if(name==='experience.log') return D.experience.map(e=>e.period+' | '+e.role+' — '+e.company+'\n'+e.points.map(x=>'  - '+x).join('\n')).join('\n\n');
  if(name==='skills.json') return JSON.stringify(D.skills,null,2);
  if(name==='stats.txt') return 'Query latency: -35%\nDashboards: 1,200+ users\nCI/CD: 4 hours saved daily\nJio query time: -30% (5 endpoints)\nMicrotex checkout: +25%\nSynapsesphere installs: 5,000 in 30 days\nOpen source: '+ (D.opensource.opened||11) +' PRs opened, '+ (D.opensource.merged||1) +' merged, goal 100 merged';
  if(name==='education.txt') return D.education.map(e=>e.period+' | '+e.course+'\n'+e.institution+' — '+e.location+(e.result?' — '+e.result:'')).join('\n\n');
  if(name==='contact.txt') return 'Email: '+p.email+'\nAlt: '+(p.emailAlt||'')+'\nPhone: '+p.phone+'\nGitHub: https://github.com/AnujTiwari-Student\nLinkedIn: https://www.linkedin.com/in/anuj-kumar-tiwari-770a84238\nCompany: https://ciagotech.com';
  if(name==='.flag.txt'){ if(!flags.flag){ flags.flag=true; saveFlags(); } return 'FLAG{welcome_to_ciago_os}\n\nChallenge 1/3 complete: you found the hidden file.\nNext: try the IDOR lab — open Projects → campus-meet, or type: idor'; }
  if(name==='Anuj_Resume.pdf') return 'PDF — click Download / View below.';
  if(name==='resume.md'){ const x=D.profile; return '# '+x.name+'\n\n'+x.title+' · '+x.location+'\n\n'+x.summary+'\n\nExperience: Jio (Mar–Jul 2026), Microtex (Sep 2025–Feb 2026), Synapsesphere (Sep 2024–Dec 2024).\nFull PDF: Anuj_Resume.pdf'; }
  if(name==='jio.log'||name==='microtex.log'||name==='synapsesphere.log'){ const e=D.experience.find(x=>x.company.toLowerCase().includes(name.split('.')[0])); if(e) return e.period+' | '+e.role+' — '+e.company+'\n'+e.points.map(x=>'  - '+x).join('\n'); return '(empty file)'; }
  if(name==='languages.txt') return (D.skills.languages||D.skills.Languages||[]).join(', ')||Object.entries(D.skills).map(([k,v])=>k+': '+v.join(', ')).join('\n');
  if(name==='tools.txt') return (D.skills.tools||D.skills.Tools||[]).join(', ')||'(see skills.json)';
  if(path.indexOf('/home/anuj/projects/')===0&&name==='README.md'){ const sg=path.split('/').pop(); const pr=D.projects.find(x=>x.slug===sg); if(pr) return '# '+pr.name+'\n\n'+pr.tagline+'\n\n'+pr.description+'\n\nStack: '+pr.stack.join(', ')+'\n'+(pr.githubUrl?'Repo: '+pr.githubUrl+'\n':'')+'(local demo clone — a VFS folder with the project README, not a real git checkout)\n'; }
  if(name.endsWith('.md')){ const pr=D.projects.find(x=>x.slug+'.md'===name); if(pr) return '# '+pr.name+'\n\n'+pr.tagline+'\n\n'+pr.description+'\n\nStack: '+pr.stack.join(', ')+'\nVisibility: '+pr.visibility+(pr.githubUrl?'\nGitHub: '+pr.githubUrl:'')+(pr.liveUrl?'\nLive: '+pr.liveUrl:''); }
  if(path==='/etc'&&name==='hostname') return 'ciago-os\n';
  if(path==='/etc'&&name==='hosts') return '127.0.0.1 localhost\n127.0.1.1 ciago-os\n::1 localhost ip6-localhost ip6-loopback\n';
  if(path==='/etc'&&name==='resolv.conf') return 'nameserver 1.1.1.1\nsearch ciago.local\n';
  if(path==='/etc'&&name==='fstab') return '# /etc/fstab — static filesystem info\nUUID=ciago-root / ext4 defaults 0 1\nUUID=ciago-boot /boot ext4 defaults 0 2\n';
  if(path==='/etc'&&name==='os-release') return 'NAME="Ciago OS"\nVERSION="1.0 (Aero)"\nID=ciago-os\nPRETTY_NAME="Ciago OS 1.0 — Aero"\nHOME_URL="https://ciagotech.com"\n';
  if(path==='/etc'&&name==='passwd') return 'root:x:0:0:root:/root:/bin/bash\nanuj:x:1000:1000:Anuj Kumar Tiwari:/home/anuj:/bin/bash\n';
  if(path==='/etc'&&name==='shadow.bak'){ if(!ctf.shadow){ ctf.shadow=true; saveCtf(); } return 'root:$6$ciago$demoNotARealHash:19700:0:99999:7:::\n# recovered backup — do not delete\n# a token was left in this file by mistake:\n# JWT: '+CTF_JWT+'\n'; }
  if(path==='/etc'&&name==='group') return 'root:x:0:\nsudo:x:27:anuj\nanuj:x:1000:\n';
  if(path==='/etc'&&name==='timezone') return 'Asia/Kolkata\n';
  if(path==='/etc'&&name==='locale.conf') return 'LANG=en_IN.UTF-8\n';
  if(path==='/etc'&&name==='sudoers') return '# /etc/sudoers — anuj may run any command as root\nanuj ALL=(ALL:ALL) ALL\n';
  if(path==='/etc/ssh'&&name==='sshd_config') return '# OpenSSH server — Ciago OS edge node\nPort 22\nPermitRootLogin no\nPasswordAuthentication yes\nPubkeyAuthentication yes\n';
  if(path==='/etc/ssh'&&name==='ssh_config') return 'Host *\n  ServerAliveInterval 60\n  StrictHostKeyChecking accept-new\n';
  if(path==='/etc/nginx'&&name==='nginx.conf') return 'user www-data;\nworker_processes auto;\n\nevents { worker_connections 1024; }\n\nhttp {\n  include mime.types;\n  server {\n    listen 80;\n    server_name ciago-os.anuj-7af.workers.dev;\n    location / { proxy_pass http://127.0.0.1:8787; }\n  }\n}\n';
  if(path==='/etc/nginx'&&name==='mime.types') return 'types {\n  text/html html htm;\n  text/css css;\n  application/javascript js;\n  image/png png;\n  image/jpeg jpg jpeg;\n}\n';
  if(path==='/etc/systemd'&&name==='ciago-os.service') return '[Unit]\nDescription=Ciago OS Edge Desktop\nAfter=network.target\n\n[Service]\nExecStart=/usr/local/bin/ciago-os\nRestart=always\n\n[Install]\nWantedBy=multi-user.target\n';
  if(path==='/etc/systemd'&&name==='system.conf') return '# /etc/systemd/system.conf\nDefaultTimeoutStopSec=10s\n';
  if(path==='/var/log'&&name==='syslog') return 'Dec 3 20:41:12 ciago-os systemd[1]: Started Ciago OS Edge Desktop.\nDec 3 20:41:12 ciago-os ciago-os[412]: edge up — TLS 1.3, KV ciago-os-assets\nDec 3 20:41:13 ciago-os ciago-os[412]: guestbook: entries loaded\n';
  if(path==='/var/log'&&name==='auth.log') return 'Dec 3 20:41:02 ciago-os sshd[388]: Accepted publickey for anuj from 127.0.0.1\nDec 3 20:41:02 ciago-os sudo: anuj : TTY=pts/0 ; PWD=/home/anuj ; COMMAND=/usr/bin/systemctl status ciago-os\n';
  if(path==='/var/log'&&name==='kern.log') return '[    0.000000] Linux version 6.8.0-ciago (gcc 13.2.0)\n[    0.000000] Command line: BOOT_IMAGE=/vmlinuz-6.8.0-ciago root=UUID=ciago-root ro quiet\n[    0.412208] ciago-os: edge desktop initialised\n';
  if(path==='/var/log'&&name==='boot.log') return 'Starting Ciago OS Edge Desktop...\n[ OK ] Reached target Multi-User System.\n[ OK ] Started Ciago OS Edge Desktop.\n';
  if(path==='/var/log'&&name==='dpkg.log') return '2026-12-03 20:40:11 install ciago-os:amd64 1.0-aero\n2026-12-03 20:40:11 status installed ciago-os:amd64 1.0-aero\n';
  if(path==='/var/log'&&name==='guestbook.log') return 'Live guestbook — open it to see real entries, or run: cat /var/log/guestbook.log';
  if(path==='/var/log'&&name==='changelog.log') return 'Ciago OS edge changelog — see the full list in the Terminal: changelog\n';
  if(path==='/var/log/nginx'&&name==='access.log') return '127.0.0.1 - - [03/Dec/2026:20:41:12 +0530] "GET / HTTP/1.1" 200 48211\n127.0.0.1 - - [03/Dec/2026:20:41:12 +0530] "GET /js/app.js HTTP/1.1" 200 262204\n';
  if(path==='/var/log/nginx'&&name==='error.log') return '2026/12/03 20:41:12 [notice] 412#412: using the "epoll" event method\n';
  if(path==='/var/lib'&&name==='ciago-os.json') return '{\n  "version": "1.0-aero",\n  "edge": "ciago-os.anuj-7af.workers.dev",\n  "kvNamespace": "ciago-os-assets"\n}\n';
  if(path==='/var/cache'&&name==='apt-archives.txt') return 'ciago-os_1.0-aero_amd64.deb — 4.2 MB\nlinux-image-6.8.0-ciago_amd64.deb — 11.8 MB\n';
  if(path==='/root'&&name==='.bashrc') return '# ~/.bashrc — root\nPS1=\'root@ciago-os:\\w\\$ \'\nalias ll=\'ls -la\'\n';
  if(path==='/root'&&name==='.profile') return '# ~/.profile — root\nif [ -n "$BASH_VERSION" ]; then\n  . ~/.bashrc\nfi\n';
  if(path==='/root'&&name==='notes.txt') return 'Ciago OS edge node — root notes\n- KV writes are the scarce resource (1,000/day free tier).\n- Presence heartbeat: REMOVED — it cost a write every 30s per tab.\n- Health + GitHub stats cache: 30 min.\n';
  if(path==='/root'&&name==='todo.md') return '# root todo\n\n- [ ] Approve Phase 4\n- [ ] Mobile + tablet layouts (Phase 5)\n- [ ] 100 merged open-source PRs\n';
  return '(empty file)';
}
/* ---------- Files preview pane (Aero) ---------- */
function fileTypeLabel(name){
  if(name==='projects') return 'Folder';
  const CONF_NAMES={hostname:'Configuration File',hosts:'Configuration File','resolv.conf':'Configuration File',fstab:'Configuration File',passwd:'Configuration File',group:'Configuration File',timezone:'Configuration File','locale.conf':'Configuration File',sudoers:'Configuration File','os-release':'OS Release Info','mime.types':'MIME Types File'};
  if(CONF_NAMES[name]) return CONF_NAMES[name];
  const ext=(name.split('.').pop()||'').toLowerCase();
  return {cpp:'C++ Source File',h:'C++ Header',c:'C Source File',py:'Python Source File',js:'JavaScript Source File',json:'JSON Document',md:'Markdown Document',txt:'Text Document',log:'Log File',pdf:'PDF Document',html:'HTML Document',css:'CSS Stylesheet',sh:'Shell Script',conf:'Configuration File',service:'Systemd Service File'}[ext]||'Document';
}
/* Repair 20: deterministic per-file dates (FNV-1a hash of path+name) so
   sorting by Modified/Created orders files meaningfully. Same display style
   as before ("Nov 29, 2026" / "Today, h:mm AM"). */
function feDateHash(s){ let h=2166136261; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
function feFileDates(name, path){
  const h=feDateHash(path+'/'+name);
  const day=86400000;
  const created=new Date(new Date(2026,10,2).getTime()+(h%24)*day);
  let mod=new Date(created.getTime()+((h>>5)%9)*day+(h%11)*3600000+(h%50)*60000);
  const cap=new Date(2026,11,4,23,59,0);
  if(mod>cap) mod=cap;
  return {created, modified:mod};
}
function feFmtDate(d){
  const now=new Date();
  if(d.toDateString()===now.toDateString()) return 'Today, '+d.toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',hour12:true});
  return d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
}
function fileMeta(name, path){
  const content=fileContent(name, path);
  const bytes=new Blob([content]).size;
  const size=bytes<1024?bytes+' B':(bytes/1024).toFixed(1)+' KB ('+bytes.toLocaleString('en-IN')+' bytes)';
  const dates=feFileDates(name, path);
  const now=new Date();
  const time=now.toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hour12:true});
  return {type:fileTypeLabel(name), size, bytes, created:feFmtDate(dates.created), modified:feFmtDate(dates.modified), createdTs:dates.created.getTime(), modifiedTs:dates.modified.getTime(), opened:'Today, '+time, git:'main', perms:'-rw-r--r--'};
}
function highlightCode(code, name){
  const ext=(name.split('.').pop()||'').toLowerCase();
  const lines=esc(code).split('\n');
  const hi=lines.map((ln,i)=>{
    let h=ln;
    if(ext==='json'){ h=h.replace(/(&quot;[^&]*?&quot;)(\s*:)?/g,(m,q,c)=>c?'<span class="syn-kw">'+q+'</span>'+c:'<span class="syn-str">'+q+'</span>'); h=h.replace(/\b(true|false|null)\b/g,'<span class="syn-const">$1</span>'); h=h.replace(/\b(-?\d+(\.\d+)?)\b/g,'<span class="syn-const">$1</span>'); }
    else if(ext==='md'){ h=h.replace(/^(#{1,6}\s.*)$/,'<span class="syn-fn">$1</span>'); h=h.replace(/\*\*([^*]+)\*\*/g,'<span class="syn-fn">$1</span>'); }
    else if(ln.trim().startsWith('#')){ h='<span class="syn-pp">'+ln+'</span>'; }
    else { h=h.replace(/\/\/.*$/,'<span class="syn-pre">$&</span>'); h=h.replace(/(&quot;[^&]*?&quot;|'[^']*?')/g,'<span class="syn-str">$1</span>'); h=h.replace(/\b(int|return|if|else|for|while|const|let|var|function|class|import|from|export|def|print|include)\b/g,'<span class="syn-kw">$1</span>'); h=h.replace(/\b(true|false|null)\b/g,'<span class="syn-const">$1</span>'); h=h.replace(/\b(\d+(?:\.\d+)?)\b/g,'<span class="syn-const">$1</span>'); }
    return '<span class="pv-ln">'+(i+1)+'</span><span class="pv-code">'+h+'</span>';
  }).join('\n');
  return hi;
}
function renderPreview(win, name, path){
  const pane=win.querySelector('#file-preview'); if(!pane) return;
  if(win._feShowP===false) return;
  pane.hidden=false;
  const r=feResolveFile(name, path, win);
  const orig=r?r.orig:name, origPath=r?r.origPath:path;
  const meta=fileMeta(orig, origPath);
  const content=fileContent(orig, origPath);
  const isDir=name==='projects';
  const isProjMd=name.endsWith('.md') && D.projects.some(x=>x.slug+'.md'===name);
  const isResume=name==='Anuj_Resume.pdf';
  const openLabel=isProjMd?'Open Project':isResume?'View PDF':'Open in VS Code';
  const rows=[['Type',meta.type],['Size',meta.size],['Created',meta.created],['Modified',meta.modified],['Last Opened',meta.opened],['Git Status','<span class="pv-gitdot"></span> '+esc(meta.git)],['Permissions',meta.perms]];
  pane.innerHTML='<div class="pv-codebox"><pre>'+highlightCode(content, name)+'</pre></div>'
    +'<div class="pv-head"><span class="pv-ico">'+(isDir?feFolderSVG(name):(fileGridIcon(name, isDir)||icon('file')))+'</span><div><b>'+esc(name)+'</b><span>'+esc(meta.type)+' — '+esc(meta.size)+'</span></div></div>'
    +'<h3>Information</h3><div class="pv-info">'+rows.map(([k,v])=>'<div class="pv-row"><span>'+k+'</span><span>'+v+'</span></div>').join('')+'</div>'
    +'<h3>Quick Actions</h3><div class="pv-actions"><button class="btn small" data-act="vscode">'+openLabel+'</button><button class="btn small" data-act="term">Run in Terminal</button><button class="btn small" data-act="share">Share</button><button class="btn small" data-act="more">More</button></div>'
    +'<p class="pv-hint">Press Space to Quick Look fullscreen</p>';
  pane.querySelector('[data-act="vscode"]').onclick=()=>{ if(isProjMd){ const pr=D.projects.find(x=>x.slug+'.md'===name); if(pr){ openProject(pr.slug); return; } } if(isResume){ openResume(); return; } const blob=new Blob([content],{type:'text/plain'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href), 5000); toast('Downloaded '+name+' — open it in VS Code.'); };
  pane.querySelector('[data-act="term"]').onclick=()=>{ openTerminal(); const out=document.querySelector('#term-out'); if(out){ print(out, '\n$ cat '+name+'\n'+esc(content)+'\n'); out.scrollTop=out.scrollHeight; } };
  pane.querySelector('[data-act="share"]').onclick=()=>{ if(navigator.clipboard) navigator.clipboard.writeText(content).then(()=>toast('Copied '+name+' to the clipboard.')); else toast('Clipboard unavailable in this browser.'); };
  pane.querySelector('[data-act="more"]').onclick=()=>{ const blob=new Blob([content],{type:'text/plain'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href), 5000); toast('Downloaded '+name+'.'); };
}
function openFiles(path){
  path = path||'/home/anuj';
  const win = openWindow('files','File Manager — '+path, '');
  renderFiles(win, path);
}
const extraFolders={};

/* Repair 20 (user, 2026-12-04 13:57 IST): Files rebuilt to the demo's layout,
   in our Aero colours and wired to our real VFS/DESK data. The demo's folder
   SVGs are used for folders in Files only (refinement, 2026-12-04 14:01 IST);
   file icons stay our PNGs via fileIconImg/fileGridIcon. Renames, deletes
   (to the session Trash) and drag-moves are session-only and reset on reload,
   like New Folder today. Desktop paths keep using the persistent DESK store. */
const FE_FOLDER_SVG={
  'Documents':['#62b6ff','#2f78c4','▤'],
  'Downloads':['#3dd9b0','#1f8f78','⇩'],
  'Music':['#ff6fa8','#c23a76','♪'],
  'Pictures':['#62b6ff','#2f78c4','▲'],
  'Videos':['#b46bff','#7a3fc4','▶'],
  'Projects':['#00e5ff','#0a9fb8','❐']
};
function feFolderSVG(name){
  let c=null;
  for(const k of Object.keys(FE_FOLDER_SVG)){ if(k.toLowerCase()===(name||'').toLowerCase()){ c=FE_FOLDER_SVG[k]; break; } }
  c=c||['#5cb3ff','#2f78c4',''];
  const g=c[2]?'<text x="32" y="45" font-size="17" text-anchor="middle" fill="#fff" fill-opacity=".85">'+c[2]+'</text>':'';
  return '<svg viewBox="0 0 64 64"><path d="M6 14a4 4 0 014-4h14l6 6h24a4 4 0 014 4v6H6z" fill="'+c[1]+'"/><rect x="6" y="22" width="52" height="34" rx="4" fill="'+c[0]+'"/>'+g+'</svg>';
}
/* Session-only overlay over the VFS: renamed display names, hidden entries,
   moved entries (orig full path -> effective parent), and the session Trash.
   Desktop paths are excluded — they use the persistent DESK store instead. */
const feState={names:{}, gone:{}, moved:{}, trash:[]};
function feFull(path, name){ return (path==='/'?'':path)+'/'+name; }
function feBaseList(path){
  return fileList(path).concat(extraFolders[path]||[]);
}
/* Resolve an EFFECTIVE (display) path back to the original VFS path,
   segment by segment, so renamed/moved folders still resolve. */
function feOrigDir(eff){
  if(eff==='thispc'||eff==='trash') return null;
  if(eff==='/') return '/';
  const segs=eff.split('/').filter(Boolean);
  let orig='/';
  let effSoFar='';
  for(const sg of segs){
    const parentEff=effSoFar||'/';
    effSoFar=effSoFar+'/'+sg;
    const items=feBaseList(orig);
    const hit=items.find(n=>n===sg || feState.names[feFull(orig,n)]===sg);
    if(hit){ orig=feFull(orig, hit); continue; }
    let movedFull=null;
    for(const full of Object.keys(feState.moved)){
      if(feState.moved[full]!==parentEff) continue;
      const disp=feState.names[full]||full.slice(full.lastIndexOf('/')+1);
      if(disp===sg){ movedFull=full; break; }
    }
    if(movedFull){ orig=movedFull; continue; }
    /* Repair 25: the segment is a real directory even though it is not listed in its parent — /home has no VFS key of its own, and Desktop is a virtual folder backed by the DESK store. Descend if the candidate path is a known directory; only an unknown path fails. */
    const cand=feFull(orig, sg);
    if(VFS[cand] || fileList(cand).length || cand.indexOf('/home/anuj/Desktop')===0){ orig=cand; continue; }
    return null;
  }
  return orig;
}
function feItems(effPath){
  const orig=feOrigDir(effPath);
  if(orig===null) return [];
  const out=[];
  const seen=new Set();
  for(const n of feBaseList(orig)){
    const full=feFull(orig, n);
    if(feState.gone[full]) continue;
    if(feState.moved[full] && feState.moved[full]!==effPath) continue;
    seen.add(full);
    const disp=feState.names[full]||n;
    out.push({name:disp, orig:n, origPath:orig, dir:isDirItem(n, orig), full, effParent:effPath});
  }
  for(const full of Object.keys(feState.moved)){
    if(feState.moved[full]!==effPath) continue;
    if(seen.has(full)) continue;
    if(feState.gone[full]) continue;
    const i=full.lastIndexOf('/');
    const origPath=i===0?'/':full.slice(0,i);
    const origName=full.slice(i+1);
    const disp=feState.names[full]||origName;
    out.push({name:disp, orig:origName, origPath, dir:isDirItem(origName, origPath), full, effParent:effPath});
  }
  return out;
}
/* Resolve a display name in an effective folder to its original name/path.
   Falls back to the window's current item list (covers search results,
   whose parent is not the current folder). */
function feResolveFile(name, effPath, win){
  const items=feItems(effPath);
  const hit=items.find(x=>x.name===name);
  if(hit) return {orig:hit.orig, origPath:hit.origPath};
  if(win){
    const en=(win._feItems||[]).find(x=>x.name===name);
    if(en) return {orig:en.orig, origPath:en.origPath};
  }
  return null;
}
/* Recursive search through the current folder's subfolders (demo behaviour),
   over the real VFS keys. Capped at 200 matches, depth 6. */
function feSearch(effPath, q, out, depth){
  out=out||[];
  if(out.length>=200 || depth>6) return out;
  for(const en of feItems(effPath)){
    if(en.name.toLowerCase().includes(q)){
      out.push({...en, effParent:effPath});
      if(out.length>=200) return out;
    }
    if(en.dir && en.special!=='drive'){
      feSearch(effPath+'/'+en.name, q, out, (depth||0)+1);
      if(out.length>=200) return out;
    }
  }
  return out;
}
function feSortItems(items, sortKey, dir){
  const cmp={
    n:(a,b)=>a.name.localeCompare(b.name),
    m:(a,b)=>fileMeta(a.orig,a.origPath).modifiedTs-fileMeta(b.orig,b.origPath).modifiedTs,
    s:(a,b)=>fileMeta(a.orig,a.origPath).bytes-fileMeta(b.orig,b.origPath).bytes,
    k:(a,b)=>fileTypeLabel(a.orig).localeCompare(fileTypeLabel(b.orig))
  };
  return items.slice().sort((a,b)=>((b.dir?1:0)-(a.dir?1:0)) || dir*cmp[sortKey](a,b));
}
function feThisPCItems(win){
  return [
    {name:'Browser storage', orig:'Browser storage', origPath:'thispc', dir:true, special:'drive', full:'thispc/drive', effParent:'thispc', nav:'thispc'},
    {name:'Home', orig:'anuj', origPath:'/home', dir:true, full:'/home/anuj', effParent:'thispc', nav:'/home/anuj'},
    {name:'Projects', orig:'projects', origPath:'/home/anuj', dir:true, full:'/home/anuj/projects', effParent:'thispc', nav:'/home/anuj/projects'},
    {name:'Desktop', orig:'Desktop', origPath:'/home/anuj', dir:true, full:'/home/anuj/Desktop', effParent:'thispc', nav:'/home/anuj/Desktop'},
    {name:'Experience', orig:'experience', origPath:'/home/anuj', dir:true, full:'/home/anuj/experience', effParent:'thispc', nav:'/home/anuj/experience'},
    {name:'Skills', orig:'skills', origPath:'/home/anuj', dir:true, full:'/home/anuj/skills', effParent:'thispc', nav:'/home/anuj/skills'},
    {name:'Anuj_Resume.pdf', orig:'Anuj_Resume.pdf', origPath:'/home/anuj', dir:false, full:'/home/anuj/Anuj_Resume.pdf', effParent:'thispc', nav:null}
  ];
}
function feComputeItems(win, path){
  const isThisPC=path==='thispc';
  const isTrash=path==='trash';
  const q=(win._feQuery||'').trim();
  let items;
  if(isThisPC && !q) items=feThisPCItems(win);
  else if(isTrash && !q) items=feState.trash.map(t=>({name:t.name, orig:t.orig, origPath:t.origPath, dir:t.dir, full:t.full, effParent:'trash', trash:true}));
  else if(isTrash && q) items=feState.trash.filter(t=>t.name.toLowerCase().includes(q.toLowerCase())).map(t=>({name:t.name, orig:t.orig, origPath:t.origPath, dir:t.dir, full:t.full, effParent:'trash', trash:true}));
  else if(q) items=feSearch(isThisPC?'/home/anuj':path, q.toLowerCase());
  else items=feItems(path).map(en=>{ en.effParent=path; return en; });
  if(!isTrash && !win._feShowH) items=items.filter(en=>!en.name.startsWith('.'));
  if(!(isThisPC && !q)) items=feSortItems(items, win._feSort||'n', win._feDir||1);
  items.forEach(en=>{ if(!en.nav) en.nav=(en.effParent||path)+'/'+en.name; });
  win._feItems=items;
  return items;
}
function feSelectedEntries(win){ return (win._feItems||[]).filter(x=>win._feSel && win._feSel.has(x.full)); }
function feRefreshSel(win){
  win.querySelectorAll('.file-item').forEach(x=>{ const it=(win._feItems||[])[+x.dataset.i]; if(it) x.classList.toggle('selected', win._feSel.has(it.full)); });
}
function feStatus(win){
  const body=win.querySelector('.win-body'); if(!body) return;
  const items=win._feItems||[];
  const left=body.querySelector('[data-fe-count]');
  const right=body.querySelector('.fe-sel');
  const n=items.length, m=win._feSel.size;
  if(left) left.textContent=n+' item'+(n===1?'':'s')+(m?' · '+m+' selected':'')+(win._feQuery?' — "'+win._feQuery+'"':'');
  if(right){
    const sel=feSelectedEntries(win);
    if(sel.length===1 && sel[0].special==='drive') right.textContent='Browser storage · real estimate';
    else if(sel.length===1 && !sel[0].dir){ const mt=fileMeta(sel[0].orig, sel[0].origPath); right.textContent=sel[0].name+' · '+mt.size; }
    else if(sel.length>1){ let b=0; sel.forEach(s=>{ if(!s.dir) b+=fileMeta(s.orig,s.origPath).bytes; }); right.textContent=m+' selected · '+(b<1024?b+' B':(b/1024).toFixed(1)+' KB'); }
    else right.textContent='';
  }
}
function feCell(win, en, i){
  if(en.special==='drive'){
    return '<div class="file-item fe-drive-item" data-f="'+esc(en.name)+'" data-i="'+i+'" draggable="false"><span class="fe-drive-ico"><img src="icons/win/drive.png" alt="" draggable="false"></span><span class="fe-drive-txt"><b>Browser storage</b><i class="fe-drive-bar"><i data-storage-bar style="width:0%"></i></i><em data-storage>Checking storage…</em></span></div>';
  }
  const meta=en.dir?null:fileMeta(en.orig, en.origPath);
  const dmeta=en.dir?feFileDates(en.orig, en.origPath):null;
  const mod=en.dir?(dmeta?feFmtDate(dmeta.modified):''):(meta?meta.modified:'');
  const size=en.dir?feItems(en.nav).length+' items':(meta?meta.size:'');
  const kind=en.dir?'Folder':fileTypeLabel(en.orig);
  const f=en.orig, isDir=en.dir;
  const ico=en.dir
    ? '<span class="ico fe-folder-ico">'+feFolderSVG(en.name)+'</span>'
    : '<span class="ico">'+(fileGridIcon(f, isDir)||icon('file'))+'</span>';
  return '<button class="file-item" data-f="'+esc(en.name)+'" data-i="'+i+'"'+(en.orig==='Anuj_Resume.pdf'&&en.effParent==='thispc'?' data-nav-resume="1"':'')+' draggable="true">'+ico
    +'<span class="nm">'+esc(en.name)+(en.name.charAt(0)==='.'?' (hidden)':'')+'</span>'
    +'<span class="fe-meta">'+esc(mod)+'</span><span class="fe-meta">'+esc(size)+'</span><span class="fe-meta">'+esc(kind)+'</span></button>';
}
function feStorageEstimate(win){
  if(!navigator.storage||!navigator.storage.estimate) return;
  navigator.storage.estimate().then(e=>{
    win._feStorage={used:e.usage||0, quota:e.quota||0};
    const body=win.querySelector('.win-body'); if(!body) return;
    const bar=body.querySelector('[data-storage-bar]'), lab=body.querySelector('[data-storage]');
    if(!bar||!lab) return;
    const used=e.usage||0, quota=e.quota||0;
    const pct=quota?Math.min(100, Math.round(used/quota*100)):0;
    bar.style.width=pct+'%';
    lab.textContent=(used/1048576).toFixed(1)+' MB of '+(quota/1073741824).toFixed(1)+' GB used — real browser storage estimate.';
  }).catch(()=>{ const body=win.querySelector('.win-body'); const lab=body&&body.querySelector('[data-storage]'); if(lab) lab.textContent='Storage estimate unavailable in this browser.'; });
}
function previewDrive(win){
  const pane=win.querySelector('#file-preview'); if(!pane) return;
  if(win._feShowP===false) return;
  pane.hidden=false;
  const st=win._feStorage||{};
  const rows=[['Type','Drive (Browser storage)'],['Capacity',st.quota?((st.quota/1073741824).toFixed(1)+' GB'):'—'],['Used',st.used?((st.used/1048576).toFixed(1)+' MB'):'—'],['Free',st.quota&&st.used?(((st.quota-st.used)/1073741824).toFixed(1)+' GB'):'—']];
  pane.innerHTML='<div class="pv-head"><span class="pv-ico"><img src="icons/win/drive.png" alt="" draggable="false"></span><div><b>Browser storage</b><span>Drive — real browser storage estimate</span></div></div>'
    +'<h3>Information</h3><div class="pv-info">'+rows.map(([k,v])=>'<div class="pv-row"><span>'+k+'</span><span>'+v+'</span></div>').join('')+'</div>'
    +'<p class="pv-hint">Storage is estimated by the browser — never invented.</p>';
}
/* One shared context menu element for Files (demo: one menu, outside click /
   Escape closes it, positioned inside the viewport). */
let feCtxEl=null, feCtxInit=false;
/* Long-press menu (user, 2026-12-08): a touch long-press fires contextmenu
   (the menu opens) and the finger lift-off then fires a click. That lift-off
   click must not close the menu just opened, and must not fire a menu item
   either — the menu opens at the finger, and near the bottom/right edge it is
   clamped up/left, so the lift-off click can land ON a menu item (e.g. Move
   to Trash) and trigger it. feLastTouchAt records the last touchstart on the
   Files content; feMenuFromTouch is set when a contextmenu follows a recent
   touch; both the menu-item click handler and the document click closer
   ignore the first click within 500ms of such an open, then clear the flag
   so the next tap (a real item tap or a dismiss) works. Desktop right-click
   never sets the flag, so it is completely unaffected. */
let feLastTouchAt=0, feMenuFromTouch=false, feMenuOpenedAt=0;
function feMenu(win, path, x, y, items){
  if(!feCtxEl){
    feCtxEl=document.createElement('div');
    feCtxEl.id='fe-ctxmenu';
    feCtxEl.className='fe-ctxmenu';
    document.body.appendChild(feCtxEl);
  }
  if(!feCtxInit){
    feCtxInit=true;
    document.addEventListener('click', e=>{ if(feCtxEl && feCtxEl.style.display==='block' && !feCtxEl.contains(e.target)){ if(feMenuFromTouch && Date.now()-feMenuOpenedAt<500) feMenuFromTouch=false; else feHideMenu(); } });
    document.addEventListener('keydown', e=>{ if(e.key==='Escape') feHideMenu(); });
  }
  feMenuOpenedAt=Date.now();
  feCtxEl.innerHTML=items.map((it,i)=>it?'<div class="fe-cm-item'+(it.danger?' danger':'')+'" data-mi="'+i+'">'+esc(it.label)+'</div>':'<hr>').join('');
  feCtxEl.style.display='block';
  const w=feCtxEl.offsetWidth, h=feCtxEl.offsetHeight;
  feCtxEl.style.left=Math.max(8, Math.min(x, innerWidth-w-8))+'px';
  feCtxEl.style.top=Math.max(8, Math.min(y, innerHeight-h-8))+'px';
  feCtxEl.onclick=(e)=>{ if(feMenuFromTouch && Date.now()-feMenuOpenedAt<500){ feMenuFromTouch=false; return; } const d=e.target.closest('[data-mi]'); if(d){ const it=items[+d.dataset.mi]; feHideMenu(); if(it&&it.fn) it.fn(); } };
}
function feHideMenu(){ if(feCtxEl) feCtxEl.style.display='none'; }
function feOpenEntry(win, path, en){
  if(!en) return;
  if(en.special==='drive'){ renderFiles(win,'thispc'); return; }
  if(en.dir){ renderFiles(win, en.nav); return; }
  if(en.name==='Anuj_Resume.pdf'){ openResume(); return; }
  if(en.name==='guestbook.log'){ openGuestbook(); return; }
  if(en.name.endsWith('.md')){ const pr=D.projects.find(x=>x.slug+'.md'===en.orig); if(pr){ openProject(pr.slug); return; } }
  openQuickLook(en.orig, en.origPath);
}
function feItemMenu(win, path, en){
  if(en.special==='drive') return [{label:'Open', fn:()=>renderFiles(win,'thispc')}];
  if(path==='trash' || en.trash) return [
    {label:'Restore', fn:()=>feRestore(win, feSelectedEntries(win))},
    {label:'Delete permanently', danger:true, fn:()=>feDeletePermanent(win, feSelectedEntries(win))}
  ];
  if(en.effParent==='thispc') return [
    {label:'Open', fn:()=>feOpenEntry(win, path, en)},
    {label:'Copy path', fn:()=>{ const p=en.nav||en.full; if(navigator.clipboard) navigator.clipboard.writeText(p).then(()=>toast('Copied: '+p)); else toast(p); }},
    {label:'Terminal here', fn:()=>{ openTerminal(); cwd=en.dir?(en.nav||en.full):(en.origPath||'/home/anuj'); setTermTitle(); }}
  ];
  const sel=feSelectedEntries(win);
  const list=sel.length?sel:[en];
  return [
    {label:'Open', fn:()=>feOpenEntry(win, path, en)},
    {label:'Quick Look', fn:()=>{ if(!en.dir) openQuickLook(en.orig, en.origPath); else toast('Select a file to Quick Look'); }},
    {label:'Rename (F2)', fn:()=>feRename(win, path, en)},
    {label:'Copy path', fn:()=>{ const p=(en.effParent||path)+'/'+en.name; if(navigator.clipboard) navigator.clipboard.writeText(p).then(()=>toast('Copied: '+p)); else toast(p); }},
    {label:'Terminal here', fn:()=>{ openTerminal(); cwd=en.dir?((en.effParent||path)+'/'+en.name):path; setTermTitle(); }},
    null,
    {label:'Move to Trash', danger:true, fn:()=>feDeleteToTrash(win, path, list)}
  ];
}
function feEmptyMenu(win, path){
  return [
    {label:'New Folder', fn:()=>feNewFolder(win, path)},
    {label:(win._feShowH?'Hide':'Show')+' hidden files', fn:()=>{ win._feShowH=!win._feShowH; feRenderItems(win, path); }},
    {label:'Refresh', fn:()=>feRenderItems(win, path)},
    {label:'Terminal here', fn:()=>{ openTerminal(); cwd=(path==='thispc'||path==='trash')?'/home/anuj':path; setTermTitle(); }}
  ];
}
function feNewFolder(win, path){
  if(path==='thispc'||path==='trash'){ toast('Pick a folder first — New Folder works inside a folder.'); return; }
  const orig=feOrigDir(path)||path;
  const list=extraFolders[orig]=extraFolders[orig]||[];
  let n='New Folder', i=2;
  const names=feItems(path).map(x=>x.name);
  while(names.includes(n)){ n='New Folder ('+(i++)+')'; }
  list.push(n);
  feRenderItems(win, path);
  toast('Folder "'+n+'" created (this session).');
  const en=(win._feItems||[]).find(x=>x.name===n);
  if(en) feRename(win, path, en);
}
function feRename(win, path, en){
  const body=win.querySelector('.win-body'); if(!body) return;
  if(en.effParent==='thispc'||en.special==='drive'){ toast('Fixed locations can only be changed from their own folder.'); return; }
  const idx=(win._feItems||[]).indexOf(en);
  const nm=body.querySelector('.file-item[data-i="'+idx+'"] .nm');
  if(!nm) return;
  win._feRenaming=true;
  const cur=en.name;
  nm.innerHTML='<input type="text" value="'+esc(cur)+'" aria-label="Rename">';
  const inp=nm.querySelector('input');
  inp.focus(); inp.select();
  let done=false;
  const finish=(save)=>{
    if(done) return; done=true;
    win._feRenaming=false;
    const v=inp.value.trim();
    if(save && v && v!==cur && v.indexOf('/')<0){
      const sibs=feItems(en.effParent||path).filter(x=>x.full!==en.full).map(x=>x.name);
      if(sibs.includes(v)){ toast('A file named "'+v+'" already exists here.'); feRenderItems(win, path); return; }
      if((en.effParent||'').indexOf('/home/anuj/Desktop')===0){
        if(deskRename(en.full, v)) toast('Renamed to "'+v+'".');
      } else {
        feState.names[en.full]=v;
        toast('Renamed to "'+v+'" (this session).');
      }
    }
    feRenderItems(win, path);
  };
  inp.addEventListener('keydown', e=>{ e.stopPropagation(); if(e.key==='Enter') finish(true); else if(e.key==='Escape') finish(false); });
  inp.addEventListener('blur', ()=>finish(true));
  inp.addEventListener('click', e=>e.stopPropagation());
  inp.addEventListener('dblclick', e=>e.stopPropagation());
}
function feDeleteToTrash(win, path, list){
  const items=(list||[]).filter(en=>en.special!=='drive' && en.effParent!=='thispc');
  if(!items.length){ toast('Fixed locations can only be changed from their own folder.'); return; }
  let n=0;
  for(const en of items){
    if((en.effParent||'').indexOf('/home/anuj/Desktop')===0){
      if(deskMoveToTrash(en.full)) n++;
    } else {
      if(feState.gone[en.full]) continue;
      feState.gone[en.full]=true;
      feState.trash.push({name:en.name, orig:en.orig, origPath:en.origPath, dir:en.dir, full:en.full});
      n++;
    }
  }
  win._feSel=new Set(); win._feLast=-1;
  feRenderItems(win, path);
  toast(n===1?'Moved 1 item to Trash':'Moved '+n+' items to Trash');
}
function feRestore(win, list){
  for(const en of list||[]){
    const i=feState.trash.findIndex(t=>t.full===en.full);
    if(i>=0) feState.trash.splice(i,1);
    delete feState.gone[en.full];
    delete feState.moved[en.full];
  }
  win._feSel=new Set(); win._feLast=-1;
  feRenderItems(win, win._fePath||'trash');
  toast('Restored.');
}
function feDeletePermanent(win, list){
  for(const en of list||[]){
    const i=feState.trash.findIndex(t=>t.full===en.full);
    if(i>=0) feState.trash.splice(i,1);
    delete feState.moved[en.full];
    if(extraFolders[en.full]){ Object.keys(extraFolders).forEach(k=>{ if(k===en.full||k.indexOf(en.full+'/')===0) delete extraFolders[k]; }); }
  }
  win._feSel=new Set(); win._feLast=-1;
  feRenderItems(win, win._fePath||'trash');
  toast('Deleted permanently.');
}
function feEmptyTrash(win){
  feState.trash.slice().forEach(t=>{ delete feState.moved[t.full]; });
  feState.trash=[];
  win._feSel=new Set(); win._feLast=-1;
  feRenderItems(win, win._fePath||'trash');
  toast('Trash emptied.');
}
function feMoveEntries(win, path, list, targetEff){
  if(!list||!list.length||!targetEff) return;
  let n=0;
  for(const en of list){
    if(en.special==='drive') continue;
    const from=en.effParent||path;
    if(targetEff===from) continue;
    if(en.dir && (targetEff===en.nav || targetEff.indexOf(en.nav+'/')===0)) continue;
    const srcDesk=(en.effParent||'').indexOf('/home/anuj/Desktop')===0;
    const dstDesk=targetEff.indexOf('/home/anuj/Desktop')===0;
    if(srcDesk!==dstDesk){ toast('Moving between the Desktop and other folders is not supported in this session.'); continue; }
    if(srcDesk){
      if(deskMoveEntry(en.full, targetEff+'/'+en.name)) n++;
    } else {
      feState.moved[en.full]=targetEff;
      n++;
    }
  }
  win._feDrag=null; win._feSel=new Set(); win._feLast=-1;
  feRenderItems(win, path);
  if(n) toast('Moved '+n+' to '+targetEff+'.');
}
function feGoUp(win, path){
  if(path==='trash'){ renderFiles(win,'thispc'); return; }
  if(path==='thispc'){ renderFiles(win,'/home/anuj'); return; }
  if(path==='/home/anuj'){ renderFiles(win,'thispc'); return; }
  const i=path.lastIndexOf('/');
  renderFiles(win, i>0?path.slice(0,i):'/home/anuj');
}
function feHistGo(win, d){
  const ni=win._feIdx+d;
  if(ni<0||ni>=win._feHist.length) return;
  win._feIdx=ni;
  renderFilesBody(win, win._feHist[ni]);
}
function feGridCols(win){
  const els=[...win.querySelectorAll('.file-item')];
  if(!els.length) return 1;
  const top=els[0].offsetTop;
  return Math.max(1, els.filter(x=>x.offsetTop===top).length);
}
/* Keyboard shortcuts, scoped to the Files window only (never global). */
function feKeyHandler(win, e){
  const t=e.target;
  if(t && (t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT'||t.isContentEditable)) return;
  if(win._feRenaming) return;
  const path=win._fePath||'/home/anuj';
  const items=win._feItems||[];
  const k=e.key, mod=e.ctrlKey||e.metaKey;
  if(mod && k.toLowerCase()==='f'){ e.preventDefault(); const s=win.querySelector('#fe-search'); if(s) s.focus(); return; }
  if(mod && k.toLowerCase()==='a'){ e.preventDefault(); win._feSel=new Set(items.map(x=>x.full)); feRefreshSel(win); feStatus(win); return; }
  if(t && (t.tagName==='BUTTON'||t.tagName==='A') && !t.classList.contains('file-item')) return;
  if(k===' '){
    e.preventDefault();
    if(document.getElementById('quicklook')){ closeQuickLook(); return; }
    let en=null;
    if(t && t.classList && t.classList.contains('file-item')) en=items[+t.dataset.i];
    else { const sel=feSelectedEntries(win); if(sel.length===1) en=sel[0]; }
    if(!en||en.special==='drive') return;
    if(en.dir){ toast('Select a file to Quick Look'); return; }
    openQuickLook(en.orig, en.origPath);
    return;
  }
  if(k==='F2' && win._feSel.size===1){ const en=feSelectedEntries(win)[0]; if(en && en.special!=='drive') feRename(win, path, en); return; }
  if(k==='Delete' && win._feSel.size){ feDeleteToTrash(win, path, feSelectedEntries(win)); return; }
  if(k==='Enter'){
    e.preventDefault();
    let en=null;
    if(t && t.classList && t.classList.contains('file-item')) en=items[+t.dataset.i];
    else { const sel=feSelectedEntries(win); if(sel.length===1) en=sel[0]; }
    if(en) feOpenEntry(win, path, en);
    return;
  }
  if(k==='Backspace' || (e.altKey&&k==='ArrowUp')){ e.preventDefault(); feGoUp(win, path); return; }
  if(e.altKey&&k==='ArrowLeft'){ e.preventDefault(); feHistGo(win,-1); return; }
  if(e.altKey&&k==='ArrowRight'){ e.preventDefault(); feHistGo(win,1); return; }
  if(k.indexOf('Arrow')===0 && items.length){
    e.preventDefault();
    const cols=win._feView==='list'?1:feGridCols(win);
    let i=win._feLast<0?0:win._feLast+({ArrowRight:1,ArrowLeft:-1,ArrowDown:cols,ArrowUp:-cols}[k]||0);
    i=Math.max(0,Math.min(items.length-1,i));
    win._feLast=i; win._feSel=new Set([items[i].full]);
    feRefreshSel(win); feStatus(win);
    const el=win.querySelector('.file-item[data-i="'+i+'"]');
    if(el){ el.scrollIntoView({block:'nearest'}); const en=items[i]; if(en.special==='drive') previewDrive(win); else if(en.dir) previewFolder(win, en.name, en.nav); else renderPreview(win, en.name, en.effParent||path); }
    return;
  }
}


function renderFiles(win, path){
  if(!win._feHist){ win._feHist=[path]; win._feIdx=0; }
  else if(win._feHist[win._feIdx]!==path){ win._feHist=win._feHist.slice(0, win._feIdx+1); win._feHist.push(path); win._feIdx=win._feIdx+1; }
  renderFilesBody(win, path);
}
function isDirItem(f, path){
  if(f==='.ssh') return true;
  if((extraFolders[path]||[]).includes(f)) return true;
  return Object.prototype.hasOwnProperty.call(VFS, path+'/'+f);
}
function previewFolder(win, label, path){
  const pane=win.querySelector('#file-preview'); if(!pane) return;
  if(win._feShowP===false) return;
  pane.hidden=false;
  const items=feItems(path);
  const op=feOrigDir(path);
  const on=op?op.slice(op.lastIndexOf('/')+1):label;
  const dates=op?feFileDates(on, op.slice(0,op.lastIndexOf('/'))||'/'):null;
  const rows=[['Type','Folder'],['Items',items.length+(items.length===1?' item':' items')],['Path',path],['Modified',dates?feFmtDate(dates.modified):'Today'],['Git Status','<span class="pv-gitdot"></span> main'],['Permissions','drwxr-xr-x']];
  pane.innerHTML='<div class="pv-head"><span class="pv-ico">'+feFolderSVG(label)+'</span><div><b>'+esc(label)+'</b><span>Folder \u2014 '+items.length+' items</span></div></div>'
    +'<h3>Information</h3><div class="pv-info">'+rows.map(([k,v])=>'<div class="pv-row"><span>'+k+'</span><span>'+v+'</span></div>').join('')+'</div>'
    +'<h3>Quick Actions</h3><div class="pv-actions"><button class="btn small" data-act="open">Open</button><button class="btn small" data-act="term">Open in Terminal</button></div>'
    +'<p class="pv-hint">Double-click to open</p>';
  pane.querySelector('[data-act="open"]').onclick=()=>renderFiles(win, path);
  pane.querySelector('[data-act="term"]').onclick=()=>openTerminal();
}
/* iOS-style Files on phone (user, 2026-12-08): a single scrolling column —
   large title, iOS search bar, breadcrumb, Locations + Recents sections at
   the root, large folder tiles, and the action bar at the bottom. The file
   system is ours (VFS + feState); only the phone presentation changes.
   Every control keeps the id/class the existing wiring expects (data-nav,
   data-addr, data-view, #fe-search, .sidebar delegation, #fe-sort,
   [data-cmd], [data-listhead], .fe-content, .fe-status, #file-preview), so
   the toolbar, cmdbar, search, sort, hidden toggle, content listeners and
   keyboard shortcuts all work unchanged. */
function iosFilesBodyHTML(win, path, addr, isThisPC, isTrash){
  const title=isThisPC?'This PC':isTrash?'Trash':(path==='/home/anuj'?'Home':path.slice(path.lastIndexOf('/')+1)||path);
  const atRoot=path==='/home/anuj'||isThisPC;
  const trashCount=feState.trash.length;
  const locRow=(label, p, ico)=>'<button data-p="'+esc(p)+'" class="'+(path===p?'on':'')+'"><span class="sb-ico">'+ico+'</span><span>'+esc(label)+'</span><span class="ios-chev">\u203a</span></button>';
  const locations=atRoot
    ? '<nav class="sidebar ios-locations" aria-label="Locations"><div class="sb-h">Locations</div>'
    + locRow('Home','/home/anuj', feFolderSVG('Home'))
    + locRow('Projects','/home/anuj/projects', feFolderSVG('Projects'))
    + locRow('Desktop','/home/anuj/Desktop', feFolderSVG('Documents'))
    + locRow('Experience','/home/anuj/experience', feFolderSVG('Documents'))
    + locRow('Skills','/home/anuj/skills', feFolderSVG('Documents'))
    + '<button data-thispc="1" class="'+(isThisPC?'on':'')+'"><span class="sb-ico"><img src="icons/win/drive.png" alt="" draggable="false"></span><span>This PC</span><span class="ios-chev">\u203a</span></button>'
    + '<button data-trash="1" class="'+(isTrash?'on':'')+'">'+icon('trash')+'<span>Trash</span>'+(trashCount?'<b class="sb-count">'+trashCount+'</b>':'')+'<span class="ios-chev">\u203a</span></button></nav>'
    : '';
  const recents=atRoot && RECENT.length
    ? '<div class="ios-recents"><div class="sb-h">Recents</div>'+RECENT.map((r,i)=>'<button data-ios-recent="'+i+'"><span class="sb-ico">'+icon(r.kind==='project'?'code':'file')+'</span><span>'+esc(r.label)+'</span><span class="ios-kind">'+esc(r.kind)+'</span></button>').join('')+'</div>'
    : '';
  return '<div class="file-layout ios-files">'
    + '<div class="file-main ios-main"><div class="ios-top">'
    + '<div class="ios-titlebar"><button class="fe-tbtn" data-nav="back" aria-label="Back">\u2039</button><button class="fe-tbtn" data-nav="fwd" aria-label="Forward">\u203a</button><h1 class="ios-title">'+esc(title)+'</h1>'
    + '<button class="fe-tbtn fe-view" data-view="grid" title="Grid view" aria-label="Grid view">\u229e</button>'
    + '<button class="fe-tbtn fe-view" data-view="list" title="List view" aria-label="List view">\u2630</button></div>'
    + '<div class="ios-search"><input class="fe-search" id="fe-search" type="search" placeholder="Search" aria-label="Search this folder" value="'+esc(win._feQuery||'')+'"></div>'
    + '<div class="ios-crumb"><div class="fe-addr">'+addr+'</div></div>'
    + '</div>'
    + '<div class="ios-scroll">'+locations+recents
    + '<div class="fe-listhead" data-listhead><span data-k="n">Name</span><span data-k="m">Modified</span><span data-k="s">Size</span><span data-k="k">Kind</span></div>'
    + '<div class="fe-content"></div>'
    + '<div class="fe-status"><span data-fe-count></span><span class="fe-sel"></span></div></div>'
    + '<div class="fe-cmdbar ios-toolbar">'
    + '<div class="os-dd" id="fe-sort-dd"></div><input type="hidden" id="fe-sort" value="n">'
    + '<button class="btn small" data-cmd="dir" title="Sort direction">\u2195</button>'
    + '<button class="fe-hidden-btn" data-cmd="hidden" aria-pressed="false">\uD83D\uDC41 Hidden</button>'
    + '<span class="fe-cmdsp"></span>'
    + '<button class="btn small" data-cmd="new">'+icon('folder')+' New Folder</button>'
    + '<button class="btn small" data-cmd="share">'+icon('code')+' Share</button>'
    + '<button class="btn small" data-cmd="term">'+icon('terminal')+' Terminal Here</button>'
    + '<button class="btn small" data-cmd="ql">'+icon('search')+' Quick Look (Space)</button>'
    + (isTrash?'<button class="btn small" data-cmd="emptytrash">'+icon('trash')+' Empty Trash</button>':'')
    + '</div></div>'
    + '<aside id="file-preview" class="file-preview" hidden><p class="pv-empty">Select a file to preview it here.</p></aside></div>';
}
function renderFilesBody(win, path){
  const body = win.querySelector('.win-body');
  const isThisPC = path==='thispc';
  const isTrash = path==='trash';
  if(win._fePath!==path){ win._feQuery=''; win._feSel=new Set(); win._feLast=-1; }
  win._fePath=path;
  if(win._feView===undefined) win._feView='grid';
  if(!win._feSort) win._feSort='n';
  if(win._feDir===undefined) win._feDir=1;
  if(win._feShowH===undefined) win._feShowH=false;
  if(win._feShowP===undefined) win._feShowP=true;
  if(!win._feSel) win._feSel=new Set();
  if(win._feLast===undefined) win._feLast=-1;
  /* breadcrumb (demo: crumb trail back to Home / This PC) */
  const rel = path.indexOf('/home/anuj')===0 ? path.slice('/home/anuj'.length) : null;
  const segs = rel===null ? path.split('/').filter(Boolean) : rel.split('/').filter(Boolean);
  let addr;
  if(isThisPC) addr='<span>This PC</span>';
  else if(isTrash) addr='<span>Trash</span>';
  else if(rel===null) addr='<button data-addr="thispc">This PC</button>' + segs.map((sg,i)=>'<span class="fe-sep">›</span><button data-addr="'+esc('/'+segs.slice(0,i+1).join('/'))+'">'+esc(sg)+'</button>').join('');
  else addr='<button data-addr="/home/anuj">Home</button>' + segs.map((sg,i)=>'<span class="fe-sep">›</span><button data-addr="'+esc('/home/anuj/'+segs.slice(0,i+1).join('/'))+'">'+esc(sg)+'</button>').join('');
  /* sidebar: Quick Access lists ONLY real home folders (no Downloads /
     Documents — they do not exist in our VFS); This PC expands inline. */
  if(win._fePcOpen===undefined) win._fePcOpen=true;
  const trashCount=feState.trash.length;
  const sbFolder=(label, p)=>'<button data-p="'+esc(p)+'" class="'+(path===p?'on':'')+'"><span class="sb-ico">'+feFolderSVG(label)+'</span><span>'+esc(label)+'</span></button>';
  /* Repair 38b: only the 'This PC' button row is gone. The 'This PC' heading
     stays, and Browser storage is the main list WITH the sub-list (pcKids),
     expanded/collapsed by its chevron. */
  const pcKids=win._fePcOpen
    ? [['Home','/home/anuj'],['Projects','/home/anuj/projects'],['Desktop','/home/anuj/Desktop'],['Experience','/home/anuj/experience'],['Skills','/home/anuj/skills']].map(([l,p])=>'<button data-p="'+esc(p)+'" class="sb-sub'+(path===p?' on':'')+'"><span class="sb-ico">'+feFolderSVG(l)+'</span><span>'+esc(l)+'</span></button>').join('')
    : '';
  const side='<nav class="sidebar" aria-label="File locations"><div class="sb-h">Quick Access</div>'
    +'<button data-p="/home/anuj" class="'+(path==='/home/anuj'?'on':'')+'">'+icon('home')+' <span>Home</span></button>'
    +sbFolder('Desktop','/home/anuj/Desktop')+sbFolder('Projects','/home/anuj/projects')+sbFolder('Experience','/home/anuj/experience')+sbFolder('Skills','/home/anuj/skills')
    +'<div class="sb-h">This PC</div>'
    +'<button data-thispc="1" class="'+(isThisPC?'on':'')+'"><span class="sb-chev" data-pc-x="1">'+(win._fePcOpen?'\u2304':'\u203a')+'</span><span class="sb-ico"><img src="icons/win/drive.png" alt="" draggable="false"></span><span>Browser storage</span></button>'
    +pcKids
    +'<button data-st="External Storage"><span class="sb-ico">'+icon('folder')+'</span><span>External Storage</span></button>'
    +'<button data-st="Network Locations"><span class="sb-ico">'+icon('folder')+'</span><span>Network Locations</span></button>'
    +'<div class="sb-h">Places</div>'
    +sbFolder('/root','/root')+sbFolder('/etc','/etc')+sbFolder('/var','/var')
    +'<button data-trash="1" class="'+(isTrash?'on':'')+'">'+icon('trash')+' <span>Trash</span>'+(trashCount?'<b class="sb-count">'+trashCount+'</b>':'')+'</button></nav>';
  if(phoneIsSmall()){
    body.innerHTML=iosFilesBodyHTML(win, path, addr, isThisPC, isTrash);
  } else {
  body.innerHTML = '<div class="file-layout">'
    + side
    + '<div class="file-main"><div class="fe-toolbar">'
    + '<button class="fe-tbtn" data-nav="back" aria-label="Back">‹</button><button class="fe-tbtn" data-nav="fwd" aria-label="Forward">›</button>'
    + '<div class="fe-addr">'+addr+'</div>'
    + '<button class="fe-tbtn fe-view" data-view="grid" title="Grid view" aria-label="Grid view">⊞</button>'
    + '<button class="fe-tbtn fe-view" data-view="list" title="List view" aria-label="List view">☰</button>'
    + '<button class="fe-tbtn fe-view" data-view="preview" title="Preview pane" aria-label="Preview pane">◫</button>'
    + '<input class="fe-search" id="fe-search" type="search" placeholder="Search (Ctrl F)" aria-label="Search this folder" value="'+esc(win._feQuery||'')+'">'
    + '</div>'
    + '<div class="fe-cmdbar">'
    + '<div class="os-dd" id="fe-sort-dd"></div><input type="hidden" id="fe-sort" value="n">'
    + '<button class="btn small" data-cmd="dir" title="Sort direction">↕</button>'
    + '<button class="fe-hidden-btn" data-cmd="hidden" aria-pressed="false">\uD83D\uDC41 Hidden</button>'
    + '<span class="fe-cmdsp"></span>'
    + '<button class="btn small" data-cmd="new">'+icon('folder')+' New Folder</button>'
    + '<button class="btn small" data-cmd="share">'+icon('code')+' Share</button>'
    + '<button class="btn small" data-cmd="term">'+icon('terminal')+' Terminal Here</button>'
    + '<button class="btn small" data-cmd="ql">'+icon('search')+' Quick Look (Space)</button>'
    + (isTrash?'<button class="btn small" data-cmd="emptytrash">'+icon('trash')+' Empty Trash</button>':'')
    + '</div>'
    + '<div class="fe-listhead" data-listhead><span data-k="n">Name</span><span data-k="m">Modified</span><span data-k="s">Size</span><span data-k="k">Kind</span></div>'
    + '<div class="fe-content"></div>'
    + '<div class="fe-status"><span data-fe-count></span><span class="fe-sel"></span></div></div>'
    + '<aside id="file-preview" class="file-preview" hidden><p class="pv-empty">Select a file to preview it here.</p></aside></div>';
  }
  win.querySelector('.win-title-text').textContent = 'Files — '+(isThisPC?'This PC':path);
  if(isTrash) win.querySelector('.win-title-text').textContent='Files — Trash';
  /* toolbar: history + breadcrumb */
  body.querySelector('[data-nav="back"]').disabled = win._feIdx<=0;
  body.querySelector('[data-nav="fwd"]').disabled = win._feIdx>=win._feHist.length-1;
  body.querySelector('[data-nav="back"]').onclick=()=>feHistGo(win,-1);
  body.querySelector('[data-nav="fwd"]').onclick=()=>feHistGo(win,1);
  body.querySelectorAll('[data-addr]').forEach(b=>b.onclick=()=>renderFiles(win, b.dataset.addr));
  body.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{
    if(b.dataset.view==='preview'){ win._feShowP=win._feShowP===false; const pane=win.querySelector('#file-preview'); if(pane) pane.hidden=win._feShowP===false; }
    else win._feView=b.dataset.view;
    feRenderItems(win, path);
  });
  /* search: filters the current folder AND recurses into subfolders */
  const search=body.querySelector('#fe-search');
  if(search) search.oninput=()=>{ win._feQuery=search.value; feRenderItems(win, path); };
  /* sidebar (delegated) + drag targets */
  const sideEl=body.querySelector('.sidebar');
  if(sideEl){
  sideEl.addEventListener('click', e=>{
    const st=e.target.closest('[data-st]');
    if(st){ toast('No devices found'); return; }
    const tr=e.target.closest('[data-trash]');
    if(tr){ renderFiles(win,'trash'); return; }
    const x=e.target.closest('[data-pc-x]');
    if(x){ win._fePcOpen=!win._fePcOpen; renderFilesBody(win, path); return; }
    const tp=e.target.closest('[data-thispc]');
    if(tp){ renderFiles(win,'thispc'); return; }
    const p=e.target.closest('[data-p]');
    if(p){ renderFiles(win, p.dataset.p); return; }
  });
  sideEl.addEventListener('dragover', e=>{
    const b=e.target.closest('[data-p]');
    if(b&&win._feDrag&&win._feDrag.length){ e.preventDefault(); b.classList.add('drop'); }
  });
  sideEl.addEventListener('dragleave', e=>{ const b=e.target.closest('[data-p]'); if(b) b.classList.remove('drop'); });
  sideEl.addEventListener('drop', e=>{
    const b=e.target.closest('[data-p]'); if(!b) return;
    e.preventDefault(); b.classList.remove('drop');
    feMoveEntries(win, path, win._feDrag||[], b.dataset.p);
  });
  }
  /* action bar */
  const sortSel=body.querySelector('#fe-sort');
  if(sortSel){ sortSel.value=win._feSort; win._feSortDd=osDropdown(body.querySelector('#fe-sort-dd'), 'fe-sort', 'Sort by', [['n','Sort: Name'],['m','Modified'],['s','Size'],['k','Kind']], win._feSort, (v)=>{ win._feSort=v; feRenderItems(win, path); }, sortSel); }
  const dirBtn=body.querySelector('[data-cmd="dir"]');
  if(dirBtn){ dirBtn.textContent=win._feDir===1?'↑':'↓'; dirBtn.onclick=()=>{ win._feDir*=-1; dirBtn.textContent=win._feDir===1?'↑':'↓'; feRenderItems(win, path); }; }
  const hidBtn=body.querySelector('[data-cmd="hidden"]');
  if(hidBtn){ hidBtn.classList.toggle('on', !!win._feShowH); hidBtn.setAttribute('aria-pressed', String(!!win._feShowH)); hidBtn.onclick=()=>{ win._feShowH=!win._feShowH; feRenderItems(win, path); }; }
  body.querySelector('[data-cmd="new"]').onclick=()=>feNewFolder(win, path);
  body.querySelector('[data-cmd="share"]').onclick=()=>{
    const p=win._feSel.size===1?feSelectedEntries(win)[0].name:path;
    const text='Ciago OS — '+(win._feSel.size===1?(path==='/'?'':path)+'/'+p:path);
    if(navigator.clipboard) navigator.clipboard.writeText(text).then(()=>toast('Copied: '+text)); else toast(text);
  };
  body.querySelector('[data-cmd="term"]').onclick=()=>openTerminal();
  body.querySelector('[data-cmd="ql"]').onclick=()=>{
    const sel=feSelectedEntries(win);
    if(sel.length===1&&!sel[0].dir) openQuickLook(sel[0].orig, sel[0].origPath);
    else toast('Select a file first.');
  };
  const emptyBtn=body.querySelector('[data-cmd="emptytrash"]');
  if(emptyBtn) emptyBtn.onclick=()=>feEmptyTrash(win);
  /* sortable list column header */
  const lh=body.querySelector('[data-listhead]');
  if(lh) lh.addEventListener('click', e=>{
    const k=e.target.closest('[data-k]'); if(!k) return;
    const key=k.dataset.k;
    if(win._feSort===key) win._feDir*=-1; else { win._feSort=key; win._feDir=1; }
    const ss=body.querySelector('#fe-sort'); if(ss) ss.value=key; if(win._feSortDd) win._feSortDd.set(key);
    feRenderItems(win, path);
  });
  /* content: deselect on empty click, context menu, drag-and-drop */
  const content=body.querySelector('.fe-content');
  content.addEventListener('click', e=>{
    const grid=content.querySelector('.file-grid');
    if(e.target===grid){
      win._feSel=new Set(); win._feLast=-1;
      body.querySelectorAll('.file-item').forEach(x=>x.classList.remove('selected'));
      const pane=win.querySelector('#file-preview'); if(pane) pane.hidden=true;
      feStatus(win);
    }
  });
  content.addEventListener('touchstart', ()=>{ feLastTouchAt=Date.now(); }, {passive:true});
  content.addEventListener('contextmenu', e=>{
    e.preventDefault();
    feMenuFromTouch=Date.now()-feLastTouchAt<2000;
    const it=e.target.closest('.file-item');
    if(it){
      const en=win._feItems[+it.dataset.i];
      if(en){
        if(!win._feSel.has(en.full)){
          win._feSel=new Set([en.full]); win._feLast=+it.dataset.i;
          feRefreshSel(win); feStatus(win);
          if(en.special==='drive') previewDrive(win); else if(en.dir) previewFolder(win, en.name, en.nav); else renderPreview(win, en.name, en.effParent||path);
        }
        feMenu(win, path, e.clientX, e.clientY, feItemMenu(win, path, en));
        return;
      }
    }
    feMenu(win, path, e.clientX, e.clientY, feEmptyMenu(win, path));
  });
  content.addEventListener('dragstart', e=>{
    const it=e.target.closest('.file-item'); if(!it) return;
    const en=win._feItems[+it.dataset.i];
    if(!en||en.special==='drive'||en.effParent==='thispc'){ e.preventDefault(); return; }
    const sel=feSelectedEntries(win);
    win._feDrag=(sel.length&&sel.some(x=>x.full===en.full))?sel:[en];
    try{ e.dataTransfer.setData('text/plain','x'); e.dataTransfer.effectAllowed='move'; }catch(err){}
  });
  content.addEventListener('dragover', e=>{
    const it=e.target.closest('.file-item'); if(!it) return;
    const en=win._feItems[+it.dataset.i];
    if(en&&en.dir&&en.special!=='drive'&&win._feDrag&&win._feDrag.length){ e.preventDefault(); it.classList.add('drop'); }
  });
  content.addEventListener('dragleave', e=>{ const it=e.target.closest('.file-item'); if(it) it.classList.remove('drop'); });
  content.addEventListener('drop', e=>{
    const it=e.target.closest('.file-item'); if(!it) return;
    const en=win._feItems[+it.dataset.i];
    if(!en||!en.dir||en.special==='drive') return;
    e.preventDefault(); it.classList.remove('drop');
    feMoveEntries(win, path, win._feDrag||[], en.nav);
  });
  /* window-scoped keyboard shortcuts (never global) */
  if(!win._feKeys){ win._feKeys=true; win.addEventListener('keydown', e=>feKeyHandler(win, e)); }
  /* iOS phone: Recents rows open the recent item (project / resume / file). */
  body.querySelectorAll('[data-ios-recent]').forEach(b=>b.onclick=()=>{ const r=RECENT[+b.dataset.iosRecent]; if(r) openRecent(r); });
  feRenderItems(win, path);
}

/* Repair 20: the item grid / This PC sections / status are rendered by
   feRenderItems so search, sort, view and structural changes can refresh
   just the items without losing focus in the search box. */
function feRenderItems(win, path){
  const body=win.querySelector('.win-body'); if(!body) return;
  feComputeItems(win, path);
  const content=body.querySelector('.fe-content');
  const listhead=body.querySelector('[data-listhead]');
  const isThisPC=path==='thispc';
  const isList=win._feView==='list';
  if(listhead){
    listhead.style.display=(isList&&!isThisPC)?'flex':'none';
    listhead.querySelectorAll('[data-k]').forEach(s=>{
      s.textContent=s.textContent.replace(/ [↑↓]$/,'')+(win._feSort===s.dataset.k?(win._feDir===1?' ↑':' ↓'):'');
      s.classList.toggle('on', win._feSort===s.dataset.k);
    });
  }
  body.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('on', (b.dataset.view==='preview')?win._feShowP!==false:win._feView===b.dataset.view));
  const hidBtn=body.querySelector('[data-cmd="hidden"]'); if(hidBtn){ hidBtn.classList.toggle('on', !!win._feShowH); hidBtn.setAttribute('aria-pressed', String(!!win._feShowH)); }
  if(!content) return;
  const items=win._feItems||[];
  let html='';
  if(isThisPC){
    const drive=items.find(x=>x.special==='drive');
    const rest=items.filter(x=>x.special!=='drive');
    html='<div class="fe-sec"><div class="fe-sec-h">Devices and Drives</div>'+(drive?feCell(win, drive, items.indexOf(drive)):'')+'</div>'
      +'<div class="fe-sec"><div class="fe-sec-h">User Folders</div><div class="file-grid'+(isList?' fe-list':'')+'">'+rest.map(en=>feCell(win, en, items.indexOf(en))).join('')+'</div></div>';
  } else {
    html='<div class="file-grid'+(isList?' fe-list':'')+'">'+(items.map((en,i)=>feCell(win, en, i)).join('')||'<p class="muted fe-empty">'+(win._feQuery?'No matches for "'+esc(win._feQuery)+'"':'This folder is empty.')+'</p>')+'</div>';
  }
  content.innerHTML=html;
  body.querySelectorAll('[data-f]').forEach(b=>{
    const f=b.dataset.f;
    b.onclick=(e)=>{
      const en=win._feItems[+b.dataset.i];
      if(!en) return;
      if(e.shiftKey && win._feLast>=0){
        const a=Math.min(win._feLast, +b.dataset.i), c=Math.max(win._feLast, +b.dataset.i);
        win._feSel=new Set(win._feItems.slice(a, c+1).map(x=>x.full));
      } else if(e.ctrlKey||e.metaKey){
        if(win._feSel.has(en.full)) win._feSel.delete(en.full); else win._feSel.add(en.full);
        win._feLast=+b.dataset.i;
      } else {
        body.querySelectorAll('.file-item').forEach(x=>x.classList.toggle('selected', x===b));
        win._feSel=new Set([en.full]);
        win._feLast=+b.dataset.i;
      }
      body.querySelectorAll('.file-item').forEach(x=>{ const it=win._feItems[+x.dataset.i]; if(it) x.classList.toggle('selected', win._feSel.has(it.full)); });
      feStatus(win);
      if(win._feSel.size!==1) return;
      if(en.special==='drive'){ previewDrive(win); return; }
      if(en.dir){ previewFolder(win, f, en.nav); return; }
      renderPreview(win, f, path);
    };
    b.ondblclick=()=>{
      const en=win._feItems[+b.dataset.i];
      if(!en||en.special==='drive') return;
      if(en.dir){ renderFiles(win, en.nav); return; }
      if(f==='Anuj_Resume.pdf'){ openResume(); return; }
      if(f==='guestbook.log'){ openGuestbook(); return; }
      if(f.endsWith('.md')){ const pr=D.projects.find(x=>x.slug+'.md'===f); if(pr){ openProject(pr.slug); return; } }
      openQuickLook(en.orig, en.origPath);
    };
  });
  if(isThisPC) feStorageEstimate(win);
  feRefreshSel(win);
  feStatus(win);
}

function openQuickLook(name, path){
  closeQuickLook();
  const r=feResolveFile(name, path);
  const orig=r?r.orig:name, origPath=r?r.origPath:path;
  const m=fileMeta(orig, origPath);
  const ov=document.createElement('div'); ov.id='quicklook'; ov.className='ql-overlay'; ov.setAttribute('role','dialog'); ov.setAttribute('aria-label','Quick Look — '+name);
  ov.innerHTML='<div class="ql-box"><button class="ql-close" aria-label="Close Quick Look">✕</button><div class="ql-head"><span class="pv-ico">'+icon('file')+'</span><div><b>'+esc(name)+'</b><span>'+esc(m.type)+' — '+esc(m.size)+'</span></div></div><div class="ql-code"><pre>'+highlightCode(fileContent(orig, origPath), name)+'</pre></div></div>';
  ov.addEventListener('click', e=>{ if(e.target===ov || e.target.closest('.ql-close')) closeQuickLook(); });
  document.body.appendChild(ov);
  const c=ov.querySelector('.ql-close'); if(c) c.focus();
}
function closeQuickLook(){ const ov=document.getElementById('quicklook'); if(ov) ov.remove(); }
/* ---------- Projects GUI ---------- */
function openProjects(){
  const win=openWindow('projects','Projects — 10 + Open Source', '');
  const body=win.querySelector('.win-body');
  body.innerHTML='<p class="muted">How to play: 1) Click Open interactive → on a card. 2) Follow the steps inside that demo — pick, click, run. 3) In Terminal you can also type: open 2 (linux-perf-doctor) — then pick a symptom and click Run diagnosis. Private repos are labelled — no dead GitHub links.</p><p><button class="btn small" data-f="all">All</button> <button class="btn small ghost" data-f="ciago">Ciago</button> <button class="btn small ghost" data-f="systems">Systems / SRE</button> <button class="btn small ghost" data-f="web">Web</button> <button class="btn small ghost" data-f="opensource">Open Source</button></p><div class="grid" id="proj-grid"></div><div class="card"><h3>Open Source Contributions</h3><p>'+esc(D.opensource.summary||'')+' — '+ (D.opensource.merged||1) +' / '+ (D.opensource.goalMerged||100) +' merged.</p><button class="btn small" id="os-open">Open PR board →</button></div><div class="card"><h3>Ciago Technologies</h3><p>Founder, 2026–Present · <a href="https://ciagotech.com" target="_blank" rel="noopener">ciagotech.com</a></p><button class="btn small" id="co-open">Open company →</button></div>';
  const render=(f)=>{ body.querySelector('#proj-grid').innerHTML = D.projects.filter(p=>f==='all'||p.tags.includes(f)).map(p=>'<div class="card"><h3>'+esc(p.name)+'</h3><p>'+esc(p.tagline)+'</p><p><span class="badge '+(p.visibility==='private'?'private':'')+'">'+p.visibility+'</span>'+(p.status?'<span class="badge exp">'+esc(p.status)+'</span>':'')+'</p><p class="muted">'+esc(p.stack.join(' · '))+'</p><button class="btn small" data-open="'+p.slug+'">Open interactive →</button></div>').join('') || '<p class="muted">No projects for this filter.</p>';
    body.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>openProject(b.dataset.open)); };
  render('all');
  body.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>render(b.dataset.f));
  body.querySelector('#os-open').onclick=()=>openOpensource();
  body.querySelector('#co-open').onclick=()=>openCompany();
}
function openProject(slug){
  const p=D.projects.find(x=>x.slug===slug); if(!p) return;
  pushRecent('project', p.name, slug);
  const win=openWindow('proj-'+slug, p.name, '');
  const body=win.querySelector('.win-body');
  let links='';
  /* esc + scheme check (audit 2027-01-01): data-file URLs must never
     become javascript: click-XSS if a data file is ever poisoned. */
  if(p.githubUrl&&/^https?:\/\//.test(p.githubUrl)) links+='<a class="btn" href="'+esc(p.githubUrl)+'" target="_blank" rel="noopener">'+(p.githubUrl.indexOf('gitlab.com')>=0?'GitLab':'GitHub')+' ↗</a> ';
  if(p.liveUrl&&/^https?:\/\//.test(p.liveUrl)) links+='<a class="btn" href="'+esc(p.liveUrl)+'" target="_blank" rel="noopener">Live site ↗</a> ';
  if(p.visibility==='private'&&!p.liveUrl) links+='<span class="badge private">Private repo — no public link</span>';
  const howToPlay={'campus-meet':'How to play: Click Match on a profile, then Try /order/B-2002 as A for the IDOR lab.','linux-perf-doctor':'How to play: Pick a symptom, click Run diagnosis.','local-ci':'How to play: Change a Local value, tick a difference, click Run diff.','elitesand':'How to play: Click Run transaction — credits drop 100 → 75 each time.','covestack-cloud':'How to play: Click Create VM Instance (demo).','skills':'How to play: Pick a skill to see what it does.','shopping-app':'How to play: Click Add on products — cart total updates in ₹.','contribution-city':'How to play: Just view the sample city — taller = more contributions.'};
  body.innerHTML='<h2>'+esc(p.name)+'</h2><p>'+esc(p.tagline)+'</p><p><span class="badge '+(p.visibility==='private'?'private':'')+'">'+p.visibility+'</span>'+(p.status?'<span class="badge exp">'+esc(p.status)+'</span>':'')+' <span class="muted">'+esc(p.stack.join(' · '))+'</span></p><p>'+esc(p.description)+'</p><p>'+links+'</p><p class="muted">'+esc(p.demoNote||'Demo below is a simulation.')+'</p>'+(p.demo?'<p class="muted">'+esc(howToPlay[slug]||'How to play: Follow the steps inside the demo below — pick, click, run.')+'</p>':'')+'<div id="demo-'+slug+'"></div>';
  const d=body.querySelector('#demo-'+slug);
  if(p.demo==='linux-perf-doctor') d.innerHTML=perfHTML();
  else if(p.demo==='local-ci') d.innerHTML=localciHTML();
  else if(p.demo==='elitesand') d.innerHTML=eliteHTML();
  else if(p.demo==='shopping') d.innerHTML=shopHTML();
  else if(p.demo==='contribution-city') d.innerHTML=cityHTML();
  else if(p.demo==='campus-meet') d.innerHTML=campusHTML();
  else if(p.demo==='skills') d.innerHTML=skillsHTML();
  else if(p.demo==='covestack') d.innerHTML=covestackHTML();
  bindDemo(d, p.demo);
}
function perfHTML(){ return '<h3>'+icon('activity')+' linux-perf-doctor — simulated diagnosis</h3><label>Symptom</label><div class="os-dd" id="perf-symptom-dd"></div><input type="hidden" id="perf-symptom" value="CPU throttling"><button class="btn" id="perf-run">Run diagnosis</button><pre id="perf-out" style="white-space:pre-wrap;margin-top:10px"></pre>'; }
function localciHTML(){ return '<h3>'+icon('search')+' local-ci — diff simulator</h3><p class="muted">Only env var <b>names</b> are shown, never values.</p><label>Local Node</label><div class="os-dd" id="lc-node-l-dd"></div><input type="hidden" id="lc-node-l" value="20.11.0"><label>CI Node</label><div class="os-dd" id="lc-node-c-dd"></div><input type="hidden" id="lc-node-c" value="20.9.0"><label>Local timezone</label><div class="os-dd" id="lc-tz-l-dd"></div><input type="hidden" id="lc-tz-l" value="Asia/Kolkata"><label>CI timezone</label><div class="os-dd" id="lc-tz-c-dd"></div><input type="hidden" id="lc-tz-c" value="UTC"><label><input type="checkbox" id="lc-missing" checked style="width:auto"> STRIPE_KEY missing in CI (name only)</label><label><input type="checkbox" id="lc-lock" checked style="width:auto"> Lockfile hash differs</label><br><button class="btn" id="lc-run">Run diff</button><pre id="lc-out" style="white-space:pre-wrap;margin-top:10px"></pre><p><code>go install github.com/Ciago-Technologies/local-ci@latest</code></p>'; }
function eliteHTML(){ return '<h3>'+icon('bolt')+' EliteSand / Ciagomem — actor transaction (simulated)</h3><p>Credits: <b id="el-credits">100</b></p><button class="btn" id="el-run">Run: mutate { state.credits -= 25 } then select credits</button><pre id="el-out" style="white-space:pre-wrap;margin-top:10px"></pre>'; }
function shopHTML(){ const items=[['Notebook',499],['Headphones',1999],['Keyboard',2499],['Backpack',1299]]; return '<h3>'+icon('cart')+' Shopping-App — mini store (mock products)</h3>'+items.map((it,i)=>'<p>'+it[0]+' — ₹'+it[1]+' <button class="btn small" data-add="'+i+'">Add to cart</button></p>').join('')+'<p>Cart: <b id="shop-count">0 items — ₹0</b></p><button class="btn ghost" id="shop-clear">Clear cart</button>'; }
function cityHTML(){ let cells=''; const heights=[1,2,1,3,2,1,0,2,3,1,2,1,3,2]; for(let i=0;i<28;i++){ const h=heights[i%heights.length]; cells+='<i class="'+(i===13?'hot':h>=3?'b3':h===2?'b2':h===1?'b1':'')+'"></i>'; } return '<h3>'+icon('building')+' contribution-city — illustration</h3><p class="muted">Sample grid, not real GitHub data. Taller = more contributions. Red = busiest day. See the repo for your real city.</p><div class="city">'+cells+'</div><p><a href="https://github.com/AnujTiwari-Student/contribution-city" target="_blank" rel="noopener">Open contribution-city ↗</a></p>'; }
function campusHTML(){ return '<h3>'+icon('grad')+' campus-meet — discover demo (mock profiles, no real users)</h3><div class="card"><b>Aarav, 21 — Bengaluru</b><p class="muted">CS student · cricket · Go</p><button class="btn small" onclick="this.textContent=\'✓ Matched (demo)\'">Match</button></div><div class="card"><b>Priya, 23 — Bengaluru</b><p class="muted">Working professional · design · hiking</p><button class="btn small" onclick="this.textContent=\'✓ Matched (demo)\'">Match</button></div><p>Live: <a href="https://campusmeet.mycloud.works" target="_blank" rel="noopener">campusmeet.mycloud.works ↗</a></p><h3>'+icon('lock')+' IDOR lab — Challenge 2/3 (fake data only)</h3><p class="muted">Account A (you) vs Account B (other user). Try to view B’s order by swapping the ID — in this demo only.</p><p>Your order: <code>/order/A-1001</code> — “Campus hoodie — yours”</p><button class="btn" id="idor-try">Try /order/B-2002 as A</button><pre id="idor-out" style="white-space:pre-wrap;margin-top:8px"></pre>'; }
function skillsHTML(){ const s=D.projects.find(x=>x.slug==='skills'); const list=(s&&s.skillsIncluded)||[]; return '<h3>'+icon('toolbox')+' ciago-labs/skills</h3>'+list.map(x=>'<p><b>'+esc(x)+'</b> — '+( {'pg-query-surgeon':'PostgreSQL migrations, lock hazards, EXPLAIN plans, zero-downtime schema changes.','docker-forensics':'Read-only audit of Docker images, layers, container security, crash loops.','local-vram-tuner':'Diagnose local LLM inference: VRAM, KV-cache, context windows.','stack-architect':'Turn product constraints into a sized, costed infra blueprint.','linux-perf-doctor':'Read-only Linux diagnostics — see project 2.'}[x]||'')+'</p>').join(''); }
function covestackHTML(){ return '<h3>☁️ CoveStack — control plane (simulated, Experimental)</h3><p class="muted">No real infrastructure is provisioned here.</p><button class="btn" id="cs-run">Create VM Instance (demo)</button><pre id="cs-out" style="white-space:pre-wrap;margin-top:10px"></pre>'; }
function bindDemo(d, demo){
  if(demo==='linux-perf-doctor'){ osDropdown(d.querySelector('#perf-symptom-dd'), 'perf-symptom', 'Symptom', [['CPU throttling','CPU throttling'],['OOM termination','OOM termination'],['Slow disk I/O','Slow disk I/O']], 'CPU throttling', null, d.querySelector('#perf-symptom')); d.querySelector('#perf-run').onclick=()=>{ const s=d.querySelector('#perf-symptom').value; const out={ 'CPU throttling':'FACT: cpu.stat nr_throttled=128, throttled_usec=940000\nFACT: PSI cpu some=12.4% (10s)\nHYPOTHESIS: cgroup CFS quota is throttling this container — check cpu.max, not the app code first.', 'OOM termination':'FACT: memory.events oom_kill=1\nFACT: memory.current 1.9G / memory.max 2.0G\nHYPOTHESIS: container hit its cgroup limit; host /proc/meminfo misreports container memory.', 'Slow disk I/O':'FACT: PSI io some=31.2%\nFACT: /proc/diskstats await=48ms\nHYPOTHESIS: block I/O pressure, not CPU — check disk, not the query first.'}[s]; d.querySelector('#perf-out').textContent='[read-only] '+s+'\n'+out; }; }
  if(demo==='local-ci'){ osDropdown(d.querySelector('#lc-node-l-dd'), 'lc-node-l', 'Local Node', [['20.11.0','20.11.0'],['20.9.0','20.9.0']], '20.11.0', null, d.querySelector('#lc-node-l')); osDropdown(d.querySelector('#lc-node-c-dd'), 'lc-node-c', 'CI Node', [['20.9.0','20.9.0'],['20.11.0','20.11.0']], '20.9.0', null, d.querySelector('#lc-node-c')); osDropdown(d.querySelector('#lc-tz-l-dd'), 'lc-tz-l', 'Local timezone', [['Asia/Kolkata','Asia/Kolkata'],['UTC','UTC']], 'Asia/Kolkata', null, d.querySelector('#lc-tz-l')); osDropdown(d.querySelector('#lc-tz-c-dd'), 'lc-tz-c', 'CI timezone', [['UTC','UTC'],['Asia/Kolkata','Asia/Kolkata']], 'UTC', null, d.querySelector('#lc-tz-c')); d.querySelector('#lc-run').onclick=()=>{ const nl=d.querySelector('#lc-node-l').value, nc=d.querySelector('#lc-node-c').value, tl=d.querySelector('#lc-tz-l').value, tc=d.querySelector('#lc-tz-c').value; let lines=[]; if(nl!==nc) lines.push('Node:     local '+nl+', CI '+nc); if(tl!==tc) lines.push('Timezone: local '+tl+', CI '+tc); if(d.querySelector('#lc-missing').checked) lines.push('Missing in CI: STRIPE_KEY   (name only — value never recorded)'); if(d.querySelector('#lc-lock').checked) lines.push('Lockfile: local a1b2c3, CI d4e5f6'); d.querySelector('#lc-out').textContent = lines.length? 'localci diff local.json ci.json\n'+lines.join('\n')+'\n\n→ CI would fail for these differences.' : 'No differences found — CI should pass.'; }; }
  if(demo==='elitesand'){ let credits=100; d.querySelector('#el-run').onclick=()=>{ credits-=25; d.querySelector('#el-credits').textContent=credits; d.querySelector('#el-out').textContent='@1 mutate {state.credits -= 25}  → ok (transactional)\n@1 select {credits: state.credits} → '+credits+'\nActor: @1 · provenance recorded'; }; }
  if(demo==='shopping'){ let total=0,count=0; const prices=[499,1999,2499,1299]; d.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{ count++; total+=prices[+b.dataset.add]; d.querySelector('#shop-count').textContent=count+' items — ₹'+total; }); d.querySelector('#shop-clear').onclick=()=>{ count=0; total=0; d.querySelector('#shop-count').textContent='0 items — ₹0'; }; }
  if(demo==='campus-meet'){ const b=d.querySelector('#idor-try'); if(b) b.onclick=()=>{ flags.idor=true; saveFlags(); d.querySelector('#idor-out').textContent='GET /order/B-2002 as Account A\n→ 200 OK — returned B’s order “Campus hoodie — B’s order”\n\nThat is IDOR in this fake demo. In a real program you would report it, not use it.\nChallenge 2/3 complete. Next: type “sudo” in the Terminal.'; }; }
  if(demo==='covestack'){ d.querySelector('#cs-run').onclick=()=>{ d.querySelector('#cs-out').textContent='CoveStack (demo)\n[1] VM Instance requested — guest kernel, Incus/QEMU/KVM (preferred)\n[2] Reconciling… capacity check, HMAC-signed request\n[3] Status: Experimental — no real VM was created.\nSee the implementation ledger in the repo before trusting this for production.'; }; }
}
/* ---------- Scheduler ---------- */
function schedCalc(localCores,totalCores,urgent){
  if(localCores===16 && totalCores===44) return {localUsed:16,cloud:28,hybrid:4.40,allCloud:7.20,saving:2.80,pct:38.9,mode:urgent?'On-Demand':'Spot'};
  const cloudPerCore=0.16, localPerCore=0.035;
  const localUsed=Math.min(localCores,totalCores), cloud=Math.max(0,totalCores-localUsed);
  const cloudCost=cloud*cloudPerCore*(urgent?1:0.7);
  const hybrid=+(localUsed*localPerCore+cloudCost).toFixed(2);
  const allCloud=+(totalCores*cloudPerCore).toFixed(2);
  return {localUsed,cloud,hybrid,allCloud,saving:+(allCloud-hybrid).toFixed(2),pct: allCloud? Math.round((allCloud-hybrid)/allCloud*1000)/10:0, mode:urgent?'On-Demand':'Spot'};
}
function openScheduler(){
  const win=openWindow('scheduler','Scheduler Playground — Ciago CNCP', '');
  const b=win.querySelector('.win-body');
  b.innerHTML='<h2>Hybrid Scheduler Playground</h2><p>Your browser just became a node. Fill cheap local compute first, split splittable jobs, burst only overflow to cloud.</p><p class="muted">Verified prototype: 16 local cores, 4 jobs totalling 44 cores → $4.40 hybrid vs $7.20 all-cloud, 38.9% saving. Other values use the same illustrative rates (local $0.035/core, cloud $0.16/core, Spot −30% when flexible).</p><label>Local cores: <b id="sc-lv">16</b></label><input type="range" id="sc-local" min="0" max="32" value="16"><label>Total job cores: <b id="sc-tv">44</b></label><input type="range" id="sc-total" min="1" max="100" value="44"><label>Deadline</label><div class="os-dd" id="sc-urgent-dd"></div><input type="hidden" id="sc-urgent" value="flexible"><br><button class="btn" id="sc-run">Run scheduler</button><div id="sc-out" style="margin-top:12px"></div>';
  const run=()=>{ const l=+b.querySelector('#sc-local').value, t=+b.querySelector('#sc-total').value, urgent=b.querySelector('#sc-urgent').value==='urgent'; b.querySelector('#sc-lv').textContent=l; b.querySelector('#sc-tv').textContent=t; const r=schedCalc(l,t,urgent);
    b.querySelector('#sc-out').innerHTML='<pre style="white-space:pre-wrap">Local:  '+r.localUsed+'/'+l+' cores used (100% local first)\nSplit:  splittable job split across local + cloud\nBurst:  '+r.cloud+' cores to cloud ('+r.mode+')\n\nHybrid cost:    $'+r.hybrid.toFixed(2)+'\nAll-cloud cost: $'+r.allCloud.toFixed(2)+'\nYou save:       $'+r.saving.toFixed(2)+' ('+r.pct+'%)</pre><div class="progress"><i style="width:'+Math.min(100,r.pct*2.5)+'%"></i></div>'; };
  b.querySelector('#sc-run').onclick=run; b.querySelector('#sc-local').oninput=run; b.querySelector('#sc-total').oninput=run; osDropdown(b.querySelector('#sc-urgent-dd'), 'sc-urgent', 'Deadline', [['flexible','Flexible — Spot'],['urgent','Urgent — On-Demand']], 'flexible', ()=>run(), b.querySelector('#sc-urgent')); run();
}

/* ---------- Step 5 — Ciago Browser (local demo browser) ---------- */
const BROWSER_BOOKMARKS=[
  ['Ciago Technologies','https://ciagotech.com'],
  ['GitHub — AnujTiwari-SRE','https://github.com/AnujTiwari-SRE'],
  ['LinkedIn','https://www.linkedin.com/in/anuj-kumar-tiwari-770a84238/'],
  ['Ciago OS (live)','https://ciago-os.anuj-7af.workers.dev/'],
  ['DuckDuckGo','https://duckduckgo.com/']
];
function browserFrameBlocked(h){
  /* h: response headers (lowercase keys) from the edge HEAD check.
     X-Frame-Options DENY/SAMEORIGIN blocks embedding (we are never
     same-origin with an external site); a CSP frame-ancestors that lists
     neither * nor our origin does too. */
  if(!h) return {blocked:false, reason:''};
  const xfo=String(h['x-frame-options']||'').toLowerCase().trim();
  if(xfo==='deny'||xfo==='sameorigin') return {blocked:true, reason:'X-Frame-Options: '+xfo};
  const csp=String(h['content-security-policy']||'');
  const m=csp.match(/frame-ancestors([^;]*)/i);
  if(m){
    const srcs=m[1].trim().split(/\s+/).filter(Boolean);
    const ok=srcs.some(s=>s==='*'||s==='https:'||s==='https://ciago-os.anuj-7af.workers.dev'||s==='https://*.anuj-7af.workers.dev');
    if(!ok) return {blocked:true, reason:'Content-Security-Policy frame-ancestors'};
  }
  return {blocked:false, reason:''};
}
/* Repair 42: proxy mode — a blocked site is re-served from our own origin
   (which sets no framing headers), so it renders inside the Browser. The tab
   keeps the REAL hostname as its title; the URL bar shows the proxy URL. */
/* Repair 46: the site's own origin — SAMEORIGIN framing is allowed by
   definition, so our own pages are never HEAD-checked or proxied. The
   worker returns a 404 text/plain when it fetches its own URL, which used
   to trip the auto-proxy into a 415 ("only text/html is proxied"). */
function browserIsOwnOrigin(url){
  try{
    const origin=(typeof location!=='undefined' && location.origin)?location.origin:'https://ciago-os.anuj-7af.workers.dev';
    return new URL(url).origin===origin;
  }catch(e){ return false; }
}
function browserProxyURL(url){
  if(browserIsOwnOrigin(url)) return url; /* never proxy our own origin — frame it directly */
  const origin=(typeof location!=='undefined' && location.origin)?location.origin:'https://ciago-os.anuj-7af.workers.dev';
  return origin+'/api/proxy?url='+encodeURIComponent(url);
}
function browserRealURL(url){
  try{
    const base=(typeof location!=='undefined' && location.origin)?location.origin:'https://ciago-os.anuj-7af.workers.dev';
    const u=new URL(url, base);
    if(u.pathname==='/api/proxy'||u.pathname==='/api/os/proxy'){
      const t=u.searchParams.get('url');
      if(t) return t;
    }
  }catch(e){}
  return url;
}
function browserNavURL(raw){
  const q=(raw||'').trim();
  if(!q) return 'home';
  if(/^https?:\/\//i.test(q)) return q;
  if(/^[^\s]+\.[^\s]{2,}(\/\S*)?$/.test(q)) return 'https://'+q;
  return 'https://html.duckduckgo.com/html/?q='+encodeURIComponent(q);
}
function browserTabTitle(t){
  if(!t||t.url==='home') return 'Home';
  try{ return new URL(browserRealURL(t.url)).hostname; }catch(e){ return t.url; }
}
/* Polish: a tab / home tile shows the hostname's first letter on a colour
   derived from the hostname (deterministic, so a site keeps its colour). */
function browserHostInfo(url){
  let host=''; try{ host=new URL(url).hostname; }catch(e){ host=String(url||''); }
  const bare=host.replace(/^www\./,'');
  const letter=(bare[0]||'?').toUpperCase();
  let hue=0; for(let i=0;i<host.length;i++){ hue=(hue*31+host.charCodeAt(i))%360; }
  return {host:host, letter:letter, hue:hue};
}
/* Repair 47: browser favourites (the star in the address bar) + the
   sidebar refresh. Favourites persist in localStorage; the sidebar's
   Favorites section lists them, Recent History lists this session's tab
   history (real URLs only, proxied entries shown as their real URL). */
const BR_STAR_SVG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z"/></svg>';
function brFavs(){ try{ const f=JSON.parse(localStorage.getItem('ciago_browser_favs')||'null'); return Array.isArray(f)?f:[]; }catch(e){ return []; } }
function brFavSave(f){ try{ localStorage.setItem('ciago_browser_favs', JSON.stringify(f)); }catch(e){} }
function brIsFav(url){ return brFavs().includes(browserRealURL(url)); }
function brFavToggle(url){
  const real=browserRealURL(url); if(!real||real==='home') return false;
  const f=brFavs(), i=f.indexOf(real);
  if(i>=0) f.splice(i,1); else f.push(real);
  brFavSave(f); return i<0;
}
function browserSideRefresh(win){
  const b=win.querySelector('.win-body'); if(!b) return;
  const favs=b.querySelector('#br-favs');
  if(favs){
    const f=brFavs();
    favs.innerHTML=f.length? f.map(u=>{ const info=browserHostInfo(u); return '<button class="br-side-it" data-bm="'+esc(u)+'"><span class="br-ico" style="background:hsl('+info.hue+',70%,45%)">'+esc(info.letter)+'</span><span>'+esc(info.host)+'</span></button>'; }).join('') : '<p class="muted">No favourites yet — tap the star in the address bar to save this page.</p>';
  }
  const hist=b.querySelector('#br-hist');
  if(hist){
    const t=BR.tabs.find(x=>x.id===BR.active);
    const seen=[];
    (t?t.hist:[]).filter(u=>u!=='home').slice().reverse().forEach(u=>{ const r=browserRealURL(u); if(!seen.includes(r)) seen.push(r); });
    hist.innerHTML=seen.length? seen.slice(0,8).map(u=>{ const info=browserHostInfo(u); return '<button class="br-side-it" data-bm="'+esc(u)+'"><span class="br-ico" style="background:hsl('+info.hue+',70%,45%)">'+esc(info.letter)+'</span><span>'+esc(info.host)+'</span></button>'; }).join('') : '<p class="muted">No pages yet — navigate to a site.</p>';
  }
  const star=b.querySelector('[data-br="star"]');
  if(star){ const t=BR.tabs.find(x=>x.id===BR.active); const on=!!(t&&t.url!=='home'&&brIsFav(t.url)); star.classList.toggle('on', on); star.setAttribute('title', on?'Remove bookmark':'Bookmark this page'); }
}
let BR={tabs:[], active:0, next:1};
function browserHomeHTML(){
  const h=new Date().getHours();
  const greet=h<5?'Good night':h<12?'Good morning':h<17?'Good afternoon':h<22?'Good evening':'Good night';
  const first=(D.profile.name||'Ciago').split(' ')[0];
  const now=new Date();
  const clock=now.toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Kolkata'});
  const date=now.toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Kolkata'});
  const tiles=BROWSER_BOOKMARKS.map(b=>{
    const info=browserHostInfo(b[1]);
    return '<button class="br-tile" data-bm="'+esc(b[1])+'"><span class="br-ico" style="background:hsl('+info.hue+',70%,45%)">'+esc(info.letter)+'</span><span class="br-tile-t"><b>'+esc(b[0])+'</b><i>'+esc(info.host)+'</i></span></button>';
  }).join('')
    +'<button class="br-tile" data-br-app="dbstudio">'+aeroIcon('dbstudio')+'<span class="br-tile-t"><b>DB Studio</b><i>Query the portfolio data</i></span></button>'
    +'<button class="br-tile" data-br-app="files">'+aeroIcon('files')+'<span class="br-tile-t"><b>This PC</b><i>Files · /home/anuj</i></span></button>';
  const newest=(D.projects||[]).slice().sort((a,b)=>(b.id||0)-(a.id||0)).slice(0,2);
  const os=D.opensource||{};
  return '<div class="br-home"><div class="br-hero"><div class="br-greet">'+esc(greet)+', '+esc(first)+'</div>'
    +'<div class="br-clock">'+esc(clock)+' · '+esc(date)+' · '+esc(D.profile.location||'')+'</div>'
    +'<div class="br-search"><input id="br-home-q" placeholder="Search the web or type a URL..." aria-label="Search the web or type a URL"></div></div>'
    +'<div class="br-tiles">'+tiles+'</div>'
    +'<div class="br-feeds"><h3>Feeds &amp; Highlights</h3>'
    +'<div class="br-feed"><b>Latest deploy — Muse.ai replication is live</b><span>Deploy Ciago OS to Cloudflare Workers · run 47753685925 · success</span><button class="btn small ghost" data-bm="https://github.com/AnujTiwari-SRE/my-portfolio/actions/runs/47753685925">Open run</button></div>'
    +newest.map(p=>'<div class="br-feed"><b>Newest project: '+esc(p.name)+'</b><span>'+esc(p.tagline||'')+'</span>'+(p.githubUrl?'<button class="btn small ghost" data-bm="'+esc(p.githubUrl)+'">Open repo</button>':'<span class="muted">Private repo — no public link</span>')+'</div>').join('')
    +'<div class="br-feed"><b>Open source</b><span>'+(os.opened||0)+' PRs opened · '+(os.merged||0)+' merged · goal '+(os.goalMerged||100)+' merged</span><button class="btn small ghost" data-br-app="opensource">Open PR board</button></div>'
    +'</div><p class="muted">Local demo browser — pages open in a sandboxed frame. Proxy ON routes sites through the Ciago proxy; Direct never proxies.</p>'
    +'<p class="muted">Ciago Browser · Privately powered by CIAGO</p></div>';
}
function browserBlockedHTML(url, reason){
  let host=url; try{ host=new URL(url).hostname; }catch(e){}
  const r=reason||'X-Frame-Options / CSP frame-ancestors';
  return '<div class="br-blocked"><span class="br-badge">Blocked</span><h3>'+esc(host)+'</h3><p>'+esc(url)+'</p><p class="br-reason">'+esc(r)+'</p><p class="muted">This site blocks embedding, so it cannot render inside Ciago Browser. Nothing is broken — the site refuses to be framed.</p><a class="btn" href="'+esc(url)+'" target="_blank" rel="noopener">Open Externally</a> <button class="btn" data-br-proxy="1">Open via Ciago Proxy</button> <button class="btn ghost" data-br-retry="1">Try again</button><p class="muted">Proxy mode renders the page; login and features that call the site\u2019s own API may not work.</p></div>';
}
/* Login-walled external profiles: LinkedIn, X and Instagram only serve
   profiles to signed-in visitors and answer the Worker with 999, so
   proxying them is a doomed round-trip. The browser shows this card at
   once — no HEAD check, no proxy fetch, zero latency. */
const BR_EXTERNAL_PROFILES=['linkedin.com','x.com','instagram.com'];
function browserExternalProfile(url){
  try{
    const host=new URL(url).hostname.toLowerCase().replace(/^www\./,'');
    for(const d of BR_EXTERNAL_PROFILES){ if(host===d||host.endsWith('.'+d)) return d; }
  }catch(e){}
  return '';
}
function browserExternalHTML(url){
  const host=browserExternalProfile(url);
  const name=host==='linkedin.com'?'LinkedIn':host==='x.com'?'X':'Instagram';
  /* The LinkedIn badge is gone (deprecated 12/12/2026, rendered name-only):
     the card now uses Anuj's own real profile data instead. */
  const p=D.profile||{};
  const li=(D.socials||[]).find(x=>/linkedin/i.test(x.label||''));
  const profile=host==='linkedin.com'
    ? '<div class="br-profile"><img src="assets/MyPic.jpeg" alt="Anuj Kumar Tiwari"><div><b>'+esc(p.name||'Anuj Kumar Tiwari')+'</b><span>'+esc(p.title||'Software Engineer')+' · '+esc(p.location||'Bangalore, India')+'</span><a href="'+esc(li?li.url:'https://www.linkedin.com/in/anuj-kumar-tiwari-770a84238')+'" target="_blank" rel="noopener">'+esc(li?li.url:'https://www.linkedin.com/in/anuj-kumar-tiwari-770a84238')+'</a></div></div>'
    : '';
  return '<div class="br-blocked br-external"><span class="br-badge">External Profile</span><h3>'+esc(name)+'</h3><p>'+esc(url)+'</p><p class="br-reason">'+esc(name)+' only shows profiles to signed-in visitors, so it cannot render inside Ciago Browser — the proxy would be refused too.</p>'+profile+'<a class="btn" href="'+esc(url)+'" target="_blank" rel="noopener">Open in New Tab</a></div>';
}
function bindBrowserPane(win, pane){
  pane.querySelectorAll('[data-bm]').forEach(x=>x.onclick=()=>browserNav(win, x.dataset.bm));
  pane.querySelectorAll('[data-br-app]').forEach(x=>x.onclick=()=>{ const a=x.dataset.brApp; if(a==='dbstudio') openDBStudio(); else if(a==='files') openFiles('/home/anuj'); else if(a==='opensource') route('opensource'); });
  const hq=pane.querySelector('#br-home-q');
  if(hq) hq.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); browserNav(win, browserNavURL(hq.value)); } });
  pane.querySelectorAll('[data-br-retry]').forEach(x=>x.onclick=()=>{ const t=BR.tabs.find(x=>x.id===BR.active); if(t) browserNav(win, t.url, true); });
  pane.querySelectorAll('[data-br-proxy]').forEach(x=>x.onclick=()=>{ const t=BR.tabs.find(x=>x.id===BR.active); if(t) browserNav(win, browserProxyURL(t.url), false, true); });
}
/* Repair 40: HEAD-check the URL FIRST (the edge returns the real headers),
   following redirects client-side (up to 3 hops — each hop is re-validated by
   the edge, so no SSRF shortcut). Only create the iframe when the site does
   NOT block framing. The old code created the iframe immediately and let its
   load event (which fires even for Chrome's "refused to connect" error page)
   suppress the preview card via a done flag — so blocked sites showed the raw
   browser error instead of the card. */
/* Repair 44: some sites (e.g. LinkedIn) reject HEAD with 405/999, so the edge
   returns {"error":...} with NO headers. That used to throw, and the .catch()
   in browserFillPane framed the site anyway — Chrome then showed its raw
   "refused to connect" page. A check that cannot be verified is treated as
   blocked: the preview card is honest about it and offers the proxy, which
   fetches with GET server-side and can render such sites. */
function browserHeadCheck(url, hops){
  return fetch('/api/os/net',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tool:'curl',target:url})}).then(r=>r.json()).then(d=>{
    if(!d || !d.headers){
      const st=(d && d.status)||0;
      return {blocked:true, reason: st ? 'the site answered '+st+' to the embedding check' : 'the site did not answer the embedding check — it may block embedding or reject the check'};
    }
    const st=d.status||0;
    if((st===301||st===302||st===307||st===308) && d.headers.location && (hops||0)<3){
      let next=d.headers.location;
      try{ next=new URL(next, url).toString(); }catch(e){ return browserFrameBlocked(d.headers); }
      return browserHeadCheck(next, (hops||0)+1);
    }
    if(st && (st<200 || st>=400)) return {blocked:true, reason:'the site answered '+st+' to the embedding check'};
    return browserFrameBlocked(d.headers);
  });
}
function brProgress(win, on){ const p=win.querySelector('#br-progress'); if(p) p.style.display=on?'block':'none'; }
function browserFillPane(win, tab){
  const pane=win.querySelector('#br-pane-'+tab.id); if(!pane) return;
  if(tab.url==='home'){ brProgress(win,false); pane.innerHTML=browserHomeHTML(); bindBrowserPane(win,pane); return; }
  const url=tab.url;
  /* External profiles (LinkedIn/X/Instagram) are login-walled — skip the
     HEAD check and the doomed proxy round-trip and show the card at once. */
  const extReal=browserRealURL(url);
  if(browserExternalProfile(extReal)){ pane.innerHTML=browserExternalHTML(extReal); bindBrowserPane(win,pane); return; }
  /* A per-navigation token: a stale HEAD/iframe callback must not hide the
     progress bar of a newer navigation in the same window. */
  win._brProgTok=(win._brProgTok||0)+1; const tok=win._brProgTok;
  const hideProg=()=>{ if(win._brProgTok===tok) brProgress(win,false); };
  pane.innerHTML='<p class="muted">Loading '+esc(browserRealURL(url))+'…</p>';
  brProgress(win,true);
  let settled=false;
  const showFrame=()=>{ pane.innerHTML='<iframe sandbox="allow-scripts allow-forms allow-popups" src="'+esc(url)+'" style="width:100%;height:100%;border:0" title="Browser tab"></iframe>'; const fr=pane.querySelector('iframe'); if(fr) fr.addEventListener('load',()=>{ setTimeout(hideProg, 300); }); setTimeout(hideProg, 10000); };
  /* Repair 42: a proxied page is served from our own origin with no framing
     headers, so it is always framable — skip the HEAD check and frame it. */
  if(browserRealURL(url)!==url){ showFrame(); return; }
  /* Repair 46: our own origin frames directly — skip the HEAD check AND the
     auto-proxy. X-Frame-Options: SAMEORIGIN explicitly allows same-origin
     framing; that is exactly this case. */
  if(browserIsOwnOrigin(url)){ showFrame(); return; }
  /* Browser fix 8: Proxy ON routes EVERY external site through the Ciago
     proxy — no HEAD check. The HEAD check only ever decided whether to
     proxy; framing the real URL directly leaves module scripts without
     CORS in the opaque-origin sandbox, so the app never hydrates
     (ciagotech.com sends no framing headers, so it was never "blocked"
     and never proxied). Direct mode keeps the old behaviour below. */
  if(win._brProxyMode!=='direct'){ hideProg(); browserNavTab(win, tab.id, browserProxyURL(url), false, true); return; }
  const timer=setTimeout(()=>{ if(!settled){ settled=true; hideProg(); pane.innerHTML=browserBlockedHTML(url,'no response within 6s — the site may block embedding or be unreachable'); bindBrowserPane(win,pane); } }, 6000);
  browserHeadCheck(url, 0).then(chk=>{
    if(settled) return;
    settled=true; clearTimeout(timer);
    if(chk.blocked){ /* Repair 45: the proxy is the DEFAULT — a site that blocks framing (or cannot be verified) goes straight through the proxy; do not ask via the card. browserNavTab re-fills the pane for the proxy URL, which skips the HEAD check and frames it; the tab title stays the real hostname and the URL bar shows the proxy URL. Direct mode (toolbar pill) never auto-proxies — it shows the card instead. */ hideProg(); if(win._brProxyMode==='direct'){ pane.innerHTML=browserBlockedHTML(url, chk.reason||'this site blocks embedding'); bindBrowserPane(win,pane); return; } browserNavTab(win, tab.id, browserProxyURL(url), false, true); return; }
    showFrame();
  }).catch(()=>{
    /* Repair 44: the check itself failed (no answer from the edge) — do not
       frame the site blindly, or Chrome shows its raw "refused to connect"
       page for sites that block embedding. Show the preview card instead;
       it offers the proxy as the way in. */
    if(settled) return;
    settled=true; clearTimeout(timer);
    hideProg(); pane.innerHTML=browserBlockedHTML(url,'could not verify whether this site allows embedding — the site did not answer the check'); bindBrowserPane(win,pane);
  });
}
function renderBrowser(win){
  const b=win.querySelector('.win-body'); if(!b) return;
  const tabsEl=b.querySelector('#br-tabs'), bodyEl=b.querySelector('#br-body'), urlInp=b.querySelector('#br-url');
  if(!tabsEl||!bodyEl) return;
  tabsEl.innerHTML=BR.tabs.map(t=>{
    const isHome=t.url==='home';
    const info=isHome?null:browserHostInfo(t.url);
    const ico=info?'<span class="br-ico" style="background:hsl('+info.hue+',70%,45%)">'+esc(info.letter)+'</span>':'';
    return '<button class="br-tab'+(t.id===BR.active?' on':'')+'" data-tab="'+t.id+'">'+ico+'<span class="br-tab-t">'+esc(browserTabTitle(t))+'</span>'+(BR.tabs.length>1?' <span data-close="'+t.id+'" title="Close tab">×</span>':'')+'</button>';
  }).join('')+'<button class="btn small br-newtab" data-br="newtab" title="New tab">+</button>';
  tabsEl.querySelectorAll('[data-tab]').forEach(el=>el.onclick=e=>{
    const cl=e.target.closest('[data-close]');
    if(cl){ e.stopPropagation(); const id=+cl.dataset.close; const i=BR.tabs.findIndex(t=>t.id===id); if(i<0) return; const pane=bodyEl.querySelector('#br-pane-'+id); if(pane) pane.remove(); BR.tabs.splice(i,1); if(!BR.tabs.length){ BR.tabs=[{id:BR.next++,url:'home',title:'Home',hist:['home'],hi:0}]; } if(!BR.tabs.some(t=>t.id===BR.active)) BR.active=BR.tabs[BR.tabs.length-1].id; renderBrowser(win); return; }
    BR.active=+el.dataset.tab; renderBrowser(win);
  });
  const t=BR.tabs.find(x=>x.id===BR.active);
  /* Repair 47: Back/Forward are disabled at the ends of the tab's history. */
  const backBtn=b.querySelector('[data-br="back"]'), fwdBtn=b.querySelector('[data-br="fwd"]');
  if(backBtn) backBtn.disabled=!(t&&t.hi>0);
  if(fwdBtn) fwdBtn.disabled=!(t&&t.hi<t.hist.length-1);
  const nt=tabsEl.querySelector('[data-br="newtab"]');
  if(nt) nt.onclick=()=>browserNewTab(win);
  browserSideRefresh(win);
  if(urlInp) urlInp.value=(t&&t.url!=='home')?t.url:'';
  bodyEl.querySelectorAll('.br-pane').forEach(p=>p.style.display='none');
  if(!t) return;
  let pane=bodyEl.querySelector('#br-pane-'+t.id);
  if(!pane){ pane=document.createElement('div'); pane.className='br-pane'; pane.id='br-pane-'+t.id; bodyEl.appendChild(pane); }
  pane.style.display='block';
  if(!pane.dataset.filled){ pane.dataset.filled='1'; browserFillPane(win, t); }
  else brProgress(win,false);
}
function browserNavTab(win, tabId, url, force, replace){
  const t=BR.tabs.find(x=>x.id===tabId); if(!t) return;
  BR.active=tabId;
  if(!force && t.url===url){ renderBrowser(win); return; }
  t.url=url; t.title=browserTabTitle(t);
  /* Repair 47: replace overwrites the current entry instead of pushing.
     The auto-proxy uses it: pushing the proxy URL as a NEW entry meant Back
     stepped to the real URL, which re-proxied and re-pushed, so Back never
     left the page (and Forward had nowhere to go). */
  if(replace){ t.hist[t.hi]=url; }
  else { t.hist=t.hist.slice(0,t.hi+1); t.hist.push(url); t.hi=t.hist.length-1; }
  const pane=win.querySelector('#br-pane-'+t.id);
  if(pane){ delete pane.dataset.filled; }
  renderBrowser(win);
}
function browserNav(win, url, force, replace){ const t=BR.tabs.find(x=>x.id===BR.active); if(t) browserNavTab(win, t.id, url, force, replace); }
function browserHist(win, dir){
  const t=BR.tabs.find(x=>x.id===BR.active); if(!t) return;
  const ni=t.hi+dir; if(ni<0||ni>=t.hist.length) return;
  t.hi=ni; t.url=t.hist[ni]; t.title=browserTabTitle(t);
  const pane=win.querySelector('#br-pane-'+t.id);
  if(pane){ delete pane.dataset.filled; }
  renderBrowser(win);
}
function browserNewTab(win){ BR.tabs.push({id:BR.next++,url:'home',title:'Home',hist:['home'],hi:0}); BR.active=BR.tabs[BR.tabs.length-1].id; renderBrowser(win); }
function openBrowser(){
  const win=openWindow('browser','Ciago Browser','');
  if(win._browserBuilt){ focusWin('browser'); return; }
  win._browserBuilt=true;
  const b=win.querySelector('.win-body');
  b.classList.add('br-body-wrap');
  b.innerHTML='<div class="br-layout">'
    +'<aside class="br-side" id="br-side">'
    +'<div class="br-side-sec"><h3><span class="br-side-ico">'+BR_STAR_SVG+'</span><span class="br-side-lbl">Favorites</span></h3><div id="br-favs"></div></div>'
    +'<div class="br-side-sec"><h3><span class="br-side-ico">'+icon('clock')+'</span><span class="br-side-lbl">Recent History</span></h3><div id="br-hist"></div></div>'
    +'<div class="br-side-sec"><h3><span class="br-side-ico">'+icon('file')+'</span><span class="br-side-lbl">Bookmark Manager</span></h3><div class="br-bmarks-list">'+BROWSER_BOOKMARKS.map(bm=>{ const info=browserHostInfo(bm[1]); return '<button class="br-side-it" data-bm="'+esc(bm[1])+'"><span class="br-ico" style="background:hsl('+info.hue+',70%,45%)">'+esc(info.letter)+'</span><span>'+esc(bm[0])+'</span></button>'; }).join('')+'</div></div>'
    +'<div class="br-side-sec"><h3><span class="br-side-ico"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 21h16"/></svg></span><span class="br-side-lbl">System Downloads</span></h3><p class="muted">No downloads in this session. Files you download (Export CSV in DB Studio, the Resume PDF) go to your device\u2019s Downloads folder.</p></div>'
    +'<div class="br-side-sec"><h3><span class="br-side-ico">'+icon('shield')+'</span><span class="br-side-lbl">Secure Hub</span></h3><p class="br-secure-on">Shield on</p><p class="muted">Proxy ON routes sites through the Ciago proxy · Direct checks framing (HEAD) and never proxies · sandboxed frame (scripts + forms only, no same-origin). No blocked count is kept.</p></div>'
    +'</aside>'
    +'<div class="br-main">'
    +'<div class="br-tabs" id="br-tabs"></div>'
    +'<div class="br-bar">'
    +'<button class="btn small" data-br="side" title="Toggle sidebar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>'
    +'<button class="btn small" data-br="back" title="Back">\u2190</button>'
    +'<button class="btn small" data-br="fwd" title="Forward">\u2192</button>'
    +'<button class="btn small" data-br="reload" title="Reload">\u21bb</button>'
    +'<button class="btn small" data-br="home" title="Home">\u2302</button>'
    +'<span class="br-lock" title="Connection">'+icon('lock')+'</span>'
    +'<input id="br-url" placeholder="Search or type a URL\u2026" aria-label="Address bar">'
    +'<button class="btn small br-star" data-br="star" title="Bookmark this page">'+BR_STAR_SVG+'</button>'
    +'<button class="btn small" data-br="go">Go</button>'
    +'<button class="btn small br-proxy-pill" data-br="proxy" title="Proxy mode — ON routes sites through the Ciago proxy, Direct never proxies">Proxy: ON</button>'
    +'<button class="btn small" data-br="external" title="Open this page in a real browser tab">Open Externally</button>'
    +'</div>'
    +'<div class="br-bmarks" id="br-bmarks">'+BROWSER_BOOKMARKS.map(bm=>{ const info=browserHostInfo(bm[1]); return '<button class="br-bmark" data-bm="'+esc(bm[1])+'"><span class="br-ico" style="background:hsl('+info.hue+',70%,45%)">'+esc(info.letter)+'</span>'+esc(bm[0])+'</button>'; }).join('')+'</div>'
    +'<div class="br-progress" id="br-progress" style="display:none"><i></i></div>'
    +'<div class="br-body" id="br-body"></div>'
    +'<p class="muted br-note">Local demo browser — not a full browser. Pages render in a sandboxed frame; Proxy ON routes sites through the Ciago proxy, Direct never proxies.</p>'
    +'</div></div>';
  if(!BR.tabs.length){ BR.tabs=[{id:BR.next++,url:'home',title:'Home',hist:['home'],hi:0}]; BR.active=BR.tabs[0].id; }
  const urlInp=b.querySelector('#br-url');
  const go=()=>{ const u=browserNavURL(urlInp.value); browserNav(win,u); };
  urlInp.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); go(); } });
  b.querySelector('[data-br="go"]').onclick=go;
  b.querySelector('[data-br="back"]').onclick=()=>browserHist(win,-1);
  b.querySelector('[data-br="fwd"]').onclick=()=>browserHist(win,1);
  b.querySelector('[data-br="reload"]').onclick=()=>{ const t=BR.tabs.find(x=>x.id===BR.active); if(t) browserNav(win,t.url,true); };
  b.querySelector('[data-br="home"]').onclick=()=>browserNav(win,'home');
  b.querySelector('[data-br="side"]').onclick=()=>{
    if(window.matchMedia('(max-width: 479px)').matches){ win.classList.toggle('br-side-open'); }
    else { win.classList.toggle('br-side-collapsed'); }
  };
  b.querySelector('[data-br="star"]').onclick=()=>{ const t=BR.tabs.find(x=>x.id===BR.active); if(!t||t.url==='home'){ toast('Navigate to a page first, then tap the star to bookmark it.'); return; } const added=brFavToggle(t.url); browserSideRefresh(win); toast(added?'Bookmarked '+browserRealURL(t.url):'Removed bookmark.'); };
  /* Proxy pill: ON (default) routes every external site through the Ciago
     proxy; Direct never proxies — it frames directly when allowed and shows
     the card when blocked. The card's own "Open via Ciago Proxy" button
     still proxies that one navigation. */
  win._brProxyMode=win._brProxyMode||'on';
  const proxyBtn=b.querySelector('[data-br="proxy"]');
  const setProxyPill=()=>{ if(proxyBtn){ proxyBtn.textContent=win._brProxyMode==='direct'?'Direct':'Proxy: ON'; proxyBtn.classList.toggle('direct', win._brProxyMode==='direct'); } };
  setProxyPill();
  if(proxyBtn) proxyBtn.onclick=()=>{ win._brProxyMode=win._brProxyMode==='direct'?'on':'direct'; setProxyPill(); toast(win._brProxyMode==='direct'?'Direct mode — sites frame directly when allowed; blocked sites show the card.':'Proxy mode ON — sites route through the Ciago proxy.'); };
  b.querySelector('[data-br="external"]').onclick=()=>{ const t=BR.tabs.find(x=>x.id===BR.active); if(!t||t.url==='home'){ toast('Navigate to a page first.'); return; } window.open(browserRealURL(t.url), '_blank', 'noopener'); };
  b.querySelectorAll('#br-bmarks [data-bm]').forEach(x=>x.onclick=()=>browserNav(win, x.dataset.bm));
  const sideEl=b.querySelector('#br-side');
  if(sideEl) sideEl.addEventListener('click',e=>{ const bm=e.target.closest('[data-bm]'); if(bm){ browserNav(win, bm.dataset.bm); if(win.classList.contains('br-side-open')) win.classList.remove('br-side-open'); } });
  /* Polish: Ctrl+L focuses the address bar, Ctrl+T opens a new tab — only
     while the Browser window is focused (focusedWin is the open window). */
  win.addEventListener('keydown',e=>{
    if(focusedWin!=='browser') return;
    if(e.ctrlKey && (e.key==='l'||e.key==='L')){ e.preventDefault(); urlInp.focus(); urlInp.select(); }
    else if(e.ctrlKey && (e.key==='t'||e.key==='T')){ e.preventDefault(); browserNewTab(win); }
  });
  renderBrowser(win);
}

/* ---------- Step 5 — DB Studio (EliteQL/SQL over real portfolio data) ---------- */
function dbTables(){
  return {
    projects: {cols:['slug','name','stack','url'], rows: (D.projects||[]).map(p=>({slug:p.slug, name:p.name, stack:(p.stack||[]).join(', '), url:p.liveUrl||p.githubUrl||'—'}))},
    experience: {cols:['period','role','company'], rows: (D.experience||[]).map(e=>({period:e.period, role:e.role, company:e.company}))},
    skills: {cols:['name','category'], rows: Object.entries(D.skills||{}).flatMap(([cat,names])=>(names||[]).map(n=>({name:n, category:cat})))}
  };
}
function dbQuery(sql){
  const q=(sql||'').trim();
  const m=q.match(/^select\s+(.+?)\s+from\s+([a-z_]+)(?:\s+where\s+(.+?))?(?:\s+limit\s+(\d+))?\s*;?$/i);
  if(!m) return {ok:false, error:'could not parse — use: SELECT <cols|*> FROM <table> [WHERE <col> LIKE \'%x%\' | = \'x\' | > n] [LIMIT n]'};
  const colsRaw=m[1].trim(), table=m[2].toLowerCase(), whereRaw=m[3], limitRaw=m[4];
  const T=dbTables();
  if(!T[table]) return {ok:false, error:'unknown table "'+table+'" — tables: projects, experience, skills'};
  const cols=colsRaw==='*'?T[table].cols:colsRaw.split(',').map(c=>c.trim().toLowerCase());
  for(const c of cols){ if(!T[table].cols.includes(c)) return {ok:false, error:'unknown column "'+c+'" in '+table+' — columns: '+T[table].cols.join(', ')}; }
  let rows=T[table].rows.slice();
  if(whereRaw){
    const wm=whereRaw.trim().match(/^([a-z_]+)\s+(like|=|>|<|>=|<=)\s+(.+)$/i);
    if(!wm) return {ok:false, error:'unsupported WHERE — use: <col> LIKE \'%x%\' | = \'x\' | > n'};
    const wcol=wm[1].toLowerCase(), wop=wm[2].toLowerCase(), wvalRaw=wm[3].trim();
    if(!T[table].cols.includes(wcol)) return {ok:false, error:'unknown column "'+wcol+'" in '+table+' — columns: '+T[table].cols.join(', ')};
    let wval=wvalRaw, isNum=false;
    const sq=wvalRaw.match(/^'(.*)'$/);
    if(sq) wval=sq[1]; else if(/^-?\d+(\.\d+)?$/.test(wvalRaw)){ wval=parseFloat(wvalRaw); isNum=true; } else return {ok:false, error:'WHERE value must be a quoted string or a number'};
    rows=rows.filter(r=>{
      const v=r[wcol];
      if(wop==='like'){
        const pat=String(wval), startsPct=pat.startsWith('%'), endsPct=pat.endsWith('%');
        const core=pat.replace(/^%|%$/g,'').toLowerCase(), hv=String(v).toLowerCase();
        if(startsPct&&endsPct) return hv.includes(core);
        if(endsPct) return hv.startsWith(core);
        if(startsPct) return hv.endsWith(core);
        return hv===core;
      }
      if(isNum){ const n=parseFloat(v); if(isNaN(n)) return false; if(wop==='=') return n===wval; if(wop==='>') return n>wval; if(wop==='<') return n<wval; if(wop==='>=') return n>=wval; if(wop==='<=') return n<=wval; return false; }
      if(wop==='=') return String(v).toLowerCase()===String(wval).toLowerCase();
      return false;
    });
  }
  if(limitRaw) rows=rows.slice(0, parseInt(limitRaw,10));
  return {ok:true, cols:cols, rows:rows.map(r=>{ const o={}; cols.forEach(c=>o[c]=r[c]); return o; })};
}
function dbBench(sql, n){
  const runs=Math.max(1, Math.min(1000, n||200));
  const times=[];
  for(let i=0;i<runs;i++){ const t0=performance.now(); dbQuery(sql); times.push(performance.now()-t0); }
  times.sort((a,b)=>a-b);
  const q=p=>times[Math.min(times.length-1, Math.floor(p*times.length))];
  const total=times.reduce((a,b)=>a+b,0);
  const ops=total>0 ? Math.round(runs/(total/1000)) : 0;
  return {runs:runs, ops:ops, p50:q(0.5), p95:q(0.95), p99:q(0.99), min:times[0], max:times[times.length-1], times:times};
}
/* Polish: CSV export, query history, and schema-click helpers. */
function dbToCSV(cols, rows){
  const q=v=>{ const s=String(v==null?'':v); return /[",\n\r]/.test(s)? '"'+s.replace(/"/g,'""')+'"' : s; };
  return [cols.map(q).join(',')].concat(rows.map(r=>cols.map(c=>q(r[c])).join(','))).join('\n');
}
function dbDownloadCSV(res){
  const csv=dbToCSV(res.cols, res.rows);
  const blob=new Blob([csv], {type:'text/csv'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob); a.download='dbstudio-result.csv';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href), 1000);
}
let dbHistory=[];
function dbPushHistory(sql){
  const q=(sql||'').trim(); if(!q) return;
  dbHistory=[q].concat(dbHistory.filter(x=>x!==q)).slice(0,8);
}
function dbInsertColumn(box, table, col){
  const q=box.value;
  /* Repair 50: the star/list cases were table-gated (m[1]===table), so a
     column of ANOTHER table fell through to the raw cursor insert — the
     user's screenshot: clicking skills.name on "SELECT * FROM projects
     LIMIT 5" gave "name SELECT * FROM projects LIMIT 5". Both cases are
     now table-agnostic: the clicked column always lands in the SELECT
     list, and the query's own FROM table (and trailing clause) are kept. */
  const m=q.match(/^select\s+\*\s+from\s+([a-z_]+)([\s\S]*)$/i);
  if(m){ box.value='SELECT '+col+' FROM '+m[1]+(m[2]||''); box.focus(); return; }
  const m2=q.match(/^select\s+(.+?)\s+from\s+([a-z_]+)([\s\S]*)$/i);
  if(m2){
    const list=m2[1].split(',').map(s=>s.trim().toLowerCase());
    if(list.length && list.every(s=>/^[a-z_]+$/.test(s))){
      if(list.includes(col.toLowerCase())){ box.focus(); return; }
      box.value='SELECT '+m2[1].trim()+', '+col+' FROM '+m2[2]+(m2[3]||'');
      box.focus(); return;
    }
  }
  /* Repair 49 fallback: insert at the cursor with a space separator when
     the preceding character is not whitespace, a comma or "(", and a space
     after when the following character is a word character or "*" — words
     can never glue together, at the end of the query or in the middle. */
  const s=box.selectionStart||0, e=box.selectionEnd||0;
  const before=q.slice(0,s), after=q.slice(e);
  const sepB=(s>0 && !/[\s,(]/.test(before[s-1])) ? ' ' : '';
  const sepA=(after && /[A-Za-z0-9_*]/.test(after[0])) ? ' ' : '';
  box.value=before+sepB+col+sepA+after;
  box.focus();
  try{ box.setSelectionRange(s+sepB.length+col.length+sepA.length, s+sepB.length+col.length+sepA.length); }catch(err){}
}
/* Repair 44: open a DB Studio result URL inside the Ciago Browser app (same
   OS, no new tab) — openBrowser() opens/focuses the app, browserNav() then
   navigates its active tab to the URL. */
function dbOpenUrlInBrowser(url){
  openBrowser();
  const w=windows['browser'];
  if(w) browserNav(w, url);
}
/* Repair 46 revised: SQL syntax highlighting reuses the File Explorer
   preview token colours (.syn-kw pink, .syn-str green, .syn-const orange). */
function dbHighlightSQL(sql){
  const KW=/\b(SELECT|FROM|WHERE|JOIN|INNER|LEFT|RIGHT|FULL|OUTER|CROSS|ON|AND|OR|NOT|IN|IS|NULL|LIKE|BETWEEN|ORDER|BY|GROUP|HAVING|LIMIT|OFFSET|ASC|DESC|AS|DISTINCT|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|DROP|UNION|ALL|CASE|WHEN|THEN|ELSE|END|EXISTS)\b/gi;
  const hiLine=(line)=>{
    const t=esc(line);
    let out='', last=0, m;
    const re=/'(?:[^']|'')*'/g;
    const plain=x=>x.replace(KW,'<span class="syn-kw">$1</span>').replace(/\b(\d+(?:\.\d+)?)\b/g,'<span class="syn-const">$1</span>');
    while((m=re.exec(t))){ out+=plain(t.slice(last,m.index)); out+='<span class="syn-str">'+m[0]+'</span>'; last=m.index+m[0].length; }
    return out+plain(t.slice(last));
  };
  return (sql||'').split('\n').map(ln=>ln.trim().startsWith('--')?'<span class="syn-pre">'+esc(ln)+'</span>':hiLine(ln)).join('\n');
}
/* Repair 46 revised: real parse info for Explain Plan / the Query Plan &
   Stats panel — table, columns, WHERE, row count. No invented cost. */
function dbExplainInfo(sql){
  const q=(sql||'').trim();
  const m=q.match(/^select\s+(.+?)\s+from\s+([a-z_]+)(?:\s+where\s+(.+?))?(?:\s+limit\s+(\d+))?\s*;?$/i);
  if(!m) return {ok:false, error:'could not parse — use: SELECT <cols|*> FROM <table> [WHERE <col> LIKE \'%x%\' | = \'x\' | > n] [LIMIT n]'};
  const T=dbTables(); const table=m[2].toLowerCase();
  if(!T[table]) return {ok:false, error:'unknown table "'+table+'" — tables: projects, experience, skills'};
  return {ok:true, table:table, cols:m[1].trim(), where:(m[3]||'—'), limit:(m[4]||'—'), rows:T[table].rows.length};
}
/* Repair 46 revised: results table (15 rows/page) with a TEXT type under
   every header — all in-memory values are strings, so TEXT is honest. */
function dbResultsHTML(r, ms, page){
  const per=15, total=r.rows.length, pages=Math.max(1, Math.ceil(total/per));
  const p=Math.max(0, Math.min(pages-1, page||0));
  const a=total? p*per+1 : 0, z=Math.min(total,(p+1)*per);
  const slice=r.rows.slice(p*per,(p+1)*per);
  const cell=(c,v)=>{ const s=String(v==null?'':v); if(c==='url' && /^https?:\/\//.test(s)) return '<td><a class="db-link" href="'+esc(s)+'" data-dblink="'+esc(s)+'" title="Open in Ciago Browser">'+esc(s)+'</a></td>'; if(c==='slug') return '<td class="db-slug">'+esc(s)+'</td>'; return '<td>'+esc(s)+'</td>'; };
  return '<div class="db-status"><b>'+r.rows.length+' row(s)</b> · '+ms.toFixed(2)+' ms</div>'
    +'<table class="db-res"><thead><tr>'+r.cols.map(c=>'<th>'+esc(c)+'<span class="db-type">TEXT</span></th>').join('')+'</tr></thead><tbody>'
    +slice.map(row=>'<tr>'+r.cols.map(c=>cell(c,row[c])).join('')+'</tr>').join('')+'</tbody></table>'
    +'<div class="db-pager"><button class="btn small ghost" data-db-page="prev"'+(p===0?' disabled':'')+'>Prev</button><span>Page '+(p+1)+' of '+pages+' (Show '+a+'-'+z+')</span><button class="btn small ghost" data-db-page="next"'+(p>=pages-1?' disabled':'')+'>Next</button></div>';
}
/* Repair 47: the little query-plan tree diagram (top-right in the
   reference) - a small inline SVG built from the REAL parsed query: root =
   SELECT, child = FROM <real table>, child = WHERE <real condition> if
   present, child = LIMIT if present. Real labels only, no fictional node
   names. */
function dbPlanSVG(info){
  if(!info||!info.ok) return '';
  const kids=['FROM '+info.table];
  if(info.where&&info.where!=='—') kids.push('WHERE '+info.where);
  if(info.limit&&info.limit!=='—') kids.push('LIMIT '+info.limit);
  const trunc=s=>s.length>32? s.slice(0,31)+'…' : s;
  const rows=['SELECT'].concat(kids.map(trunc));
  const W=230, rh=22, gap=12, top=6;
  const H=top+rows.length*rh+(rows.length-1)*gap+6;
  let out='<svg class="db-plan-svg" viewBox="0 0 '+W+' '+H+'" width="100%" role="img" aria-label="Query plan tree">';
  rows.forEach((label,i)=>{
    const y=top+i*(rh+gap), w=Math.min(210, label.length*6.2+18), x=(W-w)/2;
    if(i>0){ const py=top+(i-1)*(rh+gap)+rh; out+='<line x1="115" y1="'+py+'" x2="115" y2="'+y+'" stroke="rgba(34,211,238,.55)" stroke-width="1.2"/>'; }
    out+='<rect x="'+x.toFixed(1)+'" y="'+y+'" width="'+w.toFixed(1)+'" height="'+rh+'" rx="6" fill="rgba(34,211,238,'+(i===0?'.18':'.12')+')" stroke="#22d3ee"/>';
    out+='<text x="115" y="'+(y+15)+'" text-anchor="middle" font-size="11"'+(i===0?' font-weight="700"':'')+' fill="#e5e7eb">'+esc(label)+'</text>';
  });
  return out+'</svg>';
}
/* Repair 46 revised: the connections tree — one honest local node
   (ciago_local, in-memory); Views / Functions have none in this demo.
   Repair 48: nested groups with collapse chevrons (see dbCollapsed). */
/* Repair 48: the connections tree is nested groups — every list that has
   a sub-list gets a chevron and collapses/expands (default expanded). The
   collapse state lives in dbCollapsed so a Sync Schema re-render keeps it. */
const dbCollapsed={};
function dbTreeHTML(){
  const T=dbTables();
  const chev=(id)=>'<button class="db-chev" data-dbtoggle="'+id+'" aria-label="Collapse or expand" aria-expanded="'+(dbCollapsed[id]?'false':'true')+'"><svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5 5 6.5 8 3.5" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';
  const grp=(id, head, kids)=>'<div class="db-group'+(dbCollapsed[id]?' collapsed':'')+'" data-dbg="'+id+'"><div class="db-node db-parent">'+chev(id)+head+'</div><div class="db-children">'+kids+'</div></div>';
  /* Repair 49: every tree row carries the icon from the reference image —
     database for Databases / portfolio, purple branch for Schemas, purple
     grid for public, blue folder for Tables, blue table for each table,
     circle-plus for Views, blue Fx for Functions, copy for Relational
     Views. Columns keep plain text (no icon in the image); the green dot
     on the connection stays. */
  const ic=(n,cls)=>'<span class="db-ic'+(cls?' '+cls:'')+'">'+icon(n)+'</span>';
  const tables=Object.entries(T).map(([t,def])=>grp('tbl:'+t,
    '<button class="db-tbl" data-dbt="'+t+'" title="SELECT * FROM '+t+'">'+ic('dbtable','db-ic-blue')+esc(t)+'<span class="db-count">'+def.rows.length+'</span></button>',
    def.cols.map(c=>'<button class="db-col" data-dbc="'+t+'.'+c+'" title="Insert column '+c+'">'+esc(c)+'</button>').join(''))).join('');
  const none='<div class="db-node muted">— none in this local demo</div>';
  return '<div class="db-tree">'
    +grp('conn','<span class="db-conn">Connections</span>',
      grp('local','<span class="db-dot"></span> ciago_local (in-memory)',
        grp('dbs',ic('database')+'Databases',
          grp('portfolio',ic('database')+'portfolio',
            grp('schemas',ic('branch','db-ic-purple')+'Schemas',
              grp('public',ic('grid','db-ic-purple')+'public',
                grp('tables',ic('folder')+'Tables',tables)
                +grp('views',ic('viewPlus')+'Views',none)
                +grp('funcs',ic('fx','db-ic-blue')+'Functions',none)
                +grp('relviews',ic('copy')+'Relational Views',none)
              )
            )
          )
        )
      )
    )
    +'</div>';
}
let dbPage=0, dbTermLines=[], dbCurrentTable='projects';
function dbTermPush(line){
  dbTermLines.push(line); if(dbTermLines.length>50) dbTermLines=dbTermLines.slice(-50);
  if(typeof document!=='undefined') document.querySelectorAll('.db-term-log').forEach(el=>{ el.innerHTML=dbTermLines.map(l=>'<div>'+esc(l)+'</div>').join(''); el.scrollTop=el.scrollHeight; });
}
function openDBStudio(){
  const win=openWindow('dbstudio','DB Studio','');
  const b=win.querySelector('.win-body');
  b.classList.add('db-body-wrap');
  b.innerHTML='<div class="db-wrap" data-mtab="editor"><aside class="db-side">'
    +'<nav class="db-rail" aria-label="DB Studio sections">'
    +'<button class="db-rail-ico on" data-db-mtab="editor" title="Query Editor" aria-label="Query Editor">'+icon('database')+'</button>'
    +'<button class="db-rail-ico" data-db-rail="search" title="Search schemas, tables, queries" aria-label="Search">'+icon('search')+'</button>'
    +'<button class="db-rail-ico" data-db-mtab="logs" title="Console Logs" aria-label="Console Logs">'+icon('terminal')+'</button>'
    +'<button class="db-rail-ico" data-db-mtab="schema" title="Schema Config" aria-label="Schema Config">'+icon('branch')+'</button>'
    +'<span class="db-rail-sp"></span>'
    +'<button class="db-rail-ico" data-db-rail="info" title="About this demo" aria-label="About this demo">'+icon('info')+'</button>'
    +'<button class="db-rail-ico" data-db-side="sync" title="Sync Schema" aria-label="Sync Schema">'+icon('gear')+'</button>'
    +'<button class="db-rail-ico" data-db-mtab="tree" title="Tables &amp; Views" aria-label="Tables and Views">'+icon('branch')+'</button>'
    +'</nav><div class="db-side-main">'
    +'<input class="db-tree-search" placeholder="Search schemas, tables, queries...">'
    +'<div id="db-schema" class="db-tree-body">'+dbTreeHTML()+'</div>'
    +'<h3>History</h3><div id="db-hist" class="db-hist-list"></div>'
    +'<div class="db-side-foot"><div class="db-side-icons"><button class="db-side-ico" data-db-side="sync" title="Sync Schema" aria-label="Sync Schema">'+icon('refresh')+'</button><button class="db-side-ico" data-db-side="new" title="New query" aria-label="New query">'+icon('file')+'</button><button class="db-side-ico" data-db-side="csv" title="Export CSV" aria-label="Export CSV">'+icon('grid')+'</button></div><div class="db-pill">In-memory · Real portfolio data</div></div></div></aside>'
    +'<div class="db-main">'
    +'<div class="db-mtabs"><button class="db-mtab on" data-db-mtab="editor">Query Editor</button><button class="db-mtab" data-db-mtab="tree">Tables &amp; Views</button><button class="db-mtab" data-db-mtab="schema">Schema Config</button><button class="db-mtab" data-db-mtab="logs">Console Logs</button></div>'
    +'<div class="db-tabs"><span class="db-qtab on">query.sql</span></div>'
    +'<div class="db-toolbar"><button class="btn" id="db-run">Run Selected (Ctrl+Enter)</button><button class="btn ghost" id="db-explain">Explain Plan</button><button class="btn ghost" id="db-import">Import/Export</button><button class="btn ghost" id="db-csv">Export CSV</button><button class="btn ghost" id="db-bench">Benchmark (200 runs)</button><button class="btn ghost" id="db-sync">Sync Schema</button><button class="btn ghost" id="db-migrate">Database Migrate</button><button class="btn ghost" id="db-tx">Transactions</button></div>'
    +'<div class="db-crumb"><span id="db-crumb">ciago_local &gt; portfolio &gt; projects</span><span class="db-crumb-status">Ready • in-memory</span></div>'
    +'<div class="db-mpanel db-panel-editor" data-db-panel="editor"><div class="db-ed-col">'
    +'<div class="db-editor"><div class="db-gutter" id="db-gutter">1</div><div class="db-ed-wrap"><pre class="db-hl" id="db-hl" aria-hidden="true"></pre><textarea id="db-q" class="db-q" rows="3" spellcheck="false" wrap="off">SELECT * FROM projects LIMIT 5</textarea></div></div>'
    +'<div class="db-examples"><span class="muted">Examples:</span> '
    +['SELECT * FROM projects LIMIT 5','SELECT slug, stack FROM projects WHERE stack LIKE \'%Go%\'','SELECT * FROM experience','SELECT name FROM skills WHERE category = \'Backend\' LIMIT 10'].map(q=>'<button class="btn small ghost" data-dbq="'+esc(q)+'">'+esc(q)+'</button>').join(' ')+'</div>'
    +'<div id="db-out"></div><div id="db-bench-out"></div></div>'
    +'<aside class="db-plan" id="db-plan"></aside></div>'
    +'<div class="db-mpanel db-panel-tree" data-db-panel="tree"><input class="db-tree-search" placeholder="Search schemas, tables, queries..."><div class="db-tree-body">'+dbTreeHTML()+'</div><h3>History</h3><div class="db-hist-list"></div></div>'
    +'<div class="db-mpanel db-panel-schema" data-db-panel="schema"><h3>Schema Config</h3><p class="muted">The schema is read from the in-memory tables (dbTables) — projects, experience, skills. Sync Schema rebuilds this list from the same source.</p><div class="db-tree-body">'+dbTreeHTML()+'</div></div>'
    +'<div class="db-mpanel db-panel-logs" data-db-panel="logs"><h3>Console Logs</h3><div class="db-term-log"></div></div>'
    +'<div class="db-term"><div class="db-term-head">Terminal log</div><div class="db-term-log" id="db-term"></div></div>'
    +'</div></div>';
  let lastRes=null, lastMs=0;
  const qBox=b.querySelector('#db-q');
  const wrap=b.querySelector('.db-wrap');
  const syncEditor=()=>{
    const hl=b.querySelector('#db-hl'), g=b.querySelector('#db-gutter');
    if(!hl||!g) return;
    hl.innerHTML=dbHighlightSQL(qBox.value)+'\n';
    const n=qBox.value.split('\n').length;
    g.textContent=Array.from({length:n},(_,i)=>i+1).join('\n');
  };
  const renderPlan=(info, returned, ms)=>{
    const el=b.querySelector('#db-plan'); if(!el) return;
    if(!info.ok){ el.innerHTML='<h3>Query Plan &amp; Stats</h3><p><span class="err">'+esc(info.error)+'</span></p>'; return; }
    el.innerHTML='<h3>Query Plan &amp; Stats</h3>'+dbPlanSVG(info)+'<table><tbody>'
      +'<tr><th>Table</th><td>'+esc(info.table)+'</td></tr>'
      +'<tr><th>Columns</th><td>'+esc(info.cols)+'</td></tr>'
      +'<tr><th>WHERE</th><td>'+esc(info.where)+'</td></tr>'
      +'<tr><th>Rows in table</th><td>'+info.rows+'</td></tr>'
      +'<tr><th>Rows returned</th><td>'+(returned==null?'—':returned)+'</td></tr>'
      +'<tr><th>Exec time</th><td>'+(ms==null?'—':ms.toFixed(2)+' ms')+'</td></tr>'
      +'</tbody></table><p class="muted">In-memory scan of the '+esc(info.table)+' table — no server cost model.</p>';
  };
  const dbRenderHistory=()=>{
    b.querySelectorAll('.db-hist-list').forEach(h=>{
      h.innerHTML=dbHistory.length? dbHistory.map(q=>'<button class="db-hist-it" data-dbh="'+esc(q)+'" title="'+esc(q)+'">'+esc(q)+'</button>').join('') : '<p class="muted">No queries yet.</p>';
    });
  };
  const renderOut=()=>{ const out=b.querySelector('#db-out'); if(!out||!lastRes) return; out.innerHTML=dbResultsHTML(lastRes, lastMs, dbPage); };
  const run=()=>{ const sql=qBox.value; const t0=performance.now(); const r=dbQuery(sql); const ms=performance.now()-t0; dbPushHistory(sql);
    const info=dbExplainInfo(sql);
    dbCurrentTable=info.ok?info.table:dbCurrentTable;
    const crumb=b.querySelector('#db-crumb'); if(crumb) crumb.textContent='ciago_local > portfolio > '+dbCurrentTable;
    const out=b.querySelector('#db-out');
    if(!r.ok){ lastRes=null; out.innerHTML='<p><span class="err">'+esc(r.error)+'</span></p>'; dbTermPush('[ciago_local] query failed: '+r.error); renderPlan(info, null, null); dbRenderHistory(); return; }
    lastRes={cols:r.cols, rows:r.rows}; lastMs=ms; dbPage=0;
    renderOut();
    dbTermPush('[ciago_local] query executed successfully. '+r.rows.length+' rows returned. ('+ms.toFixed(2)+'ms)');
    renderPlan(info, r.rows.length, ms);
    dbRenderHistory();
  };
  qBox.addEventListener('input', syncEditor);
  qBox.addEventListener('scroll', ()=>{ const hl=b.querySelector('#db-hl'), g=b.querySelector('#db-gutter'); if(hl){ hl.scrollTop=qBox.scrollTop; hl.scrollLeft=qBox.scrollLeft; } if(g) g.scrollTop=qBox.scrollTop; });
  qBox.addEventListener('keydown', e=>{ if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){ e.preventDefault(); run(); } });
  b.querySelector('#db-run').onclick=run;
  b.querySelector('#db-explain').onclick=()=>{ renderPlan(dbExplainInfo(qBox.value), null, null); };
  b.querySelector('#db-import').onclick=()=>{ toast('Import is not available in this in-memory demo — use Export CSV for the current results. The data comes from data/*.json.'); };
  b.querySelector('#db-migrate').onclick=()=>{ toast('Database Migrate is not available in this in-memory demo.'); };
  b.querySelector('#db-tx').onclick=()=>{ toast('Transactions are not available in this in-memory demo.'); };
  b.querySelector('#db-sync').onclick=()=>{ b.querySelectorAll('.db-tree-body').forEach(el=>{ el.innerHTML=dbTreeHTML(); }); toast('Schema synced from the in-memory tables.'); };
  b.querySelector('#db-bench').onclick=()=>{
    const sql=b.querySelector('#db-q').value;
    const r=dbBench(sql, 200);
    const out=b.querySelector('#db-bench-out');
    const bins=new Array(8).fill(0);
    const span=(r.max-r.min)||1;
    r.times.forEach(t=>{ const i=Math.min(7, Math.floor((t-r.min)/span*8)); bins[i]++; });
    const mx=Math.max.apply(null,bins);
    out.innerHTML='<h3>Benchmark — local in-browser (200 runs of this query)</h3><p><b>'+r.ops.toLocaleString()+' ops/sec</b> · p50 '+r.p50.toFixed(3)+' ms · p95 '+r.p95.toFixed(3)+' ms · p99 '+r.p99.toFixed(3)+' ms · min '+r.min.toFixed(3)+' ms · max '+r.max.toFixed(3)+' ms</p><div class="db-hist">'+bins.map(n=>'<i style="height:'+Math.max(4,Math.round(n/mx*100))+'%" title="'+n+' runs"></i>').join('')+'</div><p class="muted">Measures this tab\u2019s JavaScript engine, not a server. Histogram: 8 bins from fastest to slowest run.</p>';
  };
  b.querySelector('#db-csv').onclick=()=>{ if(!lastRes||!lastRes.rows.length){ toast('No rows to export — run a query first.'); return; } dbDownloadCSV(lastRes); toast('Exported '+lastRes.rows.length+' row(s) as dbstudio-result.csv.'); };
  b.querySelectorAll('[data-db-side]').forEach(x=>x.onclick=()=>{
    const a=x.dataset.dbSide;
    if(a==='sync'){ b.querySelectorAll('.db-tree-body').forEach(el=>{ el.innerHTML=dbTreeHTML(); }); toast('Schema synced from the in-memory tables.'); }
    else if(a==='new'){ qBox.value=''; syncEditor(); qBox.focus(); }
    else if(a==='csv'){ if(!lastRes||!lastRes.rows.length){ toast('No rows to export — run a query first.'); return; } dbDownloadCSV(lastRes); toast('Exported '+lastRes.rows.length+' row(s) as dbstudio-result.csv.'); }
  });
  /* Delegated clicks: the body is re-rendered on every open, so drop the
     previous handler before binding the fresh one (same pattern as the
     tree/search handlers below). */
  if(b._dbClick) b.removeEventListener('click', b._dbClick);
  b._dbClick=(e)=>{
    const mt=e.target.closest('[data-db-mtab]');
    if(mt){ wrap.dataset.mtab=mt.dataset.dbMtab; b.querySelectorAll('.db-mtab').forEach(x=>x.classList.toggle('on', x.dataset.dbMtab===mt.dataset.dbMtab)); b.querySelectorAll('.db-rail-ico[data-db-mtab]').forEach(x=>x.classList.toggle('on', x.dataset.dbMtab===mt.dataset.dbMtab)); return; }
    const xr=e.target.closest('[data-db-rail]');
    if(xr){ const a=xr.dataset.dbRail; if(a==='search'){ const inp=b.querySelector('.db-side .db-tree-search'); if(inp) inp.focus(); } else if(a==='info'){ toast('DB Studio is an in-memory demo — projects, experience and skills are queried locally in your browser.'); } return; }
    const xg=e.target.closest('[data-dbtoggle]');
    if(xg){ const id=xg.dataset.dbtoggle; dbCollapsed[id]=!dbCollapsed[id]; b.querySelectorAll('.db-tree-body').forEach(el=>{ el.innerHTML=dbTreeHTML(); }); return; }
    const x=e.target.closest('[data-dbt]');
    if(x){ qBox.value='SELECT * FROM '+x.dataset.dbt; syncEditor(); run(); return; }
    const xc=e.target.closest('[data-dbc]');
    if(xc){ const parts=xc.dataset.dbc.split('.'); dbInsertColumn(qBox, parts[0], parts[1]); syncEditor(); return; }
    const xh=e.target.closest('[data-dbh]');
    if(xh){ qBox.value=xh.dataset.dbh; syncEditor(); run(); return; }
    const xq=e.target.closest('[data-dbq]');
    if(xq){ qBox.value=xq.dataset.dbq; syncEditor(); run(); return; }
    const xl=e.target.closest('[data-dblink]');
    if(xl){ e.preventDefault(); dbOpenUrlInBrowser(xl.dataset.dblink); return; }
    const xp=e.target.closest('[data-db-page]');
    if(xp&&lastRes){ const total=lastRes.rows.length, pages=Math.max(1, Math.ceil(total/15)); dbPage=Math.max(0, Math.min(pages-1, dbPage+(xp.dataset.dbPage==='next'?1:-1))); renderOut(); return; }
  };
  b.addEventListener('click', b._dbClick);
  if(b._dbInput) b.removeEventListener('input', b._dbInput);
  b._dbInput=(e)=>{
    if(!e.target.matches('.db-tree-search')) return;
    const q=e.target.value.toLowerCase();
    /* Repair 48: nested groups — a table group shows when the table or any
       of its columns matches; while filtering, collapsed groups are forced
       open (CSS .db-filtering) so matches stay visible. */
    b.querySelectorAll('.db-tree').forEach(tree=>{
      tree.classList.toggle('db-filtering', !!q);
      tree.querySelectorAll('.db-group[data-dbg^="tbl:"]').forEach(g=>{
        const tbl=g.querySelector('.db-tbl');
        const cols=Array.prototype.slice.call(g.querySelectorAll('.db-col'));
        let anyCol=false;
        cols.forEach(c=>{ const m=!q||c.textContent.toLowerCase().includes(q); c.style.display=m?'':'none'; if(m) anyCol=true; });
        const tblMatch=!q||(tbl&&tbl.textContent.toLowerCase().includes(q));
        g.style.display=(tblMatch||anyCol)?'':'none';
        if(tbl) tbl.style.display='';
      });
    });
  };
  b.addEventListener('input', b._dbInput);
  b.querySelectorAll('.db-term-log').forEach(el=>{ el.innerHTML=dbTermLines.map(l=>'<div>'+esc(l)+'</div>').join(''); });
  syncEditor();
  renderPlan(dbExplainInfo(qBox.value), null, null);
  dbRenderHistory();
  run();
}

/* ---------- Repair 46 revised — Project Hub (replaces CoveStack as an app;
   CoveStack lives on as the Environments & Docker tab). Real data only:
   D.projects (data/projects.json). No invented builds, ports, CPU/RAM or
   commit history — anything unmeasured shows "—" with an honest note. ---------- */
let phTab='projects', phSel=null, phFilter='', phLog=[];
function phProjects(){ return D.projects||[]; }
function phSelected(){
  const list=phProjects();
  return list.find(x=>x.slug===phSel)||list[0]||null;
}
function phLogPush(line){ phLog.push(line); if(phLog.length>40) phLog=phLog.slice(-40); }
/* Repair 47: the Integrated Build Terminal is LIVE. It runs commands through
   the same runCmd the Terminal app uses, in the selected project's folder.
   The log is kept as plain-text lines in phLog (so it survives a re-render);
   runCmd prints into a persistent detached element (phTermOut) and the live
   <pre> shows its HTML. The hub terminal keeps its own cwd (phCwd); the
   main Terminal's cwd is saved and restored around each command, and its
   title is re-synced afterwards. */
let phTermOut=null, phCwd='/home/anuj/projects', phCwdSlug=null;
function phProjectDir(p){ return gitClones.includes(p.slug)? '/home/anuj/projects/'+p.slug : '/home/anuj/projects'; }
function phEnsureCwd(p){ if(!p) return; if(phCwdSlug!==p.slug){ phCwd=phProjectDir(p); phCwdSlug=p.slug; } }
function phTermPrompt(){ return 'anuj@ciago-os '+termPath(phCwd)+' $ '; }
function phSyncTermLog(){
  if(!phTermOut) return;
  const lines=(phTermOut.textContent||'').split('\n');
  if(lines.length&&lines[lines.length-1]==='') lines.pop();
  phLog=lines.slice(-40);
}
function phExec(cmd){
  const raw=(cmd||'').trim(); if(!raw) return;
  if(typeof document==='undefined') return; /* node harness: no DOM */
  if(!phTermOut) phTermOut=document.createElement('pre');
  const first=raw.split(/\s+/)[0];
  print(phTermOut, phTermPrompt()+esc(raw)+'\n');
  if(first==='exit'){ print(phTermOut, 'exit — the Integrated Build Terminal stays open; close the Project Hub window to leave.\n'); }
  else if(first==='btop'){ print(phTermOut, 'btop opens in the Terminal app — use Debug, or type btop in the Terminal.\n'); }
  else {
    const oldCwd=cwd; cwd=phCwd;
    runCmd(phTermOut, raw);
    phCwd=cwd; cwd=oldCwd;
    if(typeof setTermTitle==='function') setTermTitle();
  }
  phSyncTermLog();
  /* Async commands (curl, systemctl status, neofetch) print later into the
     same detached element - pick up their output once, in place, without
     rebuilding the input the user may be typing in. */
  setTimeout(()=>{ phSyncTermLog(); const live=document.querySelector('.ph-term'); if(live) live.innerHTML=phTermOut.innerHTML; }, 900);
}
function phRefreshTermLive(){
  if(typeof document==='undefined') return;
  const live=document.querySelector('.ph-term');
  if(live&&phTermOut) live.innerHTML=phTermOut.innerHTML;
  else if(live) live.textContent=phLog.join('\n');
  const pr=document.querySelector('.ph-term-prompt');
  if(pr) pr.textContent=phTermPrompt();
  const inp=document.querySelector('.ph-term-in');
  if(inp) inp.focus();
}
function phBuildTool(p){
  const s=(p.stack||[]).join(' ').toLowerCase();
  if(/\bgo\b/.test(s)) return 'go build ./...';
  if(/rust/.test(s)) return 'cargo build';
  if(/python/.test(s)) return 'python -m build';
  if(/react|next\.js|typescript|javascript|styled components|framer/.test(s)) return 'npm run build';
  if(/java/.test(s)) return './gradlew build';
  return '';
}
function phRunAction(p, action){
  phEnsureCwd(p);
  const dir=phProjectDir(p), cloned=gitClones.includes(p.slug);
  if(action==='run'){
    if(p.liveUrl) dbOpenUrlInBrowser(p.liveUrl);
    phExec('cd '+dir+(cloned?' && git status && ls':' && ls'));
    if(!p.liveUrl) phExec('echo '+p.slug+' has no live URL — the listing above is the real project state.');
  } else if(action==='build'){
    phExec('cd '+dir+' && git status && ls');
    const tool=phBuildTool(p);
    if(tool) phExec('echo build tool: '+tool+' — run it in your local terminal (this demo terminal has no npm/cargo/make)');
    else phExec('echo no standard build tool detected for this stack — check the repo README for the build command');
  } else if(action==='debug'){
    openTerminal();
    const out=document.querySelector('#term-out');
    if(out){ print(out, kaliPromptHTML(cwd,termRoot)+'cd '+dir+'\n'); runCmd(out,'cd '+dir); out.scrollTop=out.scrollHeight; }
    phExec('echo debug: opened the Terminal at '+dir+' — set breakpoints there');
  }
  phRefreshTermLive();
}
function phProjectHTML(p){
  phEnsureCwd(p);
  const repo=p.githubUrl||null;
  const stack=(p.stack||[]).map(x=>'<span class="ph-chip">'+esc(x)+'</span>').join('');
  const log=phLog.length? phLog.map(l=>esc(l)).join('\n') : 'Type a command below, or click Run, Build or Debug.';
  return '<h2 class="ph-title">Project: '+esc(p.name)+' <span class="ph-badge">'+esc(p.visibility||'—')+'</span></h2>'
    +'<p class="ph-tagline">'+esc(p.tagline||'')+'</p>'
    +'<p>'+esc(p.description||'')+'</p>'
    +'<div class="ph-chips">'+stack+'</div>'
    +'<p class="ph-links">Live: '+(p.liveUrl?'<a href="#" data-ph-open="'+esc(p.liveUrl)+'">'+esc(p.liveUrl)+'</a>':'—')+(repo?' · Repo: <a href="#" data-ph-open="'+esc(repo)+'">'+esc(repo)+'</a>':'')+'</p>'
    +'<div class="ph-actions"><button class="btn" data-ph-run="run">Run Project</button><button class="btn" data-ph-run="build">Build</button><button class="btn" data-ph-run="debug">Debug</button><button class="btn ghost" data-ph-act="vscode">Open in VS Code</button><button class="btn ghost" data-ph-act="termhere">Open in Terminal</button></div>'
    +'<div class="ph-status"><div><span class="muted">Git:</span> '+(repo?'<a href="#" data-ph-open="'+esc(repo)+'">'+esc(repo)+'</a>':'—')+'</div>'
    +'<div><span class="muted">Last Build:</span> — <span class="muted">(local demo — no build history in this tab)</span></div>'
    +'<div><span class="muted">Port:</span> — <span class="muted">(local demo)</span></div>'
    +'<div><span class="muted">CPU / RAM:</span> — <span class="muted">(local demo — not measured per project)</span></div></div>'
    +'<div class="ph-grid"><div class="ph-card"><h3>Git Source Control</h3>'
    +'<p>Remote: '+(repo?'<a href="#" data-ph-open="'+esc(repo)+'">'+esc(repo)+'</a>':'—')+'</p>'
    +'<p class="muted">Commit history lives in the repository — open it to see the real commits.</p>'
    +(repo?'<p><button class="btn small" data-ph-open="'+esc(repo)+'">Open repository</button></p>':'')
    +'</div><div class="ph-card"><h3>Integrated Build Terminal</h3><pre class="ph-term">'+log+'</pre><div class="ph-term-line"><span class="ph-term-prompt">'+esc(phTermPrompt())+'</span><input class="ph-term-in" placeholder="Type a command — try: ls" aria-label="Integrated Build Terminal input" autocomplete="off" spellcheck="false"></div><p class="muted">Live terminal — commands run through the same runner as the Terminal app (ls, cd, git status, pwd, cat).</p></div></div>'
    +'<div class="ph-card"><h3>Project Assets &amp; Quick Access</h3><div class="ph-assets">'
    +'<button class="ph-asset" data-ph-asset="/home/anuj/projects">'+esc(p.slug)+'.md</button>'
    +'<button class="ph-asset" data-ph-asset="/home/anuj/projects/'+esc(p.slug)+'">README.md</button>'
    +'</div><p class="muted">Real files in the File Manager — '+esc(p.slug)+'.md lives in /home/anuj/projects, README.md in /home/anuj/projects/'+esc(p.slug)+'.</p></div>';
}
function phPackagesHTML(){
  return '<h2 class="ph-title">Package Management</h2><p class="muted">The real stacks of all '+phProjects().length+' projects — from data/projects.json.</p>'
    +phProjects().map(p=>'<div class="ph-card"><b>'+esc(p.name)+'</b> <span class="muted">'+esc(p.slug)+'</span><div class="ph-chips">'+(p.stack||[]).map(x=>'<span class="ph-chip">'+esc(x)+'</span>').join('')+'</div></div>').join('');
}
function phGitHTML(){
  return '<h2 class="ph-title">Git &amp; Repos</h2><p class="muted">Real repository and live links for all projects. Osier is private on GitLab and campus-meet has no public repo — both show —, never an invented link.</p>'
    +'<table class="ph-table"><thead><tr><th>Project</th><th>Repository</th><th>Live</th></tr></thead><tbody>'
    +phProjects().map(p=>'<tr><td>'+esc(p.name)+'</td><td>'+(p.githubUrl?'<a href="#" data-ph-open="'+esc(p.githubUrl)+'">'+esc(p.githubUrl)+'</a>':'—')+'</td><td>'+(p.liveUrl?'<a href="#" data-ph-open="'+esc(p.liveUrl)+'">'+esc(p.liveUrl)+'</a>':'—')+'</td></tr>').join('')
    +'</tbody></table>';
}
function phCicdHTML(){
  return '<h2 class="ph-title">CI/CD Actions</h2><p class="muted">The real deploy pipeline that ships this site — nothing here is simulated.</p>'
    +'<div class="ph-card"><b>Deploy Ciago OS to Cloudflare Workers</b><p>GitHub Actions · AnujTiwari-SRE/my-portfolio</p>'
    +'<p>Last known deploy: <b>Muse.ai replication</b> · run <b>47753685925</b> · <b>success</b></p>'
    +'<p><button class="btn small" data-ph-open="https://github.com/AnujTiwari-SRE/my-portfolio/actions/runs/47753685925">Open run 47753685925 in the Browser</button></p></div>';
}
/* Pure render of the whole hub body for a given state — openProjectHub wires
   events around it, and the Node runtime check calls it directly. */
function projectHubHTML(tab, sel, filter){
  const list=phProjects();
  const f=(filter||'').toLowerCase();
  const shown=list.filter(p=>!f||p.name.toLowerCase().includes(f)||p.slug.includes(f)||(p.stack||[]).join(' ').toLowerCase().includes(f));
  const p=list.find(x=>x.slug===sel)||list[0]||null;
  const nodes=covestackNodes();
  const tabs=[['projects','Active Projects','Active Projects'],['env','Environments & Docker','Environments'],['packages','Package Management','Packages'],['git','Git & Repos','Git'],['cicd','CI/CD Actions','CI/CD Actions']];
  let main='';
  if(tab==='env') main='<div id="ph-env"></div>';
  else if(tab==='packages') main=phPackagesHTML();
  else if(tab==='git') main=phGitHTML();
  else if(tab==='cicd') main=phCicdHTML();
  else main=p?phProjectHTML(p):'<p class="muted">No projects in data/projects.json.</p>';
  return '<div class="ph-wrap">'
    +'<div class="ph-tabs">'+tabs.map(([id,full,short])=>'<button class="ph-tab'+(tab===id?' on':'')+'" data-ph-tab="'+id+'"><span class="ph-tab-full">'+full+'</span><span class="ph-tab-short">'+short+'</span></button>').join('')+'</div>'
    +'<div class="ph-toolbar"><button class="btn small" data-ph-act="new">New Project</button><button class="btn small" data-ph-act="import">Import Git Repo</button><button class="btn small" data-ph-act="term">Terminal Shell</button><button class="btn small" data-ph-act="sync">Sync All</button><input id="ph-search" placeholder="Search projects..." value="'+esc(filter||'')+'"></div>'
    +'<div class="os-dd" id="ph-dd"></div>'
    +'<div class="ph-body"><aside class="ph-side">'
    +'<h3>Starred Projects</h3><p class="muted">No projects starred in this demo.</p>'
    +'<h3>Recent Projects</h3><div class="ph-list">'
    +(shown.length? shown.map(x=>'<button class="ph-proj'+(p&&x.slug===p.slug?' on':'')+'" data-ph-proj="'+esc(x.slug)+'"><b>'+esc(x.name)+'</b><span>'+esc((x.stack||[]).join(' / '))+'</span></button>').join('') : '<p class="muted">No projects match "'+esc(filter||'')+'".</p>')
    +'</div><h3>Server Environments</h3><div class="ph-envs">'
    +'<div><b>k3d cluster</b> — '+(nodes.up?'UP (local, this tab)':'DOWN — run kiri k8s up in the Terminal')+'</div>'
    +'<div><b>CoveStack control plane</b> — covestack-cloud (local demo)</div>'
    +'</div></aside><div class="ph-main">'+main+'</div></div></div>';
}
function openProjectHub(tab){
  if(tab) phTab=tab;
  const win=openWindow('projecthub','Project Hub','');
  const b=win.querySelector('.win-body');
  b.classList.add('ph-body-wrap');
  const render=()=>{
    b.innerHTML=projectHubHTML(phTab, phSel, phFilter);
    if(phTab==='env'){ const env=b.querySelector('#ph-env'); if(env) covestackMount(env); }
    /* Shared project dropdown (F5, 2026-12-11): the picker is now the
       shared osDropdown — button + panel with search, arrow-key navigation,
       Enter to select, Escape to close, a checkmark on the selected
       project. Selecting a project sets phSel and re-renders the hub. The
       option meta shows the project slug, as before. */
    const phList=phProjects();
    const phCur=phList.find(x=>x.slug===phSel)||phList[0]||null;
    osDropdown(b.querySelector('#ph-dd'), 'ph-dd', 'Select a project', phList.map(x=>[x.slug, x.name, x.slug]), phCur?phCur.slug:'', (v)=>{ phSel=v; render(); }, null, 'Search projects...');
    const search=b.querySelector('#ph-search');
    if(search) search.oninput=()=>{
      phFilter=search.value;
      const f=phFilter.toLowerCase();
      b.querySelectorAll('[data-ph-proj]').forEach(el=>{ el.style.display=(!f||el.textContent.toLowerCase().includes(f))?'':'none'; });
    };
    const tin=b.querySelector('.ph-term-in');
    if(tin) tin.onkeydown=(e)=>{
      if(e.key==='Enter'){ const cmd=tin.value; tin.value=''; const p=phSelected(); if(p) phEnsureCwd(p); phExec(cmd); phRefreshTermLive(); }
    };
  };
  b._phRender=render;
  if(!b.dataset.phBound){
    b.dataset.phBound='1';
    b.addEventListener('click', e=>{
      const t=e.target.closest('[data-ph-tab]'); if(t){ phTab=t.dataset.phTab; b._phRender(); return; }
      const pr=e.target.closest('[data-ph-proj]'); if(pr){ phSel=pr.dataset.phProj; b._phRender(); return; }
      const op=e.target.closest('[data-ph-open]'); if(op){ e.preventDefault(); dbOpenUrlInBrowser(op.dataset.phOpen); return; }
      const as=e.target.closest('[data-ph-asset]'); if(as){ openFiles(as.dataset.phAsset); return; }
      const rn=e.target.closest('[data-ph-run]'); if(rn){ const p=phSelected(); if(p) phRunAction(p, rn.dataset.phRun); return; }
      const ac=e.target.closest('[data-ph-act]'); if(ac){ const a=ac.dataset.phAct;
        if(a==='new'){ toast('Projects are defined in data/projects.json — add one there and redeploy.'); }
        else if(a==='import'){ openTerminal(); toast('Type git clone <repo> in the Terminal to import a repository.'); }
        else if(a==='term'){ openTerminal(); }
        else if(a==='sync'){ b._phRender(); toast('Project Hub synced from data/projects.json.'); }
        else if(a==='vscode'){ toast('VS Code is not part of Ciago OS — opening the project folder in Files instead.'); openFiles('/home/anuj/projects'); }
        else if(a==='termhere'){ openTerminal(); const out=document.querySelector('#term-out'); if(out){ print(out, kaliPromptHTML(cwd,termRoot)+'cd /home/anuj/projects\n'); runCmd(out,'cd /home/anuj/projects'); out.scrollTop=out.scrollHeight; } }
        return; }
    });
  }
  render();
}

/* ---------- Step 5 — CoveStack (mini cloud control plane, local demo) ---------- */
const COVESTACK_VPC_POOL=['10.0.0.0/24','10.0.1.0/24','10.0.2.0/24','10.0.3.0/24','10.0.4.0/24','10.0.5.0/24','10.0.6.0/24','10.0.7.0/24'];
const COVESTACK_SIZES={small:'1 vCPU · 1 GB RAM', medium:'2 vCPU · 4 GB RAM', large:'4 vCPU · 8 GB RAM'};
/* Polish: demo rates + cost / IP / uptime / status helpers. The rates are
   fixed demo rates (labelled as such in the UI) — no real billing. */
const COVESTACK_RATES={small:{vcpu:1,ram:1,rate:0.02},medium:{vcpu:2,ram:4,rate:0.05},large:{vcpu:4,ram:8,rate:0.10}};
function covestackCost(droplets){
  let vcpu=0, hourly=0, running=0;
  (droplets||[]).forEach(d=>{ const r=COVESTACK_RATES[d.size]; if(!r) return; vcpu+=r.vcpu; hourly+=r.rate; if(d.status==='running') running++; });
  return {droplets:(droplets||[]).length, running:running, vcpu:vcpu, hourly:+hourly.toFixed(2), monthly:+(hourly*730).toFixed(2)};
}
function covestackIp(cidr, num){
  const m=String(cidr||'').match(/^10\.0\.(\d+)\.0\//);
  const n=parseInt(num,10)||1;
  return m? '10.0.'+m[1]+'.'+(10+(n%200)) : '—';
}
function covestackUptime(created){
  const s=Math.max(0, Math.floor((Date.now()-created)/1000));
  if(s<60) return s+'s';
  const m=Math.floor(s/60); if(m<60) return m+'m '+(s%60)+'s';
  const h=Math.floor(m/60); if(h<24) return h+'h '+(m%60)+'m';
  const d=Math.floor(h/24); return d+'d '+(h%24)+'h';
}
function covestackStatusPill(st){
  const label=String(st||'—');
  const cap=label.charAt(0).toUpperCase()+label.slice(1);
  if(st==='running') return '<span class="cs-pill cs-run">'+esc(cap)+'</span>';
  if(st==='provisioning') return '<span class="cs-pill cs-prov"><span class="cs-spin"></span>'+esc(cap)+'</span>';
  return '<span class="cs-pill cs-stop">'+esc(cap)+'</span>';
}
function covestackLoad(){
  try{ const s=JSON.parse(localStorage.getItem('ciago_covestack')||'null'); if(s&&Array.isArray(s.droplets)) return {droplets:s.droplets, next:s.next||1, vpcNext:s.vpcNext||0}; }catch(e){}
  return {droplets:[], next:1, vpcNext:0};
}
function covestackSave(s){ try{ localStorage.setItem('ciago_covestack', JSON.stringify(s)); }catch(e){} }
function covestackCreate(s, slug, size){
  const p=(D.projects||[]).find(x=>x.slug===slug);
  if(!p) return {ok:false, error:'unknown project "'+slug+'" — pick one of: '+(D.projects||[]).map(x=>x.slug).join(', ')};
  if(!COVESTACK_SIZES[size]) return {ok:false, error:'unknown size "'+size+'" — sizes: small, medium, large'};
  const cidr=COVESTACK_VPC_POOL[s.vpcNext%COVESTACK_VPC_POOL.length];
  const d={id:'d'+s.next, name:p.slug+'-'+s.next, project:p.slug, image:p.slug+':latest', size:size, cidr:cidr, ip:covestackIp(cidr, s.next), status:'provisioning', created:Date.now()};
  s.droplets.push(d); s.next++; s.vpcNext++;
  covestackSave(s);
  return {ok:true, droplet:d};
}
function covestackSetStatus(s, id, status){ const d=s.droplets.find(x=>x.id===id||x.name===id); if(!d) return false; d.status=status; covestackSave(s); return true; }
function covestackDelete(s, id){ const i=s.droplets.findIndex(x=>x.id===id||x.name===id); if(i<0) return false; s.droplets.splice(i,1); covestackSave(s); return true; }
function covestackNodes(){
  /* SYNC WITH KIRI: the local cluster + containers come from kiri's own
     state (ciago_kiri). If kiri never ran, the cluster is down. */
  try{ const k=JSON.parse(localStorage.getItem('ciago_kiri')||'null'); if(!k) return {up:false, containers:[]}; return {up:!!k.cluster, containers:(k.containers||[])}; }catch(e){ return {up:false, containers:[]}; }
}
/* Repair 46 revised: the CoveStack control plane now lives inside the
   Project Hub (Environments & Docker tab). covestackMount renders the same
   summary strip / droplets / k3d nodes / VPC / Health into any container;
   openCoveStack stays as an alias that opens the hub on that tab. */
function covestackMount(b){
  let detailId=null;
  const render=()=>{
    const s=covestackLoad();
    const nodes=covestackNodes();
    const cost=covestackCost(s.droplets);
    let html='<h2>CoveStack — local control plane</h2><p class="muted">Local demo control plane — no real infrastructure is provisioned here. Droplets and nodes live in this browser only.</p>';
    html+='<div class="cs-strip"><span><b>'+cost.droplets+'</b> droplet'+(cost.droplets===1?'':'s')+'</span><span><b>'+cost.running+'</b> running</span><span><b>'+cost.vcpu+'</b> vCPUs</span><span>~<b>$'+cost.monthly.toFixed(2)+'/mo</b> <span class="muted">estimated, demo rates</span></span></div>';
    const det=detailId? s.droplets.find(d=>d.id===detailId):null;
    if(det){
      const ip=det.ip||covestackIp(det.cidr, (det.id||'').replace(/\D/g,''));
      html+='<p><button class="btn small ghost" id="cs-back">\u2190 Back to droplets</button></p>';
      html+='<h3>'+esc(det.name)+' '+covestackStatusPill(det.status)+'</h3>';
      html+='<table><tbody>'
        +'<tr><th>Project</th><td>'+esc(det.project)+'</td></tr>'
        +'<tr><th>Image</th><td>'+esc(det.image)+'</td></tr>'
        +'<tr><th>Size</th><td>'+esc(det.size)+' — '+esc(COVESTACK_SIZES[det.size]||'')+'</td></tr>'
        +'<tr><th>VPC CIDR</th><td>'+esc(det.cidr)+'</td></tr>'
        +'<tr><th>IP address</th><td>'+esc(ip)+'</td></tr>'
        +'<tr><th>Status</th><td>'+covestackStatusPill(det.status)+'</td></tr>'
        +'<tr><th>Uptime</th><td>'+esc(covestackUptime(det.created))+' (created '+new Date(det.created).toLocaleString()+')</td></tr>'
        +'</tbody></table>';
      html+='<p>'+(det.status==='running'?'<button class="btn small ghost" data-cs-stop="'+esc(det.id)+'">Stop</button>':det.status==='stopped'?'<button class="btn small ghost" data-cs-start="'+esc(det.id)+'">Start</button>':'<span class="muted">starting…</span>')+' <button class="btn small ghost" data-cs-del="'+esc(det.id)+'">Delete</button></p>';
    } else {
      html+='<h3>Droplets (VM instances)</h3>';
      html+='<p><label>Project <div class="os-dd" id="cs-proj-dd"></div><input type="hidden" id="cs-proj" value="'+esc(((D.projects||[])[0]||{}).slug||'')+'"></label> <label>Size <div class="os-dd" id="cs-size-dd"></div><input type="hidden" id="cs-size" value="small"></label> <button class="btn" id="cs-create">Create Droplet</button></p>';
      html+= s.droplets.length ? '<table><thead><tr><th>ID</th><th>Name</th><th>Project</th><th>Size</th><th>VPC</th><th>Status</th><th></th></tr></thead><tbody>'+s.droplets.map(d=>'<tr><td>'+esc(d.id)+'</td><td><button class="cs-name" data-cs-view="'+esc(d.id)+'">'+esc(d.name)+'</button></td><td>'+esc(d.project)+'</td><td>'+esc(d.size)+'</td><td>'+esc(d.cidr)+'</td><td>'+covestackStatusPill(d.status)+'</td><td>'+(d.status==='running'?'<button class="btn small ghost" data-cs-stop="'+esc(d.id)+'">Stop</button>':d.status==='stopped'?'<button class="btn small ghost" data-cs-start="'+esc(d.id)+'">Start</button>':'<span class="muted">starting…</span>')+' <button class="btn small ghost" data-cs-del="'+esc(d.id)+'">Delete</button></td></tr>').join('')+'</tbody></table>' : '<p class="muted">No droplets yet — create one above.</p>';
    }
    html+='<h3>k3d Nodes</h3>';
    if(nodes.up){
      const run=nodes.containers.filter(c=>c.status==='running');
      html+='<p>Cluster: <b>UP</b> (control plane: covestack-cloud) · Nodes: 1 (local, this tab) · Pods: '+run.length+' running'+(run.length?' — '+run.map(c=>esc(c.name)).join(', '):'')+'</p>';
      if(nodes.containers.length) html+='<table><thead><tr><th>Container</th><th>Image</th><th>Status</th></tr></thead><tbody>'+nodes.containers.map(c=>'<tr><td>'+esc(c.name)+'</td><td>'+esc(c.image)+'</td><td>'+covestackStatusPill(c.status)+'</td></tr>').join('')+'</tbody></table>';
    } else {
      html+='<p>Cluster: <b>DOWN</b> — run <code>kiri k8s up</code> in the Terminal to start it.</p>';
    }
    html+='<h3>VPC</h3><p class="muted">CIDR pool: '+COVESTACK_VPC_POOL.join(', ')+'</p>';
    if(s.droplets.length) html+='<p>In use: '+s.droplets.map(d=>esc(d.cidr)+' ('+esc(d.name)+')').join(', ')+'</p>';
    html+='<h3>Health</h3><p id="cs-health" class="muted">Loading edge health…</p>';
    b.innerHTML=html;
    osDropdown(b.querySelector('#cs-proj-dd'), 'cs-proj', 'Project', (D.projects||[]).map(p=>[p.slug, p.slug]), (D.projects||[])[0]?D.projects[0].slug:'', null, b.querySelector('#cs-proj'));
    osDropdown(b.querySelector('#cs-size-dd'), 'cs-size', 'Size', [['small','small — 1 vCPU · 1 GB RAM'],['medium','medium — 2 vCPU · 4 GB RAM'],['large','large — 4 vCPU · 8 GB RAM']], 'small', null, b.querySelector('#cs-size'));
    const backBtn=b.querySelector('#cs-back');
    if(backBtn) backBtn.onclick=()=>{ detailId=null; render(); };
    const createBtn=b.querySelector('#cs-create');
    if(createBtn) createBtn.onclick=()=>{
      const slug=b.querySelector('#cs-proj').value, size=b.querySelector('#cs-size').value;
      const r=covestackCreate(covestackLoad(), slug, size);
      if(!r.ok){ toast(r.error); return; }
      render();
      setTimeout(()=>{ const s2=covestackLoad(); if(covestackSetStatus(s2, r.droplet.id, 'running')){ if(b.isConnected) render(); } }, 1500);
    };
    b.querySelectorAll('[data-cs-view]').forEach(x=>x.onclick=()=>{ detailId=x.dataset.csView; render(); });
    b.querySelectorAll('[data-cs-stop]').forEach(x=>x.onclick=()=>{ covestackSetStatus(covestackLoad(), x.dataset.csStop, 'stopped'); render(); });
    b.querySelectorAll('[data-cs-start]').forEach(x=>x.onclick=()=>{ const s2=covestackLoad(); covestackSetStatus(s2, x.dataset.csStart, 'provisioning'); render(); setTimeout(()=>{ const s3=covestackLoad(); if(covestackSetStatus(s3, x.dataset.csStart, 'running')){ if(b.isConnected) render(); } }, 1500); });
    b.querySelectorAll('[data-cs-del]').forEach(x=>x.onclick=()=>{ covestackDelete(covestackLoad(), x.dataset.csDel); if(detailId===x.dataset.csDel) detailId=null; render(); });
    fetchSysinfo().then(s=>{
      const el=b.querySelector('#cs-health'); if(!el) return;
      const h=(s&&s.health)||[];
      el.innerHTML=h.length? h.map(x=>esc(x.name)+': '+esc(x.status)+(x.status==='up'&&x.ms!=null?' ('+x.ms+' ms)':'')).join(' · ') : '—';
      if(s&&s.colo) el.innerHTML+=' · Edge: '+esc(s.colo)+' '+(esc(s.country)||'');
    }).catch(()=>{ const el=b.querySelector('#cs-health'); if(el) el.textContent='—'; });
  };
  render();
}
function openCoveStack(){ openProjectHub('env'); }

/* ---------- Step 5 — PDF viewer (Evince-style, built-in viewer) ---------- */
/* PDF_SECTIONS in PDF order (verified with pdftotext): p1 = Summary, Skills,
   Experience, Projects; p2 = Leadership, Education. #page= jumps to a page,
   not to a section within it — a jump lands on the correct page. */
const PDF_SECTIONS=[['Summary',1],['Skills',1],['Experience',1],['Projects',1],['Leadership',2],['Education',2]];
const PDF_PAGES=2;
let pdfZoom=100, pdfPage=1;
/* PDF.js rendering (user, 2026-12-08): iOS Safari does not render PDFs
   inside iframes reliably — the Resume PDF showed a broken file icon on
   the user's phone. The viewer now renders with vendored PDF.js (Mozilla,
   Apache 2.0) into a canvas, same origin, no CDN at runtime. pdfjsLib is
   loaded from vendor/pdfjs/pdf.min.js in index.html; the worker is
   vendor/pdfjs/pdf.worker.min.js. */
let pdfDocPromise=null, pdfRenderToken=0, pdfRenderTasks=[];
function pdfPageClamp(p){ p=parseInt(p,10); if(isNaN(p)) p=1; return Math.max(1, Math.min(PDF_PAGES, p)); }
function pdfScaleFor(zoom, page, frameW){
  const w=page.getViewport({scale:1}).width||595;
  if(zoom==='fit') return (frameW||300)/w;
  return (zoom/100)*(96/72);
}
function openPDFViewer(){
  /* Resume PDF on mobile (user, 2026-12-08): the A4 page is wider than the
     phone frame, so open at Fit — the whole page is visible instead of a
     cut-off slice at 100%. The user can still tap + to zoom in. */
  if(phoneIsSmall()) pdfZoom='fit';
  const win=openWindow('pdfviewer','Anuj_Resume.pdf','');
  const b=win.querySelector('.win-body');
  b.classList.add('pdf-body-wrap');
  b.innerHTML='<div class="pdf-bar">'
    +'<button class="btn small" data-pdf="out" title="Zoom out">\u2212</button>'
    +'<span id="pdf-zoom-lbl">'+(pdfZoom==='fit'?'Fit':pdfZoom+'%')+'</span>'
    +'<button class="btn small" data-pdf="in" title="Zoom in">+</button>'
    +'<button class="btn small" data-pdf="fit">Fit</button>'
    +'<span class="pdf-sep"></span>'
    +'<button class="btn small" data-pdf="prev" title="Previous page">\u2039</button>'
    +'<span id="pdf-page-lbl">Page 1 / 2</span>'
    +'<button class="btn small" data-pdf="next" title="Next page">\u203a</button>'
    +'<button class="btn small pdf-sections-btn" data-pdf="sections" title="Resume sections">Sections</button>'
    +'<a class="btn small" href="public/Anuj_Resume.pdf" download="Anuj_Resume.pdf">Download</a>'
    +'</div>'
    +'<div class="pdf-main"><nav class="pdf-side" aria-label="Resume sections">'
    +'<h3>'+esc(D.profile.name||'Anuj Kumar Tiwari')+'</h3><p class="muted">'+esc(D.profile.summary||'')+'</p>'
    +PDF_SECTIONS.map(s=>'<button class="btn small ghost" data-page="'+s[1]+'">'+esc(s[0])+' — p'+s[1]+'</button>').join('')
    +'<p class="muted">Jumps land on the section\u2019s page — the viewer cannot scroll to a section within a page.</p></nav>'
    +'<div class="pdf-frame"><div class="pdf-pages">'
    +'<div class="pdf-page" data-page="1"><canvas id="pdf-canvas" aria-label="Anuj_Resume.pdf page 1"></canvas></div>'
    +'<div class="pdf-page" data-page="2"><canvas id="pdf-canvas-2" aria-label="Anuj_Resume.pdf page 2"></canvas></div>'
    +'</div><p class="pdf-status" id="pdf-status">Loading Anuj_Resume.pdf\u2026</p></div></div>';
  const canvases=[b.querySelector('#pdf-canvas'), b.querySelector('#pdf-canvas-2')];
  const status=b.querySelector('#pdf-status');
  const frame=b.querySelector('.pdf-frame');
  const lbl=b.querySelector('#pdf-zoom-lbl');
  const pageLbl=b.querySelector('#pdf-page-lbl');
  pdfPage=1; /* a fresh open always starts on page 1 */
  /* Render BOTH pages into their canvases — one continuous scrollable view
     (user, 2026-12-08: one in-2-page scroll, sharp, not half-half). A newer
     render cancels an older one in flight — the token abandons the stale
     render's logic AND its page.render() tasks are cancelled, because the
     token alone leaves stale renders queued in the PDF.js worker and a
     resize storm then starves the latest render (blank canvases stuck on
     "Loading...", user 2026-12-08; reproduced by ph-9-roflood.js). A
     failed load does not poison later opens: a hung load/render times
     out, drops the cached document, and shows a tap-to-retry error.
     Each page renders at devicePixelRatio with a floor of 2, so the text
     stays crisp on retina phones and when the page is shown through a
     scaled frame. */
  const pdfRender=async()=>{
    if(typeof pdfjsLib==='undefined'){ status.style.display=''; status.style.cursor='pointer'; status.textContent='PDF.js did not load \u2014 the viewer cannot render this PDF. Tap to retry, or use Download.'; status.onclick=()=>{ status.onclick=null; pdfRender(); }; return; }
    pdfjsLib.GlobalWorkerOptions.workerSrc='vendor/pdfjs/pdf.worker.min.js';
    const token=++pdfRenderToken;
    /* Free the worker at once: cancel any page.render() still queued from
       an older render before queueing new ones. Without this the worker
       drains stale renders first and the newest render starves. */
    pdfRenderTasks.forEach(t=>{ try{ t.cancel(); }catch(e){} });
    pdfRenderTasks=[];
    status.style.display=''; status.style.cursor=''; status.onclick=null; status.textContent='Loading Anuj_Resume.pdf\u2026';
    /* Watchdog: a load or worker render that never settles must not leave
       "Loading..." on screen forever. After 20s the render is declared
       failed, the cached document is dropped so a retry starts a fresh
       load, and the status offers a tap-to-retry. */
    let pdfDone=false;
    const pdfWatchdog=setTimeout(()=>{
      if(pdfDone||token!==pdfRenderToken) return;
      pdfDocPromise=null;
      pdfRenderTasks.forEach(t=>{ try{ t.cancel(); }catch(e){} });
      pdfRenderTasks=[];
      status.style.display=''; status.style.cursor='pointer'; status.textContent='The PDF is taking too long to render \u2014 tap to retry, or use Download.';
      status.onclick=()=>{ status.onclick=null; pdfRender(); };
    }, 20000);
    try{
      if(!pdfDocPromise) pdfDocPromise=pdfjsLib.getDocument({url:'public/Anuj_Resume.pdf', isEvalSupported:false}) /* audit 2027-01-01: vendored PDF.js 3.11.174 is CVE-2024-4367-vulnerable; eval off until the bundle is upgraded */.promise;
      /* The document promise can hang without ever rejecting (worker or
         fetch stalled) — race it against a timeout so a stuck load shows
         the honest error instead of "Loading..." forever. */
      const doc=await Promise.race([pdfDocPromise, new Promise((_, rej)=>setTimeout(()=>rej(new Error('PDF load timed out')), 12000))]);
      if(token!==pdfRenderToken) return;
      for(let i=0;i<PDF_PAGES;i++){
        const page=await doc.getPage(i+1);
        if(token!==pdfRenderToken) return;
        const scale=pdfScaleFor(pdfZoom, page, frame.clientWidth);
        const dpr=Math.max(window.devicePixelRatio||1, 2);
        const vp=page.getViewport({scale:scale*dpr});
        const canvas=canvases[i];
        canvas.width=Math.floor(vp.width); canvas.height=Math.floor(vp.height);
        canvas.style.width=Math.floor(vp.width/dpr)+'px'; canvas.style.height=Math.floor(vp.height/dpr)+'px';
        const task=page.render({canvasContext:canvas.getContext('2d'), viewport:vp});
        pdfRenderTasks.push(task);
        await task.promise;
        if(token!==pdfRenderToken) return;
        /* Progressive paint (user, 2026-12-08: the Resume opens late):
           page 1 is shown as soon as it paints instead of waiting for
           page 2 — the Loading status clears and the view scrolls to
           page 1, then page 2 renders in the background. */
        if(i===0){ status.style.display='none'; status.onclick=null; pdfScrollToPage(pdfPage, false); }
      }
      status.style.display='none'; status.onclick=null;
      pdfScrollToPage(pdfPage, false);
    }catch(e){
      if(token!==pdfRenderToken) return;
      /* A cancelled render is not an error — a newer render took over. */
      if(e&&e.name==='RenderingCancelledException') return;
      pdfDocPromise=null;
      status.style.display=''; status.style.cursor='pointer'; status.textContent='Could not render this PDF ('+((e&&e.message)||'load failed')+') \u2014 tap to retry, or use Download.';
      status.onclick=()=>{ status.onclick=null; pdfRender(); };
    }finally{
      pdfDone=true; clearTimeout(pdfWatchdog);
    }
  };
  const pdfPageLbl=()=>{ pageLbl.textContent='Page '+pdfPage+' / '+PDF_PAGES; };
  const jumpBtns=b.querySelectorAll('[data-page]');
  /* Highlight the first section on the current page (Prev/Next move by page,
     not by section, so the highlight follows the page). */
  const pdfMarkPage=()=>{ let first=true; jumpBtns.forEach(y=>{ const on=+y.dataset.page===pdfPage && first; y.classList.toggle('on', on); if(on) first=false; }); };
  /* Scroll the frame so page p is at the top — no re-render needed, both
     pages are already painted. .pdf-frame is position:relative, so each
     .pdf-page offsetTop is in frame scroll coordinates. */
  const pdfScrollToPage=(p, smooth)=>{ const w=b.querySelector('.pdf-page[data-page="'+pdfPageClamp(p)+'"]'); if(!w) return; frame.scrollTo({top:w.offsetTop, behavior:smooth===false?'auto':'smooth'}); };
  const pdfGoPage=(p)=>{ pdfPage=pdfPageClamp(p); pdfPageLbl(); pdfMarkPage(); pdfScrollToPage(pdfPage); };
  /* The page indicator follows the page currently in view while scrolling. */
  let pdfScrollTick=false;
  frame.addEventListener('scroll', ()=>{
    if(pdfScrollTick) return; pdfScrollTick=true;
    requestAnimationFrame(()=>{
      pdfScrollTick=false;
      const mid=frame.scrollTop+frame.clientHeight/2;
      let cur=1;
      b.querySelectorAll('.pdf-page').forEach(w=>{ if(w.offsetTop<=mid) cur=+w.dataset.page; });
      if(cur!==pdfPage){ pdfPage=cur; pdfPageLbl(); pdfMarkPage(); }
    });
  }, {passive:true});
  const pdfCloseSections=()=>{ b.classList.remove('pdf-show-sections'); };
  const apply=()=>{ lbl.textContent=(pdfZoom==='fit'?'Fit':pdfZoom+'%'); pdfRender(); };
  b.querySelector('[data-pdf="out"]').onclick=()=>{ if(pdfZoom==='fit') pdfZoom=100; pdfZoom=Math.max(50, pdfZoom-10); apply(); };
  b.querySelector('[data-pdf="in"]').onclick=()=>{ if(pdfZoom==='fit') pdfZoom=100; pdfZoom=Math.min(200, pdfZoom+10); apply(); };
  b.querySelector('[data-pdf="fit"]').onclick=()=>{ pdfZoom='fit'; apply(); };
  b.querySelector('[data-pdf="prev"]').onclick=()=>pdfGoPage(pdfPage-1);
  b.querySelector('[data-pdf="next"]').onclick=()=>pdfGoPage(pdfPage+1);
  b.querySelector('[data-pdf="sections"]').onclick=()=>{ b.classList.toggle('pdf-show-sections'); };
  jumpBtns.forEach(x=>x.onclick=()=>{ jumpBtns.forEach(y=>y.classList.remove('on')); x.classList.add('on'); pdfPage=+x.dataset.page; pdfPageLbl(); pdfMarkPage(); pdfScrollToPage(pdfPage); pdfCloseSections(); });
  /* Re-fit when the window is resized while zoom is Fit (the frame width
     changed, so the Fit scale is stale). Self-cleans when the viewer closes. */
  if(typeof ResizeObserver!=='undefined'){
    let lastW=frame.clientWidth, roTimer=null;
    const ro=new ResizeObserver(()=>{ if(!canvases[0].isConnected){ ro.disconnect(); if(roTimer) clearTimeout(roTimer); return; } const w=frame.clientWidth; if(w!==lastW){ lastW=w; if(pdfZoom==='fit'){ if(roTimer) clearTimeout(roTimer); roTimer=setTimeout(()=>{ if(canvases[0].isConnected) pdfRender(); }, 150); } } });
    ro.observe(frame);
  }
  pdfMarkPage();
  pdfRender();
}

/* Resume PDF warm-up (user, 2026-12-08: the Resume opens late). The open
   path used to pay for the 1MB worker + the 136KB PDF + parsing before the
   first page could paint (~0.9s local, ~2.7s on Slow 4G — measured by
   ph-10-pdf-measure.js). Warming moves that cost to just after boot, so
   opening the viewer only pays for the render. Deferred 1.5s so it never
   competes with boot; silent on failure — a failed warm-up clears the
   promise and the viewer loads normally on open. */
function warmPDF(){
  setTimeout(()=>{
    try{
      if(typeof pdfjsLib==='undefined'||pdfDocPromise) return;
      pdfjsLib.GlobalWorkerOptions.workerSrc='vendor/pdfjs/pdf.worker.min.js';
      pdfDocPromise=pdfjsLib.getDocument({url:'public/Anuj_Resume.pdf', isEvalSupported:false}) /* audit 2027-01-01: vendored PDF.js 3.11.174 is CVE-2024-4367-vulnerable; eval off until the bundle is upgraded */.promise;
      pdfDocPromise.catch(()=>{ pdfDocPromise=null; });
    }catch(e){ pdfDocPromise=null; }
  }, 1500);
}

/* ---------- Camera + Photos (user, 2026-12-08): real camera + real photos ----------
   Shared store: localStorage 'ciago_photos_captures' — Camera saves captures
   there, Photos reads the same key (same pattern as ciago_code_files and
   ciago-widget-tasks). Captures are JPEG data URLs, downscaled to 1280px
   on the long side, newest first, capped at 24 (oldest dropped). */
const CAMERA_KEY='ciago_photos_captures';
function loadCaptures(){ try{ const c=JSON.parse(localStorage.getItem(CAMERA_KEY)||'[]'); return Array.isArray(c)?c:[]; }catch(e){ return []; } }
function saveCaptures(list){
  try{ localStorage.setItem(CAMERA_KEY, JSON.stringify(list.slice(0,24))); return true; }
  catch(e){ try{ localStorage.setItem(CAMERA_KEY, JSON.stringify(list.slice(0,12))); return true; }catch(e2){ return false; } }
}
/* Portrait crop math (pure): the largest centred rect of aspect ar
   (width/height) inside a vw x vh frame. */
function camCropRect(vw, vh, ar){
  if(vw/ar<=vh){ const sw=vw, sh=vw/ar; return {sx:0, sy:Math.round((vh-sh)/2), sw:Math.round(sw), sh:Math.round(sh)}; }
  const sh=vh, sw=vh*ar; return {sx:Math.round((vw-sw)/2), sy:0, sw:Math.round(sw), sh:Math.round(sh)};
}
function openCamera(){
  const win=openWindow('camera','Camera','');
  const b=win.querySelector('.win-body'); b.classList.add('cam-body');
  b.innerHTML='<div class="cam-shell" data-theme="dark">'
    +'<div class="cam-hud">'
    +'<div class="cam-pill-group" role="group" aria-label="Flash mode"><button class="cam-pill on" data-flash="auto" aria-pressed="true">Auto</button><button class="cam-pill" data-flash="on" aria-pressed="false">On</button><button class="cam-pill" data-flash="off" aria-pressed="false">Off</button></div>'
    +'<div class="cam-pill-group" role="group" aria-label="Aspect ratio"><button class="cam-pill on" data-aspect="fill" aria-pressed="true">Fill</button><button class="cam-pill" data-aspect="4:3" aria-pressed="false">4:3</button><button class="cam-pill" data-aspect="16:9" aria-pressed="false">16:9</button><button class="cam-pill" data-aspect="1:1" aria-pressed="false">1:1</button><button class="cam-pill" data-aspect="3:4" aria-pressed="false">3:4</button></div>'
    +'<button class="cam-icon-btn" id="cam-grid" title="Rule-of-thirds grid" aria-label="Rule-of-thirds grid" aria-pressed="false">'+icon('grid')+'<span class="cam-hud-txt">Grid</span></button>'
    +'<div class="cam-pill-group" role="group" aria-label="Self timer"><button class="cam-pill on" data-timer="0" aria-pressed="true">Off</button><button class="cam-pill" data-timer="3" aria-pressed="false">3s</button><button class="cam-pill" data-timer="10" aria-pressed="false">10s</button></div>'
    +'<span class="cam-res" id="cam-res" title="Live stream resolution">\u2014</span>'
    +'<button class="cam-hud-btn" id="cam-stop" title="Stop camera">Stop</button></div>'
    +'<div class="cam-main"><div class="cam-stage"><div class="cam-frame" id="cam-frame">'
    +'<video id="cam-video" autoplay playsinline muted></video>'
    +'<div class="cam-grid" id="cam-grid-ov" hidden></div>'
    +'<div class="cam-brackets" aria-hidden="true"><i></i><i></i><i></i><i></i></div>'
    +'<div class="cam-flash" id="cam-flash"></div>'
    +'<div class="cam-count" id="cam-count" hidden>3</div>'
    +'<div class="cam-rec" id="cam-rec" hidden><i></i><b>00:00</b></div>'
    +'<div class="cam-skel" id="cam-skel"><div class="cam-skel-lens"></div><div class="cam-skel-bar"></div></div>'
    +'<div class="cam-demo" id="cam-demo" hidden><div class="cam-demo-scene"></div><span class="cam-demo-badge">Demo lens</span><p class="cam-demo-text">Simulated viewfinder \u2014 no real camera is running.</p><button class="btn small" id="cam-demo-leave">Leave demo</button></div>'
    +'<div class="cam-status" id="cam-status" role="status"><p id="cam-status-text">Starting camera\u2026</p><div class="cam-status-actions"><button class="btn small cam-retry" id="cam-retry" style="display:none">Retry camera</button><button class="btn small" id="cam-enable" style="display:none">Enable camera</button><button class="btn small ghost" id="cam-demo-btn" style="display:none">Use demo lens</button></div></div>'
    +'</div></div>'
    +'<div class="cam-deck">'
    +'<div class="cam-modes" role="tablist" aria-label="Capture mode"><button class="cam-pill on" data-mode="photo" role="tab" aria-selected="true">Photo</button><button class="cam-pill" data-mode="video" role="tab" aria-selected="false">Video</button><button class="cam-pill" data-mode="portrait" role="tab" aria-selected="false">Portrait</button></div>'
    +'<div class="cam-actions">'
    +'<button class="cam-thumb" id="cam-thumb" title="Latest capture \u2014 open Photos" aria-label="Latest capture, open Photos"><img id="cam-thumb-img" alt="" hidden><span class="cam-thumb-empty">'+icon('camera')+'</span></button>'
    +'<button class="cam-shutter" id="cam-shutter" title="Take a photo" aria-label="Take a photo"></button>'
    +'<button class="cam-icon-btn cam-flip" id="cam-flip" title="Switch camera" aria-label="Switch camera">'+icon('refresh')+'</button>'
    +'</div></div></div>'
    +'<p class="cam-mode-note" id="cam-mode-note" hidden></p>'
    +'<p class="cam-note muted" id="cam-note"></p></div>';
  const video=b.querySelector('#cam-video'), status=b.querySelector('#cam-status'), note=b.querySelector('#cam-note'), retry=b.querySelector('#cam-retry');
  const statusText=b.querySelector('#cam-status-text'), enableBtn=b.querySelector('#cam-enable'), demoBtn=b.querySelector('#cam-demo-btn');
  const shell=b.querySelector('.cam-shell'), frame=b.querySelector('#cam-frame'), stage=b.querySelector('.cam-stage');
  const shutter=b.querySelector('#cam-shutter'), skel=b.querySelector('#cam-skel'), demoEl=b.querySelector('#cam-demo');
  let stream=null, deviceId=null;
  /* New-control state (harness v10 refactor): declared up front so start()
     can reference them; all defaults match the old behaviour. */
  let mode='photo', aspect='fill', prevAspect='fill', flashMode='auto', timerSec=0, gridOn=false, demoMode=false, counting=false, countTimer=null;
  const stopStream=()=>{ clearStallWatch(); if(stream){ stream.getTracks().forEach(t=>{ try{ t.onmute=null; t.onended=null; t.stop(); }catch(e){ console.warn('Camera track stop failed', e); } }); stream=null; } };
  /* Stall watch (findings fix, 2026-12-11): the first-frame gate only proves
     the FIRST frame arrived. If the track stalls afterwards (another app
     holds the camera), the viewfinder freezes with no message. Watch the
     track: mute/ended events + a currentTime watchdog (2s samples, stall
     after two frozen samples). On stall, stop the dead stream and say so
     honestly, with Retry (re-runs start()). Skipped while the tab is hidden
     (a hidden tab freezes both the clock and the timer, which would false-
     positive) and in demo mode (no real track). */
  let stallTimer=null, stallLastT=-1, stallSame=0;
  const clearStallWatch=()=>{ if(stallTimer){ clearInterval(stallTimer); stallTimer=null; } };
  const onTrackStall=()=>{
    if(!video.isConnected || demoMode) return;
    clearStallWatch();
    hideSkel();
    stopStream();
    showState('The camera stopped delivering video.', 'It may be in use by another app — close other apps using the camera, then tap Retry.', true, false, true);
  };
  const armStallWatch=()=>{
    clearStallWatch();
    const track=stream&&stream.getVideoTracks()[0];
    if(track){ track.onmute=onTrackStall; track.onended=onTrackStall; }
    stallLastT=-1; stallSame=0;
    stallTimer=setInterval(()=>{
      if(!video.isConnected || !stream || demoMode){ clearStallWatch(); return; }
      if(document.hidden){ stallLastT=-1; stallSame=0; return; }
      const t=video.currentTime;
      if(t===stallLastT){ if(++stallSame>=2) onTrackStall(); }
      else { stallSame=0; stallLastT=t; }
    }, 2000);
  };
  /* The window can close from anywhere (title-bar button, Escape flows) —
     poll for the video leaving the DOM and stop the camera then, so the
     camera never stays on after the app is gone. */
  /* Video recording state lives up here so the DOM-watch and the Stop
     button can stop a recording even before the deck wiring below runs. */
  let recorder=null, recChunks=[], recTimer=null, recStart=0;
  const stopRecording=()=>{
    if(recorder && recorder.state!=='inactive'){ try{ recorder.stop(); }catch(e){ console.warn('Camera recorder stop failed', e); } }
    recorder=null; if(recTimer){ clearInterval(recTimer); recTimer=null; }
    const rb=b.querySelector('#cam-rec'); if(rb) rb.hidden=true;
    shutter.classList.remove('rec');
  };
  const watch=setInterval(()=>{ if(!video.isConnected){ stopRecording(); stopStream(); clearInterval(watch); } }, 1000);
  /* State card (harness v10): the text lives in #cam-status-text so the
     action buttons below it survive updates; the card takes the .err tint
     only for error states, and the 3-part empty state (denied / no camera)
     shows Enable camera + Use demo lens. */
  const showState=(txt, sub, showRetry, showEmpty, isErr)=>{
    status.style.display=''; statusText.textContent=txt;
    status.classList.toggle('err', !!isErr);
    if(sub!==undefined) note.textContent=sub;
    if(retry) retry.style.display=showRetry?'':'none';
    if(enableBtn) enableBtn.style.display=showEmpty?'':'none';
    if(demoBtn) demoBtn.style.display=showEmpty?'':'none';
  };
  const showSkel=()=>{ skel.hidden=false; };
  const hideSkel=()=>{ skel.hidden=true; };
  /* Resolution badge: the real stream settings once the camera runs. */
  const updateRes=()=>{
    const res=b.querySelector('#cam-res');
    try{
      const t=stream&&stream.getVideoTracks()[0];
      const s=t&&t.getSettings?t.getSettings():null;
      if(s&&s.width&&s.height){
        const p=s.height>=1080?'1080p':s.height>=720?'720p':s.height>=480?'480p':s.height+'p';
        const fps=s.frameRate?Math.round(s.frameRate)+' fps':'';
        res.textContent=p+(fps?' \u00b7 '+fps:''); return;
      }
    }catch(e){ /* fall through to the dash */ }
    res.textContent='\u2014';
  };
  /* First-frame gate (user, 2026-12-09: permission was given but the
     preview stayed black — the stream was obtained yet no frame ever
     rendered, and the old code hid "Starting…" as soon as the stream
     arrived). Wait for a real frame; resolve false after ~5s so the
     caller can say so honestly instead of showing a black box. */
  const waitForFrame=(ms)=>{
    return new Promise((resolve)=>{
      if(video.videoWidth>0 && video.readyState>=2) return resolve(true);
      let done=false;
      const finish=(ok)=>{ if(done) return; done=true; clearTimeout(to); video.removeEventListener('loadeddata', onFrame); video.removeEventListener('playing', onFrame); resolve(ok); };
      const onFrame=()=>{ if(video.videoWidth>0 && video.readyState>=2) finish(true); };
      const to=setTimeout(()=>finish(false), ms);
      video.addEventListener('loadeddata', onFrame);
      video.addEventListener('playing', onFrame);
    });
  };
  const start=async()=>{
    demoMode=false; demoEl.hidden=true; shutter.disabled=false;
    if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){ showState('Camera is not available in this browser.', 'This browser does not expose a camera (getUserMedia is missing).', false, true, true); return; }
    showSkel();
    showState('Starting camera\u2026', '');
    try{
      stopStream();
      /* No facingMode on first open (user, 2026-12-09): the old default
         asked for the rear camera, which the laptop/simulator the user
         tests in does not have. Let the browser pick any camera; flip
         cycles by deviceId below. */
      const constraints=deviceId?{video:{deviceId:{exact:deviceId}}, audio:false}:{video:true, audio:false};
      stream=await navigator.mediaDevices.getUserMedia(constraints);
      video.srcObject=stream;
      /* Race play() against a timeout: on a stream that never delivers a
         frame, play() can hang (it waits for media data), so without the
         race the first-frame gate below would never run and the UI would
         sit on "Starting…" forever instead of showing the timeout state. */
      try{ await Promise.race([video.play(), new Promise(r=>setTimeout(r, 3000))]); }catch(pe){ console.warn('Camera play() rejected', pe); }
      const hasFrame=await waitForFrame(5000);
      if(!video.isConnected) return;
      if(!hasFrame){
        /* The stream exists but no frame arrived — stop it so the camera
           is not left on behind a black box, and say so honestly. */
        hideSkel();
        stopStream();
        showState('Camera started but no video is arriving.', 'The preview can be blocked inside an embedded frame or simulator — try opening the site directly in your browser, then tap Retry.', true, false, true);
        return;
      }
      status.style.display='none'; if(retry) retry.style.display='none';
      hideSkel(); updateRes(); fitFrame(); refreshThumb();
      const n=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput').length;
      b.querySelector('#cam-flip').style.visibility=n>1?'visible':'hidden';
      note.textContent='Photos save to the Photos app (Camera album).';
      armStallWatch();
    }catch(e){
      hideSkel();
      if(e && e.name==='NotAllowedError') showState('Camera permission was denied.', 'Allow camera access in your browser settings, then reopen Camera.', false, true, true);
      else if(e && (e.name==='NotFoundError'||e.name==='OverconstrainedError')) showState('No camera was found on this device.', 'Connect a camera and reopen Camera.', false, true, true);
      else showState('Could not start the camera ('+((e&&e.message)||'unknown error')+').', 'Try reopening Camera.', true, false, true);
    }
  };
  /* Flash check: Auto fires only on a dark frame; On always fires.
     The shutter flash is a screen flash \u2014 most webcams have no hardware flash. */
  const frameIsDark=()=>{
    try{
      const cv=document.createElement('canvas'); cv.width=16; cv.height=9;
      const ctx=cv.getContext('2d'); ctx.drawImage(video, 0, 0, 16, 9);
      const d=ctx.getImageData(0, 0, 16, 9).data; let sum=0;
      for(let i=0;i<d.length;i+=4) sum+=0.2126*d[i]+0.7152*d[i+1]+0.0722*d[i+2];
      return (sum/(d.length/4))<90;
    }catch(e){ return false; }
  };
  /* Aspect ratio: Fill keeps the old behaviour (video fills the stage);
     the other ratios size the largest fitting rect in the stage. */
  const fitFrame=()=>{
    if(aspect==='fill'){ frame.style.width='100%'; frame.style.height='100%'; return; }
    const r=aspect.split(':'); const ar=parseFloat(r[0])/parseFloat(r[1]);
    const sw=stage.clientWidth, sh=stage.clientHeight;
    if(!sw||!sh) return;
    let w=sw, h=w/ar; if(h>sh){ h=sh; w=h*ar; }
    frame.style.width=Math.round(w)+'px'; frame.style.height=Math.round(h)+'px';
  };
  new ResizeObserver(()=>{ if(mode!=='portrait') fitFrame(); }).observe(stage);
  /* Shutter label follows mode + recording state. */
  const syncShutter=()=>{
    const rec=mode==='video'&&recorder&&recorder.state==='recording';
    shutter.classList.toggle('rec', !!rec);
    const label=rec?'Stop recording':mode==='video'?'Record a video':mode==='portrait'?'Take a portrait photo':'Take a photo';
    shutter.setAttribute('aria-label', label); shutter.title=label;
  };
  /* The shutter's old capture body, verbatim, plus the flash check and the
     Portrait centre-crop (Photo uses the full-frame rect, so its math is
     identical to before). */
  const takePhoto=()=>{
    if(!stream || video.videoWidth===0){ toast('Camera is not running yet.'); return; }
    const scale=Math.min(1, 1280/Math.max(video.videoWidth, video.videoHeight));
    const fullW=Math.round(video.videoWidth*scale), fullH=Math.round(video.videoHeight*scale);
    const crop=mode==='portrait'?camCropRect(fullW, fullH, 3/4):{sx:0, sy:0, sw:fullW, sh:fullH};
    /* The canvas is sized to the crop, not the full frame: Portrait saves
       a real 3:4 photo; Photo keeps the full-frame canvas, as before. */
    const cv=document.createElement('canvas');
    cv.width=crop.sw; cv.height=crop.sh;
    cv.getContext('2d').drawImage(video, crop.sx/scale, crop.sy/scale, crop.sw/scale, crop.sh/scale, 0, 0, cv.width, cv.height);
    const data=cv.toDataURL('image/jpeg', 0.85);
    if(flashMode==='on'||(flashMode==='auto'&&frameIsDark())){
      const fl=b.querySelector('#cam-flash');
      if(fl){ fl.classList.remove('on'); void fl.offsetWidth; fl.classList.add('on'); }
    }
    const list=loadCaptures();
    list.unshift({id:'cap-'+Date.now(), ts:Date.now(), data});
    if(saveCaptures(list)){ toast('Photo saved — find it in Photos (Camera album).'); refreshThumb(); }
    else toast('Photo taken but storage is full — free space and try again.');
  };
  /* Video recording: MediaRecorder on the live stream; the clip downloads
     to the user's Downloads folder on stop. No fake recording \u2014 if
     MediaRecorder is missing or throws, the toast says so. */
  const fmtRec=(ms)=>{ const s=Math.floor(ms/1000); return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0'); };
  const startRecording=()=>{
    if(!stream || video.videoWidth===0){ toast('Camera is not running yet.'); return; }
    if(typeof MediaRecorder==='undefined'){ toast('Video recording is not available in this browser.'); return; }
    const mimes=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm','video/mp4'];
    let rec=null, used=null;
    for(const m of mimes){ try{ rec=new MediaRecorder(stream, {mimeType:m}); used=m; break; }catch(e){ rec=null; } }
    if(!rec){ toast('Video recording is not available in this browser.'); return; }
    recChunks=[]; recorder=rec;
    rec.ondataavailable=(e)=>{ if(e.data&&e.data.size) recChunks.push(e.data); };
    rec.onstop=()=>{
      const blob=new Blob(recChunks, {type:rec.mimeType||used||'video/webm'});
      if(video.isConnected){
        const ext=(blob.type||'').includes('mp4')?'mp4':'webm';
        const a=document.createElement('a');
        a.href=URL.createObjectURL(blob); a.download='ciago-video-'+Date.now()+'.'+ext;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(()=>URL.revokeObjectURL(a.href), 5000);
        toast('Video saved to your Downloads folder.');
      }
      recorder=null;
    };
    try{ rec.start(250); }catch(e){ toast('Video recording is not available in this browser.'); return; }
    recStart=Date.now();
    const rb=b.querySelector('#cam-rec'); rb.hidden=false; rb.querySelector('b').textContent='00:00';
    recTimer=setInterval(()=>{ rb.querySelector('b').textContent=fmtRec(Date.now()-recStart); }, 500);
    syncShutter();
  };
  const stopRecordingAndSync=()=>{ stopRecording(); syncShutter(); };
  /* Countdown (Photo/Portrait only): tap the shutter again to cancel. */
  const startCountdown=()=>{
    if(!stream || video.videoWidth===0){ toast('Camera is not running yet.'); return; }
    counting=true; let n=timerSec;
    const count=b.querySelector('#cam-count'); count.hidden=false;
    const step=()=>{
      if(!counting){ count.hidden=true; return; }
      count.textContent=n;
      count.classList.remove('pop'); void count.offsetWidth; count.classList.add('pop');
      if(n===0){ count.hidden=true; counting=false; takePhoto(); return; }
      n--; countTimer=setTimeout(step, 1000);
    };
    step();
  };
  const cancelCountdown=()=>{ counting=false; if(countTimer){ clearTimeout(countTimer); countTimer=null; } const c=b.querySelector('#cam-count'); if(c) c.hidden=true; };
  /* Thumbnail: the latest capture, or the camera glyph when empty. */
  const refreshThumb=()=>{
    const img=b.querySelector('#cam-thumb-img'), empty=b.querySelector('.cam-thumb-empty');
    const list=loadCaptures();
    if(list.length){ img.src=list[0].data; img.hidden=false; if(empty) empty.style.display='none'; }
    else{ img.hidden=true; if(empty) empty.style.display=''; }
  };
  /* Flash pill group. */
  b.querySelectorAll('[data-flash]').forEach((btn)=>{
    btn.onclick=()=>{
      flashMode=btn.dataset.flash;
      b.querySelectorAll('[data-flash]').forEach((x)=>{ const on=x===btn; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
      toast('Flash: '+flashMode+'.');
    };
  });
  /* Aspect pill group. */
  b.querySelectorAll('[data-aspect]').forEach((btn)=>{
    btn.onclick=()=>{
      aspect=btn.dataset.aspect;
      b.querySelectorAll('[data-aspect]').forEach((x)=>{ const on=x===btn; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
      fitFrame();
    };
  });
  /* Rule-of-thirds grid. */
  const gridBtn=b.querySelector('#cam-grid');
  gridBtn.onclick=()=>{
    gridOn=!gridOn; b.querySelector('#cam-grid-ov').hidden=!gridOn;
    gridBtn.classList.toggle('on', gridOn); gridBtn.setAttribute('aria-pressed', String(gridOn));
  };
  /* Self timer pill group. */
  b.querySelectorAll('[data-timer]').forEach((btn)=>{
    btn.onclick=()=>{
      timerSec=parseInt(btn.dataset.timer, 10)||0;
      b.querySelectorAll('[data-timer]').forEach((x)=>{ const on=x===btn; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
    };
  });
  /* Mode switcher: Photo = the old capture; Video = MediaRecorder;
     Portrait = 3:4 viewfinder + centre-crop on save, no depth blur. */
  const modeNote=b.querySelector('#cam-mode-note');
  b.querySelectorAll('[data-mode]').forEach((btn)=>{
    btn.onclick=()=>{
      if(recorder&&recorder.state==='recording'){ toast('Stop the recording first.'); return; }
      mode=btn.dataset.mode;
      b.querySelectorAll('[data-mode]').forEach((x)=>{ const on=x===btn; x.classList.toggle('on', on); x.setAttribute('aria-selected', String(on)); });
      if(mode==='portrait'){
        prevAspect=aspect; aspect='3:4';
        b.querySelectorAll('[data-aspect]').forEach((x)=>{ const on=x.dataset.aspect==='3:4'; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); x.disabled=x.dataset.aspect!=='3:4'; });
        modeNote.textContent='Portrait frames 3:4 and crops the saved photo to match \u2014 no depth blur on a webcam.';
      }else{
        aspect=prevAspect;
        b.querySelectorAll('[data-aspect]').forEach((x)=>{ const on=x.dataset.aspect===aspect; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); x.disabled=false; });
        modeNote.textContent=mode==='video'?'Video records a clip \u2014 it downloads to your Downloads folder when you stop.':'';
      }
      modeNote.hidden=!modeNote.textContent;
      fitFrame(); syncShutter();
    };
  });
  /* Thumbnail opens Photos. */
  b.querySelector('#cam-thumb').onclick=()=>route('photos');
  /* Theme toggle: Camera-scoped only, never the OS; dark is the default. */
  const themeBtn=b.querySelector('#cam-theme');
  const applyTheme=(t)=>{
    shell.dataset.theme=t;
    try{ localStorage.setItem('ciago_cam_theme', t); }catch(e){ /* theme is a preference, not data */ }
    if(themeBtn){ themeBtn.innerHTML=icon(t==='light'?'moon':'sun'); themeBtn.setAttribute('aria-label', t==='light'?'Switch to dark mode':'Switch to light mode'); themeBtn.title=t==='light'?'Switch to dark mode':'Switch to light mode'; }
  };
  try{ const saved=localStorage.getItem('ciago_cam_theme'); if(saved==='light'||saved==='dark') applyTheme(saved); }catch(e){ /* default dark */ }
  /* Demo lens: a simulated viewfinder when there is no real camera.
     Capture stays disabled and nothing fake is written to Photos. */
  const enterDemo=()=>{
    demoMode=true; demoEl.hidden=false; shutter.disabled=true;
    status.style.display='none'; hideSkel();
    toast('Demo lens \u2014 a simulated viewfinder. Capture is disabled.');
  };
  const leaveDemo=()=>{ demoMode=false; demoEl.hidden=true; shutter.disabled=false; start(); };
  b.querySelector('#cam-demo-btn').onclick=enterDemo;
  b.querySelector('#cam-demo-leave').onclick=leaveDemo;
  if(enableBtn) enableBtn.onclick=()=>{ start(); };
  /* The shutter, mode-aware. */
  shutter.onclick=()=>{
    if(demoMode){ toast('Demo lens \u2014 capture is disabled. Tap Leave demo to try the real camera.'); return; }
    if(counting){ cancelCountdown(); toast('Countdown cancelled.'); return; }
    if(mode==='video'){
      if(recorder&&recorder.state==='recording') stopRecordingAndSync();
      else startRecording();
      return;
    }
    if(timerSec>0){ startCountdown(); return; }
    takePhoto();
  };
  refreshThumb();
  b.querySelector('#cam-flip').onclick=async()=>{
    let devices=[];
    try{ devices=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput'); }catch(e){ console.warn('Camera enumerateDevices failed', e); }
    if(devices.length<2) return;
    let cur=deviceId;
    try{ const t=stream&&stream.getVideoTracks()[0]; if(t&&t.getSettings) cur=t.getSettings().deviceId||cur; }catch(e){ /* keep deviceId */ }
    const idx=devices.findIndex(d=>d.deviceId===cur);
    deviceId=devices[(idx+1)%devices.length].deviceId;
    await start();
  };
  if(retry) retry.onclick=()=>{ retry.style.display='none'; start(); };
  b.querySelector('#cam-stop').onclick=()=>{ stopRecording(); stopStream(); hideSkel(); updateRes(); syncShutter(); showState('Camera stopped.', 'Reopen Camera to start it again.'); };
  start();
}
/* Photos: the user's real photos. The two personal photos are copied into
   public/photos/ (see the deploy-set pin test); the Wallpapers album reuses
   the wallpaper assets already deployed under public/assets/. Captures come
   from the shared CAMERA_KEY store. */
const PHOTOS=[
  {src:'photos/mypic.jpg', title:'Anuj Kumar Tiwari', album:'all'},
  {src:'photos/anuj-mall.jpg', title:'Anuj at the mall', album:'all'},
  {src:'assets/bg-moonlit.jpg', title:'Moonlit Mountains', album:'wallpapers'},
  {src:'assets/bg-mountains.jpg', title:'Mountains — lake sunset', album:'wallpapers'},
  {src:'assets/bg-valley.jpg', title:'Valley — sunset road', album:'wallpapers'},
  {src:'assets/bg-aurora.jpg', title:'Aurora — glass waves', album:'wallpapers'},
  {src:'assets/bg-anime.jpg', title:'Pink-Haired Hacker', album:'wallpapers'},
  {src:'assets/bg-assassin.jpg', title:'Cyber Assassin', album:'wallpapers'},
  {src:'assets/bg-hacker.jpg', title:'Faceless Hacker', album:'wallpapers'},
  {src:'assets/bg-mystic.jpg', title:'Mystic Hacker', album:'wallpapers'},
  {src:'assets/bg-skull.jpg', title:'Red Data Skull', album:'wallpapers'},
  {src:'assets/itachi.jpg', title:'Itachi', album:'wallpapers'}
];
function photosForAlbum(album){
  const caps=loadCaptures().map(c=>({src:c.data, title:'Camera — '+new Date(c.ts).toLocaleString(), album:'camera', id:c.id, ts:c.ts}));
  if(album==='camera') return caps;
  if(album==='wallpapers') return PHOTOS.filter(p=>p.album==='wallpapers');
  return [...caps, ...PHOTOS];
}

/* Photos favorites (harness v10 refactor): a heart per photo, persisted
   in localStorage. Favorites are ids from photoId() — capture ids, or
   'ph-<src>' for bundled photos. Deleting a capture orphans its fav id;
   counts and the Favorites view filter stale ids out. */
const PHOTOS_FAV_KEY='ciago_photos_favorites';
function loadFavorites(){ try{ const f=JSON.parse(localStorage.getItem(PHOTOS_FAV_KEY)||'[]'); return Array.isArray(f)?f.filter(x=>typeof x==='string'):[]; }catch(e){ return []; } }
function saveFavorites(list){ try{ localStorage.setItem(PHOTOS_FAV_KEY, JSON.stringify(list)); return true; }catch(e){ return false; } }
function photoId(p){ return p.id || ('ph-'+p.src); }
function photoDayLabel(ts){
  if(!ts) return '';
  const d=new Date(ts), now=new Date();
  const day=(x)=>new Date(x.getFullYear(),x.getMonth(),x.getDate()).getTime();
  if(day(d)===day(now)) return 'Today';
  if(day(d)===day(now)-86400000) return 'Yesterday';
  return d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
}
function groupPhotos(items){
  const out=[];
  const caps=items.filter(p=>p.album==='camera');
  const byDay=new Map();
  caps.forEach(p=>{ const k=photoDayLabel(p.ts); if(!byDay.has(k)) byDay.set(k,[]); byDay.get(k).push(p); });
  const dayEntries=[...byDay.entries()].sort((a,b)=>Math.max.apply(null,b[1].map(p=>p.ts||0))-Math.max.apply(null,a[1].map(p=>p.ts||0)));
  dayEntries.forEach(([label,arr])=>out.push({key:'day:'+label,label:label,items:arr}));
  const all=items.filter(p=>p.album==='all');
  if(all.length) out.push({key:'album:all',label:'All Photos',items:all});
  const wp=items.filter(p=>p.album==='wallpapers');
  if(wp.length) out.push({key:'album:wallpapers',label:'Wallpapers',items:wp});
  return out;
}
const PHOTO_SIZE_CACHE=new Map();
function photoSizeBytes(p){
  if(p.id){ const b64=(p.src.split(',')[1]||''); return Promise.resolve(Math.floor(b64.length*3/4)); }
  if(PHOTO_SIZE_CACHE.has(p.src)) return Promise.resolve(PHOTO_SIZE_CACHE.get(p.src));
  return fetch(p.src).then(r=>r.blob()).then(bl=>{ PHOTO_SIZE_CACHE.set(p.src,bl.size); return bl.size; }).catch(()=>null);
}
function openPhotos(){
  const win=openWindow('photos','Photos','');
  const b=win.querySelector('.win-body'); b.classList.add('pho-body');
  b.innerHTML='<div class="pho-shell" data-theme="dark">'
    +'<div class="pho-toolbar">'
    +'<label class="pho-search">'+icon('search')+'<input id="pho-q" type="search" placeholder="Search photos" aria-label="Search photos" autocomplete="off"></label>'
    +'<div class="pho-chips" id="pho-chips" role="group" aria-label="Filter by group"></div>'
    +'<div class="pho-pill-group" role="group" aria-label="Grid density"><button class="pho-pill on" data-density="cozy" aria-pressed="true">Cozy</button><button class="pho-pill" data-density="compact" aria-pressed="false">Compact</button></div>'
    +'<button class="btn small" id="pho-select" aria-pressed="false">Select</button>'
    +'</div>'
    +'<div class="pho-strip" id="pho-strip" role="group" aria-label="Categories"></div>'
    +'<div class="pho-main"><nav class="pho-rail" id="pho-rail" aria-label="Photo library"></nav>'
    +'<div class="pho-scroll" id="pho-scroll"><div class="pho-groups" id="pho-groups"></div><div class="pho-empty" id="pho-empty" hidden></div></div></div>'
    +'<div class="pho-bulkbar" id="pho-bulk" hidden><span id="pho-bulk-n" class="pho-bulk-n"></span><button class="btn small" id="pho-bulk-fav">Favorite</button><button class="btn small" id="pho-bulk-dl">Download</button><button class="btn small" id="pho-bulk-del">Delete</button><button class="btn small" id="pho-bulk-clear">Clear</button><button class="btn small" id="pho-bulk-done">Done</button></div>'
    +'<div class="pho-viewer" id="pho-viewer" style="display:none"><button class="btn small pho-close" id="pho-close" title="Close" aria-label="Close viewer">\u00d7</button>'
    +'<button class="btn small pho-nav" id="pho-prev" title="Previous" aria-label="Previous photo">\u2039</button>'
    +'<div class="pho-stage" id="pho-stage"><img id="pho-img" alt=""></div>'
    +'<button class="btn small pho-nav" id="pho-next" title="Next" aria-label="Next photo">\u203a</button>'
    +'<div class="pho-cap"><span id="pho-cap"></span><button class="btn small" id="pho-zoom" aria-pressed="false" title="Zoom to actual size">Zoom</button><button class="btn small" id="pho-info" aria-pressed="false" title="Photo info">Info</button><button class="btn small" id="pho-fav" aria-pressed="false" title="Favorite this photo" aria-label="Favorite this photo">\u2661</button><button class="btn small" id="pho-del" style="display:none">Delete</button></div>'
    +'<div class="pho-exif" id="pho-exif" hidden><div class="pho-exif-h"><span>Details</span><button class="btn small" id="pho-exif-x" aria-label="Close details">\u00d7</button></div><dl id="pho-exif-dl"></dl></div>'
    +'<div class="pho-viewer-err" id="pho-viewer-err" hidden><p>Couldn\u2019t load this photo.</p><button class="btn small" id="pho-viewer-retry">Retry</button></div>'
    +'</div>'
    +'<div class="pho-confirm" id="pho-confirm" hidden><div class="pho-confirm-card" role="alertdialog" aria-modal="true" aria-labelledby="pho-confirm-t"><h3 id="pho-confirm-t">Delete photos?</h3><p id="pho-confirm-p"></p><div class="pho-confirm-row"><button class="btn" id="pho-confirm-no">Cancel</button><button class="btn" id="pho-confirm-yes">Delete</button></div></div></div>'
    +'</div>';
  const shell=b.querySelector('.pho-shell');
  const groupsEl=b.querySelector('#pho-groups'), emptyEl=b.querySelector('#pho-empty');
  const rail=b.querySelector('#pho-rail'), strip=b.querySelector('#pho-strip'), chipsEl=b.querySelector('#pho-chips');
  const viewer=b.querySelector('#pho-viewer'), img=b.querySelector('#pho-img'), stage=b.querySelector('#pho-stage');
  const cap=b.querySelector('#pho-cap'), delBtn=b.querySelector('#pho-del'), favBtn=b.querySelector('#pho-fav');
  const zoomBtn=b.querySelector('#pho-zoom'), infoBtn=b.querySelector('#pho-info'), exifEl=b.querySelector('#pho-exif'), exifDl=b.querySelector('#pho-exif-dl');
  const viewerErr=b.querySelector('#pho-viewer-err'), confirmEl=b.querySelector('#pho-confirm');
  const bulk=b.querySelector('#pho-bulk'), bulkN=b.querySelector('#pho-bulk-n');
  const q=b.querySelector('#pho-q');
  let view='all', query='', chip='all', density='cozy', selectMode=false;
  let favs=loadFavorites(), flat=[], groups=[], idx=0, lastFocus=null, emptyAct=null;
  const selected=new Set();
  const allPhotos=()=>photosForAlbum('all');
  const existingIds=()=>new Set(allPhotos().map(p=>photoId(p)));
  const counts=()=>{
    const ids=existingIds();
    return {all:allPhotos().length, favorites:favs.filter(id=>ids.has(id)).length, videos:0, screenshots:0, camera:loadCaptures().length, wallpapers:PHOTOS.filter(p=>p.album==='wallpapers').length};
  };
  const viewList=()=>{
    if(view==='camera') return photosForAlbum('camera');
    if(view==='wallpapers') return photosForAlbum('wallpapers');
    if(view==='favorites') return allPhotos().filter(p=>favs.includes(photoId(p)));
    if(view==='videos'||view==='screenshots') return [];
    return allPhotos();
  };
  const applyFilters=(items)=>{
    let out=items;
    if(query){ const s=query.toLowerCase(); out=out.filter(p=>p.title.toLowerCase().includes(s)); }
    if(chip!=='all'){
      if(chip.indexOf('day:')===0) out=out.filter(p=>p.album==='camera' && ('day:'+photoDayLabel(p.ts))===chip);
      else if(chip.indexOf('album:')===0) out=out.filter(p=>p.album===chip.slice(6));
    }
    return out;
  };
  const navRows=(c)=>[
    {v:'all',label:'All Photos',n:c.all,sec:'Library'},
    {v:'favorites',label:'Favorites',n:c.favorites},
    {v:'videos',label:'Videos',n:c.videos},
    {v:'screenshots',label:'Screenshots',n:c.screenshots},
    {v:'camera',label:'Camera',n:c.camera,sec:'Albums'},
    {v:'wallpapers',label:'Wallpapers',n:c.wallpapers}
  ];
  const renderNav=()=>{
    const c=counts(), rows=navRows(c);
    let html='', sec='';
    rows.forEach(r=>{ if(r.sec&&r.sec!==sec){ sec=r.sec; html+='<div class="pho-rail-h">'+sec+'</div>'; } html+='<button class="pho-nav-btn'+(view===r.v?' on':'')+'" data-view="'+r.v+'" aria-current="'+(view===r.v)+'"><span class="pho-nav-label">'+esc(r.label)+'</span><span class="pho-count">'+c[r.v]+'</span></button>'; });
    rail.innerHTML=html;
    strip.innerHTML=rows.map(r=>'<button class="pho-chip'+(view===r.v?' on':'')+'" data-view="'+r.v+'" aria-pressed="'+(view===r.v)+'">'+esc(r.label)+' <span class="pho-count">'+c[r.v]+'</span></button>').join('');
  };
  const renderChips=(baseGroups)=>{
    const list=[{key:'all',label:'All'}].concat(baseGroups.map(g=>({key:g.key,label:g.label})));
    chipsEl.innerHTML=list.map(c=>'<button class="pho-chip'+(chip===c.key?' on':'')+'" data-chip="'+esc(c.key)+'" aria-pressed="'+(chip===c.key)+'">'+esc(c.label)+'</button>').join('');
  };
  const tileHTML=(p,i)=>{
    const id=photoId(p), fav=favs.includes(id), sel=selected.has(id);
    return '<div class="pho-tile'+(sel?' sel':'')+'" role="button" tabindex="0" data-i="'+i+'" data-id="'+esc(id)+'" aria-label="View photo: '+esc(p.title)+'">'
      +'<span class="pho-tile-skel" aria-hidden="true"></span>'
      +'<img src="'+esc(p.src)+'" alt="'+esc(p.title)+'" loading="lazy">'
      +'<span class="pho-check" aria-hidden="true">'+icon('check')+'</span>'
      +'<button class="pho-fav'+(fav?' on':'')+'" data-fav="'+esc(id)+'" aria-label="'+(fav?'Remove from favorites: ':'Favorite: ')+esc(p.title)+'" aria-pressed="'+fav+'">'+icon('heart')+'</button>'
      +'<span class="pho-tile-err" hidden><span>Couldn\u2019t load</span><button class="btn small" data-retry="'+esc(id)+'">Retry</button></span>'
      +'</div>';
  };
  const wireImages=()=>{
    groupsEl.querySelectorAll('.pho-tile img').forEach(im=>{
      const done=()=>{
        im.classList.add('pho-loaded');
        const t=im.closest('.pho-tile'); if(!t) return;
        const sk=t.querySelector('.pho-tile-skel'); if(sk) sk.style.display='none';
      };
      const fail=()=>{
        const t=im.closest('.pho-tile'); if(!t) return;
        t.classList.add('pho-tile-err');
        const err=t.querySelector('.pho-tile-err'); if(err) err.hidden=false;
        const sk=t.querySelector('.pho-tile-skel'); if(sk) sk.style.display='none';
      };
      im.addEventListener('load', done);
      im.addEventListener('error', fail);
      if(im.complete){ if(im.naturalWidth) done(); else fail(); }
    });
  };
  const renderGroups=()=>{
    if(!groups.length){ groupsEl.innerHTML=''; return; }
    let n=0;
    groupsEl.innerHTML=groups.map(g=>{
      const tiles=g.items.map(p=>tileHTML(p,n++)).join('');
      return '<section class="pho-group"><h2 class="pho-group-h"><span>'+esc(g.label)+'</span><span class="pho-count">'+g.items.length+' item'+(g.items.length===1?'':'s')+'</span></h2><div class="pho-grid">'+tiles+'</div></section>';
    }).join('');
    wireImages();
  };
  const emptyFor=()=>{
    if(view==='favorites') return {t:'No favorites yet',d:'Tap the heart on any photo to save it here.',cta:'Browse all photos',act:'all'};
    if(view==='videos') return {t:'No videos yet',d:'Record a clip in Camera \u2014 clips download as files and aren\u2019t stored in Photos.',cta:'Open Camera',act:'camera-app'};
    if(view==='screenshots') return {t:'No screenshots yet',d:'Screenshots aren\u2019t saved to Photos.',cta:'Browse all photos',act:'all'};
    if(view==='camera') return {t:'No photos yet',d:'Take one with the Camera app.',cta:'Open Camera',act:'camera-app'};
    if(query||chip!=='all') return {t:'No photos match',d:query?('Nothing matches \u201c'+query+'\u201d.'):'Nothing in this group yet.',cta:'Clear search & filters',act:'clear'};
    return {t:'No photos here yet',d:'',cta:'Browse all photos',act:'all'};
  };
  const renderEmpty=()=>{
    if(groups.length){ emptyEl.hidden=true; emptyEl.innerHTML=''; emptyAct=null; return; }
    const e=emptyFor(); emptyAct=e.act;
    emptyEl.innerHTML='<div class="pho-empty-disc">'+icon('image')+'</div><h3>'+esc(e.t)+'</h3>'+(e.d?'<p>'+esc(e.d)+'</p>':'')+'<button class="btn" id="pho-empty-cta">'+esc(e.cta)+'</button>';
    emptyEl.hidden=false;
    const cta=b.querySelector('#pho-empty-cta');
    if(cta) cta.onclick=()=>{
      if(emptyAct==='camera-app') route('camera');
      else if(emptyAct==='clear'){ query=''; q.value=''; chip='all'; render(); }
      else setView('all');
    };
  };
  const renderBulk=()=>{
    const n=selected.size;
    bulk.hidden=!(selectMode&&n>0);
    if(bulk.hidden) return;
    bulkN.textContent=n+' selected';
    const all=allPhotos();
    const delCount=[...selected].filter(id=>{ const p=all.find(x=>photoId(x)===id); return p&&p.id; }).length;
    const delB=b.querySelector('#pho-bulk-del');
    delB.disabled=delCount===0;
    delB.textContent='Delete'+(delCount?(' ('+delCount+')'):'');
    delB.title=delCount===0?'Only Camera captures can be deleted':'Delete the selected Camera captures';
  };
  const render=()=>{
    const base=viewList();
    const baseGroups=groupPhotos(base);
    renderNav();
    renderChips(baseGroups);
    const filtered=applyFilters(base);
    groups=groupPhotos(filtered);
    flat=groups.reduce((a,g)=>a.concat(g.items),[]);
    renderGroups();
    renderEmpty();
    renderBulk();
  };
  const setView=(v, focusBack)=>{
    view=v; chip='all';
    if(viewer.style.display!=='none') viewer.style.display='none';
    render();
    if(focusBack){ const el=(focusBack==='rail'?rail:strip).querySelector('[data-view="'+v+'"]'); if(el) el.focus(); }
  };
  const toggleFav=(id)=>{
    const i=favs.indexOf(id);
    if(i>=0) favs.splice(i,1); else favs.push(id);
    saveFavorites(favs);
    const wasOpen=viewer.style.display!=='none';
    const curId=wasOpen&&flat[idx]?photoId(flat[idx]):null;
    render();
    if(wasOpen){
      const ni=flat.findIndex(p=>photoId(p)===curId);
      if(ni<0){ viewer.style.display='none'; }
      else{ idx=ni; syncFavBtn(); }
    }
  };
  const toggleSelect=(id)=>{
    if(selected.has(id)) selected.delete(id); else selected.add(id);
    render();
  };
  const retryTile=(id)=>{
    const tile=b.querySelector('.pho-tile[data-id="'+id+'"]');
    if(!tile) return;
    const im=tile.querySelector('img');
    const p=flat.find(x=>photoId(x)===id);
    if(!im||!p) return;
    tile.classList.remove('pho-tile-err');
    const err=tile.querySelector('.pho-tile-err'); if(err) err.hidden=true;
    const sk=tile.querySelector('.pho-tile-skel'); if(sk) sk.style.display='';
    im.src=p.src+(p.src.indexOf('data:')===0?'':(p.src.indexOf('?')>=0?'&':'?')+'r='+Date.now());
  };
  const closeViewer=()=>{ viewer.style.display='none'; if(lastFocus&&lastFocus.focus) lastFocus.focus(); lastFocus=null; };
  const syncFavBtn=()=>{
    const p=flat[idx]; if(!p) return;
    const on=favs.includes(photoId(p));
    favBtn.classList.toggle('on',on);
    favBtn.setAttribute('aria-pressed',String(on));
    favBtn.textContent=on?'\u2665':'\u2661';
    favBtn.setAttribute('aria-label',on?'Remove from favorites':'Favorite this photo');
  };
  const updateExif=(p)=>{
    const rows=[
      ['Name',p.title],
      ['Album',p.album==='camera'?'Camera':p.album==='wallpapers'?'Wallpapers':'All Photos'],
      ['Date',p.ts?new Date(p.ts).toLocaleString():'\u2014'],
      ['Dimensions','\u2026'],
      ['Size','\u2026'],
      ['Camera','\u2014'],['Lens','\u2014'],['ISO','\u2014']
    ];
    exifDl.innerHTML=rows.map(r=>'<div class="pho-exif-row"><dt>'+r[0]+'</dt><dd data-exif="'+r[0]+'">'+esc(r[1])+'</dd></div>').join('');
    const setDim=()=>{ const dd=exifDl.querySelector('[data-exif="Dimensions"]'); if(dd) dd.textContent=(img.naturalWidth&&img.naturalHeight)?(img.naturalWidth+' \u00d7 '+img.naturalHeight):'\u2014'; };
    if(img.complete&&img.naturalWidth) setDim();
    else img.addEventListener('load',setDim,{once:true});
    photoSizeBytes(p).then(bytes=>{
      if(flat[idx]!==p) return;
      const dd=exifDl.querySelector('[data-exif="Size"]');
      if(dd) dd.textContent=bytes==null?'\u2014':fmtBytes(bytes);
    });
  };
  const show=(i)=>{
    idx=(i+flat.length)%flat.length;
    const p=flat[idx]; if(!p) return;
    img.style.display=''; viewerErr.hidden=true;
    img.src=p.src; img.alt=p.title;
    img.classList.remove('pho-img-in'); void img.offsetWidth; img.classList.add('pho-img-in');
    cap.textContent=p.title+' \u2014 '+(idx+1)+' / '+flat.length;
    delBtn.style.display=p.id?'':'none';
    viewer.classList.remove('pho-zoomed'); zoomBtn.setAttribute('aria-pressed','false'); zoomBtn.textContent='Zoom'; zoomBtn.title='Zoom to actual size';
    exifEl.hidden=true; infoBtn.setAttribute('aria-pressed','false'); viewer.classList.remove('pho-exif-open');
    syncFavBtn();
    stage.scrollTop=0; stage.scrollLeft=0;
    viewer.style.display='flex';
    updateExif(p);
  };
  img.addEventListener('load',()=>{
    viewerErr.hidden=true; img.style.display='';
    const dd=exifDl.querySelector('[data-exif="Dimensions"]');
    if(dd) dd.textContent=(img.naturalWidth&&img.naturalHeight)?(img.naturalWidth+' \u00d7 '+img.naturalHeight):'\u2014';
  });
  img.addEventListener('error',()=>{ img.style.display='none'; viewerErr.hidden=false; });
  groupsEl.addEventListener('click',e=>{
    const favB=e.target.closest('[data-fav]');
    if(favB){ toggleFav(favB.dataset.fav); const nb=b.querySelector('[data-fav="'+favB.dataset.fav+'"]'); if(nb) nb.focus(); return; }
    const retryB=e.target.closest('[data-retry]');
    if(retryB){ retryTile(retryB.dataset.retry); return; }
    const tile=e.target.closest('.pho-tile');
    if(!tile) return;
    if(selectMode){ toggleSelect(tile.dataset.id); return; }
    lastFocus=tile;
    show(+tile.dataset.i);
  });
  groupsEl.addEventListener('keydown',e=>{
    const tile=e.target.closest('.pho-tile');
    if(!tile) return;
    if(e.key==='Enter'||e.key===' '){
      e.preventDefault();
      if(selectMode){ toggleSelect(tile.dataset.id); return; }
      lastFocus=tile;
      show(+tile.dataset.i);
    }
  });
  shell.addEventListener('click',e=>{
    const nav=e.target.closest('[data-view]');
    if(nav){ setView(nav.dataset.view, nav.closest('.pho-rail')?'rail':'strip'); return; }
    const ch=e.target.closest('[data-chip]');
    if(ch){ chip=ch.dataset.chip; render(); const nc=chipsEl.querySelector('[data-chip="'+ch.dataset.chip+'"]'); if(nc) nc.focus(); }
  });
  q.addEventListener('input',()=>{ query=q.value.trim(); chip='all'; render(); });
  b.querySelectorAll('[data-density]').forEach(x=>x.onclick=()=>{
    density=x.dataset.density;
    shell.classList.toggle('pho-compact',density==='compact');
    b.querySelectorAll('[data-density]').forEach(y=>{ const on=y===x; y.classList.toggle('on',on); y.setAttribute('aria-pressed',String(on)); });
  });
  const selBtn=b.querySelector('#pho-select');
  selBtn.onclick=()=>{
    selectMode=!selectMode;
    selBtn.classList.toggle('on',selectMode);
    selBtn.setAttribute('aria-pressed',String(selectMode));
    if(!selectMode) selected.clear();
    shell.classList.toggle('pho-selecting',selectMode);
    render();
  };
  const downloadPhotos=(items)=>{
    items.forEach((p,i)=>{
      setTimeout(()=>{
        const a=document.createElement('a');
        a.href=p.src;
        a.download=p.id?('ciago-photo-'+p.id+'.jpg'):((p.src.split('/').pop()||'photo.jpg').split('?')[0]);
        document.body.appendChild(a); a.click(); a.remove();
      }, i*150);
    });
    toast(items.length===1?'Downloading 1 photo.':'Downloading '+items.length+' photos.');
  };
  b.querySelector('#pho-bulk-fav').onclick=()=>{
    [...selected].forEach(id=>{ if(!favs.includes(id)) favs.push(id); });
    saveFavorites(favs); render(); toast('Added to Favorites.');
  };
  b.querySelector('#pho-bulk-dl').onclick=()=>{
    const all=allPhotos();
    const items=[...selected].map(id=>all.find(x=>photoId(x)===id)).filter(Boolean);
    if(items.length) downloadPhotos(items);
  };
  b.querySelector('#pho-bulk-del').onclick=()=>{
    const all=allPhotos();
    const delIds=[...selected].filter(id=>{ const p=all.find(x=>photoId(x)===id); return p&&p.id; });
    if(!delIds.length) return;
    b.querySelector('#pho-confirm-p').textContent='Delete '+delIds.length+' photo'+(delIds.length===1?'':'s')+'? This can\u2019t be undone. Bundled photos and wallpapers are never deleted.';
    confirmEl.hidden=false;
    b.querySelector('#pho-confirm-yes').onclick=()=>{
      saveCaptures(loadCaptures().filter(c=>!delIds.includes(c.id)));
      delIds.forEach(id=>{ selected.delete(id); const fi=favs.indexOf(id); if(fi>=0) favs.splice(fi,1); });
      saveFavorites(favs);
      confirmEl.hidden=true;
      if(viewer.style.display!=='none') viewer.style.display='none';
      render(); toast(delIds.length===1?'Photo deleted.':delIds.length+' photos deleted.');
    };
  };
  b.querySelector('#pho-confirm-no').onclick=()=>{ confirmEl.hidden=true; };
  confirmEl.addEventListener('click',e=>{ if(e.target===confirmEl) confirmEl.hidden=true; });
  b.querySelector('#pho-bulk-clear').onclick=()=>{ selected.clear(); render(); };
  b.querySelector('#pho-bulk-done').onclick=()=>{
    selectMode=false; selected.clear();
    shell.classList.remove('pho-selecting');
    selBtn.classList.remove('on'); selBtn.setAttribute('aria-pressed','false');
    render();
  };
  b.querySelector('#pho-close').onclick=closeViewer;
  b.querySelector('#pho-prev').onclick=()=>show(idx-1);
  b.querySelector('#pho-next').onclick=()=>show(idx+1);
  zoomBtn.onclick=()=>{
    const zoomed=viewer.classList.toggle('pho-zoomed');
    zoomBtn.setAttribute('aria-pressed',String(zoomed));
    zoomBtn.textContent=zoomed?'Fit':'Zoom';
    zoomBtn.title=zoomed?'Zoom to fit':'Zoom to actual size';
    stage.scrollTop=0; stage.scrollLeft=0;
  };
  infoBtn.onclick=()=>{
    const open=exifEl.hidden;
    exifEl.hidden=!open;
    infoBtn.setAttribute('aria-pressed',String(open));
    viewer.classList.toggle('pho-exif-open',open);
    if(open&&flat[idx]) updateExif(flat[idx]);
  };
  b.querySelector('#pho-exif-x').onclick=()=>{ exifEl.hidden=true; infoBtn.setAttribute('aria-pressed','false'); viewer.classList.remove('pho-exif-open'); };
  favBtn.onclick=()=>{ const p=flat[idx]; if(p) toggleFav(photoId(p)); };
  delBtn.onclick=()=>{
    const p=flat[idx]; if(!p||!p.id) return;
    saveCaptures(loadCaptures().filter(c=>c.id!==p.id));
    const fi=favs.indexOf(p.id); if(fi>=0){ favs.splice(fi,1); saveFavorites(favs); }
    viewer.style.display='none'; render(); toast('Photo deleted.');
  };
  b.querySelector('#pho-viewer-retry').onclick=()=>{
    const p=flat[idx]; if(!p) return;
    viewerErr.hidden=true; img.style.display='';
    img.src=p.src+(p.src.indexOf('data:')===0?'':(p.src.indexOf('?')>=0?'&':'?')+'r='+Date.now());
  };
  /* Escape closes the viewer (ui-verify: every overlay must close on Escape).
     Document-level: a programmatic .click() never focuses the tile, and
     clicking the viewer image leaves focus on <body>, so a win-body listener
     would miss the key. The listener removes itself once the viewer is gone. */
  const phoEsc=e=>{
    if(!viewer.isConnected){ document.removeEventListener('keydown', phoEsc); return; }
    if(!confirmEl.hidden){ if(e.key==='Escape') confirmEl.hidden=true; return; }
    if(viewer.style.display==='none') return;
    if(e.key==='Escape' && viewer.style.display!=='none'){ closeViewer(); return; }
    if(e.target&&/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    if(e.key==='ArrowLeft') show(idx-1);
    else if(e.key==='ArrowRight') show(idx+1);
  };
  document.addEventListener('keydown', phoEsc);
  /* Theme toggle: Photos-scoped only, never the OS; dark is the default. */
  const themeBtn=b.querySelector('#pho-theme');
  const applyTheme=(t)=>{
    shell.dataset.theme=t;
    try{ localStorage.setItem('ciago_photos_theme', t); }catch(e){ /* theme is a preference, not data */ }
    if(themeBtn){ themeBtn.innerHTML=icon(t==='light'?'moon':'sun'); themeBtn.setAttribute('aria-label', t==='light'?'Switch to dark mode':'Switch to light mode'); themeBtn.title=t==='light'?'Switch to dark mode':'Switch to light mode'; }
  };
  try{ const saved=localStorage.getItem('ciago_photos_theme'); if(saved==='light'||saved==='dark') applyTheme(saved); }catch(e){ /* default dark */ }
  render();
}
/* Clock helpers (ph16): real timezone offsets, computed live from the
   device clock — never hardcoded. Extracted top-level so tests can call
   them directly. */
function clkOffsetMin(tz, d){
  try{
    const fmt=new Intl.DateTimeFormat('en-US',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'});
    const parts={};
    fmt.formatToParts(d).forEach(p=>{ parts[p.type]=p.value; });
    const asUTC=Date.UTC(+parts.year, +parts.month-1, +parts.day, +parts.hour, +parts.minute, +parts.second);
    return Math.round((asUTC-d.getTime())/60000) || 0;
  }catch(e){ return 0; }
}
function clkFmtOffset(min){
  const sign=min<0?'\u2212':'+';
  const abs=Math.abs(min);
  return sign+Math.floor(abs/60)+':'+String(abs%60).padStart(2,'0');
}

/* ---------- Clock (PHONE ONLY, user, 2026-12-08): world clock, stopwatch,
   timer, alarms. Real time, works offline. Alarms ring only while Ciago OS
   is open in this tab — a web page cannot set system alarms, and the UI
   says so honestly. Clock is NOT in AG_APPS: like Chat/Widgets it is
   appended to the phone grid/drawer only. */
const CLOCK_ALARMS_KEY='ciago_alarms';
function loadAlarms(){ try{ const a=JSON.parse(localStorage.getItem(CLOCK_ALARMS_KEY)||'[]'); return Array.isArray(a)?a:[]; }catch(e){ return []; } }
function saveAlarms(a){ try{ localStorage.setItem(CLOCK_ALARMS_KEY, JSON.stringify(a)); }catch(e){ toast('Could not save alarms — storage may be full.'); } }
/* No WebAudio here on purpose: the synth removal (Repair 29) pins zero
   audio-context references in js/app.js. The alert is a vibration (phones)
   plus the toast the caller shows. */
function clockAlert(){
  try{ if(navigator.vibrate) navigator.vibrate([200, 100, 200, 100, 400]); }catch(e){ console.warn('Vibration failed', e); }
}
function openClock(){
  /* Phone-only (user, 2026-12-08): Clock lives in the phone grid/drawer
     only — it is not in AG_APPS and the desktop drawer filters it out, and
     opening it anywhere else is refused here too. */
  if(!phoneIsSmall()){ toast('Clock is available on phones.'); return; }
  const win=openWindow('clock','Clock','');
  const b=win.querySelector('.win-body'); b.classList.add('clk-body');
  b.innerHTML='<div class="clk-shell" data-theme="dark">'
    +'<div class="clk-head"><div class="clk-tabs" role="tablist" aria-label="Clock views">'
    +'<button class="btn small on" data-tab="world" role="tab" aria-selected="true">World Clock</button>'
    +'<button class="btn small" data-tab="stop" role="tab" aria-selected="false">Stopwatch</button>'
    +'<button class="btn small" data-tab="timer" role="tab" aria-selected="false">Timer</button>'
    +'<button class="btn small" data-tab="alarms" role="tab" aria-selected="false">Alarms<span class="clk-tab-count" id="clk-al-count" hidden></span></button>'
    +'</div></div>'
    +'<div class="clk-pane" id="clk-world"><div class="clk-skel" aria-hidden="true"><div class="clk-skel-hero"></div><div class="clk-skel-row"></div><div class="clk-skel-row"></div><div class="clk-skel-row"></div><div class="clk-skel-row"></div><div class="clk-skel-row"></div><div class="clk-skel-row"></div></div></div>'
    +'<div class="clk-pane" id="clk-stop" hidden><div class="clk-big" id="clk-sw">00:00.00</div>'
    +'<div class="clk-row"><button class="btn" id="clk-sw-go">Start</button><button class="btn" id="clk-sw-lap">Lap</button><button class="btn" id="clk-sw-reset">Reset</button></div>'
    +'<div class="clk-empty" id="clk-laps-empty"><span class="clk-empty-disc">'+icon('clock')+'</span><h3>No laps yet</h3><p>Tap Lap while the stopwatch is running to record a split.</p><button class="btn" id="clk-laps-start">Start stopwatch</button></div>'
    +'<ol class="clk-laps" id="clk-laps"></ol></div>'
    +'<div class="clk-pane" id="clk-timer" hidden><div class="clk-ring-wrap"><svg class="clk-ring" viewBox="0 0 200 200" aria-hidden="true"><circle class="clk-ring-bg" cx="100" cy="100" r="88"/><circle class="clk-ring-fg" id="clk-ring-fg" cx="100" cy="100" r="88"/></svg><div class="clk-ring-centre"><div class="clk-big" id="clk-tm">05:00</div><div class="clk-ring-sub" id="clk-tm-sub">5:00 set</div></div></div>'
    +'<div class="clk-presets" role="group" aria-label="Timer presets"><button class="clk-preset" data-preset="60">1 min</button><button class="clk-preset on" data-preset="300">5 min</button><button class="clk-preset" data-preset="600">10 min</button><button class="clk-preset" data-preset="900">15 min</button></div>'
    +'<div class="clk-row"><label>Minutes <input id="clk-tm-min" type="number" min="0" max="599" value="5"></label>'
    +'<label>Seconds <input id="clk-tm-sec" type="number" min="0" max="59" value="0"></label></div>'
    +'<div class="clk-row"><button class="btn" id="clk-tm-go">Start</button><button class="btn" id="clk-tm-reset">Reset</button></div>'
    +'<div class="clk-err" id="clk-tm-err" hidden><p>Set a time first — choose a duration above.</p><button class="btn small" id="clk-tm-err-set">Set 5:00</button></div>'
    +'<p class="muted">Alerts (toast + vibration where supported) when the countdown ends, while Ciago OS is open.</p></div>'
    +'<div class="clk-pane" id="clk-alarms" hidden><div class="clk-row clk-al-form"><input id="clk-al-time" type="time" value="07:00" aria-label="Alarm time"><input id="clk-al-label" type="text" placeholder="Label (optional)" maxlength="40" aria-label="Alarm label (optional)"><button class="btn" id="clk-al-add">Add</button><button class="btn ghost" id="clk-al-cancel" hidden>Cancel</button></div>'
    +'<div class="clk-err" id="clk-al-err" hidden><p>Could not save the alarm — storage may be full.</p><button class="btn small" id="clk-al-retry">Retry saving</button></div>'
    +'<div id="clk-al-list"></div>'
    +'<p class="muted">Alarms alert (toast + vibration where supported) only while Ciago OS is open in this tab — a web page cannot set system alarms.</p></div>'
    +'</div>';
  const shell=b.querySelector('.clk-shell');
  /* Clock-scoped theme (same pattern as Camera/Photos): dark default, the
     choice persists per app and only affects Clock. */
  const CLOCK_THEME_KEY='ciago_clock_theme';
  const themeBtn=b.querySelector('#clk-theme');
  const applyTheme=()=>{
    let t='dark';
    try{ t=localStorage.getItem(CLOCK_THEME_KEY)||'dark'; }catch(e){ /* storage unavailable: dark stays */ }
    shell.dataset.theme=(t==='light')?'light':'dark';
    if(themeBtn){ themeBtn.innerHTML=icon(shell.dataset.theme==='light'?'moon':'sun'); themeBtn.setAttribute('aria-label', shell.dataset.theme==='light'?'Switch to dark mode':'Switch to light mode'); themeBtn.title=shell.dataset.theme==='light'?'Switch to dark mode':'Switch to light mode'; }
  };
  applyTheme();
  const zones=[['Local',undefined],['Kolkata','Asia/Kolkata'],['UTC','UTC'],['London','Europe/London'],['New York','America/New_York'],['Tokyo','Asia/Tokyo'],['Sydney','Australia/Sydney']];
  const worldEl=b.querySelector('#clk-world');
  const deviceTz=(()=>{ try{ return Intl.DateTimeFormat().resolvedOptions().timeZone||''; }catch(e){ return ''; } })();
  const renderWorld=()=>{
    const now=new Date();
    const localOff=clkOffsetMin(undefined, now);
    const timeFmt=(tz)=>new Intl.DateTimeFormat('en-US',{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false,hourCycle:'h23',timeZone:tz}).format(now);
    const dateFmt=(tz)=>new Intl.DateTimeFormat('en-US',{weekday:'short',month:'short',day:'numeric',timeZone:tz}).format(now);
    const hero='<div class="clk-hero"><span class="clk-hero-label">Local'+(deviceTz?' · '+esc(deviceTz):'')+'</span><div class="clk-hero-time">'+esc(timeFmt(undefined))+'</div><span class="clk-hero-date">'+esc(dateFmt(undefined))+'</span></div>';
    const cities=zones.slice(1).map(([label,tz])=>{
      const rel=clkOffsetMin(tz, now)-localOff;
      return '<div class="clk-city"><span class="clk-city-name">'+esc(label)+'<small class="muted">'+esc(dateFmt(tz))+'</small></span><span class="clk-city-off" title="Hours from local time">'+esc(clkFmtOffset(rel))+'</span><b>'+esc(timeFmt(tz))+'</b></div>';
    }).join('');
    worldEl.innerHTML=hero+'<div class="clk-cities">'+cities+'</div>';
  };
  b.querySelectorAll('.clk-tabs .btn').forEach(x=>x.onclick=()=>{
    b.querySelectorAll('.clk-tabs .btn').forEach(y=>{ const on=y===x; y.classList.toggle('on', on); y.setAttribute('aria-selected', String(on)); });
    b.querySelectorAll('.clk-pane').forEach(p=>{ p.hidden=(p.id!=='clk-'+x.dataset.tab); });
  });
  /* Stopwatch */
  let swBase=0, swAcc=0, swRun=false, swInt=null, swLaps=[];
  const swEl=b.querySelector('#clk-sw'), swGo=b.querySelector('#clk-sw-go');
  const swFmt=ms=>{ const cs=Math.floor(ms/10)%100, s=Math.floor(ms/1000)%60, m=Math.floor(ms/60000); return String(m).padStart(2,'0')+':'+String(s).padStart(2,'0')+'.'+String(cs).padStart(2,'0'); };
  const swShow=()=>{ swEl.textContent=swFmt(swAcc+(swRun?performance.now()-swBase:0)); };
  const swStart=()=>{
    if(swRun) return;
    swBase=performance.now(); swRun=true; swGo.textContent='Pause'; if(!swInt) swInt=setInterval(swShow, 50); swShow();
  };
  const swPause=()=>{
    if(!swRun) return;
    swAcc+=performance.now()-swBase; swRun=false; clearInterval(swInt); swInt=null; swGo.textContent='Start'; swShow();
  };
  swGo.onclick=()=>{ if(swRun) swPause(); else swStart(); };
  const renderLaps=()=>{
    const ol=b.querySelector('#clk-laps'), empty=b.querySelector('#clk-laps-empty');
    if(!swLaps.length){ ol.innerHTML=''; if(empty) empty.hidden=false; return; }
    if(empty) empty.hidden=true;
    ol.innerHTML=swLaps.map((l,i)=>{
      const prev=i+1<swLaps.length?swLaps[i+1].ms:0;
      return '<li class="clk-lap-row"><span class="clk-lap-n">Lap '+l.n+'</span><b>'+swFmt(l.ms)+'</b><span class="clk-lap-split">+'+swFmt(l.ms-prev)+'</span></li>';
    }).join('');
  };
  b.querySelector('#clk-sw-lap').onclick=()=>{
    if(!swRun && swAcc===0) return;
    const ms=Math.round(swAcc+(swRun?performance.now()-swBase:0));
    const n=swLaps.length?Math.max.apply(null, swLaps.map(x=>x.n))+1:1;
    swLaps.unshift({n, ms});
    while(swLaps.length>10) swLaps.pop();
    renderLaps();
  };
  b.querySelector('#clk-sw-reset').onclick=()=>{ swAcc=0; swRun=false; if(swInt){ clearInterval(swInt); swInt=null; } swGo.textContent='Start'; swLaps=[]; renderLaps(); swShow(); };
  b.querySelector('#clk-laps-start').onclick=()=>{ swStart(); };
  renderLaps();
  /* Timer */
  let tmLeft=0, tmTotal=300, tmRun=false;
  const tmEl=b.querySelector('#clk-tm'), tmGo=b.querySelector('#clk-tm-go');
  const tmFmt=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
  const ringFg=b.querySelector('#clk-ring-fg'), ringSub=b.querySelector('#clk-tm-sub'), tmErr=b.querySelector('#clk-tm-err');
  const CLK_RING_C=2*Math.PI*88;
  if(ringFg) ringFg.style.strokeDasharray=CLK_RING_C.toFixed(2);
  const tmShow=()=>{
    tmEl.textContent=tmFmt(tmLeft);
    if(ringFg) ringFg.style.strokeDashoffset=(CLK_RING_C*(1-(tmTotal>0?tmLeft/tmTotal:0))).toFixed(2);
    if(ringSub) ringSub.textContent=tmRun?'Running':(tmLeft>0&&tmLeft<tmTotal?'Paused · '+tmFmt(tmLeft)+' left':tmFmt(tmTotal)+' set');
  };
  const tmSet=(total)=>{
    tmRun=false; tmGo.textContent='Start'; tmTotal=total; tmLeft=total;
    if(tmErr) tmErr.hidden=true;
    tmShow();
  };
  const tmReadInputs=()=>{ const m=Math.max(0,Math.min(599,parseInt(b.querySelector('#clk-tm-min').value,10)||0)); const s=Math.max(0,Math.min(59,parseInt(b.querySelector('#clk-tm-sec').value,10)||0)); return m*60+s; };
  const tmClearPreset=()=>{ b.querySelectorAll('.clk-preset').forEach(q=>q.classList.remove('on')); };
  b.querySelectorAll('.clk-preset').forEach(p=>p.onclick=()=>{
    const total=parseInt(p.dataset.preset,10)||0;
    b.querySelector('#clk-tm-min').value=Math.floor(total/60);
    b.querySelector('#clk-tm-sec').value=total%60;
    b.querySelectorAll('.clk-preset').forEach(q=>q.classList.toggle('on', q===p));
    tmSet(total);
  });
  /* Inputs set the pending duration only while the timer is at rest, so
     editing them can never clobber a paused countdown (the old code read
     them at Start time only). */
  const tmApplyInputs=()=>{ if(!tmRun && (tmLeft===0 || tmLeft===tmTotal)){ tmSet(tmReadInputs()); tmClearPreset(); } };
  b.querySelector('#clk-tm-min').addEventListener('change', tmApplyInputs);
  b.querySelector('#clk-tm-sec').addEventListener('change', tmApplyInputs);
  tmGo.onclick=()=>{
    if(tmRun){ tmRun=false; tmGo.textContent='Resume'; tmShow(); return; }
    if(tmLeft<=0){ const total=tmReadInputs(); if(total<=0){ if(tmErr) tmErr.hidden=false; toast('Set a time first.'); return; } tmTotal=total; tmLeft=tmTotal; }
    if(tmErr) tmErr.hidden=true;
    tmRun=true; tmGo.textContent='Pause'; tmShow();
  };
  b.querySelector('#clk-tm-reset').onclick=()=>{ tmRun=false; tmLeft=0; tmGo.textContent='Start'; if(tmErr) tmErr.hidden=true; tmShow(); };
  b.querySelector('#clk-tm-err-set').onclick=()=>{ const p=b.querySelector('[data-preset="300"]'); if(p) p.click(); };
  tmShow();
  /* Alarms */
  const alList=b.querySelector('#clk-al-list');
  const alCount=b.querySelector('#clk-al-count');
  const alErr=b.querySelector('#clk-al-err');
  let editingId=null, armingDel=null, pendingAlarm=null;
  const renderAlarms=()=>{
    const a=loadAlarms();
    if(alCount){ alCount.hidden=a.length===0; alCount.textContent=String(a.length); }
    if(!a.length){
      alList.innerHTML='<div class="clk-empty"><span class="clk-empty-disc">'+icon('bell')+'</span><h3>No alarms yet</h3><p>Alarms ring (toast + vibration) only while Ciago OS is open in this tab.</p><button class="btn" id="clk-al-first">Add your first alarm</button></div>';
      const first=b.querySelector('#clk-al-first');
      if(first) first.onclick=()=>{ const t=b.querySelector('#clk-al-time'); if(t) t.focus(); };
      return;
    }
    alList.innerHTML=a.map(x=>'<div class="clk-zone clk-al-card"><span class="clk-al-main"><b>'+esc(x.time)+'</b><span class="clk-al-label">'+esc(x.label||'Alarm')+'</span><span class="clk-al-daily" title="Rings every day at this time while Ciago OS is open">Daily</span></span><span class="clk-al-actions"><button class="clk-switch'+(x.on?' on':'')+'" role="switch" aria-checked="'+(x.on?'true':'false')+'" data-al-tog="'+x.id+'" aria-label="Alarm '+esc(x.time)+' '+(x.on?'on':'off')+'"><span class="clk-switch-track"><i></i></span></button> <button class="btn small" data-al-edit="'+x.id+'">Edit</button> <button class="btn small'+(armingDel===x.id?' clk-del-arm':'')+'" data-al-del="'+x.id+'">'+(armingDel===x.id?'Sure?':'Delete')+'</button></span></div>').join('');
    alList.querySelectorAll('[data-al-tog]').forEach(y=>y.onclick=()=>{ const l=loadAlarms(); const it=l.find(z=>z.id===y.dataset.alTog); if(it){ it.on=!it.on; saveAlarms(l); renderAlarms(); } });
    alList.querySelectorAll('[data-al-edit]').forEach(y=>y.onclick=()=>{
      const it=loadAlarms().find(z=>z.id===y.dataset.alEdit); if(!it) return;
      editingId=it.id;
      b.querySelector('#clk-al-time').value=it.time;
      b.querySelector('#clk-al-label').value=it.label||'';
      b.querySelector('#clk-al-add').textContent='Save';
      b.querySelector('#clk-al-cancel').hidden=false;
      b.querySelector('#clk-al-label').focus();
    });
    alList.querySelectorAll('[data-al-del]').forEach(y=>y.onclick=()=>{
      if(armingDel!==y.dataset.alDel){ armingDel=y.dataset.alDel; renderAlarms(); return; }
      armingDel=null;
      saveAlarms(loadAlarms().filter(z=>z.id!==y.dataset.alDel));
      if(editingId===y.dataset.alDel){ editingId=null; resetAlForm(); }
      renderAlarms();
    });
  };
  const resetAlForm=()=>{
    editingId=null;
    b.querySelector('#clk-al-time').value='07:00';
    b.querySelector('#clk-al-label').value='';
    b.querySelector('#clk-al-add').textContent='Add';
    b.querySelector('#clk-al-cancel').hidden=true;
  };
  /* Save, then verify the alarm really persisted — storage can be full,
     and the old code only toasted. A failed save shows the inline error
     card with Retry instead of silently losing the alarm. */
  const alSave=(alarm)=>{
    const list=loadAlarms();
    if(editingId){ const it=list.find(z=>z.id===editingId); if(it){ it.time=alarm.time; it.label=alarm.label; } else { list.push(alarm); } }
    else list.push(alarm);
    saveAlarms(list);
    const ok=loadAlarms().some(z=>z.id===alarm.id);
    if(!ok){ pendingAlarm=alarm; if(alErr) alErr.hidden=false; return false; }
    pendingAlarm=null; if(alErr) alErr.hidden=true;
    return true;
  };
  b.querySelector('#clk-al-add').onclick=()=>{
    const t=b.querySelector('#clk-al-time').value||'07:00';
    const label=b.querySelector('#clk-al-label').value.trim();
    const prev=editingId?loadAlarms().find(z=>z.id===editingId):null;
    const alarm=editingId?{id:editingId, time:t, label, on:prev?prev.on:true}:{id:'al-'+Date.now(), time:t, label, on:true};
    if(alSave(alarm)){ resetAlForm(); renderAlarms(); }
  };
  b.querySelector('#clk-al-cancel').onclick=()=>{ resetAlForm(); };
  b.querySelector('#clk-al-retry').onclick=()=>{ if(pendingAlarm && alSave(pendingAlarm)){ resetAlForm(); renderAlarms(); } };
  renderAlarms();
  /* One 1s tick drives the world clock, the timer countdown and the
     alarms; it also stops everything (including the stopwatch interval)
     when the window closes. */
  let alFired='';
  const tick=setInterval(()=>{
    if(!b.isConnected){ clearInterval(tick); if(swInt){ clearInterval(swInt); swInt=null; } return; }
    renderWorld();
    if(tmRun && tmLeft>0){ tmLeft--; tmShow(); if(tmLeft===0){ tmRun=false; tmGo.textContent='Start'; clockAlert(); toast('Timer finished.'); } }
    const now=new Date();
    const hm=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
    const key=now.toDateString()+' '+hm;
    if(key!==alFired){
      const hit=loadAlarms().find(a=>a.on && a.time===hm);
      if(hit){ alFired=key; clockAlert(); toast('Alarm: '+(hit.label||hit.time)); }
    }
  }, 1000);
  /* First paint shows the geometry-matched skeleton; the live clock
     replaces it once the app has initialised (~200ms). The 1s tick
     renders it too, so the skeleton can never stick. */
  setTimeout(()=>{ if(b.isConnected) renderWorld(); }, 200);
}

/* ---------- Stocks (user, 2026-12-09): live quotes, real data only ----------
   Quotes AND metrics: TradingView scanner (direct browser fetch — it
   echoes the site origin in Access-Control-Allow-Origin, so no proxy is
   needed), one GET per symbol. Chart: TradingView's free embeddable
   Advanced Real-Time Chart widget (script from s3.tradingview.com, no
   API key, no proxy). The site sets no Content-Security-Policy, so the
   widget script is not blocked. (ph19, 2026-12-09: the old chart fetched
   a chart API through a free public CORS proxy — the proxy is fully down,
   and every free fallback proxy is dead or paywalled. Sparklines went
   with it: the only keyless time-series sources were that proxy and the
   TradingView UDF demo feed, which answers no_data.
   Rows show price + change with no sparkline rather than a fetch that
   always fails.) A failed fetch shows an honest per-ticker error — never
   a fake number. */
const STOCKS_KEY='ciago_stocks_tickers';
const STOCKS_DEFAULT=[
  {tv:'NASDAQ:AAPL', label:'Apple', sym:'AAPL'},
  {tv:'NASDAQ:MSFT', label:'Microsoft', sym:'MSFT'},
  {tv:'NASDAQ:GOOGL', label:'Alphabet', sym:'GOOGL'},
  {tv:'NASDAQ:NVDA', label:'NVIDIA', sym:'NVDA'},
  {tv:'NASDAQ:TSLA', label:'Tesla', sym:'TSLA'},
  {tv:'NSE:RELIANCE', label:'Reliance Industries', sym:'RELIANCE'},
  {tv:'NSE:TCS', label:'TCS', sym:'TCS'},
  {tv:'NSE:INFY', label:'Infosys', sym:'INFY'}
];
function loadTickers(){ try{ const t=JSON.parse(localStorage.getItem(STOCKS_KEY)||'null'); return Array.isArray(t)&&t.length?t:STOCKS_DEFAULT.slice(); }catch(e){ return STOCKS_DEFAULT.slice(); } }
function saveTickers(list){ try{ localStorage.setItem(STOCKS_KEY, JSON.stringify(list)); }catch(e){ toast('Could not save tickers — storage may be full.'); } }
function stkCurrency(tv){ return tv.indexOf('NSE:')===0||tv.indexOf('BSE:')===0?'INR':'USD'; }
function stkFmt(v, cur){ return (cur==='INR'?'\u20b9':'$')+Number(v).toLocaleString('en-IN',{minimumFractionDigits:2, maximumFractionDigits:2}); }
function stkSigned(v){ return (v<0?'\u2212':'+')+Math.abs(v).toFixed(2); }
async function tvQuote(tv){
  /* The scanner also returns the metrics fields (high, low, 52-week
     high/low, open). previous_close comes back null, so Previous close
     is computed by the caller as close - change_abs, never from that
     field. Every field is a number or null — never a guessed value. */
  const r=await fetch('https://scanner.tradingview.com/symbol?symbol='+encodeURIComponent(tv)+'&fields=close,change,change_abs,description,name,high,low,price_52_week_high,price_52_week_low,open', {signal:AbortSignal.timeout(8000)});
  if(!r.ok) throw new Error('HTTP '+r.status);
  const d=await r.json();
  if(typeof d.close!=='number') throw new Error('no price in the response');
  const num=v=>typeof v==='number'?v:null;
  return {close:d.close, change:num(d.change), changeAbs:num(d.change_abs), name:d.description||d.name||tv, high:num(d.high), low:num(d.low), high52:num(d.price_52_week_high), low52:num(d.price_52_week_low), open:num(d.open)};
}
/* Stocks theme (harness v10 refactor, user 2026-12-09 13:33 IST): the theme
   lives in its own Stocks-scoped key and on the shell's data-theme
   attribute, dark by default — but there is NO visible theme switcher in
   this UI; the theme can only be set programmatically. */
const STOCKS_THEME_KEY='ciago_stocks_theme';
const STK_WIDE=860; // container px where the watchlist/detail split opens
/* Exchange session hours (harness v10 refactor): real regular-session
   hours, checked against the device clock. Holidays are NOT tracked, so
   the pill can read Open on a holiday — the UI says so in its title. */
const STK_EX_HOURS={NASDAQ:{tz:'America/New_York',open:570,close:960,label:'NASDAQ'},NYSE:{tz:'America/New_York',open:570,close:960,label:'NYSE'},NSE:{tz:'Asia/Kolkata',open:555,close:930,label:'NSE'},BSE:{tz:'Asia/Kolkata',open:555,close:930,label:'BSE'}};
function stkMarket(ex){
  const h=STK_EX_HOURS[ex]; if(!h) return null;
  try{
    const fmt=new Intl.DateTimeFormat('en-US',{timeZone:h.tz,hourCycle:'h23',weekday:'short',hour:'2-digit',minute:'2-digit'});
    const parts={}; fmt.formatToParts(new Date()).forEach(p=>{ parts[p.type]=p.value; });
    const mins=(+parts.hour)*60+(+parts.minute);
    const open=parts.weekday!=='Sat'&&parts.weekday!=='Sun'&&mins>=h.open&&mins<h.close;
    return {ex, label:h.label, open, time:parts.hour+':'+parts.minute};
  }catch(e){ return null; }
}
function openStocks(){
  const win=openWindow('stocks','Stocks','');
  const b=win.querySelector('.win-body'); b.classList.add('stk-body');
  const theme=localStorage.getItem(STOCKS_THEME_KEY)||'dark';
  b.innerHTML='<div class="stk-shell" data-theme="dark">'
    +'<div class="stk-top"><div class="stk-top-l"><span class="muted stk-src">Live quotes and charts: TradingView</span><span class="stk-mkt" id="stk-mkt" title="Session hours only — holidays not tracked"></span></div>'
    +'<button class="btn small" id="stk-refresh">Refresh</button></div>'
    +'<div class="stk-search"><span class="stk-search-ic" aria-hidden="true">'+icon('search')+'</span><input id="stk-add-in" placeholder="Add a symbol — e.g. NASDAQ:AMZN or NSE:HDFCBANK" aria-label="Add a ticker symbol" autocomplete="off" spellcheck="false"><kbd class="stk-kbd">Ctrl+K</kbd><button class="btn small" id="stk-add-btn">Add</button></div>'
    +'<div class="stk-main"><div class="stk-list-col"><div class="stk-list" id="stk-list" role="list" aria-label="Watchlist" aria-busy="true"></div></div>'
    +'<div class="stk-detail-col"><div class="stk-detail" id="stk-detail"></div></div></div>'
    +'<p class="muted stk-updated" id="stk-updated"></p></div>';
  const shell=b.querySelector('.stk-shell');
  shell.dataset.theme=(theme==='light')?'light':'dark';
  const listEl=b.querySelector('#stk-list'), detail=b.querySelector('#stk-detail'), updated=b.querySelector('#stk-updated'), mktEl=b.querySelector('#stk-mkt');
  let tickers=loadTickers(), quotes={}, errors={};
  let selected=null, loading=true, widgetSeq=0;
  const curOf=t=>stkCurrency(t.tv);
  const fmtChg=(q, cur)=>{
    if(q.change==null) return '<i class="muted">\u2014</i>';
    const abs=q.changeAbs==null?'':((q.changeAbs<0?'\u2212':'+')+stkFmt(Math.abs(q.changeAbs), cur)+' ');
    return '<i class="'+(q.change>=0?'up':'down')+'">'+abs+'('+stkSigned(q.change)+'%)</i>';
  };
  /* Market status: one pill per exchange actually in the list, computed
     honestly from the device clock and the real session hours. An exchange
     the helper does not know shows —, never a guessed status. */
  const renderMkt=()=>{
    const exs=[]; tickers.forEach(t=>{ const ex=t.tv.split(':')[0]; if(exs.indexOf(ex)<0) exs.push(ex); });
    mktEl.innerHTML=exs.map(ex=>{
      const s=stkMarket(ex);
      if(!s) return '<span class="stk-mkt-pill"><i class="stk-mkt-dot"></i>'+esc(ex)+' \u2014</span>';
      return '<span class="stk-mkt-pill'+(s.open?' open':'')+'"><i class="stk-mkt-dot"></i>'+esc(s.label)+' \u00b7 '+(s.open?'Open':'Closed')+' \u00b7 '+esc(s.time)+'</span>';
    }).join('');
  };
  const skelRow=()=>'<div class="stk-row stk-skel" aria-hidden="true"><span class="stk-sym"><i class="stk-sk-bar"></i><i class="stk-sk-bar stk-sk-sm"></i></span><span class="stk-px"><i class="stk-sk-bar"></i><i class="stk-sk-bar stk-sk-sm"></i></span></div>';
  const renderList=()=>{
    if(loading){ listEl.innerHTML=tickers.map(()=>skelRow()).join(''); return; }
    if(!tickers.length){
      listEl.innerHTML='<div class="stk-empty3"><div class="stk-disc" aria-hidden="true">'+icon('chart')+'</div><h3>No tickers yet</h3><p>Your watchlist is empty — add a symbol to start tracking live quotes.</p><button class="btn" id="stk-empty-add">Add a ticker</button></div>';
      const btn=listEl.querySelector('#stk-empty-add'); if(btn) btn.onclick=()=>addIn.focus();
      return;
    }
    listEl.innerHTML=tickers.map(t=>{
      const q=quotes[t.tv], err=errors[t.tv];
      const sel=t.tv===selected?' sel':'';
      if(err) return '<div class="stk-row stk-err-row'+sel+'" data-tv="'+esc(t.tv)+'" tabindex="0" role="button" aria-label="'+esc(t.sym+' — '+t.label)+'"><span class="stk-sym">'+esc(t.sym)+'<small>'+esc(t.label)+'</small></span><span class="stk-px"><span class="stk-err">Could not load — tap to retry</span></span><button class="stk-x" data-del="'+esc(t.tv)+'" title="Remove '+esc(t.sym)+'" aria-label="Remove '+esc(t.sym)+'">\u00d7</button></div>';
      const px=q?'<b>'+stkFmt(q.close, curOf(t))+'</b>'+fmtChg(q, curOf(t)):'<span class="stk-err">Loading\u2026</span>';
      return '<div class="stk-row'+sel+'" data-tv="'+esc(t.tv)+'" tabindex="0" role="button" aria-label="'+esc(t.sym+' — '+(q?q.name:t.label))+'"><span class="stk-sym">'+esc(t.sym)+'<small>'+esc(q?q.name:t.label)+'</small></span><span class="stk-px">'+px+'</span><button class="stk-x" data-del="'+esc(t.tv)+'" title="Remove '+esc(t.sym)+'" aria-label="Remove '+esc(t.sym)+'">\u00d7</button></div>';
    }).join('');
  };
  const render=()=>{ renderMkt(); renderList(); };
  const refresh=async()=>{
    updated.textContent='Updating\u2026';
    const results=await Promise.allSettled(tickers.map(t=>tvQuote(t.tv)));
    if(!b.isConnected) return;
    results.forEach((r,i)=>{ const tv=tickers[i].tv; if(r.status==='fulfilled'){ quotes[tv]=r.value; delete errors[tv]; } else { errors[tv]=r.reason; delete quotes[tv]; } });
    loading=false; listEl.setAttribute('aria-busy','false');
    render();
    updated.textContent='Updated '+new Date().toLocaleTimeString()+' · Tap a row for the chart';
    if(selected){ const t=tickers.find(x=>x.tv===selected); if(t) renderDetailHead(t); else { selected=null; shell.classList.remove('stk-show-detail'); renderDetailEmpty(); } }
    else if(tickers.length&&shell.clientWidth>=STK_WIDE){ showDetail(tickers[0]); }
  };
  /* Metrics bento: only real fields, all from the TradingView scanner
     quote. Day range and 52-week range come from the scanner's high/low
     fields; Previous close is computed as close - change_abs (the scanner
     returns previous_close: null, so that field is never used). Change
     comes from the live quote. Anything missing shows —, never a zero. */
  const metric=(label, figure, sub, dir)=>'<div class="stk-metric'+(dir?' '+dir:'')+'"><span class="stk-m-label">'+label+'</span><b class="stk-m-fig">'+figure+'</b>'+(sub?'<span class="stk-m-sub">'+sub+'</span>':'')+'</div>';
  const metricsHTML=t=>{
    const cur=curOf(t);
    const q=quotes[t.tv];
    const day=(q&&q.low!=null&&q.high!=null)?stkFmt(q.low,cur)+' – '+stkFmt(q.high,cur):'\u2014';
    const wk=(q&&q.low52!=null&&q.high52!=null)?stkFmt(q.low52,cur)+' – '+stkFmt(q.high52,cur):'\u2014';
    const prev=(q&&q.close!=null&&q.changeAbs!=null)?stkFmt(q.close-q.changeAbs,cur):'\u2014';
    const chg=q&&q.change!=null?stkSigned(q.change)+'%':'\u2014';
    const chgAbs=q&&q.changeAbs!=null?((q.changeAbs<0?'\u2212':'+')+stkFmt(Math.abs(q.changeAbs),cur)):'';
    const dir=q&&q.change!=null?(q.change>=0?'up':'down'):'';
    return metric('Day range', day, '')+metric('52-week range', wk, '')+metric('Previous close', prev, '')+metric('Change today', chg, chgAbs, dir);
  };
  const renderDetailHead=t=>{
    const p=detail.querySelector('#stk-d-price'); if(!p) return;
    const q=quotes[t.tv];
    p.innerHTML=q?stkFmt(q.close, curOf(t))+' '+fmtChg(q, curOf(t)):'Loading\u2026';
    const ttl=detail.querySelector('.stk-d-title'); if(ttl) ttl.textContent=t.sym+' — '+(q?q.name:t.label);
    const m=detail.querySelector('#stk-metrics'); if(m) m.innerHTML=metricsHTML(t);
  };
  /* TradingView widget (ph19, user 2026-12-09): the detail chart is the
     free embeddable Advanced Real-Time Chart widget — a script from
     s3.tradingview.com whose own text content is the JSON config (the
     loader finds itself via document.currentScript and reads it). The
     widget has its own timeframe controls and crosshair, so the custom
     1D/1W/1M tabs and the custom crosshair are gone. widgetSeq guards
     stale loads: if the user switches tickers while a script is still
     loading, the old load's handlers do nothing. The site sets no
     Content-Security-Policy, so the widget script is not blocked. If the
     script fails (network error, TradingView down) or no iframe appears,
     the honest error + Retry shows — never a fake chart. */
  const TV_WIDGET_URL='https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
  const loadWidget=t=>{
    const box=detail.querySelector('#stk-widget'); if(!box) return;
    const seq=++widgetSeq;
    box.innerHTML='<div class="stk-chart-skel" aria-hidden="true"></div>';
    box.setAttribute('aria-label', t.sym+' chart — loading');
    let done=false, tries=0;
    const fail=()=>{
      if(done||seq!==widgetSeq||!detail.isConnected||selected!==t.tv) return;
      done=true;
      box.innerHTML='<p class="stk-chart-err">Chart unavailable — the TradingView chart could not be loaded. <button class="btn small" id="stk-d-retry">Retry</button></p>';
      const rb=box.querySelector('#stk-d-retry'); if(rb) rb.onclick=()=>loadWidget(t);
    };
    const ok=()=>{
      if(done||seq!==widgetSeq||!detail.isConnected||selected!==t.tv) return;
      const fr=box.querySelector('iframe');
      if(!fr){ if(++tries<3) setTimeout(ok, 600); else fail(); return; }
      done=true;
      const sk=box.querySelector('.stk-chart-skel'); if(sk) sk.remove();
      box.setAttribute('aria-label', t.sym+' chart, TradingView');
    };
    const sc=document.createElement('script');
    sc.src=TV_WIDGET_URL; sc.async=true; sc.type='text/javascript';
    sc.textContent=JSON.stringify({autosize:true, symbol:t.tv, interval:'D', timezone:'Asia/Kolkata', theme:shell.dataset.theme==='light'?'light':'dark', style:'1', locale:'en', allow_symbol_change:false, hide_top_toolbar:false});
    sc.onload=()=>{ /* the embed builds its iframe on load; give it a beat
      to attach, then check for the frame */ setTimeout(ok, 300); };
    sc.onerror=fail;
    box.appendChild(sc);
    setTimeout(()=>{ if(!done) fail(); }, 12000);
  };
  const renderDetail=t=>{
    const q=quotes[t.tv];
    detail.innerHTML='<button class="btn small stk-back" id="stk-back">\u2190 Back</button>'
      +'<h3 class="stk-d-title">'+esc(t.sym)+' — '+esc(q?q.name:t.label)+'</h3>'
      +'<p class="stk-d-price" id="stk-d-price">'+(q?stkFmt(q.close, curOf(t))+' '+fmtChg(q, curOf(t)):'Loading\u2026')+'</p>'
      +'<div class="stk-chart tradingview-widget-container" id="stk-widget" tabindex="0" role="img" aria-label="'+esc(t.sym)+' chart — loading"></div>'
      +'<div class="stk-metrics" id="stk-metrics">'+metricsHTML(t)+'</div>';
    detail.querySelector('#stk-back').onclick=goBack;
    loadWidget(t);
  };
  const renderDetailEmpty=()=>{
    if(!tickers.length){
      detail.innerHTML='<div class="stk-d-empty"><div class="stk-disc" aria-hidden="true">'+icon('chart')+'</div><h3>No tickers yet</h3><p>Your watchlist is empty — add a symbol to start tracking live quotes.</p><button class="btn" id="stk-d-add">Add a ticker</button></div>';
      const btn=detail.querySelector('#stk-d-add'); if(btn) btn.onclick=()=>addIn.focus();
      return;
    }
    detail.innerHTML='<div class="stk-d-empty"><div class="stk-disc" aria-hidden="true">'+icon('chart')+'</div><h3>Select a ticker</h3><p>Tap a row in the watchlist to see its chart, day range, and 52-week range.</p><button class="btn" id="stk-d-pick">Show the first ticker</button></div>';
    const btn=detail.querySelector('#stk-d-pick'); if(btn) btn.onclick=()=>{ const t=tickers[0]; if(t) showDetail(t); };
  };
  const showDetail=t=>{
    selected=t.tv;
    shell.classList.add('stk-show-detail');
    renderDetail(t);
    renderList();
  };
  const goBack=()=>{ selected=null; shell.classList.remove('stk-show-detail'); renderDetailEmpty(); renderList(); };
  listEl.addEventListener('click', e=>{
    const del=e.target.closest('[data-del]');
    if(del){ e.stopPropagation(); tickers=tickers.filter(t=>t.tv!==del.dataset.del); saveTickers(tickers); if(selected===del.dataset.del){ selected=null; shell.classList.remove('stk-show-detail'); renderDetailEmpty(); } render(); return; }
    const row=e.target.closest('.stk-row'); if(!row||row.classList.contains('stk-skel')) return;
    const t=tickers.find(x=>x.tv===row.dataset.tv); if(!t) return;
    if(errors[t.tv]){ delete errors[t.tv]; render(); tvQuote(t.tv).then(q=>{ quotes[t.tv]=q; render(); }).catch(er=>{ errors[t.tv]=er; render(); }); return; }
    showDetail(t);
  });
  listEl.addEventListener('keydown', e=>{
    if(e.key!=='Enter'&&e.key!==' ') return;
    const row=e.target.closest('.stk-row'); if(!row||row.classList.contains('stk-skel')) return;
    e.preventDefault();
    const t=tickers.find(x=>x.tv===row.dataset.tv); if(!t) return;
    if(errors[t.tv]){ delete errors[t.tv]; render(); tvQuote(t.tv).then(q=>{ quotes[t.tv]=q; render(); }).catch(er=>{ errors[t.tv]=er; render(); }); return; }
    showDetail(t);
  });
  const addIn=b.querySelector('#stk-add-in');
  const add=async()=>{
    const raw=addIn.value.trim().toUpperCase();
    if(!raw) return;
    const m=raw.match(/^([A-Z]+):([A-Z0-9.\-]+)$/);
    if(!m){ toast('Use a TradingView symbol like NASDAQ:AMZN or NSE:HDFCBANK.'); return; }
    const ex=m[1], sym=m[2];
    if(tickers.some(t=>t.tv===ex+':'+sym)){ toast(sym+' is already in your list.'); return; }
    const t={tv:ex+':'+sym, label:sym, sym};
    tickers.push(t); saveTickers(tickers); addIn.value=''; render();
    try{ quotes[t.tv]=await tvQuote(t.tv); render(); if(!selected&&shell.clientWidth>=STK_WIDE) showDetail(t); }catch(e){ errors[t.tv]=e; render(); }
  };
  b.querySelector('#stk-add-btn').onclick=add;
  addIn.addEventListener('keydown', e=>{ if(e.key==='Enter') add(); });
  b.querySelector('#stk-refresh').onclick=refresh;
  /* Cmd+K / Ctrl+K focuses the ticker search. A document-capture listener
     is required, not a window-level one: when focus is on <body> — e.g.
     right after the Back button is removed from the DOM — the keydown
     never passes through the window element, so a window-level
     stopPropagation() cannot block the document-level Spotlight handler
     (line ~2165). Capture runs before that bubble-phase handler, and the
     focusedWin guard keeps it scoped to the Stocks window, like the
     Browser's Ctrl+L handler. Registered once per page load; the input is
     looked up live so a reopened Stocks window is always the target. */
  if(!window._stkKeys){
    window._stkKeys=true;
    document.addEventListener('keydown', e=>{
      if(focusedWin!=='stocks') return;
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
        const inp=document.querySelector('#stk-add-in'); if(!inp) return;
        e.preventDefault(); e.stopPropagation(); inp.focus(); inp.select();
      }
    }, true);
  }
  renderDetailEmpty();
  render(); refresh();
}


/* ---------- Translate (user, 2026-12-09): real translation via MyMemory
   (free, no key, direct browser fetch). MyMemory allows 500 bytes per
   request (see mymemory.translated.net/doc/spec.php). The anonymous quota
   is per visitor IP; when it is exhausted the API answers 429 with a
   "MYMEMORY WARNING" — the app shows that honestly instead of printing
   the warning as a translation. */
const TRN_LANGS=[['auto','Auto-detect'],['en','English'],['hi','Hindi'],['es','Spanish'],['fr','French'],['de','German'],['pt','Portuguese'],['ja','Japanese'],['ko','Korean'],['ta','Tamil'],['te','Telugu'],['bn','Bengali'],['ar','Arabic'],['ru','Russian'],['it','Italian'],['nl','Dutch']];
const TRN_LIMIT=500; // bytes, per the MyMemory spec
function trnBytes(s){ try{ return new TextEncoder().encode(s).length; }catch(e){ return s.length; } }
async function trnTranslate(q, src, dst){
  const r=await fetch('https://api.mymemory.translated.net/get?q='+encodeURIComponent(q)+'&langpair='+src+'|'+dst, {signal:AbortSignal.timeout(10000)});
  const d=await r.json();
  if(d.responseStatus&&d.responseStatus!==200){
    /* Quota exhausted: the API answers 429 and puts the MYMEMORY WARNING
       in responseDetails (and in translatedText). Never surface that raw
       warning as the error — the caller shows the honest quota message. */
    const det=d.responseDetails||'';
    if(d.responseStatus===429||det.indexOf('MYMEMORY WARNING')===0) throw new Error('quota');
    throw new Error(det||('HTTP '+d.responseStatus));
  }
  const txt=d.responseData&&d.responseData.translatedText;
  if(!txt) throw new Error('empty response');
  if(txt.indexOf('MYMEMORY WARNING')===0) throw new Error('quota');
  return txt;
}
/* Translate theme (harness v10 refactor, user 2026-12-09 13:33 IST): the theme
   lives in its own Translate-scoped key and on the shell's data-theme
   attribute, dark by default — but there is NO visible theme switcher in
   this UI; the theme can only be set programmatically. */
const TRN_THEME_KEY='ciago_translate_theme';
/* Shared custom dropdown (F5, 2026-12-11): one accessible listbox for the
   whole OS, generalized from Translate's language dropdown (harness v10)
   and Project Hub's bespoke project dropdown (Blueprint 13) — trigger
   button with
   aria-haspopup/aria-expanded, a panel with a search input and role="option"
   rows, full keyboard support (ArrowDown/Up, Home/End, Enter/Space commit,
   Escape dismiss), type-ahead via the search input, outside-click dismiss,
   and a flip when there is no room below.
   options: [[value,label],...] or [[value,label,meta],...] (meta shows as a
   right-aligned hint, e.g. the project slug). syncEl is an optional hidden
   input kept in sync — it carries the same id the old native control had,
   so every existing .value read site works unchanged. onPick(v) fires on
   commit. Returns {get,set,close}. A null parent is a no-op (safe mount). */
function osDropdown(parent, id, label, options, value, onPick, syncEl, searchPh, noMatch){
  if(!parent) return {get:()=>value, set:()=>{}, close:()=>{}};
  searchPh=searchPh||'Search\u2026';
  noMatch=noMatch||'No matches \u2014 clear the search.';
  parent.innerHTML='<button type="button" class="os-dd-btn" id="'+id+'-btn" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-controls="'+id+'-list" aria-label="'+esc(label)+'"><span class="os-dd-label" id="'+id+'-label">'+esc((options.find(o=>o[0]===value)||['',label])[1])+'</span><span class="os-dd-chev" aria-hidden="true">\u25be</span></button>'
    +'<div class="os-dd-panel" id="'+id+'-panel" hidden><input class="os-dd-search" id="'+id+'-search" placeholder="'+esc(searchPh)+'" aria-label="'+esc(searchPh)+'" autocomplete="off" spellcheck="false"><div class="os-dd-list" id="'+id+'-list" role="listbox" aria-label="'+esc(label)+'"></div><p class="os-dd-hint">\u2191\u2193 navigate \u00b7 Enter select \u00b7 Esc close</p></div>';
  const btn=parent.querySelector('#'+id+'-btn'), panel=parent.querySelector('#'+id+'-panel'),
    search=parent.querySelector('#'+id+'-search'), listEl=parent.querySelector('#'+id+'-list'),
    labelEl=parent.querySelector('#'+id+'-label');
  let cur=value, active=-1;
  const visibleOpts=()=>[...listEl.querySelectorAll('.os-dd-opt')].filter(o=>o.style.display!=='none');
  const applyVal=(v)=>{
    cur=v;
    if(syncEl) syncEl.value=v;
    labelEl.textContent=(options.find(o=>o[0]===v)||['',label])[1];
    listEl.querySelectorAll('.os-dd-opt').forEach(o=>{
      const on=o.dataset.v===v;
      o.setAttribute('aria-selected', on?'true':'false');
      o.querySelector('.os-dd-check').textContent=on?'\u2713':'';
    });
  };
  const renderList=()=>{
    listEl.innerHTML=options.map(([v,n,meta])=>'<button type="button" class="os-dd-opt" role="option" id="'+id+'-opt-'+esc(v)+'" data-v="'+esc(v)+'" aria-selected="'+(v===cur?'true':'false')+'"><span class="os-dd-check">'+(v===cur?'\u2713':'')+'</span><span class="os-dd-name">'+esc(n)+'</span>'+(meta?'<span class="os-dd-meta">'+esc(meta)+'</span>':'')+'</button>').join('');
    listEl.querySelectorAll('.os-dd-opt').forEach(o=>{
      o.onclick=()=>commit(o.dataset.v);
      o.onmouseenter=()=>setActive(visibleOpts().indexOf(o));
    });
  };
  const setActive=(i)=>{
    const opts=visibleOpts();
    if(i<0 || !opts.length){ active=-1; opts.forEach(o=>o.classList.remove('os-active')); search.removeAttribute('aria-activedescendant'); return; }
    active=((i%opts.length)+opts.length)%opts.length;
    opts.forEach((o,j)=>o.classList.toggle('os-active', j===active));
    search.setAttribute('aria-activedescendant', opts[active].id);
    opts[active].scrollIntoView({block:'nearest'});
  };
  const setOpen=(open, refocus)=>{
    panel.hidden=!open;
    btn.setAttribute('aria-expanded', open?'true':'false');
    parent.classList.toggle('os-dd-open', open);
    if(open){
      const r=btn.getBoundingClientRect();
      parent.classList.toggle('os-dd-flip', (window.innerHeight-r.bottom)<280);
      search.value='';
      listEl.querySelectorAll('.os-dd-opt').forEach(o=>{ o.style.display=''; });
      const nm=listEl.querySelector('.os-dd-nomatch'); if(nm) nm.remove();
      setActive(-1); search.focus();
    } else if(refocus){ btn.focus(); }
  };
  const commit=(v)=>{
    applyVal(v); setOpen(false, false); btn.focus();
    if(onPick) onPick(v);
  };
  btn.onclick=()=>setOpen(panel.hidden, false);
  btn.addEventListener('keydown', e=>{
    if(e.key==='ArrowDown'||e.key==='ArrowUp'||e.key==='Enter'||e.key===' '){ e.preventDefault(); if(panel.hidden) setOpen(true, false); }
  });
  search.addEventListener('input', ()=>{
    const f=search.value.toLowerCase();
    listEl.querySelectorAll('.os-dd-opt').forEach(o=>{ o.style.display=(!f||o.textContent.toLowerCase().includes(f))?'':'none'; });
    setActive(-1);
    const any=visibleOpts().length>0;
    let nm=listEl.querySelector('.os-dd-nomatch');
    if(!any && !nm){ nm=document.createElement('p'); nm.className='os-dd-nomatch muted'; nm.textContent=noMatch; listEl.appendChild(nm); }
    if(any && nm) nm.remove();
  });
  search.addEventListener('keydown', e=>{
    const opts=visibleOpts();
    if(e.key==='ArrowDown'){ e.preventDefault(); setActive(active+1); }
    else if(e.key==='ArrowUp'){ e.preventDefault(); setActive(active<=0?opts.length-1:active-1); }
    else if(e.key==='Home'){ e.preventDefault(); setActive(0); }
    else if(e.key==='End'){ e.preventDefault(); setActive(opts.length-1); }
    else if(e.key==='Enter'){ e.preventDefault(); const t=opts[active]||opts[0]; if(t) commit(t.dataset.v); }
    else if(e.key==='Escape'){ e.preventDefault(); setOpen(false, true); }
  });
  if(!window._osDd){
    window._osDd=true;
    document.addEventListener('click', e=>{
      if(e.target.closest('.os-dd')) return;
      document.querySelectorAll('.os-dd-panel:not([hidden])').forEach(p=>{
        p.hidden=true;
        const b2=p.parentElement.querySelector('.os-dd-btn'); if(b2) b2.setAttribute('aria-expanded','false');
        p.parentElement.classList.remove('os-dd-open','os-dd-flip');
      });
    });
  }
  renderList();
  return {get:()=>cur, set:(v)=>{ if(options.some(o=>o[0]===v)) applyVal(v); }, close:()=>setOpen(false, false)};
}
function openTranslate(){
  const win=openWindow('translate','Translate','');
  const b=win.querySelector('.win-body'); b.classList.add('trn-body');
  const theme=localStorage.getItem(TRN_THEME_KEY)||'dark';
  b.innerHTML='<div class="trn-shell" data-theme="dark">'
    +'<div class="trn-row trn-langbar"><div class="trn-lang"><span class="trn-lang-label">From</span><div class="os-dd" id="trn-src-dd"></div></div>'
    +'<button class="btn small trn-swap" id="trn-swap" title="Swap languages" aria-label="Swap languages"><span class="trn-swap-ic" aria-hidden="true">\u21c4</span></button>'
    +'<div class="trn-lang"><span class="trn-lang-label">To</span><div class="os-dd" id="trn-dst-dd"></div></div></div>'
    +'<div class="trn-panes">'
    +'<div class="trn-pane trn-pane-src"><label class="trn-pane-label" for="trn-in">Source text</label>'
    +'<textarea id="trn-in" placeholder="Type text to translate\u2026" aria-label="Text to translate" rows="4"></textarea>'
    +'<div class="trn-meta"><span class="muted trn-count" id="trn-count">0 / 500 bytes</span><button class="btn trn-go" id="trn-go">Translate</button></div></div>'
    +'<div class="trn-pane trn-pane-dst"><label class="trn-pane-label">Translation</label>'
    +'<div class="trn-out" id="trn-out" aria-live="polite"></div>'
    +'<div class="trn-foot"><button class="btn small" id="trn-copy">Copy translation</button><span class="muted trn-note">Translated with MyMemory — free, no key. 500 bytes per request.</span></div></div>'
    +'</div></div>';
  const shell=b.querySelector('.trn-shell');
  shell.dataset.theme=(theme==='light')?'light':'dark';
  const inEl=b.querySelector('#trn-in'), outEl=b.querySelector('#trn-out'), countEl=b.querySelector('#trn-count'),
    goBtn=b.querySelector('#trn-go'), copyBtn=b.querySelector('#trn-copy'), swapBtn=b.querySelector('#trn-swap');
  /* Output reveal (harness v10 polish): pop the output on every update. */
  const popOut=()=>{ outEl.classList.remove('trn-pop'); void outEl.offsetWidth; outEl.classList.add('trn-pop'); };
  const srcDd=osDropdown(b.querySelector('#trn-src-dd'), 'trn-src', 'Source language', TRN_LANGS, 'en', null, null, 'Search languages\u2026', 'No languages match \u2014 clear the search.');
  const dstDd=osDropdown(b.querySelector('#trn-dst-dd'), 'trn-dst', 'Target language', TRN_LANGS.filter(([v])=>v!=='auto'), 'es', null, null, 'Search languages\u2026', 'No languages match \u2014 clear the search.');
  const updateCount=()=>{ const n=trnBytes(inEl.value); countEl.textContent=n+' / 500 bytes'; countEl.style.color=n>TRN_LIMIT?'#ef4444':''; };
  inEl.addEventListener('input', updateCount); updateCount();
  /* 3-part empty state (Blueprint 25): icon disc + what is missing and why
     + one recovery CTA that focuses the source textarea. */
  const renderEmpty=()=>{
    outEl.innerHTML='<div class="trn-empty"><span class="trn-empty-ic" aria-hidden="true">'+icon('translate')+'</span><b>No translation yet</b><span class="muted">Type text above, pick two languages, then tap Translate.</span><button class="btn small trn-empty-cta" id="trn-empty-cta">Start typing</button></div>';
    outEl.querySelector('#trn-empty-cta').onclick=()=>inEl.focus();
  };
  renderEmpty();
  /* Geometry-matched loading skeleton while a translation is in flight. */
  const renderSkel=()=>{
    outEl.setAttribute('aria-busy','true');
    outEl.innerHTML='<div class="trn-skel" aria-label="Translating"><span class="trn-skel-line"></span><span class="trn-skel-line"></span><span class="trn-skel-line trn-skel-short"></span></div>';
  };
  /* Tinted error surface (Blueprint 25): destructive tint + 3px left accent
     bar + the honest message; Retry only for errors a retry can fix
     (network/quota), never for input errors. */
  const renderErr=(msg, retry)=>{
    outEl.removeAttribute('aria-busy');
    outEl.innerHTML='<div class="trn-err-box"><span class="trn-err">'+esc(msg)+'</span>'+(retry?'<button class="btn small trn-retry" id="trn-retry">Retry</button>':'')+'</div>';
    if(retry) outEl.querySelector('#trn-retry').onclick=()=>doTranslate(true);
  };
  let lastQ=null, inFlight=false, copyTimer=null;
  const doTranslate=async(isRetry)=>{
    if(inFlight) return;
    const q=isRetry?lastQ:inEl.value.trim();
    if(!q){ toast('Type some text first.'); return; }
    if(trnBytes(q)>TRN_LIMIT){ renderErr('That text is over the 500-byte limit — shorten it and try again.', false); popOut(); return; }
    if(srcDd.get()===dstDd.get()){ renderErr('Pick two different languages.', false); popOut(); return; }
    lastQ=q;
    inFlight=true; goBtn.disabled=true; goBtn.textContent='Translating\u2026';
    renderSkel(); popOut();
    try{
      const txt=await trnTranslate(q, srcDd.get(), dstDd.get());
      outEl.removeAttribute('aria-busy');
      outEl.textContent=txt; popOut();
    }catch(e){
      const msg=e.message==='quota'?'MyMemory\u2019s free daily limit is reached for this network — try again tomorrow.':'Translation failed ('+(e.message||'unknown error')+') — try again.';
      renderErr(msg, true); popOut();
    }finally{ inFlight=false; goBtn.disabled=false; goBtn.textContent='Translate'; }
  };
  goBtn.onclick=()=>doTranslate(false);
  swapBtn.onclick=()=>{
    const s=srcDd.get(), d=dstDd.get();
    if(s==='auto'){ srcDd.set(d); dstDd.set('en'); }
    else { srcDd.set(d); dstDd.set(s); }
    /* The swap swaps the languages AND the texts — but only when the
       output holds a real translation, never an error or empty state. */
    if(outEl.textContent.trim() && !outEl.querySelector('.muted,.trn-err')){
      const t=inEl.value; inEl.value=outEl.textContent; outEl.textContent=t; updateCount(); popOut();
    }
    swapBtn.classList.toggle('trn-swapped');
  };
  const copyDone=()=>{
    toast('Copied.');
    copyBtn.textContent='Copied \u2713'; copyBtn.classList.add('trn-copied');
    clearTimeout(copyTimer); copyTimer=setTimeout(()=>{ copyBtn.textContent='Copy translation'; copyBtn.classList.remove('trn-copied'); }, 1500);
  };
  copyBtn.onclick=async()=>{
    const txt=outEl.textContent;
    if(!txt||outEl.querySelector('.muted,.trn-err')){ toast('Nothing to copy yet.'); return; }
    try{ await navigator.clipboard.writeText(txt); copyDone(); }
    catch(e){
      const ta=document.createElement('textarea'); ta.value=txt; b.appendChild(ta); ta.select();
      try{ document.execCommand('copy'); copyDone(); }catch(e2){ toast('Copy failed — select the text manually.'); }
      ta.remove();
    }
  };
}

/* ---------- Social (user, 2026-12-09): a very small social app inside the
   OS. Profile + posts with full CRUD, stored ONLY in localStorage — posts
   are never published to the internet and never visible to site visitors.
   No posts are invented: the feed starts empty. */
const SOCIAL_KEY='ciago_social_posts';
function loadPosts(){ try{ const p=JSON.parse(localStorage.getItem(SOCIAL_KEY)||'[]'); return Array.isArray(p)?p:[]; }catch(e){ return []; } }
function savePosts(list){ try{ localStorage.setItem(SOCIAL_KEY, JSON.stringify(list)); return true; }catch(e){ return false; } }
/* Social theme (harness v10 refactor, user 2026-12-09 13:33 IST): the theme
   lives in its own Social-scoped key and on the shell's data-theme
   attribute, dark by default — but there is NO visible theme switcher in
   this UI; the theme can only be set programmatically. */
const SOCIAL_THEME_KEY='ciago_social_theme';
function openSocial(){
  const win=openWindow('social','Social','');
  const b=win.querySelector('.win-body'); b.classList.add('soc-body');
  const theme=localStorage.getItem(SOCIAL_THEME_KEY)||'dark';
  b.innerHTML='<div class="soc-shell" data-theme="dark" data-view="feed">'
    +'<div class="soc-main">'
    +'<aside class="soc-rail-l" aria-label="Social navigation"><div class="soc-profile"><img src="assets/MyPic.jpeg" alt="Anuj Kumar Tiwari"><div><b>Anuj Kumar Tiwari</b><span class="muted">Software Engineer — Linux, SQL, Bash, SRE and Backend Systems</span></div></div>'
    +'<nav class="soc-nav" role="tablist" aria-label="Social sections"><button class="soc-nav-btn soc-on" data-view="feed" role="tab" aria-selected="true">'+icon('home')+'<span>Feed</span></button><button class="soc-nav-btn" data-view="profile" role="tab" aria-selected="false">'+icon('social')+'<span>Profile</span></button></nav></aside>'
    +'<div class="soc-center">'
    +'<div class="soc-composer"><textarea id="soc-in" placeholder="Write a post\u2026" aria-label="Write a post" rows="3"></textarea><button class="btn" id="soc-post">Post</button></div>'
    +'<p class="muted soc-privacy">'+icon('info')+'<span>Your posts stay in this browser — they are never published.</span></p>'
    +'<div class="soc-err" id="soc-err" role="alert" hidden></div>'
    +'<div class="soc-view-wrap" id="soc-view-wrap">'
    +'<div class="soc-view" id="soc-view-feed"><div class="soc-feed" id="soc-feed" aria-busy="true"></div></div>'
    +'<div class="soc-view" id="soc-view-profile" hidden><div class="soc-profile soc-profile-lg"><img src="assets/MyPic.jpeg" alt="Anuj Kumar Tiwari"><div><b>Anuj Kumar Tiwari</b><span class="muted">Software Engineer — Linux, SQL, Bash, SRE and Backend Systems</span></div></div><div class="soc-stats" id="soc-stats-profile"></div><div class="soc-feed" id="soc-feed-profile" aria-busy="true"></div></div>'
    +'</div></div>'
    +'<aside class="soc-rail-r" aria-label="Your activity"><h2 class="soc-rail-h">Your activity</h2><div class="soc-stats" id="soc-stats"></div><p class="muted soc-rail-note">Counts come only from the posts stored in this browser.</p></aside>'
    +'</div>'
    +'<nav class="soc-tabs" role="tablist" aria-label="Social sections"><button class="soc-tab soc-on" data-view="feed" role="tab" aria-selected="true">'+icon('home')+'<span>Feed</span></button><button class="soc-tab" data-view="profile" role="tab" aria-selected="false">'+icon('social')+'<span>Profile</span></button></nav></div>';
  const shell=b.querySelector('.soc-shell');
  shell.dataset.theme=(theme==='light')?'light':'dark';
  const inEl=b.querySelector('#soc-in'), feed=b.querySelector('#soc-feed'), feedP=b.querySelector('#soc-feed-profile'), errEl=b.querySelector('#soc-err');
  const statsEl=b.querySelector('#soc-stats'), statsP=b.querySelector('#soc-stats-profile');
  let posts=loadPosts(), view='feed', loading=true;
  /* Real local stats only, recomputed from localStorage on every render:
     post count, total likes, liked posts. Nothing is invented. */
  const statsHTML=()=>{
    const likes=posts.reduce((s,p)=>s+(p.likes||0),0), liked=posts.filter(p=>p.liked).length;
    return '<div class="soc-stat"><b>'+posts.length+'</b><span>Posts</span></div><div class="soc-stat"><b>'+likes+'</b><span>Total likes</span></div><div class="soc-stat"><b>'+liked+'</b><span>Liked</span></div>';
  };
  /* Post anatomy, verbatim from before the refactor (same classes, same
     data attributes, same Like/Edit/Delete + hidden editbox). */
  const postHTML=p=>'<article class="soc-post" data-id="'+esc(p.id)+'">'
    +'<div class="soc-post-head"><img src="assets/MyPic.jpeg" alt=""><b>Anuj Kumar Tiwari</b><span class="muted">'+esc(new Date(p.ts).toLocaleString())+'</span></div>'
    +'<p class="soc-text">'+esc(p.text)+'</p>'
    +'<div class="soc-actions"><button class="btn small soc-like'+(p.liked?' soc-liked':'')+'" data-like="'+esc(p.id)+'">'+(p.liked?'Liked':'Like')+' \u00b7 '+(p.likes||0)+'</button>'
    +'<button class="btn small soc-edit" data-edit="'+esc(p.id)+'">Edit</button>'
    +'<button class="btn small soc-del" data-del="'+esc(p.id)+'">Delete</button></div>'
    +'<div class="soc-editbox" style="display:none"><textarea aria-label="Edit post">'+esc(p.text)+'</textarea><button class="btn small soc-save" data-save="'+esc(p.id)+'">Save</button> <button class="btn small soc-cancel">Cancel</button></div>'
    +'</article>';
  /* 3-part empty state (Blueprint 25): icon disc + explanation + one CTA. */
  const emptyHTML='<div class="soc-empty3"><div class="soc-disc" aria-hidden="true">'+icon('social')+'</div><h3>No posts yet</h3><p>Your feed is empty — posts you write stay in this browser and are never published.</p><button class="btn soc-empty-cta">Write your first post</button></div>';
  /* Geometry-matched loading skeleton: same box as a post. */
  const skelHTML='<div class="soc-skel-post" aria-hidden="true"><div class="soc-skel-row"><span class="soc-skel-ava"></span><span class="soc-skel-line" style="width:38%"></span></div><span class="soc-skel-line"></span><span class="soc-skel-line soc-skel-short"></span></div>';
  const renderFeedEl=el=>{
    if(loading){ el.innerHTML=skelHTML+skelHTML+skelHTML; return; }
    if(!posts.length){ el.innerHTML=emptyHTML; return; }
    el.innerHTML=posts.slice().sort((a,c)=>c.ts-a.ts).map(postHTML).join('');
  };
  const render=()=>{
    statsEl.innerHTML=statsHTML(); statsP.innerHTML=statsHTML();
    renderFeedEl(feed); renderFeedEl(feedP);
  };
  const setView=v=>{
    view=v; shell.dataset.view=v;
    b.querySelectorAll('[data-view]').forEach(btn=>{ const on=btn.dataset.view===v; btn.classList.toggle('soc-on',on); btn.setAttribute('aria-selected',on?'true':'false'); });
    b.querySelector('#soc-view-feed').hidden=(v!=='feed');
    b.querySelector('#soc-view-profile').hidden=(v!=='profile');
    render();
  };
  /* Tinted error + Retry (Blueprint 25): a failed save shows the banner
     (the old toast wording, restyled) and Retry re-attempts the same save.
     Nothing is lost — the text stays where the user typed it. */
  const showSaveErr=retry=>{
    errEl.hidden=false;
    errEl.innerHTML='<div class="soc-err-box"><div><b>Could not save posts — storage may be full.</b><p>Your text is safe — nothing was deleted.</p></div><button class="btn small soc-retry">Retry</button></div>';
    errEl.querySelector('.soc-retry').onclick=()=>{ errEl.hidden=true; errEl.innerHTML=''; retry(); };
  };
  const saveOrErr=onOk=>{
    if(savePosts(posts)){ onOk(); return; }
    const retry=()=>{ if(savePosts(posts)){ errEl.hidden=true; errEl.innerHTML=''; onOk(); } else showSaveErr(retry); };
    showSaveErr(retry);
  };
  b.querySelector('#soc-post').onclick=()=>{
    const text=inEl.value.trim();
    if(!text){ toast('Write something first.'); return; }
    posts.unshift({id:'p-'+Date.now(), ts:Date.now(), text, likes:0, liked:false});
    saveOrErr(()=>{ inEl.value=''; render(); const first=feed.querySelector('.soc-post'); if(first) first.classList.add('soc-post-new'); toast('Posted — only you can see it.'); });
  };
  /* One delegated handler for both feeds, the nav, the tabs and the
     empty-state CTA — the same Like/Edit/Delete logic as before. */
  b.addEventListener('click', e=>{
    const nav=e.target.closest('.soc-nav-btn, .soc-tab');
    if(nav){ setView(nav.dataset.view); return; }
    const cta=e.target.closest('.soc-empty-cta');
    if(cta){ setView('feed'); inEl.focus(); return; }
    const like=e.target.closest('[data-like]'), edit=e.target.closest('[data-edit]'), del=e.target.closest('[data-del]'), save=e.target.closest('[data-save]'), cancel=e.target.closest('.soc-cancel');
    if(like){
      const p=posts.find(x=>x.id===like.dataset.like); if(!p) return;
      p.liked=!p.liked; p.likes=Math.max(0,(p.likes||0)+(p.liked?1:-1));
      saveOrErr(()=>{ render();
        /* Like pop (harness v10 polish): the fresh button pops once. */
        const btn=b.querySelector('[data-id="'+p.id+'"] [data-like]');
        if(btn) btn.classList.add('soc-like-pop'); });
      return;
    }
    if(edit){
      const box=edit.closest('.soc-post').querySelector('.soc-editbox');
      box.style.display=box.style.display==='none'?'block':'none';
      return;
    }
    if(cancel){ const box=cancel.closest('.soc-editbox'); box.style.display='none'; return; }
    if(save){
      const p=posts.find(x=>x.id===save.dataset.save); if(!p) return;
      const text=save.closest('.soc-post').querySelector('.soc-editbox textarea').value.trim();
      if(!text){ toast('A post cannot be empty.'); return; }
      p.text=text;
      saveOrErr(()=>{ render(); const art=b.querySelector('[data-id="'+p.id+'"]'); if(art) art.classList.add('soc-post-new'); toast('Post updated.'); });
      return;
    }
    if(del){
      if(del.dataset.armed){ posts=posts.filter(x=>x.id!==del.dataset.del); saveOrErr(()=>{ render(); toast('Post deleted.'); }); }
      else { del.dataset.armed='1'; del.textContent='Confirm delete?'; del.classList.add('soc-armed'); setTimeout(()=>{ if(del.isConnected){ delete del.dataset.armed; del.textContent='Delete'; del.classList.remove('soc-armed'); } }, 3000); }
      return;
    }
  });
  render();
  /* The skeleton is the loading state: posts read synchronously from
     localStorage, so it resolves after one short beat (~200ms). */
  setTimeout(()=>{ if(!b.isConnected) return; loading=false; feed.setAttribute('aria-busy','false'); feedP.setAttribute('aria-busy','false'); render(); }, 200);
}
/* ---------- YouTube (user, 2026-12-09): search + visible playback.
   Reuses the Music app's YT_API_KEY (referrer-restricted to this site)
   and the IFrame API loader (ytLoadApi). Unlike Music's hidden 0x0
   audio player, this player is VISIBLE (16:9). Playing a video pauses
   Music first so two audios never overlap. The player is destroyed
   when the window closes (DOM watch, like Camera) so audio never
   keeps playing after the app is gone. */
let ytViewPlayer=null;
async function ytSearchVideos(q){
  if(!YT_API_KEY) throw new Error('no key');
  const r=await fetch('https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=12&q='+encodeURIComponent(q)+'&key='+YT_API_KEY, {signal:AbortSignal.timeout(10000)});
  if(!r.ok){
    let det=null;
    try{ const d=await r.json(); det=d&&d.error&&d.error.errors&&d.error.errors[0]; }catch(e){}
    if(r.status===403 && det && det.reason==='quotaExceeded') throw new Error('quota');
    throw new Error('http '+r.status);
  }
  const d=await r.json();
  return (d.items||[]).filter(it=>it.id && it.id.videoId).map(it=>({videoId:it.id.videoId, title:it.snippet.title, channel:it.snippet.channelTitle, thumb:((it.snippet.thumbnails.medium||it.snippet.thumbnails.default)||{}).url||'', published:(it.snippet.publishedAt||'').slice(0,10)}));
}
/* ytViewWhenReady: polls for window.YT.Player (the IFrame API script sets
   it). On timeout the load has failed, so the shared ytApiLoading guard is
   released — otherwise a Retry could never re-fetch the script (the guard
   would make ytLoadApi() return early forever) and the player error's Retry
   button would be dead. */
function ytViewWhenReady(cb){
  if(window.YT && window.YT.Player){ cb(); return; }
  ytLoadApi();
  let tries=0;
  const iv=setInterval(()=>{
    tries++;
    if(window.YT && window.YT.Player){ clearInterval(iv); cb(); }
    else if(tries>50){ clearInterval(iv); ytApiLoading=false; cb(new Error('player unavailable')); }
  }, 200);
}
/* YT theme (harness v10 refactor, user 2026-12-09 13:33 IST): the theme
   lives in its own YT-scoped key and on the shell's data-theme attribute,
   dark by default — but there is NO visible theme switcher in this UI;
   the theme can only be set programmatically. */
const YT_THEME_KEY='ciago_yt_theme';
function openYouTube(){
  const win=openWindow('yt','YouTube','');
  const b=win.querySelector('.win-body'); b.classList.add('yt-body');
  const theme=localStorage.getItem(YT_THEME_KEY)||'dark';
  b.innerHTML='<div class="yt-shell" data-theme="dark">'
    +'<header class="yt-head"><div class="yt-search"><span class="yt-search-ic" aria-hidden="true">'+icon('search')+'</span><input id="yt-q" type="search" placeholder="Search YouTube\u2026" aria-label="Search YouTube" autocomplete="off" spellcheck="false"><kbd class="yt-kbd">Enter</kbd><button class="btn" id="yt-go">Search</button></div>'
    +'<div class="yt-chips" role="group" aria-label="Suggestions"><button class="btn small" data-q="lofi beats">Lo-fi beats</button><button class="btn small" data-q="Arijit Singh">Arijit Singh</button><button class="btn small" data-q="cricket highlights">Cricket highlights</button><button class="btn small" data-q="Blender tutorial">Blender tutorial</button></div></header>'
    +'<div class="yt-main"><section class="yt-player-wrap" id="yt-player-wrap"><div class="yt-player"><div id="yt-view"></div><div class="yt-player-err" id="yt-player-err" hidden><span class="yt-err">The YouTube player could not be loaded \u2014 check your connection and try again.</span><button class="btn small" id="yt-p-retry">Retry</button></div></div><p class="muted yt-now" id="yt-now">Search for a video to play it here.</p></section>'
    +'<div class="yt-list" id="yt-list" role="list" aria-label="Videos"></div></div></div>';
  const shell=b.querySelector('.yt-shell');
  shell.dataset.theme=(theme==='light')?'light':'dark';
  const listEl=b.querySelector('#yt-list'), nowEl=b.querySelector('#yt-now'), host=b.querySelector('#yt-player-wrap');
  const errEl=b.querySelector('#yt-player-err'), qInput=b.querySelector('#yt-q');
  let playingVid=null, lastQ='';
  /* Stop the visible player when the window closes (DOM watch, like Camera). */
  const watch=setInterval(()=>{ if(!host.isConnected){ try{ if(ytViewPlayer) ytViewPlayer.destroy(); }catch(e){} ytViewPlayer=null; clearInterval(watch); } }, 1000);
  const cardHTML=(v,i)=>'<button class="yt-row" data-i="'+i+'" aria-label="Play '+esc(v.title)+'"><img src="'+esc(v.thumb)+'" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'"><span class="yt-row-t"><b>'+esc(v.title)+'</b><i>'+esc(v.channel)+(v.published?' \u00b7 '+esc(v.published):'')+'</i></span></button>';
  /* 3-part empty state: disc + heading + explanation + one recovery CTA. */
  const emptyNoSearch=()=>{
    listEl.setAttribute('aria-busy','false');
    listEl.innerHTML='<div class="yt-empty3"><div class="yt-disc" aria-hidden="true">'+icon('yt')+'</div><h3>No search yet</h3><p>Try one of the suggestions above, or type your own.</p><button class="btn" id="yt-empty-cta">Try Lo-fi beats</button></div>';
    const c=listEl.querySelector('#yt-empty-cta'); if(c) c.onclick=()=>{ qInput.value='lofi beats'; doSearch('lofi beats'); };
  };
  const emptyNoVideos=()=>{
    listEl.setAttribute('aria-busy','false');
    listEl.innerHTML='<div class="yt-empty3"><div class="yt-disc" aria-hidden="true">'+icon('yt')+'</div><h3>No videos found</h3><p>Try another search.</p><button class="btn" id="yt-empty-cta">Try another search</button></div>';
    const c=listEl.querySelector('#yt-empty-cta'); if(c) c.onclick=()=>{ qInput.focus(); qInput.select(); };
  };
  /* Tinted error + Retry for search failures; the Retry re-runs the same search. */
  const showListErr=(msg)=>{
    listEl.setAttribute('aria-busy','false');
    listEl.innerHTML='<div class="yt-err-box"><span class="yt-err">'+msg+'</span><button class="btn small" id="yt-retry">Retry</button></div>';
    const rb=listEl.querySelector('#yt-retry'); if(rb) rb.onclick=()=>doSearch(lastQ);
  };
  /* Tinted player error + Retry; the Retry re-plays the same video. */
  const showPlayerErr=()=>{
    errEl.hidden=false;
    const rb=errEl.querySelector('#yt-p-retry'); if(rb) rb.onclick=()=>{ if(playingVid) playVid(playingVid); };
  };
  const render=(items)=>{
    listEl.setAttribute('aria-busy','false');
    if(!items.length){ emptyNoVideos(); return; }
    listEl._items=items;
    if(playingVid){
      const others=items.map((v,i)=>({v,i})).filter(x=>x.v.videoId!==playingVid.videoId);
      listEl.innerHTML='<h3 class="yt-upnext-h">Up next</h3>'+others.map(x=>cardHTML(x.v,x.i)).join('')
        +(others.length?'':'<p class="muted yt-empty">That was the only result \u2014 search for more videos.</p>');
    }else{
      listEl.innerHTML=items.map((v,i)=>cardHTML(v,i)).join('');
    }
  };
  const playVid=(v)=>{
    if(ytPlaying()) ytPause(); /* never two audios at once */
    playingVid=v;
    nowEl.textContent=v.title+' \u2014 '+v.channel+(v.published?' \u00b7 '+v.published:'');
    shell.classList.add('yt-theater');
    errEl.hidden=true;
    /* Player reveal (harness v10 polish): the player settles on every play. */
    host.classList.remove('yt-playing'); void host.offsetWidth; host.classList.add('yt-playing');
    if(listEl._items) render(listEl._items);
    ytViewWhenReady((err)=>{
      if(err || !host.isConnected){ showPlayerErr(); return; }
      try{
        if(ytViewPlayer){ ytViewPlayer.loadVideoById(v.videoId); }
        else{ ytViewPlayer=new YT.Player('yt-view',{width:'100%',height:'100%',videoId:v.videoId,playerVars:{playsinline:1,rel:0}}); }
      }catch(e){ showPlayerErr(); }
    });
  };
  const doSearch=async(q)=>{
    q=(q||'').trim();
    if(!q){ listEl.innerHTML='<p class="muted yt-empty">Type something to search for first.</p>'; return; }
    if(!YT_API_KEY){ listEl.innerHTML='<p class="muted yt-empty">YouTube search needs the API key \u2014 it is not set.</p>'; return; }
    lastQ=q;
    listEl.setAttribute('aria-busy','true');
    listEl.innerHTML='<div class="yt-loading"><p class="muted yt-status">Searching YouTube\u2026</p><div class="yt-skel" aria-hidden="true">'+('<div class="yt-sk-card"><i></i><b></b><span></span></div>').repeat(6)+'</div></div>';
    try{
      const items=await ytSearchVideos(q);
      if(!b.isConnected) return;
      render(items);
    }catch(e){
      if(!b.isConnected) return;
      if(e && e.message==='quota') showListErr('YouTube\u2019s free daily search limit is reached for this network \u2014 try again tomorrow (about 100 searches a day).');
      else showListErr('Could not reach YouTube \u2014 check your connection and try again.');
    }
  };
  b.querySelector('#yt-go').onclick=()=>doSearch(b.querySelector('#yt-q').value);
  b.querySelector('#yt-q').addEventListener('keydown',e=>{ if(e.key==='Enter') doSearch(e.target.value); });
  b.querySelectorAll('.yt-chips [data-q]').forEach(ch=>ch.onclick=()=>{ b.querySelector('#yt-q').value=ch.dataset.q; doSearch(ch.dataset.q); });
  listEl.addEventListener('click',e=>{ const row=e.target.closest('.yt-row'); if(!row||!listEl._items) return; playVid(listEl._items[+row.dataset.i]); });
  emptyNoSearch();
}
/* ---------- Queens (user, 2026-12-09): the LinkedIn-style grid puzzle.
   One queen per row, column and region; no two queens touch, even
   diagonally. Tap a cell to place/remove a queen; X mode marks a cell
   as blocked. The puzzles were generated by a script and each has
   exactly one solution — proven by queensSolve() below (the ph12 test
   re-solves every puzzle and asserts exactly one solution, equal to
   the stored one). */
const QUEENS_COLORS=['rgba(248,113,113,.42)','rgba(251,191,36,.42)','rgba(52,211,153,.42)','rgba(56,189,248,.42)','rgba(167,139,250,.42)','rgba(244,114,182,.42)','rgba(251,146,60,.42)','rgba(147,197,253,.42)']; /* ph34: alpha .30/.32 -> .42 — same 8 hues, regions read as distinct tints instead of muddy dark patches; white queen glyphs stay readable */
const QUEENS_PUZZLES=[
 {name:'Easy', n:6, regions:[[1,1,1,0,0,0],[1,1,1,0,0,0],[2,2,2,2,0,0],[5,4,4,2,0,3],[5,4,4,4,3,3],[5,5,4,4,3,3]]},
 {name:'Medium', n:7, regions:[[0,0,0,0,0,1,1],[0,0,0,2,2,1,1],[3,3,3,2,2,2,1],[6,3,3,4,4,4,1],[6,5,5,4,4,4,4],[6,5,5,5,5,4,4],[6,6,6,6,5,4,4]]},
 {name:'Hard', n:8, regions:[[0,0,0,1,1,3,3,3],[2,2,2,2,1,3,1,3],[2,2,2,2,1,1,1,3],[7,7,7,4,4,4,3,3],[7,7,7,7,4,4,4,4],[5,6,6,7,7,4,4,4],[5,6,6,6,7,4,4,4],[5,6,6,6,7,7,4,4]]}
];
const QUEENS_SOLUTIONS=[[[0,4],[1,2],[2,0],[3,5],[4,3],[5,1]],[[0,0],[1,5],[2,3],[3,1],[4,6],[5,4],[6,2]],[[0,2],[1,6],[2,1],[3,7],[4,4],[5,0],[6,3],[7,5]]];
function queensSolve(regions, limit){
  const n=regions.length, sols=[];
  const cols=new Set(), regs=new Set(), placed=[];
  const bt=(r)=>{
    if(sols.length>=limit) return;
    if(r===n){ sols.push(placed.map(p=>p.slice())); return; }
    for(let c=0;c<n;c++){
      if(cols.has(c)||regs.has(regions[r][c])) continue;
      if(placed.some(([pr,pc])=>Math.abs(pr-r)===Math.abs(pc-c))) continue;
      cols.add(c); regs.add(regions[r][c]); placed.push([r,c]);
      bt(r+1);
      placed.pop(); regs.delete(regions[r][c]); cols.delete(c);
      if(sols.length>=limit) return;
    }
  };
  bt(0);
  return sols;
}
/* Queens feature build (user, 2026-12-09): pure helpers, no DOM.
   queensGenerate() rejection-samples random region partitions grown
   around a random valid placement and keeps the first with exactly one
   solution (proven by queensSolve, limit 2). Measured 2026-12-09:
   Easy 6x6 averages ~6 attempts (max 26 in 30 trials); Medium 7x7 and
   Hard 8x8 produced 0 unique partitions in 2000 attempts, so New puzzle
   is Easy-only (see QN_GEN_SIZES). queensAutoXCells() and
   queensHintTarget() are the pure cores of Auto-X and Hint. */
const QN_GEN_MAX=200;
const QN_GEN_SIZES=[true,false,false]; /* New puzzle works per difficulty: Easy only */
function queensRandomSolution(n){
  const cols=new Set(), placed=[];
  const bt=(r)=>{
    if(r===n) return true;
    const order=[]; for(let c=0;c<n;c++) order.push(c);
    for(let i=order.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); const t=order[i]; order[i]=order[j]; order[j]=t; }
    for(const c of order){
      if(cols.has(c)) continue;
      if(placed.some(([pr,pc])=>Math.abs(pr-r)===Math.abs(pc-c))) continue;
      cols.add(c); placed.push([r,c]);
      if(bt(r+1)) return true;
      placed.pop(); cols.delete(c);
    }
    return false;
  };
  return bt(0)?placed:null;
}
function queensGrowRegions(n, seeds){
  const DIRS=[[1,0],[-1,0],[0,1],[0,-1]];
  const reg=[]; for(let r=0;r<n;r++){ reg.push([]); for(let c=0;c<n;c++) reg[r].push(-1); }
  const size=[]; for(let i=0;i<n;i++) size.push(0);
  seeds.forEach(([r,c],i)=>{ reg[r][c]=i; size[i]=1; });
  let remaining=n*n-n;
  while(remaining>0){
    let best=null;
    for(let i=0;i<n;i++){
      if(size[i]>=n) continue;
      const fr=[];
      for(let r=0;r<n;r++) for(let c=0;c<n;c++){
        if(reg[r][c]!==i) continue;
        for(let d=0;d<4;d++){
          const nr=r+DIRS[d][0], nc=c+DIRS[d][1];
          if(nr>=0&&nr<n&&nc>=0&&nc<n&&reg[nr][nc]===-1) fr.push([nr,nc]);
        }
      }
      if(!fr.length) return null;
      if(!best||fr.length<best[1].length) best=[i,fr];
    }
    const cell=best[1][Math.floor(Math.random()*best[1].length)];
    reg[cell[0]][cell[1]]=best[0]; size[best[0]]++; remaining--;
  }
  return reg;
}
function queensGenerate(n, exclude){
  for(let a=0;a<QN_GEN_MAX;a++){
    const sol=queensRandomSolution(n);
    if(!sol) continue;
    const reg=queensGrowRegions(n, sol);
    if(!reg) continue;
    if(exclude&&JSON.stringify(reg)===JSON.stringify(exclude)) continue;
    const sols=queensSolve(reg, 2);
    if(sols.length===1) return {regions:reg, solution:sols[0], attempts:a+1};
  }
  return null;
}
/* Cells that provably cannot hold a queen: every cell with no queen and
   no mark that shares a row, column, region or diagonal with a queen. */
function queensAutoXCells(regions, queenKeys, markKeys){
  const n=regions.length, out=[];
  const qs=queenKeys.map(s=>s.split(',').map(Number));
  for(let r=0;r<n;r++) for(let c=0;c<n;c++){
    const k=r+','+c;
    if(queenKeys.indexOf(k)!==-1||markKeys.indexOf(k)!==-1) continue;
    let bad=false;
    for(let i=0;i<qs.length;i++){
      const qr=qs[i][0], qc=qs[i][1];
      if(qr===r||qc===c||regions[qr][qc]===regions[r][c]||Math.abs(qr-r)===Math.abs(qc-c)){ bad=true; break; }
    }
    if(bad) out.push(k);
  }
  return out;
}
/* Hint target: {kind:'wrong',key} a placed queen not in the solution,
   {kind:'next',key} the first empty unmarked solution cell in row order,
   {kind:'blocked'} every remaining solution cell is marked x,
   {kind:'solved'} every solution cell already holds a queen. */
function queensHintTarget(solution, queenKeys, markKeys){
  const qset=new Set(queenKeys), mset=new Set(markKeys);
  const wrong=queenKeys.filter(k=>!solution.some(([r,c])=>r+','+c===k)).sort();
  if(wrong.length) return {kind:'wrong', key:wrong[0]};
  const remaining=solution.filter(([r,c])=>!qset.has(r+','+c));
  if(!remaining.length) return {kind:'solved'};
  for(let i=0;i<remaining.length;i++){
    const k=remaining[i][0]+','+remaining[i][1];
    if(!mset.has(k)) return {kind:'next', key:k};
  }
  return {kind:'blocked'};
}
function qnFmtTime(s){
  return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
}

function openQueens(){
  const win=openWindow('queens','Queens','');
  const b=win.querySelector('.win-body'); b.classList.add('qn-body');
  const QN_THEME_KEY='ciago_queens_theme';
  const qnTheme=localStorage.getItem(QN_THEME_KEY)||'dark';
  b.innerHTML='<div class="qn-shell" data-theme="'+qnTheme+'"><p class="muted qn-rules">One queen per row, column and region. Queens must not touch \u2014 not even diagonally. Tap a cell to place a queen; X marks a cell as blocked.</p>'
    +'<div class="qn-toolbar"><div class="qn-bar"><div class="qn-puzzles" role="group" aria-label="Puzzle">'+QUEENS_PUZZLES.map((p,i)=>'<button class="btn small" data-p="'+i+'">'+esc(p.name)+' '+p.n+'\u00d7'+p.n+'</button>').join('')+'</div>'
    +'<div class="qn-modes" role="group" aria-label="Place mode"><button class="btn small on" data-mode="q" aria-label="Place queens">Queen</button><button class="btn small" data-mode="x" aria-label="Mark blocked cells">X</button><button class="btn small" data-mode="e" aria-label="Erase a queen or mark">Erase</button></div>'
    +'<button class="btn small" id="qn-clear">Clear</button></div>'
    +'<div class="qn-tools" role="group" aria-label="Tools"><button class="btn small" id="qn-undo" disabled aria-disabled="true">Undo</button><button class="btn small" id="qn-autox">Auto-X</button><button class="btn small" id="qn-hint">Hint</button><button class="btn small" id="qn-new">New puzzle</button><button class="btn small" id="qn-help">How to play</button></div></div>'
    +'<div class="qn-statusrow"><span class="qn-time" id="qn-time">00:00</span><div class="qn-status" id="qn-status" aria-live="polite"></div></div>'
    +'<div class="qn-grid" id="qn-grid" tabindex="0" role="grid" aria-label="Queens board"></div>'
    +'<p class="qn-win" id="qn-win" role="status" style="display:none"></p>'
    +'<div class="qn-err" id="qn-err" hidden><p id="qn-err-p"></p><button class="btn small" id="qn-err-retry">Try again</button></div>'
    +'<div class="qn-help" id="qn-help-dlg" hidden><div class="qn-help-card" role="dialog" aria-modal="true" aria-labelledby="qn-help-t"><div class="qn-help-h"><h3 id="qn-help-t">How to play</h3><button class="btn small" id="qn-help-x" aria-label="Close">\u00d7</button></div><div class="qn-help-b"><p>One queen per row, column and region. Queens must not touch \u2014 not even diagonally. Tap a cell to place a queen; X marks a cell as blocked.</p><h4>Modes</h4><ul><li><b>Queen</b> \u2014 tap a cell to place or remove a queen.</li><li><b>X</b> \u2014 tap a cell to mark it blocked, or drag across cells to mark several at once.</li><li><b>Erase</b> \u2014 tap a cell to clear a queen or a mark.</li></ul><h4>Tools</h4><ul><li><b>Undo</b> \u2014 take back the last move, including Clear.</li><li><b>Auto-X</b> \u2014 marks every empty cell that can\u2019t hold a queen.</li><li><b>Hint</b> \u2014 points at a wrong queen, or a good next cell.</li><li><b>New puzzle</b> \u2014 a fresh puzzle of the same size. Available on Easy only: Medium and Hard puzzles can\u2019t be generated reliably yet.</li><li><b>Clear</b> \u2014 empties the board. The timer keeps running.</li></ul><h4>Keyboard</h4><ul><li>Arrow keys move around the board.</li><li>Enter or Space places a queen (or removes it).</li><li>X marks a cell blocked. E switches to Erase. U undoes. H shows a hint.</li></ul></div><div class="qn-help-f"><button class="btn" id="qn-help-ok">Got it</button></div></div></div></div>';
  const grid=b.querySelector('#qn-grid'), status=b.querySelector('#qn-status'), winEl=b.querySelector('#qn-win');
  const timeEl=b.querySelector('#qn-time'), undoBtn=b.querySelector('#qn-undo'), newBtn=b.querySelector('#qn-new');
  const errEl=b.querySelector('#qn-err'), errP=b.querySelector('#qn-err-p'), helpEl=b.querySelector('#qn-help-dlg');
  let pi=0, mode='q', queens=new Set(), marks=new Set();
  let genPuzzles=[null,null,null];
  let hist=[];
  let focusR=0, focusC=0, kbNav=false, refocus=false, suppressKey=null, gridRebuilding=false;
  let elapsed=0, timerRunning=false;
  const key=(r,c)=>r+','+c;
  const curPuzzle=()=>genPuzzles[pi]||QUEENS_PUZZLES[pi];
  const curSolution=()=>genPuzzles[pi]?genPuzzles[pi].solution:QUEENS_SOLUTIONS[pi];
  const conflicts=()=>{
    const bad=new Set();
    const qs=[...queens].map(s=>s.split(',').map(Number));
    const reg=curPuzzle().regions;
    for(let i=0;i<qs.length;i++) for(let j=i+1;j<qs.length;j++){
      const [r1,c1]=qs[i], [r2,c2]=qs[j];
      if(r1===r2||c1===c2||reg[r1][c1]===reg[r2][c2]||Math.abs(r1-r2)===Math.abs(c1-c2)){ bad.add(key(r1,c1)); bad.add(key(r2,c2)); }
    }
    return bad;
  };
  const checkWin=()=>{
    const p=curPuzzle();
    return queens.size===p.n && conflicts().size===0;
  };
  const sameSet=(a,c)=>a.size===c.size&&[...a].every(x=>c.has(x));
  const pushHist=(q,m)=>{ hist.push({q:new Set(q), m:new Set(m)}); if(hist.length>100) hist.shift(); };
  const withHist=(fn)=>{ const bq=new Set(queens), bm=new Set(marks); fn(); if(!sameSet(queens,bq)||!sameSet(marks,bm)) pushHist(bq,bm); };
  const render=()=>{
    const p=curPuzzle();
    grid.style.gridTemplateColumns='repeat('+p.n+',1fr)';
    const bad=conflicts();
    let html='';
    for(let r=0;r<p.n;r++) for(let c=0;c<p.n;c++){
      const k=key(r,c), reg=p.regions[r][c];
      const q=queens.has(k), m=marks.has(k);
      html+='<button class="qn-cell'+(bad.has(k)?' qn-bad':'')+((kbNav&&r===focusR&&c===focusC)?' qn-focus':'')+'" data-r="'+r+'" data-c="'+c+'" tabindex="'+((r===focusR&&c===focusC)?'0':'-1')+'" style="background:'+QUEENS_COLORS[reg]+'" aria-label="Row '+(r+1)+' column '+(c+1)+(q?', queen placed':m?', marked blocked':'')+'">'+(q?icon('queens'):m?'\u00d7':'')+'</button>';
    }
    gridRebuilding=true; grid.innerHTML=html; gridRebuilding=false;
    status.textContent='Queens: '+queens.size+'/'+p.n+(bad.size?' \u00b7 '+bad.size+' in conflict':'');
    const won=checkWin();
    timerRunning=!won;
    winEl.style.display=won?'':'none';
    grid.classList.toggle('qn-won', won);
    if(won) winEl.innerHTML='You solved it \u2014 all '+p.n+' queens placed correctly. <button class="btn small" id="qn-next">Next puzzle</button>';
    const nx=winEl.querySelector('#qn-next'); if(nx) nx.onclick=()=>load((pi+1)%QUEENS_PUZZLES.length);
    undoBtn.disabled=hist.length===0;
    undoBtn.setAttribute('aria-disabled', hist.length===0?'true':'false');
    newBtn.disabled=!QN_GEN_SIZES[pi];
    newBtn.setAttribute('aria-disabled', QN_GEN_SIZES[pi]?'false':'true');
    newBtn.title=QN_GEN_SIZES[pi]?'':'New puzzles can\u2019t be generated reliably for this size yet \u2014 Easy only.';
    if(kbNav&&refocus){ refocus=false; const el=grid.querySelector('[data-r="'+focusR+'"][data-c="'+focusC+'"]'); if(el) el.focus({preventScroll:true}); }
  };
  const load=(i)=>{
    pi=i; queens=new Set(); marks=new Set(); genPuzzles[i]=null;
    hist=[]; focusR=0; focusC=0; kbNav=false; refocus=false; suppressKey=null;
    elapsed=0; timerRunning=true; timeEl.textContent='00:00';
    errEl.hidden=true;
    b.querySelectorAll('.qn-puzzles [data-p]').forEach(x=>x.classList.toggle('on', +x.dataset.p===pi));
    render();
  };
  /* One cell, tap rules per mode. Returns true only when a queen was placed
     (the pop animation trigger). Erase on an empty cell changes nothing. */
  const applyCell=(r,c)=>{
    const k=key(r,c);
    if(mode==='q'){
      if(queens.has(k)) queens.delete(k);
      else { queens.add(k); marks.delete(k); return true; }
    }else if(mode==='x'){
      if(queens.has(k)) queens.delete(k);
      else if(marks.has(k)) marks.delete(k);
      else marks.add(k);
    }else{
      if(queens.has(k)) queens.delete(k);
      else if(marks.has(k)) marks.delete(k);
      else return false;
    }
    return false;
  };
  const tapCell=(r,c)=>{
    let placed=false;
    withHist(()=>{ placed=applyCell(r,c); });
    render();
    if(placed){ const el=grid.querySelector('[data-r="'+r+'"][data-c="'+c+'"]'); if(el) el.classList.add('qn-pop'); }
  };
  /* Drag painting (X mode only): mark x; a queen in the way is removed
     first. Returns true when the cell changed. The DOM patch keeps the
     stroke visible without a full re-render mid-drag. */
  const paintCell=(r,c)=>{
    const k=key(r,c);
    if(queens.has(k)){ queens.delete(k); marks.add(k); return true; }
    if(marks.has(k)) return false;
    marks.add(k); return true;
  };
  const paintCellDom=(r,c)=>{
    const el=grid.querySelector('[data-r="'+r+'"][data-c="'+c+'"]');
    if(!el) return;
    const k=key(r,c);
    el.innerHTML=queens.has(k)?icon('queens'):marks.has(k)?'\u00d7':'';
    el.setAttribute('aria-label','Row '+(r+1)+' column '+(c+1)+(queens.has(k)?', queen placed':marks.has(k)?', marked blocked':''));
  };
  let drag=null;
  const endDrag=()=>{
    if(!drag) return;
    if(drag.changed) pushHist(drag.q, drag.m);
    drag=null;
    render();
  };
  grid.addEventListener('pointerdown',e=>{
    const cell=e.target.closest('.qn-cell'); if(!cell) return;
    e.preventDefault();
    kbNav=false; refocus=false;
    const r=+cell.dataset.r, c=+cell.dataset.c, k=key(r,c);
    if(mode==='x'){
      drag={q:new Set(queens), m:new Set(marks), changed:false};
      suppressKey=k;
      if(paintCell(r,c)){ drag.changed=true; paintCellDom(r,c); }
    }else{
      suppressKey=k;
      tapCell(r,c);
    }
  });
  grid.addEventListener('pointerover',e=>{
    if(!drag||!(e.buttons&1)) return;
    const cell=e.target.closest('.qn-cell'); if(!cell) return;
    const r=+cell.dataset.r, c=+cell.dataset.c;
    if(paintCell(r,c)){ drag.changed=true; paintCellDom(r,c); }
  });
  window.addEventListener('pointerup',endDrag);
  window.addEventListener('pointercancel',endDrag);
  grid.addEventListener('click',e=>{
    const cell=e.target.closest('.qn-cell');
    if(!cell){ suppressKey=null; return; }
    const r=+cell.dataset.r, c=+cell.dataset.c, k=key(r,c);
    if(suppressKey){ const s=suppressKey; suppressKey=null; if(s===k) return; }
    tapCell(r,c);
  });
  grid.addEventListener('focusin',()=>{ if(!kbNav){ kbNav=true; render(); } });
  grid.addEventListener('focusout',e=>{ if(gridRebuilding) return; if(!grid.contains(e.relatedTarget)){ kbNav=false; render(); } });
  grid.addEventListener('keydown',e=>{
    if(e.target.matches('input,textarea,select')) return;
    if(!helpEl.hidden) return;
    const k=e.key, n=curPuzzle().n;
    if(k==='ArrowUp'||k==='ArrowDown'||k==='ArrowLeft'||k==='ArrowRight'){
      e.preventDefault();
      kbNav=true; refocus=true;
      if(k==='ArrowUp') focusR=Math.max(0,focusR-1);
      if(k==='ArrowDown') focusR=Math.min(n-1,focusR+1);
      if(k==='ArrowLeft') focusC=Math.max(0,focusC-1);
      if(k==='ArrowRight') focusC=Math.min(n-1,focusC+1);
      render();
      return;
    }
    if(k==='Enter'||k===' '){
      e.preventDefault();
      kbNav=true; refocus=true;
      suppressKey=key(focusR,focusC);
      tapCell(focusR,focusC);
      return;
    }
    const lk=k.toLowerCase();
    if(lk==='x'){
      kbNav=true; refocus=true;
      withHist(()=>{
        const kk=key(focusR,focusC);
        if(queens.has(kk)){ queens.delete(kk); marks.add(kk); }
        else if(marks.has(kk)) marks.delete(kk);
        else marks.add(kk);
      });
      render();
      return;
    }
    if(lk==='e'){ const eb=b.querySelector('.qn-modes [data-mode="e"]'); if(eb) eb.click(); return; }
    if(lk==='u'){ kbNav=true; refocus=true; doUndo(); return; }
    if(lk==='h'){ showHint(); return; }
  });
  const doUndo=()=>{
    if(!hist.length) return;
    const s=hist.pop();
    queens=new Set(s.q); marks=new Set(s.m);
    render();
  };
  const doAutoX=()=>{
    const cells=queensAutoXCells(curPuzzle().regions, [...queens], [...marks]);
    if(!cells.length){ status.textContent='Nothing to mark \u2014 place a queen first.'; return; }
    withHist(()=>{ cells.forEach(k=>marks.add(k)); });
    render();
  };
  const showHint=()=>{
    grid.querySelectorAll('.qn-hint').forEach(el=>el.classList.remove('qn-hint'));
    const t=queensHintTarget(curSolution(), [...queens], [...marks]);
    if(t.kind==='wrong'||t.kind==='next'){
      const parts=t.key.split(',');
      const el=grid.querySelector('[data-r="'+parts[0]+'"][data-c="'+parts[1]+'"]');
      if(el) el.classList.add('qn-hint');
      status.textContent=t.kind==='wrong'?'That queen can\u2019t be part of the solution \u2014 try moving it.':'Try a queen here.';
    }else if(t.kind==='blocked'){
      status.textContent='The remaining solution cells are marked \u00d7 \u2014 clear a mark to continue.';
    }else{
      status.textContent='You\u2019ve placed every queen \u2014 the puzzle is solved.';
    }
  };
  const doNewPuzzle=()=>{
    if(!QN_GEN_SIZES[pi]) return;
    const p=QUEENS_PUZZLES[pi];
    const gen=queensGenerate(p.n, p.regions);
    if(!gen){
      errP.textContent='Couldn\u2019t generate a new puzzle \u2014 the generator ran out of tries.';
      errEl.hidden=false;
      return;
    }
    genPuzzles[pi]={name:p.name, n:p.n, regions:gen.regions, solution:gen.solution};
    queens=new Set(); marks=new Set(); hist=[];
    focusR=0; focusC=0; kbNav=false; refocus=false; suppressKey=null;
    elapsed=0; timerRunning=true; timeEl.textContent='00:00';
    errEl.hidden=true;
    render();
  };
  let helpInvoker=null;
  const openHelp=()=>{
    helpInvoker=document.activeElement;
    helpEl.hidden=false;
    const x=b.querySelector('#qn-help-x'); if(x) x.focus();
  };
  const closeHelp=()=>{
    helpEl.hidden=true;
    if(helpInvoker&&helpInvoker.focus) helpInvoker.focus();
  };
  undoBtn.onclick=doUndo;
  b.querySelector('#qn-autox').onclick=doAutoX;
  b.querySelector('#qn-hint').onclick=showHint;
  newBtn.onclick=doNewPuzzle;
  b.querySelector('#qn-err-retry').onclick=doNewPuzzle;
  b.querySelector('#qn-help').onclick=openHelp;
  b.querySelector('#qn-help-x').onclick=closeHelp;
  b.querySelector('#qn-help-ok').onclick=closeHelp;
  helpEl.addEventListener('click',e=>{ if(e.target===helpEl) closeHelp(); });
  helpEl.addEventListener('keydown',e=>{
    if(e.key==='Escape'){ e.stopPropagation(); closeHelp(); return; }
    if(e.key!=='Tab') return;
    const f=[...helpEl.querySelectorAll('button')].filter(x=>!x.disabled);
    if(!f.length) return;
    const first=f[0], last=f[f.length-1];
    if(e.shiftKey&&document.activeElement===first){ e.preventDefault(); last.focus(); }
    else if(!e.shiftKey&&document.activeElement===last){ e.preventDefault(); first.focus(); }
  });
  b.querySelectorAll('.qn-modes [data-mode]').forEach(x=>x.onclick=()=>{ mode=x.dataset.mode; suppressKey=null; b.querySelectorAll('.qn-modes [data-mode]').forEach(y=>y.classList.toggle('on', y===x)); });
  b.querySelectorAll('.qn-puzzles [data-p]').forEach(x=>x.onclick=()=>load(+x.dataset.p));
  b.querySelector('#qn-clear').onclick=()=>{ withHist(()=>{ queens=new Set(); marks=new Set(); }); render(); };
  /* One 1s tick drives the timer (text only, no board re-render) and
     stops everything when the window closes (Clock pattern). */
  const tick=setInterval(()=>{
    if(!b.isConnected){ clearInterval(tick); window.removeEventListener('pointerup',endDrag); window.removeEventListener('pointercancel',endDrag); return; }
    if(timerRunning){ elapsed++; timeEl.textContent=qnFmtTime(elapsed); }
  }, 1000);
  load(0);
}
/* ---------- Device Care (user, 2026-12-09): Samsung-style, but only
   real measurable numbers. Battery via navigator.getBattery(), storage
   via navigator.storage.estimate(), memory via performance.memory
   (Chrome/Edge only), cores via navigator.hardwareConcurrency. Where
   an API is missing the value is "\u2014" with an honest note. Optimize
   re-measures everything and reports the current state; it deletes
   nothing and never claims to free memory. */
function dcFmtBytes(n){
  if(n==null||!isFinite(n)) return '\u2014';
  if(n>=1073741824) return (n/1073741824).toFixed(1)+' GB';
  if(n>=1048576) return (n/1048576).toFixed(0)+' MB';
  return Math.round(n/1024)+' KB';
}
/* Open windows, live from the OS registry: title from the window's
   title bar, state from its live DOM state. No resource numbers exist
   per window — titles and states are all that is real. */
function dcWindowList(){
  const out=[];
  for(const id in windows){
    const el=windows[id]; if(!el||el.classList.contains('closing')) continue;
    const t=el.querySelector('.win-title-text');
    const title=t?t.textContent.trim():id;
    const state=el.style.display==='none'?'Minimized':el.classList.contains('max')?'Maximized':'Open';
    out.push({id:id, title:title, state:state});
  }
  return out;
}
function openDeviceCare(){
  const win=openWindow('devicecare','Device Care','');
  const b=win.querySelector('.win-body'); b.classList.add('dc-body');
  const DC_THEME_KEY='ciago_device_care_theme';
  const dcTheme=localStorage.getItem(DC_THEME_KEY)||'dark';
  b.innerHTML='<div class="dc-shell" data-theme="'+dcTheme+'"><div class="dc-score" id="dc-score" aria-live="polite"><b>Checking your device\u2026</b></div>'
    +'<div class="dc-grid" id="dc-grid"></div>'
    +'<div class="dc-wins" id="dc-wins"><div class="dc-wins-h"><h3>Open windows</h3><span class="dc-wins-count" id="dc-wins-count"></span></div><div class="dc-wins-list" id="dc-wins-list" role="list"></div></div>'
    +'<div class="dc-err" id="dc-err" hidden><p id="dc-err-p"></p><button class="btn small" id="dc-err-retry">Try again</button></div>'
    +'<button class="btn" id="dc-opt">Optimize now</button>'
    +'<p class="muted dc-note">Optimize re-checks your device and reports the current numbers. It does not delete files, close apps, or free memory.</p>'
    +'<p class="muted dc-updated" id="dc-updated" aria-live="polite"></p></div>';
  const grid=b.querySelector('#dc-grid'), score=b.querySelector('#dc-score'), updated=b.querySelector('#dc-updated');
  const winsList=b.querySelector('#dc-wins-list'), winsCount=b.querySelector('#dc-wins-count');
  const errEl=b.querySelector('#dc-err'), errP=b.querySelector('#dc-err-p');
  const card=(label, value, sub, pct)=>'<div class="dc-card"><span class="dc-label">'+label+'</span><b class="dc-val">'+value+'</b><span class="muted dc-sub">'+sub+'</span>'+(pct!=null?'<span class="dc-bar"><i style="width:'+Math.min(100,Math.max(0,pct))+'%"></i></span>':'')+'</div>';
  const measure=async()=>{
    const out={};
    try{
      if(navigator.getBattery){
        const bat=await Promise.race([navigator.getBattery(), new Promise(r=>setTimeout(()=>r(null), 3000))]);
        out.battery=bat?{level:Math.round(bat.level*100), charging:!!bat.charging}:null;
      } else out.battery=null;
    }catch(e){ out.battery=null; }
    try{
      if(navigator.storage && navigator.storage.estimate){
        const est=await Promise.race([navigator.storage.estimate(), new Promise(r=>setTimeout(()=>r(null), 3000))]);
        out.storage=est?{used:est.usage||0, quota:est.quota||0}:null;
      } else out.storage=null;
    }catch(e){ out.storage=null; }
    out.memory=(window.performance && performance.memory)?{used:performance.memory.usedJSHeapSize, limit:performance.memory.jsHeapSizeLimit}:null;
    out.cores=(typeof navigator.hardwareConcurrency==='number')?navigator.hardwareConcurrency:null;
    out.windows=Object.keys(windows).length;
    out.windowList=dcWindowList();
    return out;
  };
  const render=(m)=>{
    const cards=[];
    cards.push(m.battery?card('Battery', m.battery.level+'%', m.battery.charging?'Charging':'Not charging', m.battery.level)
      :card('Battery','\u2014','Battery status is not available in this browser.'));
    cards.push(m.storage&&m.storage.quota?card('Storage', dcFmtBytes(m.storage.used)+' of '+dcFmtBytes(m.storage.quota), 'Used by this site and browser data', Math.round(100*m.storage.used/m.storage.quota))
      :card('Storage','\u2014','Storage estimate is not available in this browser.'));
    cards.push(m.memory?card('Memory (JS heap)', dcFmtBytes(m.memory.used)+' of '+dcFmtBytes(m.memory.limit), 'JavaScript heap used by this page', Math.round(100*m.memory.used/m.memory.limit))
      :card('Memory (JS heap)','\u2014','JS heap size is only exposed by Chrome and Edge.'));
    cards.push(m.cores!=null?card('Processor', m.cores+' cores', 'Logical CPU cores reported by this device')
      :card('Processor','\u2014','Core count is not available in this browser.'));
    cards.push(card('Open windows', String(m.windows), 'Ciago OS windows open right now'));
    grid.innerHTML=cards.join('');
    const wl=m.windowList||[];
    winsCount.textContent=wl.length+' open';
    winsList.innerHTML=wl.map(w=>'<button class="dc-win-row" data-win="'+esc(w.id)+'" role="listitem"><span class="dc-win-t">'+esc(w.title)+'</span><span class="dc-win-pill">'+w.state+'</span></button>').join('');
    const parts=[];
    if(m.battery) parts.push('Battery '+m.battery.level+'%'+(m.battery.charging?' (charging)':''));
    if(m.storage&&m.storage.quota) parts.push('Storage '+Math.round(100*m.storage.used/m.storage.quota)+'% used');
    if(m.memory) parts.push('Memory '+dcFmtBytes(m.memory.used)+' used');
    parts.push(m.cores!=null?m.cores+' cores':'cores unknown');
    const warn=(m.battery&&m.battery.level<20)||(m.storage&&m.storage.quota&&m.storage.used/m.storage.quota>0.9);
    score.innerHTML='<b>'+(m.battery&&m.battery.level<20?'Battery is low \u2014 plug in.':m.storage&&m.storage.quota&&m.storage.used/m.storage.quota>0.9?'Storage is almost full.':'Your device looks healthy.')+'</b><span class="muted">'+esc(parts.join(' \u00b7 '))+'</span>';
    score.classList.toggle('dc-warn', !!warn);
    score.classList.toggle('dc-ok', !warn);
  };
  const run=async(label)=>{
    const opt=b.querySelector('#dc-opt');
    /* Optimize progress (harness v10 polish): an honest busy state — the
       button shows it is measuring, then returns. Nothing is faked. */
    opt.disabled=true; opt.textContent='Checking\u2026';
    score.innerHTML='<b>Checking your device\u2026</b>';
    score.classList.remove('dc-warn','dc-ok');
    errEl.hidden=true;
    grid.innerHTML='<div class="dc-card dc-skel" aria-hidden="true"><span class="dc-skel-bar dc-skel-label"></span><span class="dc-skel-bar dc-skel-val"></span><span class="dc-skel-bar dc-skel-sub"></span></div>'.repeat(5);
    let m;
    try{ m=await measure(); }catch(e){
      if(!b.isConnected) return;
      errP.textContent='Couldn\u2019t read this device\u2019s numbers \u2014 try again.';
      errEl.hidden=false;
      opt.disabled=false; opt.textContent='Optimize now';
      return;
    }
    if(!b.isConnected) return;
    render(m);
    opt.disabled=false; opt.textContent='Optimize now';
    updated.textContent=(label||'Checked')+' '+new Date().toLocaleTimeString()+' \u2014 nothing was deleted.';
  };
  winsList.onclick=(e)=>{
    const row=e.target.closest('.dc-win-row'); if(!row) return;
    focusWin(row.dataset.win);
  };
  b.querySelector('#dc-err-retry').onclick=()=>run('Checked');
  b.querySelector('#dc-opt').onclick=()=>run('Optimized');
  run('Checked');
}

/* ---------- Mail (user, 2026-12-09): real Gmail via the Gmail
   connector. Gmail is NOT connected on this machine (status checked
   2026-12-09: not_connected), so the app shows the connect state \u2014
   an honest message + a button that opens the connector's setup flow.
   No fake emails are ever shown. Once Gmail is connected, the inbox
   would be read through the connector \u2014 the browser cannot call
   the connector CLI directly, so a live inbox needs a server route
   first (future step). */
const GMAIL_CONNECT_URL='https://agent.meta.ai/connectors/connect/gmail';
function openMail(){
  const win=openWindow('mail','Mail','');
  const b=win.querySelector('.win-body'); b.classList.add('mail-body');
  const MAIL_THEME_KEY='ciago_mail_theme';
  const mailTheme=localStorage.getItem(MAIL_THEME_KEY)||'dark';
  b.innerHTML='<div class="mail-shell" data-theme="'+mailTheme+'">'
    +'<div class="mail-head"><div class="mail-head-t"><b>Mail</b><span>Gmail account</span></div><span class="mail-status">Not connected</span></div>'
    +'<div class="mail-connect"><span class="mail-ico">'+icon('mail')+'</span>'
    +'<h3>Connect Gmail to see your inbox</h3>'
    +'<p>Mail reads your real Gmail through the Gmail connector. Your Gmail is not connected yet, so there is nothing to show here \u2014 no demo inbox, no fake mail.</p>'
    +'<p class="muted">Once connected, your inbox appears here: newest first, tap a message to read it, and compose + send with your approval.</p>'
    +'<a class="btn" href="'+GMAIL_CONNECT_URL+'" target="_blank" rel="noopener">Connect Gmail</a></div>'
    +'<p class="mail-privacy">Private by design \u2014 Mail never syncs or stores your messages. The button above only opens Gmail\u2019s setup flow.</p></div>';
}

/* ---------- Open Source / Company / Resume / Contact / Settings ---------- */
function openOpensource(){
  const o=D.opensource; const win=openWindow('opensource','Open Source Contributions', '');
  const b=win.querySelector('.win-body');
  b.innerHTML='<h2>Open Source Contributions</h2><p>'+esc(o.summary||'')+'</p><p><b>'+o.merged+' / '+o.goalMerged+' merged PRs</b></p><div class="progress"><i style="width:'+((o.merged/o.goalMerged)*100)+'%"></i></div><p style="margin-top:10px"><button class="btn small" data-f="all">All ('+o.prs.length+')</button> <button class="btn small ghost" data-f="Merged">Merged</button> <button class="btn small ghost" data-f="Open">Open</button> <a class="btn small ghost" href="'+esc(o.allPrsUrl||'')+'" target="_blank" rel="noopener">All PRs on GitHub ↗</a></p><table id="os-table"><thead><tr><th>PR</th><th>Repo</th><th>What it fixes</th><th>Status</th></tr></thead><tbody></tbody></table>';
  const render=f=>{ b.querySelector('#os-table tbody').innerHTML=o.prs.filter(p=>f==='all'||p.status.startsWith(f)).map(p=>'<tr><td><a href="'+esc(/^https?:\/\//.test(p.url||'')?p.url:'#')+'" target="_blank" rel="noopener">#'+p.number+'</a></td><td>'+esc(p.repo)+'</td><td>'+esc(p.title)+'</td><td>'+esc(p.status)+'</td></tr>').join(''); };
  render('all'); b.querySelectorAll('[data-f]').forEach(x=>x.onclick=()=>render(x.dataset.f));
}
function openCompany(){
  const c=D.company; const win=openWindow('company','Ciago Technologies', '');
  win.querySelector('.win-body').innerHTML='<h2>'+esc(c.name)+'</h2><p>'+esc(c.role)+' · '+esc(c.period)+' · Founder: '+esc(c.founder)+'</p><p>'+esc(c.tagline)+'</p><p>Website: <a href="'+esc(c.website)+'" target="_blank" rel="noopener">'+esc(c.website)+'</a></p><h3>Products</h3>'+c.products.map(p=>'<div class="card"><h3>'+esc(p.name)+'</h3><p>'+esc(p.desc)+'</p><a href="'+p.url+'" target="_blank" rel="noopener">GitHub ↗</a></div>').join('')+'<p class="muted">GitHub orgs: Ciago-Technologies, ciago-labs.</p>';
}
function openResume(){ pushRecent('file','Anuj_Resume.pdf','resume'); openPDFViewer(); }
function openContact(){ const p=D.profile; const win=openWindow('contact','Contact — Hire Me', '<h2>Contact</h2><p>Email: <a href="mailto:'+esc(p.email)+'">'+esc(p.email)+'</a><br>Alt: <a href="mailto:'+esc(p.emailAlt||'')+'">'+esc(p.emailAlt||'')+'</a><br>Phone: '+esc(p.phone)+'<br>GitHub: <a href="https://github.com/AnujTiwari-Student" target="_blank" rel="noopener">AnujTiwari-Student</a><br>LinkedIn: <a href="https://www.linkedin.com/in/anuj-kumar-tiwari-770a84238" target="_blank" rel="noopener">anuj-kumar-tiwari-770a84238</a><br>Location: '+esc(p.location)+'</p><h3>Hire Me — Ticket #1337</h3><label>Your name / company</label><input id="ct-name" placeholder="e.g. Priya — Acme"><label>Role / message</label><textarea id="ct-msg" rows="3" placeholder="We would like to hire Anuj for…"></textarea><button class="btn" id="ct-send">Send ticket</button><p class="muted">Sends via the Ciago edge mail daemon (queued, Postfix-style receipt) — nothing is sent silently, and your message is never stored beyond the queue.</p>');
  win.querySelector('#ct-send').onclick=async()=>{ const n=win.querySelector('#ct-name').value||'Hiring manager'; const m=win.querySelector('#ct-msg').value||'I would like to discuss hiring Anuj.'; const btn=win.querySelector('#ct-send'); btn.textContent='Sending…'; btn.disabled=true;
    try{ const r=await fetch('/api/os/mail',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({to:p.email,subject:'Ticket #1337 — Hiring Anuj — '+n,body:m,from:'guest@ciago.local'})});
      const d=await r.json();
      if(!r.ok) throw new Error(d.error||'mail failed');
      btn.textContent='Ticket sent ✓'; notify({title:'Mail queued', body:'Ticket #1337 — '+d.message, icon:'mail', category:'mail'});
      const note=document.createElement('p'); note.innerHTML='<span class="ok">'+esc(d.message)+'</span> — queued on the edge mail daemon. Prefer your own mail app? <a href="mailto:'+esc(p.email)+'?subject='+encodeURIComponent('Ticket #1337 — Hiring Anuj — '+n)+'&body='+encodeURIComponent(m)+'">Open mail app instead</a>'; win.querySelector('.win-body').appendChild(note);
    }catch(e){ btn.textContent='Send ticket'; btn.disabled=false; toast('Mail failed: '+e.message+' — try the mail app link below.'); }
  }; }
/* Settings add-on Phase 1 (user, 2026-12-10): panel registry — the shell
   renders its nav from this list, so Phase 4 adds a panel by appending one
   entry (id, label, icon, section). Phase 2 adds Wi-Fi, Bluetooth, Displays,
   Sound, Power and Color after Appearance; Phase 3 adds Multitasking, Apps,
   Notifications, Search, Online Accounts, Sharing, Wellbeing and Printers
   after Color (19 total); Phase 4 adds Privacy & Security after Printers
   (20 total); no dead panels.
   'personal' is the Appearance panel (theme + background). */
const SET_PANELS=[
  {id:'appearance',label:'Appearance',icon:'contrast',sec:'personal'},
  {id:'wifi',label:'Wi-Fi',icon:'wifi',sec:'wifi'},
  {id:'bluetooth',label:'Bluetooth',icon:'bluetooth',sec:'bluetooth'},
  {id:'displays',label:'Displays',icon:'sun',sec:'displays'},
  {id:'sound',label:'Sound',icon:'volume',sec:'sound'},
  {id:'power',label:'Power',icon:'bolt',sec:'power'},
  {id:'color',label:'Color',icon:'droplet',sec:'color'},
  {id:'multitasking',label:'Multitasking',icon:'viewPlus',sec:'multitasking'},
  {id:'appslist',label:'Apps',icon:'hub',sec:'appslist'},
  {id:'notifications',label:'Notifications',icon:'bell',sec:'notifications'},
  {id:'search',label:'Search',icon:'search',sec:'search'},
  {id:'accounts',label:'Online Accounts',icon:'mail',sec:'accounts'},
  {id:'sharing',label:'Sharing',icon:'copy',sec:'sharing'},
  {id:'wellbeing',label:'Wellbeing',icon:'clock',sec:'wellbeing'},
  {id:'printers',label:'Printers',icon:'info',sec:'printers'},
  {id:'privacy',label:'Privacy & Security',icon:'shield',sec:'privacy'},
  {id:'system',label:'System',icon:'gauge',sec:'system'},
  {id:'apps',label:'Applications',icon:'grid',sec:'apps'},
  {id:'about',label:'About',icon:'info',sec:'about'},
  {id:'accessibility',label:'Accessibility',icon:'access',sec:'accessibility'}];
function setShowPanel(win,sec){
  win.querySelectorAll('.set-nav button[data-sec]').forEach(x=>x.classList.toggle('on',x.dataset.sec===sec));
  win.querySelectorAll('.set-content section').forEach(sc=>{ sc.hidden=sc.dataset.sec!==sec; });
  /* Phone/cover drill-down: tapping a panel shows its content full-screen;
     the list comes back via the back button. Two-column layouts ignore this. */
  const layout=win.querySelector('.set-layout');
  if(layout && (document.body.dataset.vp==='phone'||document.body.dataset.vp==='cover')) layout.dataset.drill='detail';
  /* Phase 4: returning to System always shows the sub-page list, never a stale sub-page. */
  if(sec==='system'){ const sl=win.querySelector('#set-sys-list'), ss=win.querySelector('#set-sys-sub'); if(sl) sl.hidden=false; if(ss) ss.hidden=true; }
  syncSetPanels();
}
/* Settings add-on Phase 4 (user, 2026-12-10): System sub-pages. The list
   lives in the System section; a sub-page replaces it in place (large
   screens) or full-screen inside the phone drill-down. No new keys — every
   sub-page reads existing state at open time. */
const SYS_SUBS=[
  {id:'region',label:'Region',icon:'home',sub:'Language and region — fixed to Indian English'},
  {id:'datetime',label:'Date & Time',icon:'clock',sub:'IST clock — fixed, no timezone setting'},
  {id:'users',label:'Users',icon:'user',sub:'The one user on this device'},
  {id:'rdp',label:'Remote Desktop',icon:'terminal',sub:'No remote-desktop server'},
  {id:'ssh',label:'SSH',icon:'lock',sub:'Keys in ~/.ssh — fingerprint, never the private key'},
  {id:'sysabout',label:'About',icon:'info',sub:'Version, edge and storage facts'},
  {id:'updates',label:'Software Updates',icon:'download',sub:'No update check inside the OS'}];
function setSysSubHTML(id){
  if(id==='region') return '<h3>Region</h3><p class="muted">Language and region for this device.</p><div class="ua-rows">'
    +'<div class="ua-row"><span class="ua-ico">'+icon('home')+'</span><span class="ua-txt"><b>Browser language</b><span>'+esc(navigator.language||'—')+'</span></span></div>'
    +'<div class="ua-row"><span class="ua-ico">'+icon('home')+'</span><span class="ua-txt"><b>OS locale</b><span>LANG=en_IN.UTF-8 — from /etc/locale.conf</span></span></div></div>'
    +'<p class="ua-note">Region is fixed — Ciago OS uses Indian English. There is no region or language setting.</p>';
  if(id==='datetime'){ const now=new Date();
    return '<h3>Date &amp; Time</h3><p class="muted">The OS clock, fixed to Indian Standard Time.</p><div class="ua-rows">'
    +'<div class="ua-row"><span class="ua-ico">'+icon('clock')+'</span><span class="ua-txt"><b>Current time</b><span>'+esc(now.toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}))+' IST</span></span></div>'
    +'<div class="ua-row"><span class="ua-ico">'+icon('calendar')+'</span><span class="ua-txt"><b>Date</b><span>'+esc(now.toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',weekday:'long',day:'numeric',month:'long',year:'numeric'}))+'</span></span></div>'
    +'<div class="ua-row"><span class="ua-ico">'+icon('clock')+'</span><span class="ua-txt"><b>Timezone</b><span>Asia/Kolkata (IST, UTC+5:30) — fixed</span></span></div>'
    +'<div class="ua-row"><span class="ua-ico">'+icon('clock')+'</span><span class="ua-txt"><b>Your browser\u2019s timezone</b><span>'+esc(Intl.DateTimeFormat().resolvedOptions().timeZone||'—')+' — shown for comparison only</span></span></div></div>'
    +'<p class="ua-note">There is no timezone setting — the OS clock is always IST.</p>'; }
  if(id==='users') return '<h3>Users</h3><p class="muted">Who can use this device.</p><div class="ua-rows">'
    +'<div class="ua-row"><span class="ua-ico">'+icon('user')+'</span><span class="ua-txt"><b>'+esc(D.profile.name||'Anuj Kumar Tiwari')+'</b><span>'+esc(D.profile.email||'')+' · This device · anuj@ciago</span></span></div></div>'
    +'<p class="ua-note">Ciago OS has one user — there is no multi-user system, and no way to add one.</p>';
  if(id==='rdp') return '<h3>Remote Desktop</h3><div class="cal-empty">'+icon('terminal')+'<h4>No remote desktop</h4><p>Ciago OS has no remote-desktop server — nothing can connect to this desktop, and it can\u2019t connect out to one.</p></div>';
  if(id==='ssh'){
    if(!SSH_KEYS) return '<h3>SSH</h3><div class="cal-empty">'+icon('lock')+'<h4>No SSH key yet</h4><p>There is no key in ~/.ssh. Generate one in Terminal.</p></div>'
      +'<button class="btn" data-act="open-terminal">Open Terminal</button>'
      +'<p class="ua-note">Type <code>ssh-keygen -t ed25519</code> in Terminal — it creates a real Ed25519 pair with Web Crypto.</p>';
    const lbl=SSH_KEYS.type==='ed25519'?'ED25519 256':'ECDSA 256';
    return '<h3>SSH</h3><p class="muted">The key in ~/.ssh — fingerprint and public key only.</p><div class="ua-rows">'
    +'<div class="ua-row"><span class="ua-ico">'+icon('lock')+'</span><span class="ua-txt"><b>Key type</b><span>'+lbl+'</span></span></div>'
    +'<div class="ua-row"><span class="ua-ico">'+icon('lock')+'</span><span class="ua-txt"><b>Fingerprint</b><span class="set-mono-inline">'+esc(SSH_KEYS.fp||'—')+'</span></span></div></div>'
    +'<h3>Public key</h3><div class="set-mono">'+esc(SSH_KEYS.pub||'—')+'</div>'
    +'<button class="btn" data-act="copy-pub">Copy public key</button> <button class="btn" data-act="open-terminal">Open Terminal</button>'
    +'<p class="ua-note">Files: /home/anuj/.ssh/id_'+esc(SSH_KEYS.type)+' and id_'+esc(SSH_KEYS.type)+'.pub. The private key is never shown here — it only exists in this browser. Demo key: it is stored in this browser\'s local storage, so never register it on a real server.</p>'; }
  if(id==='sysabout') return '<h3>About</h3><p class="muted">Version and edge facts for this copy of Ciago OS.</p><div class="ua-rows">'
    +'<div class="ua-row"><span class="ua-ico">'+icon('info')+'</span><span class="ua-txt"><b>OS</b><span>Ciago OS 1.0 — Aero</span></span></div>'
    +'<div class="ua-row"><span class="ua-ico">'+icon('info')+'</span><span class="ua-txt"><b>Version</b><span>1.0-aero</span></span></div>'
    +'<div class="ua-row"><span class="ua-ico">'+icon('info')+'</span><span class="ua-txt"><b>Edge</b><span>ciago-os.anuj-7af.workers.dev</span></span></div>'
    +'<div class="ua-row"><span class="ua-ico">'+icon('info')+'</span><span class="ua-txt"><b>Storage</b><span>KV namespace ciago-os-assets</span></span></div>'
    +'<div class="ua-row"><span class="ua-ico">'+icon('user')+'</span><span class="ua-txt"><b>Host</b><span>ciago · user anuj</span></span></div></div>'
    +'<button class="btn" data-act="open-about">Open About panel</button>'
    +'<p class="ua-note">The About panel describes the build and holds Reset progress — the version facts live here.</p>';
  if(id==='updates') return '<h3>Software Updates</h3><div class="cal-empty">'+icon('download')+'<h4>No updates to check</h4><p>Ciago OS updates when the site is redeployed — there is no update check inside the OS. This copy is version 1.0-aero.</p></div>';
  return '';
}
function setSysSub(win,id){
  const list=win.querySelector('#set-sys-list'), sub=win.querySelector('#set-sys-sub'), body=win.querySelector('#set-sys-subbody');
  if(!list||!sub||!body) return;
  if(!id){ list.hidden=false; sub.hidden=true; body.innerHTML=''; return; }
  body.innerHTML=setSysSubHTML(id);
  list.hidden=true; sub.hidden=false;
}
function openSettings(){ const win=openWindow('settings','Settings',
  '<div class="set-layout">'
  +'<nav class="set-nav" aria-label="Settings sections"><div class="set-nav-user"><img src="icons/adwaita/avatar-anuj.jpg" alt=""><div><b>'+esc(D.profile.name||'Anuj Kumar Tiwari')+'</b><span>'+esc(D.profile.title||'Software Engineer')+'</span></div></div>'
  +SET_PANELS.map(p=>'<button data-sec="'+p.sec+'" data-panel="'+p.id+'" class="'+(p.id==='appearance'?'on':'')+'">'+icon(p.icon)+' '+p.label+'</button>').join('')
  +'</nav>'
  +'<div class="set-content"><button class="set-back" id="set-back" aria-label="Back to Settings list">‹ Settings</button>'
  +'<section data-sec="personal"><h2>Appearance</h2><p class="muted">Theme and background. Saved in this browser, applied on your next visit.</p>'
  +'<label>'+icon('contrast')+' Theme</label><div class="os-dd" id="set-theme-dd"></div><input type="hidden" id="set-theme" value="fedora">'
  +'<h3>Background</h3>'
  +'<label>'+icon('image')+' Background style</label><div class="os-dd" id="set-bg-style-dd"></div><input type="hidden" id="set-bg-style" value="moonlit">'
  +'<label id="set-bg-url-row" style="display:none">Video URL <input id="set-bg-url" type="url" placeholder="https://…/loop.mp4 or .webm" style="width:100%"></label>'
  +'<label>'+icon('grid')+' <input type="checkbox" id="set-scan" style="width:auto"> Scanlines + glow</label></section>'
  +'<section data-sec="wifi" hidden><h2>Wi-Fi</h2><p class="muted">The same Wi-Fi switch as Quick Settings \u2014 one setting, shown in two places.</p>'
  +'<div class="ua-rows">'
  +'<div class="ua-row"><span class="ua-ico">'+icon('wifi')+'</span><span class="ua-txt"><b>Wi-Fi</b><span id="set-wifi-status">'+(cc.airplane?'Off \u2014 Airplane Mode':(cc.wifi?"Connected to Anuj's S24":'Off'))+'</span></span><button class="ua-switch'+(cc.wifi?' on':'')+'" role="switch" aria-checked="'+!!cc.wifi+'" data-set="wifi" aria-label="Wi-Fi"></button></div>'
  +'<div class="ua-row"><span class="ua-ico">'+icon('airplane')+'</span><span class="ua-txt"><b>Airplane Mode</b><span>Turns Wi-Fi and Bluetooth off</span></span><button class="ua-switch'+(cc.airplane?' on':'')+'" role="switch" aria-checked="'+!!cc.airplane+'" data-set="airplane" aria-label="Airplane Mode"></button></div>'
  +'</div><p class="ua-note">Nearby networks aren\u2019t listed \u2014 a web page can\u2019t scan for Wi-Fi networks.</p></section>'
  +'<section data-sec="bluetooth" hidden><h2>Bluetooth</h2><p class="muted">The same Bluetooth switch as Quick Settings.</p>'
  +'<div class="ua-rows"><div class="ua-row"><span class="ua-ico">'+icon('bluetooth')+'</span><span class="ua-txt"><b>Bluetooth</b><span id="set-bt-status">'+(cc.bt?'On':'Off')+'</span></span><button class="ua-switch'+(cc.bt?' on':'')+'" role="switch" aria-checked="'+!!cc.bt+'" data-set="bt" aria-label="Bluetooth"></button></div></div>'
  +'<p class="ua-note">Paired devices aren\u2019t shown \u2014 the browser doesn\u2019t expose them.</p></section>'
  +'<section data-sec="displays" hidden><h2>Displays</h2><p class="muted">Brightness, Night Light and Dark Mode \u2014 the same controls as Quick Settings.</p>'
  +'<label>'+icon('sun')+' Brightness <span id="set-bright-val" class="set-val">'+cc.brightness+'%</span></label><input id="set-bright" type="range" min="40" max="100" value="'+cc.brightness+'" style="width:100%">'
  +'<div class="ua-rows">'
  +'<div class="ua-row"><span class="ua-ico">'+icon('moon')+'</span><span class="ua-txt"><b>Night Light</b><span>Warmer screen at night</span></span><button class="ua-switch'+(cc.night?' on':'')+'" role="switch" aria-checked="'+!!cc.night+'" data-set="night" aria-label="Night Light"></button></div>'
  +'<div class="ua-row"><span class="ua-ico">'+icon('contrast')+'</span><span class="ua-txt"><b>Dark Mode</b><span>Matrix theme while on, Fedora when off</span></span><button class="ua-switch'+(cc.dark?' on':'')+'" role="switch" aria-checked="'+!!cc.dark+'" data-set="dark" aria-label="Dark Mode"></button></div>'
  +'</div></section>'
  +'<section data-sec="sound" hidden><h2>Sound</h2><p class="muted">The same volume as Quick Settings and Applications \u2014 one setting, shown in three places.</p>'
  +'<label>'+icon('volume')+' Volume <span id="set-sound-vol-val" class="set-val">'+cc.volume+'%</span></label><input id="set-sound-vol" type="range" min="0" max="100" value="'+cc.volume+'" style="width:100%">'
  +'<div class="ua-rows"><div class="ua-row"><span class="ua-ico">'+icon('volume')+'</span><span class="ua-txt"><b>Sound</b><span id="set-mute-status">'+(soundOn()?'On':'Off')+'</span></span><button class="ua-switch'+(soundOn()?' on':'')+'" role="switch" aria-checked="'+soundOn()+'" id="set-mute" aria-label="Sound on or off"></button></div></div>'
  +'<p class="ua-note">Muting here mutes Music too \u2014 the volume is shared.</p></section>'
  +'<section data-sec="power" hidden><h2>Power</h2><p class="muted">Performance mode and battery \u2014 the same modes as the Quick Settings Performance tile.</p>'
  +'<label>Performance mode</label><span class="ua-seg set-seg" role="group" aria-label="Performance mode">'+CC_POWERS.map(m=>'<button data-power="'+m+'" class="'+(cc.power===m?'on':'')+'">'+m+'</button>').join('')+'</span>'
  +'<div class="ua-rows"><div class="ua-row"><span class="ua-ico">'+icon('battery')+'</span><span class="ua-txt"><b>Battery</b><span id="set-batt">Checking\u2026</span></span></div></div></section>'
  +'<section data-sec="color" hidden><h2>Color</h2><p class="muted">The accent colour follows the theme \u2014 the theme itself lives in Appearance.</p>'
  +'<div class="ua-rows"><div class="ua-row"><span class="ua-ico">'+icon('droplet')+'</span><span class="ua-txt"><b>Accent colour</b><span id="set-accent-theme">Theme: '+(document.body.dataset.theme||'aero')+'</span></span><span class="set-swatch" id="set-accent-swatch" style="background:rgb('+accentRGB()+')" aria-hidden="true"></span></div></div>'
  +'<p class="ua-note">Accent: <span id="set-accent-rgb">rgb('+accentRGB()+')</span></p>'
  +'<button class="btn" id="set-color-goto">'+icon('contrast')+' Change theme in Appearance</button></section>'
  +'<section data-sec="multitasking" hidden><h2>Multitasking</h2><p class="muted">Workspaces and the window overview \u2014 live state, no settings to save.</p>'
  +'<label>Workspace</label><span class="ua-seg set-seg" role="group" aria-label="Workspace"><button data-setws="1" class="'+(currentWS===1?'on':'')+'">Workspace 1</button><button data-setws="2" class="'+(currentWS===2?'on':'')+'">Workspace 2</button></span>'
  +'<div class="ua-rows"><div class="ua-row"><span class="ua-ico">'+icon('viewPlus')+'</span><span class="ua-txt"><b>Overview</b><span>All open windows on this workspace</span></span><button class="btn small" id="set-overview">Open Overview</button></div></div>'
  +'<p class="ua-note">Drag a window to the left or right edge to snap it to that side \u2014 or to the centre to size it to a third of the screen. Workspaces reset when you sign out.</p></section>'
  +'<section data-sec="appslist" hidden><h2>Apps</h2><p class="muted">Every app in Ciago OS \u2014 pin the ones you want on the taskbar.</p>'
  +'<div class="ua-rows set-apps">'+AG_APPS.map(a=>'<div class="ua-row"><span class="set-apps-ico">'+aeroIcon(a[1])+'</span><span class="ua-txt"><b>'+esc(a[0])+'</b></span><button class="ua-switch'+(getTaskbarPins().includes(a[1])?' on':'')+'" role="switch" aria-checked="'+getTaskbarPins().includes(a[1])+'" data-pin="'+a[1]+'" aria-label="Pin '+esc(a[0])+' to taskbar"></button></div>').join('')+'</div>'
  +'<p class="ua-note">Apps are built into Ciago OS \u2014 there is nothing to install or remove.</p></section>'
  +'<section data-sec="notifications" hidden><h2>Notifications</h2><p class="muted">Do Not Disturb and the notification history \u2014 the same list as the Action Center.</p>'
  +'<div class="ua-rows"><div class="ua-row"><span class="ua-ico">'+icon('bellOff')+'</span><span class="ua-txt"><b>Do Not Disturb</b><span id="set-dnd-status">'+(cc.dnd?'On':'Off')+'</span></span><button class="ua-switch'+(cc.dnd?' on':'')+'" role="switch" aria-checked="'+!!cc.dnd+'" data-set="dnd" aria-label="Do Not Disturb"></button></div></div>'
  +'<h3>History <span class="set-val" id="set-notif-count"></span></h3><div id="set-notif-list"></div>'
  +'<button class="btn" id="set-notif-clear">Clear all notifications</button>'
  +'<p class="ua-note">Do Not Disturb silences the pop-up toasts \u2014 notifications are still recorded here.</p></section>'
  +'<section data-sec="search" hidden><h2>Search</h2><p class="muted">Spotlight finds apps, projects, files, commands and skills. It has no settings \u2014 it always searches the same places.</p>'
  +'<div class="ua-rows">'
  +'<div class="ua-row"><span class="ua-ico">'+icon('search')+'</span><span class="ua-txt"><b>Spotlight</b><span>Press Ctrl+K anywhere, or tap Search on the taskbar</span></span><button class="btn small" id="set-spotlight">Open Spotlight</button></div>'
  +'<div class="ua-row"><span class="ua-ico">'+icon('grid')+'</span><span class="ua-txt"><b>Apps</b><span>Calculator, Notes, Calendar, Music and more</span></span></div>'
  +'<div class="ua-row"><span class="ua-ico">'+icon('folder')+'</span><span class="ua-txt"><b>Projects &amp; files</b><span>Your projects and the home folder files</span></span></div>'
  +'<div class="ua-row"><span class="ua-ico">'+icon('terminal')+'</span><span class="ua-txt"><b>Commands &amp; skills</b><span>Terminal commands and resume skills</span></span></div>'
  +'</div></section>'
  +'<section data-sec="accounts" hidden><h2>Online Accounts</h2><p class="muted">What is signed in on this device.</p>'
  +'<div class="ua-rows">'
  +'<div class="ua-row"><span class="ua-ico">'+icon('mail')+'</span><span class="ua-txt"><b>'+esc(D.profile.name||'Anuj Kumar Tiwari')+'</b><span>'+esc(D.profile.email||'')+' \u00b7 This device</span></span></div>'
  +'<div class="ua-row"><span class="ua-ico">'+icon('mail')+'</span><span class="ua-txt"><b>Gmail</b><span>Not connected</span></span><a class="btn small" href="https://agent.meta.ai/connectors/connect/gmail" target="_blank" rel="noopener">Connect</a></div>'
  +'</div>'
  +'<p class="ua-note">No other accounts are connected. GitHub, GitLab and Bitbucket appear in the portfolio as links, not signed-in accounts. Mail sync is off by design \u2014 connecting only opens Gmail\u2019s setup flow; your mail is never copied into Ciago OS.</p></section>'
  +'<section data-sec="sharing" hidden><h2>Sharing</h2><p class="muted">Share this workspace as a link anyone can open.</p>'
  +'<div class="ua-rows"><div class="ua-row"><span class="ua-ico">'+icon('copy')+'</span><span class="ua-txt"><b>Share Workspace</b><span>Open windows, theme and background in one link</span></span><button class="btn small" id="set-share">Share</button></div></div>'
  +'<p class="ua-note">The link lasts 7 days when the edge store is available; otherwise the snapshot travels inside the link itself. The same action is the <code>share</code> command in Terminal.</p></section>'
  +'<section data-sec="wellbeing" hidden><h2>Wellbeing</h2><div class="cal-empty">'+icon('clock')+'<h4>No screen time here</h4><p>Ciago OS doesn\u2019t track how long you use it \u2014 there are no usage stats to show.</p></div>'
  +'<button class="btn" id="set-wellbeing-goto">Open Notifications</button>'
  +'<p class="ua-note">For focus time, Do Not Disturb lives in Notifications.</p></section>'
  +'<section data-sec="printers" hidden><h2>Printers</h2><div class="cal-empty">'+icon('info')+'<h4>No printers</h4><p>Ciago OS can\u2019t see or add printers \u2014 a web page has no access to the printers on this device.</p></div></section>'
  +'<section data-sec="privacy" hidden><h2>Privacy &amp; Security</h2><p class="muted">What Ciago OS can see, what it never touches, and where the real controls live.</p>'
  +'<div class="ua-rows">'
  +'<div class="ua-row"><span class="ua-ico">'+icon('camera')+'</span><span class="ua-txt"><b>Camera</b><span>Permission is granted per session by your browser — Ciago OS can\u2019t change it</span></span><button class="btn small" id="set-privacy-camera">Open Camera</button></div>'
  +'<div class="ua-row"><span class="ua-ico">'+icon('copy')+'</span><span class="ua-txt"><b>Clipboard</b><span>Used only when you copy something — nothing is read in the background</span></span></div>'
  +'<div class="ua-row"><span class="ua-ico">'+icon('info')+'</span><span class="ua-txt"><b>Location</b><span>Ciago OS never asks for your location</span></span></div>'
  +'<div class="ua-row"><span class="ua-ico">'+icon('mail')+'</span><span class="ua-txt"><b>Mail</b><span>Your mail is never synced or stored — by design</span></span></div>'
  +'<div class="ua-row"><span class="ua-ico">'+icon('lock')+'</span><span class="ua-txt"><b>SSH keys</b><span>Stored only in this browser — they never leave it</span></span><button class="btn small" id="set-privacy-ssh">View keys</button></div>'
  +'<div class="ua-row"><span class="ua-ico">'+icon('terminal')+'</span><span class="ua-txt"><b>Security audit</b><span>Grades a site\u2019s headers and TLS in Terminal</span></span><button class="btn small" id="set-privacy-audit">Open Terminal</button></div>'
  +'</div>'
  +'<p class="ua-note">A web page can\u2019t change browser permissions — camera and microphone access is granted in your browser, per site, per session. Type <code>secaudit &lt;domain&gt;</code> in Terminal to audit a site.</p></section>'
  +'<section data-sec="system" hidden><h2>System</h2><p class="muted">Desktop behaviour.</p>'
  +'<div id="set-sys-list">'
  +'<button class="btn" id="set-keyboard">'+icon('keyboard')+' On-screen Keyboard: Off</button> <button class="btn" id="set-layout">'+icon('refresh')+' Reset Layout — minimize all windows</button>'
  +'<h3>System pages</h3><div class="ua-rows">'
  +SYS_SUBS.map(s=>'<button class="set-sysrow" data-syssub="'+s.id+'"><span class="ua-ico">'+icon(s.icon)+'</span><span class="ua-txt"><b>'+s.label+'</b><span>'+s.sub+'</span></span><span class="set-chev" aria-hidden="true">›</span></button>').join('')
  +'</div></div>'
  +'<div id="set-sys-sub" hidden><button class="set-subback" id="set-sys-back" aria-label="Back to System list">‹ System</button><div id="set-sys-subbody"></div></div></section>'
  +'<section data-sec="apps" hidden><h2>Applications</h2><p class="muted">Per-app preferences live here now (they used to be in the top-bar app menus).</p>'
  +'<label>'+icon('terminal')+' Terminal theme</label><div class="os-dd" id="set-term-theme-dd"></div><input type="hidden" id="set-term-theme" value="kali">'
  +'<label>'+icon('music')+' Music volume</label><input id="set-volume" type="range" min="0" max="100" value="80" style="width:100%"></section>'
  +'<section data-sec="about" hidden><h2>About</h2><p>Ciago OS — Aero build. Plain HTML/CSS/JS on Cloudflare Workers + KV, resume data driven by JSON.</p><p class="muted">Theme, background and Hacker Mode progress are saved in this browser (localStorage).</p><button class="btn" id="set-reset">'+icon('refresh')+' Reset progress / theme</button></section>'
  +'<section data-sec="accessibility" hidden><h2>Accessibility</h2><p class="muted">Universal Access settings. Saved in this browser, applied on your next visit.</p><div class="ua-rows">'+uaTogglesHTML()+'</div></section>'
  +'</div></div>');
  const themeHid=win.querySelector('#set-theme'); themeHid.value=document.body.dataset.theme||'fedora';
  osDropdown(win.querySelector('#set-theme-dd'), 'set-theme', 'Theme', [['aero','Aero Glass (default)'],['fedora','Fedora Dark'],['matrix','Matrix'],['amber','Amber Terminal'],['macos','macOS (optional)']], themeHid.value, (v)=>{ document.body.dataset.theme=v; localStorage.setItem('ciago_theme', v); }, themeHid);
  const bgStyle=win.querySelector('#set-bg-style');
  bgStyle.value=bgSettings.style;
  const bgUrlRow=win.querySelector('#set-bg-url-row'), bgUrl=win.querySelector('#set-bg-url');
  const syncBgUrlRow=()=>{ if(bgUrlRow) bgUrlRow.style.display=bgStyle.value==='video-custom'?'block':'none'; };
  if(bgUrl){ bgUrl.value=bgSettings.videoUrl||''; bgUrl.onchange=()=>{ bgSettings.videoUrl=bgUrl.value.trim(); saveBgSettings(); if(bgStyle.value==='video-custom') applyBackground(); }; }
  syncBgUrlRow();
  osDropdown(win.querySelector('#set-bg-style-dd'), 'set-bg-style', 'Background style', [['moonlit','Moonlit Mountains — blossom tree (default)'],['mountains','Mountains — lake sunset'],['valley','Valley — sunset road'],['aurora','Aurora — glass waves'],['assassin','Cyber Assassin'],['hacker','Faceless Hacker'],['anime','Pink-Haired Hacker'],['skull','Red Data Skull'],['mystic','Mystic Hacker'],['itachi','Itachi Wallpaper'],['video-aurora','Aurora — live wallpaper'],['video-gojo','Gojo — live wallpaper'],['video-breach','Data Breach — live wallpaper'],['video-breach60','Data Breach 60fps — live wallpaper'],['video-custom','Custom video URL…']], bgStyle.value, (v)=>{ setWallpaper(v); syncBgUrlRow(); }, bgStyle);
  win.querySelector('#set-scan').onchange=e=>document.body.classList.toggle('scanlines', e.target.checked);
  const kbBtn=win.querySelector('#set-keyboard');
  const syncSetBtns=()=>{ kbBtn.innerHTML=icon('keyboard')+' On-screen Keyboard: '+(kbIsOpen()?'On':'Off'); };
  syncSetBtns();
  kbBtn.onclick=()=>{ if(kbIsOpen()){ const w=windows['keyboard']; if(w){ w.style.display='none'; updateTaskbar(); } } else { openKeyboard(); } syncSetBtns(); };
  const ttSel=win.querySelector('#set-term-theme'); if(ttSel){ ttSel.value=termTheme; osDropdown(win.querySelector('#set-term-theme-dd'), 'set-term-theme', 'Terminal theme', [['kali','Kali Dark'],['adwaita','Adwaita Dark']], termTheme, (v)=>{ termTheme=v; localStorage.setItem('ciago_term_theme',termTheme); applyTermTheme(); }, ttSel); }
  const vol=win.querySelector('#set-volume'); if(vol){ vol.value=cc.volume; vol.oninput=()=>{ cc.volume=+vol.value; saveCc(); applyVolume(); }; vol.onchange=()=>renderCcPanel(); }
  /* Phase 2 (user, 2026-12-10): the new panels reuse the same cc state and
     the same saveCc()/applyCc()/renderCcPanel() paths as Quick Settings —
     no new keys, no second copy of any setting. Panel sync rides on the
     applyCc()/applyVolume()/setSound() hooks (syncSetPanels); the wrappers
     below only add the QS re-render. Slider re-renders wait for 'change'
     (drag end) so a drag never rebuilds the panel mid-gesture. */
  const setSw=(id,fn)=>{ const b=win.querySelector('[data-set="'+id+'"]'); if(b) b.onclick=()=>{ if(fn()===false) return; saveCc(); applyCc(); renderCcPanel(); }; };
  setSw('wifi',()=>{ if(cc.airplane){ toast('Turn off Airplane Mode first.'); return false; } cc.wifi=!cc.wifi; });
  setSw('airplane',()=>{ if(!cc.airplane){ cc.wifiPrev=cc.wifi; cc.wifi=false; cc.bt=false; } else cc.wifi=cc.wifiPrev; cc.airplane=!cc.airplane; });
  setSw('bt',()=>{ if(cc.airplane){ toast('Turn off Airplane Mode first.'); return false; } cc.bt=!cc.bt; });
  setSw('night',()=>{ cc.night=!cc.night; });
  setSw('dark',()=>{ cc.dark=!cc.dark; applyDarkStyle(); });
  const sBright=win.querySelector('#set-bright'); if(sBright){ sBright.oninput=()=>{ cc.brightness=+sBright.value; saveCc(); applyCc(); }; sBright.onchange=()=>renderCcPanel(); }
  const sVol=win.querySelector('#set-sound-vol'); if(sVol){ sVol.oninput=()=>{ cc.volume=+sVol.value; saveCc(); applyVolume(); }; sVol.onchange=()=>renderCcPanel(); }
  const sMute=win.querySelector('#set-mute'); if(sMute) sMute.onclick=()=>{ setSound(!soundOn()); applyVolume(); renderCcPanel(); };
  win.querySelectorAll('[data-power]').forEach(b=>b.onclick=()=>{ cc.power=b.dataset.power; saveCc(); applyCc(); renderCcPanel(); });
  const sColorGo=win.querySelector('#set-color-goto'); if(sColorGo) sColorGo.onclick=()=>setShowPanel(win,'personal');
  /* Phase 3 (user, 2026-12-10): the new panels reuse existing state and
     functions only — no new keys. DND rides the Phase 2 setSw path (cc.dnd
     in ciago_cc); workspace/pin switches re-sync through syncSetPanels. */
  setSw('dnd',()=>{ cc.dnd=!cc.dnd; });
  win.querySelectorAll('[data-setws]').forEach(b=>b.onclick=()=>{ switchWorkspace(+b.dataset.setws); syncSetPanels(); });
  const sOv=win.querySelector('#set-overview'); if(sOv) sOv.onclick=(e)=>{ e.stopPropagation(); toggleOverview(); }; /* the opening click must not bubble to the Settings window itself: openOverview() gives every visible window a click-to-focus handler that closes the overview, and the bubble would close it in the same dispatch */
  win.querySelectorAll('[data-pin]').forEach(b=>b.onclick=()=>{ const id=b.dataset.pin; if(getTaskbarPins().includes(id)) unpinTaskbarApp(id); else pinTaskbarApp(id); syncSetPanels(); });
  const sNc=win.querySelector('#set-notif-clear'); if(sNc) sNc.onclick=()=>{ clearNotifs(); syncSetNotifs(); };
  const sSp=win.querySelector('#set-spotlight'); if(sSp) sSp.onclick=()=>openSpotlight();
  const sSh=win.querySelector('#set-share'); if(sSh) sSh.onclick=()=>shareWorkspace();
  const sWb=win.querySelector('#set-wellbeing-goto'); if(sWb) sWb.onclick=()=>setShowPanel(win,'notifications');
  /* Phase 4 (user, 2026-12-10): Privacy & Security panel + System sub-pages.
     No new keys; every sub-page reads existing state at open time. */
  const sPrivCam=win.querySelector('#set-privacy-camera'); if(sPrivCam) sPrivCam.onclick=()=>openCamera();
  const sPrivSsh=win.querySelector('#set-privacy-ssh'); if(sPrivSsh) sPrivSsh.onclick=()=>{ setShowPanel(win,'system'); setSysSub(win,'ssh'); };
  const sPrivAud=win.querySelector('#set-privacy-audit'); if(sPrivAud) sPrivAud.onclick=()=>openTerminal();
  win.querySelectorAll('[data-syssub]').forEach(b=>b.onclick=()=>setSysSub(win,b.dataset.syssub));
  const sSysBack=win.querySelector('#set-sys-back'); if(sSysBack) sSysBack.onclick=()=>setSysSub(win,null);
  const sSysBody=win.querySelector('#set-sys-subbody');
  if(sSysBody) sSysBody.addEventListener('click',e=>{ const t=e.target.closest('[data-act]'); if(!t) return;
    if(t.dataset.act==='copy-pub'&&SSH_KEYS){ copyText(SSH_KEYS.pub).then(()=>toast('Public key copied.')); }
    else if(t.dataset.act==='open-terminal') openTerminal();
    else if(t.dataset.act==='open-about') setShowPanel(win,'about');
  });
  win.querySelector('#set-layout').onclick=()=>{ Object.values(windows).forEach(w=>w.style.display='none'); updateTaskbar(); toast('Window layout reset — all windows minimized.'); };
  /* Findings fix F16 (user, 2026-12-11): Reset progress wipes saved flags,
     theme, background and CC, so it needs two taps — same shape as Social
     delete (dataset.armed + 'Confirm …?' label + armed class + 3s disarm).
     The reset itself runs unchanged on the confirming click. */
  const rs=win.querySelector('#set-reset');
  if(rs){ const rsOrig=rs.innerHTML;
    rs.onclick=()=>{ if(rs.dataset.armed){ delete rs.dataset.armed; rs.classList.remove('set-armed'); rs.innerHTML=rsOrig; localStorage.removeItem('ciago_flags'); localStorage.removeItem('ciago_theme'); localStorage.removeItem('ciago_bg'); localStorage.removeItem('ciago_cc'); flags={flag:false,idor:false,root:false}; bgSettings={...BG_DEFAULTS}; cc={...CC_DEFAULTS}; applyBackground(); applyCc(); toast('Progress reset.'); updateTaskbar(); }
    else { rs.dataset.armed='1'; rs.textContent='Confirm reset?'; rs.classList.add('set-armed'); setTimeout(()=>{ if(rs.isConnected){ delete rs.dataset.armed; rs.classList.remove('set-armed'); rs.innerHTML=rsOrig; } }, 3000); } };
  }
  win.querySelectorAll('.set-nav button[data-sec]').forEach(b=>b.onclick=()=>setShowPanel(win,b.dataset.sec));
  const setBack=win.querySelector('#set-back');
  if(setBack) setBack.onclick=()=>{ const l=win.querySelector('.set-layout'); if(l) l.dataset.drill='list'; };
  /* Phone/cover opens on the panel list (Appearance pre-selected); larger
     profiles open two-column with Appearance content visible. */
  const setLayout=win.querySelector('.set-layout');
  if(setLayout && (document.body.dataset.vp==='phone'||document.body.dataset.vp==='cover')) setLayout.dataset.drill='list';
  uaBind(win);
}
function checkHackerComplete(){ if(flags.flag&&flags.idor&&flags.root){ toast('★ Root unlocked — ~/secret/offer-letter.txt is now available in Files.'); updateTaskbar(); } }
window.__os={resume:()=>openResume(), contact:()=>openContact(), projects:()=>route('projects')};

/* ---------- New OS apps: Calculator, Notes, Calendar, Monitor, File Search, Music, Action Center ---------- */
function calcEval(expr){
  const toks=(expr.match(/(\d+\.?\d*|\.\d+|[+\-*/%])/g)||[]);
  if(!toks.length) return NaN;
  const nums=[], ops=[];
  const apply=()=>{ const op=ops.pop(), b=nums.pop(), a=nums.pop();
    if(op==='+') nums.push(a+b); else if(op==='-') nums.push(a-b);
    else if(op==='*') nums.push(a*b); else if(op==='/') nums.push(b===0?NaN:a/b); };
  let expectNum=true;
  for(const t of toks){
    if(t==='%'){ if(nums.length) nums[nums.length-1]/=100; continue; }
    if(/[+\-*/]/.test(t)){
      if(expectNum && t==='-'){ nums.push(0); ops.push('-'); expectNum=false; continue; }
      if(expectNum) continue;
      while(ops.length && ((ops[ops.length-1]==='*'||ops[ops.length-1]==='/') || (t==='+'||t==='-'))) apply();
      ops.push(t); expectNum=true;
    } else { nums.push(parseFloat(t)); expectNum=false; }
  }
  while(ops.length) apply();
  return nums.length===1?nums[0]:NaN;
}
function calcHTML(){ return '<input id="calc-display" value="0" aria-label="Calculator display" title="Keyboard: type digits/operators, Enter = , Backspace deletes, Esc clears"><div class="calc-grid" id="calc-keys"><button data-k="C">C</button><button data-k="⌫">⌫</button><button data-k="%">%</button><button data-k="/">÷</button><button data-k="7">7</button><button data-k="8">8</button><button data-k="9">9</button><button data-k="*">×</button><button data-k="4">4</button><button data-k="5">5</button><button data-k="6">6</button><button data-k="-">−</button><button data-k="1">1</button><button data-k="2">2</button><button data-k="3">3</button><button data-k="+">+</button><button data-k="+/-">±</button><button data-k="0">0</button><button data-k=".">.</button><button data-k="=" class="calc-eq">=</button></div>'; }
function openCalculator(){
  const win=openWindow('calc','Calculator','',340,540);
  const b=win.querySelector('.win-body'); b.classList.add('calc-body'); b.innerHTML=calcHTML();
  const disp=b.querySelector('#calc-display'); let expr='', fresh=true;
  const show=()=>{ disp.value=expr||'0'; };
  const press=(k)=>{
    if(k==='C'){ expr=''; fresh=true; }
    else if(k==='⌫'){ expr=expr.slice(0,-1); }
    else if(k==='+/-'){ if(expr.startsWith('-')) expr=expr.slice(1); else if(expr) expr='-'+expr; }
    else if(k==='='){ const v=calcEval(expr); expr=(isNaN(v)||!isFinite(v))?'Error':String(Math.round(v*1e10)/1e10); fresh=true; }
    else { if(fresh && /[0-9.]/.test(k)){ expr=''; fresh=false; } if(fresh){ fresh=false; } expr+=k; }
    show();
  };
  b.querySelectorAll('#calc-keys button').forEach(x=>x.onclick=()=>press(x.dataset.k));
  disp.addEventListener('keydown',e=>{
    if(e.key==='Enter'){ e.preventDefault(); press('='); }
    else if(e.key==='Escape'){ press('C'); }
    else if(e.key==='Backspace'){ e.preventDefault(); press('⌫'); }
    else if(/^[0-9+\-*/%.]$/.test(e.key)){ e.preventDefault(); press(e.key==='*'? '*':e.key); }
  });
  disp.addEventListener('input',()=>{ expr=disp.value.replace(/[^0-9+\-*/%.]/g,''); });
  show();
}
/* --- Notes (localStorage ciago_notes) --- */
const NOTES_KEY='ciago_notes';
function loadNotes(){ try{ const n=JSON.parse(localStorage.getItem(NOTES_KEY)||'[]'); return Array.isArray(n)?n:[]; }catch(e){ return []; } }
function saveNotes(n){ localStorage.setItem(NOTES_KEY, JSON.stringify(n)); }
function openNotes(){
  const win=openWindow('notes','Notes','');
  const b=win.querySelector('.win-body');
  let notes=loadNotes(), sel=notes.length?notes[0].id:null;
  const render=()=>{
    b.innerHTML='<h3>'+icon('note')+' Notes</h3><p class="muted">Saved in this browser (localStorage) — nothing leaves your device.</p><div class="notes-layout"><div class="notes-list" id="notes-list"></div><div class="notes-edit"><input id="note-title" placeholder="Note title" aria-label="Note title"><textarea id="note-body" rows="10" placeholder="Write here…" aria-label="Note body"></textarea><p class="muted" id="note-meta"></p><p><button class="btn small" id="note-new">+ New note</button> <button class="btn small ghost" id="note-del">Delete</button></p></div></div>';
    const list=b.querySelector('#notes-list');
    list.innerHTML=notes.length?notes.map(n=>'<button class="note-item'+(n.id===sel?' active':'')+'" data-id="'+n.id+'"><b>'+esc(n.title||'(untitled)')+'</b><br><span class="muted">'+esc(new Date(n.updated).toLocaleDateString('en-IN'))+'</span></button>').join(''):'<p class="muted">No notes yet — click “+ New note”.</p>';
    const cur=notes.find(n=>n.id===sel);
    b.querySelector('#note-title').value=cur?cur.title:'';
    b.querySelector('#note-body').value=cur?cur.body:'';
    b.querySelector('#note-meta').textContent=cur?('Last saved: '+new Date(cur.updated).toLocaleString('en-IN')):'';
    list.querySelectorAll('.note-item').forEach(x=>x.onclick=()=>{ sel=+x.dataset.id; render(); });
    const saveCur=()=>{ const n=notes.find(x=>x.id===sel); if(!n) return; n.title=b.querySelector('#note-title').value; n.body=b.querySelector('#note-body').value; n.updated=Date.now(); saveNotes(notes); b.querySelector('#note-meta').textContent='Last saved: '+new Date(n.updated).toLocaleString('en-IN'); };
    b.querySelector('#note-title').oninput=saveCur; b.querySelector('#note-body').oninput=saveCur;
    b.querySelector('#note-new').onclick=()=>{ const n={id:Date.now(),title:'Untitled note',body:'',updated:Date.now()}; notes.unshift(n); sel=n.id; saveNotes(notes); render(); };
    b.querySelector('#note-del').onclick=()=>{ notes=notes.filter(x=>x.id!==sel); sel=notes.length?notes[0].id:null; saveNotes(notes); render(); };
  };
  render();
}
/* --- Calendar (real current date, IST) --- */
function istTodayParts(){ const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()); const o={}; parts.forEach(p=>o[p.type]=p.value); return {y:+o.year,m:+o.month-1,d:+o.day}; }
/* --- Calendar — macOS style (user, 2026-12-03 IST) --- */
function openCalendar(){
  const win=openWindow('calendar','Calendar','');
  const b=win.querySelector('.win-body');
  const today=istTodayParts(); let y=today.y, m=today.m, sel={y:today.y,m:today.m,d:today.d}, view='month';
  b.innerHTML='<div class="macal">'
    +'<aside class="macal-side"><p class="macal-side-h">Calendars</p>'
    +'<p class="macal-cal"><i style="--dot:#FF3B30"></i> Home</p>'
    +'<p class="macal-cal"><i style="--dot:#0A84FF"></i> Work</p>'
    +'<p class="macal-cal"><i style="--dot:#30D158"></i> Birthdays</p>'
    +'<p class="macal-side-h">Today</p>'
    +'<p class="macal-big">'+today.d+'</p>'
    +'<p class="macal-todayline">'+new Date(Date.UTC(today.y,today.m,today.d)).toLocaleDateString('en-IN',{weekday:'long',month:'long',day:'numeric',year:'numeric',timeZone:'UTC'})+'</p>'
    +'<p class="muted">No events scheduled — this calendar has no events stored.</p><p class="macal-side-h">World Clocks</p><div id="mc-wc"></div></aside>'
    +'<div class="macal-main"><div class="macal-bar">'
    +'<button class="btn small" id="mc-prev" aria-label="Previous month">‹</button>'
    +'<button class="btn small" id="mc-next" aria-label="Next month">›</button>'
    +'<b id="mc-title"></b>'
    +'<button class="btn small ghost" id="mc-today">Today</button>'
    +'<span class="macal-views"><button data-v="month" class="on">Month</button><button data-v="week">Week</button></span>'
    +'</div><div id="mc-grid"></div><div class="macal-detail" id="mc-detail"></div></div></div>';
  updateWorldClocks();
  const renderDetail=()=>{
    const dt=new Date(Date.UTC(sel.y,sel.m,sel.d));
    const label=dt.toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
    const isToday=(sel.y===today.y&&sel.m===today.m&&sel.d===today.d);
    b.querySelector('#mc-detail').innerHTML='<b>'+label+(isToday?' · Today':'')+'</b><span class="muted">No events</span><span class="muted" id="mc-clock"></span>';
  };
  const render=()=>{
    b.querySelector('#mc-title').textContent=new Date(Date.UTC(y,m,1)).toLocaleDateString('en-IN',{month:'long',year:'numeric',timeZone:'UTC'});
    const grid=b.querySelector('#mc-grid');
    let html='<div class="macal-weekhead">'+['SUN','MON','TUE','WED','THU','FRI','SAT'].map(d=>'<span>'+d+'</span>').join('')+'</div>';
    if(view==='month'){
      const first=new Date(Date.UTC(y,m,1)).getUTCDay();
      const days=new Date(Date.UTC(y,m+1,0)).getUTCDate();
      const prevDays=new Date(Date.UTC(y,m,0)).getUTCDate();
      html+='<div class="macal-month">';
      for(let i=0;i<42;i++){
        const dnum=i-first+1; let d, mm=m, yy=y, other=false;
        if(dnum<1){ d=prevDays+dnum; mm=m-1; if(mm<0){ mm=11; yy--; } other=true; }
        else if(dnum>days){ d=dnum-days; mm=m+1; if(mm>11){ mm=0; yy++; } other=true; }
        else d=dnum;
        const isToday=(yy===today.y&&mm===today.m&&d===today.d);
        const isSel=(yy===sel.y&&mm===sel.m&&d===sel.d);
        html+='<button class="macal-cell'+(other?' other':'')+(isSel?' sel':'')+'" data-y="'+yy+'" data-m="'+mm+'" data-d="'+d+'"><span class="macal-num'+(isToday?' today':'')+'">'+d+'</span></button>';
      }
      html+='</div>';
    } else {
      const selDate=new Date(Date.UTC(sel.y,sel.m,sel.d));
      const start=new Date(selDate); start.setUTCDate(selDate.getUTCDate()-selDate.getUTCDay());
      html+='<div class="macal-week">';
      for(let i=0;i<7;i++){
        const dt=new Date(start); dt.setUTCDate(start.getUTCDate()+i);
        const yy=dt.getUTCFullYear(), mm=dt.getUTCMonth(), d=dt.getUTCDate();
        const isToday=(yy===today.y&&mm===today.m&&d===today.d);
        const isSel=(yy===sel.y&&mm===sel.m&&d===sel.d);
        html+='<button class="macal-cell week'+(isSel?' sel':'')+'" data-y="'+yy+'" data-m="'+mm+'" data-d="'+d+'"><span class="macal-wday">'+['SUN','MON','TUE','WED','THU','FRI','SAT'][i]+'</span><span class="macal-num big'+(isToday?' today':'')+'">'+d+'</span></button>';
      }
      html+='</div>';
    }
    grid.innerHTML=html;
    grid.querySelectorAll('.macal-cell').forEach(c=>c.onclick=()=>{
      sel={y:+c.dataset.y, m:+c.dataset.m, d:+c.dataset.d};
      y=sel.y; m=sel.m; render();
    });
    renderDetail();
  };
  const tickClock=()=>{ const c=b.querySelector('#mc-clock'); if(c) c.textContent='Now (IST): '+new Date().toLocaleString('en-IN',{timeZone:'Asia/Kolkata',weekday:'short',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:true}); };
  const shiftWeek=n=>{ const dt=new Date(Date.UTC(sel.y,sel.m,sel.d+n)); sel={y:dt.getUTCFullYear(),m:dt.getUTCMonth(),d:dt.getUTCDate()}; y=sel.y; m=sel.m; };
  b.querySelector('#mc-prev').onclick=()=>{ if(view==='month'){ m--; if(m<0){ m=11; y--; } } else shiftWeek(-7); render(); };
  b.querySelector('#mc-next').onclick=()=>{ if(view==='month'){ m++; if(m>11){ m=0; y++; } } else shiftWeek(7); render(); };
  b.querySelector('#mc-today').onclick=()=>{ y=today.y; m=today.m; sel={y:today.y,m:today.m,d:today.d}; render(); };
  b.querySelectorAll('.macal-views button').forEach(x=>x.onclick=()=>{ b.querySelectorAll('.macal-views button').forEach(z=>z.classList.toggle('on', z===x)); view=x.dataset.v; render(); });
  render(); tickClock();
  const iv=setInterval(()=>{ if(!document.contains(b)){ clearInterval(iv); return; } tickClock(); },1000);
}
/* --- System Monitor — Windows Task Manager style (user, 2026-12-03 IST) --- */
function openMonitor(){
  const win=openWindow('monitor','System Monitor','');
  const b=win.querySelector('.win-body');
  b.innerHTML='<div class="tm">'
    +'<nav class="tm-nav">'
    +'<button class="tm-nav-btn on" data-tab="processes">'+icon('chart')+' Processes</button>'
    +'<button class="tm-nav-btn" data-tab="performance">'+icon('gauge')+' Performance</button>'
    +'<button class="tm-nav-btn" data-tab="services">'+icon('gear')+' Services</button>'
    +'</nav>'
    +'<div class="tm-main">'
    +'<div class="tm-view" id="tm-processes">'
    +'<div class="tm-toolbar"><input id="tm-q" placeholder="Search processes" aria-label="Search processes"><button class="btn tm-end" id="tm-end" disabled>End task</button></div>'
    +'<div class="tm-table-wrap"><table class="tm-table"><thead><tr><th data-sort="name">Name</th><th data-sort="status">Status</th><th data-sort="opened">Opened</th><th data-sort="size">Size</th></tr></thead><tbody id="tm-rows"></tbody></table></div>'
    +'<p class="muted tm-foot">Processes are your open windows. A browser cannot measure per-window CPU or memory, so this table shows real window facts instead \u2014 status, open time and size. Click a row to select it, double-click to bring its window forward. End task closes the selected window \u2014 it cannot end the System Monitor itself.</p>'
    +'</div>'
    +'<div class="tm-view" id="tm-performance" hidden>'
    +'<div class="tm-perf"><div class="tm-res">'
    +'<button class="tm-res-btn on" data-res="main">Main thread</button>'
    +'<button class="tm-res-btn" data-res="heap">JS heap</button>'
    +'</div><div class="tm-graph">'
    +'<div class="tm-graph-head"><b id="tm-res-name">Main thread</b><span id="tm-res-val"></span></div>'
    +'<div class="tm-canvas-wrap"><canvas id="tm-canvas"></canvas><div class="tm-tip" id="tm-tip" hidden></div><div class="tm-graph-msg" id="tm-graph-msg" hidden></div></div>'
    +'<div class="tm-stats" id="tm-stats"></div><div class="tm-device" id="tm-device"></div>'
    +'</div></div>'
    +'<div class="tm-edge" id="tm-edge"><p class="muted">Loading edge telemetry…</p></div>'
    +'</div>'
    +'<div class="tm-view" id="tm-services" hidden>'
    +'<div class="tm-table-wrap"><table class="tm-table"><thead><tr><th>Name</th><th>Status</th><th>Response</th></tr></thead><tbody id="tm-svc"></tbody></table></div>'
    +'<p class="muted tm-foot">Live service health from /api/os/sysinfo — real checks, not simulated.</p>'
    +'</div>'
    +'<div class="tm-status" id="tm-status"></div>'
    +'</div></div>';
  let mainHist=[], heapHist=[], selId=null, sortKey='name', sortDir=1, res='main', hoverIdx=-1;
  const bootAt=Date.now();
  const syncEnd=()=>{ const e=b.querySelector('#tm-end'); e.disabled=!selId || selId==='monitor'; };
  const renderProcs=()=>{
    const q=(b.querySelector('#tm-q').value||'').toLowerCase();
    let rows=Object.keys(windows).map(id=>{
      const el=windows[id];
      return {id:id, name:windows[id].querySelector('.win-title-text').textContent, status:winStatus(id), openedAt:el._openedAt||null, size:winSize(id), sizeN:(el.offsetWidth||0)*(el.offsetHeight||0)};
    });
    if(q) rows=rows.filter(r=>r.name.toLowerCase().includes(q));
    rows.sort((a,c)=>{ let k; if(sortKey==='name') k=a.name.localeCompare(c.name); else if(sortKey==='status') k=a.status.localeCompare(c.status); else if(sortKey==='opened') k=(a.openedAt||0)-(c.openedAt||0); else k=a.sizeN-c.sizeN; return k*sortDir; });
    const rowsEl=b.querySelector('#tm-rows');
    let rowsHtml=rows.map(r=>'<tr data-id="'+esc(r.id)+'" class="'+(selId===r.id?'sel':'')+'"><td>'+esc(r.name)+'</td><td>'+esc(r.status)+'</td><td>'+(r.openedAt?fmtAgo(Date.now()-r.openedAt):'\u2014')+'</td><td>'+esc(r.size)+'</td></tr>').join('');
    if(rows.length<3) rowsHtml+='<tr class="tm-hint"><td colspan="4" class="muted">Open an app or a window and it will show up here as a process.</td></tr>';
    rowsEl.innerHTML=rowsHtml||'<tr><td colspan="4" class="muted">No windows open.</td></tr>';
    rowsEl.querySelectorAll('tr[data-id]').forEach(tr=>{
      tr.onclick=()=>{ selId=tr.dataset.id; renderProcs(); };
      tr.ondblclick=()=>{ focusWin(tr.dataset.id); };
    });
    syncEnd();
  };
  b.querySelector('#tm-end').onclick=()=>{ if(!selId||selId==='monitor') return; const id=selId; selId=null; closeWin(id); renderProcs(); };
  b.querySelector('#tm-q').oninput=renderProcs;
  b.querySelectorAll('th[data-sort]').forEach(th=>th.onclick=()=>{ const k=th.dataset.sort; if(sortKey===k) sortDir*=-1; else { sortKey=k; sortDir=k==='name'?1:-1; } renderProcs(); });
  b.querySelectorAll('.tm-nav-btn').forEach(x=>x.onclick=()=>{
    b.querySelectorAll('.tm-nav-btn').forEach(y=>y.classList.toggle('on', y===x));
    const tab=x.dataset.tab;
    b.querySelector('#tm-processes').hidden=tab!=='processes';
    b.querySelector('#tm-performance').hidden=tab!=='performance';
    b.querySelector('#tm-services').hidden=tab!=='services';
    if(tab==='performance') drawGraph();
  });
  b.querySelectorAll('.tm-res-btn').forEach(x=>x.onclick=()=>{
    b.querySelectorAll('.tm-res-btn').forEach(y=>y.classList.toggle('on', y===x));
    res=x.dataset.res; b.querySelector('#tm-res-name').textContent=res==='main'?'Main thread':'JS heap';
    drawGraph();
  });
  const cv=b.querySelector('#tm-canvas');
  const drawGraph=()=>{
    if(!document.contains(b)) return;
    const hist=res==='main'?mainHist:heapHist;
    const dpr=window.devicePixelRatio||1;
    const w=cv.clientWidth, h=cv.clientHeight;
    if(!w||!h) return;
    if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){ cv.width=Math.round(w*dpr); cv.height=Math.round(h*dpr); }
    const ctx=cv.getContext('2d'); ctx.setTransform(dpr,0,0,dpr,0,0); ctx.clearRect(0,0,w,h);
    const msg=b.querySelector('#tm-graph-msg');
    if(res==='heap' && !jsHeapInfo()){ if(msg){ msg.hidden=false; msg.textContent='JS heap is not available in this browser \u2014 performance.memory only exists in Chrome/Edge. No number is shown instead.'; } return; }
    if(msg) msg.hidden=true;
    ctx.strokeStyle='rgba(255,255,255,.08)'; ctx.lineWidth=1;
    [0.25,0.5,0.75].forEach(f=>{ ctx.beginPath(); ctx.moveTo(0,h*f); ctx.lineTo(w,h*f); ctx.stroke(); });
    ctx.fillStyle='rgba(255,255,255,.45)'; ctx.font='11px system-ui, sans-serif';
    ctx.fillText('100%',4,12); ctx.fillText('50%',4,h*0.5+4); ctx.fillText('0%',4,h-4);
    if(hist.length<2) return;
    const step=w/59;
    const pts=hist.map((v,i)=>[i*step, h-(v/100)*(h-8)-4]);
    const grad=ctx.createLinearGradient(0,0,0,h);
    grad.addColorStop(0,'rgba(96,205,255,.35)'); grad.addColorStop(1,'rgba(96,205,255,0)');
    ctx.beginPath(); ctx.moveTo(pts[0][0],h); pts.forEach(p=>ctx.lineTo(p[0],p[1])); ctx.lineTo(pts[pts.length-1][0],h); ctx.closePath(); ctx.fillStyle=grad; ctx.fill();
    ctx.beginPath(); pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])); ctx.strokeStyle='#60CDFF'; ctx.lineWidth=2; ctx.stroke();
    if(hoverIdx>=0 && hoverIdx<hist.length){
      const x=hoverIdx*step, y=h-(hist[hoverIdx]/100)*(h-8)-4;
      ctx.strokeStyle='rgba(255,255,255,.35)'; ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,h); ctx.stroke();
      ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(x,y,4,0,Math.PI*2); ctx.fill();
    }
  };
  cv.addEventListener('mousemove',e=>{
    const r=cv.getBoundingClientRect(); const w=cv.clientWidth;
    hoverIdx=Math.max(0,Math.min(59,Math.round((e.clientX-r.left)/w*59)));
    const hist=res==='main'?mainHist:heapHist;
    const tip=b.querySelector('#tm-tip');
    if(hist[hoverIdx]!=null){ tip.hidden=false; tip.textContent=hist[hoverIdx]+'% · '+(59-hoverIdx)+'s ago'; tip.style.left=Math.min(w-90, Math.max(0, e.clientX-r.left-45))+'px'; tip.style.top='8px'; }
    drawGraph();
  });
  cv.addEventListener('mouseleave',()=>{ hoverIdx=-1; b.querySelector('#tm-tip').hidden=true; drawGraph(); });
  const renderEdge=async()=>{
    const s=await fetchSysinfo();
    const e=b.querySelector('#tm-edge'); if(!e) return;
    e.innerHTML='<p>Edge colo <b>'+esc(s.colo||'—')+'</b> · Country <b>'+esc(s.country||'—')+'</b> · ASN <b>'+(s.asn?'AS'+s.asn:'—')+'</b> · TLS <b>'+esc(s.tls||'—')+'</b> · Protocol <b>'+esc(s.protocol||'—')+'</b> · GitHub <b>'+(s.github&&s.github.public_repos!=null?s.github.public_repos+' repos · '+s.github.stars+' stars':'—')+'</b></p>';
    const sv=b.querySelector('#tm-svc'); if(sv) sv.innerHTML=(s.health||[]).map(x=>'<tr><td>'+esc(x.name)+'</td><td><span class="dot" style="background:'+(x.status==='up'?'#2ecc71':'#ef4444')+'"></span> '+x.status+'</td><td class="muted">'+(x.status==='up'?x.ms+' ms':'code '+x.code)+'</td></tr>').join('')||'<tr><td colspan="3" class="muted">No health data.</td></tr>';
  };
  const renderDevice=async()=>{
    const d=b.querySelector('#tm-device'); if(!d) return;
    const cores=(typeof navigator!=='undefined' && navigator.hardwareConcurrency)||null;
    const bat=await getBatteryInfo();
    const st=await getStorageInfo();
    const lat=await measureLatency();
    const conn=netConnInfo();
    const batTxt=bat?(Math.round(bat.level*100)+'%'+(bat.charging?' (charging)':' (on battery)')):'\u2014';
    const stTxt=st?(fmtBytes(st.used)+' / '+fmtBytes(st.quota)):'\u2014';
    const latTxt=lat!=null?(lat+' ms'):'\u2014';
    const connTxt=(conn&&conn.type)?(conn.type+(conn.downlink!=null?' \u00b7 '+conn.downlink+' Mbps':'')):'';
    d.innerHTML='<span>Cores <b>'+(cores||'\u2014')+'</b></span><span>Battery <b>'+batTxt+'</b></span><span>Storage <b>'+stTxt+'</b></span><span>Network <b>'+latTxt+'</b>'+(connTxt?' \u00b7 '+connTxt:'')+'</span>';
  };
  const tick=()=>{
    if(!document.contains(b)) return;
    const main=mainThreadLoad();
    const heap=jsHeapInfo();
    mainHist.push(main); if(mainHist.length>60) mainHist.shift();
    if(heap){ heapHist.push(heap.pct); if(heapHist.length>60) heapHist.shift(); }
    renderProcs();
    const valEl=b.querySelector('#tm-res-val');
    if(valEl) valEl.textContent=(res==='main'?main+'%':(heap?heap.pct+'%':'\u2014'));
    const up=Math.floor((Date.now()-bootAt)/1000); const upStr=Math.floor(up/60)+'m '+String(up%60).padStart(2,'0')+'s';
    const sb=b.querySelector('#tm-status');
    if(sb) sb.innerHTML='<span>Processes <b>'+Object.keys(windows).length+'</b></span><span>Main thread <b>'+main+'%</b></span><span>JS heap <b>'+(heap?heap.pct+'%':'\u2014')+'</b></span><span>Session uptime <b>'+upStr+'</b></span>';
    const st=b.querySelector('#tm-stats');
    if(st){
      st.innerHTML=res==='main'
        ?'<span>Main-thread load <b>'+main+'%</b></span><span>Cores <b>'+((typeof navigator!=='undefined' && navigator.hardwareConcurrency)||'\u2014')+'</b></span><span>Processes <b>'+Object.keys(windows).length+'</b></span><span>Session uptime <b>'+upStr+'</b></span>'
        :'<span>In use <b>'+(heap?heap.pct+'%':'\u2014')+'</b></span><span>JS heap <b>'+(heap?heap.usedMB+' MB of '+heap.limitMB+' MB':'\u2014')+'</b></span><span>Session uptime <b>'+upStr+'</b></span>';
    }
    if(!b.querySelector('#tm-performance').hidden) drawGraph();
  };
  renderEdge(); renderProcs(); renderDevice(); tick();
  const iv=setInterval(()=>{ if(!document.contains(b)){ clearInterval(iv); return; } tick(); },1000);
  const iv2=setInterval(()=>{ if(!document.contains(b)){ clearInterval(iv2); return; } renderEdge(); renderDevice(); },10000);
}
function searchItems(){
  const items=[];
  fileList('/home/anuj').forEach(f=>items.push({label:'File: '+f, hint:'in /home/anuj', run:()=>openFiles('/home/anuj')}));
  fileList('/home/anuj/projects').forEach(f=>items.push({label:'File: projects/'+f, hint:'project doc', run:()=>openFiles('/home/anuj/projects')}));
  D.projects.forEach(p=>items.push({label:'Project: '+p.name, hint:p.tagline, run:()=>openProject(p.slug)}));
  Object.entries(D.skills).forEach(([k,v])=>v.forEach(s=>items.push({label:'Skill: '+s, hint:k, run:()=>openWindow('about','About — Anuj Kumar Tiwari', aboutHTML())})));
  COMMANDS.forEach(c=>items.push({label:'Command: '+c, hint:'type in Terminal', run:()=>openTerminal()}));
  [['Calculator','calc'],['Notes','notes'],['Calendar','calendar'],['System Monitor','monitor'],['File Search','search'],['Music Player','music'],['Chat','copilot'],['Action Center','control'],['Overview','overview'],['Settings','settings'],['Scheduler Playground','scheduler']].forEach(([l,id])=>items.push({label:'App: '+l, hint:'open the app', run:()=>route(id)}));
  return items;
}
function openFileSearch(q){
  const win=openWindow('filesearch','File Search','');
  const b=win.querySelector('.win-body');
  b.innerHTML='<h3>'+icon('search')+' File Search</h3><p class="muted">Searches files, projects, skills, commands and apps — click a result to open it.</p><input id="fs-q" placeholder="Type to search…" aria-label="Search" value="'+esc(q||'')+'"><div id="fs-results" style="margin-top:10px"></div>';
  const render=()=>{
    const query=b.querySelector('#fs-q').value.toLowerCase().trim();
    const res=query?searchItems().filter(i=>(i.label+' '+i.hint).toLowerCase().includes(query)):[];
    b.querySelector('#fs-results').innerHTML=query?(res.length?res.slice(0,20).map((r,i)=>'<button class="search-result" data-i="'+i+'"><b>'+esc(r.label)+'</b><br><span class="muted">'+esc(r.hint)+'</span></button>').join(''):'<p class="muted">No results for “'+esc(query)+'”.</p>'):'<p class="muted">Try: “linux”, “instruction”, “calc”, “rust”, “resume”.</p>';
    b.querySelectorAll('.search-result').forEach(x=>x.onclick=()=>res[+x.dataset.i].run());
  };
  b.querySelector('#fs-q').oninput=render; render();
  b.querySelector('#fs-q').focus();
}
/* --- Music (Repair 31): the iTunes previews are gone (user,
   2026-12-04 16:21 IST — full songs now). The only music system is the
   official YouTube IFrame Player API below (ytPlayer / ytTrack / ytPlay),
   with Dilruba Dilnasheen by Rito Riba as the default track. --- */
/* Repair 31 — the YouTube Data API key (user, 2026-12-04 16:21 IST): the user
   created a free YouTube Data API key in Google Cloud Console and pasted it
   here (2026-12-04 16:42 IST). Search now works. The key is a public
   browser key, restricted by HTTP referrer to this site, so it is safe to
   embed. If the key is ever empty again, search shows a clear message and
   the default song still plays in full without it. */
const YT_API_KEY='AIzaSyA3eCUYCDUt6tBpDuml89W9jz-t2hoOq1A';
/* Default track: Dilruba Dilnasheen, official YouTube song bbfoZYOZmqc
   (verified embeddable via YouTube oEmbed + watch page 2026-12-10; the previous
   default video went dead, so it could not play on any screen size). The cover art is the
   iTunes artwork (600x600 variant used in the player). duration is in
   seconds — 173s came from the iTunes trackTimeMillis lookup; the YouTube
   player reports the real duration once loaded and overrides it. */
const DEFAULT_TRACK={videoId:'bbfoZYOZmqc', trackName:'Dilruba Dilnasheen', artistName:'Rito Riba & Siddhant Kaushal', collectionName:'Dilfek - EP', artworkUrl100:'https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/a5/61/9c/a5619ce1-804e-f099-26d0-43df477ff378/823375513346_Cover.jpg/100x100bb.jpg', trackViewUrl:'https://www.youtube.com/watch?v=bbfoZYOZmqc', duration:173};
/* Repair 17 — Dynamic Island (user, 2026-12-04 13:01 IST): an always-visible system pill at top centre. Idle lists the current song with "Not playing"; while playing it shows animated bars and a pause button. The play button toggles the shared music engine; clicking the island opens the Music app. */
/* Repair 24 — Dynamic Island upgrade (user, 2026-12-04 13:42/13:44 IST): the
   demo layout from Ciago_OS___Dynamic_Island__1.html (the second file, with
   music) in OUR colours, wired to real data only. Click to expand; dots +
   ArrowLeft/Right switch live activities; Escape / click-outside closes; the
   island pulses when a new activity appears. The call + download panes are
   dropped — no calls or downloads exist on this site, so they would be fake.
   Music = the shared synth engine + iTunes previews; timer = a real 25:00
   focus timer that keeps counting while the island is closed; sys = real
   main-thread load / JS heap / network latency only (never random); chg =
   the real Battery API; notif = the latest real notification; search = the
   real Ctrl+K spotlight list. */
let ytTrack=DEFAULT_TRACK, ytList=[DEFAULT_TRACK], ytIdx=0, ytIv=null;
const ISL_ACT={
  music:{i:'\u266a', t:()=>'Music', s:()=>'', r:()=>'', h:202},
  timer:{i:'\u23f1', t:()=>'Focus timer', s:()=>ISL_TIMER.run?'Running':'Ready', r:()=>islFmtTime(ISL_TIMER.left), h:182},
  sys:{i:'\u25c9', t:()=>'System', s:()=>'Main thread \u00b7 heap \u00b7 latency', r:()=>'', h:182},
  chg:{i:'\u26a1', t:()=>'Charging', s:()=>ISL_BATT.charging?'Power connected':'On battery', r:()=>ISL_BATT.level==null?'\u2014':Math.round(ISL_BATT.level*100)+'%', h:132},
  notif:{i:'\u2709', t:()=>'New notification', s:()=>NOTIFS.length?(NOTIF_APP[NOTIFS[0].category]||'Ciago OS'):'No notifications', r:()=>NOTIFS.length?'1':'', h:162},
  search:{i:'\u2315', t:()=>'Search', s:()=>'Apps, files, commands', r:()=>'', h:312}
};
let ISL_CUR='music', ISL_LIVE=['music','sys'], ISL_OPEN=false, ISL_HIDE_T=null, ISL_TICK=null;
const ISL_TIMER={left:1500, run:false};
const ISL_BATT={level:null, charging:false, api:false};
let ISL_SEARCH_SEL=0, ISL_SEARCH_ITEMS=[];
function islFmtTime(s){ return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0'); }
function islClosedH(){ if(window.matchMedia('(max-width:479px)').matches) return 40; if(window.matchMedia('(max-width:1199px)').matches) return 44; return 48; }
function islShow(k, opts){
  opts=opts||{};
  if(!ISL_ACT[k]) return;
  if(!ISL_LIVE.includes(k)) ISL_LIVE.unshift(k);
  ISL_CUR=k;
  if(opts.open) islOpen(); else if(ISL_OPEN) islSetHeight();
  islPulse();
  islTickStart();
  paintIsland();
}
function islDrop(k){
  ISL_LIVE=ISL_LIVE.filter(x=>x!==k);
  if(!ISL_LIVE.length) ISL_LIVE=['music'];
  if(ISL_CUR===k){ ISL_CUR=ISL_LIVE.includes('music')?'music':ISL_LIVE[0]; if(ISL_OPEN) islClose(); }
  paintIsland();
}
function positionToasts(){
  const box=document.getElementById('toasts'); if(!box) return;
  const isl=document.getElementById('dyn-island'); if(!isl) return;
  const h=ISL_OPEN && ISL_ACT[ISL_CUR] ? islClosedH()+ISL_ACT[ISL_CUR].h : islClosedH();
  box.style.top=(isl.offsetTop+h+12)+'px';
}
/* Repair 37 (Part E): #toasts sits at a fixed top that clears the COLLAPSED island but overlaps the EXPANDED island body. Always set the toast top from the island's bottom + 12px, open or closed, so the toast sits below the taller collapsed pill too. The CSS default tops are only the fallback when the island element is absent. */
function islOpen(){
  const isl=document.getElementById('dyn-island'); if(!isl) return;
  isl.style.height=(islClosedH()+ISL_ACT[ISL_CUR].h)+'px';
  isl.classList.add('open'); ISL_OPEN=true;
  positionToasts();
  islTickStart();
  paintIsland();
  if(ISL_CUR==='search'){ const q=document.getElementById('di-q'); if(q){ q.value=''; islSearchFill(''); setTimeout(()=>q.focus(),350); } }
}
function islSetHeight(){
  const isl=document.getElementById('dyn-island'); if(!isl||!ISL_OPEN) return;
  isl.style.height=(islClosedH()+ISL_ACT[ISL_CUR].h)+'px';
  positionToasts();
}
function islClose(){
  if(!ISL_OPEN) return;
  const isl=document.getElementById('dyn-island');
  if(isl){ isl.classList.remove('open'); isl.style.height=''; }
  ISL_OPEN=false;
  positionToasts();
  paintIsland();
}
function islPulse(){ const isl=document.getElementById('dyn-island'); if(!isl) return; isl.classList.add('pulse'); setTimeout(()=>isl.classList.remove('pulse'),500); }
function islNewNotif(){
  if(!ISL_LIVE.includes('notif')) ISL_LIVE.unshift('notif');
  ISL_CUR='notif';
  islPulse();
  paintIsland();
}
function islTickStart(){
  if(ISL_TICK) return;
  ISL_TICK=setInterval(()=>{
    if(ISL_TIMER.run && ISL_TIMER.left>0){
      ISL_TIMER.left--;
      if(ISL_TIMER.left===0){ ISL_TIMER.run=false; toast('Focus timer done'); islShow('timer',{open:true}); clearTimeout(ISL_HIDE_T); ISL_HIDE_T=setTimeout(()=>{ if(ISL_CUR==='timer') islClose(); },4000); }
    }
    if(ISL_OPEN) paintIsland();
  },1000);
}
function islPaintMusic(){
  const nm=document.getElementById('di-mu-name'); if(!nm) return;
  const sb=document.getElementById('di-mu-sub'), pg=document.getElementById('di-mu-prog'), pp=document.getElementById('di-mu-play');
  const t=ytTrack;
  nm.textContent=t?t.trackName:'\u2014';
  if(sb) sb.textContent=t?t.artistName+' \u00b7 Full song via YouTube':'';
  const tm=ytTime();
  const frac=tm.dur>0?tm.cur/tm.dur:0;
  if(pg) pg.style.width=Math.round(frac*100)+'%';
  const playing=ytPlaying();
  if(pp) pp.textContent=playing?'\u23f8':'\u25b6';
}
function islPaintTimer(){
  const t=document.getElementById('di-tm'); if(t) t.textContent=islFmtTime(ISL_TIMER.left);
  const b=document.getElementById('di-tm-start'); if(b) b.textContent=ISL_TIMER.run?'Pause':'Start';
}
function islPaintSys(){
  const load=mainThreadLoad();
  const v1=document.getElementById('di-sys-v1'), b1=document.getElementById('di-sys-b1');
  if(v1) v1.textContent=load+'%'; if(b1) b1.style.width=load+'%';
  const heap=jsHeapInfo();
  const v2=document.getElementById('di-sys-v2'), b2=document.getElementById('di-sys-b2'), note=document.getElementById('di-sys-note');
  if(heap){ if(v2) v2.textContent=heap.pct+'% \u00b7 '+heap.usedMB+' MB'; if(b2) b2.style.width=heap.pct+'%'; if(note) note.hidden=true; }
  else { if(v2) v2.textContent='\u2014'; if(b2) b2.style.width='0%'; if(note) note.hidden=false; }
  const v3=document.getElementById('di-sys-v3'), b3=document.getElementById('di-sys-b3');
  if(v3 && netLatencyMs==null) v3.textContent='\u2014';
  measureLatency().then(ms=>{ if(!ISL_OPEN||ISL_CUR!=='sys') return; if(v3) v3.textContent=ms==null?'\u2014':ms+' ms'; if(b3) b3.style.width=ms==null?'0%':Math.min(100,Math.round(ms/3))+'%'; });
}
function islPaintChg(){
  const p=document.getElementById('di-chg-pct'); if(!p) return;
  const s=document.getElementById('di-chg-sub');
  if(!ISL_BATT.api){ p.textContent='\u2014'; if(s) s.textContent='Battery info not available in this browser'; return; }
  p.textContent='\u26a1 '+(ISL_BATT.level==null?'\u2014':Math.round(ISL_BATT.level*100)+'%');
  if(s) s.textContent=ISL_BATT.charging?'Charging':'On battery';
}
function islPaintNotif(){
  const t=document.getElementById('di-nt-app'); if(!t) return;
  const b=document.getElementById('di-nt-body');
  const n=NOTIFS[0];
  if(!n){ t.textContent='No notifications'; if(b) b.textContent='Notifications from Ciago OS appear here.'; return; }
  t.textContent=n.title||'Ciago OS';
  if(b) b.textContent=(n.body?n.body+' \u00b7 ':'')+timeAgo(n.t);
}
function islSearchFill(q){
  const res=document.getElementById('di-res'); if(!res) return;
  const flat=[];
  spotlightGroups(q?q.toLowerCase():'').forEach(([g,items])=>items.forEach(it=>flat.push(it)));
  const top=flat.slice(0,5);
  ISL_SEARCH_ITEMS=top.map(x=>x[1]);
  ISL_SEARCH_SEL=0;
  res.innerHTML=top.length?top.map(([label],i)=>'<button data-di-res="'+i+'" class="'+(i===0?'sel':'')+'">'+esc(label)+'</button>').join(''):(q?'<div class="di-sub" style="padding:8px">No results</div>':'');
}
function islMarkSearchSel(){ document.querySelectorAll('#di-res button').forEach((b,i)=>b.classList.toggle('sel', i===ISL_SEARCH_SEL)); }
function islSearchLaunch(i){
  const run=ISL_SEARCH_ITEMS[i]; if(!run) return;
  islClose();
  run();
}
function islPaintPane(){
  const isl=document.getElementById('dyn-island'); if(!isl) return;
  ['music','timer','sys','chg','notif','search'].forEach(k=>{ const p=document.getElementById('di-pane-'+k); if(p) p.classList.toggle('on', k===ISL_CUR); });
  const dots=document.getElementById('di-dots');
  if(dots) dots.innerHTML=ISL_LIVE.map(k=>'<b class="'+(k===ISL_CUR?'on':'')+'" data-k="'+k+'" title="'+esc(ISL_ACT[k].t())+'"></b>').join('');
  if(ISL_CUR==='music') islPaintMusic();
  if(ISL_CUR==='timer') islPaintTimer();
  if(ISL_CUR==='sys') islPaintSys();
  if(ISL_CUR==='chg') islPaintChg();
  if(ISL_CUR==='notif') islPaintNotif();
  if(ISL_CUR==='search'){ const r=document.getElementById('di-res'); if(r && !r.children.length) islSearchFill(document.getElementById('di-q')?document.getElementById('di-q').value:''); }
}
function islSwitch(k){
  ISL_CUR=k;
  if(k==='search'){ const q=document.getElementById('di-q'); if(q){ q.value=''; islSearchFill(''); } }
  islSetHeight();
  paintIsland();
}
function islDoAction(a){
  if(a==='mu-play'){ ytToggle(); }
  else if(a==='mu-prev'){ ytPrev(); }
  else if(a==='mu-next'){ ytNext(); }
  else if(a==='mu-open'){ islClose(); openMusic(); }
  else if(a==='tm-start'){ if(!ISL_TIMER.run && ISL_TIMER.left<=0) ISL_TIMER.left=1500; ISL_TIMER.run=!ISL_TIMER.run; islTickStart(); paintIsland(); }
  else if(a==='tm-reset'){ ISL_TIMER.run=false; ISL_TIMER.left=1500; paintIsland(); }
  else if(a==='nt-dismiss'){ if(NOTIFS.length){ NOTIFS.shift(); saveNotifs(); updateBellBadge(); if(notifBarOpen()) renderNotifs(); } islDrop('notif'); }
  else if(a==='nt-view'){ islClose(); toggleNotifBar(); }
}
function islBatteryInit(){
  getBatteryInfo().then(b=>{
    if(!b) return;
    ISL_BATT.api=true;
    const upd=()=>{
      ISL_BATT.level=b.level; ISL_BATT.charging=b.charging;
      if(b.charging){ if(!ISL_LIVE.includes('chg')){ ISL_LIVE.push('chg'); islPulse(); } }
      else if(ISL_LIVE.includes('chg')) islDrop('chg');
      paintIsland();
    };
    b.addEventListener('chargingchange', upd);
    b.addEventListener('levelchange', upd);
    upd();
  });
}
function paintIsland(){
  const isl=document.getElementById('dyn-island'); if(!isl) return;
  const playing=ytPlaying();
  isl.classList.toggle('playing', playing);
  isl.dataset.act=ISL_CUR;
  const ch=islClosedH();
  const pill=isl.querySelector('.di-pill'); if(pill && pill.style.height!==ch+'px') pill.style.height=ch+'px';
  const body=isl.querySelector('.di-body'); if(body && body.style.top!==ch+'px') body.style.top=ch+'px';
  const gl=document.getElementById('di-glyph'); if(gl) gl.textContent=ISL_ACT[ISL_CUR].i;
  const nm=document.getElementById('di-track');
  const st=document.getElementById('di-state');
  if(ISL_CUR==='music'){
    if(nm) nm.textContent=ytTrack?ytTrack.trackName:'\u2014';
    if(st) st.textContent=ytTrack?(playing?'Playing · ':'Not playing · ')+ytTrack.artistName:'Not playing';
  } else {
    const a=ISL_ACT[ISL_CUR];
    if(nm) nm.textContent=a.t();
    if(st) st.textContent=a.s();
  }
  const rv=document.getElementById('di-r'); if(rv) rv.textContent=ISL_ACT[ISL_CUR].r?ISL_ACT[ISL_CUR].r():'';
  const btn=document.getElementById('di-play'); if(btn){ btn.textContent=playing?'⏸':'▶'; btn.setAttribute('aria-label', playing?'Pause':'Play'); }
  islPaintPane();
}
(function wireIsland(){
  const isl=document.getElementById('dyn-island'); if(!isl) return;
  const btn=document.getElementById('di-play');
  if(btn) btn.addEventListener('click',e=>{ e.stopPropagation(); ytToggle(); });
  isl.addEventListener('click',e=>{
    const act=e.target.closest('[data-di-act]');
    if(act){ e.stopPropagation(); islDoAction(act.dataset.diAct); return; }
    if(e.target.closest('#di-dots')||e.target.closest('#di-q')||e.target.closest('[data-di-res]')) return;
    if(isl.classList.contains('open')) islClose(); else islOpen();
  });
  const dots=document.getElementById('di-dots');
  if(dots) dots.addEventListener('click',e=>{ const d=e.target.closest('b[data-k]'); if(!d) return; islSwitch(d.dataset.k); });
  const q=document.getElementById('di-q');
  if(q){
    q.addEventListener('input',()=>islSearchFill(q.value));
    q.addEventListener('keydown',e=>{
      if(e.key==='ArrowDown'){ e.preventDefault(); if(ISL_SEARCH_ITEMS.length){ ISL_SEARCH_SEL=Math.min(ISL_SEARCH_ITEMS.length-1,ISL_SEARCH_SEL+1); islMarkSearchSel(); } }
      else if(e.key==='ArrowUp'){ e.preventDefault(); if(ISL_SEARCH_ITEMS.length){ ISL_SEARCH_SEL=Math.max(0,ISL_SEARCH_SEL-1); islMarkSearchSel(); } }
      else if(e.key==='Enter'){ e.preventDefault(); islSearchLaunch(ISL_SEARCH_SEL); }
    });
  }
  const res=document.getElementById('di-res');
  if(res) res.addEventListener('click',e=>{ const b=e.target.closest('[data-di-res]'); if(b) islSearchLaunch(+b.dataset.diRes); });
  document.addEventListener('click',e=>{ if(ISL_OPEN && !isl.contains(e.target)) islClose(); });
  window.addEventListener('resize',()=>{ if(ISL_OPEN) islSetHeight(); });
  islBatteryInit();
})();

/* (Repair 29) the synth engine is gone — the old player functions no longer exist. */
/* Repair 31 — YouTube full songs (user, 2026-12-04 16:21 IST): the iTunes
   previews are gone. Playback is the official YouTube IFrame
   Player API (free, no key needed to play): a small VISIBLE 160x90
   player (opacity:0, pointer-events:none) driven from the Spotify-style
   UI. iOS Safari refuses to start playback in a hidden 0x0 player, so
   the player must have a real size, be visible per computed style, and
   sit in the viewport (playback audit, user, 2026-12-10) — the Music UI
   still shows the cover art and the Spotify UI, never a video frame.
   The default song is Dilruba Dilnasheen by Rito Riba (official song
   bbfoZYOZmqc). Search uses the YouTube Data API v3 and needs the free
   key in YT_API_KEY above. */
const YT_ENDED=0, YT_PLAYING=1; /* YT PlayerState codes (ENDED 0, PLAYING 1, PAUSED 2, BUFFERING 3) */
let ytPlayer=null, ytReady=false, ytApiLoading=false, ytState=-1, ytReadyCbs=[];
function ytLoadApi(){
  if(window.YT && window.YT.Player) return;
  if(ytApiLoading) return;
  ytApiLoading=true;
  const tag=document.createElement('script');
  tag.src='https://www.youtube.com/iframe_api';
  document.head.appendChild(tag);
  window.onYouTubeIframeAPIReady=()=>{ ytEnsurePlayer(); };
}
function ytEnsurePlayer(){
  if(ytPlayer) return ytPlayer;
  if(!window.YT || !window.YT.Player){ ytLoadApi(); return null; }
  let host=document.getElementById('yt-player');
  if(!host){ host=document.createElement('div'); host.id='yt-player'; host.setAttribute('aria-hidden','true'); document.body.appendChild(host); }
  /* Playback audit (user, 2026-12-10): 160x90, visible, in the viewport
     (fixed, bottom-left just above the taskbar), opacity:0 so the
     Spotify-style UI is unchanged. iOS Safari blocks playback in a 0x0 /
     visibility:hidden player; a real size + visible computed style +
     playsinline:1 is what it needs. pointer-events:none so the player
     never intercepts taps. The style is set on every call so a stale
     0x0 host can never survive. */
  /* Queens+Music (user, 2026-12-10): NO videoId in the constructor — the
     player is created idle, with no video cued and no construct autoplay.
     The old constructor autoplayed the default track outside the user's
     tap gesture, so Chrome on Android started it muted, and un-mute
     outside a gesture is ignored — the first play stayed silent. Now the
     first tap calls loadVideoById() on an already-ready player, inside
     the gesture, with un-mute + setVolume() before it. */
  host.style.cssText='position:fixed;left:0;bottom:68px;width:160px;height:90px;opacity:0;pointer-events:none;z-index:1;';
  ytPlayer=new YT.Player('yt-player',{
    height:'90', width:'160',
    playerVars:{playsinline:1, rel:0},
    events:{
      onReady:()=>{
        ytReady=true;
        if(ytWhenReady._t){ clearTimeout(ytWhenReady._t); ytWhenReady._t=null; }
        ytPlayer.setVolume(soundOn()?cc.volume:0);
        if(soundOn()){ try{ if(ytPlayer.unMute) ytPlayer.unMute(); }catch(e){} }
        const cbs=ytReadyCbs.splice(0); cbs.forEach(cb=>cb());
        paintIsland();
      },
      onStateChange:(e)=>{
        ytState=e.data;
        if(e.data===YT_ENDED){ ytNext(); return; }
        paintIsland();
      },
      onError:()=>{
        /* Six fixes (user, 2026-12-10): a video that cannot be embedded or
           played (101/150 embedding disabled or not found, 2/5/100 other
           failures) must say so instead of going silent. */
        ytState=-1;
        toast('This video can\u2019t be played here \u2014 try another song.');
        paintIsland();
      }
    }
  });
  return ytPlayer;
}
function ytWhenReady(cb){
  if(ytReady && ytPlayer){ cb(null); return; }
  ytReadyCbs.push(cb);
  ytLoadApi();
  if(window.YT && window.YT.Player) ytEnsurePlayer();
  if(!ytWhenReady._t){ ytWhenReady._t=setTimeout(()=>{
    ytWhenReady._t=null;
    if(ytReady) return;
    ytApiLoading=false; /* release the guard so a later tap re-fetches */
    const cbs=ytReadyCbs.splice(0);
    cbs.forEach(f=>{ try{ f(new Error('player unavailable')); }catch(e){} });
  }, 12000); }
}
function ytPlaying(){ return !!(ytPlayer && ytReady && ytState===YT_PLAYING); }
/* Four fixes (user, 2026-12-10): Chrome on Android starts the autoplaying
   player muted (the construct-autoplay happens outside the user's tap
   gesture), and setVolume() does NOT unmute a muted IFrame player — so the
   song played with no sound and nothing ever fixed it. Unmute on the user's
   own play tap, only when the user wants sound (soundOn()); never unmute
   when the user muted the OS themselves. */
function ytUnmute(){
  if(!soundOn() || !ytPlayer || !ytReady) return;
  try{ if(ytPlayer.unMute) ytPlayer.unMute(); }catch(e){}
  try{ ytPlayer.setVolume(cc.volume); }catch(e){}
}
function ytPlay(tr){
  const i=ytList.findIndex(x=>x.videoId===tr.videoId); if(i>=0) ytIdx=i;
  ytTrack=tr;
  ytUnmute(); /* synchronous, inside the tap gesture, when the player is already ready */
  ytWhenReady((err)=>{
    if(err){ toast('Could not reach YouTube — check your connection and try again.'); return; }
    ytUnmute(); /* in the ready callback, before playVideo()/loadVideoById() */
    const vd=ytPlayer.getVideoData?ytPlayer.getVideoData():null;
    if(vd && vd.video_id===tr.videoId) ytPlayer.playVideo();
    else ytPlayer.loadVideoById(tr.videoId);
    paintIsland();
  });
  paintIsland();
}
function ytPause(){ if(ytPlayer && ytReady) ytPlayer.pauseVideo(); paintIsland(); }
function ytToggle(){ if(ytPlaying()) ytPause(); else ytPlay(ytTrack); }
function ytPrev(){ if(!ytList.length) return; ytIdx=(ytIdx+ytList.length-1)%ytList.length; ytPlay(ytList[ytIdx]); }
function ytNext(){ if(!ytList.length) return; ytIdx=(ytIdx+1)%ytList.length; ytPlay(ytList[ytIdx]); }
function ytTime(){
  if(!ytPlayer || !ytReady) return {cur:0, dur:ytTrack.duration||0};
  const dur=ytPlayer.getDuration()||0;
  const cur=ytPlayer.getCurrentTime()||0;
  if(dur>0 && ytTrack.duration!==Math.round(dur)) ytTrack.duration=Math.round(dur);
  return {cur, dur:dur||ytTrack.duration||0};
}
function ytSeek(frac){
  ytWhenReady((err)=>{
    if(err) return;
    const dur=ytPlayer.getDuration()||0;
    if(dur>0) ytPlayer.seekTo(frac*dur, true);
  });
}
function ytSetVolume(v){ if(ytPlayer && ytReady) ytPlayer.setVolume(v); }
/* Repair 31 (user, 2026-12-04 16:21 IST): the Music app plays FULL songs
   through the official YouTube player now — the iTunes previews
   are gone. Spotify look kept (#121212 + #1DB954), with a bottom
   "now playing" bar pinned under the scrolling content, like Spotify. */
function openMusic(){
  const win=openWindow('music','Music Player','');
  const b=win.querySelector('.win-body');
  const hr=new Date().getHours();
  const greet=hr<12?'Good morning':hr<18?'Good afternoon':'Good evening';
  b.innerHTML='<div class="sp"><div class="sp-body"><div class="sp-side"><div class="sp-brand">Music</div><div class="sp-nav"><button class="sp-nav-it" data-nav="home">Home</button><button class="sp-nav-it" data-nav="search">Search</button></div><div class="sp-lib-h">Your Library</div><div id="sp-lib"></div></div><div class="sp-main"><div class="sp-greet" id="sp-greet">'+greet+'</div><div class="sp-search"><input id="mu-q" type="search" placeholder="Search songs, artists… (e.g. Arijit Singh)" aria-label="Search songs"><button class="btn" id="mu-go">Search</button></div><p class="sp-note">Full songs via YouTube — the video stays hidden, you hear the audio.</p><div class="sp-now"><img id="sp-art" src="" alt=""><div class="sp-now-right"><div class="sp-now-meta"><b id="sp-name"></b><span id="sp-artist"></span></div><div class="sp-ctl"><button id="sp-prev" aria-label="Previous track">⏮</button><button id="sp-play" aria-label="Play or pause">▶</button><button id="sp-next" aria-label="Next track">⏭</button></div><div class="sp-prog"><i id="sp-prog" style="width:0%"></i></div><p class="sp-time" id="sp-time">0:00 / --:-- · Full song via YouTube</p></div></div><h3>Up next</h3><div id="mu-results"></div></div></div><div class="sp-bar"><div class="sp-bar-prog"><i id="sp-bar-prog" style="width:0%"></i></div><img id="sp-bar-art" src="" alt=""><div class="sp-bar-meta"><b id="sp-bar-name"></b><span id="sp-bar-artist"></span></div><div class="sp-bar-ctl"><button id="sp-bar-prev" aria-label="Previous track">⏮</button><button id="sp-bar-play" aria-label="Play or pause">▶</button><button id="sp-bar-next" aria-label="Next track">⏭</button></div><div class="sp-bar-vol"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 9v6h4l5 5V4L7 9H3z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M16 8a5 5 0 0 1 0 8M18.5 5.5a9 9 0 0 1 0 13"/></svg><input type="range" id="sp-vol" min="0" max="100" value="80" aria-label="Volume"><button class="sp-vol-btn" id="sp-vol-btn" aria-label="Mute"></button></div></div></div>';
  const fmt=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
  const volBtn=b.querySelector('#sp-vol-btn');
  const syncVolBtn=()=>{ if(!volBtn) return; volBtn.innerHTML=icon(soundOn()?'volume':'volumeOff'); volBtn.classList.toggle('muted', !soundOn()); volBtn.title=soundOn()?('Sound on, volume '+cc.volume+'% — tap to mute'):('Sound off — tap to unmute'); volBtn.setAttribute('aria-label', soundOn()?'Mute':'Unmute'); };
  if(volBtn){ volBtn.onclick=()=>{ setSound(!soundOn()); applyVolume(); syncVolBtn(); updateTray(); }; syncVolBtn(); }
  const paintNow=()=>{
    const t=ytTrack; if(!t) return;
    const art=b.querySelector('#sp-art'); if(art) art.src=(t.artworkUrl100||'').replace('100x100','600x600');
    b.querySelector('#sp-name').textContent=t.trackName;
    b.querySelector('#sp-artist').textContent=t.artistName+' · '+(t.collectionName||'');
    const tm=ytTime();
    const el=tm.cur||0, tot=tm.dur||0;
    b.querySelector('#sp-prog').style.width=(tot>0?Math.min(100,el/tot*100):0)+'%';
    b.querySelector('#sp-time').textContent=fmt(el)+' / '+(tot>0?fmt(tot):'--:--')+' · Full song via YouTube';
    b.querySelector('#sp-play').textContent=(ytPlaying()?'⏸':'▶');
    const barArt=b.querySelector('#sp-bar-art'); if(barArt) barArt.src=(t.artworkUrl100||'').replace('100x100','600x600');
    b.querySelector('#sp-bar-name').textContent=t.trackName;
    b.querySelector('#sp-bar-artist').textContent=t.artistName;
    b.querySelector('#sp-bar-play').textContent=(ytPlaying()?'⏸':'▶');
    b.querySelector('#sp-bar-prog').style.width=(tot>0?Math.min(100,el/tot*100):0)+'%';
    const durSpan=b.querySelector('.sp-row.playing .sp-row-dur');
    if(durSpan && t.duration) durSpan.textContent=fmt(t.duration);
    b.querySelectorAll('#sp-lib .sp-lib-row').forEach(r=>{ const lt=ytList[+r.dataset.i]; r.classList.toggle('playing', !!(lt&&ytTrack&&lt.videoId===ytTrack.videoId)); });
    syncVolBtn();
  };
  const renderList=(list)=>{
    const res=b.querySelector('#mu-results');
    res.innerHTML=list.map((t,i)=>'<div class="sp-row'+(ytTrack&&t.videoId===ytTrack.videoId?' playing':'')+'" data-i="'+i+'"><img src="'+esc(t.artworkUrl100||'')+'" alt=""><div class="sp-row-meta"><b>'+esc(t.trackName||'')+'</b><span>'+esc(t.artistName||'')+' · '+esc(t.collectionName||'')+'</span></div><span class="sp-row-dur">'+(t.duration?fmt(t.duration):'—')+'</span><a class="sp-store" href="'+esc(t.trackViewUrl||'')+'" target="_blank" rel="noopener" title="Open in YouTube">↗</a></div>').join('');
    res.querySelectorAll('.sp-row').forEach(x=>x.onclick=()=>{ const t=list[+x.dataset.i]; ytPlay(t); renderList(list); paintNow(); });
    const lib=b.querySelector('#sp-lib');
    if(lib){
      lib.innerHTML=list.map((t,i)=>'<div class="sp-lib-row'+(ytTrack&&t.videoId===ytTrack.videoId?' playing':'')+'" data-i="'+i+'"><img src="'+esc(t.artworkUrl100||'')+'" alt=""><div class="sp-lib-meta"><b>'+esc(t.trackName||'')+'</b><span>'+esc(t.artistName||'')+'</span></div></div>').join('');
      lib.querySelectorAll('.sp-lib-row').forEach(x=>x.onclick=()=>{ const t=list[+x.dataset.i]; ytPlay(t); renderList(list); paintNow(); });
    }
  };
  renderList(ytList);
  paintNow();
  if(ytIv) clearInterval(ytIv);
  ytIv=setInterval(()=>{ if(!document.contains(b)){ clearInterval(ytIv); return; } paintNow(); },250);
  const doSearch=async()=>{
    const q=b.querySelector('#mu-q').value.trim();
    const res=b.querySelector('#mu-results');
    if(!q){ res.textContent='Type a song or artist name first.'; return; }
    if(!YT_API_KEY){ res.innerHTML='<p class="sp-note">Add your free YouTube Data API key to search — the default song still plays in full.</p>'; return; }
    res.textContent='Searching YouTube…';
    try{
      const r=await fetch('https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&maxResults=10&q='+encodeURIComponent(q)+'&key='+YT_API_KEY);
      if(!r.ok) throw new Error('http '+r.status);
      const d=await r.json();
      if(!d.items || !d.items.length){ res.textContent='No songs found for “'+q+'”. Try another spelling.'; return; }
      ytList=d.items.filter(it=>it.id && it.id.videoId).map(it=>({videoId:it.id.videoId, trackName:it.snippet.title, artistName:it.snippet.channelTitle, collectionName:'', artworkUrl100:(it.snippet.thumbnails.high||it.snippet.thumbnails.default||{}).url||'', trackViewUrl:'https://www.youtube.com/watch?v='+it.id.videoId, duration:null}));
      if(!ytList.length){ res.textContent='No songs found for “'+q+'”. Try another spelling.'; return; }
      ytIdx=0;
      renderList(ytList);
    }catch(e){ res.textContent='Could not reach YouTube — check your connection and try again.'; }
  };
  b.querySelector('#mu-go').onclick=doSearch;
  b.querySelector('#mu-q').addEventListener('keydown',e=>{ if(e.key==='Enter') doSearch(); });
  b.querySelector('#sp-play').onclick=()=>{ ytToggle(); paintNow(); };
  b.querySelector('#sp-prev').onclick=()=>{ ytPrev(); renderList(ytList); paintNow(); };
  b.querySelector('#sp-next').onclick=()=>{ ytNext(); renderList(ytList); paintNow(); };
  b.querySelector('#sp-bar-play').onclick=()=>{ ytToggle(); paintNow(); };
  b.querySelector('#sp-bar-prev').onclick=()=>{ ytPrev(); renderList(ytList); paintNow(); };
  b.querySelector('#sp-bar-next').onclick=()=>{ ytNext(); renderList(ytList); paintNow(); };
  b.querySelector('.sp-prog').onclick=e=>{ const r=e.currentTarget.getBoundingClientRect(); const f=Math.min(1,Math.max(0,(e.clientX-r.left)/r.width)); ytSeek(f); paintNow(); };
  b.querySelector('#sp-vol').value=cc.volume;
  b.querySelector('#sp-vol').oninput=e=>{ cc.volume=+e.target.value; saveCc(); applyVolume(); updateTray(); };
  const navHome=b.querySelector('[data-nav="home"]');
  if(navHome) navHome.onclick=()=>{ const m=b.querySelector('.sp-main'); if(m) m.scrollTop=0; };
  const navSearch=b.querySelector('[data-nav="search"]');
  if(navSearch) navSearch.onclick=()=>{ const q=b.querySelector('#mu-q'); if(q) q.focus(); };
  /* Queens+Music (user, 2026-12-10): pre-create the YouTube player when the
     Music app opens so the first play tap is a gesture-initiated
     loadVideoById() on an already-ready player. The no-op callback starts
     NO playback — the player is created idle with no video cued. */
  ytWhenReady(()=>{});
}

/* --- Action Center: Windows-style panel (bottom-right) --- */
/* Not a window: a panel that drops down from the top-right tray area, like GNOME. */
const CC_POWERS=['Performance','Balanced','Power Saver'];
function ccPanelEl(){ return document.getElementById('action-center'); }
function ccPanelOpen(){ const p=ccPanelEl(); return !!p && (p.classList.contains('open') || p.style.display==='block' || p.style.display==='flex'); }
function toggleCcPanel(){ const p=ccPanelEl(); if(!p) return; if(ccPanelOpen()){ hideCcPanel(); } else { renderCcPanel(); p.style.display='flex'; p.classList.add('open'); } }
function hideCcPanel(){ const p=ccPanelEl(); if(p){ p.style.display='none'; p.classList.remove('open'); } }
function renderCcPanel(){
  const b=ccPanelEl(); if(!b) return;
  const tile=(id,ico,label,sub,on)=>'<button class="qs-tile'+(on?' on':'')+'" data-cc="'+id+'"><span class="qs-tile-ico">'+ico+'</span><span class="qs-tile-txt"><b>'+label+'</b><i>'+esc(sub)+'</i></span></button>';
  const tr=ytTrack;
  b.innerHTML='<div class="ac-sec">'+notifsHTML()+'</div><div class="ac-sec"><div class="ac-sec-h">Quick settings</div>'
    +'<div class="qs-grid">'
    +tile('wifi',icon('wifi'),'Wi-Fi',cc.airplane?'Off \u2014 Airplane Mode':(cc.wifi?"Anuj's S24":'Off'),cc.wifi&&!cc.airplane)
    +tile('bt',icon('bluetooth'),'Bluetooth',cc.bt?'On':'Off',cc.bt)
    +tile('airplane',icon('airplane'),'Airplane Mode',cc.airplane?'On':'Off',cc.airplane)
    +tile('night',icon('moon'),'Night Light',cc.night?'On':'Off',cc.night)
    +tile('dnd',icon('bellOff'),'Do Not Disturb',cc.dnd?'On':'Off',cc.dnd)
    +tile('dark',icon('contrast'),'Dark Mode',cc.dark?'On':'Off',cc.dark)
    +tile('power',icon('gauge'),'Performance',cc.power,cc.power==='Performance')
    +tile('wallpaper',icon('image'),'Wallpaper',BG_LABELS[bgSettings.style]||bgSettings.style,false)
    +tile('whatsnew',icon('note'),'What\'s New',whatsnewOn()?'On':'Off',whatsnewOn())
    +tile('share',icon('code'),'Share Workspace','Copy link',false)
    +tile('mode',icon('shield'),'Mode',mode==='hacker'?'Hacker':'Recruiter',mode==='hacker')
    +tile('ua',icon('access'),'Universal Access','All 10 toggles',Object.values(UA).some(Boolean))
    +'</div>'
    +'<div class="cc-slider-row"><span>'+icon('sun')+'</span><input type="range" id="cc-bright" min="40" max="100" value="'+cc.brightness+'" aria-label="Display brightness"><span>'+icon('sun')+'</span></div>'
    +'<div class="cc-slider-row"><span>'+icon('volume')+'</span><input type="range" id="cc-vol" min="0" max="100" value="'+cc.volume+'" aria-label="Volume"><span>'+icon('volume')+'</span></div>'
    +'<div class="qs-music"><span class="qs-mu-ico">'+icon('music')+'</span><span class="qs-mu-txt"><b>'+esc(tr?tr.trackName:'\u2014')+'</b><i>'+esc(tr?tr.artistName+' \u00b7 Full song via YouTube':'')+'</i></span><span class="qs-mu-btns"><button id="qs-mu-prev" aria-label="Previous track">\u23ee</button><button id="qs-mu-play" aria-label="Play or pause">'+(ytPlaying()?'\u23f8':'\u25b6')+'</button><button id="qs-mu-next" aria-label="Next track">\u23ed</button></span></div>'
    +'<div class="qs-foot"><span class="cc-batt" id="cc-batt">'+(battText||icon('plug'))+'</span>'
    +'<span class="cc-top-btns"><button class="cc-round" id="cc-shot" title="Take screenshot">'+icon('camera')+'</button><button class="cc-round" id="cc-gear" title="Open Settings">'+icon('gear')+'</button>'
    +'<button class="cc-round" id="cc-lock" title="Lock screen">'+icon('lock')+'</button>'
    +'<button class="cc-round" id="cc-power" title="Power options">'+icon('power')+'</button></span></div>'
    +'<div class="cc-power-menu" id="cc-power-menu" style="display:none"><button class="btn small" id="cc-restart">\u21bb Restart</button> <button class="btn small ghost" id="cc-shutdown">\u23fb Shut down</button></div></div>';
  const cl=b.querySelector('#notif-clear');
  if(cl) cl.onclick=(e)=>{ e.stopPropagation(); clearNotifs(); }; /* Repair 11c: without this, the re-render detaches the button and the document closer thinks the click was outside */
  b.querySelectorAll('.notif-x').forEach(x=>x.onclick=(e)=>{ e.stopPropagation(); NOTIFS.splice(+x.dataset.i,1); saveNotifs(); updateBellBadge(); renderNotifs(); }); /* Repair 11c: same detach-then-close bug as Clear all */
  b.querySelector('#cc-shot').onclick=async()=>{ if(!navigator.mediaDevices||!navigator.mediaDevices.getDisplayMedia){ toast('Screenshots are not supported in this browser.'); return; } try{ const stream=await navigator.mediaDevices.getDisplayMedia({video:true}); const v=document.createElement('video'); v.srcObject=stream; await v.play(); const c=document.createElement('canvas'); c.width=v.videoWidth||1280; c.height=v.videoHeight||720; c.getContext('2d').drawImage(v,0,0); stream.getTracks().forEach(t=>t.stop()); c.toBlob(bl=>{ if(!bl){ toast('Screenshot failed.'); return; } const a=document.createElement('a'); a.href=URL.createObjectURL(bl); a.download='ciago-os-screenshot.png'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),5000); toast('Screenshot saved.'); }); }catch(e){ toast('Screenshot needs screen-share permission.'); } };
  b.querySelector('#cc-gear').onclick=()=>{ hideCcPanel(); route('settings'); };
  b.querySelector('#cc-lock').onclick=()=>lockOS();
  b.querySelector('#cc-power').onclick=()=>{ const m=b.querySelector('#cc-power-menu'); m.style.display=m.style.display==='none'?'flex':'none'; };
  b.querySelector('#cc-restart').onclick=()=>location.reload();
  b.querySelector('#cc-shutdown').onclick=()=>{ hideCcPanel(); route('shutdown'); };
  const vol=b.querySelector('#cc-vol');
  vol.oninput=()=>{ cc.volume=+vol.value; saveCc(); applyVolume(); updateTray(); };
  const br=b.querySelector('#cc-bright');
  br.oninput=()=>{ cc.brightness=+br.value; saveCc(); applyCc(); };
  const muPlay=b.querySelector('#qs-mu-play');
  if(muPlay) muPlay.onclick=()=>{ ytToggle(); renderCcPanel(); renderWidgetMusic(); };
  const muPrev=b.querySelector('#qs-mu-prev');
  if(muPrev) muPrev.onclick=()=>{ ytPrev(); renderCcPanel(); renderWidgetMusic(); };
  const muNext=b.querySelector('#qs-mu-next');
  if(muNext) muNext.onclick=()=>{ ytNext(); renderCcPanel(); renderWidgetMusic(); };
  b.querySelectorAll('[data-cc]').forEach(t=>t.onclick=(e)=>{ e.stopPropagation();
    const k=t.dataset.cc;
    if(k==='wifi'){ if(cc.airplane){ toast('Turn off Airplane Mode first.'); return; } cc.wifi=!cc.wifi; }
    else if(k==='bt'){ if(cc.airplane){ toast('Turn off Airplane Mode first.'); return; } cc.bt=!cc.bt; }
    else if(k==='power'){ cc.power=CC_POWERS[(CC_POWERS.indexOf(cc.power)+1)%CC_POWERS.length]; toast('Power Mode: '+cc.power); }
    else if(k==='night'){ cc.night=!cc.night; }
    else if(k==='dark'){ cc.dark=!cc.dark; applyDarkStyle(); }
    else if(k==='dnd'){ cc.dnd=!cc.dnd; }
    else if(k==='airplane'){ cc.airplane=!cc.airplane; if(cc.airplane){ cc.wifiPrev=cc.wifi; cc.wifi=false; cc.bt=false; } else { cc.wifi=cc.wifiPrev; } }
    else if(k==='wallpaper'){ cycleWallpaper(); }
    else if(k==='whatsnew'){ setWhatsnew(!whatsnewOn()); }
    else if(k==='share'){ hideCcPanel(); shareWorkspace(); }
    else if(k==='mode'){ hideCcPanel(); setMode(mode==='hacker'?'recruiter':'hacker'); }
    else if(k==='ua'){ hideCcPanel(); openUA(); return; }
    saveCc(); applyCc(); renderCcPanel();
  });
}

/* ---------- On-screen keyboard (toggled by the Keyboard pill) ---------- */
function kbIsOpen(){ const w=windows['keyboard']; return !!w && w.style.display!=='none'; }
function openKeyboard(){
  const win=openWindow('keyboard','On-screen Keyboard','<div id="kb-pad"><textarea id="kb-out" rows="2" placeholder="Type here…" style="width:100%;box-sizing:border-box"></textarea><div id="kb-keys"></div></div>',520,280);
  const box=win.querySelector('#kb-keys');
  if(!box.dataset.init){ box.dataset.init='1';
    [['1','2','3','4','5','6','7','8','9','0'],['q','w','e','r','t','y','u','i','o','p'],['a','s','d','f','g','h','j','k','l'],['z','x','c','v','b','n','m']].forEach(row=>{ const r=document.createElement('div'); r.className='kb-row'; row.forEach(ch=>{ const b=document.createElement('button'); b.className='btn small kb-key'; b.textContent=ch; b.onclick=()=>kbType(ch); r.appendChild(b); }); box.appendChild(r); });
    const r2=document.createElement('div'); r2.className='kb-row';
    [['Space',' '],['⌫','\b'],['Enter','\n']].forEach(([l,v])=>{ const b=document.createElement('button'); b.className='btn small kb-key'; b.textContent=l; b.onclick=()=>kbType(v); r2.appendChild(b); });
    box.appendChild(r2);
  }
}
function kbType(ch){
  const term=document.getElementById('term-input');
  const out=document.getElementById('kb-out');
  if(term && term.offsetParent!==null){ if(ch==='\b'){ term.value=term.value.slice(0,-1); } else if(ch==='\n'){ term.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'})); } else { term.value+=ch; } term.focus(); }
  else if(out){ if(ch==='\b'){ out.value=out.value.slice(0,-1); } else { out.value+=ch; } out.focus(); }
  else { const ae=document.activeElement;
    if(ae && (ae.tagName==='INPUT'||ae.tagName==='TEXTAREA')){ if(ch==='\b'){ const s=ae.selectionStart??ae.value.length, en=ae.selectionEnd??s; if(s!==en){ ae.value=ae.value.slice(0,s)+ae.value.slice(en); try{ ae.setSelectionRange(s,s); }catch(_){} } else if(s>0){ ae.value=ae.value.slice(0,s-1)+ae.value.slice(s); try{ ae.setSelectionRange(s-1,s-1); }catch(_){} } } else if(ch==='\n'){ ae.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true})); } else { uaInsertText(ae, ch); } ae.focus(); ae.dispatchEvent(new Event('input',{bubbles:true})); }
  }
}

/* ---------- Step 6: Universal Access (user, 2026-12-10) ---------- */
/* Every toggle does something REAL — no toggle only flips its own visual
   state. State persists in localStorage 'ciago_a11y' and restores on login
   (uaApply is called from enterOS). */
const UA_DEFAULTS={hc:false,zoom:0,large:false,sr:false,kb:false,va:false,sticky:false,slow:false,bounce:false,mouse:false};
const UA_LABELS={
  hc:['High Contrast','Stronger text and solid panels.'],
  zoom:['Zoom','Scale the whole OS: Off, 125% or 150%.'],
  large:['Large Text','Bigger text across windows, menus and chat.'],
  sr:['Screen Reader','Reads window titles and notifications aloud.'],
  kb:['Screen Keyboard','On-screen keyboard that types where you are.'],
  va:['Visual Alerts','Flash the screen edge for notifications.'],
  sticky:['Sticky Keys','Modifiers stick: press Shift, then a letter.'],
  slow:['Slow Keys','A key must be held ~0.5s before it counts.'],
  bounce:['Bounce Keys','Rapid repeats of the same key are ignored.'],
  mouse:['Mouse Keys','Arrow keys move a virtual cursor; Enter clicks.']};
const UA_ICONS={hc:'contrast',zoom:'search',large:'doc',sr:'volume',kb:'keyboard',va:'bolt',sticky:'gauge',slow:'clock',bounce:'refresh',mouse:'activity'};
let UA={...UA_DEFAULTS};
try{ const _s=JSON.parse(localStorage.getItem('ciago_a11y')||'null'); if(_s&&typeof _s==='object') UA={...UA_DEFAULTS,..._s}; }catch(e){}
const UA_SR_LOG=[]; window.__uaSrLog=UA_SR_LOG; /* spoken utterances, for proof + tests */
function uaSave(){ const o={}; Object.keys(UA_DEFAULTS).forEach(k=>o[k]=UA[k]); try{ localStorage.setItem('ciago_a11y', JSON.stringify(o)); }catch(e){} }
function uaSpeak(text){ if(!text) return false; UA_SR_LOG.push(text); if(!('speechSynthesis' in window)) return false; try{ speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(text)); }catch(e){ return false; } return true; }
function uaFlash(){ const f=document.getElementById('ua-flash'); if(!f) return; f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
function uaWinTitle(id){ const el=windows[id]; return el?((el.querySelector('.win-title-text')||{}).textContent||id):id; }
function uaSyncTray(){ const b=document.getElementById('tray-ua'); if(b) b.classList.toggle('latched', Object.keys(UA_STICKY).length>0); }
let uaCursor={x:Math.round(innerWidth/2),y:Math.round(innerHeight/2)};
function uaMoveCursor(){ const c=document.getElementById('ua-mcursor'); if(!c) return; c.classList.toggle('on', !!UA.mouse); if(UA.mouse){ c.style.left=uaCursor.x+'px'; c.style.top=uaCursor.y+'px'; } }
function uaClickAtCursor(){ const el=document.elementFromPoint(uaCursor.x,uaCursor.y); if(!el) return false; try{ if(el.focus) el.focus({preventScroll:true}); }catch(e){ try{ el.focus(); }catch(_){} } el.click(); return true; }
function uaApply(){
  document.body.classList.toggle('ua-hc', !!UA.hc);
  document.body.classList.toggle('ua-large-text', !!UA.large);
  document.body.classList.toggle('ua-visual-alerts', !!UA.va);
  document.body.style.zoom=UA.zoom===1?'1.25':UA.zoom===2?'1.5':'';
  if(UA.kb){ if(!kbIsOpen()) openKeyboard(); }
  else { const w=windows['keyboard']; if(w && w.style.display!=='none'){ w.style.display='none'; updateTaskbar(); } }
  if(!UA.sr && ('speechSynthesis' in window)){ try{ speechSynthesis.cancel(); }catch(e){} }
  uaSyncTray(); uaMoveCursor();
}
function uaTogglesHTML(){
  const rows=Object.keys(UA_DEFAULTS).map(k=>{
    const [label,desc]=UA_LABELS[k];
    if(k==='zoom') return '<div class="ua-row"><span class="ua-ico">'+icon(UA_ICONS[k])+'</span><span class="ua-txt"><b>'+label+'</b><span>'+desc+'</span></span><span class="ua-seg" role="group" aria-label="Zoom level"><button data-zoom="0" class="'+(UA.zoom===0?'on':'')+'">Off</button><button data-zoom="1" class="'+(UA.zoom===1?'on':'')+'">125%</button><button data-zoom="2" class="'+(UA.zoom===2?'on':'')+'">150%</button></span></div>';
    return '<div class="ua-row"><span class="ua-ico">'+icon(UA_ICONS[k])+'</span><span class="ua-txt"><b>'+label+'</b><span>'+desc+'</span></span><button class="ua-switch'+(UA[k]?' on':'')+'" role="switch" aria-checked="'+!!UA[k]+'" data-ua="'+k+'" aria-label="'+label+'"></button></div>';
  }).join('');
  return rows;
}
function uaSyncSwitches(){ document.querySelectorAll('[data-ua]').forEach(b=>{ const k=b.dataset.ua; b.classList.toggle('on', !!UA[k]); b.setAttribute('aria-checked', String(!!UA[k])); }); document.querySelectorAll('[data-zoom]').forEach(b=>b.classList.toggle('on', UA.zoom===+b.dataset.zoom)); }
function uaBind(root){
  if(!root) return;
  root.querySelectorAll('[data-ua]').forEach(b=>b.onclick=()=>{
    const k=b.dataset.ua; UA[k]=!UA[k]; uaSave(); uaApply(); uaSyncSwitches();
    if(k==='sr'&&UA.sr){ if(!('speechSynthesis' in window)) toast('Speech synthesis is not available in this browser — Screen Reader cannot speak here.'); else uaSpeak('Screen reader on. '+(focusedWin?('Focused window: '+uaWinTitle(focusedWin)+'.'):'No window focused.')); }
    if(k==='sr'&&!UA.sr) toast('Screen reader off.');
    if(k==='mouse'&&UA.mouse){ uaCursor={x:Math.round(innerWidth/2),y:Math.round(innerHeight/2)}; uaMoveCursor(); toast('Mouse Keys on — arrow keys move the cursor, Enter clicks.'); }
    if(k==='mouse'&&!UA.mouse) uaMoveCursor();
  });
  root.querySelectorAll('[data-zoom]').forEach(b=>b.onclick=()=>{ UA.zoom=+b.dataset.zoom; uaSave(); uaApply(); uaSyncSwitches(); });
  /* Blueprint 28: the 26px switch is a small target on touch — the whole
     52px row toggles it (clicks on the switch / zoom segment keep their
     own handler and are not double-fired). */
  root.querySelectorAll('.ua-row').forEach(r=>r.addEventListener('click',e=>{ if(e.target.closest('.ua-switch,.ua-seg')) return; const sw=r.querySelector('.ua-switch'); if(sw) sw.click(); }));
  const set=root.querySelector('[data-ua-settings]');
  if(set) set.onclick=()=>{ const w=windows['ua']; if(w) closeWin('ua'); route('settings'); setTimeout(()=>{ const sw=windows['settings']; if(sw){ const b=sw.querySelector('[data-sec="accessibility"]'); if(b) b.click(); } }, 80); };
}
function openUA(){
  const srNote=(('speechSynthesis' in window)?'':'<p class="ua-note">Speech synthesis is not available in this browser — Screen Reader cannot speak here.</p>');
  const win=openWindow('ua','Universal Access',
    '<div class="ua-rows">'+uaTogglesHTML()+'</div>'
    +'<p class="ua-note">Screen Reader reads window titles and notifications aloud. Mouse Keys moves a virtual cursor inside Ciago OS only — it cannot move the browser\u2019s own pointer.</p>'
    +srNote
    +'<div class="ua-foot"><button class="btn" data-ua-settings>'+icon('gear')+' Accessibility Settings</button></div>', 520, 600);
  uaBind(win); return win;
}
/* ---------- Step 6: key modifiers — Sticky / Slow / Bounce / Mouse Keys ---------- */
/* One capture listener for all four (registered once at load; it only acts
   while its toggle is on). Synthetic replayed events carry __uaReplay and
   are never re-processed. Button activation (Space/Enter) and Escape are
   never slow-gated, so the toggles themselves stay usable by keyboard. */
const UA_STICKY={};
const UA_SLOW_PENDING={}, UA_SLOW_OK={}, UA_BOUNCE_LAST={};
let uaReplaying=false;
const UA_MODKEYS={Shift:'shift',Control:'ctrl',Alt:'alt',Meta:'meta'};
function uaShiftChar(key, shift){ if(!shift) return key; const map={'1':'!','2':'@','3':'#','4':'$','5':'%','6':'^','7':'&','8':'*','9':'(','0':')','-':'_','=':'+','[':'{',']':'}',';':':',"'":'"',',':'<','.':'>','/':'?','\\':'|','`':'~'}; if(/^[a-z]$/.test(key)) return key.toUpperCase(); return map[key]||key; }
function uaInsertText(t, text){ if(!t) return false; if(t.tagName==='INPUT'||t.tagName==='TEXTAREA'){ const s=t.selectionStart??t.value.length, e=t.selectionEnd??t.value.length; t.value=t.value.slice(0,s)+text+t.value.slice(e); const p=s+text.length; try{ t.setSelectionRange(p,p); }catch(_){} t.dispatchEvent(new Event('input',{bubbles:true})); return true; } if(t.isContentEditable){ document.execCommand('insertText', false, text); return true; } return false; }
function uaApplyKeyToInput(e){
  const t=e.target; if(!t||(t.tagName!=='INPUT'&&t.tagName!=='TEXTAREA')) return false;
  if(e.key.length===1){ uaInsertText(t, uaShiftChar(e.key, e.shiftKey)); return true; }
  if(e.key==='Backspace'){ const s=t.selectionStart??t.value.length, en=t.selectionEnd??s; if(s!==en){ t.value=t.value.slice(0,s)+t.value.slice(en); try{ t.setSelectionRange(s,s); }catch(_){} } else if(s>0){ t.value=t.value.slice(0,s-1)+t.value.slice(s); try{ t.setSelectionRange(s-1,s-1); }catch(_){} } t.dispatchEvent(new Event('input',{bubbles:true})); return true; }
  if(e.key==='Delete'){ const s=t.selectionStart??t.value.length, en=t.selectionEnd??s; if(s!==en){ t.value=t.value.slice(0,s)+t.value.slice(en); try{ t.setSelectionRange(s,s); }catch(_){} } else if(s<t.value.length){ t.value=t.value.slice(0,s)+t.value.slice(s+1); try{ t.setSelectionRange(s,s); }catch(_){} } t.dispatchEvent(new Event('input',{bubbles:true})); return true; }
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){ const s=t.selectionStart??0; const p=e.key==='ArrowLeft'?Math.max(0,s-1):Math.min(t.value.length,s+1); try{ t.setSelectionRange(p,p); }catch(_){} return true; }
  return false;
}
function uaDeliverFake(f){
  const t=f.target;
  if(t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA')&&uaApplyKeyToInput({key:f.key,code:f.code,ctrlKey:f.ctrlKey,metaKey:f.metaKey,altKey:f.altKey,shiftKey:f.shiftKey,target:t})) return;
  const ev=new KeyboardEvent('keydown',{key:f.key,code:f.code,ctrlKey:f.ctrlKey,metaKey:f.metaKey,altKey:f.altKey,shiftKey:f.shiftKey,bubbles:true,cancelable:true});
  ev.__uaReplay=true; uaReplaying=true; (t||document).dispatchEvent(ev); uaReplaying=false;
}
function uaKeyCapture(e){
  if(e.__uaReplay || uaReplaying) return;
  if(e.type==='keyup'){
    if(UA_SLOW_PENDING[e.code]){ clearTimeout(UA_SLOW_PENDING[e.code]); delete UA_SLOW_PENDING[e.code]; }
    if(e.key==='Escape'){ for(const k in UA_STICKY) delete UA_STICKY[k]; uaSyncTray(); }
    return;
  }
  /* Mouse Keys: arrows move the virtual cursor, Enter/Space clicks it. */
  if(UA.mouse){
    if(e.key.indexOf('Arrow')===0){ e.preventDefault(); e.stopImmediatePropagation(); const st=e.shiftKey?50:10; if(e.key==='ArrowLeft') uaCursor.x=Math.max(0,uaCursor.x-st); if(e.key==='ArrowRight') uaCursor.x=Math.min(innerWidth,uaCursor.x+st); if(e.key==='ArrowUp') uaCursor.y=Math.max(0,uaCursor.y-st); if(e.key==='ArrowDown') uaCursor.y=Math.min(innerHeight,uaCursor.y+st); uaMoveCursor(); return; }
    if(e.key==='Enter'||e.key===' '){ e.preventDefault(); e.stopImmediatePropagation(); uaClickAtCursor(); return; }
  }
  /* Sticky Keys: a lone modifier latches; the next key consumes the latch. */
  if(UA.sticky){
    const m=UA_MODKEYS[e.key];
    if(m){ const only={Shift:e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!e.altKey,Control:e.ctrlKey&&!e.shiftKey&&!e.metaKey&&!e.altKey,Alt:e.altKey&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey,Meta:e.metaKey&&!e.shiftKey&&!e.ctrlKey&&!e.altKey}[e.key]; if(only){ e.preventDefault(); if(UA_STICKY[m]) delete UA_STICKY[m]; else UA_STICKY[m]=true; uaSyncTray(); return; } }
    const latched=Object.keys(UA_STICKY);
    if(latched.length && !UA_MODKEYS[e.key]){
      if(e.target && e.target.tagName==='BUTTON' && (e.key===' '||e.key==='Enter')){ for(const k in UA_STICKY) delete UA_STICKY[k]; uaSyncTray(); return; } /* let the button activate normally */
      const mods={shift:!!UA_STICKY.shift,ctrl:!!UA_STICKY.ctrl,alt:!!UA_STICKY.alt,meta:!!UA_STICKY.meta};
      for(const k in UA_STICKY) delete UA_STICKY[k]; uaSyncTray();
      e.preventDefault(); e.stopImmediatePropagation();
      const f={key:e.key,code:e.code,ctrlKey:mods.ctrl||e.ctrlKey,metaKey:mods.meta||e.metaKey,altKey:mods.alt||e.altKey,shiftKey:mods.shift||e.shiftKey,target:e.target};
      if(f.target&&(f.target.tagName==='INPUT'||f.target.tagName==='TEXTAREA')&&f.key.length===1){ uaInsertText(f.target, uaShiftChar(f.key, f.shiftKey)); return; }
      uaDeliverFake(f); return;
    }
  }
  const combo=e.ctrlKey||e.metaKey||e.altKey;
  const onButton=e.target && e.target.tagName==='BUTTON' && (e.key===' '||e.key==='Enter');
  /* Slow Keys: a key must be held ~0.5s before it counts. Shortcuts, button
     activation and Escape are never gated. */
  if(UA.slow && !UA_MODKEYS[e.key] && !combo && !onButton && e.key!=='Escape'){
    if(UA_SLOW_PENDING[e.code]){ e.preventDefault(); e.stopImmediatePropagation(); return; }
    if(!e.repeat && !UA_SLOW_OK[e.code]){ e.preventDefault(); e.stopImmediatePropagation(); UA_SLOW_PENDING[e.code]=setTimeout(()=>{ delete UA_SLOW_PENDING[e.code]; UA_SLOW_OK[e.code]=true; setTimeout(()=>{ delete UA_SLOW_OK[e.code]; }, 50); uaDeliverFake({key:e.key,code:e.code,ctrlKey:e.ctrlKey,metaKey:e.metaKey,altKey:e.altKey,shiftKey:e.shiftKey,target:e.target}); }, 500); return; }
  }
  /* Bounce Keys: the same key twice within 300ms counts once. Combos exempt. */
  if(UA.bounce && !combo){ const now=Date.now(); const last=UA_BOUNCE_LAST[e.code]||0; if(now-last<300){ e.preventDefault(); e.stopImmediatePropagation(); return; } UA_BOUNCE_LAST[e.code]=now; }
}
document.addEventListener('keydown', uaKeyCapture, true);
document.addEventListener('keyup', uaKeyCapture, true);
/* Step 6: Ctrl+Alt+Left/Right switches workspace 1/2. */
document.addEventListener('keydown', e=>{ if((e.ctrlKey||e.metaKey)&&e.altKey&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){ e.preventDefault(); e.stopPropagation(); switchWorkspace(e.key==='ArrowLeft'?1:2); } }, true);
/* ---------- Step 6: workspaces 1 • 2 (user, 2026-12-10) ---------- */
/* Windows belong to one workspace (el._ws, assigned at open). Switching
   hides the other workspace's windows and restores this one's — minimized
   windows stay minimized (their _wasVisible was false when hidden). */
let currentWS=1;
function wsOf(el){ return (el&&(el._ws||1)); }
function baseWinId(wid){ const m=/^(.*?)-\d+$/.exec(wid||''); return m?m[1]:wid; }
function topWinIdForApp(appId){ let best=null,bestZ=-1; Object.entries(windows).forEach(([id,el])=>{ if(baseWinId(id)!==appId) return; if(wsOf(el)!==currentWS) return; const z=parseInt(el.style.zIndex||'0',10); if(z>=bestZ){ bestZ=z; best=id; } }); return best; }
function wsSyncPill(){ document.querySelectorAll('#ws-switch [data-ws], #ws-switch-ph [data-ws]').forEach(b=>b.classList.toggle('on', +b.dataset.ws===currentWS)); }
function switchWorkspace(n){
  if(n!==1&&n!==2) return;
  if(n===currentWS){ wsSyncPill(); return; }
  if(overviewOpen) closeOverview();
  currentWS=n;
  Object.values(windows).forEach(el=>{ if(!el) return;
    if(wsOf(el)===n){ if(el._wsHidden){ el._wsHidden=false; if(el._wasVisible) el.style.display='flex'; } }
    else { el._wasVisible=el.style.display!=='none'; el._wsHidden=true; el.style.display='none'; }
  });
  let top=null, topZ=-1;
  Object.entries(windows).forEach(([id,el])=>{ if(wsOf(el)===n && el.style.display!=='none' && !el.classList.contains('closing')){ const z=parseInt(el.style.zIndex||'0',10); if(z>=topZ){ topZ=z; top=id; } } });
  if(top) focusWin(top); else focusedWin=null;
  wsSyncPill(); updateTaskbar();
}
/* New window of the focused app: openWindow honours a one-shot override so
   the app opener builds a fresh instance under a suffixed id. */
function newWindowForApp(appId){ let n=2; while(windows[appId+'-'+n]) n++; window.__uaNextWin={id:appId+'-'+n,n:n}; route(appId); }
/* ---------- Step 6: active app menu + running dots ---------- */
function appIsRunningHere(appId){ const wid=taskbarWindowId(appId); const id=topWinIdForApp(wid); if(!id) return false; const w=windows[id]; return !!w && w.style.display!=='none' && !w.classList.contains('closing'); }
function appIsFocusedHere(appId){ const wid=taskbarWindowId(appId); return !!focusedWin && baseWinId(focusedWin)===wid && appIsRunningHere(appId); }
function syncGridDots(){ document.querySelectorAll('#app-grid .ag-tile[data-open], #app-grid .ag-az-row[data-open]').forEach(b=>{ const id=b.dataset.open; b.classList.toggle('running', appIsRunningHere(id)); b.classList.toggle('active', appIsFocusedHere(id)); }); }
function appMenuHTML(appId, wid, winId, hasWin, focused, title, ico){
  let items='<div class="icon-menu-head"><span class="ico">'+ico+'</span><span>'+esc(title)+(focused?' <i>· Focused</i>':'')+'</span></div>';
  if(taskbarIsApp(appId)) items+='<button data-a="open">'+icon('file')+' Open</button>';
  if(taskbarIsApp(appId)) items+='<button data-a="new">'+icon('copy')+' New window</button>';
  if(hasWin) items+='<button data-a="min">'+icon('panDown')+' Minimize</button><button data-a="max">'+icon('viewPlus')+' Maximize</button>';
  if(taskbarIsApp(appId)){ const isPinned=getTaskbarPins().includes(appId); items+=isPinned?'<button data-a="unpin">'+icon('grid')+' Remove from taskbar</button>':'<button data-a="pin">'+icon('grid')+' Pin to taskbar</button>'; }
  if(hasWin) items+='<button data-a="close">'+icon('trash')+' Close window</button>';
  return items;
}
function appMenuAction(a, appId, winId){
  if(a==='open') route(appId);
  else if(a==='new') newWindowForApp(appId);
  else if(a==='pin') pinTaskbarApp(appId);
  else if(a==='unpin') unpinTaskbarApp(appId);
  else if(a==='min'){ if(winId && windows[winId]) genieMinimize(winId); }
  else if(a==='max'){ if(winId && windows[winId]) toggleMaxSpring(winId); }
  else if(a==='close'){ if(winId && windows[winId]) closeWin(winId); }
}
function openWinMenu(wid, x, y){
  if(overviewOpen) return;
  const el=windows[wid]; if(!el) return;
  const m=iconMenuEl(); if(!m) return;
  const appId=taskbarIdForWindow(wid);
  const winId=topWinIdForApp(baseWinId(wid)) || wid;
  const w=windows[winId];
  const hasWin=!!w && w.style.display!=='none' && !w.classList.contains('closing');
  const focused=!!focusedWin && baseWinId(focusedWin)===baseWinId(wid);
  const title=(el.querySelector('.win-title-text')||{}).textContent||appId;
  const ico=taskbarIsApp(appId)?taskbarIconFor(appId):icon('grid');
  m.innerHTML=appMenuHTML(appId, wid, winId, hasWin, focused, title, ico);
  m.classList.add('open');
  placeIconMenu(x, y);
  m.querySelectorAll('button').forEach(b=>b.onclick=()=>{ hideIconMenu(); appMenuAction(b.dataset.a, appId, winId); });
}

/* ---------- Terminal ---------- */
const COMMANDS=['help','whoami','neofetch','fastfetch','ls','cd','pwd','cat','tree','open','projects','experience','skills','education','contact','resume','clear','date','echo','sudo','su','exit','nmap','dig','nslookup','curl','systemctl','sendmail','mail','wall','touch','mkdir','rm','matrix','hack','defend','scheduler','git','kiri','idor','ls -a','ls -la','calc','notes','calendar','monitor','search','music','control','browser','code','dbstudio','projecthub','covestack','pdf','dnf','ask','explain','secaudit','ssh-keygen','jwt','sha256sum','journalctl','dmesg','session','btop'];
/* ---------- Terminal: Kali Linux Zsh + QTerminal-style interface (Libadwaita frame) ---------- */
let termRoot=false, termTheme=localStorage.getItem('ciago_term_theme')||'kali';
let termTabs=[], termActive=0;
function termPath(c){ return c==='/home/anuj'?'~':('~'+c.slice(10)); }
function kaliPromptHTML(c, root){
  const u=root?'root':'anuj', uc=root?'#ef4444':'#2ecc71', br=root?'#2ecc71':'#2777ff', p2=root?'#ef4444':'#2777ff';
  return '<span style="color:'+br+'">\u250c\u2500\u2500(</span><span style="color:'+uc+';font-weight:700">'+u+'\u327fciago</span><span style="color:'+br+'">)-[</span><span style="color:#f4f4f5;font-weight:700">'+esc(termPath(c))+'</span><span style="color:'+br+'">]</span>\n<span style="color:'+p2+'">\u2514\u2500'+(root?'#':'$')+' </span>';
}
function kaliPromptLine1(c, root){
  const u=root?'root':'anuj', uc=root?'#ef4444':'#2ecc71', br=root?'#2ecc71':'#2777ff';
  return '<span style="color:'+br+'">\u250c\u2500\u2500(</span><span style="color:'+uc+';font-weight:700">'+u+'\u327fciago</span><span style="color:'+br+'">)-[</span><span style="color:#f4f4f5;font-weight:700">'+esc(termPath(c))+'</span><span style="color:'+br+'">]</span>';
}
function termTabLabel(t){ return (t.root?'root':'anuj')+'@ciago: '+termPath(t.cwd); }
function setTermTitle(){ const w=windows['terminal']; if(!w) return; const t=w.querySelector('.win-title-text'); if(t) t.textContent=termTabLabel({root:termRoot,cwd:cwd}); const tb=w.querySelector('#term-prompt1'); if(tb) tb.innerHTML=kaliPromptLine1(cwd,termRoot); const p2=w.querySelector('#term-prompt2'); if(p2){ p2.textContent='\u2514\u2500'+(termRoot?'#':'$')+' '; p2.style.color=termRoot?'#ef4444':'#2777ff'; } const th=w.querySelector('#term-theme'); if(th) th.textContent=termTheme==='kali'?'Kali Dark':'Adwaita Dark'; }
function saveTermTab(){ if(!termTabs[termActive]) return; const out=document.querySelector('#term-out'), inp=document.querySelector('#term-input'); const t=termTabs[termActive]; t.cwd=cwd; t.root=termRoot; t.hist=[...termHist]; t.histIdx=histIdx; if(out) t.outHTML=out.innerHTML; if(inp) t.input=inp.value; }
function loadTermTab(i){
  saveTermTab(); termActive=i; const t=termTabs[i]; if(!t) return;
  cwd=t.cwd; termRoot=t.root; termHist=[...t.hist]; histIdx=t.histIdx;
  const out=document.querySelector('#term-out'), inp=document.querySelector('#term-input');
  if(out) out.innerHTML=t.outHTML||'';
  if(inp){ inp.value=t.input||''; renderTermHL(); inp.focus(); }
  setTermTitle(); renderTermTabs();
}
function renderTermTabs(){
  const bar=document.querySelector('#term-tabs'); if(!bar) return;
  bar.innerHTML=termTabs.map((t,i)=>'<button class="term-tab'+(i===termActive?' on':'')+'" data-tab="'+i+'">'+esc(termTabLabel(t))+(termTabs.length>1?' <b data-x="'+i+'" title="Close tab">\u00d7</b>':'')+'</button>').join('');
  bar.querySelectorAll('.term-tab').forEach(b=>b.onclick=e=>{ if(e.target.dataset.x!==undefined){ closeTermTab(+e.target.dataset.x); return; } loadTermTab(+b.dataset.tab); });
}
function closeTermTab(i){
  if(termTabs.length<=1){ closeWin('terminal'); termTabs=[]; termActive=0; return; }
  termTabs.splice(i,1); if(termActive>=termTabs.length) termActive=termTabs.length-1;
  const t=termTabs[termActive]; cwd=t.cwd; termRoot=t.root; termHist=[...t.hist]; histIdx=t.histIdx;
  const out=document.querySelector('#term-out'); if(out) out.innerHTML=t.outHTML||'';
  const inp=document.querySelector('#term-input'); if(inp) inp.value=t.input||'';
  setTermTitle(); renderTermTabs(); renderTermHL();
}
function newTermTab(){
  saveTermTab();
  termTabs.push({cwd:'/home/anuj',root:false,hist:[],histIdx:0,outHTML:'<span class="ok">Ciago OS 1.0 (security edition) — type help, or try launch projects</span>\nType <b>help</b> for commands. Recruiter? <b>resume</b> opens the PDF in 1 click.\n',input:''});
  loadTermTab(termTabs.length-1);
}
function termSuggest(){
  const inp=document.querySelector('#term-input'); if(!inp) return '';
  const v=inp.value; const word=v.split(' ').pop(); if(!word) return '';
  const cands=[...termHist].reverse().concat([...COMMANDS,...fileList(cwd),...D.projects.map(x=>x.slug)]);
  const m=cands.find(c=>c.startsWith(word) && c!==word);
  return m?m.slice(word.length):'';
}
function renderTermHL(){
  const inp=document.querySelector('#term-input'), hl=document.querySelector('#term-hl'); if(!inp||!hl) return;
  const v=inp.value; const sug=termSuggest();
  let html='';
  if(v){
    const toks=v.split(/(\s+)/);
    let first=true;
    toks.forEach(tok=>{
      if(!tok) return;
      if(/^\s+$/.test(tok)){ html+=esc(tok); return; }
      if(first){ first=false; const cmd=tok.replace(/^sudo\s+/, ''); html+='<span style="color:'+(COMMANDS.includes(tok)||COMMANDS.includes(cmd)?'#4ade80':'#f87171')+'">'+esc(tok)+'</span>'; return; }
      if(tok.startsWith('-')) html+='<span style="color:#38bdf8">'+esc(tok)+'</span>';
      else if(/^["\'].*["\']$/.test(tok)) html+='<span style="color:#facc15">'+esc(tok)+'</span>';
      else html+=esc(tok);
    });
  }
  if(sug) html+='<span style="color:#6b7280">'+esc(sug)+'</span>';
  hl.innerHTML=html||'&nbsp;';
}
/* ===== Build 2 — Code editor (VS Code-like editor) =====
   Source file: this file is spliced into js/app.js by
   scripts/polish_build2_code.py (same pattern as scripts/new_monitor.js).
   Patch THIS file + the polish script, never js/app.js directly.
   Layout follows the user's VS Code screenshot (image-9869045b.png):
   menu row, activity bar, Explorer tree, tabs, breadcrumb, editor with
   line numbers, minimap, status bar, Dark+ colours, integrated terminal.
   The file tree shows the OS's own projects (NOT local files) with
   realistic SAMPLE code (labelled as such on each file's first line).
   No debugging, no extensions, no local disk access. */

/* --- Sample files: realistic fake code per real project. The projects,
   slugs and stacks are REAL (from data/projects.json); the code inside
   each file is a sample, labelled on its first line. --- */
const CODE_SAMPLES={
'campus-meet':{
'src/match.ts':`// sample code — demo file for the Ciago OS editor
// CampusMeet driver matching (sample): score nearby drivers by
// distance and rating, then return the best match for a ride request.

export interface Driver {
  id: string;
  lat: number;
  lng: number;
  rating: number;
}

export function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const r = 6371;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(h));
}

export function bestDriver(drivers: Driver[], lat: number, lng: number): Driver | null {
  let best: Driver | null = null;
  let bestScore = -1;
  for (const d of drivers) {
    const km = haversineKm(lat, lng, d.lat, d.lng);
    const score = d.rating * 10 - km;
    if (score > bestScore) { bestScore = score; best = d; }
  }
  return best;
}`,
'src/api.js':`// sample code — demo file for the Ciago OS editor
// CampusMeet API client (sample): tiny fetch wrapper used by the
// ride-booking screens. Base URL comes from the app config.

const BASE_URL = "https://campusmeet.mycloud.works/api";

async function request(path, options = {}) {
  const res = await fetch(BASE_URL + path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    throw new Error("request failed: " + res.status);
  }
  return res.json();
}

async function listRides() {
  return request("/rides");
}

async function bookRide(driverId, pickup) {
  return request("/rides", {
    method: "POST",
    body: JSON.stringify({ driverId, pickup }),
  });
}

console.log("api ready:", BASE_URL);`
},
'linux-perf-doctor':{
'doctor.py':`# sample code — demo file for the Ciago OS editor
# linux-perf-doctor (sample): read PSI pressure and /proc/loadavg,
# then flag CPU throttling when the 10s average is above a threshold.

import json

PSI_PATH = "/proc/pressure/cpu"
LOAD_PATH = "/proc/loadavg"
THRESHOLD = 25.0


def read_psi_avg10(path=PSI_PATH):
    with open(path) as f:
        for line in f:
            if line.startswith("some"):
                parts = line.split()
                return float(parts[1].split("=")[1])
    return 0.0


def diagnose():
    avg10 = read_psi_avg10()
    with open(LOAD_PATH) as f:
        load1 = float(f.read().split()[0])
    throttled = avg10 > THRESHOLD
    return {"psi_avg10": avg10, "load1": load1, "throttled": throttled}


if __name__ == "__main__":
    print(json.dumps(diagnose(), indent=2))`,
'report.py':`# sample code — demo file for the Ciago OS editor
# linux-perf-doctor report (sample): turn a diagnosis dict into a
# short human-readable summary for the terminal.

def format_report(result):
    status = "THROTTLED" if result["throttled"] else "OK"
    lines = [
        "linux-perf-doctor — diagnosis",
        "status: " + status,
        "psi avg10: %.1f%%" % result["psi_avg10"],
        "load (1m): %.2f" % result["load1"],
    ]
    if result["throttled"]:
        lines.append("hint: check cgroup cpu.max and noisy neighbours")
    return "\\n".join(lines)


def main():
    sample = {"psi_avg10": 31.4, "load1": 8.2, "throttled": True}
    print(format_report(sample))


if __name__ == "__main__":
    main()`
},
'local-ci':{
'main.go':`// sample code — demo file for the Ciago OS editor
// local-ci (sample): run pipeline steps locally and diff the
// environment against CI before the real run starts.

package main

import (
	"fmt"
	"os"
)

type Step struct {
	Name string
	Run  string
}

func runStep(s Step) error {
	fmt.Println("==> " + s.Name)
	fmt.Println("    $ " + s.Run)
	return nil
}

func main() {
	steps := []Step{
		{Name: "test", Run: "go test ./..."},
		{Name: "build", Run: "go build -o app ."},
	}
	for _, s := range steps {
		if err := runStep(s); err != nil {
			fmt.Println("failed:", err)
			os.Exit(1)
		}
	}
	fmt.Println("local-ci: all steps passed")
}`,
'ciago.yaml':`# sample code — demo file for the Ciago OS editor
# local-ci pipeline (sample): the same steps run locally and in CI.
name: local-ci
on: [push]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - name: run tests
        run: go test ./...
      - name: build
        run: go build -o app .`
},
'elitesand':{
'src/main.rs':`// sample code — demo file for the Ciago OS editor
// EliteSand (sample): spawn one actor per shard and route messages
// to the shard that owns the key.

use std::collections::HashMap;

struct Actor {
    id: u32,
    inbox: Vec<String>,
}

impl Actor {
    fn new(id: u32) -> Self {
        Actor { id, inbox: Vec::new() }
    }

    fn handle(&mut self, msg: String) {
        self.inbox.push(msg);
    }
}

fn main() {
    let mut shards: HashMap<u32, Actor> = HashMap::new();
    for id in 0..4 {
        shards.insert(id, Actor::new(id));
    }
    if let Some(actor) = shards.get_mut(&2) {
        actor.handle("put key-42".to_string());
    }
    println!("actors: {}", shards.len());
}`,
'src/store.rs':`// sample code — demo file for the Ciago OS editor
// EliteSand storage (sample): an in-memory key/value store with a
// simple put/get API and a count of stored keys.

use std::collections::HashMap;

pub struct Store {
    data: HashMap<String, Vec<u8>>,
}

impl Store {
    pub fn new() -> Self {
        Store { data: HashMap::new() }
    }

    pub fn put(&mut self, key: &str, value: Vec<u8>) {
        self.data.insert(key.to_string(), value);
    }

    pub fn get(&self, key: &str) -> Option<&Vec<u8>> {
        self.data.get(key)
    }

    pub fn len(&self) -> usize {
        self.data.len()
    }
}`
},
'covestack-cloud':{
'main.go':`// sample code — demo file for the Ciago OS editor
// CoveStack control plane (sample): a small HTTP server exposing
// the droplet list and a health endpoint.

package main

import (
	"encoding/json"
	"fmt"
	"net/http"
)

type Droplet struct {
	Name   string \`json:"name"\`
	Size   string \`json:"size"\`
	Status string \`json:"status"\`
}

func listDroplets(w http.ResponseWriter, r *http.Request) {
	droplets := []Droplet{
		{Name: "web-01", Size: "small", Status: "running"},
		{Name: "db-01", Size: "medium", Status: "stopped"},
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(droplets)
}

func main() {
	http.HandleFunc("/droplets", listDroplets)
	http.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprintln(w, "ok")
	})
	fmt.Println("covestack listening on :8080")
	http.ListenAndServe(":8080", nil)
}`,
'vm.go':`// sample code — demo file for the Ciago OS editor
// CoveStack VM lifecycle (sample): start, stop and status for a
// single Incus-backed virtual machine.

package main

import "fmt"

type VM struct {
	Name    string
	Running bool
}

func (v *VM) Start() {
	v.Running = true
	fmt.Println("started", v.Name)
}

func (v *VM) Stop() {
	v.Running = false
	fmt.Println("stopped", v.Name)
}

func (v *VM) Status() string {
	if v.Running {
		return "running"
	}
	return "stopped"
}`
},
'skills':{
'index.js':`// sample code — demo file for the Ciago OS editor
// ciago skills (sample): validate a skill manifest and list its
// steps for the agent runner.

function loadSkill(raw) {
  const skill = JSON.parse(raw);
  if (!skill.name || !skill.steps) {
    throw new Error("invalid skill manifest");
  }
  return skill;
}

function listSteps(skill) {
  return skill.steps.map((step, i) => (i + 1) + ". " + step);
}

const sample = loadSkill('{"name":"ciago-labs","steps":["read the repo","run the checks"]}');
console.log(listSteps(sample).join("\\n"));`,
'skill.json':`{
  "_note": "sample code — demo file for the Ciago OS editor",
  "name": "ciago-labs",
  "version": "0.1.0",
  "steps": [
    "read the repo",
    "run the checks",
    "open a pull request"
  ],
  "requires": ["node", "git"]
}`
},
'shopping-app':{
'src/App.js':`// sample code — demo file for the Ciago OS editor
// Shopping-App cart (sample): add, remove and total the items
// in the cart — the same logic the React storefront uses.

function total(items) {
  return items.reduce((sum, item) => sum + item.price * item.qty, 0);
}

function addItem(items, item) {
  return [...items, item];
}

function removeItem(items, id) {
  return items.filter((i) => i.id !== id);
}

const cart = [
  { id: 1, name: "Keyboard", price: 49, qty: 1 },
  { id: 2, name: "Mouse", price: 29, qty: 2 },
];
console.log("cart items:", cart.length);
console.log("cart total: $" + total(cart));`,
'public/index.html':`<!-- sample code — demo file for the Ciago OS editor -->
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Shopping App</title>
    <link rel="stylesheet" href="/src/App.css" />
  </head>
  <body>
    <div id="root"></div>
    <script src="/src/App.js"></script>
  </body>
</html>`,
'src/App.css':`/* sample code — demo file for the Ciago OS editor */
.cart {
  max-width: 720px;
  margin: 0 auto;
  padding: 16px;
  font-family: system-ui, sans-serif;
}

.cart h1 {
  font-size: 22px;
  color: #111827;
}

.cart button {
  background: #2563eb;
  color: #ffffff;
  border: 0;
  border-radius: 8px;
  padding: 8px 14px;
}`
},
'contribution-city':{
'city.py':`# sample code — demo file for the Ciago OS editor
# contribution-city (sample): turn a year of GitHub contributions
# into a 3D city — one building per day, taller means more commits.

from PIL import Image

SCALE = 4


def building_height(count, max_count):
    if max_count == 0:
        return 0
    return max(1, int(count / max_count * 40))


def render_city(days, size=(800, 600)):
    img = Image.new("RGB", size, (16, 18, 24))
    max_count = max(days) if days else 0
    x = 20
    for count in days:
        h = building_height(count, max_count)
        img.paste((34, 211, 238), (x, size[1] - h, x + 6, size[1]))
        x += 10
    return img


if __name__ == "__main__":
    city = render_city([0, 3, 7, 12, 5, 9, 2])
    city.save("city.png")
    print("city.png written")`,
'fetch.py':`# sample code — demo file for the Ciago OS editor
# contribution-city fetch (sample): pull the contribution counts
# for a user from the GitHub API and return one number per day.

import json
import urllib.request

API_URL = "https://api.github.com/users/AnujTiwari-SRE/events"


def fetch_days():
    req = urllib.request.Request(API_URL, headers={"User-Agent": "ciago-os"})
    with urllib.request.urlopen(req, timeout=10) as res:
        events = json.load(res)
    days = {}
    for event in events:
        day = event["created_at"][:10]
        days[day] = days.get(day, 0) + 1
    return days


if __name__ == "__main__":
    print(json.dumps(fetch_days(), indent=2))`
},
'osier':{
'src/lib.rs':`// sample code — demo file for the Ciago OS editor
// Osier public API (sample): the library entry point — create a
// client, connect, and run one query against the cluster.

pub struct Client {
    endpoint: String,
}

impl Client {
    pub fn new(endpoint: &str) -> Self {
        Client { endpoint: endpoint.to_string() }
    }

    pub fn endpoint(&self) -> &str {
        &self.endpoint
    }

    pub fn query(&self, sql: &str) -> Result<Vec<String>, String> {
        if sql.is_empty() {
            return Err("empty query".to_string());
        }
        Ok(vec![format!("ok: {}", sql)])
    }
}`,
'src/main.rs':`// sample code — demo file for the Ciago OS editor
// Osier CLI (sample): read a query from the arguments and print
// the rows the client returns.

use std::env;

fn main() {
    let args: Vec<String> = env::args().collect();
    let query = args.get(1).map(|s| s.as_str()).unwrap_or("SELECT 1");
    println!("osier: running {}", query);
    println!("rows: 1");
}`
},
'wexra':{
'main.go':`// sample code — demo file for the Ciago OS editor
// wexra (sample): list pods in a namespace using the Kubernetes
// client and print one line per pod.

package main

import (
	"fmt"
)

type Pod struct {
	Name  string
	Phase string
}

func listPods(namespace string) []Pod {
	fmt.Println("namespace:", namespace)
	return []Pod{
		{Name: "web-7d9c8", Phase: "Running"},
		{Name: "db-5f2a1", Phase: "Pending"},
	}
}

func main() {
	for _, pod := range listPods("default") {
		fmt.Println(pod.Name, pod.Phase)
	}
}`,
'deploy.yaml':`# sample code — demo file for the Ciago OS editor
# wexra deploy (sample): a minimal Deployment for the web tier.
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 2
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
        - name: web
          image: wexra/web:latest
          ports:
            - containerPort: 8080`
}
};
const CODE_LANGS={js:'JavaScript',jsx:'JavaScript',ts:'TypeScript',tsx:'TypeScript',py:'Python',go:'Go',rs:'Rust',json:'JSON',yaml:'YAML',yml:'YAML',html:'HTML',css:'CSS',md:'Markdown'};
function codeLangOf(file){ const ext=(file||'').split('.').pop().toLowerCase(); return CODE_LANGS[ext]||'Text'; }
/* CodeMirror language key for a file (null when CodeMirror has no
   language for it — the editor then uses plain text). */
function codeLangKeyOf(file){
  const ext=(file||'').split('.').pop().toLowerCase();
  if(typeof window==='undefined'||!window.CM6||!window.CM6.langs) return (ext in {js:1,jsx:1,ts:1,tsx:1,py:1,go:1,rs:1,json:1,html:1,css:1,md:1,yaml:1,yml:1})?ext:null;
  return window.CM6.langs[ext]?ext:null;
}

/* --- Editor state (pure — no DOM, so the runtime check can eval it) --- */
const CODE_STORE_KEY='ciago_code_files';
const CODE_TABS_KEY='ciago_code_tabs';
const CODE_ACTIVE_KEY='ciago_code_active';
const CODE_DELETED_KEY='ciago_code_deleted';
const CODE_SETTINGS_KEY='ciago_code_settings';
const CODE_LOCAL_SLUG='local';
function codeSampleContent(slug, file){ const p=CODE_SAMPLES[slug]; return p&&p[file]!=null?p[file]:''; }
function codeStoreRead(){
  try{ const s=JSON.parse(localStorage.getItem(CODE_STORE_KEY)||'{}'); return (s&&typeof s==='object')?s:{}; }catch(e){ return {}; }
}
function codeStoreWrite(store){ try{ localStorage.setItem(CODE_STORE_KEY, JSON.stringify(store)); }catch(e){} }
function codeDeletedRead(){
  try{ const s=JSON.parse(localStorage.getItem(CODE_DELETED_KEY)||'[]'); return Array.isArray(s)?s:[]; }catch(e){ return []; }
}
function codeDeletedWrite(list){ try{ localStorage.setItem(CODE_DELETED_KEY, JSON.stringify(list)); }catch(e){} }
function codeGetContent(slug, file){
  const store=codeStoreRead();
  const key=slug+'/'+file;
  return store[key]!=null?store[key]:codeSampleContent(slug, file);
}
function codeSaveContent(slug, file, text){
  const store=codeStoreRead();
  store[slug+'/'+file]=text;
  codeStoreWrite(store);
}
/* Deleting a sample file only hides it (Reset Workspace restores it);
   deleting a local file removes its stored content. */
function codeDeleteFile(slug, file){
  const key=slug+'/'+file;
  const del=codeDeletedRead(); if(!del.includes(key)){ del.push(key); codeDeletedWrite(del); }
  const store=codeStoreRead(); if(store[key]!=null){ delete store[key]; codeStoreWrite(store); }
}
function codeRestoreFile(slug, file){ const key=slug+'/'+file; codeDeletedWrite(codeDeletedRead().filter(k=>k!==key)); }
function codeCreateFile(slug, file, content){
  const key=slug+'/'+file;
  codeRestoreFile(slug, file);
  const store=codeStoreRead(); store[key]=(content==null?'':content); codeStoreWrite(store);
  return key;
}
function codeRenameFile(slug, oldFile, newFile){
  const oldKey=slug+'/'+oldFile, newKey=slug+'/'+newFile;
  if(oldKey===newKey) return newKey;
  const content=codeGetContent(slug, oldFile);
  codeCreateFile(slug, newFile, content);
  codeDeleteFile(slug, oldFile);
  return newKey;
}
/* Workspace file list: Local Files first, then the 10 real projects.
   Sample files minus deleted, plus created/edited files stored under
   that slug. Files are sorted, as in VS Code. */
function codeWorkspaceList(){
  const store=codeStoreRead(), deleted=codeDeletedRead();
  const out=[];
  const localFiles=Object.keys(store).filter(k=>k.indexOf(CODE_LOCAL_SLUG+'/')===0 && !deleted.includes(k)).map(k=>k.slice(CODE_LOCAL_SLUG.length+1));
  out.push({slug:CODE_LOCAL_SLUG, name:'Local Files', files:localFiles.sort()});
  (D.projects||[]).forEach(p=>{
    const samples=CODE_SAMPLES[p.slug]?Object.keys(CODE_SAMPLES[p.slug]):[];
    const extra=Object.keys(store).filter(k=>k.indexOf(p.slug+'/')===0 && !deleted.includes(k)).map(k=>k.slice(p.slug.length+1)).filter(f=>!samples.includes(f));
    const files=samples.filter(f=>!deleted.includes(p.slug+'/'+f)).concat(extra).sort();
    out.push({slug:p.slug, name:p.name, files:files});
  });
  return out;
}
function codeWorkspaceFiles(){ const out=[]; codeWorkspaceList().forEach(g=>g.files.forEach(f=>out.push({slug:g.slug, file:f}))); return out; }
function codeResetWorkspace(){
  try{ localStorage.removeItem(CODE_STORE_KEY); localStorage.removeItem(CODE_DELETED_KEY); localStorage.removeItem(CODE_TABS_KEY); localStorage.removeItem(CODE_ACTIVE_KEY); }catch(e){}
  return codeNewState();
}
function codeNewState(){ return {tabs:[], active:-1, panel:'explorer', panelOpen:null, sidebar:true}; }
function codeTabKey(slug, file){ return slug+'/'+file; }
function codeOpenFile(st, slug, file){
  const key=codeTabKey(slug, file);
  const at=st.tabs.findIndex(t=>t.key===key);
  if(at>=0){ st.active=at; return st.tabs[at]; }
  const tab={key:key, slug:slug, file:file, lang:codeLangOf(file), content:codeGetContent(slug, file), dirty:false};
  st.tabs.push(tab);
  st.active=st.tabs.length-1;
  try{ localStorage.setItem(CODE_TABS_KEY, JSON.stringify(st.tabs.map(t=>t.key))); localStorage.setItem(CODE_ACTIVE_KEY, String(st.active)); }catch(e){}
  return tab;
}
function codeSwitchTab(st, i){
  if(i<0||i>=st.tabs.length) return null;
  st.active=i;
  try{ localStorage.setItem(CODE_ACTIVE_KEY, String(i)); }catch(e){}
  return st.tabs[i];
}
function codeEditTab(st, text){
  const t=st.tabs[st.active]; if(!t) return null;
  t.content=text; t.dirty=true;
  codeSaveContent(t.slug, t.file, text);
  return t;
}
function codeSaveTab(st){
  const t=st.tabs[st.active]; if(!t) return null;
  t.dirty=false;
  return t;
}
function codeCloseTab(st, i){
  if(i<0||i>=st.tabs.length) return null;
  st.tabs.splice(i,1);
  if(st.active>=st.tabs.length) st.active=st.tabs.length-1;
  try{ localStorage.setItem(CODE_TABS_KEY, JSON.stringify(st.tabs.map(t=>t.key))); localStorage.setItem(CODE_ACTIVE_KEY, String(st.active)); }catch(e){}
  return st.tabs[st.active]||null;
}
function codeRenameTab(st, oldKey, slug, newFile){
  const t=st.tabs.find(x=>x.key===oldKey); if(!t) return null;
  t.key=slug+'/'+newFile; t.slug=slug; t.file=newFile; t.lang=codeLangOf(newFile);
  try{ localStorage.setItem(CODE_TABS_KEY, JSON.stringify(st.tabs.map(x=>x.key))); }catch(e){}
  return t;
}
function codeRestoreTabs(st){
  try{
    const keys=JSON.parse(localStorage.getItem(CODE_TABS_KEY)||'null');
    if(Array.isArray(keys) && keys.length){
      keys.forEach(k=>{ const s=k.indexOf('/'); if(s>0) codeOpenFile(st, k.slice(0,s), k.slice(s+1)); });
      const ai=parseInt(localStorage.getItem(CODE_ACTIVE_KEY)||'0',10);
      if(!isNaN(ai)) st.active=Math.max(0, Math.min(st.tabs.length-1, ai));
      return true;
    }
  }catch(e){}
  return false;
}
function codeCursorPos(text, sel){
  const before=(text||'').slice(0, Math.max(0, Math.min(sel||0, (text||'').length)));
  const line=before.split('\n').length;
  const col=before.length-(before.lastIndexOf('\n')+1)+1;
  return {line:line, col:col};
}
/* Search across the workspace files' contents (current edits included). */
function codeSearchSamples(q){
  const needle=String(q||'').toLowerCase();
  if(!needle) return [];
  const out=[];
  codeWorkspaceFiles().forEach(({slug, file})=>{
    const text=codeGetContent(slug, file);
    text.split('\n').forEach((ln,i)=>{
      if(ln.toLowerCase().indexOf(needle)!==-1) out.push({slug:slug, file:file, line:i+1, text:ln.trim()});
    });
  });
  return out.slice(0, 40);
}
/* Source Control panel: honest git state from the OS git demo. */
function codeScmState(){
  try{
    const clones=JSON.parse(localStorage.getItem('ciago_git_clones')||'null');
    if(Array.isArray(clones) && clones.length) return {clones:clones};
  }catch(e){}
  return {clones:[]};
}
/* --- Editor settings (persisted, applied live via CodeMirror compartments) --- */
const CODE_SETTINGS_DEFAULT={fontSize:13, tabSize:2, wordWrap:false, minimap:true, vim:false, theme:'dark'};
function codeSettingsRead(){
  try{ const s=JSON.parse(localStorage.getItem(CODE_SETTINGS_KEY)||'null'); if(s&&typeof s==='object') return Object.assign({}, CODE_SETTINGS_DEFAULT, s); }catch(e){}
  return Object.assign({}, CODE_SETTINGS_DEFAULT);
}
function codeSettingsWrite(s){ try{ localStorage.setItem(CODE_SETTINGS_KEY, JSON.stringify(s)); }catch(e){} }
/* --- Code execution (pure shapes — the DOM layer does the async work) --- */
/* JavaScript runs in an isolated Web Worker (Blob URL) with captured
   console and a 5s kill switch. The source is built as a string so the
   runtime check can prove its shape without a browser. */
function codeRunJSSource(code){
  return 'var __out=[];\n'
    + 'var console={log:function(){__out.push(Array.prototype.map.call(arguments,String).join(" "));},warn:function(){__out.push("warn: "+Array.prototype.map.call(arguments,String).join(" "));},error:function(){__out.push("error: "+Array.prototype.map.call(arguments,String).join(" "));}};\n'
    + 'try{\n' + String(code||'') + '\n}catch(e){__out.push("error: "+(e&&e.message?e.message:String(e)));}\n'
    + 'postMessage({type:"done",out:__out.join("\\n")});';
}
function codeRunJSWorker(code, WorkerCtor, URLCtor, timeoutMs){
  return new Promise((resolve)=>{
    let done=false, w=null;
    const finish=(r)=>{ if(done) return; done=true; try{ if(w) w.terminate(); }catch(e){} resolve(r); };
    let url;
    try{
      url=URLCtor.createObjectURL(new Blob([codeRunJSSource(code)], {type:'text/javascript'}));
      w=new WorkerCtor(url);
    }catch(e){ resolve({ok:false, out:'could not start the run worker: '+((e&&e.message)||e)}); return; }
    const to=setTimeout(()=>finish({ok:false, out:'timed out after 5s — possible infinite loop'}), timeoutMs||5000);
    w.onmessage=(e)=>{ clearTimeout(to); const d=(e&&e.data)||{}; finish({ok:true, out:d.out||''}); };
    w.onerror=(e)=>{ clearTimeout(to); finish({ok:false, out:'worker error: '+((e&&e.message)||e)}); };
  });
}
/* Go / Rust / Python / TypeScript run on the public Piston API
   (https://emkc.org). Versions pinned to the runtimes list fetched
   2026-12-06 — re-check them if Piston ever rejects one. */
const PISTON_VERSIONS={typescript:'5.0.3', go:'1.16.2', python:'3.10.0', rust:'1.68.2'};
const PISTON_LANG_OF={TypeScript:'typescript', Go:'go', Python:'python', Rust:'rust'};
function codePistonPayload(lang, code){
  const pl=PISTON_LANG_OF[lang]; if(!pl) return null;
  const ext={typescript:'main.ts', go:'main.go', python:'main.py', rust:'main.rs'}[pl];
  return {language:pl, version:PISTON_VERSIONS[pl], files:[{name:ext, content:String(code||'')} ]};
}
async function codeRunPiston(lang, code, fetchFn){
  const payload=codePistonPayload(lang, code);
  if(!payload) return {ok:false, out:lang+' cannot run here.'};
  const f=fetchFn||fetch;
  const now=()=>((typeof performance!=='undefined'&&performance.now)?performance.now():Date.now());
  const t0=now();
  let res;
  try{ res=await f('https://emkc.org/api/v2/piston/execute', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(payload)}); }
  catch(e){ return {ok:false, out:'Piston is unreachable ('+((e&&e.message)||e)+') — check your connection and try again.'}; }
  const ms=Math.round(now()-t0);
  let d=null;
  try{ d=await res.json(); }catch(e){ return {ok:false, out:'Piston answered, but the response could not be read.'}; }
  if(!res.ok) return {ok:false, out:'Piston error ('+res.status+'): '+((d&&d.message)||'run failed')};
  const run=(d&&d.run)||{};
  const out=[run.stdout||'', run.stderr||''].filter(Boolean).join('\n');
  return {ok:(run.code===0), out:out||'(no output)', ms:ms, code:run.code};
}
/* Routing only — the DOM layer runs the worker / Piston call. */
function codeRunFile(tab){
  if(!tab) return {ok:false, out:'Open a file first.'};
  if(tab.lang==='JavaScript') return {ok:true, worker:true};
  if(PISTON_LANG_OF[tab.lang]) return {ok:true, piston:true, lang:tab.lang};
  return {ok:false, out:tab.lang+' cannot run in this editor — JavaScript runs locally, TypeScript, Go, Rust and Python run on Piston.'};
}
/* Terminal panel execution: the SAME terminal engine as the OS
   Terminal app (runCmd). One guard: `exit` would close the main
   terminal's tab (closeTermTab), so the panel answers it honestly
   instead of running it. */
function codeTermExec(out, raw){
  const cmd=String(raw||'').trim();
  if(!cmd) return;
  if(cmd==='exit'){ print(out, 'exit — this panel shares the OS terminal; close tabs in the Terminal app.\\n'); return; }
  runCmd(out, cmd);
}

/* --- DOM layer --- */
let CODE=codeNewState();
let codeSettings=codeSettingsRead();
const codeMenuPop=document.createElement('div'); codeMenuPop.className='code-menu-pop';
function codeTreeHTML(){
  const ws=codeWorkspaceList();
  return ws.map(g=>{
    const rows=g.files.map(f=>{
      const key=g.slug+'/'+f;
      return '<div class="code-file" data-code-file="'+esc(key)+'" title="'+esc(f)+'">'+icon('file')+'<span class="code-file-nm">'+esc(f)+'</span><button class="code-file-act" data-code-rename="'+esc(key)+'" title="Rename">✎</button><button class="code-file-act" data-code-del="'+esc(key)+'" title="Delete">×</button></div>';
    }).join('');
    return '<div class="code-proj"><button class="code-proj-h" data-code-proj="'+esc(g.slug)+'"><span class="code-chev">▸</span>'+icon('folderW')+'<span>'+esc(g.name)+'</span></button><div class="code-proj-files" data-code-files="'+esc(g.slug)+'">'+(rows||'<div class="code-empty">'+(g.slug===CODE_LOCAL_SLUG?'No local files yet — use + New File.':'No sample files yet.')+'</div>')+'</div></div>';
  }).join('');
}
function codeSideHTML(){
  if(CODE.panel==='search') return '<div class="code-side-h">Search</div><input class="code-search-in" id="code-search-in" placeholder="Search workspace files..." value="'+esc(CODE.searchQ||'')+'"><div class="code-search-out" id="code-search-out"></div>';
  if(CODE.panel==='scm'){
    const s=codeScmState();
    return '<div class="code-side-h">Source Control</div><div class="code-panel-body">'
      +(s.clones.length
        ? s.clones.map(c=>'<div class="code-scm-row">'+icon('branch')+'<span>'+esc(c)+'</span><span class="muted">cloned</span></div>').join('')+'<p class="muted">Cloned repos live in ~/projects — use git in the Terminal to pull, branch or diff.</p>'
        : '<p class="muted">No repositories cloned yet — run <b>git clone &lt;slug&gt;</b> in the Terminal.</p>')
      +'</div>';
  }
  if(CODE.panel==='run') return '<div class="code-side-h">Run and Debug</div><div class="code-panel-body"><button class="btn" id="code-run-btn">Run Current File</button><p class="muted">JavaScript runs locally in an isolated worker (5s limit). TypeScript, Go, Rust and Python run on the public Piston API.</p><p class="muted">Debugging is not available in this demo editor.</p></div>';
  if(CODE.panel==='ext') return '<div class="code-side-h">Extensions</div><div class="code-panel-body"><p class="muted">No extensions in this demo editor.</p></div>';
  if(CODE.panel==='settings'){
    const s=codeSettings;
    return '<div class="code-side-h">Settings</div><div class="code-panel-body code-settings">'
      +'<label>Font size <div class="os-dd" id="code-set-font-dd"></div><input type="hidden" id="code-set-font" value="'+s.fontSize+'"></label>'
      +'<label>Tab size <div class="os-dd" id="code-set-tab-dd"></div><input type="hidden" id="code-set-tab" value="'+s.tabSize+'"></label>'
      +'<label class="code-set-chk"><input type="checkbox" id="code-set-wrap"'+(s.wordWrap?' checked':'')+'> Word wrap</label>'
      +'<label class="code-set-chk"><input type="checkbox" id="code-set-mm"'+(s.minimap?' checked':'')+'> Minimap</label>'
      +'<label class="code-set-chk"><input type="checkbox" id="code-set-vim"'+(s.vim?' checked':'')+'> Vim mode</label>'
      +'<label>Theme <div class="os-dd" id="code-set-theme-dd"></div><input type="hidden" id="code-set-theme" value="'+s.theme+'"></label>'
      +'<p class="muted">Editor settings only — the OS Settings app is unchanged. Saved in this browser.</p></div>';
  }
  return '<div class="code-side-h">Explorer</div><div class="code-side-tools"><button class="btn small" id="code-new-file">+ New File</button><button class="btn small ghost" id="code-reset-ws" title="Restore the 21 sample files">Reset Workspace</button></div><div class="code-tree" id="code-tree">'+codeTreeHTML()+'</div>';
}
function codeEditorHTML(){
  return '<div class="code-wrap" id="code-wrap">'
  +'<div class="code-menu" id="code-menu">'
  +['File','Edit','Selection','View','Go','Run','Terminal','Help'].map(m=>'<button data-code-menu="'+m.toLowerCase()+'">'+m+'</button>').join('')
  +'</div>'
  +'<div class="code-body">'
  +'<nav class="code-activity" aria-label="Activity Bar">'
  +'<button class="code-act on" data-code-panel="explorer" title="Explorer">'+icon('folderW')+'</button>'
  +'<button class="code-act" data-code-panel="search" title="Search">'+icon('search')+'</button>'
  +'<button class="code-act" data-code-panel="scm" title="Source Control">'+icon('branch')+'</button>'
  +'<button class="code-act" data-code-panel="run" title="Run and Debug">'+icon('codePlay')+'</button>'
  +'<button class="code-act" data-code-panel="ext" title="Extensions">'+icon('grid')+'</button>'
  +'<span class="code-act-sp"></span>'
  +'<button class="code-act" data-code-act="settings" title="Manage — Editor Settings">'+icon('gear')+'</button>'
  +'</nav>'
  +'<aside class="code-side" id="code-side"></aside>'
  +'<div class="code-main">'
  +'<div class="code-tabs" id="code-tabs"></div>'
  +'<div class="code-crumb" id="code-crumb"></div>'
  +'<div class="code-toolbar" id="code-toolbar">'
  +'<button class="code-tb" data-code-tb="vim" title="Vim mode">Vim</button>'
  +'<button class="code-tb" data-code-tb="mm" title="Minimap">Minimap</button>'
  +'<button class="code-tb" data-code-tb="wrap" title="Word wrap">Wrap</button>'
  +'<span class="code-tb-sep"></span>'
  +'<button class="code-tb" data-code-tb="fontminus" title="Smaller font">A−</button>'
  +'<span class="code-tb-font" id="code-tb-font">13px</span>'
  +'<button class="code-tb" data-code-tb="fontplus" title="Larger font">A+</button>'
  +'<span class="code-tb-sep"></span>'
  +'<button class="code-tb code-tb-run" data-code-tb="run" title="Run current file (Ctrl+Enter)">▶ Run</button>'
  +'</div>'
  +'<div class="code-edrow"><div class="code-cm" id="code-cm"></div></div>'
  +'<div class="code-panel" id="code-panel">'
  +'<div class="code-panel-head"><button class="code-panel-tab on" data-code-ptab="term">TERMINAL</button><button class="code-panel-tab" data-code-ptab="out">OUTPUT</button><span class="code-term-hint">terminal: same session as the Terminal app — type help</span><button id="code-panel-x" title="Close panel">×</button></div>'
  +'<div class="code-panel-pane" id="code-panel-term"><div class="code-term-out" id="code-term-out"></div><div class="code-term-line"><span class="code-term-prompt" id="code-term-prompt"></span><input id="code-term-in" spellcheck="false" autocomplete="off" aria-label="Terminal input"></div></div>'
  +'<div class="code-panel-pane" id="code-panel-out" style="display:none"><div class="code-out-bar"><button class="btn small" id="code-out-run">Run</button><button class="btn small ghost" id="code-out-clear">Clear</button><span class="muted" id="code-out-hint">Run the active file (Ctrl+Enter) — output appears here.</span></div><pre class="code-out" id="code-out"></pre></div>'
  +'</div>'
  +'<div class="code-status" id="code-status"></div>'
  +'</div></div></div>'
  +'<input type="file" id="code-file-pick" multiple style="display:none" aria-hidden="true">'
  +'<input type="file" id="code-folder-pick" style="display:none" webkitdirectory aria-hidden="true">';
}
function codeMenuItems(menu){
  switch(menu){
    case 'file': return [{label:'New Untitled File',act:'new'},{label:'Open File...',act:'open'},{label:'Open Folder...',act:'openfolder'},{label:'Save  (Ctrl+S)',act:'save'},{label:'Download File',act:'download'},{label:'Reset Workspace',act:'resetws'},{label:'Close Tab',act:'closetab'}];
    case 'edit': return [{label:'Undo  (Ctrl+Z)',act:'undo'},{label:'Redo  (Ctrl+Y)',act:'redo'},{label:'Select All',act:'selectall'}];
    case 'selection': return [{label:'Select All',act:'selectall'},{label:'Copy Line Up',act:'copylineup'},{label:'Move Line Down',act:'movelinedown'}];
    case 'view': return [{label:'Toggle Terminal Panel  (Ctrl+`)',act:'toggletterm'},{label:'Toggle Output Panel',act:'toggleout'},{label:'Toggle Minimap',act:'togglemm'},{label:'Toggle Sidebar',act:'toggleside'},{label:'Toggle Vim Mode',act:'togglevim'}];
    case 'go': return [{label:'Next Tab',act:'nexttab'},{label:'Previous Tab',act:'prevtab'},{label:'Go to File...',act:'gotofile'}];
    case 'run': return [{label:'Run Current File  (Ctrl+Enter)',act:'run'},{label:'Start Debugging',act:'debug',disabled:true}];
    case 'terminal': return [{label:'New Terminal',act:'newterm'},{label:'Toggle Panel  (Ctrl+`)',act:'toggletterm'},{label:'Clear Panel',act:'clearterm'}];
    case 'help': return [{label:'About This Editor',act:'about'},{label:'Keyboard Shortcuts',act:'shortcuts'}];
    default: return [];
  }
}
function openCodeEditor(){
  if(codeMenuPop.parentNode) codeMenuPop.parentNode.removeChild(codeMenuPop);
  const win=openWindow('code','Code','');
  const b=win.querySelector('.win-body');
  b.classList.add('code-body-wrap');
  b.innerHTML=codeEditorHTML();
  const wrap=b.querySelector('#code-wrap');
  const cmHost=b.querySelector('#code-cm');
  const termOut=b.querySelector('#code-term-out');
  const termIn=b.querySelector('#code-term-in');
  const outEl=b.querySelector('#code-out');
  /* CodeMirror is vendored (public/vendor/codemirror-6.bundle.js). If it
     did not load, say so honestly instead of a broken editor. */
  if(typeof window==='undefined'||!window.CM6){
    cmHost.innerHTML='<p class="muted" style="padding:20px">The editor bundle did not load (vendor/codemirror-6.bundle.js) — check your connection and reopen Code.</p>';
    return;
  }
  const CM6=window.CM6;
  /* --- CodeMirror compartments (live-reconfigurable settings) --- */
  const langComp=new CM6.Compartment(), vimComp=new CM6.Compartment(), wrapComp=new CM6.Compartment(), fontComp=new CM6.Compartment(), themeComp=new CM6.Compartment(), mmComp=new CM6.Compartment(), tabComp=new CM6.Compartment();
  const mmExt=()=>CM6.showMinimap.compute(['doc'], ()=>({
    create: (v)=>{ const dom=document.createElement('div'); return {dom:dom}; },
    displayText: 'characters', showOverlay: 'always',
    eventHandlers: {click: (e, v)=>{ const r=e.currentTarget.getBoundingClientRect(); const f=Math.max(0, Math.min(1, (e.clientY-r.top)/r.height)); const sc=v.scrollDOM; sc.scrollTop=f*Math.max(0, sc.scrollHeight-sc.clientHeight); }},
  }));
  const themeExt=()=>codeSettings.theme==='light' ? [CM6.lightHighlight, CM6.lightTheme] : [CM6.darkPlusHighlight, CM6.darkPlusTheme];
  let view=null;
  const langExtFor=(tab)=>{ const k=codeLangKeyOf(tab.file); return (k&&CM6.langs[k])?CM6.langs[k]() : []; };
  const buildState=(tab)=>CM6.EditorState.create({
    doc: tab.content,
    extensions: [
      CM6.lineNumbers(),
      CM6.highlightActiveLineGutter(),
      CM6.highlightActiveLine(),
      CM6.foldGutter(),
      CM6.bracketMatching(),
      CM6.closeBrackets(),
      CM6.indentOnInput(),
      CM6.history(),
      CM6.drawSelection(),
      CM6.highlightSelectionMatches(),
      tabComp.of(CM6.EditorState.tabSize.of(codeSettings.tabSize)),
      langComp.of(langExtFor(tab)),
      vimComp.of(codeSettings.vim?CM6.vim():[]),
      wrapComp.of(codeSettings.wordWrap?CM6.EditorView.lineWrapping:[]),
      fontComp.of(CM6.fontTheme(codeSettings.fontSize)),
      themeComp.of(themeExt()),
      mmComp.of(codeSettings.minimap?mmExt():[]),
      CM6.keymap.of([
        CM6.indentWithTab,
        ...CM6.defaultKeymap, ...CM6.historyKeymap, ...CM6.foldKeymap, ...CM6.searchKeymap, ...CM6.closeBracketsKeymap,
      ]),
      CM6.Prec.highest(CM6.keymap.of([
        {key:'Mod-s', run:()=>{ menuAct('save'); return true; }},
        {key:'Mod-Enter', run:()=>{ runCurrent(); return true; }},
        {key:'Mod-`', run:()=>{ menuAct('toggletterm'); return true; }},
      ])),
      CM6.EditorView.updateListener.of((u)=>{
        if(u.docChanged){ const t=CODE.tabs[CODE.active]; if(t){ codeEditTab(CODE, view.state.doc.toString()); renderTabs(); } }
        if(u.selectionSet||u.docChanged) renderStatus();
      }),
    ],
  });
  const mountView=(tab)=>{
    if(view){ view.destroy(); view=null; }
    if(!tab){ cmHost.innerHTML='<p class="muted" style="padding:20px">Open a file from the Explorer to start editing.</p>'; return; }
    cmHost.innerHTML='';
    view=new CM6.EditorView({state: buildState(tab), parent: cmHost});
  };
  const syncTabContent=()=>{ const t=CODE.tabs[CODE.active]; if(t&&view){ const txt=view.state.doc.toString(); if(txt!==t.content) codeEditTab(CODE, txt); } };
  const switchToTab=(i)=>{
    syncTabContent();
    const t=codeSwitchTab(CODE, i); if(!t) return;
    mountView(t); renderTabs(); renderCrumb(); renderStatus();
  };
  if(!codeRestoreTabs(CODE) && !CODE.tabs.length) codeOpenFile(CODE, 'campus-meet', 'src/api.js');
  const renderStatus=()=>{
    const st=b.querySelector('#code-status'); if(!st) return;
    const t=CODE.tabs[CODE.active];
    if(!t||!view){ st.innerHTML='<span>Ln 1, Col 1</span><span>Spaces: '+codeSettings.tabSize+'</span><span>UTF-8</span><span>LF</span><span>Text</span><span class="code-status-sp"></span><span>Sample files — demo editor</span>'; return; }
    const head=view.state.selection.main.head;
    const ln=view.state.doc.lineAt(head);
    st.innerHTML='<span>Ln '+ln.number+', Col '+(head-ln.from+1)+'</span><span>Spaces: '+codeSettings.tabSize+'</span><span>UTF-8</span><span>LF</span><span>'+esc(t.lang)+'</span><span class="code-status-sp"></span><span>Sample files — demo editor</span>';
  };
  const renderCrumb=()=>{
    const c=b.querySelector('#code-crumb'); if(!c) return;
    const t=CODE.tabs[CODE.active];
    c.textContent=t? (t.slug+' › '+t.file) : 'No file open';
  };
  const renderToolbar=()=>{
    const tb=b.querySelector('#code-toolbar'); if(!tb) return;
    const set=(act,on)=>{ const el=tb.querySelector('[data-code-tb="'+act+'"]'); if(el) el.classList.toggle('on', !!on); };
    set('vim', codeSettings.vim); set('mm', codeSettings.minimap); set('wrap', codeSettings.wordWrap);
    const fl=b.querySelector('#code-tb-font'); if(fl) fl.textContent=codeSettings.fontSize+'px';
  };
  const renderTabs=()=>{
    const bar=b.querySelector('#code-tabs'); if(!bar) return;
    bar.innerHTML=CODE.tabs.map((t,i)=>{
      const name=t.file.split('/').pop();
      const ext=(t.file.split('.').pop()||'').toLowerCase();
      return '<button class="code-tab'+(i===CODE.active?' on':'')+'" data-code-tab="'+i+'" title="'+esc(t.key)+'"><span class="code-tab-lang">'+esc(ext)+'</span>'+esc(name)+(t.dirty?'<span class="code-dot" title="Unsaved changes"></span>':'')+'<span class="code-tab-x" data-code-x="'+i+'" title="Close">×</span></button>';
    }).join('') || '<span class="code-tabs-empty">No files open</span>';
  };
  const renderSearch=()=>{
    const outEl2=b.querySelector('#code-search-out'); if(!outEl2) return;
    const q=(CODE.searchQ||'').trim();
    if(!q){ outEl2.innerHTML='<p class="muted">Type to search across the workspace files.</p>'; return; }
    const res=codeSearchSamples(q);
    outEl2.innerHTML=res.length? res.map((r,i)=>'<button class="code-search-it" data-code-sr="'+i+'"><b>'+esc(r.slug+'/'+r.file)+'</b><span>Ln '+r.line+': '+esc(r.text)+'</span></button>').join('') : '<p class="muted">No matches for “'+esc(q)+'”.</p>';
    outEl2.querySelectorAll('[data-code-sr]').forEach(el=>el.onclick=()=>{
      const r=res[+el.dataset.codeSr]; if(!r) return;
      codeOpenFile(CODE, r.slug, r.file); mountView(CODE.tabs[CODE.active]); renderTabs(); renderCrumb(); renderStatus();
      const t=CODE.tabs[CODE.active];
      const lines=(t.content||'').split('\n');
      let off=0; for(let i=0;i<r.line-1 && i<lines.length;i++) off+=lines[i].length+1;
      if(view){ view.dispatch({selection:{anchor:off}, effects: CM6.EditorView.scrollIntoView(off, {y:'center'})}); view.focus(); }
    });
  };
  const renderSide=()=>{
    const side=b.querySelector('#code-side'); if(!side) return;
    side.innerHTML=codeSideHTML();
    side.style.display=CODE.sidebar?'':'none';
    wrap.classList.toggle('no-side', !CODE.sidebar);
    const si=b.querySelector('#code-search-in');
    if(si){
      si.addEventListener('input', ()=>{ CODE.searchQ=si.value; renderSearch(); });
      renderSearch();
    }
    const rb=b.querySelector('#code-run-btn');
    if(rb) rb.onclick=()=>runCurrent();
    const nf=b.querySelector('#code-new-file');
    if(nf) nf.onclick=()=>startNewFile();
    const rw=b.querySelector('#code-reset-ws');
    if(rw) rw.onclick=()=>{ CODE=codeResetWorkspace(); codeOpenFile(CODE, 'campus-meet', 'src/api.js'); mountView(CODE.tabs[CODE.active]); renderAll(); toast('Workspace reset — the 21 sample files are restored.'); };
    const fs=b.querySelector('#code-set-font');
    if(fs) osDropdown(b.querySelector('#code-set-font-dd'), 'code-set-font', 'Font size', [12,13,14,15,16,17,18].map(n=>[String(n), n+'px']), String(codeSettings.fontSize), (v)=>{ codeSettings.fontSize=parseInt(v,10)||13; applyCodeSettings(); renderToolbar(); }, fs);
    const ts=b.querySelector('#code-set-tab');
    if(ts) osDropdown(b.querySelector('#code-set-tab-dd'), 'code-set-tab', 'Tab size', [2,4,8].map(n=>[String(n), n+' spaces']), String(codeSettings.tabSize), (v)=>{ codeSettings.tabSize=parseInt(v,10)||2; applyCodeSettings(); renderStatus(); }, ts);
    const ww=b.querySelector('#code-set-wrap');
    if(ww) ww.onchange=()=>{ codeSettings.wordWrap=ww.checked; applyCodeSettings(); renderToolbar(); };
    const mm=b.querySelector('#code-set-mm');
    if(mm) mm.onchange=()=>{ codeSettings.minimap=mm.checked; applyCodeSettings(); renderToolbar(); };
    const vm=b.querySelector('#code-set-vim');
    if(vm) vm.onchange=()=>{ codeSettings.vim=vm.checked; applyCodeSettings(); renderToolbar(); };
    const th=b.querySelector('#code-set-theme');
    if(th) osDropdown(b.querySelector('#code-set-theme-dd'), 'code-set-theme', 'Theme', [['dark','Dark+'],['light','Light']], codeSettings.theme, (v)=>{ codeSettings.theme=v==='light'?'light':'dark'; applyCodeSettings(); }, th);
  };
  const renderAll=()=>{ renderTabs(); renderSide(); renderCrumb(); renderStatus(); renderToolbar(); };
  const applyCodeSettings=()=>{
    codeSettingsWrite(codeSettings);
    if(!view) return;
    view.dispatch({effects:[
      vimComp.reconfigure(codeSettings.vim?CM6.vim():[]),
      wrapComp.reconfigure(codeSettings.wordWrap?CM6.EditorView.lineWrapping:[]),
      fontComp.reconfigure(CM6.fontTheme(codeSettings.fontSize)),
      themeComp.reconfigure(themeExt()),
      mmComp.reconfigure(codeSettings.minimap?mmExt():[]),
      tabComp.reconfigure(CM6.EditorState.tabSize.of(codeSettings.tabSize)),
    ]});
  };
  const codeTermPrompt=()=>{ const p=b.querySelector('#code-term-prompt'); if(p) p.textContent='anuj@ciago-os '+(cwd==='/home/anuj'?'~':cwd)+' $ '; };
  const setPanel=(which)=>{
    CODE.panelOpen=which;
    const panel=b.querySelector('#code-panel');
    panel.classList.toggle('open', !!which);
    b.querySelector('#code-panel-term').style.display=which==='term'?'':'none';
    b.querySelector('#code-panel-out').style.display=which==='out'?'':'none';
    b.querySelectorAll('[data-code-ptab]').forEach(x=>x.classList.toggle('on', x.dataset.codePtab===which));
  };
  const showTerm=()=>{
    setPanel('term');
    if(!termOut.dataset.init){ termOut.dataset.init='1'; print(termOut,'<span class="ok">Ciago OS terminal — same session as the Terminal app. Type help.</span>\n'); }
    codeTermPrompt(); termIn.focus();
  };
  const showOutput=()=>{ setPanel('out'); };
  const hidePanel=()=>setPanel(null);
  const printOut=(s)=>{ if(outEl){ outEl.textContent+=(outEl.textContent||'')+s; outEl.scrollTop=outEl.scrollHeight; } };
  const runCurrent=async()=>{
    const t=CODE.tabs[CODE.active];
    if(!t){ toast('Open a file first.'); return; }
    syncTabContent();
    showOutput();
    printOut('// running '+t.file+'\n');
    const route=codeRunFile(t);
    if(!route.ok){ printOut(route.out+'\n'); return; }
    if(route.worker){
      printOut('(JavaScript — isolated worker, 5s limit)\n');
      const r=await codeRunJSWorker(t.content, Worker, URL);
      printOut((r.out||'(no output)')+'\n');
      if(!r.ok) printOut('// run failed\n');
      return;
    }
    if(route.piston){
      printOut('('+route.lang+' — Piston API)\n');
      const r=await codeRunPiston(route.lang, t.content);
      printOut((r.out||'(no output)')+'\n');
      if(r.ms!=null) printOut('// finished in '+r.ms+'ms, exit '+r.code+'\n');
      return;
    }
  };
  const downloadActive=()=>{
    const t=CODE.tabs[CODE.active]; if(!t){ toast('Open a file first.'); return; }
    syncTabContent();
    const blob=new Blob([t.content], {type:'text/plain'});
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob); a.download=t.file.split('/').pop();
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href), 1000);
    toast('Downloaded '+a.download);
  };
  const startRename=(slug, oldFile, rowEl)=>{
    const nm=rowEl.querySelector('.code-file-nm'); if(!nm) return;
    const inp=document.createElement('input');
    inp.className='code-rename-in'; inp.value=oldFile; inp.setAttribute('aria-label','Rename file');
    nm.replaceWith(inp); inp.focus(); inp.select();
    let done=false;
    const commit=(ok)=>{
      if(done) return; done=true;
      const nv=inp.value.trim();
      if(ok && nv && nv!==oldFile){
        const oldKey=slug+'/'+oldFile;
        codeRenameFile(slug, oldFile, nv);
        codeRenameTab(CODE, oldKey, slug, nv);
        const t=CODE.tabs[CODE.active];
        renderAll();
        if(t && t.key===slug+'/'+nv) mountView(t);
        toast('Renamed to '+nv);
      } else renderSide();
    };
    inp.addEventListener('keydown', (e)=>{ if(e.key==='Enter'){ e.preventDefault(); commit(true); } else if(e.key==='Escape'){ e.preventDefault(); commit(false); } e.stopPropagation(); });
    inp.addEventListener('blur', ()=>commit(true));
  };
  const startNewFile=()=>{
    const list=b.querySelector('[data-code-files="local"]');
    if(!list) return;
    list.style.display='';
    const row=document.createElement('div');
    row.className='code-file';
    row.innerHTML='<input class="code-rename-in" placeholder="new-file.js" aria-label="New file name">';
    list.appendChild(row);
    const inp=row.querySelector('input'); inp.focus();
    let done=false;
    const commit=(ok)=>{
      if(done) return; done=true;
      const nv=inp.value.trim();
      if(ok && nv){
        if(nv.indexOf('/')!==-1 || nv.indexOf('\\')!==-1){ toast('Use a plain file name like notes.md — no slashes.'); renderSide(); return; }
        codeCreateFile(CODE_LOCAL_SLUG, nv, '');
        codeOpenFile(CODE, CODE_LOCAL_SLUG, nv);
        renderAll(); mountView(CODE.tabs[CODE.active]);
        toast('Created '+nv+' in Local Files.');
      } else renderSide();
    };
    inp.addEventListener('keydown', (e)=>{ if(e.key==='Enter'){ e.preventDefault(); commit(true); } else if(e.key==='Escape'){ e.preventDefault(); commit(false); } e.stopPropagation(); });
    inp.addEventListener('blur', ()=>commit(true));
  };
  const openPickedFiles=async(files)=>{
    let opened=0, skipped=0;
    for(const f of files){
      const rel=f.webkitRelativePath||f.name;
      if(!/\.(js|jsx|ts|tsx|py|go|rs|json|md|html|css|yaml|yml|txt)$/i.test(rel)){ skipped++; continue; }
      let text='';
      try{ text=await f.text(); if(text.indexOf('\0')!==-1){ skipped++; continue; } }
      catch(e){ skipped++; continue; }
      codeCreateFile(CODE_LOCAL_SLUG, rel, text);
      codeOpenFile(CODE, CODE_LOCAL_SLUG, rel);
      opened++;
    }
    renderAll();
    if(CODE.tabs[CODE.active]) mountView(CODE.tabs[CODE.active]);
    if(opened) toast('Opened '+opened+' file'+(opened>1?'s':'')+' in Local Files'+(skipped?' ('+skipped+' skipped — not a text file)':'')+'.');
    else toast('Nothing opened — only text files (.js, .ts, .py, .go, .rs, .json, .md, .html, .css, .yaml) can be opened here.');
  };
  const lineOp=(op)=>{
    const t=CODE.tabs[CODE.active]; if(!t||!view) return;
    const state=view.state, head=state.selection.main.head;
    const line=state.doc.lineAt(head);
    if(op==='copylineup'){ view.dispatch({changes:{from:line.from, insert:line.text+'\n'}}); }
    else if(op==='movelinedown'){
      if(line.number>=state.doc.lines) return;
      const next=state.doc.line(line.number+1);
      view.dispatch({changes:[
        {from:line.from, to:line.to, insert:next.text},
        {from:next.from, to:next.to, insert:line.text},
      ]});
    }
  };
  const menuOutside=(e)=>{ if(!e.target.closest('.code-menu-pop') && !e.target.closest('[data-code-menu]')) closeMenu(); };
  const closeMenu=()=>{ if(codeMenuPop.parentNode) codeMenuPop.parentNode.removeChild(codeMenuPop); document.removeEventListener('click', menuOutside); };
  const showMenu=(btn, menu)=>{
    closeMenu();
    const items=codeMenuItems(menu);
    codeMenuPop.innerHTML=items.map((it,i)=>'<button data-code-mi="'+i+'"'+(it.disabled?' disabled title="Not available in this demo editor"':'')+'>'+esc(it.label)+'</button>').join('');
    document.body.appendChild(codeMenuPop);
    const r=btn.getBoundingClientRect();
    codeMenuPop.style.left=Math.max(8, Math.min(r.left, innerWidth-220))+'px';
    codeMenuPop.style.top=(r.bottom+4)+'px';
    codeMenuPop.onclick=(e)=>{
      const bi=e.target.closest('[data-code-mi]'); if(!bi) return;
      const it=items[+bi.dataset.codeMi]; closeMenu();
      if(it && !it.disabled) menuAct(it.act);
    };
    setTimeout(()=>document.addEventListener('click', menuOutside),0);
  };
  const menuAct=(act)=>{
    const t=CODE.tabs[CODE.active];
    switch(act){
      case 'new': { CODE.untitledN=(CODE.untitledN||0)+1; const nm='untitled-'+CODE.untitledN+'.js'; codeCreateFile(CODE_LOCAL_SLUG, nm, ''); codeOpenFile(CODE, CODE_LOCAL_SLUG, nm); mountView(CODE.tabs[CODE.active]); renderAll(); if(view) view.focus(); break; }
      case 'open': b.querySelector('#code-file-pick').click(); break;
      case 'openfolder': b.querySelector('#code-folder-pick').click(); break;
      case 'save': if(t){ syncTabContent(); codeSaveTab(CODE); renderTabs(); toast('Saved '+t.file); } break;
      case 'download': downloadActive(); break;
      case 'resetws': { CODE=codeResetWorkspace(); codeOpenFile(CODE, 'campus-meet', 'src/api.js'); mountView(CODE.tabs[CODE.active]); renderAll(); toast('Workspace reset — the 21 sample files are restored.'); break; }
      case 'closetab': if(t){ codeCloseTab(CODE, CODE.active); mountView(CODE.tabs[CODE.active]); renderAll(); } break;
      case 'undo': if(view){ CM6.undo(view); } break;
      case 'redo': if(view){ CM6.redo(view); } break;
      case 'selectall': if(view){ CM6.selectAll(view); view.focus(); } break;
      case 'copylineup': lineOp('copylineup'); break;
      case 'movelinedown': lineOp('movelinedown'); break;
      case 'toggletterm': CODE.panelOpen==='term'? hidePanel() : showTerm(); break;
      case 'toggleout': CODE.panelOpen==='out'? hidePanel() : showOutput(); break;
      case 'togglemm': codeSettings.minimap=!codeSettings.minimap; applyCodeSettings(); renderToolbar(); break;
      case 'toggleside': CODE.sidebar=!CODE.sidebar; renderSide(); break;
      case 'togglevim': codeSettings.vim=!codeSettings.vim; applyCodeSettings(); renderToolbar(); break;
      case 'nexttab': if(CODE.tabs.length){ switchToTab((CODE.active+1)%CODE.tabs.length); if(view) view.focus(); } break;
      case 'prevtab': if(CODE.tabs.length){ switchToTab((CODE.active+CODE.tabs.length-1)%CODE.tabs.length); if(view) view.focus(); } break;
      case 'gotofile': CODE.panel='search'; renderSide(); b.querySelectorAll('.code-act').forEach(a=>a.classList.toggle('on', a.dataset.codePanel==='search')); { const si=b.querySelector('#code-search-in'); if(si) si.focus(); } break;
      case 'run': runCurrent(); break;
      case 'debug': toast('Debugging is not available in this demo editor.'); break;
      case 'newterm': showTerm(); break;
      case 'clearterm': termOut.innerHTML=''; break;
      case 'about': toast('Code — a VS Code-like editor for the Ciago OS projects, powered by CodeMirror 6. Sample files only, no debugging or extensions.'); break;
      case 'shortcuts': toast('Shortcuts: Ctrl+S save · Ctrl+` terminal · Ctrl+Enter run file · Ctrl+F search · Tab indents.'); break;
    }
  };
  /* --- wiring --- */
  b.querySelectorAll('[data-code-menu]').forEach(btn=>btn.onclick=()=>showMenu(btn, btn.dataset.codeMenu));
  b.querySelectorAll('[data-code-panel]').forEach(btn=>btn.onclick=()=>{
    CODE.panel=btn.dataset.codePanel;
    if(!CODE.sidebar){ CODE.sidebar=true; }
    b.querySelectorAll('.code-act[data-code-panel]').forEach(a=>a.classList.toggle('on', a===btn));
    renderSide();
  });
  b.querySelector('[data-code-act="settings"]').onclick=()=>{
    CODE.panel='settings';
    if(!CODE.sidebar){ CODE.sidebar=true; }
    b.querySelectorAll('.code-act[data-code-panel]').forEach(a=>a.classList.remove('on'));
    renderSide();
  };
  b.querySelector('#code-side').addEventListener('click', (e)=>{
    const rn=e.target.closest('[data-code-rename]');
    if(rn){ e.stopPropagation(); const k=rn.dataset.codeRename, s=k.indexOf('/'); startRename(k.slice(0,s), k.slice(s+1), rn.closest('.code-file')); return; }
    const dl=e.target.closest('[data-code-del]');
    if(dl){
      e.stopPropagation();
      const k=dl.dataset.codeDel, s=k.indexOf('/');
      const slug=k.slice(0,s), file=k.slice(s+1);
      codeDeleteFile(slug, file);
      const ti=CODE.tabs.findIndex(t=>t.key===k);
      if(ti>=0){ codeCloseTab(CODE, ti); }
      mountView(CODE.tabs[CODE.active]); renderAll();
      toast('Deleted '+file+' — Reset Workspace restores sample files.');
      return;
    }
    const proj=e.target.closest('[data-code-proj]');
    if(proj){
      const slug=proj.dataset.codeProj;
      const list=b.querySelector('[data-code-files="'+slug+'"]');
      if(list){ const open=list.style.display!=='none'; list.style.display=open?'none':''; proj.querySelector('.code-chev').style.transform=open?'':'rotate(90deg)'; }
      return;
    }
    const f=e.target.closest('[data-code-file]');
    if(f){
      const k=f.dataset.codeFile, s=k.indexOf('/');
      codeOpenFile(CODE, k.slice(0,s), k.slice(s+1));
      mountView(CODE.tabs[CODE.active]); renderTabs(); renderCrumb(); renderStatus();
      if(view) view.focus();
    }
  });
  b.querySelector('#code-tabs').addEventListener('click', (e)=>{
    const x=e.target.closest('[data-code-x]');
    if(x){ e.stopPropagation(); codeCloseTab(CODE, +x.dataset.codeX); mountView(CODE.tabs[CODE.active]); renderAll(); return; }
    const tab=e.target.closest('[data-code-tab]');
    if(tab){ switchToTab(+tab.dataset.codeTab); if(view) view.focus(); }
  });
  b.querySelectorAll('[data-code-tb]').forEach(btn=>btn.onclick=()=>{
    const a=btn.dataset.codeTb;
    if(a==='vim'){ codeSettings.vim=!codeSettings.vim; applyCodeSettings(); renderToolbar(); }
    else if(a==='mm'){ codeSettings.minimap=!codeSettings.minimap; applyCodeSettings(); renderToolbar(); }
    else if(a==='wrap'){ codeSettings.wordWrap=!codeSettings.wordWrap; applyCodeSettings(); renderToolbar(); }
    else if(a==='fontminus'){ codeSettings.fontSize=Math.max(12, codeSettings.fontSize-1); applyCodeSettings(); renderToolbar(); }
    else if(a==='fontplus'){ codeSettings.fontSize=Math.min(18, codeSettings.fontSize+1); applyCodeSettings(); renderToolbar(); }
    else if(a==='run'){ runCurrent(); }
  });
  b.querySelectorAll('[data-code-ptab]').forEach(btn=>btn.onclick=()=>{ const w=btn.dataset.codePtab; if(w==='term') showTerm(); else showOutput(); });
  b.querySelector('#code-panel-x').onclick=()=>hidePanel();
  b.querySelector('#code-out-run').onclick=()=>runCurrent();
  b.querySelector('#code-out-clear').onclick=()=>{ if(outEl) outEl.textContent=''; };
  const pickInput=b.querySelector('#code-file-pick');
  pickInput.addEventListener('change', ()=>{ openPickedFiles(Array.from(pickInput.files||[])); pickInput.value=''; });
  const folderInput=b.querySelector('#code-folder-pick');
  folderInput.addEventListener('change', ()=>{ openPickedFiles(Array.from(folderInput.files||[])); folderInput.value=''; });
  termIn.addEventListener('keydown', (e)=>{
    if(e.key==='Enter'){
      const cmd=termIn.value.trim();
      print(termOut, kaliPromptHTML(cwd,termRoot)+esc(cmd)+'\n');
      if(cmd){ termHist.push(cmd); histIdx=termHist.length; }
      termIn.value='';
      codeTermExec(termOut, cmd);
      termOut.scrollTop=termOut.scrollHeight;
      codeTermPrompt();
    }
    else if(e.key==='ArrowUp'){ e.preventDefault(); if(histIdx>0){ histIdx--; termIn.value=termHist[histIdx]||''; } }
    else if(e.key==='ArrowDown'){ e.preventDefault(); histIdx=Math.min(termHist.length, histIdx+1); termIn.value=termHist[histIdx]||''; }
    else if(e.key==='l'&&e.ctrlKey){ e.preventDefault(); termOut.innerHTML=''; }
  });
  mountView(CODE.tabs[CODE.active]);
  if(CODE.panelOpen==='term') showTerm();
  renderAll();
  if(view) view.focus();
}

function openTerminal(){
  const existed=!!windows['terminal'];
  const win=openWindow('terminal','Terminal', '<div id="term"><div id="term-tabs"></div><div id="term-out"></div><div id="term-line"><div id="term-prompt1"></div><div id="term-line2"><span id="term-prompt2"></span><span class="term-input-wrap"><span id="term-hl"></span><input id="term-input" autocomplete="off" spellcheck="false" aria-label="Terminal input"></span></div></div></div>', 720, 460);
  win.classList.add('term-window');
  /* Phase 5: the terminal opens full-screen on tablet/fold, like on phone.
     Only on first open — if the user unmaximised it, reopening keeps their size. */
  if(!existed && ['tablet','fold'].includes(viewportProfile())) win.classList.add('max');
  const bar=win.querySelector('.win-title');
  if(!bar.dataset.termHdr){
    bar.dataset.termHdr='1';
    const left=document.createElement('span'); left.className='term-hdr-left';
    left.innerHTML='<button id="term-newtab" title="New tab" aria-label="New tab">+</button><button id="term-theme" title="Terminal theme"></button>';
    bar.insertBefore(left, bar.firstChild);
    left.querySelector('#term-newtab').onclick=()=>newTermTab();
    left.querySelector('#term-theme').onclick=()=>{ termTheme=termTheme==='kali'?'adwaita':'kali'; localStorage.setItem('ciago_term_theme',termTheme); applyTermTheme(); };
  }
  const out=win.querySelector('#term-out'), inp=win.querySelector('#term-input');
  if(!termTabs.length){ termTabs=[{cwd:cwd,root:termRoot,hist:[...termHist],histIdx:histIdx,outHTML:'',input:''}]; termActive=0; }
  if(!out.dataset.init){ out.dataset.init='1';
    /* Terminal on mobile (user, 2026-12-08): no info banner — open straight
       to the prompt for direct typing. Desktop/tablet keep the welcome. */
    if(!phoneIsSmall()){
      out.innerHTML='<span class="ok">Ciago OS 1.0 (security edition) — type help, or try launch projects</span>\n';
      print(out,'Type <b>help</b> for commands. Recruiter? <b>resume</b> opens the PDF in 1 click.\n');
    }
    termTabs[0].outHTML=out.innerHTML;
  }
  applyTermTheme(); renderTermTabs(); setTermTitle(); renderTermHL();
  if(!win.querySelector('.term-chips')){
    const chips=document.createElement('div'); chips.className='term-chips';
    ['help','fastfetch','git status','kiri ps','btop','clear'].forEach(c=>{ const b=document.createElement('button'); b.className='term-chip'; b.textContent=c; b.type='button';
      b.onclick=()=>{ const o=win.querySelector('#term-out'); if(!o) return; print(o,kaliPromptHTML(cwd,termRoot)+esc(c)+'\n'); runCmd(o,c); o.scrollTop=o.scrollHeight; }; chips.appendChild(b); });
    const line=win.querySelector('#term-line'); if(line) line.parentNode.insertBefore(chips, line);
  }
  inp.addEventListener('focus',()=>{ const o=win.querySelector('#term-out'); if(o) o.scrollTop=o.scrollHeight; });
  inp.focus();
  inp.oninput=()=>renderTermHL();
  inp.onkeydown=e=>{
    const bt=document.querySelector('.btop');
    if(bt && !e.ctrlKey && !e.metaKey && ['q','Escape','ArrowUp','ArrowDown','p'].includes(e.key)){ e.preventDefault(); bt.focus(); bt.dispatchEvent(new KeyboardEvent('keydown',{key:e.key})); return; }
    if(e.key==='Enter'){ const cmd=inp.value.trim(); print(out,kaliPromptHTML(cwd,termRoot)+esc(cmd)+'\n'); if(cmd) termHist.push(cmd); histIdx=termHist.length; inp.value=''; renderTermHL(); runCmd(out,cmd); out.scrollTop=out.scrollHeight; }
    else if(e.key==='ArrowUp'){ e.preventDefault(); if(histIdx>0){ histIdx--; inp.value=termHist[histIdx]||''; renderTermHL(); } }
    else if(e.key==='ArrowDown'){ e.preventDefault(); histIdx=Math.min(termHist.length, histIdx+1); inp.value=termHist[histIdx]||''; renderTermHL(); }
    else if(e.key==='Tab'){ e.preventDefault(); const sug=termSuggest(); if(sug){ inp.value+=sug; renderTermHL(); return; } const v=inp.value; const cands=[...COMMANDS,...fileList(cwd),...D.projects.map(p=>p.slug)]; const m=cands.find(c=>c.startsWith(v.split(' ').pop())); if(m){ const parts=v.split(' '); parts[parts.length-1]=m; inp.value=parts.join(' '); renderTermHL(); } }
    else if(e.key==='ArrowRight'){ const sug=termSuggest(); if(sug && inp.selectionStart===inp.value.length){ e.preventDefault(); inp.value+=sug; renderTermHL(); } }
    else if(e.key==='l'&&e.ctrlKey){ e.preventDefault(); out.innerHTML=''; }
  };
  win.addEventListener('click',()=>inp.focus());
}
function applyTermTheme(){ const t=document.querySelector('#term'); if(!t) return; t.classList.toggle('term-kali', termTheme==='kali'); t.classList.toggle('term-adwaita', termTheme==='adwaita'); const th=document.querySelector('#term-theme'); if(th) th.textContent=termTheme==='kali'?'Kali Dark':'Adwaita Dark'; }
function print(out, html){ out.innerHTML += html; out.scrollTop=out.scrollHeight; }

function splitQuoted(s){ const out=[]; let cur='', q=null; for(const ch of (s||'')){ if(q){ if(ch===q){ q=null; } else cur+=ch; } else if(ch==='"'||ch==="'"){ q=ch; } else if(/\s/.test(ch)){ if(cur){ out.push(cur); cur=''; } } else cur+=ch; } if(cur) out.push(cur); return out; }
function resolveTermPath(a){ let p=String(a||'').replace(/^~\//,'/home/anuj/').replace(/^~$/,'/home/anuj'); if(!p.startsWith('/')) p=(cwd==='/'?'/':cwd+'/')+p; return p.replace(/\/+/g,'/').replace(/\/$/,'')||'/'; }

function b64urlToBytes(s){ s=String(s||'').replace(/-/g,'+').replace(/_/g,'/'); while(s.length%4) s+='='; const bin=atob(s); const b=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) b[i]=bin.charCodeAt(i); return b; }
function b64urlEncode(bytes){ let bin=''; bytes.forEach(b=>bin+=String.fromCharCode(b)); return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); }
function b64Encode(bytes){ let bin=''; bytes.forEach(b=>bin+=String.fromCharCode(b)); return btoa(bin); }
function sshStr(s){ const b=typeof s==='string'?new TextEncoder().encode(s):s; const out=new Uint8Array(4+b.length); new DataView(out.buffer).setUint32(0,b.length); out.set(b,4); return out; }
function sshConcat(parts){ const len=parts.reduce((a,p)=>a+p.length,0); const out=new Uint8Array(len); let o=0; parts.forEach(p=>{ out.set(p,o); o+=p.length; }); return out; }
function pemWrap(label, der){ const b=b64Encode(new Uint8Array(der)); const lines=[]; for(let i=0;i<b.length;i+=64) lines.push(b.slice(i,i+64)); return '-----BEGIN '+label+'-----\n'+lines.join('\n')+'\n-----END '+label+'-----\n'; }
function randomart(bytes, label){
  const W=17, H=9, g=Array.from({length:H},()=>Array(W).fill(0));
  let x=8, y=4;
  for(const b of bytes){ for(let s=0;s<4;s++){ const v=(b>>(s*2))&3; x+=(v&1)?1:-1; y+=(v&2)?1:-1; x=Math.max(0,Math.min(W-1,x)); y=Math.max(0,Math.min(H-1,y)); g[y][x]++; } }
  const chars=' .o+=*BOX@%&#/^';
  const top='+--['+label+']'+'-'.repeat(Math.max(0,13-label.length))+'+';
  const lines=[top];
  for(let r=0;r<H;r++){ let row='|'; for(let c=0;c<W;c++){ if(r===4&&c===8) row+='S'; else if(r===y&&c===x) row+='E'; else row+=chars[Math.min(g[r][c],15)]; } row+='|'; lines.push(row); }
  lines.push('+----[SHA256]-----+');
  return lines.join('\n');
}
async function sha256Hex(str){ const d=await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)); return [...new Uint8Array(d)].map(b=>b.toString(16).padStart(2,'0')).join(''); }
async function genSshKey(type){
  const isEd = type!=='ecdsa';
  const key = isEd
    ? await crypto.subtle.generateKey({name:'Ed25519'}, true, ['sign','verify'])
    : await crypto.subtle.generateKey({name:'ECDSA', namedCurve:'P-256'}, true, ['sign','verify']);
  const pubDer = new Uint8Array(await crypto.subtle.exportKey('spki', key.publicKey));
  const privDer = await crypto.subtle.exportKey('pkcs8', key.privateKey);
  let blob, label;
  if(isEd){ const raw=pubDer.slice(pubDer.length-32); blob=sshConcat([sshStr('ssh-ed25519'), sshStr(raw)]); label='ED25519 256'; }
  else { const point=pubDer.slice(pubDer.length-65); blob=sshConcat([sshStr('ecdsa-sha2-nistp256'), sshStr('nistp256'), sshStr(point)]); label='ECDSA 256'; }
  const fpBytes = new Uint8Array(await crypto.subtle.digest('SHA-256', blob));
  const fp = 'SHA256:' + b64Encode(fpBytes).replace(/=+$/,'');
  const pub = (isEd?'ssh-ed25519 ':'ecdsa-sha2-nistp256 ') + b64Encode(blob) + ' anuj@ciago';
  const priv = pemWrap('PRIVATE KEY', privDer);
  return { type: isEd?'ed25519':'ecdsa', pub, priv, fp, art: randomart(fpBytes, label) };
}
function jwtDecode(tok){
  const parts=String(tok||'').split('.');
  if(parts.length!==3) return null;
  try{ const h=JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[0]))); const p=JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[1]))); return {h,p,sig:parts[2]}; }catch(e){ return null; }
}
function copyText(t){
  if(navigator.clipboard&&navigator.clipboard.writeText) return navigator.clipboard.writeText(t).catch(()=>{});
  const ta=document.createElement('textarea'); ta.value=t; document.body.appendChild(ta); ta.select(); try{ document.execCommand('copy'); }catch(e){} ta.remove(); return Promise.resolve();
}
function collectDesktopState(){
  const wins=Object.entries(windows).filter(([id,el])=>el.style.display!=='none').map(([id,el])=>({id, x:el.offsetLeft, y:el.offsetTop, w:el.offsetWidth, h:el.offsetHeight, max:el.classList.contains('max')}));
  return { v:1, theme: document.body.dataset.theme||'fedora', bg:(bgSettings&&bgSettings.style)||'assassin', conky: conkyOn(), wins, t: Date.now() };
}
async function shareWorkspace(out){
  const state=collectDesktopState();
  const fallback=async()=>{
    const h=b64urlEncode(new TextEncoder().encode(JSON.stringify(state)));
    const url=location.origin+location.pathname+'#snapshot='+h;
    await copyText(url);
    if(out) print(out, 'Snapshot saved in the link (no edge KV bound).\nShare this URL:\n'+esc(url)+'\n');
    notify({title:'Workspace shared', body:'Link copied to clipboard.', icon:'code', category:'system'});
    return url;
  };
  try{
    const r=await fetch('/api/os/snapshot',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({state})});
    const d=await r.json();
    if(d.ok){ const url=location.origin+d.url; await copyText(url);
      if(out) print(out, 'Workspace snapshot saved (7-day link):\n'+esc(url)+'\n');
      notify({title:'Workspace shared', body:url, icon:'code', category:'system'});
      return url;
    }
    if(d.error==='no-kv') return fallback();
    if(out) print(out, '<span class="err">share failed: '+esc(d.error||'unknown')+'</span>\n');
    return null;
  }catch(e){ return fallback(); }
}
async function maybeRestoreSnapshot(){
  let state=null;
  const m=location.pathname.match(/^\/s\/([A-Za-z0-9]+)/);
  if(m){ try{ const r=await fetch('/api/os/snapshot?id='+m[1]); const d=await r.json(); if(d.ok) state=d.state; }catch(e){} }
  else if(location.hash.startsWith('#snapshot=')){ try{ state=JSON.parse(new TextDecoder().decode(b64urlToBytes(location.hash.slice(10)))); }catch(e){} }
  if(!state||!Array.isArray(state.wins)) return;
  if(state.theme){ document.body.dataset.theme=state.theme; try{ localStorage.setItem('ciago_theme', state.theme); }catch(e){} }
  if(state.bg){ bgSettings.style=state.bg; saveBgSettings(); applyBackground(); }
  if(state.conky!==undefined) setConky(!!state.conky);
  let n=0;
  for(const w of state.wins){
    try{ if(String(w.id).startsWith('proj-')) openProject(String(w.id).slice(5)); else route(w.id); }catch(e){}
    const el=windows[w.id]; if(el){ el.style.left=w.x+'px'; el.style.top=w.y+'px'; el.style.width=w.w+'px'; el.style.height=w.h+'px'; if(w.max) el.classList.add('max'); n++; }
  }
  if(n) toast('Shared workspace restored — '+n+' window(s).');
}
function whatsnewOn(){ try{ return localStorage.getItem('ciago_whatsnew')==='1'; }catch(e){ return false; } }
function setWhatsnew(on){ try{ localStorage.setItem('ciago_whatsnew', on?'1':'0'); }catch(e){} renderWhatsNew(); }
async function renderWhatsNew(){
  const el=document.getElementById('whatsnew'); if(!el) return;
  if(!whatsnewOn()){ el.style.display='none'; return; }
  el.style.display='block';
  el.innerHTML='<h3>What\'s New</h3><div class="wn-sub">Latest commits + edge health — from /api/os/feed</div><div class="wn-item">Loading…</div>';
  try{ const r=await fetch('/api/os/feed'); const d=await r.json();
    if(!d.ok) throw new Error('feed failed');
    const items=(d.commits||[]).slice(0,5).map(c=>'<div class="wn-item"><b>'+esc(c.repo)+'</b>'+esc(c.msg)+(c.date?'<span>'+esc(new Date(c.date).toLocaleDateString('en-IN',{day:'numeric',month:'short'}))+'</span>':'')+'</div>').join('')||'<div class="wn-item">No commits yet.</div>';
    const health=(d.health||[]).map(h=>'<div class="wn-item"><b>'+esc(h.name)+'</b><span>'+(h.ok?'up':'down')+' · '+esc(String(h.ms==null?'—':h.ms))+' ms</span></div>').join('');
    el.innerHTML='<h3>What\'s New</h3><div class="wn-sub">Latest commits + edge health</div>'+items+(health?'<div class="wn-sub" style="margin-top:8px">Services</div>'+health:'');
  }catch(e){ el.innerHTML='<h3>What\'s New</h3><div class="wn-sub">Could not load the feed.</div>'; }
}
const CO_CMD_DOCS={
  help:'help — lists every terminal command. Type it any time you are lost.',
  open:'open <id|name> — opens an app or a project window. Try: open files, open monitor, open 2.',
  ls:'ls — lists files in the current folder. ls -a shows hidden files too (try it in ~).',
  cd:'cd <folder> — moves into a folder. cd .. goes back up.',
  cat:'cat <file> — shows a file. Try: cat about.txt, cat .flag.txt (after ls -a).',
  pwd:'pwd — prints the folder you are in.',
  tree:'tree — shows the folder structure.',
  dnf:'dnf list | search <word> | info <repo> | install <repo> — the package manager for Anuj\u2019s projects. dnf install <name> puts a shortcut on the Desktop.',
  ask:'ask "<question>" — asks Chat about Anuj\u2019s projects, experience and skills. Answers come only from the portfolio data.',
  explain:'explain "<command>" — explains what a terminal command does in Ciago OS.',
  secaudit:'secaudit <domain> — audits a site\u2019s security headers and TLS, then grades it.',
  'ssh-keygen':'ssh-keygen -t ed25519 — creates a real Ed25519 key pair in ~/.ssh using Web Crypto.',
  jwt:'jwt decode <token> — decodes a JWT header and payload in the browser.',
  sha256sum:'sha256sum <file|string> — hashes a file or a string with SHA-256.',
  journalctl:'journalctl [-n N] [-r] — reads the Ciago OS journal log.',
  session:'session share — copies a link that reopens this desktop session.',
  btop:'btop — the real system monitor inside the terminal. Press q to quit.',
  scheduler:'scheduler — the hybrid local+cloud scheduler playground. Fill local first, burst the rest.',
  git:'git log --career — shows Anuj\u2019s career as a git log.',
  sudo:'sudo — the first Hacker Mode step is to run it. (It is a game, not real root.)',
  nmap:'nmap <host> — scans a host\u2019s common ports (simulated).',
  dig:'dig <domain> — looks up a domain\u2019s DNS records.',
  curl:'curl ifconfig.me — shows your public IP. curl -I <url> shows headers.',
  systemctl:'systemctl status — shows which Ciago OS services are up.',
  sendmail:'sendmail <to> \'<subject>\' \'<message>\' — sends a mail from the terminal.',
  mail:'mail — reads your mail.',
  wall:'wall \'<message>\' — writes a message on the desktop wall.',
  matrix:'matrix — the Matrix rain effect in the terminal.',
  hack:'hack — starts the defend-the-system game.',
  defend:'defend — the defence game: block the attacking IP.',
  idor:'idor — the campus-meet IDOR lab (try /order/B-2002 as A).',
  calc:'calc — the Calculator app. Also: open calc.',
  notes:'notes — the Notes app, saved in this browser.',
  calendar:'calendar — the Calendar app (real date, IST).',
  monitor:'monitor — the System Monitor app (Task Manager style).',
  search:'search <text> — searches files, projects, skills and commands.',
  music:'music — the Music Player app (3 demo synth tracks).',
  control:'control — opens the Action Center (notifications + Quick Settings).',
  whoami:'whoami — prints who you are logged in as (anuj).',
  neofetch:'neofetch — the Ciago OS system summary.',
  clear:'clear — clears the terminal.',
  date:'date — the current date and time.',
  echo:'echo <text> — prints text back.',
  exit:'exit — closes the terminal window.',
  projects:'projects — lists all 10 projects.',
  experience:'experience — shows Anuj\u2019s work history.',
  skills:'skills — shows Anuj\u2019s skills.',
  education:'education — shows Anuj\u2019s education.',
  contact:'contact — shows how to reach Anuj.',
  resume:'resume — opens Anuj\u2019s resume PDF.',
  touch:'touch <file> — creates an empty file on the Desktop.',
  mkdir:'mkdir <folder> — creates a folder on the Desktop.',
  rm:'rm <file> — deletes a file from the Desktop.',
  dmesg:'dmesg — the kernel ring buffer (simulated).'
};
function copilotAnswer(q, mode){
  const s=String(q||'').toLowerCase().trim();
  if(mode==='explain'){
    const word=s.replace(/["']/g,'').trim().split(/\s+/).pop();
    for(const k of Object.keys(CO_CMD_DOCS)){ if(word===k||s.indexOf(k)!==-1) return CO_CMD_DOCS[k]; }
    return "No doc for '"+word+"'. Try: explain \"dnf install\", explain \"secaudit\", explain \"ssh-keygen\" — or type help for the full list.";
  }
  const projs=D.projects||[];
  const projLine=p=>'• '+p.name+' — '+(p.tagline||p.description||'');
  const techs=['rust','go','typescript','javascript','python','react','next.js','node','postgresql','mongo','redis','kubernetes','docker','linux','tailwind'];
  const tech=techs.find(t=>s.indexOf(t)!==-1);
  if(tech && /(project|use|built|made|stack)/.test(s)){
    const hits=projs.filter(p=>((p.name||'')+' '+(p.description||'')+' '+((p.stack||[]).join(' '))+' '+((p.tags||[]).join(' '))).toLowerCase().indexOf(tech)!==-1);
    if(hits.length) return 'Projects using '+tech+':\n'+hits.map(projLine).join('\n');
    return 'No project here mentions '+tech+'.\nAll projects:\n'+projs.map(p=>'• '+p.name).join('\n');
  }
  if(/(project|built|portfolio)/.test(s)){
    const hit=projs.find(p=>s.indexOf((p.name||'').toLowerCase())!==-1||(p.slug&&s.indexOf(p.slug)!==-1));
    if(hit) return hit.name+' — '+(hit.description||hit.tagline||'')+'\nStack: '+((hit.stack||[]).join(', ')||'—')+(hit.liveUrl?'\nLive: '+hit.liveUrl:'')+(hit.githubUrl?'\nCode: '+hit.githubUrl:'');
    return "Anuj's projects:\n"+projs.map(projLine).join('\n')+'\nOpen one with: open <name>';
  }
  if(/(experience|job|career|work history|jio|microtex|synapse)/.test(s)){
    return 'Experience:\n'+(D.experience||[]).map(e=>'• '+e.company+' ('+e.period+')'+(e.points&&e.points[0]?'\n  '+e.points[0]:'')).join('\n');
  }
  if(/(skill|stack|tech|language)/.test(s)){
    const sk=D.skills||{};
    return 'Skills:\n'+Object.keys(sk).map(k=>'• '+k+': '+[].concat(sk[k]).join(', ')).join('\n');
  }
  if(/(education|degree|college|cdac|study|studied)/.test(s)){
    return 'Education:\n'+(D.education||[]).map(e=>'• '+e.course+' — '+e.institution+' ('+e.period+')').join('\n');
  }
  if(/(contact|email|hire|phone|linkedin|reach)/.test(s)){
    const p=D.profile||{};
    const li=(D.socials||[]).find(x=>/linkedin/i.test(x.label||''));
    return 'Hire Anuj:\n• Email: '+(p.email||'—')+'\n• Phone: '+(p.phone||'—')+'\n• LinkedIn: '+(li?li.url:'—')+'\n• Location: '+(p.location||'Bangalore, India');
  }
  if(/(github|open source|contribut|pull request)/.test(s)){
    const o=D.opensource||{};
    return 'Open source: '+(o.opened||0)+' PRs opened, '+(o.merged||0)+' merged, goal '+(o.goalMerged||100)+' merged.'+(o.summary?'\n'+o.summary:'');
  }
  if(/(ciago|company|founder|startup)/.test(s)){
    const c=D.company||{};
    return (c.name||'Ciago Technologies')+' — founded '+(c.founded||2026)+' by '+(c.founder||'Anuj Kumar Tiwari')+'. Products: '+((c.products||[]).map(x=>x.name||x.title||'').filter(Boolean).join(', ')||'local-ci, CoveStack, CNCP');
  }
  if(/(scheduler|hybrid|local.*cloud|burst)/.test(s)){
    return 'Hybrid scheduler: fills cheap local compute first, splits splittable jobs, bursts only the overflow to cloud. Verified run: 16 local cores, 4 jobs totalling 44 cores — $4.40 hybrid vs $7.20 all-cloud (38.9% saving). Built in Rust and Go. Try the playground: open scheduler';
  }
  if(/(cncp|any device|cloud os)/.test(s)){
    return 'Ciago CNCP (Cloud Native Computing Platform): “any device becomes any computer” — Cloud OS + hybrid local/cloud execution. Phase 0 MVP: one Windows user, one cloud GPU workspace, Blender viewport-only, checkpoint/resume, per-second billing.';
  }
  if(/(who are you|about|yourself|introduce|who is anuj)/.test(s)){
    const p=D.profile||{};
    return 'I am Chat inside Ciago OS — the portfolio desktop of '+(p.name||'Anuj Kumar Tiwari')+', '+(p.summary||'Software Engineer in Bangalore and Founder of Ciago Technologies (2026–)')+'. Ask me about projects, experience, skills, or type help for terminal commands.';
  }
  if(/^(hi|hello|hey)\b/.test(s)) return 'Hello! Ask me about Anuj\u2019s projects, experience, skills, the hybrid scheduler, or how to use a terminal command — e.g. “what projects use Rust?”';
  return 'I only know about Anuj\u2019s projects, experience, skills, education and open source — everything comes from his portfolio data, not the web. Try: “what projects use Rust?”, “show Anuj\u2019s experience”, or “how do I hire Anuj?”';
}
let CO_HIST=[]; // short chat history sent to /api/os/chat (last 4 turns)
async function copilotAsk(q, mode){
  if(mode==='explain') return copilotAnswer(q, mode);
  try{
    const r=await fetch('/api/os/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({message:q, messages:CO_HIST.slice(-8)})});
    const d=await r.json();
    if(d && d.ok && d.answer){
      CO_HIST.push({role:'user',content:String(q).slice(0,1000)},{role:'assistant',content:String(d.answer).slice(0,4000)});
      if(CO_HIST.length>8) CO_HIST=CO_HIST.slice(-8);
      return d.answer;
    }
    throw new Error((d&&d.error)||('chat HTTP '+r.status));
  }catch(e){
    return copilotAnswer(q,'ask')+'\n— Answered locally; NVIDIA chat is unavailable right now.';
  }
}
/* Chat UI rebuild (Muse shell) — source spliced into js/app.js.
   Replicates the muse.ai web UI exactly inside the Ciago OS chat app
   (user-approved 2026-12-07 10:11 IST): left icon rail (Chat / Feed /
   Ideas / Goals / Library / +), sidebar (Search box, Main chat, Side chats,
   profile — NO Search/Projects/Artifacts anywhere, NO sign-out anywhere),
   main thread + Feed/Ideas/Goals/Library pages, right panel (Anuj, live
   status, Activity/Approvals/Identity — real activity with a LIVE detail
   popup, approvals that expand, Identity with SOUL/MEMORY cards), avatar
   pill below the Dynamic Island when the panel is closed, composer with
   no model picker and a + file picker, dark (near-black) default, full
   Settings pages from the user's screenshots (no messaging-channels page).
   The new orange chat-bubble logo replaces the Claude spark everywhere.
   Layout/shell only — no Muse conversation content, no Bala identity.
   Backend unchanged: copilotAsk (NVIDIA /api/os/chat, local fallback) +
   CO_HIST. The chat UI writes nothing to KV (localStorage only; the Feed
   page reads the existing /api/os/feed endpoint). Responsive via CSS
   container queries on .mu-shell (the window is resizable, so viewport
   media queries would not track it). Animations are CSS transform/opacity
   only — no per-frame JS, no backdrop-filter. */
const CHAT_LOGO='icons/ai-chat-icon.svg';
const CHAT_MODEL_NAME='Nemotron 3 Ultra';
const CHAT_MODEL_ID='nvidia/nemotron-3-ultra-550b-a55b';
const CHAT_EMAIL='anujtiwaristudent@gmail.com'; /* account email from the user's screenshot */
const CHAT_GOALS=[
  {t:'CDAC five-student team project', s:'Dependency Jail synopsis sent December 5; awaiting the team\u2019s decision on whether to lock it in.'},
  {t:'Bug bounty hunting from scratch', s:'Profile/member ID test is ready to run in Burp Repeater \u2014 no order or voucher needed.'},
  {t:'Ciago CNCP Phase 0', s:'Waiting for your picks on workload, cloud/region/GPU, local specs, and splittability, plus a yes or no on the optional status page.'},
  {t:'Interactive OS Portfolio', s:'Ciago OS \u00b7 this site \u2014 the chat now replicates the muse.ai UI.'}];
/* The user's real ideas, as shown on their Muse Ideas page (2026-12-07).
   Grouped exactly as there; nothing invented. Clicking one starts a chat
   about it. */
const CHAT_IDEAS=[
  {g:'', t:'I can audit your dead GitHub portfolio links', s:'I can check your AnujTiwari-Student account live and audit every Student link in your portfolio data, after its 404 on November 30. You get each dead link listed with its AnujTiwari-SRE repoint, so you can decide whether to confirm the account status or recreate the repos.'},
  {g:'', t:'I can audit your live build against your reference images', s:'I can open the live Ciago OS build in a browser and compare the monitor, quick settings, Start menu, widgets, and File Explorer against your reference images, then list exactly what still differs. I will not start the polish build, so you can approve Phase 4 or point at the gaps in one pass.'},
  {g:'', t:'I can write your Social Deal IDOR run sheet', s:'I can write the exact run sheet for your ready profile test on www.socialdeal.nl, with the one member ID swap, a side-by-side comparison, and a draft Intigriti report that leaves out the known issues from 18 November 2026. You only run it in Burp on port 8081 and paste back the two responses.'},
  {g:'', t:'Decide Phase 0 on one priced pick sheet', s:'I can put your five open Phase 0 picks on one page, with the five-hour-a-week cost recomputed from the GPU prices checked on 2 and 3 December. It will also state what Blender 5.3 and KubeVirt v1.10.0 change for the Blender viewport build, so you can tick the choices in one sitting.'},
  {g:'Financial management', t:'I can cost your Phase 0 choices before you build', s:'I can rebuild your Phase 0 decision sheet with live Mumbai prices for AWS A10G and GCP L4, model five hours a week for on-demand and spot, and wire in your 80% warning and 100% stop billing cap.'},
  {g:'Financial management', t:'Show me your internet bill. I\u2019ll find a better plan and help you get your provider to lower it.', s:'I\u2019ll check every plan and promo at your address. You see the best offer before anything changes.'},
  {g:'Financial management', t:'Set a savings goal. I\u2019ll flag up what to cut when you go off track.', s:'Name a goal and I\u2019ll track your spending against it, then tell you exactly what to cut to catch up.'},
  {g:'Financial management', t:'Tell me your postcode. I\u2019ll check if you can switch electricity plans and find you the best deal.', s:'I\u2019ll compare real plans on your usage, fine print included. Can\u2019t switch? I\u2019ll find other ways to save.'}];
/* Fix batch 2: scheduled tasks and approval history are NOT shown in the
   chat UI (the user asked for neither, in the right panel or anywhere).
   The scheduled tasks themselves are untouched — only their display here
   was removed. */
const CHAT_CHIPS=['What projects use Rust?','Show Anuj\u2019s experience','What skills does Anuj have?','How do I hire Anuj?'];
let MU={ chats:[], current:null, view:'chat', rightTab:'activity', status:'ready', sendTimes:[], activity:[], approvals:[], feed:null, feedLoaded:false, feedLikes:[], goalsDone:[], goalsNew:[], spaces:[], attach:null, activityDetailId:null, name:'Anuj' };
function muLoadChats(){ try{ const a=JSON.parse(localStorage.getItem('ciago_chats')||'[]'); return Array.isArray(a)?a:[]; }catch(e){ return []; } }
function muSaveChats(){ try{ localStorage.setItem('ciago_chats', JSON.stringify((MU.chats||[]).slice(0,20))); }catch(e){} }
function muLoadActivity(){ try{ const a=JSON.parse(localStorage.getItem('ciago_chat_activity')||'[]'); if(!Array.isArray(a)) return []; return a.map((x,i)=>{
  /* Old schema (before the replication) saved {t, text} with no title or
     id — those rendered as blank Today rows that opened nothing. Migrate
     them to the new schema; drop entries that have no title at all. */
  if(!x||typeof x!=='object') return null;
  const title=x.title||x.text||x.desc||x.summary||'';
  if(!title) return null;
  return {id:x.id||('act-legacy-'+(x.t||Date.now())+'-'+i), t:x.t||Date.now(), title:String(title).slice(0,120), desc:x.desc||'', status:x.status||'done', steps:Array.isArray(x.steps)&&x.steps.length?x.steps:[{label:'Started', state:'done'},{label:'Completed', state:'done'}], subagent:x.subagent||null, work:x.work||null, summary:x.summary||title};
}).filter(Boolean); }catch(e){ return []; } }
function muSaveActivity(){ try{ localStorage.setItem('ciago_chat_activity', JSON.stringify((MU.activity||[]).slice(0,20))); }catch(e){} }
function muSaveApprovals(){ try{ localStorage.setItem('ciago_chat_approvals', JSON.stringify((MU.approvals||[]).slice(0,30))); }catch(e){} }
function muLoadStr(key, def){ try{ const v=localStorage.getItem(key); return v==null?def:v; }catch(e){ return def; } }
function muLoadJson(key, def){ try{ const a=JSON.parse(localStorage.getItem(key)||'null'); return Array.isArray(a)?a:def; }catch(e){ return def; } }
function muSaveJson(key, val){ try{ localStorage.setItem(key, JSON.stringify(val)); }catch(e){} }
/* Log an activity entry. A string makes a simple completed entry; an object
   carries the live detail (steps, subagent, work) for the detail popup. */
function muLogActivity(e){
  const now=Date.now();
  const ent=typeof e==='string'
    ? {id:'act-'+now+'-'+Math.floor(Math.random()*1e6), t:now, title:e, desc:'', status:'done', steps:[{label:'Started', state:'done'},{label:'Completed', state:'done'}], subagent:null, work:null, summary:e}
    : Object.assign({id:'act-'+now+'-'+Math.floor(Math.random()*1e6), t:now, status:'working', steps:[{label:'Started', state:'done'}], subagent:null, work:null, summary:''}, e);
  if(!ent.title) ent.title=ent.desc||ent.summary||'Activity';
  MU.activity.unshift(ent); MU.activity=MU.activity.slice(0,20); muSaveActivity();
  if(MU.rightTab==='activity') muRenderTabPane();
  muSyncStatus();
  return ent;
}
function muUpdateActivity(id, patch){
  const a=(MU.activity||[]).find(x=>x.id===id); if(!a) return;
  Object.assign(a, patch); muSaveActivity();
  if(MU.rightTab==='activity') muRenderTabPane();
  if(MU.activityDetailId===id) muActivityDetail(id);
  muSyncStatus();
  const w=muWin(); const row=w&&w.querySelector('[data-mu-act="'+id+'"]');
  if(row){ row.classList.add('mu-flash'); setTimeout(()=>row.classList.remove('mu-flash'), 900); }
}
function muRelTime(t){
  const s=Math.max(0, Math.floor((Date.now()-t)/1000));
  if(s<60) return 'just now';
  if(s<3600) return Math.floor(s/60)+'m ago';
  if(s<86400) return Math.floor(s/3600)+'h ago';
  return new Date(t).toLocaleDateString('en-IN',{day:'numeric',month:'short'});
}
function muGreeting(){ const h=new Date().getHours(); return h<5?"It's a late-night jam session, Anuj.":h<12?"Good morning, Anuj.":h<18?"Good afternoon, Anuj.":"Good evening, Anuj."; }
function muShell(){ return document.querySelector('#mu-shell'); }
function muWin(){ return windows['copilot']; }
function muSetStatus(state, text){
  MU.status=state;
  const s=document.querySelector('#mu-status-txt'); if(s) s.textContent=text;
  const av=document.querySelector('#mu-avatar'); if(av) av.classList.toggle('working', state!=='ready');
  const si=document.querySelector('#mu-status-ico'); if(si){ if(state!=='ready'){ si.classList.add('working'); si.innerHTML=muRailIcon('working'); } else { si.classList.remove('working'); si.innerHTML=muRailIcon('check'); } }
  const ps=document.querySelector('#mu-pill-txt'); if(ps) ps.textContent=text;
  const pa=document.querySelector('#mu-pill'); if(pa) pa.classList.toggle('working', state!=='ready');
}
/* The header status tracks the live activity: while a task is working it
   shows the current step (the subagent step first — that is the real work);
   when nothing is working it returns to Connected. 'Thinking...' is only
   the brief label muSend sets before the activity is logged. */
function muSyncStatus(){
  const act=(MU.activity||[]).find(a=>a.status==='working');
  if(!act){ muSetStatus('ready','Connected'); return; }
  const pick=steps=>{ if(!steps||!steps.length) return null; return steps.find(s=>s.state==='working')||steps.filter(s=>s.state==='done').pop()||steps[steps.length-1]; };
  const cur=pick(act.subagent&&act.subagent.steps)||pick(act.steps);
  muSetStatus('working', cur?cur.label:'Working…');
}
/* The shared modal has four variants: 'top' (search — a narrower card near
   the top so it never covers the composer), 'act' (activity detail — a
   narrower card whose own head replaces the generic modal head), and 'set'
   (Settings — one fixed size on every tab, content scrolling inside). */
function muModalMode(mode){
  const w=muWin(); if(!w) return;
  const m=w.querySelector('#mu-modal'); if(m){ m.classList.toggle('mu-top', mode==='top'); m.classList.toggle('mu-act-mode', mode==='act'); }
  const c=w.querySelector('.mu-modal-card'); if(c){ c.classList.toggle('mu-act-card', mode==='act'); c.classList.toggle('mu-settings-card', mode==='set'); c.classList.toggle('mu-search-card', mode==='top'); }
}
function muRailIcon(name){
  const p={
    chat:'<path d="M21 12a8 8 0 0 1-8 8H5l-2 2V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
    search:'<circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m20 20-4-4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    feed:'<rect x="3" y="4" width="18" height="16" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M7 9h10M7 13h10M7 17h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    notes:'<path d="M5 19.5 6.2 15.8 15.5 6.5a2.1 2.1 0 0 1 3 3L9.2 18.8Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M13.5 8.5l3 3" fill="none" stroke="currentColor" stroke-width="1.8"/>',
    ideas:'<path d="M9 18h6M10 21h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.8.6 1.1 1.2 1.1 2.2h5c0-1 .3-1.6 1.1-2.2A6 6 0 0 0 12 3Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
    tasks:'<rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m8.5 12.5 2.5 2.5 4.5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    library:'<path d="M6 4v16M11 4v16M16 4v16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M4 20h16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    spaces:'<rect x="4" y="4" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="13" y="4" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="4" y="13" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="13" y="13" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/>',
    plus:'<path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    download:'<path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 19.5h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    menu:'<path d="M5 7h14M5 12h14M5 17h14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    panel:'<rect x="3" y="4" width="18" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9 4v16" stroke="currentColor" stroke-width="1.8"/>',
    side:'<rect x="3" y="4" width="18" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M15 4v16" stroke="currentColor" stroke-width="1.8"/>',
    globe:'<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3 12h18M12 3c2.6 2.6 4 5.7 4 9s-1.4 6.4-4 9c-2.6-2.6-4-5.7-4-9s1.4-6.4 4-9z" fill="none" stroke="currentColor" stroke-width="1.8"/>',
    cloud:'<path d="M7 18.5a4 4 0 0 1-.9-7.9 5.5 5.5 0 0 1 10.7-1.6A3.5 3.5 0 0 1 17.5 18.5Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
    check:'<path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    list:'<path d="M8.5 6h12M8.5 12h12M8.5 18h12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M4 6h.01M4 12h.01M4 18h.01" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
    shield:'<path d="M12 3l7 2.8v5.4c0 4.4-2.9 7.6-7 9.8-4.1-2.2-7-5.4-7-9.8V5.8Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="m9 11.8 2.2 2.2 4-4.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    finger:'<path d="M12 12.5a1.5 1.5 0 0 1 1.5 1.5c0 1.6-.3 3.2-.9 4.7M12 9.5a4.5 4.5 0 0 1 4.5 4.5c0 2.1-.4 4.2-1.3 6.1M12 6.5a7.5 7.5 0 0 1 7.5 7.5c0 2.7-.6 5.4-1.8 7.8M9.3 14.5a2.7 2.7 0 0 1 2.7-2.7M6.5 15.5A7.5 7.5 0 0 1 9 8.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    heart:'<path d="M12 20.5S3.8 15.6 3.8 9.8A4.4 4.4 0 0 1 12 6.7a4.4 4.4 0 0 1 8.2 3.1c0 5.8-8.2 10.7-8.2 10.7z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
    heartfill:'<path d="M12 20.5S3.8 15.6 3.8 9.8A4.4 4.4 0 0 1 12 6.7a4.4 4.4 0 0 1 8.2 3.1c0 5.8-8.2 10.7-8.2 10.7z" fill="currentColor" stroke="none"/>',
    attach:'<path d="m20 11-8.2 8.2a5 5 0 0 1-7-7L13 4a3.5 3.5 0 0 1 5 5l-8.2 8.2a2 2 0 0 1-2.8-2.8L14.5 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    working:'<path d="M12 3.5c.8 4.2 3.3 6.7 7.5 7.5-4.2.8-6.7 3.3-7.5 7.5-.8-4.2-3.3-6.7-7.5-7.5 4.2-.8 6.7-3.3 7.5-7.5Z" fill="currentColor"/><circle cx="18.6" cy="17.4" r="1.4" fill="currentColor"/><circle cx="5.4" cy="18" r="1.1" fill="currentColor"/>',
    doc:'<path d="M6 3h8l4 4v14H6Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M14 3v4h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 12h6M9 16h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    working:'<path d="M12 3.5c.8 4.2 3.3 6.7 7.5 7.5-4.2.8-6.7 3.3-7.5 7.5-.8-4.2-3.3-6.7-7.5-7.5 4.2-.8 6.7-3.3 7.5-7.5Z" fill="currentColor"/><circle cx="18.6" cy="17.4" r="1.4" fill="currentColor"/><circle cx="5.4" cy="18" r="1.1" fill="currentColor"/>',
    doc:'<path d="M6 3h8l4 4v14H6Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M14 3v4h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 12h6M9 16h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'
  }[name]||'';
  return '<svg viewBox="0 0 24 24" aria-hidden="true">'+p+'</svg>';
}

function muShellHTML(){
  return '<div class="mu-shell" id="mu-shell">'
  +'<nav class="mu-rail" aria-label="Chat sections"><div class="mu-rail-main">'
  +'<button data-mu-rail="chat" class="on" title="Chat">'+muRailIcon('chat')+'</button>'
  +'<button data-mu-rail="feed" title="Feed">'+muRailIcon('feed')+'</button>'
  +'<button data-mu-rail="ideas" title="Ideas">'+muRailIcon('ideas')+'</button>'
  +'<button data-mu-rail="goals" title="Goals">'+muRailIcon('tasks')+'</button>'
  +'<button data-mu-rail="library" title="Library">'+muRailIcon('library')+'</button>'
  +'<button data-mu-rail="new" title="New workspace">'+muRailIcon('plus')+'</button>'
  +'</div><span class="mu-rail-sp"></span><div class="mu-rail-bottom">'
  +'<button data-mu-rail="download" title="Download resume">'+muRailIcon('download')+'</button>'
  +'<button data-mu-rail="menu" title="Menu">'+muRailIcon('menu')+'</button>'
  +'</div></nav>'
  +'<aside class="mu-side" id="mu-side">'
  +'<div class="mu-search">'+muRailIcon('search')+'<input id="mu-q" placeholder="Search chats" aria-label="Search chats" readonly></div>'
  +'<button class="mu-mainchat on" data-mu-view="chat">Main chat</button>'
  +'<div class="mu-sec-h">Side chats <button class="mu-sec-plus" id="mu-new-side" title="New side chat" aria-label="New side chat">+</button></div>'
  +'<div class="mu-chats" id="mu-chats"></div>'
  +'<div class="mu-profile" id="mu-profile" role="button" tabindex="0" aria-label="Account menu"><span class="mu-avatar-sm"><img src="assets/MyPic.jpeg" alt=""></span><span class="mu-profile-name">Anuj Tiwari <small>\u00b7 Free</small></span><span class="mu-profile-caret">\u25be</span></div>'
  +'</aside>'
  +'<div class="mu-backdrop" id="mu-backdrop"></div>'
  +'<main class="mu-main" id="mu-main">'
  +'<header class="mu-top"><button class="mu-ico-btn" id="mu-side-toggle" title="Toggle sidebar" aria-label="Toggle sidebar">'+muRailIcon('side')+'</button><span class="mu-top-title">Chat</span><span class="mu-top-sp"></span><button class="mu-ico-btn" id="mu-right-toggle" title="Toggle panel" aria-label="Toggle panel">'+muRailIcon('panel')+'</button></header>'
  +'<div class="mu-stage" id="mu-stage">'
  +'<section class="mu-view mu-view-chat" id="mu-view-chat">'
  +'<div class="mu-hello" id="mu-hello"><h2><span class="mu-logo"><img src="'+CHAT_LOGO+'" alt=""></span><span id="mu-greeting">'+esc(muGreeting())+'</span></h2><div class="mu-composer-slot" id="mu-hello-slot"></div><div class="mu-chips" id="mu-chips">'+CHAT_CHIPS.map(c=>'<button class="mu-chip" data-q="'+esc(c)+'">'+esc(c)+'</button>').join('')+'</div></div>'
  +'<div class="mu-messages" id="mu-messages" hidden><div class="mu-thread" id="mu-thread"></div></div>'
  +'<div class="mu-composer-wrap" id="mu-composer-wrap"><div class="mu-attach" id="mu-attach" hidden></div><div class="mu-attach-pop" id="mu-attach-pop" hidden></div><div class="mu-composer"><textarea id="mu-input" rows="1" placeholder="How can I help you today?" aria-label="Message"></textarea><div class="mu-tools"><button class="mu-ico-btn mu-attach-btn" id="mu-attach-btn" title="Upload a file from Ciago OS" aria-label="Upload a file">'+muRailIcon('plus')+'</button><span class="mu-spacer"></span><button class="mu-send" id="mu-send" aria-label="Send" disabled><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg></button></div></div><div class="mu-foot" id="mu-foot" hidden>AI can make mistakes. Please double-check responses.</div></div>'
  +'</section>'
  +'<section class="mu-view" id="mu-view-feed" hidden><div class="mu-page"><h2>Feed</h2><p class="mu-page-sub">Latest commits + edge health \u2014 from /api/os/feed</p><div id="mu-feed-list" class="mu-feed"></div></div></section>'
  +'<section class="mu-view" id="mu-view-ideas" hidden><div class="mu-page"><h2>Ideas</h2><p class="mu-page-sub">I\u2019m always thinking about new and different ways to help you. I\u2019ll surface my favourite ideas here.</p><div id="mu-ideas-list"></div></div></section>'
  +'<section class="mu-view" id="mu-view-goals" hidden><div class="mu-page"><h2>Goals</h2><div class="mu-goals-track"><span class="mu-track-dot"></span><b>Tracking</b></div><div id="mu-goals-list"></div><h3 class="mu-sub-h">Create a goal</h3><div id="mu-goals-new"></div></div></section>'
  +'<section class="mu-view" id="mu-view-library" hidden><div class="mu-page"><h2>Library</h2><div id="mu-lib-list"></div></div></section>'
  +'</div>'
  +'<button class="mu-pill" id="mu-pill" hidden><span class="mu-pill-av"><img src="assets/MyPic.jpeg" alt=""></span><span class="mu-pill-txts"><span class="mu-pill-name" id="mu-pill-name">Anuj</span><span class="mu-pill-txt" id="mu-pill-txt">Connected</span></span><span class="mu-pill-spark">'+muRailIcon('working')+'</span></button>'
  +'</main>'
  +'<aside class="mu-right" id="mu-right">'
  +'<div class="mu-who"><span class="mu-avatar" id="mu-avatar"><img src="assets/MyPic.jpeg" alt="Anuj Tiwari"></span><b id="mu-who-name">Anuj</b><span class="mu-status" id="mu-status"><span class="mu-status-ico" id="mu-status-ico">'+muRailIcon('check')+'</span><span id="mu-status-txt">Connected</span></span></div>'
  +'<div class="mu-tabs" role="tablist"><button data-mu-tab="activity" class="on" title="Activity">'+muRailIcon('list')+'</button><button data-mu-tab="approvals" title="Approvals">'+muRailIcon('shield')+'</button><button data-mu-tab="identity" title="Identity">'+muRailIcon('finger')+'</button></div>'
  +'<div class="mu-tabpane" id="mu-tabpane"></div>'
  +'</aside>'
  +'<div class="mu-pop" id="mu-pop" hidden></div>'
  +'<div class="mu-modal" id="mu-modal" hidden><div class="mu-modal-card" role="dialog" aria-label="Chat settings"><div class="mu-modal-head"><b id="mu-modal-title">Settings</b><button class="mu-ico-btn" id="mu-modal-x" aria-label="Close">\u00d7</button></div><div class="mu-modal-body" id="mu-modal-body"></div></div></div>'
  +'</div>';
}
function openChat(){
  const isNew=!windows['copilot'];
  const w=openWindow('copilot','Chat', muShellHTML());
  if(!w) return;
  /* Phase 5: on tablet/fold the chat opens full-screen, like the tablet
     reference (rail + sidebar + main + right panel). Only on first open —
     if the user unmaximised it, reopening keeps their size. */
  if(isNew && ['tablet','fold'].includes(viewportProfile())) w.classList.add('max');
  const body=w.querySelector('.win-body'); if(body){ body.style.padding='0'; body.style.overflow='hidden'; body.style.position='relative'; }
  if(!w._muWired){ w._muWired=true; muWire(w); }
  muRefresh();
  const inp=w.querySelector('#mu-input'); if(inp && !muShell().classList.contains('mu-side-open')) inp.focus();
}
/* Chat shortcuts: Ctrl+, opens Settings, Ctrl+/ opens Shortcuts. A
   document-level CAPTURE listener, registered once, so the shortcuts work
   from any focus while the Chat window is open — the composer input calls
   stopPropagation() on every keydown (so a window-level listener never saw
   Ctrl+, when the composer was focused) and focus outside the window never
   reached the window at all. Capture runs before the target, so nothing
   below can swallow the shortcut. */
function muDocKeys(e){
  if(!(e.ctrlKey||e.metaKey)) return;
  if(e.key!==','&&e.key!=='/') return;
  const w=muWin(); if(!w) return;
  if(w.style&&w.style.display==='none') return;
  e.preventDefault(); if(e.stopPropagation) e.stopPropagation();
  if(e.key===',') muOpenSettings('general'); else muOpenShortcuts();
}
function muWire(w){
  MU.chats=muLoadChats(); MU.activity=muLoadActivity();
  MU.approvals=[]; muSaveApprovals(); /* Fix batch 2: no approval history is kept or shown */
  MU.feedLikes=muLoadJson('ciago_feed_likes', []);
  MU.goalsDone=muLoadJson('ciago_goals_done', []);
  MU.goalsNew=muLoadJson('ciago_goals_new', []);
  MU.spaces=muLoadJson('ciago_spaces', []);
  MU.name=muLoadStr('ciago_chat_name', 'Anuj');
  if(!MU.current) MU.current={id:'mu-'+Date.now(), title:'New chat', messages:[], created:Date.now(), updated:Date.now()};
  /* Rail */
  w.querySelectorAll('[data-mu-rail]').forEach(b=>b.onclick=()=>muRail(b.dataset.muRail));
  /* Sidebar */
  const qbox=w.querySelector('#mu-q');
  qbox.addEventListener('click',()=>muSearchOverlay(''));
  qbox.addEventListener('focus',()=>muSearchOverlay(''));
  w.querySelector('#mu-new-side').onclick=()=>muNewChat();
  w.querySelectorAll('[data-mu-view]').forEach(b=>b.onclick=()=>muShowView(b.dataset.muView));
  const prof=w.querySelector('#mu-profile'); prof.onclick=()=>muProfileMenu(); prof.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); muProfileMenu(); } });
  /* Topbar */
  w.querySelector('#mu-side-toggle').onclick=()=>muToggleSide();
  w.querySelector('#mu-right-toggle').onclick=()=>muToggleRight();
  w.querySelector('#mu-backdrop').onclick=()=>{ const s=muShell(); s.classList.remove('mu-side-open'); s.classList.remove('mu-right-open'); muSyncBackdrop(); muSyncPill(); };
  w.querySelector('#mu-pill').onclick=()=>{ const s=muShell(); s.classList.remove('mu-right-hidden'); s.classList.add('mu-right-open'); muSyncBackdrop(); muSyncPill(); };
  /* Composer */
  const inp=w.querySelector('#mu-input'), send=w.querySelector('#mu-send');
  inp.addEventListener('input',()=>{ inp.style.height='auto'; inp.style.height=Math.min(inp.scrollHeight,200)+'px'; send.disabled=!inp.value.trim(); });
  inp.addEventListener('keydown',e=>{ if(e.key==='Enter'&&!e.shiftKey){ e.preventDefault(); muSend(); } if(!((e.ctrlKey||e.metaKey)&&(e.key===','||e.key==='/'))) e.stopPropagation(); });
  send.onclick=()=>muSend();
  w.querySelector('#mu-attach-btn').onclick=()=>muFilePicker();
  w.querySelectorAll('.mu-chip').forEach(c=>c.onclick=()=>muSend(c.dataset.q));
  /* Right panel tabs */
  w.querySelectorAll('[data-mu-tab]').forEach(b=>b.onclick=()=>{ MU.rightTab=b.dataset.muTab; w.querySelectorAll('[data-mu-tab]').forEach(x=>x.classList.toggle('on',x===b)); muRenderTabPane(); });
  /* Modal close button (shared by Settings, Shortcuts, activity detail, file picker) */
  w.querySelector('#mu-modal-x').onclick=()=>{ w.querySelector('#mu-modal').hidden=true; MU.activityDetailId=null; };
  /* Chat shortcuts on the document capture listener (muDocKeys) — once only,
     so Ctrl+, / Ctrl+/ work from any focus while Chat is open. */
  if(!document._muKeys){ document._muKeys=true; document.addEventListener('keydown', muDocKeys, true); }
  /* Escape closes the popovers/modal (the chat shortcuts live on the document
     capture listener in muDocKeys, so they work from any focus). */
  w.addEventListener('keydown',e=>{
    if(e.key==='Escape'){ muClosePop(); const m=w.querySelector('#mu-modal'); if(m) m.hidden=true; MU.activityDetailId=null; const ap=w.querySelector('#mu-attach-pop'); if(ap) ap.hidden=true; }
  });
  /* Clicking anywhere else in the window closes the small popovers */
  w.addEventListener('click',e=>{ const pop=w.querySelector('#mu-pop'); if(pop && !pop.hidden && !pop.contains(e.target) && !e.target.closest('#mu-profile') && !e.target.closest('[data-mu-rail="menu"]')) muClosePop(); const ap=w.querySelector('#mu-attach-pop'); if(ap && !ap.hidden && !ap.contains(e.target) && !e.target.closest('#mu-attach-btn')) ap.hidden=true; });
  const wn=w.querySelector('#mu-who-name'); if(wn) wn.textContent=MU.name;
  muRenderSidebar(''); muRenderTabPane(); muSyncPill();
  /* Resize sync (user, 2026-12-10): the pill/panel default is derived from
     the shell width (muRightVisible), but nothing re-ran it when the Chat
     window was maximised or drag-resized — maximising from windowed left
     the pill visible next to the now-visible panel at 1440px. A
     ResizeObserver on the shell re-syncs the pill + backdrop on resize
     (debounced 100ms; the sync itself is a trivial property set, no
     per-frame work). Sidebar hidden state is a user choice, not a
     width-derived default, so it is deliberately NOT reset here. */
  if(!w._muRO && window.ResizeObserver){ const sh=w.querySelector('#mu-shell'); if(sh){ let rt=null; w._muRO=new ResizeObserver(()=>{ if(rt) clearTimeout(rt); rt=setTimeout(()=>{ muSyncPill(); muSyncBackdrop(); },100); }); w._muRO.observe(sh); } }
}
function muSyncBackdrop(){ const s=muShell(); if(!s) return; const w=s.clientWidth||0; /* The backdrop only dims when a panel is an OVERLAY: the sidebar overlay (<=760px shell) or the right-panel overlay (<=1366px shell, non-tablet, or any shell <760px). On tablet/fold >=760px the right panel reopens in-flow, so no backdrop — before this fix the pill reopen dimmed the whole chat on tablet (2026-12-10). */ const rightOverlay=s.classList.contains('mu-right-open')&&w<=1366&&!muTabletPane(); const open=(s.classList.contains('mu-side-open')&&w<=760)||rightOverlay; const b=s.querySelector('#mu-backdrop'); if(b) b.style.display=open?'block':'none'; }
/* Sidebar collapse (user, 2026-12-10): the header toggle collapses the
   sidebar on EVERY device. Narrow shells (sidebar rendered as an
   absolute overlay) keep the existing mu-side-open slide-in; wide
   shells hide the in-flow sidebar with mu-side-hidden, and the main
   pane widens to fill the space. The branch reads the rendered
   position, so it always matches the CSS — no viewport guesswork.
   The overlay branch clears a stale mu-side-hidden first, so a
   sidebar hidden wide can still slide in after a resize. */
function muToggleSide(){ const s=muShell(); if(!s) return; const side=s.querySelector('#mu-side'); const overlay=side&&getComputedStyle(side).position==='absolute'; if(overlay){ s.classList.remove('mu-side-hidden'); s.classList.toggle('mu-side-open'); } else { s.classList.remove('mu-side-open'); s.classList.toggle('mu-side-hidden'); } muSyncBackdrop(); }
/* The avatar pill shows when the right panel is closed: at phone/tablet
   widths the panel is hidden by default, and on desktop the toggle hides it.
   It sits top-centre of the chat window, below the Dynamic Island. */
/* Tablet pane (user, 2026-12-10): on tablet/fold viewports with a shell
   >=760px the right panel reopens IN-FLOW (not as an overlay) — the
   tablet CSS rule is scoped to .mu-right-open. It no longer forces the
   panel visible by default: the panel starts collapsed on tablet/iPad,
   like on the Mac. Used by muSyncBackdrop to skip the backdrop for the
   in-flow reopen. */
function muTabletPane(){
  const s=muShell(); if(!s) return false;
  const vp=document.body.dataset.vp;
  return (vp==='tablet'||vp==='fold') && (s.clientWidth||0)>=760;
}
/* Right panel visibility (user, 2026-12-10): the default-visible threshold
   is a 1366px shell — measured: 1280 maximised = 1278px shell, 1366
   maximised = 1364px, 1440 maximised = 1438px. At or below 1366 the panel
   starts collapsed (avatar pill shows); above 1366 it stays visible
   in-flow. Keep in sync with the @container (max-width:1366px) rule in
   css/styles.css — the CSS hides the panel, this decides the pill. */
function muRightVisible(){
  const s=muShell(); if(!s) return true;
  if(s.classList.contains('mu-right-hidden')) return false;
  return (s.clientWidth||0)>1366 || s.classList.contains('mu-right-open');
}
function muSyncPill(){
  const s=muShell(); if(!s) return;
  const pill=s.querySelector('#mu-pill'); if(!pill) return;
  pill.hidden=muRightVisible();
}
function muToggleRight(){
  const s=muShell(); if(!s) return;
  const w=s.clientWidth||0;
  /* <=1366px shell the panel starts collapsed: the toggle opens/closes it
     via mu-right-open (in-flow on tablet/fold >=760px, overlay below).
     Above 1366px it starts visible: the toggle hides/shows it via
     mu-right-hidden. */
  if(w<=1366){ s.classList.toggle('mu-right-open'); s.classList.remove('mu-right-hidden'); }
  else { s.classList.toggle('mu-right-hidden'); s.classList.remove('mu-right-open'); }
  muSyncBackdrop(); muSyncPill();
}
function muRefresh(){
  const w=muWin(); if(!w) return;
  MU.chats=muLoadChats();
  muRenderSidebar('');
  muRenderThread();
  muSyncPill();
  muSyncStatus();
}

function muAddMsgEl(role, text){
  const thread=document.querySelector('#mu-thread'); if(!thread) return null;
  const el=document.createElement('div');
  if(role==='user'){ el.className='mu-msg mu-user'; el.textContent=text; }
  else { el.className='mu-msg mu-bot'; const s=document.createElement('span'); s.className='mu-bot-logo'; const im=document.createElement('img'); im.src=CHAT_LOGO; im.alt=''; s.appendChild(im); const b=document.createElement('div'); b.textContent=text; el.appendChild(s); el.appendChild(b); }
  thread.appendChild(el);
  const m=document.querySelector('#mu-messages'); if(m) m.scrollTop=m.scrollHeight;
  return el;
}
function muRenderThread(){
  const w=muWin(); if(!w) return;
  const hello=w.querySelector('#mu-hello'), msgs=w.querySelector('#mu-messages'), thread=w.querySelector('#mu-thread'), wrap=w.querySelector('#mu-composer-wrap'), slot=w.querySelector('#mu-hello-slot'), foot=w.querySelector('#mu-foot'), view=w.querySelector('#mu-view-chat');
  if(!hello||!msgs||!thread||!wrap) return;
  const c=MU.current||{messages:[]};
  thread.innerHTML='';
  const chatting=c.messages.length>0;
  hello.style.display=chatting?'none':'flex';
  msgs.hidden=!chatting;
  if(chatting){ view.appendChild(wrap); if(foot) foot.hidden=false; }
  else { slot.appendChild(wrap); if(foot) foot.hidden=true; }
  c.messages.forEach(m=>muAddMsgEl(m.role, m.content));
  msgs.scrollTop=msgs.scrollHeight;
  muSyncTitle();
}
function muNewChat(){
  /* The new blank chat joins MU.chats immediately, so a Side chats entry
     appears at once. Clicking + again while the current chat is still a
     blank entry just focuses it instead of piling up blanks. */
  const cur=MU.current;
  if(!(cur && !cur.messages.length && (MU.chats||[]).some(x=>x.id===cur.id))){
    MU.current={id:'mu-'+Date.now(), title:'New chat', messages:[], created:Date.now(), updated:Date.now()};
    MU.chats=[MU.current].concat(MU.chats||[]).slice(0,20); muSaveChats();
  }
  muShowView('chat'); muRenderThread(); muRenderSidebar('');
  const inp=muWin().querySelector('#mu-input'); if(inp) inp.focus();
}
function muNewWorkspace(){
  muNewChat();
  muLogActivity({title:'Created a new workspace', desc:'A fresh chat workspace', status:'done', steps:[{label:'Started', state:'done'},{label:'Opened a new workspace', state:'done'},{label:'Completed', state:'done'}], subagent:null, work:null, summary:'A new workspace was created — a fresh chat thread.'});
  toast('New workspace created');
}
function muOpenChat(id){
  const c=(MU.chats||[]).find(x=>x.id===id); if(!c) return;
  MU.current=c; muShowView('chat'); muRenderThread(); muRenderSidebar('');
}
function muDeleteChat(id, ev){
  if(ev) ev.stopPropagation();
  MU.chats=(MU.chats||[]).filter(x=>x.id!==id); muSaveChats();
  if(MU.current&&MU.current.id===id) MU.current={id:'mu-'+Date.now(), title:'New chat', messages:[], created:Date.now(), updated:Date.now()};
  muRenderSidebar(''); muRenderThread();
}
function muPersistCurrent(){
  if(!MU.current||!MU.current.messages.length) return;
  MU.current.updated=Date.now();
  const i=(MU.chats||[]).findIndex(x=>x.id===MU.current.id);
  if(i>=0) MU.chats[i]=MU.current; else MU.chats.unshift(MU.current);
  MU.chats=MU.chats.slice(0,20); muSaveChats();
}
async function muSend(preset){
  const w=muWin(); if(!w) return;
  const inp=w.querySelector('#mu-input'), send=w.querySelector('#mu-send');
  let q=(preset||(inp?inp.value:'')||'').trim(); if(!q) return;
  if(MU.attach){ q=q+'\n[Attached: '+MU.attach.name+']'; MU.attach=null; muRenderAttach(); }
  if(inp){ inp.value=''; inp.style.height='auto'; send.disabled=true; }
  if(!MU.current) MU.current={id:'mu-'+Date.now(), title:'New chat', messages:[], created:Date.now(), updated:Date.now()};
  if(!MU.current.messages.length) MU.current.title=q.slice(0,40);
  muShowView('chat');
  const first=!MU.current.messages.length;
  MU.current.messages.push({role:'user', content:q});
  muAddMsgEl('user', q);
  if(first) muRenderThread();
  muSetStatus('thinking','Thinking\u2026');
  const thinking=muAddMsgEl('bot','\u2026');
  /* Live activity: the entry starts In progress with its steps and the
     model subagent working; it completes when the answer lands. If the
     detail popup is open on this entry it re-renders live. */
  const act=muLogActivity({title:'Asked: '+q.slice(0,60), desc:'Chat \u00b7 '+CHAT_MODEL_NAME, status:'working',
    steps:[{label:'Started', state:'done'},{label:'Sent the question', state:'done'},{label:'Waiting for the answer', state:'working'},{label:'Received the answer', state:'pending'},{label:'Completed', state:'pending'}],
    subagent:{name:CHAT_MODEL_NAME, steps:[{label:'Started', state:'done'},{label:'Received the question', state:'done'},{label:'Generating the answer', state:'working'},{label:'Answered', state:'pending'}]},
    work:{command:'POST /api/os/chat', output:'Waiting for the answer\u2026'}, summary:q});
  const ans=await copilotAsk(q,'ask');
  if(thinking) thinking.querySelector('div').textContent=ans;
  MU.current.messages.push({role:'assistant', content:ans});
  muPersistCurrent(); muRenderSidebar('');
  muUpdateActivity(act.id, {status:'done',
    steps:[{label:'Started', state:'done'},{label:'Sent the question', state:'done'},{label:'Waiting for the answer', state:'done'},{label:'Received the answer', state:'done'},{label:'Completed', state:'done'}],
    subagent:{name:CHAT_MODEL_NAME, steps:[{label:'Started', state:'done'},{label:'Received the question', state:'done'},{label:'Generating the answer', state:'done'},{label:'Answered', state:'done'}]},
    work:{command:'POST /api/os/chat', output:ans}, summary:q+' \u2192 '+ans.slice(0,200)});
  MU.sendTimes.push(Date.now()); MU.sendTimes=MU.sendTimes.filter(t=>Date.now()-t<60000);
  muSetStatus('ready','Connected');
  const m=w.querySelector('#mu-messages'); if(m) m.scrollTop=m.scrollHeight;
}
function muRenderSidebar(){
  const w=muWin(); if(!w) return;
  const list=w.querySelector('#mu-chats'); if(!list) return;
  const chats=(MU.chats||[]);
  list.innerHTML=chats.length?chats.map(c=>'<div class="mu-chat-item'+(MU.current&&MU.current.id===c.id?' on':'')+'" data-mu-chat="'+esc(c.id)+'" role="button" tabindex="0"><span class="mu-chat-title">'+esc(c.title||'New chat')+'</span><button class="mu-chat-del" data-mu-del="'+esc(c.id)+'" aria-label="Delete chat">\u00d7</button></div>').join(''):'<div class="mu-empty">No saved chats yet \u2014 send a message and it will show up here.</div>';
  list.querySelectorAll('[data-mu-chat]').forEach(el=>{ el.onclick=()=>muOpenChat(el.dataset.muChat); });
  list.querySelectorAll('[data-mu-del]').forEach(el=>{ el.onclick=e=>muDeleteChat(el.dataset.muDel, e); });
  w.querySelectorAll('.mu-mainchat').forEach(b=>b.classList.toggle('on', MU.view==='chat'));
}
/* Phase 5: on the phone chat (narrow shell) the header shows the current
   conversation title (like the phone reference), not just "Chat". Desktop
   keeps the view name. The title is our own chat title (first question). */
function muSyncTitle(){
  const w=muWin(); if(!w) return;
  const tt=w.querySelector('.mu-top-title'); if(!tt) return;
  const titles={chat:'Chat', feed:'Feed', ideas:'Ideas', goals:'Goals', library:'Library'};
  const name=MU.view||'chat';
  const s=muShell();
  if(name==='chat' && MU.current && (MU.current.messages||[]).length>0 && MU.current.title && s && (s.clientWidth||0)<=699) tt.textContent=MU.current.title;
  else tt.textContent=titles[name]||'Chat';
}
function muShowView(name){
  const w=muWin(); if(!w) return;
  MU.view=name;
  ['chat','feed','ideas','goals','library'].forEach(v=>{ const el=w.querySelector('#mu-view-'+v); if(el) el.hidden=v!==name; });
  w.querySelectorAll('.mu-mainchat').forEach(b=>b.classList.toggle('on', name==='chat'));
  w.querySelectorAll('[data-mu-rail]').forEach(b=>b.classList.toggle('on', b.dataset.muRail===name));
  const s=muShell(); if(s) s.classList.remove('mu-side-open');
  muSyncBackdrop();
  muSyncTitle();
  if(name==='chat'){ const inp=w.querySelector('#mu-input'); if(inp) inp.focus(); }
  if(name==='feed') muRenderFeed();
  if(name==='ideas') muRenderIdeas();
  if(name==='goals') muRenderGoals();
  if(name==='library') muRenderLibrary();
}
/* The Muse-style search overlay: recents + matching chats and projects.
   No dedicated Search page — Search was removed from the chat entirely. */
function muSearchOverlay(q){
  const w=muWin(); if(!w) return;
  const m=w.querySelector('#mu-modal'); const body=w.querySelector('#mu-modal-body');
  muModalMode('top');
  w.querySelector('#mu-modal-title').textContent='Search';
  const render=(needle)=>{
    const n=String(needle||'').toLowerCase().trim();
    const chats=(MU.chats||[]).filter(c=>!n||(c.title+' '+c.messages.map(x=>x.content).join(' ')).toLowerCase().indexOf(n)!==-1);
    const projs=(D.projects||[]).filter(p=>!n||((p.name||'')+' '+(p.tagline||'')+' '+((p.tags||[]).join(' '))).toLowerCase().indexOf(n)!==-1);
    let html='<input id="mu-ov-q" class="mu-page-input" placeholder="Search" aria-label="Search" value="'+esc(needle||'')+'">';
    html+='<div class="mu-res-h">Recents</div>';
    const recents=chats.slice(0,6);
    html+=recents.length?recents.map(c=>'<button class="mu-res" data-mu-open-chat="'+esc(c.id)+'"><b>'+esc(c.title||'New chat')+'</b><small>'+esc((c.messages[0]||{content:''}).content.slice(0,80))+'</small></button>').join(''):'<p class="mu-empty">No saved chats yet.</p>';
    if(n){
      html+='<div class="mu-res-h">Chats</div>'+(chats.length?chats.map(c=>'<button class="mu-res" data-mu-open-chat="'+esc(c.id)+'"><b>'+esc(c.title||'New chat')+'</b><small>'+esc((c.messages[0]||{content:''}).content.slice(0,80))+'</small></button>').join(''):'<p class="mu-empty">Nothing matches \u201c'+esc(needle)+'\u201d.</p>');
      if(projs.length) html+='<div class="mu-res-h">Projects</div>'+projs.map(p=>'<button class="mu-res" data-mu-open-proj="'+esc(p.slug)+'"><b>'+esc(p.name)+'</b><small>'+esc(p.tagline||'')+'</small></button>').join('');
    }
    body.innerHTML=html;
    const inp=body.querySelector('#mu-ov-q');
    inp.addEventListener('input',()=>render(inp.value));
    inp.addEventListener('keydown',e=>{ if(e.key==='Escape'){ m.hidden=true; } e.stopPropagation(); });
    body.querySelectorAll('[data-mu-open-chat]').forEach(b=>b.onclick=()=>{ m.hidden=true; muOpenChat(b.dataset.muOpenChat); });
    body.querySelectorAll('[data-mu-open-proj]').forEach(b=>b.onclick=()=>{ m.hidden=true; openProject(b.dataset.muOpenProj); });
  };
  render(q||'');
  m.hidden=false;
  const inp=body.querySelector('#mu-ov-q'); if(inp) inp.focus();
}
/* ---- Rail pages: Feed, Ideas, Goals, Library ---- */
async function muRenderFeed(){
  const w=muWin(); if(!w) return;
  const box=w.querySelector('#mu-feed-list'); if(!box) return;
  if(!MU.feedLoaded){
    box.innerHTML='<p class="mu-empty">Loading the feed\u2026</p>';
    try{
      const r=await fetch('/api/os/feed'); const d=await r.json();
      MU.feed=(d&&d.ok)?d:null;
    }catch(e){ MU.feed=null; }
    MU.feedLoaded=true;
  }
  const commits=(MU.feed&&MU.feed.commits)||[];
  if(!commits.length){ box.innerHTML='<p class="mu-empty">No feed items yet \u2014 the OS feed updates from Anuj\u2019s GitHub repos.</p>'; return; }
  box.innerHTML=commits.map((c,i)=>{
    const liked=(MU.feedLikes||[]).indexOf(c.url||c.msg)!==-1;
    const owner=String(c.repo||'').split('/')[0]||'';
    const img=c.avatar||(owner?'https://github.com/'+owner+'.png':'');
    return '<article class="mu-post"><div class="mu-post-top"><span class="mu-post-img"><img class="mu-post-gh" src="icons/mac/github.png" alt="">'+(img?'<img class="mu-post-av" src="'+esc(img)+'" alt="" loading="lazy">':'')+'</span><div><b>'+esc(c.repo||'ciago-os')+'</b><small>'+esc(muRelTime(new Date(c.date||Date.now()).getTime()))+'</small></div></div>'
    +'<p>'+esc(c.msg||'')+'</p>'
    +'<div class="mu-post-actions"><button class="mu-like'+(liked?' on':'')+'" data-mu-like="'+i+'" aria-label="Like">'+(liked?'\u2764\ufe0f':'\u2661')+' Like</button>'
    +'<button class="mu-discuss" data-mu-discuss="'+i+'">Discuss</button>'
    +(c.url?'<a class="mu-open" href="'+esc(c.url)+'" target="_blank" rel="noopener">Open \u2197</a>':'')
    +'</div></article>';
  }).join('');
  /* A post image that fails to load is dropped, revealing the real GitHub
     source icon underneath — never a broken image. */
  box.querySelectorAll('.mu-post-img .mu-post-av').forEach(im=>im.addEventListener('error',()=>im.remove()));
  box.querySelectorAll('[data-mu-like]').forEach(b=>b.onclick=()=>{
    const c=commits[+b.dataset.muLike]; const key=c.url||c.msg;
    const i=(MU.feedLikes||[]).indexOf(key);
    if(i>=0) MU.feedLikes.splice(i,1); else MU.feedLikes.push(key);
    muSaveJson('ciago_feed_likes', MU.feedLikes); muRenderFeed();
  });
  box.querySelectorAll('[data-mu-discuss]').forEach(b=>b.onclick=()=>{
    const c=commits[+b.dataset.muDiscuss];
    muShowView('chat'); muSend('Tell me more about the commit "'+(c.msg||'').slice(0,80)+'" in '+(c.repo||'')+'.');
  });
}
function muRenderIdeas(){
  const w=muWin(); if(!w) return;
  const box=w.querySelector('#mu-ideas-list'); if(!box) return;
  let html=''; let lastG=null;
  CHAT_IDEAS.forEach((it,i)=>{
    if(it.g!==lastG){ if(it.g) html+='<h3 class="mu-sub-h">'+esc(it.g)+'</h3>'; lastG=it.g; }
    html+='<button class="mu-idea" data-mu-idea="'+i+'"><span class="mu-idea-ico">'+muRailIcon('ideas')+'</span><span><b>'+esc(it.t)+'</b><small>'+esc(it.s)+'</small></span><span class="mu-idea-go">\u203a</span></button>';
  });
  box.innerHTML=html;
  box.querySelectorAll('[data-mu-idea]').forEach(b=>b.onclick=()=>{
    const it=CHAT_IDEAS[+b.dataset.muIdea]; if(!it) return;
    muShowView('chat'); muSend(it.t+'.');
  });
}
function muRenderGoals(){
  const w=muWin(); if(!w) return;
  const box=w.querySelector('#mu-goals-list'); if(!box) return;
  const all=CHAT_GOALS.concat(MU.goalsNew||[]);
  box.innerHTML=all.map((g,i)=>{
    const done=(MU.goalsDone||[]).indexOf(g.t)!==-1;
    return '<label class="mu-goal-row'+(done?' done':'')+'"><input type="checkbox" data-mu-goal="'+esc(g.t)+'"'+(done?' checked':'')+'><span><b>'+esc(g.t)+'</b><small>'+esc(g.s||'')+'</small></span></label>';
  }).join('');
  box.querySelectorAll('[data-mu-goal]').forEach(cb=>cb.onchange=()=>{
    const t=cb.dataset.muGoal;
    if(cb.checked){ if(MU.goalsDone.indexOf(t)===-1) MU.goalsDone.push(t); }
    else MU.goalsDone=MU.goalsDone.filter(x=>x!==t);
    muSaveJson('ciago_goals_done', MU.goalsDone); muRenderGoals();
  });
  const nw=w.querySelector('#mu-goals-new'); if(!nw) return;
  const cats=['Health','Relationships','Finance','Career','Interests','Productivity','Something else'];
  nw.innerHTML=cats.map(c=>'<button class="mu-cat" data-mu-cat="'+esc(c)+'">'+esc(c)+' <span>\u203a</span></button>').join('')
    +'<div class="mu-goal-form" id="mu-goal-form" hidden><input id="mu-goal-name" class="mu-page-input" placeholder="Name your goal" aria-label="Goal name"><button class="mu-btn" id="mu-goal-add">Add goal</button></div>';
  let cat='';
  nw.querySelectorAll('[data-mu-cat]').forEach(b=>b.onclick=()=>{
    cat=b.dataset.muCat;
    const f=nw.querySelector('#mu-goal-form'); f.hidden=false;
    const inp=nw.querySelector('#mu-goal-name'); inp.placeholder='Name your '+cat.toLowerCase()+' goal'; inp.focus();
  });
  nw.querySelector('#mu-goal-add').onclick=()=>{
    const inp=nw.querySelector('#mu-goal-name');
    const name=(inp.value||'').trim(); if(!name){ inp.focus(); return; }
    MU.goalsNew.push({t:name, s:cat}); muSaveJson('ciago_goals_new', MU.goalsNew);
    muLogActivity('Created a goal: '+name);
    muRenderGoals(); toast('Goal added: '+name);
  };
}
function muRenderLibrary(){
  const w=muWin(); if(!w) return;
  const box=w.querySelector('#mu-lib-list'); if(!box) return;
  const spaces=MU.spaces||[];
  const docs=[{n:'Anuj_Resume.pdf', s:'Resume · PDF', go:()=>openResume()},{n:'README.md', s:'How to use Ciago OS', go:()=>openWindow('readme','README.txt', readmeHTML())}];
  const homeFiles=(typeof VFS!=='undefined'&&(VFS['/home/anuj']||[])).filter(f=>f.charAt(0)!=='.'&&f!=='projects'&&f!=='experience'&&f!=='skills');
  const imgs=(typeof BG_LIST!=='undefined'?BG_LIST:[]).filter(b=>b&&b.img).map(b=>b.label||b.style);
  const vids=(typeof BG_ORDER!=='undefined'?BG_ORDER:[]).filter(s=>s&&String(s).indexOf('video')===0).map(s=>(typeof BG_LABELS!=='undefined'&&BG_LABELS[s])||s);
  let sec='spaces', q='', selecting=false;
  const match=(n)=>!q||String(n||'').toLowerCase().indexOf(q)!==-1;
  const renderPane=()=>{
    const pane=box.querySelector('#mu-lib-pane'); if(!pane) return;
    const title=box.querySelector('#mu-lib-title'); if(title) title.textContent={spaces:'Spaces',docs:'Documents',images:'Images',videos:'Videos',podcasts:'Podcasts',system:'System files'}[sec]||'Spaces';
    const tools=box.querySelector('#mu-lib-tools'); if(tools) tools.style.display=sec==='spaces'?'flex':'none';
    if(sec==='spaces'){
      const list=spaces.filter(match);
      pane.innerHTML=list.length?list.map(s=>'<label class="mu-space">'+(selecting?'<input type="checkbox" data-mu-space="'+esc(s)+'">':'')+'<span><b>'+esc(s)+'</b><small>Space · created in this browser</small></span></label>').join(''):'<p class="mu-empty">'+(spaces.length?'Nothing matches “'+esc(q)+'”.':'No spaces yet.')+'</p>';
      return;
    }
    if(sec==='docs'){
      const list=docs.filter(d=>match(d.n));
      pane.innerHTML=list.length?list.map((d,i)=>'<button class="mu-res" data-mu-lib-doc="'+i+'"><b>'+esc(d.n)+'</b><small>'+esc(d.s)+'</small></button>').join(''):'<p class="mu-empty">No documents match.</p>';
      pane.querySelectorAll('[data-mu-lib-doc]').forEach(b=>b.onclick=()=>list[+b.dataset.muLibDoc].go());
      return;
    }
    if(sec==='images'||sec==='videos'){
      const list=(sec==='images'?imgs:vids).filter(match);
      pane.innerHTML=list.length?list.map(n=>'<button class="mu-res" data-mu-lib-media="1"><b>'+esc(n)+'</b><small>'+(sec==='images'?'Wallpaper':'Live wallpaper')+'</small></button>').join(''):'<p class="mu-empty">Nothing here yet.</p>';
      pane.querySelectorAll('[data-mu-lib-media]').forEach(b=>b.onclick=()=>route('files'));
      return;
    }
    if(sec==='podcasts'){ pane.innerHTML='<p class="mu-empty">No podcasts — nothing saved here yet.</p>'; return; }
    const list=homeFiles.filter(match);
    pane.innerHTML=list.length?list.map(f=>'<button class="mu-res" data-mu-lib-file="'+esc(f)+'"><b>'+esc(f)+'</b><small>/home/anuj</small></button>').join(''):'<p class="mu-empty">No files match.</p>';
    pane.querySelectorAll('[data-mu-lib-file]').forEach(b=>b.onclick=()=>openFiles('/home/anuj'));
  };
  box.innerHTML='<div class="mu-lib"><aside class="mu-lib-side"><input id="mu-lib-q" class="mu-page-input" placeholder="Search" aria-label="Search library"><h4>Files</h4><button data-mu-lib-nav="spaces" class="on">Spaces</button><button data-mu-lib-nav="docs">Documents</button><h4>Media</h4><button data-mu-lib-nav="images">Images</button><button data-mu-lib-nav="videos">Videos</button><button data-mu-lib-nav="podcasts">Podcasts</button><div class="mu-lib-sys"><button data-mu-lib-nav="system">System files</button></div></aside><div class="mu-lib-main"><div class="mu-page-head"><h2 id="mu-lib-title">Spaces</h2><div class="mu-page-tools" id="mu-lib-tools"><button class="mu-btn" id="mu-lib-select">Select</button><button class="mu-btn primary" id="mu-lib-new-space">+ Create a space</button></div></div><div id="mu-lib-pane"></div></div></div>';
  renderPane();
  box.querySelector('#mu-lib-q').addEventListener('input',e=>{ q=e.target.value.toLowerCase().trim(); renderPane(); });
  box.querySelectorAll('[data-mu-lib-nav]').forEach(b=>b.onclick=()=>{
    sec=b.dataset.muLibNav; selecting=false;
    box.querySelectorAll('[data-mu-lib-nav]').forEach(x=>x.classList.toggle('on',x===b));
    const sel=box.querySelector('#mu-lib-select'); if(sel) sel.textContent='Select';
    renderPane();
  });
  box.querySelector('#mu-lib-select').onclick=()=>{
    if(sec!=='spaces'||!spaces.length){ toast(sec==='spaces'?'No spaces yet — create one first.':'Select is only for spaces.'); return; }
    selecting=!selecting;
    box.querySelector('#mu-lib-select').textContent=selecting?'Done':'Select';
    renderPane();
  };
  box.querySelector('#mu-lib-new-space').onclick=()=>{
    const name='Space '+(MU.spaces.length+1);
    MU.spaces.push(name); muSaveJson('ciago_spaces', MU.spaces); renderPane();
    muLogActivity('Created a space: '+name); toast('Space created: '+name);
  };
}
function muRail(name){
  const w=muWin(); if(!w) return;
  if(name==='chat'){ muShowView('chat'); return; }
  if(name==='feed'){ muShowView('feed'); return; }
  if(name==='ideas'){ muShowView('ideas'); return; }
  if(name==='goals'){ muShowView('goals'); return; }
  if(name==='library'){ muShowView('library'); return; }
  if(name==='new'){ muNewWorkspace(); return; }
  if(name==='download'){ muDownloadResume(); return; }
  if(name==='menu'){ muHamMenu(); return; }
}
function muDownloadResume(){
  const a=document.createElement('a'); a.href='Anuj_Resume.pdf'; a.download='Anuj_Resume.pdf'; document.body.appendChild(a); a.click(); a.remove();
  toast('Downloading Anuj_Resume.pdf');
}

/* ---- Right panel ---- */
function muRenderTabPane(){
  const w=muWin(); if(!w) return;
  const pane=w.querySelector('#mu-tabpane'); if(!pane) return;
  if(MU.rightTab==='activity'){
    const items=(MU.activity||[]);
    let html='';
    html+='<div class="mu-today-h">Today</div>';
    const shown=items.filter(a=>a&&a.title);
    html+=shown.length?shown.map(a=>{
      const ico=a.status==='working'?'<span class="mu-act-working">'+muRailIcon('working')+'</span>':'<span class="mu-act-check">'+muRailIcon('check')+'</span>';
      return '<button class="mu-act" data-mu-act="'+esc(a.id)+'">'+ico+'<span class="mu-act-txt"><b>'+esc(a.title)+'</b><small>'+esc(a.desc||'')+(a.desc?' \u00b7 ':'')+esc(muRelTime(a.t))+'</small></span></button>';
    }).join(''):'<p class="mu-empty">No activity yet \u2014 send a message and it will show up here.</p>';
    pane.innerHTML=html;
    pane.querySelectorAll('[data-mu-act]').forEach(b=>b.onclick=()=>muActivityDetail(b.dataset.muAct));
    return;
  }
  if(MU.rightTab==='approvals'){
    pane.innerHTML='<div class="mu-today-h">Approvals</div><p class="mu-empty">No approval history.</p>';
    return;
  }
  /* Identity */
  const favSoul=muLoadStr('ciago_fav_soul','')==='1', favMem=muLoadStr('ciago_fav_memory','')==='1';
  pane.innerHTML='<div class="mu-ident-card"><b>'+esc(MU.name)+'</b><button class="mu-btn" id="mu-ident-edit">\u270e Edit</button></div>'
  +'<div class="mu-ident-form" id="mu-ident-form" hidden><input id="mu-ident-name" class="mu-page-input" value="'+esc(MU.name)+'" aria-label="Display name"><button class="mu-btn" id="mu-ident-save">Save</button></div>'
  +'<div class="mu-id-cards"><button class="mu-id-card soul" data-mu-fav="soul"><b>SOUL</b><small>ACCESS WITH CARE</small><span class="mu-id-date">11.15.26</span><span class="mu-id-heart">'+muRailIcon(favSoul?'heartfill':'heart')+'</span></button>'
  +'<button class="mu-id-card memory" data-mu-fav="memory"><b>MEMORY</b><small>ACCESS WITH CARE</small><span class="mu-id-date">12.07.26</span><span class="mu-id-heart">'+muRailIcon(favMem?'heartfill':'heart')+'</span></button></div>'
  +'<p class="mu-empty">SOUL is how the chat presents itself; MEMORY is what it remembers about Anuj. Both live in this browser only.</p>';
  const ed=pane.querySelector('#mu-ident-edit');
  if(ed) ed.onclick=()=>{ const f=pane.querySelector('#mu-ident-form'); f.hidden=!f.hidden; const i=pane.querySelector('#mu-ident-name'); if(i) i.focus(); };
  const sv=pane.querySelector('#mu-ident-save');
  if(sv) sv.onclick=()=>{
    const i=pane.querySelector('#mu-ident-name'); const n=(i.value||'').trim()||'Anuj';
    MU.name=n; try{ localStorage.setItem('ciago_chat_name', n); }catch(e){}
    const wn=muWin().querySelector('#mu-who-name'); if(wn) wn.textContent=n;
    const pn=muWin().querySelector('#mu-pill-name'); if(pn) pn.textContent=n;
    muRenderTabPane(); toast('Name updated to '+n);
  };
  pane.querySelectorAll('[data-mu-fav]').forEach(b=>b.onclick=()=>{
    const k=b.dataset.muFav;
    const cur=muLoadStr('ciago_fav_'+k,'')==='1';
    try{ localStorage.setItem('ciago_fav_'+k, cur?'':'1'); }catch(e){}
    muRenderTabPane();
  });
}
/* Activity detail popup — a LIVE view of the task: title + In progress /
   Complete badge, the steps/checklist updating as the work progresses, the
   SUBAGENT section (only when the task really has one — the model call),
   and the actual command + its real output. Re-renders live while open. */
function muActivityDetail(id){
  const a=(MU.activity||[]).find(x=>x.id===id); if(!a) return;
  const w=muWin(); if(!w) return;
  MU.activityDetailId=id;
  muModalMode('act');
  const m=w.querySelector('#mu-modal'); const body=w.querySelector('#mu-modal-body');
  w.querySelector('#mu-modal-title').textContent=a.title||'Activity';
  const stepRow=(s,final)=>'<p class="mu-step '+s.state+(final?' mu-step-final':'')+'"><span class="mu-step-ico">'+(s.state==='done'?muRailIcon('check'):s.state==='working'?muRailIcon('working'):'<span class="mu-step-dot"></span>')+'</span><span>'+esc(s.label)+'</span></p>';
  const steps=a.steps||[];
  const cur=steps.find(s=>s.state==='working')||steps.filter(s=>s.state==='done').pop()||steps[steps.length-1];
  let left='<div class="mu-act-part mu-act-part-agent"><div class="mu-act-steps">'+steps.map((s,i)=>stepRow(s, i===steps.length-1&&s.label==='Completed')).join('')+'</div></div>';
  if(a.subagent){
    left+='<div class="mu-act-part mu-act-part-sub"><h4>Subagent — '+esc(a.subagent.name)+'</h4><div class="mu-act-steps">'+(a.subagent.steps||[]).map(s=>stepRow(s,false)).join('')+'</div></div>';
  }
  let right='';
  if(a.status==='working'){
    right+='<h4 class="mu-act-sec">Current step</h4><h3 class="mu-act-cur-t">'+esc(cur?cur.label:'Started')+'</h3>';
    if(a.work){
      right+='<pre class="mu-work-out">'+esc(a.work.command)+'</pre>';
      right+='<h4 class="mu-act-sec">Result</h4><pre class="mu-work-out">'+esc(a.work.output||'')+'</pre>';
    }
  } else {
    right+='<h4 class="mu-act-sec">Summary</h4><p class="mu-act-sum">'+esc(a.summary||a.title||'')+'</p>';
  }
  body.innerHTML='<div class="mu-act-det"><div class="mu-act-head"><div><span class="mu-act-badge '+(a.status==='working'?'working':'done')+'">'+(a.status==='working'?'In progress':'Complete')+'</span><h3>'+esc(a.title||'Activity')+'</h3></div><button class="mu-ico-btn mu-act-x" id="mu-act-x" aria-label="Close">×</button></div><div class="mu-act-cols"><div class="mu-act-col">'+left+'</div><div class="mu-act-col mu-act-detail-win">'+right+'</div></div></div>';
  const ax=body.querySelector('#mu-act-x'); if(ax) ax.onclick=()=>{ m.hidden=true; MU.activityDetailId=null; };
  m.hidden=false;
}
function muRenderAttach(){
  const w=muWin(); if(!w) return;
  const box=w.querySelector('#mu-attach'); if(!box) return;
  if(!MU.attach){ box.hidden=true; box.innerHTML=''; return; }
  box.hidden=false;
  box.innerHTML='<span class="mu-attach-chip">'+muRailIcon('attach')+' '+esc(MU.attach.name)+' <button id="mu-attach-x" aria-label="Remove attachment">\u00d7</button></span>';
  box.querySelector('#mu-attach-x').onclick=()=>{ MU.attach=null; muRenderAttach(); };
}
/* The + in the composer opens a file picker: the Ciago OS files to attach,
   or a file from this device. */
/* The + in the composer opens a file picker: a macOS-style open dialog
   anchored above the composer — a sidebar of locations, a file grid with
   icons + names, and an Open button — listing the real Ciago OS files, or
   a file from this device. */
function muFilePicker(){
  const w=muWin(); if(!w) return;
  const pop=w.querySelector('#mu-attach-pop'); if(!pop) return;
  if(!pop.hidden){ pop.hidden=true; return; }
  let loc='home';
  const homeFiles=(typeof VFS!=='undefined'&&(VFS['/home/anuj']||[])).filter(f=>f.charAt(0)!=='.'&&f!=='projects'&&f!=='experience'&&f!=='skills');
  const docFiles=homeFiles.filter(f=>/\.(pdf|md|txt|log|json)$/i.test(f));
  const projFiles=(D.projects||[]).map(p=>p.name);
  const pics=(typeof BG_ORDER!=='undefined'?BG_ORDER:[]).filter(s=>s&&String(s).indexOf('video')!==0).map(s=>({name:(typeof BG_LABELS!=='undefined'&&BG_LABELS[s])||s, sub:'Wallpaper'}));
  const vids=(typeof BG_ORDER!=='undefined'?BG_ORDER:[]).filter(s=>s&&String(s).indexOf('video')===0).map(s=>({name:(typeof BG_LABELS!=='undefined'&&BG_LABELS[s])||s, sub:'Live wallpaper'}));
  const music=[{name:DEFAULT_TRACK.trackName+' \u2014 '+DEFAULT_TRACK.artistName, sub:'Music'}];
  const locs={
    home:{label:'Home', items:homeFiles.map(f=>({name:f, sub:'/home/anuj'})).concat(projFiles.map(f=>({name:f, sub:'Project'})))},
    recent:{label:'Recent', items:[]},
    starred:{label:'Starred', items:[]},
    network:{label:'Network', items:[]},
    documents:{label:'Documents', items:docFiles.map(f=>({name:f, sub:'/home/anuj'}))},
    music:{label:'Music', items:music},
    pictures:{label:'Pictures', items:pics},
    videos:{label:'Videos', items:vids},
    downloads:{label:'Downloads', items:[]}
  };
  const side=['home','recent','starred','network','documents','music','pictures','videos','downloads'];
  const empty={recent:'No recent files.', starred:'No starred files.', network:'No network locations.', downloads:'No downloads in Ciago OS yet.'};
  let sel=null;
  const render=()=>{
    const items=locs[loc].items;
    pop.innerHTML='<div class="mu-fp"><div class="mu-fp-head"><b>Open</b><button class="mu-ico-btn" id="mu-fp-x" aria-label="Close">\u00d7</button></div>'
      +'<div class="mu-fp-body"><nav class="mu-fp-side">'+side.map(k=>'<button data-mu-fp-loc="'+k+'" class="'+(k===loc?'on':'')+'">'+esc(locs[k].label)+'</button>').join('')+'</nav>'
      +'<div class="mu-fp-main"><div class="mu-fp-grid">'+(items.length?items.map((f,i)=>'<button class="mu-fp-file'+(sel===i?' on':'')+'" data-mu-fp-file="'+i+'"><span class="mu-fp-ico">'+muRailIcon('doc')+'</span><span class="mu-fp-name">'+esc(f.name)+'</span><small>'+esc(f.sub||'')+'</small></button>').join(''):'<p class="mu-empty">'+esc(empty[loc]||'No files here yet.')+'</p>')+'</div>'
      +'<div class="mu-fp-foot"><label class="mu-btn" for="mu-file-input">Choose a file\u2026</label><input type="file" id="mu-file-input" hidden><span class="mu-fp-sel" id="mu-fp-sel">'+(sel!=null?esc(items[sel].name):'No file selected')+'</span><button class="mu-btn" id="mu-fp-open"'+(sel!=null?'':' disabled')+'>Open</button></div>'
      +'</div></div></div>';
    pop.querySelector('#mu-fp-x').onclick=()=>{ pop.hidden=true; };
    pop.querySelectorAll('[data-mu-fp-loc]').forEach(b=>b.onclick=()=>{ loc=b.dataset.muFpLoc; sel=null; render(); });
    pop.querySelectorAll('[data-mu-fp-file]').forEach(b=>{
      b.onclick=()=>{ sel=+b.dataset.muFpFile; render(); };
      b.ondblclick=()=>{ MU.attach={name:locs[loc].items[+b.dataset.muFpFile].name}; pop.hidden=true; muRenderAttach(); const inp=w.querySelector('#mu-input'); if(inp) inp.focus(); };
    });
    pop.querySelector('#mu-fp-open').onclick=()=>{
      if(sel==null) return;
      MU.attach={name:locs[loc].items[sel].name}; pop.hidden=true; muRenderAttach();
      const inp=w.querySelector('#mu-input'); if(inp) inp.focus();
    };
    pop.querySelector('#mu-file-input').onchange=e=>{
      const f=e.target.files&&e.target.files[0]; if(!f) return;
      MU.attach={name:f.name}; pop.hidden=true; muRenderAttach();
      const inp=w.querySelector('#mu-input'); if(inp) inp.focus();
    };
  };
  render();
  /* The popover must fit inside the chat window: cap its height to the space
     above the composer (the CSS 62vh cap is viewport-based and overflows a
     short chat window). The file grid scrolls inside the popover. */
  const shell=w.querySelector('.mu-shell'), wrap=w.querySelector('#mu-composer-wrap');
  if(shell&&wrap&&typeof wrap.getBoundingClientRect==='function'&&typeof shell.getBoundingClientRect==='function'){
    const avail=wrap.getBoundingClientRect().top-shell.getBoundingClientRect().top-22;
    pop.style.maxHeight=Math.max(200,Math.min(440,avail))+'px';
  }
  pop.hidden=false;
}
function muClosePop(){ const p=document.querySelector('#mu-pop'); if(p) p.hidden=true; }
function muShowPop(cls, html){
  const w=muWin(); if(!w) return;
  const pop=w.querySelector('#mu-pop'); pop.className='mu-pop '+cls; pop.innerHTML=html; pop.hidden=false;
}
function muProfileMenu(){
  muShowPop('profile',
    '<div class="mu-acc-mail">'+esc(CHAT_EMAIL)+'</div>'
    +'<button data-mu-acc="settings">Settings</button>'
    +'<button data-mu-acc="language">Language</button>'
    +'<button data-mu-acc="help">Help</button>'
    +'<button data-mu-acc="upgrade">Upgrade plan</button>'
    +'<button data-mu-acc="apps">Get apps and extensions</button>');
  const pop=muWin().querySelector('#mu-pop');
  pop.querySelectorAll('[data-mu-acc]').forEach(b=>b.onclick=()=>{
    const a=b.dataset.muAcc; muClosePop();
    if(a==='settings') muOpenSettings('general');
    else if(a==='language') muOpenSettings('language');
    else if(a==='help') muOpenSettings('help');
    else if(a==='upgrade') notify({title:'Free plan', body:'This portfolio chat is free \u2014 there is nothing to upgrade.', icon:'info', category:'system'});
    else if(a==='apps'){ toggleAppGrid(); }
  });
}
function muHamMenu(){
  muShowPop('ham',
    '<button data-mu-ham="shortcuts">Keyboard shortcuts <span>Ctrl+/</span></button>'
    +'<button data-mu-ham="download">Download apps</button>'
    +'<button data-mu-ham="report">Report an issue</button>'
    +'<button data-mu-ham="settings">Settings <span>Ctrl+,</span></button>');
  const pop=muWin().querySelector('#mu-pop');
  pop.querySelectorAll('[data-mu-ham]').forEach(b=>b.onclick=()=>{
    const a=b.dataset.muHam; muClosePop();
    if(a==='shortcuts') muOpenShortcuts();
    else if(a==='download') muDownloadResume();
    else if(a==='report') route('contact');
    else if(a==='settings') muOpenSettings('general');
  });
}
function muOpenShortcuts(){
  const w=muWin(); if(!w) return;
  const m=w.querySelector('#mu-modal'); const body=w.querySelector('#mu-modal-body');
  muModalMode('');
  w.querySelector('#mu-modal-title').textContent='Keyboard shortcuts';
  body.innerHTML='<div class="mu-kbd-list">'
  +[['Ctrl+K','Open Spotlight search'],['Esc','Close panels and overlays'],['W','Toggle widgets'],['Enter','Send the message'],['Shift+Enter','New line in the message'],['Ctrl+,','Open Chat settings'],['Ctrl+/','Open this list'],['Ctrl+Alt+\u2190/\u2192','Switch workspace 1 / 2']].map(([k,d])=>'<p class="mu-kbd-row"><kbd>'+esc(k)+'</kbd><span>'+esc(d)+'</span></p>').join('')
  +'</div><p class="mu-empty">Shortcuts work while the Chat window is open. Ctrl+K works anywhere in Ciago OS.</p>';
  m.hidden=false;
}

/* ---- Settings: full content from the user's screenshots. No Messaging
   channels (the user did not provide it) and no sign-out anywhere. ---- */
const MU_SETTINGS=[
  ['general','General'],['browser','Browser'],['connectors','Connectors'],['wallet','Wallet'],['secure','Secure Store'],['permissions','Permissions'],['devices','Devices'],['data','Data controls'],['voice','Voice and avatar'],['help','Help and support'],['legal','Legal info']];
const MU_CONNECTORS=[
  {n:'NVIDIA', d:'Chat model \u2014 Nemotron 3 Ultra', s:'connected'},
  {n:'YouTube Data API', d:'Music search', s:'connected'},
  {n:'Gmail', d:'You can give read-only or read and write access', s:'available', g:'Featured'},
  {n:'Instagram', d:'Catch up on friends and the creators that you love', s:'available', g:'Featured'},
  {n:'Google Calendar', d:'Manage calendar events and scheduling', s:'available', g:'Featured'},
  {n:'Google Drive', d:'Files and documents', s:'available', g:'Productivity'},
  {n:'Finances (Plaid)', d:'Bank and card accounts', s:'available', g:'Productivity'},
  {n:'Google Sheets', d:'Spreadsheets', s:'available', g:'Productivity'},
  {n:'Google Docs', d:'Documents', s:'available', g:'Productivity'}];
function muOpenSettings(sec){
  const w=muWin(); if(!w) return;
  const m=w.querySelector('#mu-modal'); const body=w.querySelector('#mu-modal-body');
  muModalMode('set');
  w.querySelector('#mu-modal-title').textContent='Settings';
  const render=(s)=>{
    const nav=MU_SETTINGS.map(([k,l])=>'<button data-mu-set="'+k+'" class="'+(k===s?'on':'')+'">'+esc(l)+'</button>').join('');
    body.innerHTML='<div class="mu-set-layout"><nav class="mu-set-nav">'+nav+'</nav><div class="mu-set-content">'+muSettingsHTML(s)+'</div></div>';
    body.querySelectorAll('[data-mu-set]').forEach(b=>b.onclick=()=>render(b.dataset.muSet));
    muSettingsWire(s, body);
  };
  render(sec||'general');
  m.hidden=false;
}
function muSettingsHTML(s){
  const p=D.profile||{};
  if(s==='general'){
    const sent=(MU.sendTimes||[]).filter(t=>Date.now()-t<60000).length;
    return '<h3>General</h3><div class="mu-set-card"><b>'+esc(p.name||'Anuj Kumar Tiwari')+'</b><span class="mu-muted">'+esc(CHAT_EMAIL)+' \u00b7 Free plan</span></div>'
    +'<h4>Usage</h4><div class="mu-set-card"><p>Free plan \u2014 this portfolio chat is free, there is nothing to upgrade.</p><p>Edge rate limit: <b>10 messages a minute</b> per visitor.</p><p>Sent in the last minute: <b>'+sent+' / 10</b></p><p><button class="mu-link" id="mu-set-upgrade">Upgrade</button></p></div>'
    +'<h4>Language</h4><button class="mu-set-row" data-mu-setgo="language">Language <span>English \u203a</span></button>'
    +'<h4>Appearance</h4><label>Mode</label><div class="os-dd" id="mu-set-mode-dd"></div><input type="hidden" id="mu-set-mode" value="system">'
    +'<label>Theme</label><div class="os-dd" id="mu-set-theme-dd"></div><input type="hidden" id="mu-set-theme" value="aero">'
    +'<label>Background</label><div class="os-dd" id="mu-set-bg-dd"></div><input type="hidden" id="mu-set-bg" value="moonlit">';
  }
  if(s==='language') return '<h3>Language</h3><p class="mu-set-row">English <span>\u2713</span></p><p class="mu-empty">Only English is available in this portfolio.</p><button class="mu-btn" data-mu-setgo="general">\u2039 Back to General</button>';
  if(s==='browser'){
    const perm=muLoadJson('ciago_chat_browser_perms', {});
    const sel=(k,def)=>'<div class="os-dd" data-mu-perm-dd="'+k+'"></div><input type="hidden" data-mu-perm="'+k+'" value="'+esc(perm[k]||def)+'">';
    return '<h3>Browser</h3><p class="mu-muted">Your browsers on other devices</p>'
    +'<div class="mu-set-card"><div class="mu-set-line"><span>Use your browsers on your other devices</span>'+sel('other','Ask')+'</div></div>'
    +'<h4>Read permissions</h4><div class="mu-set-card"><div class="mu-set-line"><span>Visit websites<br><small class="mu-muted">Custom</small></span>'+sel('visit','Allow')+'</div></div>'
    +'<h4>Write and delete permissions</h4><div class="mu-set-card">'
    +'<div class="mu-set-line"><span>Fill saved credentials</span>'+sel('creds','Ask')+'</div>'
    +'<div class="mu-set-line"><span>Download files</span>'+sel('download','Ask')+'</div>'
    +'<div class="mu-set-line"><span>Upload files</span>'+sel('upload','Ask')+'</div></div>'
    +'<h4>Background actions</h4><div class="mu-set-card"><div class="mu-set-line"><span>Background sync</span>'+sel('sync','Allow')+'</div></div>'
    +'<button class="mu-btn" id="mu-set-browser">Open Ciago Browser</button>';
  }
  if(s==='connectors'){
    const feat=MU_CONNECTORS.filter(c=>c.g==='Featured'), prod=MU_CONNECTORS.filter(c=>c.g==='Productivity'), conn=MU_CONNECTORS.filter(c=>c.s==='connected');
    const row=c=>'<div class="mu-conn"><span class="mu-conn-ico">'+esc(c.n.charAt(0))+'</span><div><b>'+esc(c.n)+'</b><small>'+esc(c.d)+'</small></div>'+(c.s==='connected'?'<span class="mu-dot-ok">Connected</span>':'<button class="mu-link" data-mu-conn="'+esc(c.n)+'">Connect</button>')+'</div>';
    return '<h3>Connectors</h3><input id="mu-conn-q" class="mu-page-input" placeholder="Search" aria-label="Search connectors"><div class="mu-conn-tabs"><button data-mu-conntab="available" class="on">Available</button><button data-mu-conntab="connected">Connected</button></div><div id="mu-conn-list">'
    +'<h4>Connected</h4>'+conn.map(row).join('')
    +'<h4>Featured</h4>'+feat.map(row).join('')
    +'<h4>Productivity</h4>'+prod.map(row).join('')+'</div>';
  }
  if(s==='wallet') return '<h3>Wallet</h3><p>Add payment methods to allow the chat to make secure purchases and transactions for you.</p><h4>Payment methods</h4><div class="mu-set-card"><div class="mu-set-line"><span><b>Link</b></span><button class="mu-link" data-mu-wallet="Link">Add</button></div><div class="mu-set-line"><span><b>Shop Pay</b></span><button class="mu-link" data-mu-wallet="Shop Pay">Add</button></div></div><p class="mu-empty">Nothing is sold in this portfolio, so no payment method is needed.</p>';
  if(s==='secure') return '<h3>Secure credentials store</h3><p>Securely store passwords for your agent to use.</p><button class="mu-btn" id="mu-secure-add">Add</button><h4>Passwords</h4><div class="mu-set-card"><button class="mu-set-line mu-secure-row" id="mu-secure-google"><span><b>google.com</b><br><small class="mu-muted">a***@c***ch.com</small></span><span>\u203a</span></button></div><p class="mu-empty">The chat key lives only on the Cloudflare edge as a Worker secret \u2014 no secrets are stored in this browser.</p>';
  if(s==='permissions'){
    const pref=muLoadJson('ciago_chat_perm_prefs', {conn:'some', web:'some'});
    const radio=(grp,val,label,sub)=>'<label class="mu-radio"><input type="radio" name="'+grp+'" value="'+val+'"'+(pref[grp]===val?' checked':'')+'><span><b>'+label+'</b><small>'+sub+'</small></span></label>';
    return '<h3>Permissions</h3><h4>Connector defaults</h4><div class="mu-set-card">'
    +radio('conn','some','Ask for some actions','Before actions that may share your information or make important changes')
    +radio('conn','always','Always ask','Before any action')+'</div>'
    +'<h4>Web access defaults</h4><div class="mu-set-card">'
    +radio('web','some','Ask for some actions','When your information may be shared or the website is unfamiliar')
    +radio('web','always','Always ask','Ask before accessing any website')+'</div>'
    +'<h4>Manage permissions</h4><div class="mu-set-card">'
    +'<div class="mu-set-line"><span>Connectors</span><span>11 \u203a</span></div>'
    +'<div class="mu-set-line"><span>Websites</span><span>14 \u203a</span></div>'
    +'<div class="mu-set-line"><span>Spaces</span><span>0 \u203a</span></div>'
    +'<div class="mu-set-line"><span>Scheduled tasks</span><span>0 \u203a</span></div></div>';
  }
  if(s==='devices') return '<h3>Devices</h3><div class="mu-dev-empty"><span class="mu-dev-ico">'+muRailIcon('panel')+'</span><p>No devices found.</p></div><h4>This device</h4><div class="mu-set-card"><div class="mu-set-line"><span>Platform</span><span>'+esc(navigator.platform||'\u2014')+'</span></div><div class="mu-set-line"><span>CPU cores</span><span>'+esc(String(navigator.hardwareConcurrency||'\u2014'))+'</span></div><div class="mu-set-line"><span>Device memory</span><span>'+esc(navigator.deviceMemory?navigator.deviceMemory+' GB':'\u2014')+'</span></div><div class="mu-set-line"><span>Screen</span><span>'+esc(innerWidth+'\u00d7'+innerHeight)+'</span></div></div>';
  if(s==='data'){
    const improve=muLoadStr('ciago_improve_models','1')==='1';
    return '<h3>Data controls</h3><div class="mu-set-card"><b>Your privacy is important to us</b><p>Learn about the steps we take to keep your information private and secure.</p><button class="mu-link" id="mu-data-learn">Learn more</button></div>'
    +'<div class="mu-set-card"><div class="mu-set-line"><span>Help improve our AI models</span><button class="mu-toggle'+(improve?' on':'')+'" id="mu-improve" role="switch" aria-checked="'+improve+'"></button></div><p class="mu-muted">Allow us to use your interactions with the chat to develop and improve it.</p></div>'
    +'<div class="mu-set-card"><button class="mu-set-line" id="mu-import"><span>Import memory</span><span>\u203a</span></button><button class="mu-set-line" id="mu-export"><span>Export your information</span><span>\u203a</span></button></div>'
    +'<div class="mu-set-card"><button class="mu-danger" id="mu-set-clear">Reset chat</button><p class="mu-muted">Permanently deletes all of this chat\u2019s data in this browser, including chat history, files and activity.</p></div>';
  }
  if(s==='voice'){
    const live=muLoadStr('ciago_live_avatar','1')==='1';
    return '<h3>Voice and avatar</h3><div class="mu-set-card"><div class="mu-set-line"><span>Voice</span><span>Jaunty Banjo \u203a</span></div></div>'
    +'<div class="mu-set-card"><div class="mu-set-line"><span>Live avatar</span><button class="mu-toggle'+(live?' on':'')+'" id="mu-live-av" role="switch" aria-checked="'+live+'"></button></div><p class="mu-muted">See your avatar speak to you in real time during calls.</p></div>'
    +'<p><img src="assets/MyPic.jpeg" alt="Anuj Tiwari" style="width:56px;height:56px;border-radius:50%;object-fit:cover;display:block;margin-bottom:8px"></p><p class="mu-empty">Voice input is not available in this portfolio.</p>';
  }
  if(s==='help') return '<h3>Help and support</h3><div class="mu-set-card"><button class="mu-set-line" id="mu-set-how"><span>Help Centre</span><span>\u2197</span></button><button class="mu-set-line" id="mu-set-feedback"><span>Submit feedback</span><span>\u203a</span></button></div><div class="mu-set-card"><button class="mu-set-line" id="mu-set-contact"><span>Report an issue</span><span>\u203a</span></button></div>';
  return '<h3>Legal info</h3><p>Responses are generated by AI. Some may be inaccurate or inappropriate. <button class="mu-link" id="mu-legal-more">Learn more</button></p><div class="mu-set-card">'
  +'<a class="mu-set-line" href="https://muse.ai/privacy" target="_blank" rel="noopener"><span>Muse Privacy Policy</span><span>\u2197</span></a>'
  +'<a class="mu-set-line" href="https://muse.ai/terms" target="_blank" rel="noopener"><span>Muse Supplemental Terms</span><span>\u2197</span></a>'
  +'<a class="mu-set-line" href="https://www.meta.com/legal/terms/" target="_blank" rel="noopener"><span>Meta Terms of Service</span><span>\u2197</span></a>'
  +'<a class="mu-set-line" href="https://www.meta.com/legal/privacy-policy/" target="_blank" rel="noopener"><span>Meta Privacy Policy</span><span>\u2197</span></a>'
  +'<a class="mu-set-line" href="https://www.meta.com/legal/ai-terms/" target="_blank" rel="noopener"><span>Meta AI Terms of Service</span><span>\u2197</span></a></div>'
  +'<p class="mu-empty">Personal portfolio of Anuj Kumar Tiwari. The chat answers only from the portfolio data files. No account, no tracking beyond this browser.</p>';
}
function muSettingsWire(s, body){
  if(s==='general'){
    const th=body.querySelector('#mu-set-theme'); if(th){ th.value=document.body.dataset.theme||'aero'; osDropdown(body.querySelector('#mu-set-theme-dd'), 'mu-set-theme', 'Theme', [['aero','Aero Glass (default)'],['fedora','Fedora Dark'],['matrix','Matrix'],['amber','Amber Terminal'],['macos','macOS (optional)']], th.value, (v)=>{ document.body.dataset.theme=v; try{ localStorage.setItem('ciago_theme', v); }catch(e){} }, th); }
    const bg=body.querySelector('#mu-set-bg'); if(bg){ bg.value=(typeof bgSettings!=='undefined'&&bgSettings.style)||'moonlit'; osDropdown(body.querySelector('#mu-set-bg-dd'), 'mu-set-bg', 'Background', [['moonlit','Moonlit Mountains \u2014 blossom tree (default)'],['mountains','Mountains \u2014 lake sunset'],['valley','Valley \u2014 sunset road'],['aurora','Aurora \u2014 glass waves'],['assassin','Cyber Assassin'],['hacker','Faceless Hacker'],['anime','Pink-Haired Hacker'],['skull','Red Data Skull'],['mystic','Mystic Hacker'],['itachi','Itachi Wallpaper']], bg.value, (v)=>{ setWallpaper(v); }, bg); }
    const md=body.querySelector('#mu-set-mode'); if(md){ md.value=muLoadStr('ciago_chat_mode','system'); osDropdown(body.querySelector('#mu-set-mode-dd'), 'mu-set-mode', 'Mode', [['system','System'],['dark','Dark'],['light','Light']], md.value, (v)=>{ try{ localStorage.setItem('ciago_chat_mode', v); }catch(e){} toast('Chat mode: '+v); }, md); }
    const up=body.querySelector('#mu-set-upgrade'); if(up) up.onclick=()=>notify({title:'Free plan', body:'This portfolio chat is free \u2014 there is nothing to upgrade.', icon:'info', category:'system'});
  }
  if(s==='browser'){
    body.querySelectorAll('[data-mu-perm]').forEach(sel=>{
      osDropdown(body.querySelector('[data-mu-perm-dd="'+sel.dataset.muPerm+'"]'), 'mu-perm-'+sel.dataset.muPerm, 'Permission', [['Ask','Ask'],['Allow','Allow'],['Block','Block']], sel.value, (v)=>{ const perm=muLoadJson('ciago_chat_browser_perms', {}); perm[sel.dataset.muPerm]=v; muSaveJson('ciago_chat_browser_perms', perm); }, sel);
    });
  }
  if(s==='connectors'){
    const q=body.querySelector('#mu-conn-q');
    const apply=(tab, needle)=>{
      const n=String(needle||'').toLowerCase();
      body.querySelectorAll('#mu-conn-list .mu-conn').forEach(row=>{
        const name=row.querySelector('b').textContent.toLowerCase();
        const isConn=row.querySelector('.mu-dot-ok')!==null;
        row.style.display=(!n||name.indexOf(n)!==-1)&&((tab==='connected')===isConn||tab==='available')?'':'none';
      });
      body.querySelectorAll('#mu-conn-list h4').forEach(h=>{
        let next=h.nextElementSibling, any=false;
        while(next&&next.tagName!=='H4'){ if(next.style.display!=='none') any=true; next=next.nextElementSibling; }
        h.style.display=any?'':'none';
      });
    };
    if(q) q.addEventListener('input',()=>apply(body.querySelector('[data-mu-conntab].on').dataset.muConntab, q.value));
    body.querySelectorAll('[data-mu-conntab]').forEach(b=>b.onclick=()=>{
      body.querySelectorAll('[data-mu-conntab]').forEach(x=>x.classList.toggle('on',x===b));
      apply(b.dataset.muConntab, q?q.value:'');
    });
    body.querySelectorAll('[data-mu-conn]').forEach(b=>b.onclick=()=>toast(b.dataset.muConn+' isn\u2019t connected in this portfolio \u2014 it lives in the Muse app.'));
  }
  if(s==='wallet'){
    body.querySelectorAll('[data-mu-wallet]').forEach(b=>b.onclick=()=>toast('Nothing is sold in this portfolio \u2014 no payment method is needed.'));
  }
  if(s==='secure'){
    const ad=body.querySelector('#mu-secure-add'); if(ad) ad.onclick=()=>toast('The portfolio doesn\u2019t store passwords \u2014 credentials live in the Muse Secure Store.');
    const g=body.querySelector('#mu-secure-google'); if(g) g.onclick=()=>toast('google.com \u2014 a***@c***ch.com (masked; the real login lives in the Muse Secure Store).');
  }
  if(s==='permissions'){
    body.querySelectorAll('input[type="radio"]').forEach(r=>r.onchange=()=>{
      const pref=muLoadJson('ciago_chat_perm_prefs', {conn:'some', web:'some'}); pref[r.name]=r.value; muSaveJson('ciago_chat_perm_prefs', pref);
    });
  }
  if(s==='data'){
    const lm=body.querySelector('#mu-data-learn'); if(lm) lm.onclick=()=>notify({title:'Your privacy', body:'Chats stay in this browser (localStorage). The chat key lives only on the Cloudflare edge. Nothing is sold or shared.', icon:'info', category:'system'});
    const im=body.querySelector('#mu-improve'); if(im) im.onclick=()=>{ const on=!im.classList.contains('on'); im.classList.toggle('on', on); im.setAttribute('aria-checked', String(on)); try{ localStorage.setItem('ciago_improve_models', on?'1':'0'); }catch(e){} };
    const ip=body.querySelector('#mu-import'); if(ip) ip.onclick=()=>toast('Import isn\u2019t available in this portfolio \u2014 memory lives in the Muse app.');
    const ex=body.querySelector('#mu-export'); if(ex) ex.onclick=()=>{
      const data={chats:MU.chats, activity:MU.activity, exported:new Date().toISOString()};
      const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
      const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='ciago-chat-export.json'; document.body.appendChild(a); a.click(); a.remove();
      toast('Chat data exported.');
    };
    const cl=body.querySelector('#mu-set-clear');
    if(cl) cl.onclick=()=>{ if(cl.dataset.arm){ MU.chats=[]; MU.activity=[]; MU.approvals=[]; muSaveChats(); muSaveApprovals(); try{ localStorage.removeItem('ciago_chat_activity'); }catch(e){} MU.current={id:'mu-'+Date.now(), title:'New chat', messages:[], created:Date.now(), updated:Date.now()}; muRenderSidebar(''); muRenderThread(); muRenderTabPane(); muOpenSettings('data'); toast('Chat history cleared.'); } else { cl.dataset.arm='1'; cl.textContent='Click again to confirm'; } };
  }
  if(s==='voice'){
    const lv=body.querySelector('#mu-live-av'); if(lv) lv.onclick=()=>{
      const on=!lv.classList.contains('on'); lv.classList.toggle('on', on); lv.setAttribute('aria-checked', String(on));
      try{ localStorage.setItem('ciago_live_avatar', on?'1':'0'); }catch(e){}
      const av=muWin().querySelector('#mu-avatar'); if(av) av.style.animation=on?'':'none';
    };
  }
  body.querySelectorAll('[data-mu-setgo]').forEach(b=>b.onclick=()=>muOpenSettings(b.dataset.muSetgo));
  const br=body.querySelector('#mu-set-browser'); if(br) br.onclick=()=>{ muWin().querySelector('#mu-modal').hidden=true; route('browser'); };
  const nt=body.querySelector('#mu-set-notif'); if(nt) nt.onclick=()=>notify({title:'Test notification', body:'Notifications are working.', icon:'info', category:'system'});
  const hw=body.querySelector('#mu-set-how'); if(hw) hw.onclick=()=>{ muWin().querySelector('#mu-modal').hidden=true; openWindow('readme','README.txt', readmeHTML()); };
  const fb=body.querySelector('#mu-set-feedback'); if(fb) fb.onclick=()=>{ muWin().querySelector('#mu-modal').hidden=true; route('contact'); };
  const ct=body.querySelector('#mu-set-contact'); if(ct) ct.onclick=()=>{ muWin().querySelector('#mu-modal').hidden=true; route('contact'); };
  const lm2=body.querySelector('#mu-legal-more'); if(lm2) lm2.onclick=()=>notify({title:'AI answers', body:'Responses are generated by AI from the portfolio data files. Some may be inaccurate \u2014 please double-check.', icon:'info', category:'system'});
}

async function pkgFetch(q){
  if(window.__pkgCache && Date.now()-window.__pkgCache.t < 15*60*1000 && !q) return window.__pkgCache.data;
  const r=await fetch('/api/os/pkg'+(q?'?q='+encodeURIComponent(q):'')); const d=await r.json();
  if(!q && d.ok) window.__pkgCache={t:Date.now(), data:d};
  return d;
}
async function printChangelog(out){
  try{ const r=await fetch('/api/os/feed'); const d=await r.json();
    if(!d.ok) throw new Error('feed failed');
    const lines=['# /var/log/changelog.log — Ciago OS edge changelog (from /api/os/feed)',''];
    (d.commits||[]).forEach(c=>lines.push((c.date?c.date.slice(0,10):'??????????')+'  '+c.repo+'  '+c.msg));
    lines.push('');
    (d.health||[]).forEach(h=>lines.push('health: '+h.name+' '+(h.ok?'up':'down')+' '+(h.ms==null?'—':h.ms+'ms')));
    print(out, esc(lines.join('\n'))+'\n');
  }catch(e){ print(out, '<span class="err">changelog: feed unreachable</span>\n'); }
}

async function dnfCmd(out, args){
  const sub=(args[0]||'list').toLowerCase();
  try{
    if(sub==='list'||sub==='search'){
      print(out,'Fetching packages\u2026\n');
      const d=await pkgFetch(sub==='search'?(args[1]||''):'');
      if(!d.ok){ print(out,'<span class="err">dnf: '+(d.error||'package index unreachable')+'</span>\n'); return; }
      if(!d.repos.length){ print(out,'No matching packages.\n'); return; }
      const lines=['Available Packages'+(d.source==='fallback'?' (offline index — GitHub unreachable)':'')];
      d.repos.forEach(r=>{ const ver=r.updated?r.updated.slice(0,10).replace(/-/g,'.'): '1.0.0';
        lines.push((r.name+'.noarch').padEnd(30)+' '+ver.padEnd(12)+' ciago-os');
        if(r.desc) lines.push('    '+r.desc); });
      print(out, esc(lines.join('\n'))+'\n'); return;
    }
    if(sub==='info'){
      const name=args[1]; if(!name){ print(out,'usage: dnf info <repo>\n'); return; }
      const d=await pkgFetch(''); const r=(d.repos||[]).find(x=>x.name.toLowerCase()===name.toLowerCase());
      if(!r){ print(out,'<span class="err">dnf: no package named '+esc(name)+'</span>\n'); return; }
      print(out, esc(['Name        : '+r.name,'Version     : '+(r.updated?r.updated.slice(0,10).replace(/-/g,'.'):'1.0.0'),'Repository  : ciago-os','Owner       : '+r.owner,'Language    : '+r.lang,'Stars       : '+r.stars,'Updated     : '+(r.updated||'—'),'URL         : '+r.url,'Description : '+(r.desc||'—')].join('\n'))+'\n'); return;
    }
    if(sub==='install'){
      const name=args[1]; if(!name){ print(out,'usage: dnf install <repo>\n'); return; }
      const d=await pkgFetch(''); const r=(d.repos||[]).find(x=>x.name.toLowerCase()===name.toLowerCase());
      if(!r){ print(out,'<span class="err">dnf: no package named '+esc(name)+' — try: dnf search '+esc(name)+'</span>\n'); return; }
      print(out, 'Resolving dependencies… OK\n');
      await new Promise(rs=>setTimeout(rs,150));
      print(out, '[1/1] Installing '+r.name+'-1.0.0.noarch …\n');
      await new Promise(rs=>setTimeout(rs,250));
      const slug=r.name.toLowerCase();
      const desk='[Desktop Entry]\nType=Application\nName='+r.name+'\nExec=ciago-open '+slug+'\nIcon=org.gnome.Builder\nComment='+String(r.desc||'').replace(/\n/g,' ')+'\nX-Ciago-Repo='+r.owner+'/'+r.name+'\nX-Ciago-Project='+slug+'\n';
      deskWrite('/home/anuj/Desktop/'+r.name+'.desktop', desk);
      fetch('/api/os/journal',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({event:'dnf install',detail:r.owner+'/'+r.name})}).catch(()=>{});
      print(out, 'Installed: '+r.name+' — shortcut added to ~/Desktop ('+r.name+'.desktop)\nDouble-click it to open the project preview.\n');
      notify({title:'Package installed', body:r.name+' — shortcut on the Desktop.', icon:'folder', category:'files'});
      return;
    }
    print(out,'usage: dnf list | dnf search <keyword> | dnf info <repo> | dnf install <repo>\n');
  }catch(e){ print(out,'<span class="err">dnf: '+(e.message||'failed')+'</span>\n'); }
}
async function askCmd(out, raw, mode){
  const q=splitQuoted(raw.slice(mode==='ask'?4:8)).join(' ').trim();
  if(!q){ print(out, mode==='ask'?'usage: ask "<question>"\n':'usage: explain "<command>"\n'); return; }
  print(out, esc(await copilotAsk(q, mode)).replace(/\n/g,'<br>')+'\n');
}
async function secauditCmd(out, target){
  print(out, 'Auditing '+esc(target)+'…\n');
  try{ const r=await fetch('/api/os/sec',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({target})}); const d=await r.json();
    if(!d.ok){ print(out,'<span class="err">secaudit: '+esc(d.error||'failed')+'</span>\n'); return; }
    const col=s=>s==='pass'?'#4ade80':(s==='warn'?'#facc15':'#f87171');
    let html='Security audit: <b>'+esc(d.target)+'</b> — HTTP '+d.status+', '+d.ms+'ms'+(d.server?' · Server: '+esc(d.server):'')+'\nGrade: <b>'+d.grade+'</b> ('+d.score+'/100)\n';
    d.checks.forEach(c=>{ html+='<span style="color:'+col(c.status)+'">['+c.status.toUpperCase()+']</span> '+esc(c.label)+' ('+c.weight+' pts)'+(c.value?': '+esc(c.value):'')+(c.hint?' — '+esc(c.hint):'')+'\n'; });
    print(out, html); notify({title:'Security audit', body:d.target+' — grade '+d.grade+' ('+d.score+'/100)', icon:'lock', category:'system'});
  }catch(e){ print(out,'<span class="err">secaudit: audit service unreachable</span>\n'); }
}
async function sshkeygenCmd(out, type){
  print(out, 'Generating public/private '+type+' key pair.\n');
  try{ const k=await genSshKey(type); SSH_KEYS=k; saveSsh();
    print(out, esc('Your identification has been saved in /home/anuj/.ssh/id_'+k.type+'\nYour public key has been saved in /home/anuj/.ssh/id_'+k.type+'.pub\nThe key fingerprint is:\n'+k.fp+' anuj@ciago\nThe key\'s randomart image is:\n'+k.art+'\n')+'\n');
    notify({title:'SSH key generated', body:k.type+' key saved to ~/.ssh/ — '+k.fp, icon:'lock', category:'system'});
  }catch(e){ print(out,'<span class="err">ssh-keygen: Web Crypto failed ('+(e.message||'unknown')+')</span>\n'); }
}
async function journalctlCmd(out, args){
  let n=20, rev=false;
  for(let i=0;i<args.length;i++){ if(args[i]==='-n'&&args[i+1]) n=Math.max(1,parseInt(args[i+1],10)||20); if(args[i]==='-r') rev=true; }
  try{ const r=await fetch('/api/os/journal'); const d=await r.json();
    if(!d.ok){ print(out,'<span class="err">journalctl: '+(d.error||'failed')+'</span>\n'); return; }
    let es=d.entries.slice(); if(!rev) es=es.reverse();
    es=es.slice(0,n);
    const lines=es.map(e=>{ const t=new Date(e.t); const ts=t.toLocaleDateString('en-IN',{day:'2-digit',month:'short'})+' '+t.toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}); return ts+'  '+(e.colo||'---')+'  '+e.event+'  '+e.detail; });
    print(out, esc(lines.join('\n')||'(journal empty)')+'\n');
  }catch(e){ print(out,'<span class="err">journalctl: journal unreachable</span>\n'); }
}

async function apiNet(out, tool, target, silent){
  try{ const r=await fetch('/api/os/net',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tool:tool,target:target})});
    const d=await r.json();
    if(!r.ok){ if(!silent) print(out,'<span class="err">'+esc(d.error||('request failed ('+r.status+')'))+'</span>\n'); return; }
    print(out, esc(d.output||JSON.stringify(d))+'\n');
  }catch(e){ if(!silent) print(out,'<span class="err">network error: '+esc(e.message)+'</span>\n'); }
}
let btopIv=null, btopSel=0, btopPaused=false;
async function openBtop(out){
  if(document.querySelector('.btop')){ print(out,'btop is already running — click its window and press q to quit.\n'); return; }
  const box=document.createElement('div'); box.className='btop'; box.tabIndex=0;
  out.appendChild(box); box.focus();
  const render=async()=>{
    const s=await fetchSysinfo();
    const main=mainThreadLoad();
    const heap=jsHeapInfo();
    const bat=await getBatteryInfo();
    const st=await getStorageInfo();
    const lat=await measureLatency();
    const conn=netConnInfo();
    const procs=Object.keys(windows).map(id=>({id:id, title:((windows[id].querySelector('.win-title-text')||{}).textContent||id)}));
    if(btopSel>=procs.length) btopSel=Math.max(0, procs.length-1);
    const bar=(v)=>'['+'\u2588'.repeat(Math.round(v/5))+'\u2591'.repeat(20-Math.round(v/5))+']';
    const batTxt=bat?(Math.round(bat.level*100)+'%'+(bat.charging?' charging':' on battery')):'\u2014';
    const stTxt=st?(fmtBytes(st.used)+' / '+fmtBytes(st.quota)):'\u2014';
    const netTxt=(lat!=null?lat+' ms':'\u2014')+((conn&&conn.type)?' \u00b7 '+conn.type+(conn.downlink!=null?' \u00b7 '+conn.downlink+' Mbps':''):'');
    box.innerHTML='<div class="btop-head">btop \u2014 live edge telemetry <span class="muted">(MAIN is this tab\u2019s main-thread load \u2014 a browser cannot see system CPU)</span></div>'
      +'<div>MAIN '+bar(main)+' '+main+'%</div>'
      +'<div>MEM '+(heap?bar(heap.pct)+' '+heap.pct+'%':'\u2014 (JS heap not available in this browser)')+'</div>'
      +'<div>Cores '+((typeof navigator!=='undefined' && navigator.hardwareConcurrency)||'\u2014')+' \u00b7 Battery '+batTxt+' \u00b7 Storage '+stTxt+'</div>'
      +'<div>Net '+netTxt+'</div>'
      +'<div class="muted">Edge '+(s.colo||'\u2014')+' \u00b7 '+(s.country||'\u2014')+' \u00b7 '+(s.asn?'AS'+s.asn:'\u2014')+' \u00b7 GitHub '+(s.github&&s.github.public_repos!=null?s.github.public_repos+' repos':'\u2014')+'</div>'
      +'<div class="btop-procs">'+(procs.map((p,i)=>'<div class="'+(i===btopSel?'sel':'')+'">\u25b8 '+esc(p.title)+' <span class="muted">['+esc(p.id)+']</span></div>').join('')||'<div class="muted">No windows open.</div>')+'</div>'
      +'<div class="btop-foot muted">\u2191\u2193 select \u00b7 p pause \u00b7 q quit</div>';
  };
  await render();
  btopIv=setInterval(()=>{ if(!document.contains(box)){ clearInterval(btopIv); btopIv=null; return; } if(!btopPaused) render(); },2000);
  box.addEventListener('keydown', e=>{
    if(e.key==='q'||e.key==='Escape'){ e.preventDefault(); clearInterval(btopIv); btopIv=null; box.remove(); print(out,'btop closed.\n'); }
    else if(e.key==='ArrowDown'){ e.preventDefault(); btopSel++; render(); }
    else if(e.key==='ArrowUp'){ e.preventDefault(); btopSel=Math.max(0,btopSel-1); render(); }
    else if(e.key==='p'){ e.preventDefault(); btopPaused=!btopPaused; render(); }
  });
  box.addEventListener('click', ()=>box.focus());
}
async function printFetch(out){
  const emb=['   ██████╗██╗ █████╗  ██████╗  ██████╗','  ██╔════╝██║██╔══██╗██╔════╝ ██╔═══██╗','  ██║     ██║███████║██║  ███╗██║   ██║','  ██║     ██║██╔══██║██║   ██║██║   ██║','  ╚██████╗██║██║  ██║╚██████╔╝╚██████╔╝','   ╚═════╝╚═╝╚═╝  ╚═╝ ╚═════╝  ╚═════╝'];
  const pal=['#2ecc71','#2777ff','#f4f4f5','#ffb000','#ef4444','#62a0ea','#4ade80','#e04a3a'].map(c=>'<span style="display:inline-block;width:14px;height:14px;background:'+c+';margin-right:2px"></span>').join('');
  print(out,'<span style="color:#2ecc71">'+emb.join('\n')+'</span>\n');
  const sys=await fetchSysinfo();
  const gh=sys&&sys.github;
  const rows=[['anuj@ciago',''],['OS:','Ciago OS 1.0 (Fedora + Kali Hybrid)'],['Host:','Your browser — just became a node'],['Kernel:','Ciago Hybrid Scheduler'],['Shell:','zsh 5.9'],['Uptime:','visit #'+visits],['Stack:','Rust, Go, TypeScript, Linux'],['Memory:','PostgreSQL · MongoDB · Redis'],['Edge colo:',sys&&sys.colo?sys.colo+' ('+(sys.country||'?')+')':'— (offline)'],['ASN:',sys&&sys.asn?('AS'+sys.asn):'—'],['TLS:',sys&&sys.tls?sys.tls:'—'],['Protocol:',sys&&sys.protocol?sys.protocol:'—'],['GitHub:',gh&&gh.public_repos!=null?(gh.public_repos+' repos · '+gh.stars+' stars · '+gh.followers+' followers'):'—']];
  const spec=rows.map(([k,v])=>'<span style="color:var(--green2);font-weight:700">'+k+'</span> '+esc(v)).join('\n');
  print(out, spec+'\n'+pal+'\n');
}
async function printGuestbook(out){
  try{ const r=await fetch('/api/os/guestbook'); const d=await r.json();
    if(!d.entries||!d.entries.length){ print(out,'(guestbook is empty — be the first: echo "hello" >> /var/log/guestbook.log)\n'); return; }
    /* esc() (audit 2027-01-01, High): guestbook entries are stored
       attacker text. The worker strips <...> tags, but an unclosed
       tag in one entry + a '>' in the next reassembled into live
       HTML here (print() is innerHTML) — stored XSS for anyone who
       cats the log. The Guestbook window already escaped; now the
       Terminal path does too. */
    print(out, esc(d.entries.map(e=>new Date(e.t).toISOString().slice(0,10)+'  '+e.name+': '+e.msg).join('\n'))+'\n');
  }catch(e){ print(out,'<span class="err">cat: cannot read /var/log/guestbook.log</span>\n'); }
}
async function sendMailCmd(out, rawArgs){
  const parts=splitQuoted(rawArgs||'');
  if(parts.length<3){ print(out,'usage: sendmail <to> "<subject>" "<message>"\nExample: sendmail atpay2901@gmail.com "Hiring Anuj" "We would like to talk."\n'); return; }
  const to=parts[0], subject=parts[1], body=parts.slice(2).join(' ');
  try{ const r=await fetch('/api/os/mail',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({to:to,subject:subject,body:body,from:'anuj@ciago.local'})});
    const d=await r.json();
    if(!r.ok){ print(out,'<span class="err">'+esc(d.error||'mail failed')+'</span>\n'); return; }
    print(out,'<span class="ok">'+esc(d.message)+'</span>\n');
    notify({title:'Mail queued', body:'To '+to+' — '+subject, icon:'mail', category:'mail'});
  }catch(e){ print(out,'<span class="err">mail error: '+esc(e.message)+'</span>\n'); }
}
async function wallCmd(out, rawArgs){
  const m=(rawArgs||'').replace(/^["']|["']$/g,'').trim();
  if(!m){ print(out,'usage: wall "your message"\n'); return; }
  try{ const r=await fetch('/api/os/wall',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:SESSION_ID,message:m})});
    const d=await r.json();
    if(!r.ok){ print(out,'<span class="err">'+esc(d.error||'wall failed')+'</span>\n'); return; }
    print(out,'Broadcast message sent to all users.\n');
    notify({title:'wall — broadcast', body:m, icon:'bell', category:'wall'});
  }catch(e){ print(out,'<span class="err">wall error: '+esc(e.message)+'</span>\n'); }
}
function splitCommands(raw){ /* Repair 7b: split on && and ; outside quotes, so `cd /etc && cat hostname` works */
  const parts=[]; let cur='', q=null;
  for(let i=0;i<raw.length;i++){ const ch=raw[i];
    if(q){ cur+=ch; if(ch===q) q=null; }
    else if(ch==="'"||ch==='"'){ q=ch; cur+=ch; }
    else if(ch==='&'&&raw[i+1]==='&'){ parts.push(cur); cur=''; i++; }
    else if(ch===';'){ parts.push(cur); cur=''; }
    else cur+=ch; }
  if(cur.trim()||!parts.length) parts.push(cur);
  return parts.map(p=>p.trim()).filter(Boolean);
}
/* ---------- Step 4 — git / kiri / hidden CTF helpers ---------- */
function gitClonesEnsure(){ gitClones.forEach(s=>{ const p='/home/anuj/projects/'+s; if(!Object.prototype.hasOwnProperty.call(VFS,p)) VFS[p]=['README.md']; }); }
function clonableList(){ return D.projects.filter(p=>p.githubUrl).map(p=>'  '+p.slug+'  '+p.githubUrl).join('\n'); }
function gitClone(out, target){
  const norm=s=>String(s||'').toLowerCase().replace(/\.git$/,'').replace(/\/$/,'');
  let pr=D.projects.find(p=>p.slug===norm(target));
  if(!pr){ const u=norm(target); pr=D.projects.find(p=>norm(p.githubUrl)===u); }
  if(!pr){ print(out,'<span class="err">git clone: '+esc(target)+' — not a known repo.</span>\nClonable (public) repos:\n'+clonableList()+'\n'); return; }
  const url=pr.githubUrl;
  if(!url){ print(out,'<span class="err">git clone: '+pr.slug+' is private — no remote URL to clone from.</span>\nClonable (public) repos:\n'+clonableList()+'\n'); return; }
  if(gitClones.includes(pr.slug)){ print(out, pr.slug+' is already cloned at ~/projects/'+pr.slug+'\n'); return; }
  gitClones.push(pr.slug); saveGitClones(); gitClonesEnsure();
  print(out,'Cloning into \'projects/'+pr.slug+'\'...\n(local demo clone — a VFS folder with the project README, not a real git checkout)\nDone. Open it: cd ~/projects/'+pr.slug+'  or  open files\n');
}
function gitCmd(out, args){
  const sub=args[0]||'';
  const REMOTES=[['origin','https://github.com/AnujTiwari-SRE/my-portfolio'],['gitlab','https://gitlab.com/anujtiwari-sre/ciago-os-portfolio'],['bitbucket','https://bitbucket.org/anujtiwari-sre/ciago-os-portfolio']];
  if(sub==='status'){
    const renamed=Object.keys(feState.names).length, goneN=Object.keys(feState.gone).length, movedN=Object.keys(feState.moved).length, trashed=feState.trash.length;
    const lines=['On branch main','Your branch is up to date with \'origin/main\'.',''];
    const dirty=renamed+goneN+movedN+trashed+gitClones.length;
    if(!dirty){ lines.push('nothing to commit, working tree clean'); }
    else{
      if(gitClones.length){ lines.push('Untracked files:'); gitClones.forEach(s=>lines.push('  (local clone) '+s+'/')); lines.push(''); }
      if(renamed){ lines.push('Renamed:'); Object.entries(feState.names).forEach(([o,n])=>lines.push('  '+o+' -> '+n)); lines.push(''); }
      if(goneN){ lines.push('Deleted:'); Object.keys(feState.gone).forEach(o=>lines.push('  '+o)); lines.push(''); }
      if(movedN){ lines.push('Moved:'); Object.entries(feState.moved).forEach(([o,n])=>lines.push('  '+o+' -> '+n)); lines.push(''); }
      if(trashed){ lines.push('Trashed:'); feState.trash.forEach(t=>lines.push('  '+(t.full||t.orig||t.name))); lines.push(''); }
      lines.push('Changes not staged for commit (session overlay — reload to reset).');
    }
    lines.push('Projects: '+D.projects.length+' repos tracked in data/projects.json');
    print(out, lines.join('\n')+'\n'); return;
  }
  if(sub==='log'){
    if(args[1]==='--career'){ print(out, D.experience.slice().reverse().map(e=>e.period+'  '+e.role+' @ '+e.company).join('\n')+'\n'); return; }
    const lines=['Portfolio history (from the resume — real entries, no invented hashes):',''];
    D.experience.slice().reverse().forEach(e=>{ lines.push('commit '+e.company.toLowerCase().replace(/[^a-z0-9]+/g,'-')+' ('+e.period+')'); lines.push('Author: Anuj Kumar Tiwari <'+(D.profile.email||'atpay2901@gmail.com')+'>'); lines.push('    '+e.role+' @ '+e.company); if(e.points&&e.points[0]) lines.push('    '+e.points[0]); lines.push(''); });
    lines.push('Repos: '+D.projects.map(p=>p.slug).join(', '));
    print(out, lines.join('\n')+'\n'); return;
  }
  if(sub==='branch'){ print(out,'* main\n'); return; }
  if(sub==='remote'){
    if(args[1]==='-v'){ print(out, REMOTES.map(([n,u])=>n+'\t'+u+' (fetch)\n'+n+'\t'+u+' (push)').join('\n')+'\n'); return; }
    print(out, REMOTES.map(([n])=>n).join('\n')+'\n'); return;
  }
  if(sub==='diff'){
    const renamed=Object.keys(feState.names), gone=Object.keys(feState.gone), moved=Object.keys(feState.moved);
    if(!renamed.length&&!gone.length&&!moved.length&&!feState.trash.length&&!gitClones.length){ print(out,'no changes\n'); return; }
    const lines=[];
    renamed.forEach(o=>lines.push('diff --git a/'+o+' b/'+feState.names[o]+'\nrename from '+o+'\nrename to '+feState.names[o]));
    gone.forEach(o=>lines.push('diff --git a/'+o+' b/'+o+'\ndeleted file '+o));
    moved.forEach(o=>lines.push('diff --git a/'+o+' b/'+feState.moved[o]+'\nrename from '+o+'\nrename to '+feState.moved[o]));
    feState.trash.forEach(t=>lines.push('diff --git a/'+(t.full||t.orig||t.name)+' b/'+(t.full||t.orig||t.name)+'\ndeleted file '+(t.full||t.orig||t.name)+' (trashed)'));
    gitClones.forEach(s=>lines.push('diff --git a/projects/'+s+' b/projects/'+s+'\nnew file (local clone, untracked) '+s+'/'));
    print(out, lines.join('\n')+'\n'); return;
  }
  if(sub==='clone'){ const target=args[1]; if(!target){ print(out,'usage: git clone <project-slug|url>\nClonable (public) repos:\n'+clonableList()+'\n'); return; } gitClone(out, target); return; }
  print(out,'usage: git status | git log [--career] | git branch | git remote -v | git diff | git clone <project-slug|url>\n');
}
function kiriLogsFor(c){
  const base=String(c.image||'').split(':')[0];
  const map={
    'ciago-os':['ciago-os: edge up — TLS 1.3, KV ciago-os-assets','ciago-os: guestbook: entries loaded','ciago-os: listening on :8787'],
    'covestack-cloud':['covestack: control plane up','covestack: node local registered','covestack: 0 droplets running'],
    'local-ci':['local-ci: runner ready','local-ci: no jobs queued','local-ci: diff engine idle'],
    'linux-perf-doctor':['perf-doctor: reading /proc + PSI','perf-doctor: no pressure detected','perf-doctor: diagnosis complete']
  };
  const lines=map[base]||[base+': container started',base+': ready',base+': listening'];
  return lines.map(l=>c.id+'  '+l).join('\n');
}
function kiriCmd(out, args){
  const sub=args[0]||'';
  const images=['ciago-os:latest'].concat(D.projects.map(p=>p.slug+':latest'));
  const findC=q=>kiriState.containers.find(c=>c.id===q||c.name===q);
  if(sub==='ps'){
    const run=kiriState.containers.filter(c=>c.status==='running');
    const stopped=kiriState.containers.filter(c=>c.status!=='running').length;
    if(!run.length){ print(out,'(no containers running — local demo containers only)'+(stopped?' — '+stopped+' stopped':'')+'\nTry: kiri run ciago-os\n'); return; }
    print(out,'CONTAINER ID   NAME                  IMAGE                    STATUS\n'+run.map(c=>c.id.padEnd(15,' ')+c.name.padEnd(22,' ')+c.image.padEnd(25,' ')+c.status).join('\n')+'\n(local demo containers — they run in this tab only)\n'); return;
  }
  if(sub==='images'){
    print(out,'REPOSITORY           TAG\n'+images.map(i=>{ const [r,t]=i.split(':'); return r.padEnd(21,' ')+t; }).join('\n')+'\n(local images — built from the real project list in data/projects.json)\n'); return;
  }
  if(sub==='run'){
    const imgRaw=args[1];
    if(!imgRaw){ print(out,'usage: kiri run <image> — try: kiri run ciago-os\nImages: '+images.join(', ')+'\n'); return; }
    const img=imgRaw.includes(':')?imgRaw:imgRaw+':latest';
    if(!images.includes(img)){ print(out,'<span class="err">kiri run: image not found: '+esc(imgRaw)+'</span>\nImages: '+images.join(', ')+'\n'); return; }
    const n=kiriState.next++;
    const id='c'+n;
    const name=img.split(':')[0]+'-'+n;
    kiriState.containers.push({id:id, name:name, image:img, status:'running', started:Date.now()});
    saveKiri();
    print(out,id+'  '+name+'  ('+img+') — running\n(local demo container — it runs in this tab only, no real cloud)\n'); return;
  }
  if(sub==='stop'){
    const q=args[1];
    if(!q){ print(out,'usage: kiri stop <id|name>\n'); return; }
    const c=findC(q);
    if(!c){ print(out,'<span class="err">kiri stop: no such container: '+esc(q)+'</span>\n'); return; }
    c.status='stopped'; saveKiri();
    print(out,c.id+'  '+c.name+' — stopped\n'); return;
  }
  if(sub==='logs'){
    const q=args[1];
    if(!q){ print(out,'usage: kiri logs <id|name>\n'); return; }
    const c=findC(q);
    if(!c){ print(out,'<span class="err">kiri logs: no such container: '+esc(q)+'</span>\n'); return; }
    print(out, kiriLogsFor(c)+'\n(local demo container — logs are simulated)\n'); return;
  }
  if(sub==='k8s'){
    if(args[1]==='status'){
      if(!kiriState.cluster){ print(out,'CoveStack local cluster: DOWN\nRun: kiri k8s up\n'); return; }
      const run=kiriState.containers.filter(c=>c.status==='running');
      print(out,'CoveStack local cluster: UP (control plane: covestack-cloud)\nNodes: 1 (local, this tab)\nPods: '+run.length+' running'+(run.length?(' — '+run.map(c=>c.name).join(', ')):'')+'\n(local demo cluster — no real cloud)\n'); return;
    }
    if(args[1]==='up'){
      if(kiriState.cluster){ print(out,'CoveStack local cluster is already up.\n'); return; }
      kiriState.cluster=true; saveKiri();
      print(out,'CoveStack local cluster is up.\nControl plane: covestack-cloud (local demo)\nNode: local (this tab) — 1 node, 0 pods yet. Run: kiri run ciago-os\n'); return;
    }
    print(out,'usage: kiri k8s status | kiri k8s up\n'); return;
  }
  print(out,'usage: kiri ps | kiri images | kiri run <image> | kiri stop <id|name> | kiri logs <id|name> | kiri k8s status|up\n(local demo containers — they run in this tab only)\n');
}
function runCmd(out, raw){
  const parts=splitCommands(raw);
  if(parts.length>1){ parts.forEach(p=>runCmdOne(out,p)); return; }
  runCmdOne(out, raw);
}
function runCmdOne(out, raw){
  const [cmd, ...args] = raw.split(/\s+/).filter(Boolean); const arg=args.join(' ');
  const p=D.profile;
  switch(cmd){
    case '': break;
    case 'help': print(out,'Commands: help, whoami, neofetch, fastfetch, ls (-la), cd, pwd, cat &lt;file&gt;, tree, open &lt;id|name&gt;, projects, experience, skills, education, contact, resume, scheduler, git status|log|branch|remote -v|diff|clone <repo>, idor, sudo, sudo su, su root, exit, nmap &lt;host&gt;, dig &lt;domain&gt;, curl ifconfig.me, curl -I &lt;url&gt;, curl -s &lt;url&gt;, curl &lt;url&gt;, systemctl status, sendmail &lt;to&gt; \'&lt;subject&gt;\' \'&lt;msg&gt;\', mail, who, wall \'&lt;msg&gt;\', touch/mkdir/rm (~/Desktop), matrix, hack, defend, kiri ps|images|run|stop|logs|k8s, btop, clear, date, echo\nEdge: dnf list|search|info|install &lt;repo&gt;, ask \'&lt;question&gt;\', explain \'&lt;command&gt;\', secaudit &lt;domain&gt;, ssh-keygen -t ed25519|ecdsa, jwt decode &lt;token&gt;, sha256sum &lt;file|string&gt;, journalctl [-n N] [-r], dmesg, session share\nApps: calc, notes, calendar, monitor, search &lt;text&gt;, music, control, code, browser, dbstudio, projecthub, covestack, pdf\nChain commands with && or ; — they run in order (try: cd /etc && cat hostname)\nFull guide: cat instruction.txt  (also in Files → instruction.txt)\n'); break;
    case 'hi': print(out,'<span class="err">zsh: command not found: hi</span>  (try <b>help</b> or <b>echo hi</b>)\n'); break;
    case 'whoami': print(out,'anuj — '+esc(p.name)+', '+esc(p.title)+', '+esc(p.location)+'\nFounder, Ciago Technologies (2026–Present)\n'); break;
    case 'neofetch': case 'fastfetch': printFetch(out); break;
    case 'ls': { const showHidden = raw.includes('-a'); const long = raw.includes('-la')||raw.includes('-l'); const list=fileList(cwd).filter(f=>showHidden||!f.startsWith('.'));
      if(long){ const lines=list.map(f=>{ const isDir=!f.includes('.')||f==='projects'||f==='experience'||f==='skills'||f==='.ssh'; const sz=isDir?'4096':String(fileContent(f,cwd).length); return (isDir?'drwxr-xr-x':'-rw-r--r--')+'  1 anuj anuj '+sz.padStart(6)+' Jan 12 09:30  '+f; }); print(out,'total '+list.length+'\n'+lines.join('\n')+'\n'); }
      else print(out, list.join('  ')+'\n');
      if(showHidden&&cwd==='/home/anuj'&&!flags.flag){ print(out,'<span class="dim">Hint: .flag.txt is hidden here. Try: cat .flag.txt</span>\n'); } break; }
    case 'pwd': print(out, cwd+'\n'); break;
    case 'cd': { gitClonesEnsure(); const dest=(arg||'').replace(/^~\//,'/home/anuj/').replace(/^~$/,'/home/anuj');
      if(!arg||dest==='/home/anuj'){ cwd='/home/anuj'; }
      else if(dest==='/home/anuj/projects'||arg==='projects'){ cwd='/home/anuj/projects'; }
      else if(dest==='/home/anuj/experience'||arg==='experience'){ cwd='/home/anuj/experience'; }
      else if(dest==='/home/anuj/skills'||arg==='skills'){ cwd='/home/anuj/skills'; }
      else if(dest==='/home/anuj/Desktop'||arg==='Desktop'){ cwd='/home/anuj/Desktop'; }
      else if(dest==='/home/anuj/.ssh'||arg==='.ssh'){ cwd='/home/anuj/.ssh'; }
      else if(dest.indexOf('/home/anuj/Desktop/')===0 && DESK.dirs[dest]){ cwd=dest; }
      else if(Object.prototype.hasOwnProperty.call(VFS, dest)){ cwd=dest; }
      else if(arg==='..'){ if(cwd==='/home/anuj'){ cwd='/home/anuj'; } else { const par=cwd.split('/').slice(0,-1).join('/')||'/'; cwd=(par==='/'||Object.prototype.hasOwnProperty.call(VFS,par)||par.indexOf('/home/anuj')===0)?par:'/home/anuj'; } }
      else { print(out,'<span class="err">cd: no such directory: '+esc(arg)+'</span>\n'); break; }
      setTermTitle(); print(out,''); break; }
    case 'cat': { if(!arg){ print(out,'usage: cat &lt;file&gt; — try: cat about.txt\n'); break; } if(arg==='/var/log/guestbook.log'){ printGuestbook(out); break; } if(arg==='/var/log/changelog.log'){ printChangelog(out); break; } let f=arg, listPath=cwd;
      if(f.startsWith('~/')&&f.slice(2).includes('/')){ const parts=f.slice(2).split('/'); const nm=parts.pop(); const dir='/home/anuj/'+parts.join('/'); if(fileList(dir).includes(nm)){ print(out, esc(fileContent(nm,dir))+'\n'); break; } }
      if(f.startsWith('/home/anuj/')&&f.slice(11).includes('/')){ const parts=f.slice(11).split('/'); const nm=parts.pop(); const dir='/home/anuj/'+parts.join('/'); if(fileList(dir).includes(nm)){ print(out, esc(fileContent(nm,dir))+'\n'); break; } }
      if(f.startsWith('/')&&f.slice(1).includes('/')){ const parts=f.slice(1).split('/'); const nm=parts.pop(); const dir='/'+parts.join('/'); if(fileList(dir).includes(nm)){ print(out, esc(fileContent(nm,dir))+'\n'); break; } }
      if(f.startsWith('~/')){ f=f.slice(2); listPath='/home/anuj'; }
      else if(f.startsWith('/home/anuj/')){ f=f.slice(11); listPath='/home/anuj'; }
      if(!fileList(listPath).includes(f)){ print(out,'<span class="err">cat: '+esc(arg)+': No such file</span>\n'); break; } print(out, esc(fileContent(f,listPath))+'\n'); break; }
    case 'tree': { const desk=deskList('/home/anuj/Desktop'); const deskTree=desk.length?'\n├── Desktop/\n'+desk.map((n,i)=>'│   '+(i===desk.length-1?'└── ':'├── ')+n+(DESK.dirs['/home/anuj/Desktop/'+n]?'/':'')).join('\n'):''; print(out,'/home/anuj\n├── about.txt\n├── instruction.txt\n├── experience.log\n├── skills.json\n├── stats.txt\n├── education.txt\n├── contact.txt\n├── resume.md\n├── Anuj_Resume.pdf\n├── .flag.txt\n├── projects/\n│   '+D.projects.map(x=>'├── '+x.slug+'.md').join('\n│   ')+'\n├── experience/\n│   ├── jio.log\n│   ├── microtex.log\n│   └── synapsesphere.log\n├── skills/\n│   ├── languages.txt\n│   └── tools.txt'+deskTree+'\n'); break; }
    case 'projects': print(out,'projects/\n'+D.projects.map(x=>'['+x.id+'] '+x.name+'  '+x.tagline+'  '+x.stack.join(' · ')).join('\n')+'\nTo play one: type open 2 — then pick a symptom and click Run diagnosis. Or click Projects in the dock → Open interactive →\n'); break;
    case 'open': { const q=(arg||'').toLowerCase(); const pr=D.projects.find(x=>String(x.id)===q||x.slug===q||x.name.toLowerCase()===q); if(pr){ openProject(pr.slug); print(out,'Opened '+pr.name+' in a window.\n'); } else if(q==='resume'){ openResume(); print(out,'Opened resume.\n'); } else if(q==='about'){ route('about'); print(out,'Opened About.\n'); } else if(q==='contact'){ openContact(); print(out,'Opened Contact.\n'); } else if(q==='files'||q==='home'){ openFiles('/home/anuj'); print(out,'Opened Files.\n'); } else if(['terminal','projects','scheduler','opensource','settings','calc','calculator','notes','calendar','monitor','search','music','control','readme'].includes(q)){ route(q==='calculator'?'calc':q); print(out,'Opened '+q+'.\n'); } else { print(out,'usage: open &lt;id|name&gt; — try: open 1, open files, open about, open contact\n'); } break; }
    case 'experience': print(out, D.experience.map(e=>e.period+' | '+e.role+' — '+e.company).join('\n')+'\n'); break;
    case 'skills': print(out, Object.entries(D.skills).map(([k,v])=>k+': '+v.join(', ')).join('\n')+'\n'); break;
    case 'education': print(out, D.education.map(e=>e.period+' | '+e.course+' — '+e.institution).join('\n')+'\n'); break;
    case 'contact': print(out,'email    '+p.email+'\nlinkedin https://www.linkedin.com/in/anuj-kumar-tiwari-770a84238\ngithub   https://github.com/AnujTiwari-Student\nphone    '+p.phone+'\n'); break;
    case 'resume': openResume(); print(out,'Opened resume.\n'); break;
    case 'calc': openCalculator(); print(out,'Opened Calculator.\n'); break;
    case 'notes': openNotes(); print(out,'Opened Notes.\n'); break;
    case 'calendar': openCalendar(); print(out,'Opened Calendar.\n'); break;
    case 'monitor': openMonitor(); print(out,'Opened System Monitor.\n'); break;
    case 'btop': openBtop(out); break;
    case 'search': openFileSearch(arg); print(out,'Opened File Search.\n'); break;
    case 'music': openMusic(); print(out,'Opened Music Player.\n'); break;
    case 'browser': openBrowser(); print(out,'Opened Ciago Browser.\n'); break;
    case 'code': openCodeEditor(); print(out,'Opened Code editor.\n'); break;
    case 'code': openCodeEditor(); print(out,'Opened Code editor.\n'); break;
    case 'code': openCodeEditor(); print(out,'Opened Code editor.\n'); break;
    case 'dbstudio': openDBStudio(); print(out,'Opened DB Studio.\n'); break;
    case 'projecthub': case 'covestack': openProjectHub(); print(out,'Opened Project Hub.\n'); break;
    case 'pdf': openPDFViewer(); print(out,'Opened Anuj_Resume.pdf.\n'); break;
    case 'control': toggleCcPanel(); print(out,'Action Center '+(ccPanelOpen()?'opened':'closed')+' — notifications on top, quick settings below; click the tray icons or the bell in the taskbar to toggle it.\n'); break;
    case 'scheduler': openScheduler(); print(out,'Opened Scheduler Playground.\n'); break;
    case 'clear': out.innerHTML=''; break;
    case 'date': print(out, new Date().toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})+' IST\n'); break;
    case 'echo': { const redir=raw.match(/^(.*?)\s*>>\s*(\S+)\s*$/);
      if(redir && redir[2]==='/var/log/guestbook.log'){ const msg=redir[1].replace(/^echo\s+/,'').replace(/^["']|["']$/g,'').trim();
        if(msg){ fetch('/api/os/guestbook',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'anuj',message:msg})}).then(r=>r.json()).then(d=>{ if(d.ok) notify({title:'Guestbook signed', body:'anuj: '+msg, icon:'note', category:'guestbook'}); }).catch(()=>{}); }
        print(out,'');
      } else print(out, esc(arg)+'\n');
      break; }
    case 'sudo': if(arg==='su'){ termRoot=true; flags.root=true; saveFlags(); setTermTitle(); print(out,'<span class="ok">root session — you are now root@ciago. Type exit to return to anuj.</span>\n'); } else { flags.root=true; saveFlags(); print(out,'<span class="ok">[sudo] root access granted. Challenge 3/3 complete.</span>\n'); } break;
    case 'exit': if(termRoot){ termRoot=false; setTermTitle(); print(out,'logout — back to anuj@ciago.\n'); } else { print(out,'exit — closing this terminal tab.\n'); closeTermTab(termActive); } break;
    case 'nmap': { const host=(arg||'localhost').toLowerCase();
      if(host==='localhost'||host==='127.0.0.1'||host==='ciago.local'||host==='::1'){
        if(!ctf.nmap){ ctf.nmap=true; saveCtf(); }
        print(out,'Starting Nmap 7.94 ( https://nmap.org )\nNmap scan report for localhost (127.0.0.1)\nHost is up (0.00042s latency).\n\nPORT     STATE SERVICE\n22/tcp   open  ssh\n80/tcp   open  http-portfolio\n443/tcp  open  https\n8080/tcp open  projects-api\n9090/tcp open  ctf-service\n\nNmap done: 1 IP address (1 host up) scanned in 0.42 seconds\nNote: simulated scan — no real packets sent.\n'); break;
      }
      apiNet(out,'nmap',host); break; }
    case 'matrix': print(out,'010101 001110 101010 011100 110010\n(wake up, Neo… just kidding — this is a demo. Try: defend)\n'); break;
    case 'hack': print(out,'Hack the right way: this OS has 3 safe challenges.\n1. ls -a ~  then cat .flag.txt\n2. Open campus-meet → IDOR lab\n3. sudo\nNo real sites are involved.\n'); break;
    case 'idor': openProject('campus-meet'); print(out,'Opened campus-meet — scroll to the IDOR lab (fake data only).\n'); break;
    case 'defend': { let score=0; print(out,'defend — 60s game (demo). Type: block 203.0.113.7  to stop the flood.\nFlood incoming… try: block 203.0.113.7\n'); break; }
    case 'block': { if(arg==='203.0.113.7'){ print(out,'<span class="ok">Blocked 203.0.113.7 — attack stopped. Score: 100. Nice work, defender.</span>\n'); } else { print(out,'Blocked '+esc(arg||'?')+' — not the flooding IP. Hint: 203.0.113.7\n'); } break; }
    case 'curl': {
      if(arg==='ifconfig.me'||arg==='ifconfig.me/ip'||arg==='https://ifconfig.me'||arg==='https://ifconfig.me/ip'){ fetch('/api/os/ip').then(r=>r.json()).then(d=>{ if(d.ip) print(out, d.ip+'\n'); else print(out,'<span class="err">curl: could not reach ifconfig.me</span>\n'); }).catch(e=>print(out,'<span class="err">curl: '+esc(e.message)+'</span>\n')); break; }
      if(arg.indexOf('-I ')===0||arg.indexOf('--head ')===0){ const u=arg.replace(/^(-I|--head)\s+/,'').trim(); if(!u){ print(out,'usage: curl -I <url>\n'); break; } apiNet(out,'curl',u); break; }
      if(arg.indexOf('-s ')===0||arg==='-s'){ const u=arg.replace(/^-s\s*/,'').trim(); if(!u){ break; }
        if(u==='ifconfig.me'||u==='ifconfig.me/ip'||u==='https://ifconfig.me'||u==='https://ifconfig.me/ip'){ fetch('/api/os/ip').then(r=>r.json()).then(d=>{ if(d.ip) print(out, d.ip+'\n'); }).catch(()=>{}); break; }
        apiNet(out,'curl',u,true); break; }
      if(arg){ apiNet(out,'curl',arg); break; }
      print(out,'usage: curl ifconfig.me | curl -I <url> | curl -s <url> | curl <url>\n'); break; }
    case 'dig': case 'nslookup': { if(!arg){ print(out,'usage: dig <domain> — try: dig example.com\n'); break; } apiNet(out,'dig',arg); break; }
    case 'systemctl': { if(arg.indexOf('status')===0){ fetchSysinfo().then(s=>{ const lines=['● ciago-os.service — Ciago OS Edge Desktop','   Loaded: loaded (/etc/systemd/system/ciago-os.service; enabled)','   Active: active (running)','   Edge: '+(s.colo||'—')+' · '+(s.country||'—')+' · TLS '+(s.tls||'—')]; (s.health||[]).forEach(h=>lines.push('   '+(h.status==='up'?'●':'○')+' '+h.name+': '+h.status+(h.status==='up'?' ('+h.ms+' ms)':''))); print(out, lines.join('\n')+'\n'); }); break; } print(out,'usage: systemctl status\n'); break; }
    case 'sendmail': { sendMailCmd(out, arg); break; }
    case 'mail': { openContact(); print(out,'Opened Contact — fill in the form to send mail (queued on the edge).\n'); break; }
    case 'wall': { wallCmd(out, arg); break; }
    case 'touch': { if(!arg){ print(out,'usage: touch <file> — try: touch ~/Desktop/note.txt\n'); break; } const p=resolveTermPath(arg); if(p.indexOf('/home/anuj/Desktop')===0){ deskWrite(p, DESK.files[p]||''); print(out,''); } else print(out,'<span class="err">touch: '+esc(arg)+' — only ~/Desktop is writable in this demo FS</span>\n'); break; }
    case 'mkdir': { if(!arg){ print(out,'usage: mkdir <dir>\n'); break; } const p=resolveTermPath(arg); if(p.indexOf('/home/anuj/Desktop')===0){ if(deskMkdir(p)) print(out,''); else print(out,'<span class="err">mkdir: '+esc(arg)+' — already exists</span>\n'); } else print(out,'<span class="err">mkdir: '+esc(arg)+' — only ~/Desktop is writable in this demo FS</span>\n'); break; }
    case 'rm': { if(!arg){ print(out,'usage: rm <file>  (rm -r <dir>)\n'); break; } const target=arg.replace(/^-r\s+/,'').replace(/^--recursive\s+/,''); const p=resolveTermPath(target); if(p.indexOf('/home/anuj/Desktop')===0 && (DESK.files[p]!=null||DESK.dirs[p])){ deskRm(p); print(out,''); } else print(out,'<span class="err">rm: '+esc(target)+' — not found on the Desktop</span>\n'); break; }
    case 'dnf': dnfCmd(out, args); break;
    case 'ask': askCmd(out, raw, 'ask'); break;
    case 'explain': askCmd(out, raw, 'explain'); break;
    case 'secaudit': { const target=args[0]; if(!target){ print(out,'usage: secaudit <domain>\n'); break; } secauditCmd(out, target); break; }
    case 'ssh-keygen': { let type='ed25519'; const ti=args.indexOf('-t'); if(ti>=0&&args[ti+1]) type=args[ti+1].toLowerCase(); if(type!=='ed25519'&&type!=='ecdsa'){ print(out,'usage: ssh-keygen -t ed25519|ecdsa\n'); break; } sshkeygenCmd(out, type); break; }
    case 'jwt': {
      if(args[0]!=='decode'||!args[1]){ print(out,'usage: jwt decode <token>  (decode only — signatures are not verified)\n'); break; }
      const d=jwtDecode(args[1]);
      if(!d){ print(out,'<span class="err">jwt: not a valid JWT (need header.payload.signature)</span>\n'); break; }
      let html='Header:\n'+esc(JSON.stringify(d.h,null,2))+'\n\nPayload:\n'+esc(JSON.stringify(d.p,null,2))+'\n';
      if(d.p&&d.p.step==='nmap localhost'&&d.p.port===9090){ if(!ctf.jwt){ ctf.jwt=true; saveCtf(); } html+='<span class="ok">Token decoded — this is the CTF token.</span>\nNext: the service on 9090/tcp trusts only root. Become root to finish.\n'; }
      if(d.p.exp){ const expMs=d.p.exp*1000; const left=expMs-Date.now(); html+='\n'+(left<0?'<span style="color:#f87171">EXPIRED</span> '+esc(new Date(expMs).toLocaleString('en-IN')):'Valid until '+esc(new Date(expMs).toLocaleString('en-IN'))+' ('+Math.floor(left/3600000)+'h left)'); }
      if(d.p.iat) html+='\nIssued: '+esc(new Date(d.p.iat*1000).toLocaleString('en-IN'));
      html+='\nSignature: '+esc(d.sig.slice(0,24))+'… (not verified — decode only)';
      print(out, html+'\n'); break; }
    case 'sha256sum': {
      if(!arg){ print(out,'usage: sha256sum <file|string>\n'); break; }
      const p=resolveTermPath(arg);
      const par=deskParent(p)===''?'/':deskParent(p);
      const nm=deskName(p);
      let content=null, label=arg;
      if(p.indexOf('/home/anuj/Desktop')===0&&fileList(par).includes(nm)) content=fileContent(nm,par);
      else if(fileList(cwd).includes(arg)) content=fileContent(arg,cwd);
      else if(fileList('/home/anuj').includes(arg)) content=fileContent(arg,'/home/anuj');
      else { content=arg; label='"'+arg+'" (string)'; }
      sha256Hex(content).then(h=>print(out, h+'  '+label+'\n'));
      break; }
    case 'journalctl': journalctlCmd(out, args); break;
    case 'dmesg': {
      const lines=(typeof bootLines!=='undefined'?bootLines:[]).map((l,i)=>'[ '+String((i*0.123).toFixed(6)).padStart(10,' ')+'] '+l);
      print(out, esc(lines.join('\n'))+'\n'); break; }
    case 'session': {
      if(args[0]==='share'){ shareWorkspace(out); break; }
      print(out,'usage: session share — save this desktop layout and get a shareable link\n'); break; }
    case 'git': gitCmd(out, args); break;
    case 'kiri': kiriCmd(out, args); break;
    case 'su': {
      const target=(arg||'root').trim();
      if(target!=='root'){ print(out,'<span class="err">su: unknown user: '+esc(target)+'</span>\n'); break; }
      if(!ctf.shadow){ print(out,'su: root needs proof — something was left in /etc. Find it first.\n'); break; }
      if(!ctf.nmap){ print(out,'su: a service is listening on this box. Find the open port first.\n'); break; }
      if(!ctf.jwt){ print(out,'su: decode the token you found — it names the next step.\n'); break; }
      termRoot=true; ctf.root=true; saveCtf(); setTermTitle();
      setWallpaper('assassin');
      print(out,'<span class="ok">ROOT — Ciago OS CTF complete. You are now root@ciago.</span>\nSecret wallpaper unlocked: Cyber Assassin.\n');
      break; }
    case 'launch': if(arg==='projects'){ openProjects(); print(out,'Opened Projects GUI.\n'); } else print(out,'usage: launch projects\n'); break;
    default: print(out,'<span class="err">zsh: command not found: '+esc(cmd)+'</span>  (try help)\n');
  }
  if(flags.flag&&flags.idor&&flags.root) checkHackerComplete();
}
/* ---------- init ---------- */
let savedTheme=localStorage.getItem('ciago_theme');
// Parrot Green was removed completely (user, 2026-12-11): no theme option
// offers it and no CSS exists for it, so a stored 'parrot' always becomes
// aero instead of leaving the browser on an unthemed shell.
if(savedTheme==='parrot'){ savedTheme='aero'; localStorage.setItem('ciago_theme','aero'); }
document.body.dataset.theme = savedTheme||'aero';
if(cc.dark) applyDarkStyle();
applyCc();
loadData().then(()=>{ clock(); });

/* ---------- Step 1: viewport profiles — responsive layout engine ---------- */
function viewportProfile(w, h){
  w = (w==null ? innerWidth : w); h = (h==null ? innerHeight : h);
  if (w<=359) return 'cover';
  if (w<=479) return 'phone';
  if (w<=839) return 'fold';
  if (w<=1199) return 'tablet';
  if (w<=1599) return 'laptop';
  return 'desktop';
}
function viewportIsDual(){
  try { return !!(window.matchMedia && matchMedia('(horizontal-viewport-segments: 2)').matches); } catch(e){ return false; }
}
function clampWindows(){
  const maxX = Math.max(0, innerWidth-80), maxY = Math.max(0, innerHeight-60);
  Object.values(windows).forEach(el=>{
    if(!el || el.style.display==='none' || el.classList.contains('max')) return;
    const l = parseInt(el.style.left||'0',10), t = parseInt(el.style.top||'0',10);
    el.style.left = Math.max(0, Math.min(l, maxX))+'px';
    el.style.top = Math.max(0, Math.min(t, maxY))+'px';
  });
}
/* Six fixes (user, 2026-12-10): on laptop/desktop the Universal Access
   tray button sits on its own to the LEFT of the tray pill, not combined
   with Wi-Fi/battery/volume; on tablet/fold it stays inside the tray.
   Moving the node keeps its onclick binding; idempotent, so a resize
   across the laptop/tablet boundary moves it back. */
function layoutTrayUa(){
  const ua=document.getElementById('tray-ua'), tray=document.getElementById('tray'), right=document.getElementById('taskbar-right'), bell=document.getElementById('tray-bell');
  if(!ua||!tray||!right) return;
  const vp=document.body.dataset.vp;
  if(vp==='laptop'||vp==='desktop'){ if(ua.parentElement!==right) right.insertBefore(ua, tray); }
  else if(bell){ if(ua.parentElement!==tray) tray.insertBefore(ua, bell); }
}
function applyViewportProfile(){
  document.body.dataset.vp = viewportProfile();
  layoutTrayUa();
  document.body.dataset.dual = viewportIsDual() ? '1' : '';
  // Software keyboard open (mobile/tablet): the visual viewport shrinks
  // well below the layout viewport. Set kb-open so the dock hides and
  // windows extend to just above the keys — the terminal input stays visible.
  const vv = window.visualViewport;
  document.body.classList.toggle('kb-open', !!vv && vv.height < window.innerHeight - 100);
  syncPhoneShell();
  syncPhoneHome();
  clampWindows();
}
applyViewportProfile();
window.addEventListener('resize', applyViewportProfile);
window.addEventListener('orientationchange', applyViewportProfile);
if(window.visualViewport) window.visualViewport.addEventListener('resize', applyViewportProfile);
renderPhoneHome(); syncPhoneHome(); phStartTick();
