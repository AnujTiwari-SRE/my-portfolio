#!/usr/bin/env python3
"""Repair 24 (2026-12-04): Dynamic Island upgrade.
Source of truth: ~/workspace/user/files/Ciago_OS___Dynamic_Island__1.html
(the SECOND demo file, "this one as it has music also"). The demo's LAYOUT
and interactions are ported; the colours stay OUR Ciago Aero
(#22d3ee / linear-gradient(90deg,#22d3ee,#8b5cf6) / dark glass #232633).
The demo palette (#00f0ff, #b46bff, rgba(10,8,22,...)) appears NOWHERE in
the island code. Everything is wired to REAL data/functions:
  music  - shared synth engine (MUSIC_TRACKS) + Repair 18 iTunes previews
  timer  - real 25:00 focus timer, keeps counting while the island is closed
  sys    - real main-thread load / JS heap / network latency only (never random)
  chg    - real Battery API (getBatteryInfo), appears while charging
  notif  - latest real notification from NOTIFS; Dismiss clears it, View opens
           the Action Center; the island pulses when one arrives
  search - the real Ctrl+K spotlight list (spotlightGroups), Enter launches
The call ("Recruiter / Jio HR") and download ("ciago-os-build.zip") panes
are DROPPED entirely — no calls or downloads exist on this site, so they
would be fake. Default live activities: ["music","sys"]. Dots +
ArrowLeft/Right switch, Escape / click-outside closes, pulse on new activity.
One intentional test change: the Repair 17 assertion that clicking the island
opens the Music app is replaced — click now expands/collapses the island
(the Music app stays one tap away via the music pane's "Music app" button).
"""
import subprocess

def read(p):
    with open(p, encoding='utf-8') as f:
        return f.read()

def write(p, s):
    with open(p, 'w', encoding='utf-8') as f:
        f.write(s)

NEW_ISLAND_HTML = r'''    <div id="dyn-island" role="status" aria-live="polite" title="Dynamic Island — click to expand" data-act="music"><div class="di-pill"><span class="di-glyph" id="di-glyph" aria-hidden="true"></span><svg class="di-note" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z"/></svg><span class="di-eq" aria-hidden="true"><i></i><i></i><i></i></span><span class="di-meta"><b id="di-track">Boot Sequence</b><span id="di-state">Not playing</span></span><span id="di-r" aria-hidden="true"></span><button id="di-play" aria-label="Play">▶</button></div><div class="di-body"><div class="di-pane" id="di-pane-music"><div class="di-row"><div class="di-art"></div><div><div class="di-ttl" id="di-mu-name">Boot Sequence</div><div class="di-sub" id="di-mu-sub">Ciago OS · square · 132 BPM</div></div></div><div class="di-prog"><b id="di-mu-prog"></b></div><div class="di-ctl"><button class="di-c" data-di-act="mu-prev" aria-label="Previous track">⏮</button><button class="di-c di-go" data-di-act="mu-play" id="di-mu-play" aria-label="Play or pause">▶</button><button class="di-c" data-di-act="mu-next" aria-label="Next track">⏭</button><button class="di-c" data-di-act="mu-open">Music app</button></div></div><div class="di-pane" id="di-pane-timer"><div class="di-big" id="di-tm">25:00</div><div class="di-sub" style="text-align:center">Focus session</div><div class="di-ctl"><button class="di-c di-go" data-di-act="tm-start" id="di-tm-start">Start</button><button class="di-c" data-di-act="tm-reset">Reset</button></div></div><div class="di-pane" id="di-pane-sys"><div class="di-stat"><div><span>Main thread</span><span id="di-sys-v1">—</span></div><div class="di-bar"><b id="di-sys-b1"></b></div></div><div class="di-stat"><div><span>JS heap</span><span id="di-sys-v2">—</span></div><div class="di-bar"><b id="di-sys-b2"></b></div></div><div class="di-stat"><div><span>Network latency</span><span id="di-sys-v3">—</span></div><div class="di-bar"><b id="di-sys-b3"></b></div></div><p class="di-note-line" id="di-sys-note" hidden>JS heap needs Chrome or Edge — missing APIs show —.</p></div><div class="di-pane" id="di-pane-chg"><div class="di-big" style="color:#3dff9a" id="di-chg-pct">—</div><div class="di-sub" style="text-align:center" id="di-chg-sub">Battery info not available in this browser</div></div><div class="di-pane" id="di-pane-notif"><div class="di-ttl" id="di-nt-app">Ciago OS</div><div class="di-sub" id="di-nt-body" style="margin:4px 0 0">No new notifications</div><div class="di-ctl"><button class="di-c" data-di-act="nt-dismiss">Dismiss</button><button class="di-c di-go" data-di-act="nt-view">View</button></div></div><div class="di-pane" id="di-pane-search"><input id="di-q" placeholder="Search apps, files, commands…" autocomplete="off" aria-label="Search apps, files, commands"><div id="di-res"></div></div></div><div class="di-dots" id="di-dots"></div></div>'''

