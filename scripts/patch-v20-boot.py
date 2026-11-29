#!/usr/bin/env python3
"""v20: Fedora-style boot — GRUB kernel menu, step-by-step log, GDM login
(profile Anuj Tiwari + Log In button, no password). Replaces the old
ASCII-art mode-picker lock screen as the first screen after boot.
Keeps the exact finishBoot / boot-enter / ciago_boot strings the tests needle.
"""
import pathlib
ROOT = pathlib.Path("/home/hatch/workspace/ciago-os-portfolio")

# ---------- index.html ----------
p = ROOT / "index.html"
s = p.read_text()

grub = '''<div id="grub" role="dialog" aria-label="Boot menu" style="display:none">
  <div class="grub-box">
    <div class="grub-title">Ciago OS</div>
    <ul id="grub-list">
      <li data-kernel="6.11.0-ciago" data-mode="normal" class="sel">Ciago OS 1.0</li>
      <li data-kernel="6.11.0-ciago" data-mode="recovery">Ciago OS 1.0 (recovery mode)</li>
      <li data-kernel="" data-mode="advanced">Advanced options for Ciago OS</li>
    </ul>
    <ul id="grub-sub" style="display:none">
      <li data-kernel="6.11.0-ciago" data-mode="normal" class="sel">Ciago OS 1.0, with Linux 6.11.0-ciago</li>
      <li data-kernel="6.10.0-ciago" data-mode="normal">Ciago OS 1.0, with Linux 6.10.0-ciago (fallback)</li>
    </ul>
    <div class="grub-foot">Use the &uarr; and &darr; keys to select which entry is highlighted.<br>Press Enter to boot the selected OS. The highlighted entry will boot automatically in <span id="grub-count">5</span>s.</div>
  </div>
</div>

'''
assert '<div id="boot"' in s
if '<div id="grub"' not in s:
    s = s.replace('<div id="boot"', grub + '<div id="boot"', 1)

if '<div id="lock" role="dialog" aria-label="Lock screen"' in s:
    new_lock = '''<div id="lock" role="dialog" aria-label="Login screen" style="display:none">
  <div id="login-clock">--:--</div>
  <div id="login-date"></div>
  <div id="login-user"><img src="icons/adwaita/avatar-default.svg" alt="Anuj Tiwari"><span>Anuj Tiwari</span></div>
  <p class="muted">Software Engineer &middot; Bangalore &middot; Founder, Ciago Technologies</p>
  <button class="btn" id="lock-recruiter">Log In</button>
  <button class="btn ghost" id="lock-hacker">Hacker Mode &mdash; terminal first</button>
  <p id="lock-greet" class="muted" style="margin-top:14px"></p>
  <p class="muted">No password needed.</p>
</div>

'''
    old_lock_start = s.index('<div id="lock" role="dialog" aria-label="Lock screen"')
    desk_idx = s.index('<div id="desktop">')
    s = s[:old_lock_start] + new_lock + s[desk_idx:]
if 'js/app.js?v=19' in s:
    s = s.replace('js/app.js?v=19', 'js/app.js?v=20')
p.write_text(s)
print("index.html OK")

# ---------- js/app.js ----------
p = ROOT / "js/app.js"
s = p.read_text()
start = s.index('/* boot */')
# End BEFORE enterOS: enterOS and the lock-button wiring after it must stay.
end = s.index('function enterOS(m){')

new_boot = r'''/* boot — GRUB kernel menu, then step-by-step log, then GDM-style login */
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
document.addEventListener('keydown', function bootSkip(e){ if(!bootDone && $('#grub').style.display==='none' && (e.key==='Enter'||e.key===' '||e.key==='Escape')){ finishBoot(); } }, {once:false});
$('#boot-enter').onclick = showLock;
/* GRUB menu */
let grubSel=0, grubCount=5, grubTimer=null, grubMenu='main';
function grubVisibleItems(){ return [...document.querySelectorAll(grubMenu==='main' ? '#grub-list li' : '#grub-sub li')]; }
function grubPaint(){
  document.querySelectorAll('#grub-list li, #grub-sub li').forEach(li=>li.classList.remove('sel'));
  const items=grubVisibleItems(); if(items[grubSel]) items[grubSel].classList.add('sel');
  const c=$('#grub-count'); if(c) c.textContent=grubCount;
}
function grubStopCountdown(){ if(grubTimer){ clearInterval(grubTimer); grubTimer=null; } const c=$('#grub-count'); if(c) c.textContent='—'; }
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
if(sessionStorage.getItem('ciago_boot')==='1'){ bootLines=makeBootLines(bootKernel, bootMode); bi=bootLines.length; $('#boot-log').textContent=bootLines.join('\n')+'\n'; finishBoot(); }
else { sessionStorage.setItem('ciago_boot','1'); showGrub(); }
function showLock(){ $('#boot').style.display='none'; const l=$('#lock'); l.style.display='flex';
  const now=new Date();
  const lc=$('#login-clock'); if(lc) lc.textContent=now.toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hour12:false});
  const ld=$('#login-date'); if(ld) ld.textContent=now.toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',weekday:'long',day:'numeric',month:'long',year:'numeric'});
  $('#lock-greet').textContent = visits>1 ? 'Welcome back — visit #'+visits+'. Your windows, theme and hacker progress were saved on this device.' : 'First visit on this device. Your theme and progress will be saved locally.';
}
'''
s = s[:start] + new_boot + s[end:]
# recovery mode: toast + minimal services on login
old_rec = "  if(m==='hacker'){ openTerminal(); toast('Hacker Mode — terminal first. Try: ls -a ~'); }"
assert old_rec in s
s = s.replace(old_rec, "  if(bootMode==='recovery'){ setConky(false); toast('Recovery mode — minimal services (Conky off)'); }\n" + old_rec, 1)
p.write_text(s)
print("js/app.js OK")

# ---------- css/styles.css ----------
p = ROOT / "css/styles.css"
s = p.read_text()
add = '''
/* v20 — GRUB boot menu + GDM login */
#grub{position:fixed;inset:0;z-index:10000;background:#000;display:flex;align-items:flex-start;justify-content:center;padding:12vh 24px 24px;font-family:var(--mono);color:#e8e8e8}
.grub-box{width:min(640px,92vw)}
.grub-title{font-size:20px;font-weight:700;margin-bottom:18px;color:#fff}
#grub-list,#grub-sub{list-style:none;margin:0;padding:0}
#grub-list li,#grub-sub li{padding:6px 12px;cursor:pointer;border-radius:2px}
#grub-list li.sel,#grub-sub li.sel{background:#3584e4;color:#fff}
.grub-foot{margin-top:22px;font-size:13px;color:#9a9a9a;line-height:1.6}
#lock{background:rgba(8,8,10,.55);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);color:#fff}
#login-clock{font-size:64px;font-weight:300;line-height:1.05}
#login-date{font-size:16px;color:#cfcfcf;margin:6px 0 28px}
#login-user{display:flex;flex-direction:column;align-items:center;gap:12px;font-size:22px;font-weight:600}
#login-user img{width:96px;height:96px;border-radius:50%;background:#2a2a2f}
#lock .btn{margin-top:18px}
'''
assert '#grub{' not in s
s = s.rstrip() + '\n' + add
p.write_text(s)
print("css/styles.css OK")
print("V20 PATCH DONE")
