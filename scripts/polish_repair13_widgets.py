#!/usr/bin/env python3
"""Repair 13 part 3: widgets panel — slide-in from the right, Ciago colours,
real clock / system / music / calendar / tasks, edit mode with add-back.
Opens from a taskbar button, W, or Escape (close). Never auto-opens.
Run from ~/workspace/ciago-os-portfolio.
"""
import sys

def rep(path, old, new, count=1):
    s = open(path).read()
    n = s.count(old)
    assert n == count, f"{path}: expected {count}x {old[:80]!r}, found {n}x"
    open(path, 'w').write(s.replace(old, new))
    print(f"OK {path}: {old[:60]!r}")

JS = 'js/app.js'
CSS = 'css/styles.css'
HTML = 'index.html'

# ---------- index.html: the panel shell (content is rendered by JS) ----------
rep(HTML,
    '    <div id="whatsnew" style="display:none" aria-label="What is new"></div>',
    '    <aside id="widgets-panel" aria-label="Widgets"><div class="wg2-top"><h2>Widgets</h2><button id="wg2-edit">Edit</button></div><div class="wg2-scroll"><div class="wg2-grid" id="wg2-grid"></div><div class="wg2-add" id="wg2-add" hidden></div></div></aside>\n    <div id="whatsnew" style="display:none" aria-label="What is new"></div>')

# ---------- js/app.js: route + taskbar button ----------
rep(JS, "  if(id==='copilot'){ hideCcPanel(); return toggleCopilot(); }",
        "  if(id==='copilot'){ hideCcPanel(); return toggleCopilot(); }\n  if(id==='widgets') return toggleWidgets();")
rep(JS, "const DOCK_ICONS={home:'files',terminal:'terminal',calc:'calc',notes:'notes',calendar:'calendar',monitor:'monitor',music:'music',contact:'avatar',copilot:'copilot'};",
        "const DOCK_ICONS={home:'files',terminal:'terminal',calc:'calc',notes:'notes',calendar:'calendar',monitor:'monitor',music:'music',contact:'avatar',copilot:'copilot',widgets:'widgets'};")
rep(JS, "  const items=[['Home','home'],['Terminal','terminal'],['Calculator','calc'],['Notes','notes'],['Calendar','calendar'],['Monitor','monitor'],['Music','music'],['Contact','contact'],['ChatGPT','copilot']];",
        "  const items=[['Home','home'],['Terminal','terminal'],['Calculator','calc'],['Notes','notes'],['Calendar','calendar'],['Monitor','monitor'],['Music','music'],['Contact','contact'],['ChatGPT','copilot'],['Widgets','widgets']];")

# ---------- js/app.js: W toggles, Escape closes ----------
rep(JS,
    "  if(e.key==='Escape'){ $('#search-overlay').classList.remove('on'); hideCcPanel(); hideAppGrid(); hideNotifBar(); closeQuickLook(); closeOverview(); }",
    "  if(e.key==='Escape'){ $('#search-overlay').classList.remove('on'); hideCcPanel(); hideAppGrid(); hideNotifBar(); closeQuickLook(); closeOverview(); hideWidgets(); }\n  if((e.key==='w'||e.key==='W') && !e.ctrlKey && !e.metaKey && !e.altKey && !(e.target && (e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA'||e.target.isContentEditable))){ toggleWidgets(); }")