NEW_ISLAND_CSS = r'''#dyn-island{position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:9400;display:block;overflow:hidden;min-width:280px;max-width:92vw;height:40px;background:#000;border-radius:999px;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.5);cursor:pointer;user-select:none;transition:width .5s cubic-bezier(.2,1.2,.3,1),height .5s cubic-bezier(.2,1.2,.3,1),border-radius .5s}
#dyn-island::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;background:conic-gradient(from var(--a,0deg),rgba(255,255,255,.1) 0 60%,#22d3ee 82%,#8b5cf6 94%,rgba(255,255,255,.1));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;animation:di-spin 5s linear infinite;pointer-events:none;z-index:2}
@property --a{syntax:"<angle>";initial-value:0deg;inherits:false}
@keyframes di-spin{to{--a:360deg}}
#dyn-island.open{width:430px;max-width:94vw;border-radius:32px;cursor:default}
#dyn-island.pulse{animation:di-pop .5s}
@keyframes di-pop{40%{transform:translateX(-50%) scale(1.07)}}
#dyn-island .di-pill{position:absolute;left:0;right:0;top:0;height:40px;display:flex;align-items:center;gap:10px;padding:0 8px 0 14px}
#dyn-island .di-glyph{display:none;width:18px;height:18px;flex:none;font-size:15px;line-height:18px;text-align:center}
#dyn-island .di-note{width:18px;height:18px;flex:none}
#dyn-island .di-eq{display:none;align-items:flex-end;gap:2px;height:16px;flex:none}
#dyn-island .di-eq i{width:3px;background:#22d3ee;border-radius:2px;transform-origin:bottom;animation:di-eq .9s ease-in-out infinite}
#dyn-island .di-eq i:nth-child(1){height:8px}
#dyn-island .di-eq i:nth-child(2){height:14px;animation-delay:.15s}
#dyn-island .di-eq i:nth-child(3){height:10px;animation-delay:.3s}
#dyn-island.playing .di-note{display:none}
#dyn-island.playing .di-eq{display:flex}
#dyn-island:not([data-act="music"]) .di-glyph{display:block}
#dyn-island:not([data-act="music"]) .di-note{display:none}
#dyn-island:not([data-act="music"]) .di-eq{display:none}
#dyn-island:not([data-act="music"]) #di-play{display:none}
#dyn-island .di-meta{display:flex;flex-direction:column;min-width:0;line-height:1.15}
#dyn-island .di-meta b{font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#dyn-island .di-meta span{font-size:11px;color:rgba(255,255,255,.6)}
#dyn-island #di-r{display:none;font-size:12px;font-weight:700;color:#22d3ee;font-variant-numeric:tabular-nums;flex:none}
#dyn-island:not([data-act="music"]) #di-r{display:block}
#dyn-island #di-play{flex:none;width:26px;height:26px;border-radius:50%;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:11px;cursor:pointer;display:flex;align-items:center;justify-content:center}
#dyn-island #di-play:hover{background:rgba(255,255,255,.26)}
@keyframes di-eq{0%,100%{transform:scaleY(.4)}50%{transform:scaleY(1)}}
#dyn-island .di-body{position:absolute;left:0;right:0;top:40px;padding:4px 18px 16px;opacity:0;pointer-events:none;transition:opacity .25s}
#dyn-island.open .di-body{opacity:1;pointer-events:auto;transition-delay:.2s}
#dyn-island .di-pane{display:none}
#dyn-island .di-pane.on{display:block}
#dyn-island .di-dots{display:none;justify-content:center;gap:6px;position:absolute;left:0;right:0;bottom:7px;z-index:3}
#dyn-island.open .di-dots{display:flex}
#dyn-island .di-dots b{width:6px;height:6px;border-radius:3px;background:rgba(255,255,255,.25);cursor:pointer;transition:.3s}
#dyn-island .di-dots b.on{width:18px;background:linear-gradient(90deg,#22d3ee,#8b5cf6)}
#dyn-island .di-row{display:flex;align-items:center;gap:14px}
#dyn-island .di-art{width:64px;height:64px;border-radius:16px;background:conic-gradient(from 200deg,#22d3ee,#8b5cf6,#22d3ee);box-shadow:0 0 24px rgba(139,92,246,.5);flex:none}
#dyn-island.playing .di-art{animation:di-rot 6s linear infinite}
@keyframes di-rot{to{transform:rotate(360deg)}}
#dyn-island .di-ttl{font-weight:700;font-size:15px}
#dyn-island .di-sub{color:rgba(255,255,255,.6);font-size:12px;margin-top:2px}
#dyn-island .di-prog{height:5px;border-radius:3px;background:rgba(255,255,255,.12);margin:14px 0 4px;overflow:hidden}
#dyn-island .di-prog b{display:block;height:100%;width:0;background:linear-gradient(90deg,#22d3ee,#8b5cf6)}
#dyn-island .di-ctl{display:flex;justify-content:center;gap:12px;margin-top:8px}
#dyn-island button.di-c{min-width:44px;height:44px;padding:0 14px;border-radius:22px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.07);color:#fff;font:600 13px inherit;font-family:inherit;cursor:pointer;transition:.15s}
#dyn-island button.di-c:hover{background:rgba(34,211,238,.18);transform:translateY(-2px)}
#dyn-island button.di-go{background:linear-gradient(135deg,#22d3ee,#8b5cf6);color:#06101a;border:0}
#dyn-island .di-big{font-size:34px;font-weight:800;text-align:center;font-variant-numeric:tabular-nums;letter-spacing:1px;margin:6px 0 2px}
#dyn-island .di-stat{margin-bottom:10px;font-size:12px}
#dyn-island .di-stat div{display:flex;justify-content:space-between;color:rgba(255,255,255,.6);margin-bottom:4px}
#dyn-island .di-bar{height:6px;border-radius:3px;background:rgba(255,255,255,.1);overflow:hidden}
#dyn-island .di-bar b{display:block;height:100%;border-radius:3px;background:linear-gradient(90deg,#22d3ee,#8b5cf6);transition:width .6s}
#dyn-island #di-q{width:100%;padding:11px 14px;border-radius:14px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.07);color:#fff;font:14px inherit;font-family:inherit;outline:none}
#dyn-island #di-q:focus{border-color:#22d3ee;box-shadow:0 0 0 3px rgba(34,211,238,.15)}
#dyn-island #di-res{margin-top:8px;display:grid;gap:4px}
#dyn-island #di-res button{display:flex;gap:10px;align-items:center;text-align:left;padding:8px 10px;border-radius:12px;border:0;background:transparent;color:#fff;font:13px inherit;font-family:inherit;cursor:pointer}
#dyn-island #di-res button:hover,#dyn-island #di-res button.sel{background:rgba(34,211,238,.14)}
#dyn-island .di-note-line{font-size:11px;color:rgba(255,255,255,.6);margin-top:2px}
@media (max-width:1199px){ #dyn-island{min-width:240px;height:36px;top:9px} #toasts{top:60px} }
@media (max-width:479px){ #dyn-island{min-width:0;width:min(220px,72vw);height:32px;top:8px;gap:8px;padding:0 6px 0 12px} #dyn-island .di-meta b{font-size:12px} #toasts{top:56px} }'''

