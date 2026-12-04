#!/usr/bin/env python3
"""Repair 14, part 1: shared real-number helpers + old widget ticker + System widget ring.
Patches js/app.js only. All replacements assert their anchor occurs exactly once.
"""
import io, sys

P = '/home/hatch/workspace/ciago-os-portfolio/js/app.js'
s = io.open(P, encoding='utf-8').read()

def rep(old, new, count=1):
    global s
    n = s.count(old)
    assert n == count, 'anchor count %d (want %d) for: %r' % (n, count, old[:90])
    s = s.replace(old, new)

# --- 1. Shared real-number helpers, right after fetchSysinfo ---
HELPERS = '''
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
const MTL={gaps:[], last:0, started:false};
function mtlFrame(now){
  if(MTL.last){ const gap=now-MTL.last; if(gap>0 && gap<5000){ MTL.gaps.push(gap); if(MTL.gaps.length>120) MTL.gaps.shift(); } }
  MTL.last=now;
  if(typeof requestAnimationFrame!=='undefined') MTL.raf=requestAnimationFrame(mtlFrame);
}
function mainThreadLoad(){
  if(typeof requestAnimationFrame==='undefined' || typeof performance==='undefined') return 0;
  if(!MTL.started){ MTL.started=true; MTL.raf=requestAnimationFrame(mtlFrame); return 0; }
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
  if(!(ms>=0)) return '\\u2014';
  const s=Math.floor(ms/1000);
  if(s<60) return s+'s';
  const m=Math.floor(s/60);
  if(m<60) return m+'m '+String(s%60).padStart(2,'0')+'s';
  const h=Math.floor(m/60);
  return h+'h '+String(m%60).padStart(2,'0')+'m';
}
function fmtBytes(bytes){
  if(!(bytes>=0)) return '\\u2014';
  if(bytes>=1073741824) return (bytes/1073741824).toFixed(1)+' GB';
  if(bytes>=1048576) return Math.round(bytes/1048576)+' MB';
  if(bytes>=1024) return Math.round(bytes/1024)+' KB';
  return bytes+' B';
}
function winStatus(id){
  const el=windows[id]; if(!el) return '\\u2014';
  if(el.style.display==='none') return 'Minimized';
  if(el.classList.contains('max')) return 'Maximized';
  if(typeof focusedWin!=='undefined' && focusedWin===id) return 'Focused';
  return 'Running';
}
function winSize(id){
  const el=windows[id]; if(!el) return '\\u2014';
  const w=el.offsetWidth, h=el.offsetHeight;
  return (w>0&&h>0)?(w+'\\u00d7'+h):'\\u2014';
}
'''
rep("  return SYSINFO;\n}\nlet WALL_LAST=Date.now();",
    "  return SYSINFO;\n}" + HELPERS + "let WALL_LAST=Date.now();")

# --- 2. Old Conky widget: honest labels (the #conky/#widgets rail is gone,
# but the code still runs when the elements exist, so its labels must be real) ---
rep("<p class=\"wg-note\">Simulated in-browser</p>';",
    "<p class=\"wg-note\">Main thread \\u2014 real</p>';")
rep("(performance.memory?'JS heap — real':'Simulated')",
    "(performance.memory?'JS heap \\u2014 real':'Not available in this browser')")

# --- 3. tickWidgets: real main-thread load + real heap, no random walk / sine ---
rep("let wgCpu=32;\n", "")
rep("""  wgCpu=Math.max(5,Math.min(92,wgCpu+(Math.random()-0.5)*18));
  let ram;
  if(performance.memory){ ram=Math.round(performance.memory.usedJSHeapSize/performance.memory.jsHeapSizeLimit*100); }
  else { ram=Math.max(20,Math.min(85,45+Math.round(Math.sin(Date.now()/9000)*15))); }
  const c=document.getElementById('ck-cpu'), cv=document.getElementById('ck-cpu-v');
  if(c) c.style.width=wgCpu+'%'; if(cv) cv.textContent=Math.round(wgCpu)+'%';
  const r=document.getElementById('ck-ram'), rv=document.getElementById('ck-ram-v');
  if(r) r.style.width=ram+'%'; if(rv) rv.textContent=ram+'%';""",
"""  const main=mainThreadLoad();
  const heap=jsHeapInfo();
  const c=document.getElementById('ck-cpu'), cv=document.getElementById('ck-cpu-v');
  if(c) c.style.width=main+'%'; if(cv) cv.textContent=main+'%';
  const r=document.getElementById('ck-ram'), rv=document.getElementById('ck-ram-v');
  if(r) r.style.width=(heap?heap.pct:0)+'%'; if(rv) rv.textContent=heap?heap.pct+'%':'\\u2014';""")

# --- 4. openWindow: stamp when each window was opened (for the Processes table) ---
rep("  const el=document.createElement('div'); el.className='window'; el.id='win-'+id;",
    "  const el=document.createElement('div'); el.className='window'; el.id='win-'+id; el._openedAt=Date.now();")

# --- 5. System widget: the CPU ring becomes a Main-thread ring ---
rep("({cpu:'CPU',mem:'Memory',bat:'Battery'})[id]",
    "({main:'Main thread',mem:'Memory',bat:'Battery'})[id]")
rep("wg2Ring('cpu','#22d3ee')", "wg2Ring('main','#22d3ee')")
rep("""  /* System rings — real values only. /api/os/sysinfo reports no CPU or memory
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
  if(note){ const h=(SYSINFO&&SYSINFO.health)||[]; const up=h.filter(x=>x.status==='up').length; note.textContent='Edge '+(SYSINFO&&SYSINFO.colo?SYSINFO.colo:'\\u2014')+' \\u00b7 '+(SYSINFO&&SYSINFO.country?SYSINFO.country:'\\u2014')+' \\u00b7 '+up+'/'+h.length+' services up'+(cpu==null?' \\u00b7 CPU % not reported by the edge':''); }""",
"""  /* System rings \\u2014 real values only. "Main thread" is this tab's own
     main-thread load (rAF gaps via mainThreadLoad), because a browser cannot
     see system CPU; Memory is the real JS heap share and Battery is
     navigator.getBattery. Where an API is missing the ring shows an em dash
     — never a made-up number. The edge line is the real sysinfo data. */
  const main=mainThreadLoad();
  const heap=jsHeapInfo();
  const mem=heap?heap.pct:null;
  const bat=wg2Battery?Math.round(wg2Battery.level*100):null;
  const setRing=(id,v)=>{ const r=document.getElementById('wg2-r-'+id), b=document.getElementById('wg2-v-'+id); if(r) r.style.strokeDashoffset=WG2_C*(1-(v==null?0:v)/100); if(b) b.textContent=v==null?'\\u2014':Math.round(v)+'%'; };
  setRing('main',main); setRing('mem',mem); setRing('bat',bat);
  const note=document.getElementById('wg2-sys-note');
  if(note){ const h=(SYSINFO&&SYSINFO.health)||[]; const up=h.filter(x=>x.status==='up').length; note.textContent='Edge '+(SYSINFO&&SYSINFO.colo?SYSINFO.colo:'\\u2014')+' \\u00b7 '+(SYSINFO&&SYSINFO.country?SYSINFO.country:'\\u2014')+' \\u00b7 '+up+'/'+h.length+' services up'; }""")

io.open(P, 'w', encoding='utf-8').write(s)
print('part 1 ok: helpers + tickWidgets + renderConky + openWindow stamp + widget ring')