# ---------- js/app.js: the widgets panel itself, before the desktop context menu ----------
WIDGETS_JS = """/* ---------- Widgets panel (Repair 13): slide-in from the right ---------- */
const WG2_C=2*Math.PI*31;
function wg2Ring(id,col){ return '<div class="wg2-ring"><svg viewBox="0 0 76 76"><circle class="wg2-bg" cx="38" cy="38" r="31"/><circle id="wg2-r-'+id+'" cx="38" cy="38" r="31" stroke="'+col+'" stroke-dasharray="'+WG2_C.toFixed(1)+'" stroke-dashoffset="'+WG2_C.toFixed(1)+'" style="transition:stroke-dashoffset .8s cubic-bezier(.22,1,.36,1)"/></svg><b id="wg2-v-'+id+'">\\u2014</b><span>'+({cpu:'CPU',mem:'Memory',bat:'Battery'})[id]+'</span></div>'; }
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
  {id:'weather',name:'Weather',size:'s',html:()=>'<div class="wg2-sun"></div><div class="wg2-lbl">Weather <span class="wg2-demo">\\u00b7 Demo data \\u2014 no live weather source connected</span></div><div class="wg2-temp">24\\u00b0</div><div class="wg2-sub">Mostly clear</div><div class="wg2-sub">H 28\\u00b0&nbsp; L 19\\u00b0</div>'},
  {id:'system',name:'System',size:'m',html:()=>'<div class="wg2-lbl">System</div><div class="wg2-rings">'+wg2Ring('cpu','#22d3ee')+wg2Ring('mem','#67c2f0')+wg2Ring('bat','#34d399')+'</div><p class="wg2-note" id="wg2-sys-note">Edge \\u2014 \\u00b7 \\u2014 services up</p>'},
  {id:'music',name:'Music',size:'m',html:()=>'<div class="wg2-lbl">Now playing</div><div class="wg2-music" id="wg2-mus"><div class="wg2-art"><i></i></div><div class="wg2-mt"><b id="wg2-track">\\u2014</b><span id="wg2-track-sub">\\u2014</span><div class="wg2-ctrl"><button data-wg2="prev" aria-label="Previous track">\\u23ee</button><button data-wg2="pp" class="wg2-pp" id="wg2-pp" aria-label="Play or pause">\\u25b6</button><button data-wg2="next" aria-label="Next track">\\u23ed</button></div></div></div><div class="wg2-bar"><i id="wg2-prog"></i></div>'},
  {id:'calendar',name:'Calendar',size:'l',html:()=>wg2CalendarHTML()},
  {id:'tasks',name:'Tasks',size:'m',html:()=>'<div class="wg2-lbl">Today</div><ul class="wg2-tasks" id="wg2-tasks"></ul><form class="wg2-add-task" id="wg2-add-task"><input id="wg2-task-input" placeholder="Add a task\\u2026" aria-label="Add a task"><button type="submit" aria-label="Add task">+</button></form>'}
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
  g.innerHTML=shown.length?shown.map(w=>'<section class="w2 '+w.size+'" data-id="'+w.id+'"><button class="w2-x" aria-label="Remove '+w.name+'">\\u00d7</button>'+w.html()+'</section>').join(''):'<div class="wg2-empty">No widgets yet. Choose Edit, then add one below.</div>';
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
  /* System rings — real values only. /api/os/sysinfo reports no CPU or memory
     fields (it returns edge + health + GitHub), so the CPU ring shows an em
     dash instead of a fake number; Memory is the real JS heap share and
     Battery is navigator.getBattery. The edge line is the real sysinfo data. */
  let cpu=null, mem=null;
  if(SYSINFO && typeof SYSINFO.cpu==='number') cpu=SYSINFO.cpu;
  if(typeof performance!=='undefined' && performance.memory) mem=Math.round(performance.memory.usedJSHeapSize/performance.memory.jsHeapSizeLimit*100);
  const bat=wg2Battery?Math.round(wg2Battery.level*100):null;
  const setRing=(id,v)=>{ const r=document.getElementById('wg2-r-'+id), b=document.getElementById('wg2-v-'+id); if(r) r.style.strokeDashoffset=WG2_C*(1-(v==null?0:v)/100); if(b) b.textContent=v==null?'\\u2014':Math.round(v)+'%'; };
  setRing('cpu',cpu); setRing('mem',mem); setRing('bat',bat);
  const note=document.getElementById('wg2-sys-note');
  if(note){ const h=(SYSINFO&&SYSINFO.health)||[]; const up=h.filter(x=>x.status==='up').length; note.textContent='Edge '+(SYSINFO&&SYSINFO.colo?SYSINFO.colo:'\\u2014')+' \\u00b7 '+(SYSINFO&&SYSINFO.country?SYSINFO.country:'\\u2014')+' \\u00b7 '+up+'/'+h.length+' services up'+(cpu==null?' \\u00b7 CPU % not reported by the edge':''); }
  /* Music — the real player: current track, play state and progress. */
  const tr=MUSIC_TRACKS[musicTrack];
  const tn=document.getElementById('wg2-track'); if(tn) tn.textContent=tr.name;
  const ts=document.getElementById('wg2-track-sub'); if(ts) ts.textContent=tr.wave+' \\u00b7 '+tr.bpm+' BPM';
  const pp=document.getElementById('wg2-pp'); if(pp) pp.textContent=musicPlaying()?'\\u23f8':'\\u25b6';
  const mus=document.getElementById('wg2-mus'); if(mus) mus.classList.toggle('playing', musicPlaying());
  const prog=document.getElementById('wg2-prog');
  if(prog){ const total=musicTotalBeats(musicTrack)*60/tr.bpm*1000; prog.style.width=Math.min(100, total>0?musicElapsed/total*100:0)+'%'; }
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
    if(act){ const k=act.dataset.wg2; if(k==='pp'){ if(musicPlaying()) musicStop(); else musicStart(); } else if(k==='prev'){ musicStop(); musicIdx=0; musicElapsed=0; musicTrack=(musicTrack+MUSIC_TRACKS.length-1)%MUSIC_TRACKS.length; musicStart(); } else if(k==='next'){ musicStop(); musicIdx=0; musicElapsed=0; musicTrack=(musicTrack+1)%MUSIC_TRACKS.length; musicStart(); } wg2Paint(); return; }
    const li=e.target.closest('.wg2-tasks li');
    if(li){ const i=+li.dataset.i; if(wg2Tasks[i]){ wg2Tasks[i].done=!wg2Tasks[i].done; wg2SaveTasks(); wg2RenderTasks(); } return; }
  });
  p.addEventListener('submit',e=>{
    if(e.target.id==='wg2-add-task'){ e.preventDefault(); const inp=document.getElementById('wg2-task-input'); if(inp && inp.value.trim()){ wg2Tasks.push({t:inp.value.trim(),done:false}); wg2SaveTasks(); wg2RenderTasks(); inp.value=''; inp.focus(); } }
  });
}
wg2Wire(); wg2Render();
"""
rep(JS, "/* ---------- Desktop right-click context menu (Libadwaita popover) ---------- */",
        WIDGETS_JS + "\n/* ---------- Desktop right-click context menu (Libadwaita popover) ---------- */")