NEW_ISLAND_JS = r'''/* Repair 24 — Dynamic Island upgrade (user, 2026-12-04 13:42/13:44 IST): the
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
let previewAudio=null, previewTrack=null, previewIv=null;
const ISL_ACT={
  music:{i:'\u266a', t:()=>'Music', h:190},
  timer:{i:'\u23f1', t:()=>'Focus timer', s:()=>ISL_TIMER.run?'Running':'Ready', r:()=>islFmtTime(ISL_TIMER.left), h:170},
  sys:{i:'\u25c9', t:()=>'System', s:()=>'Main thread \u00b7 heap \u00b7 latency', r:()=>'', h:170},
  chg:{i:'\u26a1', t:()=>'Charging', s:()=>ISL_BATT.charging?'Power connected':'On battery', r:()=>ISL_BATT.level==null?'\u2014':Math.round(ISL_BATT.level*100)+'%', h:120},
  notif:{i:'\u2709', t:()=>'New notification', s:()=>NOTIFS.length?(NOTIF_APP[NOTIFS[0].category]||'Ciago OS'):'No notifications', r:()=>NOTIFS.length?'1':'', h:150},
  search:{i:'\u2315', t:()=>'Search', s:()=>'Apps, files, commands', r:()=>'', h:300}
};
let ISL_CUR='music', ISL_LIVE=['music','sys'], ISL_OPEN=false, ISL_HIDE_T=null, ISL_TICK=null;
const ISL_TIMER={left:1500, run:false};
const ISL_BATT={level:null, charging:false, api:false};
let ISL_SEARCH_SEL=0, ISL_SEARCH_ITEMS=[];
function islFmtTime(s){ return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0'); }
function islClosedH(){ if(window.matchMedia('(max-width:479px)').matches) return 32; if(window.matchMedia('(max-width:1199px)').matches) return 36; return 40; }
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
function islOpen(){
  const isl=document.getElementById('dyn-island'); if(!isl) return;
  isl.style.height=(islClosedH()+ISL_ACT[ISL_CUR].h)+'px';
  isl.classList.add('open'); ISL_OPEN=true;
  islTickStart();
  paintIsland();
  if(ISL_CUR==='search'){ const q=document.getElementById('di-q'); if(q){ q.value=''; islSearchFill(''); setTimeout(()=>q.focus(),350); } }
}
function islSetHeight(){
  const isl=document.getElementById('dyn-island'); if(!isl||!ISL_OPEN) return;
  isl.style.height=(islClosedH()+ISL_ACT[ISL_CUR].h)+'px';
}
function islClose(){
  if(!ISL_OPEN) return;
  const isl=document.getElementById('dyn-island');
  if(isl){ isl.classList.remove('open'); isl.style.height=''; }
  ISL_OPEN=false;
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
  let frac=0;
  if(previewTrack){
    nm.textContent=previewTrack.trackName;
    if(sb) sb.textContent=previewTrack.artistName+' \u00b7 30-sec preview';
    frac=previewAudio&&previewAudio.duration?previewAudio.currentTime/previewAudio.duration:0;
  } else {
    const tr=MUSIC_TRACKS[musicTrack];
    nm.textContent=tr.name;
    if(sb) sb.textContent='Ciago OS \u00b7 '+tr.wave+' \u00b7 '+tr.bpm+' BPM';
    const total=musicTotalBeats(musicTrack)*60/tr.bpm*1000;
    frac=total>0?Math.min(1,(musicElapsed+(musicPlaying()?Date.now()-musicNoteStart:0))/total):0;
  }
  if(pg) pg.style.width=Math.round(frac*100)+'%';
  const playing=(previewAudio && !previewAudio.paused && previewTrack)||musicPlaying();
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
  if(a==='mu-play'){ if(previewAudio && !previewAudio.paused){ previewAudio.pause(); paintIsland(); } else if(previewTrack){ previewPlay(previewTrack); } else if(musicPlaying()) musicStop(); else musicStart(); }
  else if(a==='mu-prev'){ musicStop(); musicIdx=0; musicElapsed=0; musicTrack=(musicTrack+MUSIC_TRACKS.length-1)%MUSIC_TRACKS.length; musicStart(); }
  else if(a==='mu-next'){ musicStop(); musicIdx=0; musicElapsed=0; musicTrack=(musicTrack+1)%MUSIC_TRACKS.length; musicStart(); }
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
  const pvPlaying=previewAudio && !previewAudio.paused && previewTrack;
  const playing=pvPlaying || musicPlaying();
  isl.classList.toggle('playing', playing);
  isl.dataset.act=ISL_CUR;
  const ch=islClosedH();
  const pill=isl.querySelector('.di-pill'); if(pill && pill.style.height!==ch+'px') pill.style.height=ch+'px';
  const body=isl.querySelector('.di-body'); if(body && body.style.top!==ch+'px') body.style.top=ch+'px';
  const gl=document.getElementById('di-glyph'); if(gl) gl.textContent=ISL_ACT[ISL_CUR].i;
  const nm=document.getElementById('di-track');
  const st=document.getElementById('di-state');
  if(ISL_CUR==='music'){
    if(previewTrack){
      if(nm) nm.textContent=previewTrack.trackName;
      if(st) st.textContent=(pvPlaying?'Playing · ':'Not playing · ')+previewTrack.artistName;
    } else {
      const tr=MUSIC_TRACKS[musicTrack];
      if(nm) nm.textContent=tr.name;
      if(st) st.textContent=playing?'Playing':'Not playing';
    }
  } else {
    const a=ISL_ACT[ISL_CUR];
    if(nm) nm.textContent=a.t();
    if(st) st.textContent=a.s();
  }
  const rv=document.getElementById('di-r'); if(rv) rv.textContent=ISL_ACT[ISL_CUR].r();
  const btn=document.getElementById('di-play'); if(btn){ btn.textContent=playing?'⏸':'▶'; btn.setAttribute('aria-label', playing?'Pause':'Play'); }
  islPaintPane();
}
(function wireIsland(){
  const isl=document.getElementById('dyn-island'); if(!isl) return;
  const btn=document.getElementById('di-play');
  if(btn) btn.addEventListener('click',e=>{ e.stopPropagation(); if(previewAudio && !previewAudio.paused){ previewAudio.pause(); paintIsland(); } else if(previewTrack){ previewPlay(previewTrack); } else if(musicPlaying()) musicStop(); else musicStart(); });
  isl.addEventListener('click',e=>{
    const act=e.target.closest('[data-di-act]');
    if(act){ islDoAction(act.dataset.diAct); return; }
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
'''