# ---------- css/styles.css: widgets panel styles, after the dock block ----------
WIDGETS_CSS = """
/* ---------- Widgets panel (Repair 13) ---------- */
#widgets-panel{position:fixed;top:calc(16px + env(safe-area-inset-top,0px));bottom:calc(76px + env(safe-area-inset-bottom,0px));right:16px;width:min(368px,calc(100vw - 32px));z-index:8400;display:flex;flex-direction:column;padding:16px 18px 18px;border-radius:30px;background:rgba(35,38,51,.82);backdrop-filter:blur(28px) saturate(1.4);-webkit-backdrop-filter:blur(28px) saturate(1.4);box-shadow:0 30px 80px -20px rgba(0,0,0,.75),inset 0 0 0 1px rgba(255,255,255,.14),inset 0 1px 0 rgba(255,255,255,.18);transform:translateX(calc(100% + 24px));opacity:0;pointer-events:none;transition:transform .6s cubic-bezier(.22,1,.36,1),opacity .4s}
#widgets-panel.open{transform:none;opacity:1;pointer-events:auto}
.wg2-top{display:flex;align-items:center;justify-content:space-between;padding:2px 4px 14px}
.wg2-top h2{font-size:17px;font-weight:600}
.wg2-top button{border:0;cursor:pointer;font-size:12.5px;font-weight:500;padding:7px 14px;border-radius:14px;background:rgba(255,255,255,.1);box-shadow:inset 0 0 0 1px rgba(255,255,255,.14);color:var(--text);transition:.2s;font:inherit}
.wg2-top button:hover{background:rgba(34,211,238,.3)}
.wg2-scroll{overflow-y:auto;min-height:0;margin:0 -6px;padding:0 6px 4px;scrollbar-width:none}
.wg2-scroll::-webkit-scrollbar{display:none}
.wg2-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:14px}
.w2{position:relative;border-radius:24px;padding:16px;overflow:hidden;min-height:156px;background:linear-gradient(160deg,rgba(255,255,255,.15),rgba(255,255,255,.06));box-shadow:inset 0 0 0 1px rgba(255,255,255,.14),inset 0 1px 0 rgba(255,255,255,.22),0 14px 30px -16px rgba(0,0,0,.8);transition:transform .4s cubic-bezier(.22,1,.36,1)}
.w2:hover{transform:translateY(-2px)}
.w2.m{grid-column:span 2}
.w2.l{grid-column:span 2;min-height:330px}
.wg2-lbl{font-size:11.5px;color:var(--muted);font-weight:500;display:flex;align-items:center;gap:6px}
.wg2-demo{color:var(--amber);font-weight:400}
.w2-x{position:absolute;top:8px;left:8px;width:24px;height:24px;border:0;border-radius:12px;cursor:pointer;display:none;place-items:center;font-size:16px;line-height:1;background:rgba(10,12,28,.85);box-shadow:inset 0 0 0 1px rgba(255,255,255,.14);color:#fff;z-index:2}
#widgets-panel.editing .w2-x{display:grid}
#widgets-panel.editing .w2{animation:wg2-jig .35s ease-in-out infinite alternate}
@keyframes wg2-jig{from{transform:rotate(-.6deg)}to{transform:rotate(.6deg)}}
.wg2-clock{display:grid;place-items:center;height:100%}
.wg2-clock svg{width:124px;height:124px}
.wg2-sun{position:absolute;right:-14px;top:-14px;width:84px;height:84px;border-radius:50%;background:radial-gradient(circle,#ffd9a8,#f59e0b 55%,transparent 72%);filter:blur(1px);opacity:.9}
.wg2-temp{font-size:42px;font-weight:300;letter-spacing:-1px;margin-top:6px}
.wg2-sub{font-size:12.5px;color:var(--muted);margin-top:2px}
.wg2-rings{display:flex;justify-content:space-around;margin-top:12px}
.wg2-ring{position:relative;width:76px;text-align:center}
.wg2-ring svg{width:76px;height:76px;transform:rotate(-90deg)}
.wg2-ring circle{fill:none;stroke-width:7;stroke-linecap:round}
.wg2-ring .wg2-bg{stroke:rgba(255,255,255,.12)}
.wg2-ring b{position:absolute;left:0;right:0;top:25px;font-size:15px;font-weight:600;font-variant-numeric:tabular-nums}
.wg2-ring span{display:block;margin-top:4px;font-size:11.5px;color:var(--muted)}
.wg2-note{font-size:11.5px;color:var(--muted);margin-top:12px;text-align:center}
.wg2-music{display:flex;gap:14px;align-items:center;margin-top:10px}
.wg2-art{flex:none;width:76px;height:76px;border-radius:18px;background:conic-gradient(from 210deg,#22d3ee,#67c2f0,#0ea5e9,#22d3ee);box-shadow:0 10px 24px -8px rgba(34,211,238,.6);display:grid;place-items:center}
.wg2-art i{width:26px;height:26px;border-radius:50%;background:rgba(8,10,26,.85)}
.wg2-music.playing .wg2-art{animation:wg2-spin 6s linear infinite}
@keyframes wg2-spin{to{transform:rotate(360deg)}}
.wg2-mt{min-width:0;flex:1}
.wg2-mt b{display:block;font-size:14.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wg2-mt span{font-size:12px;color:var(--muted)}
.wg2-ctrl{display:flex;align-items:center;gap:14px;margin-top:8px}
.wg2-ctrl button{border:0;background:none;cursor:pointer;display:grid;place-items:center;transition:transform .2s cubic-bezier(.22,1,.36,1);color:#fff;font-size:18px}
.wg2-ctrl button:hover{transform:scale(1.15)}
.wg2-ctrl .wg2-pp{font-size:24px}
.wg2-bar{height:5px;border-radius:3px;background:rgba(255,255,255,.14);margin-top:12px;overflow:hidden}
.wg2-bar i{display:block;height:100%;width:0;border-radius:3px;background:linear-gradient(90deg,#22d3ee,#67c2f0)}
.wg2-cal h3{font-size:19px;font-weight:600;margin:6px 0 12px}
.wg2-cal h3 span{color:var(--accent)}
.wg2-days{display:grid;grid-template-columns:repeat(7,1fr);row-gap:6px;text-align:center;font-size:12.5px}
.wg2-days .wg2-h{color:var(--muted);font-size:11px;font-weight:500;padding-bottom:4px}
.wg2-days .wg2-d{height:34px;display:grid;place-items:center;border-radius:50%;font-variant-numeric:tabular-nums;color:var(--text)}
.wg2-days .wg2-d.o{color:var(--muted)}
.wg2-days .wg2-d.t{background:linear-gradient(135deg,#22d3ee,#0ea5e9);font-weight:600;box-shadow:0 0 18px -2px rgba(34,211,238,.8)}
.wg2-tasks{list-style:none;padding:0;margin-top:10px;display:flex;flex-direction:column;gap:9px}
.wg2-tasks li{display:flex;align-items:center;gap:11px;font-size:13.5px;cursor:pointer;user-select:none}
.wg2-tasks i{flex:none;width:20px;height:20px;border-radius:50%;box-shadow:inset 0 0 0 1.8px var(--muted);display:grid;place-items:center;transition:.25s cubic-bezier(.22,1,.36,1)}
.wg2-tasks li.done i{background:linear-gradient(135deg,#22d3ee,#0ea5e9);box-shadow:none}
.wg2-tasks li.done i::after{content:'';width:5px;height:9px;border:solid #fff;border-width:0 2px 2px 0;transform:rotate(45deg) translate(-1px,-1px)}
.wg2-tasks li.done span{color:var(--muted);text-decoration:line-through}
.wg2-add-task{display:flex;gap:8px;margin-top:12px}
.wg2-add-task input{flex:1;min-width:0;height:34px;border:0;border-radius:10px;padding:0 10px;color:var(--text);font:inherit;font-size:13px;background:rgba(255,255,255,.07);box-shadow:inset 0 0 0 1px rgba(255,255,255,.12);outline:none}
.wg2-add-task input:focus{box-shadow:inset 0 0 0 1px rgba(34,211,238,.65)}
.wg2-add-task button{flex:none;width:34px;height:34px;border:0;border-radius:10px;cursor:pointer;background:rgba(34,211,238,.25);color:#fff;font-size:18px;line-height:1}
.wg2-add{margin-top:16px;padding-top:14px;border-top:1px solid rgba(255,255,255,.14)}
.wg2-add p{font-size:12px;color:var(--muted);margin-bottom:10px}
.wg2-add button{border:0;cursor:pointer;font-size:12.5px;padding:7px 13px;margin:0 8px 8px 0;border-radius:14px;background:rgba(255,255,255,.1);box-shadow:inset 0 0 0 1px rgba(255,255,255,.14);color:var(--text);transition:.2s;font:inherit}
.wg2-add button:hover{background:rgba(34,211,238,.32)}
.wg2-empty{grid-column:span 2;text-align:center;color:var(--muted);font-size:13px;padding:40px 10px}
@media (prefers-reduced-motion:reduce){#widgets-panel.editing .w2{animation:none!important}.wg2-music.playing .wg2-art{animation:none!important}}"""
rep(CSS,
    "@media (prefers-reduced-motion:reduce){#side-dock:not(.open) #side-dock-handle,#side-dock:not(.open) #side-dock-handle svg{animation:none!important}}",
    "@media (prefers-reduced-motion:reduce){#side-dock:not(.open) #side-dock-handle,#side-dock:not(.open) #side-dock-handle svg{animation:none!important}}" + WIDGETS_CSS)

print("widgets patch done")