NEW_ESC = r'''  if(e.key==='Escape'){ $('#search-overlay').classList.remove('on'); hideCcPanel(); hideAppGrid(); hideNotifBar(); closeQuickLook(); closeOverview(); hideWidgets(); islClose(); }
  if(ISL_OPEN && (e.key==='ArrowRight'||e.key==='ArrowLeft') && !(e.target && (e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA'||e.target.isContentEditable))){ const i=ISL_LIVE.indexOf(ISL_CUR); islSwitch(ISL_LIVE[(i+(e.key==='ArrowRight'?1:ISL_LIVE.length-1))%ISL_LIVE.length]); }'''

TESTS24 = r'''
  // ------------------------------------------------ Repair round 24 (2026-12-04)
  describe('Repair round 24: Dynamic Island upgrade — demo layout, our colours, real data', ()=>{
    test('the island expands with one pane per live activity (music, timer, sys, chg, notif, search)', ()=>{
      const html = read('index.html');
      ['music','timer','sys','chg','notif','search'].forEach(k=>assert.ok(html.includes('id="di-pane-'+k+'"'), 'the island has a '+k+' pane'));
      assert.ok(html.includes('id="di-dots"'), 'the island has dot indicators to switch activities');
      assert.ok(html.includes('id="di-q"'), 'the island has a search input');
      assert.ok(html.includes('id="di-res"'), 'the island has a search results list');
      assert.ok(html.includes('id="di-glyph"'), 'the pill shows an activity icon for non-music activities');
      assert.ok(html.includes('id="di-r"'), 'the pill shows a right-hand value for non-music activities');
      assert.ok(html.includes('data-act="music"'), 'the pill starts on the music activity');
      assert.ok(html.includes('data-di-act="mu-play"'), 'the music pane has a play/pause button');
      assert.ok(html.includes('data-di-act="mu-open"'), 'the music pane keeps an Open Music app button');
      assert.ok(html.includes('data-di-act="tm-start"'), 'the timer pane has a Start/Pause button');
      assert.ok(html.includes('data-di-act="nt-dismiss"'), 'the notif pane has a Dismiss button');
      assert.ok(html.includes('data-di-act="nt-view"'), 'the notif pane has a View button');
      assert.ok(!html.includes('di-pane-call'), 'no call pane — there are no calls on this site');
      assert.ok(!html.includes('di-pane-dl'), 'no download pane — there are no downloads on this site');
    });
    test('the island CSS is our Aero palette, never the demo palette', ()=>{
      const css = read('css/styles.css');
      const islCss = css.slice(css.indexOf('/* Repair 17'), css.indexOf('/* Repair 18'));
      assert.ok(!islCss.includes('#00f0ff'), 'the demo cyan is nowhere in the island CSS');
      assert.ok(!islCss.includes('#b46bff'), 'the demo violet is nowhere in the island CSS');
      assert.ok(!islCss.includes('rgba(10,8,22'), 'the demo glass is nowhere in the island CSS');
      assert.ok(islCss.includes('linear-gradient(90deg,#22d3ee,#8b5cf6)'), 'the island dots/bars use our cyan-to-violet gradient');
      assert.ok(islCss.includes('#dyn-island.open{width:430px;max-width:94vw;'), 'the expanded island is 430px wide (94vw on phones)');
      assert.ok(islCss.includes('@keyframes di-pop{40%{transform:translateX(-50%) scale(1.07)}}'), 'the pulse keeps the island centred while it pops');
      assert.ok(islCss.includes('#dyn-island .di-pane.on{display:block}'), 'panes show one at a time');
    });
    test('the island logic is real data only — no fake call/download, no random numbers', ()=>{
      const js = read('js/app.js');
      const islJs = js.slice(js.indexOf('/* Repair 17'), js.indexOf('/* Repair 18'));
      assert.ok(!islJs.includes('Recruiter'), 'no fake recruiter call anywhere in the island code');
      assert.ok(!islJs.includes('Jio HR'), 'no fake Jio HR call anywhere in the island code');
      assert.ok(!islJs.includes('ciago-os-build.zip'), 'no fake download anywhere in the island code');
      assert.ok(!islJs.includes('Math.random'), 'no random numbers anywhere in the island code');
      assert.ok(!islJs.includes('#00f0ff'), 'the demo cyan is nowhere in the island code');
      assert.ok(!islJs.includes('#b46bff'), 'the demo violet is nowhere in the island code');
      assert.ok(islJs.includes("ISL_LIVE=['music','sys']"), 'the default live activities are music + sys');
      assert.ok(islJs.includes('mainThreadLoad()'), 'the sys pane reads the real main-thread load');
      assert.ok(islJs.includes('jsHeapInfo()'), 'the sys pane reads the real JS heap');
      assert.ok(islJs.includes('measureLatency()'), 'the sys pane reads the real network latency');
      assert.ok(islJs.includes('getBatteryInfo()'), 'the chg pane reads the real Battery API');
      assert.ok(islJs.includes('chargingchange'), 'the charging activity appears on the real charging event');
      assert.ok(islJs.includes('spotlightGroups('), 'the island search reuses the real Ctrl+K spotlight list');
    });
    test('the island expands/collapses, switches activities, and keeps the timer counting', ()=>{
      const js = read('js/app.js');
      assert.ok(js.includes('function islShow(k, opts){'), 'islShow opens an activity');
      assert.ok(js.includes('function islDrop(k){'), 'islDrop removes an activity');
      assert.ok(js.includes('function islOpen(){'), 'islOpen expands the island');
      assert.ok(js.includes('function islClose(){'), 'islClose collapses the island');
      assert.ok(js.includes('function islPulse(){'), 'islPulse pops the island on a new activity');
      assert.ok(js.includes('function islSetHeight(){'), 'the island height follows the current pane');
      assert.ok(js.includes("if(isl.classList.contains('open')) islClose(); else islOpen();"), 'clicking the island toggles expand/collapse');
      assert.ok(js.includes("if(ISL_OPEN && !isl.contains(e.target)) islClose();"), 'clicking outside closes the island');
      assert.ok(js.includes("e.key==='ArrowRight'||e.key==='ArrowLeft'"), 'ArrowLeft/Right switch activities while open');
      assert.ok(js.includes('hideWidgets(); islClose(); }'), 'Escape closes the island');
      assert.ok(js.includes('const ISL_TIMER={left:1500, run:false};'), 'the focus timer starts at 25:00');
      assert.ok(js.includes("toast('Focus timer done')"), 'the timer toasts when it finishes');
      assert.ok(js.includes('NOTIFS[0]'), 'the notif pane shows the latest real notification');
      assert.ok(js.includes('islNewNotif();'), 'a new notification reaches the island');
    });
  });
'''

# ---------------- index.html ----------------
html = read('index.html')
marker = '<div id="dyn-island"'
assert html.count(marker) == 1, 'island markup marker count != 1'
i = html.rindex('\n', 0, html.index(marker)) + 1
j = html.index('\n', i)
html = html[:i] + NEW_ISLAND_HTML + html[j:]
write('index.html', html)
print('patched index.html')

# ---------------- css/styles.css ----------------
css = read('css/styles.css')
old_comment = '   notification popups sit just below it, so the two never overlap. */'
assert css.count(old_comment) == 1, 'island CSS comment count != 1'
css = css.replace(old_comment, '   notification popups sit just below it, so the two never overlap.\n   Repair 24 — the island expands (demo layout, our colours): click to open\n   panes for music / timer / sys / charging / notification / search, dots +\n   ArrowLeft/Right to switch, Escape / click-outside to close, pulse on a\n   new activity. The call + download panes are dropped (fake). */', 1)
start = css.index('#dyn-island{position:fixed;')
assert css.count('#dyn-island{position:fixed;') == 1, 'island CSS rule count != 1'
end_marker = '#toasts{top:56px} }'
end = css.index(end_marker) + len(end_marker)
css = css[:start] + NEW_ISLAND_CSS + css[end:]
write('css/styles.css', css)
print('patched css/styles.css')

# ---------------- js/app.js ----------------
js = read('js/app.js')
old_notify = '  NOTIFS.unshift(n); NOTIFS=NOTIFS.slice(0,20); saveNotifs();'
assert js.count(old_notify) == 1, 'notify hook anchor count != 1'
js = js.replace(old_notify, old_notify + '\n  islNewNotif();', 1)
old_esc = "  if(e.key==='Escape'){ $('#search-overlay').classList.remove('on'); hideCcPanel(); hideAppGrid(); hideNotifBar(); closeQuickLook(); closeOverview(); hideWidgets(); }"
assert js.count(old_esc) == 1, 'Escape keydown anchor count != 1'
js = js.replace(old_esc, NEW_ESC, 1)
s0 = js.index('let previewAudio=null, previewTrack=null, previewIv=null;')
assert js.count('let previewAudio=null, previewTrack=null, previewIv=null;') == 1, 'previewAudio decl count != 1'
s1 = js.index('function musicStart(){')
assert js.count('function musicStart(){') == 1, 'musicStart count != 1'
js = js[:s0] + NEW_ISLAND_JS + '\n' + js[s1:]
write('js/app.js', js)
print('patched js/app.js')

# ---------------- tests/test.js ----------------
t = read('tests/test.js')
old_title = "  test('the island follows the shared music engine and opens the Music app', ()=>{"
assert t.count(old_title) == 1, 'Repair 17 test title count != 1'
t = t.replace(old_title, "  test('the island follows the shared music engine (click now expands it — Repair 24)', ()=>{", 1)
old_assert = r'''    assert.ok(js.includes("isl.addEventListener('click',()=>{ openMusic(); });"), 'clicking the island opens the Music app');'''
assert t.count(old_assert) == 1, 'Repair 17 click assertion count != 1'
t = t.replace(old_assert, r'''    assert.ok(js.includes("if(isl.classList.contains('open')) islClose(); else islOpen();"), 'clicking the island expands it; clicking the open pill collapses it (Repair 24)');''', 1)
# Second intentional test update (same category): the Repair 14c test asserts
# the exact Escape line ending in "hideWidgets(); }". Escape now also closes
# the island, so the line ends "hideWidgets(); islClose(); }".
old_esc_test = r'''    assert.ok(js.includes("if(e.key==='Escape'){ $('#search-overlay').classList.remove('on'); hideCcPanel(); hideAppGrid(); hideNotifBar(); closeQuickLook(); closeOverview(); hideWidgets(); }"), 'Escape still calls hideWidgets()');'''
assert t.count(old_esc_test) == 1, 'Repair 14c Escape assertion count != 1'
t = t.replace(old_esc_test, r'''    assert.ok(js.includes("if(e.key==='Escape'){ $('#search-overlay').classList.remove('on'); hideCcPanel(); hideAppGrid(); hideNotifBar(); closeQuickLook(); closeOverview(); hideWidgets(); islClose(); }"), 'Escape still calls hideWidgets() (and now also closes the island — Repair 24)');''', 1)
# Third intentional test update (same category): the "Tray click toggles the
# panel" test lists the exact Escape line as one of its wiring needles.
old_tray_needle = r'''"if(e.key==='Escape'){ $('#search-overlay').classList.remove('on'); hideCcPanel(); hideAppGrid(); hideNotifBar(); closeQuickLook(); closeOverview(); hideWidgets(); }"'''
assert t.count(old_tray_needle) == 1, 'tray Escape needle count != 1'
t = t.replace(old_tray_needle, r'''"if(e.key==='Escape'){ $('#search-overlay').classList.remove('on'); hideCcPanel(); hideAppGrid(); hideNotifBar(); closeQuickLook(); closeOverview(); hideWidgets(); islClose(); }"''', 1)
assert t.rstrip().endswith('});'), 'tests/test.js does not end with the top-level describe close'
t = t.rstrip()
t = t[:t.rfind('});')] + TESTS24 + '\n});\n'
write('tests/test.js', t)
print('patched tests/test.js (one Repair 17 assertion intentionally updated: click now expands/collapses)')

# ---------------- verify ----------------
for cmd in (['node', '--check', 'js/app.js'],
            ['node', '--check', 'scripts/kv-worker.js'],
            ['node', '--check', 'tests/test.js']):
    subprocess.run(cmd, check=True)
print('node --check OK (Node 24)')
subprocess.run(['node', '--test', 'tests/test.js'], check=True)
print('node --test OK (Node 24)')
for cmd in (['/home/hatch/workspace/tools/node20/bin/node', '--check', 'js/app.js'],
            ['/home/hatch/workspace/tools/node20/bin/node', '--check', 'scripts/kv-worker.js'],
            ['/home/hatch/workspace/tools/node20/bin/node', '--check', 'tests/test.js']):
    subprocess.run(cmd, check=True)
print('node --check OK (Node 20)')
subprocess.run(['/home/hatch/workspace/tools/node20/bin/node', '--test', 'tests/test.js'], check=True)
print('node --test OK (Node 20)')
