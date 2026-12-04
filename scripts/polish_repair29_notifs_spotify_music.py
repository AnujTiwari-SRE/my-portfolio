#!/usr/bin/env python3
"""Repair 29 (2026-12-04): three user-named items (user, 2026-12-04 16:06 IST).
(1) Only ONE notification ever appears in the Action Center: almost every
event calls toast(), and toast() only flashed a transient pill — it never
recorded anything in NOTIFS. Only the rare notify() calls reached the list.
Fix: toast() now also records the message in NOTIFS (deduped by title|body,
capped at 20, saved, badge updated, panel re-rendered if open) WITHOUT
pinging the Dynamic Island (islNewNotif stays in notify() only). DND still
suppresses the visible pill (showToastEl returns early) but the record is
still added — that is how DND works. notify() is unchanged.
(2)+(3) Music app looks like Spotify, synth music removed, default song is
Dilruba Dilnasheen by Rito Riba. The WebAudio synth engine (MUSIC_TRACKS,
musicCtx/musicGain/musicTimer/musicIv/musicIdx/musicTrack/musicNoteStart/
musicElapsed, musicTotalBeats/musicNote/musicSchedule/musicStart/musicStop/
musicPlaying) is deleted entirely, and every reference to it is rewritten to
the iTunes preview system (the only music left: 30-second previews, free, no
key). The default track is Dilruba Dilnasheen, hardcoded from the live
iTunes lookup (trackId 6819312875), set as previewTrack at boot but NOT
auto-played (browsers block audio autoplay without a gesture). prev/next
cycle a small previewList that starts with Dilruba and is replaced by
search results. openMusic() is rebuilt Spotify-style: very dark #121212,
green #1DB954, large square cover, bold white name + grey artist, centred
controls (prev, big circular green play/pause, next), thin progress bar with
elapsed/total, rounded search input, and an "Up next" / search-results track
list (small cover, title, artist, album, 0:30, green highlight on the
playing row, click a row to play). The Quick Settings music card and the
widgets music show the preview track now, not a synth track. Spotify green
appears ONLY in the Music app.
Tests intentionally updated: every test that asserted the synth (tracks,
"Demo synth tracks", synth ids, island synth branch, QS synth card, the
sound-off musicStart check, the old preview-card CSS) now asserts the
preview-only behaviour instead. A runtime check
(scripts/check_repair29_runtime.js) proves the key behaviours from the real
files.
"""
import subprocess

def patch(path, old, new, must=1):
    with open(path) as f:
        s = f.read()
    n = s.count(old)
    assert n == must, f"{path}: expected {must} occurrence(s) of {old[:70]!r}, found {n}"
    with open(path, "w") as f:
        f.write(s.replace(old, new, 1))
    print(f"patched {path}: {old[:50]!r}")

def replace_span(path, start_marker, end_marker, new_text):
    with open(path) as f:
        s = f.read()
    i = s.index(start_marker)
    j = s.index(end_marker, i)
    old = s[i:j].rstrip()
    with open(path, "w") as f:
        f.write(s[:i] + new_text + "\n\n" + s[j:])
    print(f"replaced span in {path}: {old[:50]!r} ... ({len(old)} chars)")

# ============ (1) toast() records to NOTIFS ============
patch("js/app.js",
      "function toast(m){ showToastEl({title:m, body:'', icon:'bell', category:'system'}); }",
      """/* Repair 29 (user, 2026-12-04 16:06 IST): the Action Center only ever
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
}""")

# ============ (2)+(3) remove the synth engine ============
# musicPlaying() (line ~184) — deleted.
patch("js/app.js", "function musicPlaying(){ return !!musicTimer; }\n", "")
# renderWidgetMusic — preview track, not the synth.
patch("js/app.js",
      """function renderWidgetMusic(){
  const el=document.getElementById('widget-music'); if(!el) return;
  const tr=MUSIC_TRACKS[musicTrack];
  el.innerHTML='<div class="wg-head"><span>'+icon('music')+' Music</span></div><p class="wg-track">'+esc(tr.name)+' <span class="muted">· '+tr.wave+' · '+tr.bpm+' BPM</span></p><button class="btn small" id="wg-mu-play">'+(musicPlaying()?'Pause':'Play')+'</button> <button class="btn small ghost" id="wg-mu-open">Open Player</button>';
  el.querySelector('#wg-mu-play').onclick=()=>{ if(musicPlaying()){ musicStop(); } else { musicStart(); } renderWidgetMusic(); };
  el.querySelector('#wg-mu-open').onclick=()=>route('music');
}""",
      """function renderWidgetMusic(){
  const el=document.getElementById('widget-music'); if(!el) return;
  const tr=previewTrack;
  const playing=previewAudio && !previewAudio.paused && previewTrack;
  el.innerHTML='<div class="wg-head"><span>'+icon('music')+' Music</span></div><p class="wg-track">'+esc(tr?tr.trackName:'\\u2014')+' <span class="muted">· '+esc(tr?tr.artistName:'')+' · 30-sec preview</span></p><button class="btn small" id="wg-mu-play">'+(playing?'Pause':'Play')+'</button> <button class="btn small ghost" id="wg-mu-open">Open Player</button>';
  el.querySelector('#wg-mu-play').onclick=()=>{ if(previewAudio && !previewAudio.paused){ previewAudio.pause(); } else if(previewTrack){ previewPlay(previewTrack); } renderWidgetMusic(); };
  el.querySelector('#wg-mu-open').onclick=()=>route('music');
}""")
# applyVolume — the preview audio volume, not the synth gain.
patch("js/app.js",
      "function applyVolume(){ if(typeof musicGain!=='undefined' && musicGain) musicGain.gain.value=soundOn()?cc.volume/100:0; }",
      "function applyVolume(){ if(typeof previewAudio!=='undefined' && previewAudio) previewAudio.volume=soundOn()?cc.volume/100:0; }")
# The synth engine block -> DEFAULT_TRACK + a note.
patch("js/app.js",
      """/* --- Music Player (WebAudio demo synth tracks) --- */
const MUSIC_TRACKS=[
  {name:'Boot Sequence',wave:'square',bpm:132,notes:[[523.25,1],[659.25,1],[783.99,1],[1046.5,2],[783.99,1],[659.25,1],[523.25,2]]},
  {name:'Matrix Rain',wave:'sawtooth',bpm:110,notes:[[440,1],[415.3,1],[392,1],[329.63,2],[392,1],[440,1],[493.88,2]]},
  {name:'Night Shift',wave:'triangle',bpm:84,notes:[[261.63,2],[329.63,2],[392,2],[523.25,2],[392,2],[329.63,2],[261.63,4]]}
];
let musicCtx=null, musicGain=null, musicTimer=null, musicIv=null, musicIdx=0, musicTrack=0, musicNoteStart=0, musicElapsed=0;
function musicTotalBeats(t){ return MUSIC_TRACKS[t].notes.reduce((a,n)=>a+n[1],0); }
function musicPlayNote(freq,beats,bpm){
  const osc=musicCtx.createOscillator(), g=musicCtx.createGain();
  osc.type=MUSIC_TRACKS[musicTrack].wave; osc.frequency.value=freq;
  const dur=beats*60/bpm;
  g.gain.setValueAtTime(0.0001,musicCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.25,musicCtx.currentTime+0.02);
  g.gain.exponentialRampToValueAtTime(0.0001,musicCtx.currentTime+dur*0.95);
  osc.connect(g); g.connect(musicGain); osc.start(); osc.stop(musicCtx.currentTime+dur);
  return dur;
}
function musicSchedule(){
  if(!musicCtx) return;
  const t=MUSIC_TRACKS[musicTrack], note=t.notes[musicIdx%t.notes.length];
  musicNoteStart=Date.now();
  const dur=musicPlayNote(note[0],note[1],t.bpm);
  musicTimer=setTimeout(()=>{ musicIdx++; musicElapsed+=dur*1000; musicSchedule(); },dur*1000);
}
function musicStop(){ if(musicTimer){ clearTimeout(musicTimer); musicTimer=null; } if(musicCtx) musicCtx.suspend(); paintIsland(); }""",
      """/* --- Music (Repair 29): the WebAudio demo synth tracks are gone (user,
   2026-12-04 16:06 IST). The only music system is the iTunes 30-second
   preview player below (previewAudio / previewTrack / previewPlay), with
   Dilruba Dilnasheen by Rito Riba as the default track. --- */
const DEFAULT_TRACK={trackId:6819312875, trackName:'Dilruba Dilnasheen', artistName:'Rito Riba & Siddhant Kaushal', collectionName:'Dilfek - EP', artworkUrl100:'https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/a5/61/9c/a5619ce1-804e-f099-26d0-43df477ff378/823375513346_Cover.jpg/100x100bb.jpg', previewUrl:'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/31/32/9e/31329e93-cc60-df8c-152a-28cbe31c5e57/mzaf_11876332998341388059.plus.aac.p.m4a', trackViewUrl:'https://music.apple.com/in/album/dilruba-dilnasheen/6819312748?i=6819312875&uo=4', trackTimeMillis:173138};""")
# The preview state: default track set at boot (not auto-played), plus the
# small preview list prev/next cycle through.
patch("js/app.js",
      "let previewAudio=null, previewTrack=null, previewIv=null;",
      "let previewAudio=null, previewTrack=DEFAULT_TRACK, previewIv=null, previewList=[DEFAULT_TRACK], previewIdx=0;")
# islPaintMusic — preview only, no synth branch.
patch("js/app.js",
      """function islPaintMusic(){
  const nm=document.getElementById('di-mu-name'); if(!nm) return;
  const sb=document.getElementById('di-mu-sub'), pg=document.getElementById('di-mu-prog'), pp=document.getElementById('di-mu-play');
  let frac=0;
  if(previewTrack){
    nm.textContent=previewTrack.trackName;
    if(sb) sb.textContent=previewTrack.artistName+' \\u00b7 30-sec preview';
    frac=previewAudio&&previewAudio.duration?previewAudio.currentTime/previewAudio.duration:0;
  } else {
    const tr=MUSIC_TRACKS[musicTrack];
    nm.textContent=tr.name;
    if(sb) sb.textContent='Ciago OS \\u00b7 '+tr.wave+' \\u00b7 '+tr.bpm+' BPM';
    const total=musicTotalBeats(musicTrack)*60/tr.bpm*1000;
    frac=total>0?Math.min(1,(musicElapsed+(musicPlaying()?Date.now()-musicNoteStart:0))/total):0;
  }
  if(pg) pg.style.width=Math.round(frac*100)+'%';
  const playing=(previewAudio && !previewAudio.paused && previewTrack)||musicPlaying();
  if(pp) pp.textContent=playing?'\\u23f8':'\\u25b6';
}""",
      """function islPaintMusic(){
  const nm=document.getElementById('di-mu-name'); if(!nm) return;
  const sb=document.getElementById('di-mu-sub'), pg=document.getElementById('di-mu-prog'), pp=document.getElementById('di-mu-play');
  const t=previewTrack;
  nm.textContent=t?t.trackName:'\\u2014';
  if(sb) sb.textContent=t?t.artistName+' \\u00b7 30-sec preview':'';
  const frac=(t && previewAudio && previewAudio.duration)?previewAudio.currentTime/previewAudio.duration:0;
  if(pg) pg.style.width=Math.round(frac*100)+'%';
  const playing=previewAudio && !previewAudio.paused && previewTrack;
  if(pp) pp.textContent=playing?'\\u23f8':'\\u25b6';
}""")
# islDoAction — mu-play / mu-prev / mu-next are preview-only now.
patch("js/app.js",
      "  if(a==='mu-play'){ if(previewAudio && !previewAudio.paused){ previewAudio.pause(); paintIsland(); } else if(previewTrack){ previewPlay(previewTrack); } else if(musicPlaying()) musicStop(); else musicStart(); }",
      "  if(a==='mu-play'){ if(previewAudio && !previewAudio.paused){ previewAudio.pause(); paintIsland(); } else if(previewTrack){ previewPlay(previewTrack); } }")
patch("js/app.js",
      "  else if(a==='mu-prev'){ musicStop(); musicIdx=0; musicElapsed=0; musicTrack=(musicTrack+MUSIC_TRACKS.length-1)%MUSIC_TRACKS.length; musicStart(); }",
      "  else if(a==='mu-prev'){ previewPrev(); }")
patch("js/app.js",
      "  else if(a==='mu-next'){ musicStop(); musicIdx=0; musicElapsed=0; musicTrack=(musicTrack+1)%MUSIC_TRACKS.length; musicStart(); }",
      "  else if(a==='mu-next'){ previewNext(); }")
# paintIsland — the playing flag and the music branch are preview-only.
patch("js/app.js",
      "  const pvPlaying=previewAudio && !previewAudio.paused && previewTrack;\n  const playing=pvPlaying || musicPlaying();",
      "  const pvPlaying=previewAudio && !previewAudio.paused && previewTrack;\n  const playing=pvPlaying;")
patch("js/app.js",
      """  if(ISL_CUR==='music'){
    if(previewTrack){
      if(nm) nm.textContent=previewTrack.trackName;
      if(st) st.textContent=(pvPlaying?'Playing · ':'Not playing · ')+previewTrack.artistName;
    } else {
      const tr=MUSIC_TRACKS[musicTrack];
      if(nm) nm.textContent=tr.name;
      if(st) st.textContent=playing?'Playing':'Not playing';
    }
  } else {""",
      """  if(ISL_CUR==='music'){
    if(nm) nm.textContent=previewTrack?previewTrack.trackName:'\\u2014';
    if(st) st.textContent=previewTrack?(pvPlaying?'Playing · ':'Not playing · ')+previewTrack.artistName:'Not playing';
  } else {""")
# wireIsland play button — preview only.
patch("js/app.js",
      "  if(btn) btn.addEventListener('click',e=>{ e.stopPropagation(); if(previewAudio && !previewAudio.paused){ previewAudio.pause(); paintIsland(); } else if(previewTrack){ previewPlay(previewTrack); } else if(musicPlaying()) musicStop(); else musicStart(); });",
      "  if(btn) btn.addEventListener('click',e=>{ e.stopPropagation(); if(previewAudio && !previewAudio.paused){ previewAudio.pause(); paintIsland(); } else if(previewTrack){ previewPlay(previewTrack); } });")
# musicStart — deleted entirely.
patch("js/app.js",
      """function musicStart(){
  if(!soundOn()){ toast('Sound is off — turn it on in the Action Center (or the speaker icon in the tray).'); paintIsland(); return false; }
  if(!musicCtx){ musicCtx=new (window.AudioContext||window.webkitAudioContext)(); musicGain=musicCtx.createGain(); musicGain.gain.value=soundOn()?cc.volume/100:0; musicGain.connect(musicCtx.destination); }
  if(previewAudio && !previewAudio.paused) previewAudio.pause();
  musicCtx.resume(); musicSchedule(); paintIsland(); return true;
}
""",
      "/* (Repair 29) the synth engine is gone — the old player functions no longer exist. */\n")
# Repair 18 comment — the mutual-exclusion line is now wrong.
patch("js/app.js",
      """   previews in a plain <audio> element. Previews and the synth engine are
   mutually exclusive — starting one stops/pauses the other. */""",
      """   previews in a plain <audio> element. The synth engine is gone
   (Repair 29) — previews are the only music now. */""")
# previewAudioEl 'ended' listener — the old preview card id is gone.
patch("js/app.js",
      "  a.addEventListener('ended',()=>{ paintIsland(); const b=document.querySelector('#mu-pv-play'); if(b) b.textContent='▶ Play preview'; });",
      "  a.addEventListener('ended',()=>{ paintIsland(); const b=document.querySelector('#sp-play'); if(b) b.textContent='▶'; });")
# previewPlay — no more musicStop(), track the index, plus prev/next.
patch("js/app.js",
      """function previewPlay(tr){
  musicStop();
  const a=previewAudioEl();
  if(previewTrack && previewTrack.trackId===tr.trackId && a.getAttribute('src')){ a.play().catch(()=>{}); paintIsland(); return; }
  previewTrack=tr;
  a.src=tr.previewUrl;
  a.play().catch(()=>{ toast('Could not play that preview.'); });
  paintIsland();
}""",
      """function previewPlay(tr){
  const i=previewList.findIndex(x=>x.trackId===tr.trackId); if(i>=0) previewIdx=i;
  const a=previewAudioEl();
  if(previewTrack && previewTrack.trackId===tr.trackId && a.getAttribute('src')){ a.play().catch(()=>{}); paintIsland(); return; }
  previewTrack=tr;
  a.src=tr.previewUrl;
  a.play().catch(()=>{ toast('Could not play that preview.'); });
  paintIsland();
}
function previewPrev(){ if(!previewList.length) return; previewIdx=(previewIdx+previewList.length-1)%previewList.length; previewPlay(previewList[previewIdx]); }
function previewNext(){ if(!previewList.length) return; previewIdx=(previewIdx+1)%previewList.length; previewPlay(previewList[previewIdx]); }""")
# openMusic — full Spotify rebuild (replaces the whole function).
NEW_OPEN_MUSIC = """/* Repair 29 (user, 2026-12-04 16:06 IST): the Music app looks like Spotify
   now — very dark #121212, green #1DB954. The synth tracks are gone; the
   only music is the iTunes 30-second previews. The default track is
   Dilruba Dilnasheen by Rito Riba. */
function openMusic(){
  const win=openWindow('music','Music Player','');
  const b=win.querySelector('.win-body');
  b.innerHTML='<div class="sp"><div class="sp-search"><input id="mu-q" type="search" placeholder="Search songs, artists… (e.g. Arijit Singh)" aria-label="Search songs"><button class="btn" id="mu-go">Search</button></div><p class="sp-note">Search real songs — 30-second previews from iTunes (free, no account). Indian store by default.</p><div class="sp-now"><img id="sp-art" src="" alt=""><div class="sp-now-meta"><b id="sp-name"></b><span id="sp-artist"></span></div><div class="sp-ctl"><button id="sp-prev" aria-label="Previous track">⏮</button><button id="sp-play" aria-label="Play or pause">▶</button><button id="sp-next" aria-label="Next track">⏭</button></div><div class="sp-prog"><i id="sp-prog" style="width:0%"></i></div><p class="sp-time" id="sp-time">0:00 / 0:30 · 30-sec preview</p><label>Volume</label><input type="range" id="sp-vol" min="0" max="100" value="80"></div><h3>Up next</h3><div id="mu-results"></div></div>';
  const fmt=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
  const paintNow=()=>{
    const t=previewTrack; if(!t) return;
    const art=b.querySelector('#sp-art'); if(art) art.src=(t.artworkUrl100||'').replace('100x100','600x600');
    b.querySelector('#sp-name').textContent=t.trackName;
    b.querySelector('#sp-artist').textContent=t.artistName+' · '+(t.collectionName||'');
    const a=previewAudioEl();
    const el=a.currentTime||0, tot=a.duration||30;
    b.querySelector('#sp-prog').style.width=Math.min(100,el/tot*100)+'%';
    b.querySelector('#sp-time').textContent=fmt(el)+' / '+fmt(tot)+' · 30-sec preview';
    b.querySelector('#sp-play').textContent=(a.paused?'▶':'⏸');
  };
  const renderList=(list)=>{
    const res=b.querySelector('#mu-results');
    res.innerHTML=list.map((t,i)=>'<div class="sp-row'+(previewTrack&&t.trackId===previewTrack.trackId?' playing':'')+'" data-i="'+i+'"><img src="'+esc(t.artworkUrl100||'')+'" alt=""><div class="sp-row-meta"><b>'+esc(t.trackName||'')+'</b><span>'+esc(t.artistName||'')+' · '+esc(t.collectionName||'')+'</span></div><span class="sp-row-dur">0:30</span><a class="sp-store" href="'+esc(t.trackViewUrl||'')+'" target="_blank" rel="noopener" title="Open in Apple Music">↗</a></div>').join('');
    res.querySelectorAll('.sp-row').forEach(x=>x.onclick=()=>{ const t=list[+x.dataset.i]; previewPlay(t); renderList(list); paintNow(); });
  };
  renderList(previewList);
  paintNow();
  if(previewIv) clearInterval(previewIv);
  previewIv=setInterval(()=>{ if(!document.contains(b)){ clearInterval(previewIv); return; } paintNow(); },250);
  const doSearch=async()=>{
    const q=b.querySelector('#mu-q').value.trim();
    const res=b.querySelector('#mu-results');
    if(!q){ res.textContent='Type a song or artist name first.'; return; }
    res.textContent='Searching iTunes…';
    try{
      const r=await fetch('https://itunes.apple.com/search?term='+encodeURIComponent(q)+'&media=music&entity=song&country=IN&limit=10');
      if(!r.ok) throw new Error('http '+r.status);
      const d=await r.json();
      if(!d.results || !d.results.length){ res.textContent='No songs found for “'+q+'”. Try another spelling.'; return; }
      previewList=d.results; previewIdx=0;
      renderList(previewList);
    }catch(e){ res.textContent='Could not reach iTunes — check your connection and try again.'; }
  };
  b.querySelector('#mu-go').onclick=doSearch;
  b.querySelector('#mu-q').addEventListener('keydown',e=>{ if(e.key==='Enter') doSearch(); });
  b.querySelector('#sp-play').onclick=()=>{ const a=previewAudioEl(); if(!previewTrack) return; if(a.paused){ previewPlay(previewTrack); } else { a.pause(); paintIsland(); } paintNow(); };
  b.querySelector('#sp-prev').onclick=()=>{ previewPrev(); renderList(previewList); paintNow(); };
  b.querySelector('#sp-next').onclick=()=>{ previewNext(); renderList(previewList); paintNow(); };
  b.querySelector('#sp-vol').value=cc.volume;
  b.querySelector('#sp-vol').oninput=e=>{ cc.volume=+e.target.value; saveCc(); applyVolume(); updateTray(); };
}"""
replace_span("js/app.js", "function openMusic(){", "/* --- Action Center: Windows-style panel (bottom-right) --- */", NEW_OPEN_MUSIC)
# Widgets-panel music (wg2Paint) — the preview track, not the synth.
patch("js/app.js",
      """  /* Music — the real player: current track, play state and progress. */
  const tr=MUSIC_TRACKS[musicTrack];
  const tn=document.getElementById('wg2-track'); if(tn) tn.textContent=tr.name;
  const ts=document.getElementById('wg2-track-sub'); if(ts) ts.textContent=tr.wave+' \\u00b7 '+tr.bpm+' BPM';
  const pp=document.getElementById('wg2-pp'); if(pp) pp.textContent=musicPlaying()?'\\u23f8':'\\u25b6';
  const mus=document.getElementById('wg2-mus'); if(mus) mus.classList.toggle('playing', musicPlaying());
  const prog=document.getElementById('wg2-prog');
  if(prog){ const total=musicTotalBeats(musicTrack)*60/tr.bpm*1000; prog.style.width=Math.min(100, total>0?musicElapsed/total*100:0)+'%'; }""",
      """  /* Music — the real player: current preview track, play state and progress. */
  const tr=previewTrack;
  const tn=document.getElementById('wg2-track'); if(tn) tn.textContent=tr?tr.trackName:'\\u2014';
  const ts=document.getElementById('wg2-track-sub'); if(ts) ts.textContent=tr?tr.artistName+' \\u00b7 30-sec preview':'';
  const pvPlaying2=previewAudio && !previewAudio.paused && previewTrack;
  const pp=document.getElementById('wg2-pp'); if(pp) pp.textContent=pvPlaying2?'\\u23f8':'\\u25b6';
  const mus=document.getElementById('wg2-mus'); if(mus) mus.classList.toggle('playing', !!pvPlaying2);
  const prog=document.getElementById('wg2-prog');
  if(prog){ const frac=(previewAudio && previewAudio.duration)?previewAudio.currentTime/previewAudio.duration:0; prog.style.width=Math.min(100, frac*100)+'%'; }""")
# wg2Wire music controls — preview only.
patch("js/app.js",
      "    if(act){ const k=act.dataset.wg2; if(k==='pp'){ if(musicPlaying()) musicStop(); else musicStart(); } else if(k==='prev'){ musicStop(); musicIdx=0; musicElapsed=0; musicTrack=(musicTrack+MUSIC_TRACKS.length-1)%MUSIC_TRACKS.length; musicStart(); } else if(k==='next'){ musicStop(); musicIdx=0; musicElapsed=0; musicTrack=(musicTrack+1)%MUSIC_TRACKS.length; musicStart(); } wg2Paint(); return; }",
      "    if(act){ const k=act.dataset.wg2; if(k==='pp'){ if(previewAudio && !previewAudio.paused){ previewAudio.pause(); } else if(previewTrack){ previewPlay(previewTrack); } } else if(k==='prev'){ previewPrev(); } else if(k==='next'){ previewNext(); } wg2Paint(); return; }")

# Quick Settings music card — the preview track, not the synth track.
patch("js/app.js",
      "  const tr=MUSIC_TRACKS[musicTrack];",
      "  const tr=previewTrack;")
patch("js/app.js",
      "    +'<div class=\"qs-music\"><span class=\"qs-mu-ico\">'+icon('music')+'</span><span class=\"qs-mu-txt\"><b>'+esc(tr.name)+'</b><i>'+tr.wave+' \\u00b7 '+tr.bpm+' BPM</i></span><span class=\"qs-mu-btns\"><button id=\"qs-mu-prev\" aria-label=\"Previous track\">\\u23ee</button><button id=\"qs-mu-play\" aria-label=\"Play or pause\">'+(musicPlaying()?'\\u23f8':'\\u25b6')+'</button><button id=\"qs-mu-next\" aria-label=\"Next track\">\\u23ed</button></span></div>'",
      "    +'<div class=\"qs-music\"><span class=\"qs-mu-ico\">'+icon('music')+'</span><span class=\"qs-mu-txt\"><b>'+esc(tr?tr.trackName:'\\u2014')+'</b><i>'+esc(tr?tr.artistName+' \\u00b7 30-sec preview':'')+'</i></span><span class=\"qs-mu-btns\"><button id=\"qs-mu-prev\" aria-label=\"Previous track\">\\u23ee</button><button id=\"qs-mu-play\" aria-label=\"Play or pause\">'+((previewAudio && !previewAudio.paused && previewTrack)?'\\u23f8':'\\u25b6')+'</button><button id=\"qs-mu-next\" aria-label=\"Next track\">\\u23ed</button></span></div>'")
patch("js/app.js",
      "  if(muPlay) muPlay.onclick=()=>{ if(musicPlaying()){ musicStop(); } else { musicStart(); } renderCcPanel(); renderWidgetMusic(); };",
      "  if(muPlay) muPlay.onclick=()=>{ if(previewAudio && !previewAudio.paused){ previewAudio.pause(); } else if(previewTrack){ previewPlay(previewTrack); } renderCcPanel(); renderWidgetMusic(); };")
patch("js/app.js",
      "  if(muPrev) muPrev.onclick=()=>{ musicStop(); musicIdx=0; musicElapsed=0; musicTrack=(musicTrack+MUSIC_TRACKS.length-1)%MUSIC_TRACKS.length; musicStart(); renderCcPanel(); renderWidgetMusic(); };",
      "  if(muPrev) muPrev.onclick=()=>{ previewPrev(); renderCcPanel(); renderWidgetMusic(); };")
patch("js/app.js",
      "  if(muNext) muNext.onclick=()=>{ musicStop(); musicIdx=0; musicElapsed=0; musicTrack=(musicTrack+1)%MUSIC_TRACKS.length; musicStart(); renderCcPanel(); renderWidgetMusic(); };",
      "  if(muNext) muNext.onclick=()=>{ previewNext(); renderCcPanel(); renderWidgetMusic(); };")
# ============ index.html: the island's default text is the default track ============
patch("index.html",
      '<b id="di-track">Boot Sequence</b>',
      '<b id="di-track">Dilruba Dilnasheen</b>')
patch("index.html",
      '<div class="di-ttl" id="di-mu-name">Boot Sequence</div><div class="di-sub" id="di-mu-sub">Ciago OS · square · 132 BPM</div>',
      '<div class="di-ttl" id="di-mu-name">Dilruba Dilnasheen</div><div class="di-sub" id="di-mu-sub">Rito Riba &amp; Siddhant Kaushal · 30-sec preview</div>')

# ============ css/styles.css: Spotify-style Music app (replaces the old .mu-* block) ============
patch("css/styles.css",
      """/* Repair 18 — iTunes search + previews (user, 2026-12-04 13:08 IST). */
.mu-search{display:flex;gap:8px}
.mu-search input{flex:1;min-width:0;padding:9px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.16);background:rgba(0,0,0,.25);color:var(--text);font:inherit;outline:none}
.mu-search input:focus{border-color:rgba(34,211,238,.7);box-shadow:0 0 0 3px rgba(34,211,238,.25)}
.mu-res{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid rgba(255,255,255,.08)}
.mu-res:first-child{border-top:0}
.mu-res img{width:48px;height:48px;border-radius:8px;object-fit:cover;flex:none}
.mu-res-meta{flex:1;min-width:0;display:flex;flex-direction:column;line-height:1.3}
.mu-res-meta b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13px}
.mu-res-meta span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px}
.mu-store{color:rgba(255,255,255,.55);text-decoration:none;font-size:15px;padding:4px}
.mu-store:hover{color:#fff}
.mu-pv-top{display:flex;align-items:center;gap:10px;margin-bottom:8px}
.mu-pv-top img{width:56px;height:56px;border-radius:10px;object-fit:cover;flex:none}
.mu-pv-meta{flex:1;min-width:0;display:flex;flex-direction:column;line-height:1.3}
.mu-pv-meta b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:14px}
.mu-pv-meta span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px}
#mu-pv{margin-bottom:10px}
#mu-pv[hidden]{display:none}""",
      """/* Repair 29 — Spotify-style Music app (user, 2026-12-04 16:06 IST): the user
   asked for Spotify's look here — very dark #121212, Spotify green. Only the
   Music app uses green; the rest of the site keeps our cyan Aero colours. */
.sp{background:#121212;border-radius:16px;padding:20px;color:#fff}
.sp-search{display:flex;gap:8px}
.sp-search input{flex:1;min-width:0;padding:10px 14px;border-radius:999px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.08);color:#fff;font:inherit;outline:none}
.sp-search input:focus{border-color:#fff;box-shadow:0 0 0 2px rgba(255,255,255,.15)}
.sp-search input::placeholder{color:rgba(255,255,255,.5)}
.sp-search .btn{border-radius:999px;background:#1DB954;color:#000;border:0;padding:10px 18px;font-weight:700}
.sp-search .btn:hover{background:#1ed760}
.sp-note{color:#b3b3b3;font-size:12px;margin:10px 0 16px}
.sp-now{display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px}
.sp-now img{width:220px;height:220px;max-width:70vw;border-radius:12px;object-fit:cover;box-shadow:0 12px 32px rgba(0,0,0,.6);background:#282828}
.sp-now-meta b{font-size:20px;display:block}
.sp-now-meta span{color:#b3b3b3;font-size:13px}
.sp-ctl{display:flex;align-items:center;gap:20px;margin-top:4px}
.sp-ctl button{background:transparent;border:0;color:#b3b3b3;font-size:18px;cursor:pointer;padding:6px}
.sp-ctl button:hover{color:#fff}
.sp-ctl #sp-play{width:56px;height:56px;border-radius:50%;background:#1DB954;color:#000;font-size:22px;display:flex;align-items:center;justify-content:center;padding:0}
.sp-ctl #sp-play:hover{background:#1ed760;color:#000}
.sp-prog{width:100%;height:4px;border-radius:2px;background:rgba(255,255,255,.2);overflow:hidden}
.sp-prog i{display:block;height:100%;background:#1DB954;width:0%}
.sp-time{color:#b3b3b3;font-size:12px;margin:0}
.sp-now label{color:#b3b3b3;font-size:12px}
.sp-now input[type=range]{width:180px;accent-color:#1DB954}
.sp h3{color:#fff;margin:18px 0 8px}
.sp-row{display:flex;align-items:center;gap:12px;padding:8px;border-radius:8px;cursor:pointer}
.sp-row:hover{background:rgba(255,255,255,.08)}
.sp-row.playing{background:rgba(29,185,84,.15)}
.sp-row.playing .sp-row-meta b{color:#1DB954}
.sp-row img{width:48px;height:48px;border-radius:6px;object-fit:cover;flex:none;background:#282828}
.sp-row-meta{flex:1;min-width:0;display:flex;flex-direction:column;line-height:1.3}
.sp-row-meta b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:14px}
.sp-row-meta span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px;color:#b3b3b3}
.sp-row-dur{color:#b3b3b3;font-size:12px;flex:none}
.sp-store{color:#b3b3b3;text-decoration:none;font-size:14px;padding:4px}
.sp-store:hover{color:#fff}""")

# ============ tests/test.js: update the tests that asserted the synth ============
with open("tests/test.js") as f:
    t = f.read()

def trep(old, new, must=1):
    global t
    n = t.count(old)
    assert n == must, f"tests/test.js: expected {must} occurrence(s) of {old[:70]!r}, found {n}"
    t = t.replace(old, new, 1)
    print(f"updated test: {old[:50]!r}")

# The Music Player test asserted 3 synth tracks — now asserts the preview-only Spotify player.
trep("""  test('Music Player: 3 demo synth tracks, WebAudio, play/pause/next/prev/volume', () => {
    const js = read('js/app.js');
    const m = js.match(/const MUSIC_TRACKS=(\\[[\\s\\S]*?\\]);\\n/);
    assert.ok(m, 'MUSIC_TRACKS array not found in js/app.js');
    const tracks = new Function(`return ${m[1]}`)(); // eslint-disable-line no-new-func
    assert.equal(tracks.length, 3, `expected 3 demo tracks, got ${tracks.length}`);
    for (const t of tracks) {
      assert.ok(typeof t.name === 'string' && t.name.length > 0, 'track name');
      assert.ok(Array.isArray(t.notes) && t.notes.length > 0, `${t.name}: notes`);
      assert.ok(typeof t.bpm === 'number' && t.bpm > 0, `${t.name}: bpm`);
    }
    for (const needle of ['function openMusic()', "case 'music'", 'AudioContext', 'Demo synth tracks', 'mu-play', 'mu-vol']) {
      assert.ok(js.includes(needle), `Music Player missing: ${needle}`);
    }
  });""",
"""  test('Music Player: iTunes previews only, Spotify look, Dilruba Dilnasheen by default (Repair 29)', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    for (const gone of ['MUSIC_TRACKS', 'musicStart', 'musicStop', 'musicPlaying', 'musicTotalBeats', 'musicSchedule', 'musicCtx', 'Demo synth tracks', 'mu-list', 'mu-vol']) {
      assert.ok(!js.includes(gone), `the synth is gone — still found: ${gone}`);
    }
    for (const needle of ['function openMusic()', "case 'music'", 'function previewPlay(tr){', 'previewPrev()', 'previewNext()', 'Dilruba Dilnasheen', '6819312875', 'id="mu-q"', 'id="mu-go"', 'id="mu-results"', 'id="sp-play"', 'id="sp-art"', 'Up next']) {
      assert.ok(js.includes(needle), `Music Player missing: ${needle}`);
    }
    assert.ok(css.includes('.sp{background:#121212'), 'the Music app background is Spotify dark #121212');
    assert.ok(css.includes('#1DB954'), 'the Music app uses Spotify green #1DB954');
    assert.ok(css.includes('.sp-row{'), 'the track list has rows');
  });""")
# The tray test's sound-off check was musicStart-specific.
trep("    assert.ok(js.includes(\"if(!soundOn()){ toast('Sound is off\"), 'musicStart must refuse to play when sound is off');",
     "    assert.ok(js.includes('previewAudio.volume=soundOn()?cc.volume/100:0'), 'the player volume respects the sound flag (off = muted)');")
# The old widgets test asserted the widget plays/pauses through the synth.
trep("""    assert.ok(js.includes("musicStart()"), 'the music widget plays through the real player');
    assert.ok(js.includes("musicStop()"), 'the music widget pauses through the real player');""",
"""    assert.ok(js.includes("previewPlay(previewTrack)"), 'the music widget plays through the preview player');
    assert.ok(js.includes("previewAudio.pause()"), 'the music widget pauses the preview');""")
# The widgets-panel music test asserted the synth engine.
trep("    assert.ok(js.includes('MUSIC_TRACKS[musicTrack]') && js.includes('musicPlaying()') && js.includes('musicStart()') && js.includes('musicStop()'), 'the Music widget reads the real player (track, play state, progress)');",
     "    assert.ok(js.includes('previewTrack.trackName') && js.includes('previewAudio') && js.includes('previewPlay(') && js.includes('previewPrev()') && js.includes('previewNext()'), 'the Music widget reads the preview player (track, play state, progress)');")
# The island's idle text is the default track now.
trep("    assert.ok(html.includes('>Boot Sequence<'), 'the idle island lists the first track by default');",
     "    assert.ok(html.includes('>Dilruba Dilnasheen<'), 'the idle island lists the default track (Dilruba Dilnasheen)');")
# The island state text is the preview text now.
trep("    assert.ok(js.includes(\"st.textContent=playing?'Playing':'Not playing'\"), 'the island state reads Playing / Not playing');",
     "    assert.ok(js.includes(\"(pvPlaying?'Playing · ':'Not playing · ')+previewTrack.artistName\"), 'the island state reads Playing / Not playing with the preview artist');")
# The island-follows-the-engine test is now the island-follows-the-preview test.
trep("""  test('the island follows the shared music engine (click now expands it — Repair 24)', ()=>{
    const js = read('js/app.js');
    assert.ok(js.includes('musicCtx.resume(); musicSchedule(); paintIsland(); return true;'), 'starting music repaints the island');
    assert.ok(js.includes('if(musicCtx) musicCtx.suspend(); paintIsland(); }'), 'stopping music repaints the island');
    assert.ok(js.includes('clock(); updateTray(); paintIsland();'), 'the island is painted at login');
    assert.ok(js.includes("if(isl.classList.contains('open')) islClose(); else islOpen();"), 'clicking the island expands it; clicking the open pill collapses it (Repair 24)');
    assert.ok(js.includes('if(musicPlaying()) musicStop(); else musicStart();'), 'the island play button toggles play/pause');
  });""",
"""  test('the island follows the preview player (click now expands it — Repair 24)', ()=>{
    const js = read('js/app.js');
    assert.ok(js.includes('function previewPlay(tr){'), 'the island plays through previewPlay');
    assert.ok(js.includes('function previewPrev(){'), 'the island has a previous-track action');
    assert.ok(js.includes('function previewNext(){'), 'the island has a next-track action');
    assert.ok(js.includes('clock(); updateTray(); paintIsland();'), 'the island is painted at login');
    assert.ok(js.includes("if(isl.classList.contains('open')) islClose(); else islOpen();"), 'clicking the island expands it; clicking the open pill collapses it (Repair 24)');
    assert.ok(js.includes('else if(previewTrack){ previewPlay(previewTrack); }'), 'the island play button plays/resumes the preview');
  });""")
# Repair 18: starting a preview no longer stops a synth (there is none).
trep("    assert.ok(js.includes('function previewPlay(tr){\\n  musicStop();'), 'starting a preview stops the synth engine');",
     "    assert.ok(js.includes('function previewPlay(tr){'), 'previewPlay exists');\n    assert.ok(js.includes('previewIdx'), 'previewPlay tracks the current track in the preview list');")
# Repair 18: the old preview card (#mu-pv) is the Spotify now-playing section now.
trep("    assert.ok(js.includes('id=\"mu-pv\"'), 'the Music app has a now-playing preview card');",
     "    assert.ok(js.includes('id=\"sp-art\"'), 'the Music app has a now-playing cover (Spotify style)');")
# The volume test asserted the synth gain — now the preview volume.
trep("    for (const needle of ['id=\"cc-vol\"', 'function applyVolume()', 'musicGain.gain.value=soundOn()?cc.volume/100:0', \"cc.volume=+vol.value\", \"cc.volume=+e.target.value\", 'cc.volume', \"localStorage.setItem('ciago_cc'\"]) {",
     "    for (const needle of ['id=\"cc-vol\"', 'function applyVolume()', 'previewAudio.volume=soundOn()?cc.volume/100:0', \"cc.volume=+vol.value\", \"cc.volume=+e.target.value\", 'cc.volume', \"localStorage.setItem('ciago_cc'\"]) {")
# The old toast test asserted the bug itself (toast never saves) — Repair 29
# fixes that bug by user instruction, so the test now asserts the new behaviour.
trep("""  test('toast() never saves to the notification list (fix 2)', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('function showToastEl(n){'), 'the toast element is built by its own function');
    assert.ok(js.includes("function toast(m){ showToastEl({title:m, body:'', icon:'bell', category:'system'}); }"), 'toast() shows a floating toast and nothing else');
    assert.ok(!js.includes("function toast(m){ notify({title:m"), 'toast() no longer routes through notify()');
  });""",
"""  test('toast() records to the notification list (Repair 29 — the user only ever saw one notification)', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('function showToastEl(n){'), 'the toast element is built by its own function');
    const toastSrc=js.slice(js.indexOf('function toast(m){'), js.indexOf('function clearNotifs()'));
    assert.ok(toastSrc.includes('NOTIFS.unshift(n)'), 'toast() records the message in NOTIFS');
    assert.ok(toastSrc.includes("if(!NOTIFS.some(x=>x.title+'|'+x.body===n.title+'|'+n.body))"), 'toast() dedupes by title+body');
    assert.ok(toastSrc.includes('NOTIFS=NOTIFS.slice(0,20)'), 'toast() caps at 20');
    assert.ok(!toastSrc.includes('islNewNotif'), 'toast() does not ping the Dynamic Island');
    assert.ok(toastSrc.includes('showToastEl(n)'), 'toast() still shows the floating pill');
    assert.ok(!js.includes("function toast(m){ notify({title:m"), 'toast() still does not route through notify()');
  });""")
# Repair 18: the island state text for the synth is gone.
trep("    assert.ok(js.includes(\"st.textContent=playing?'Playing':'Not playing'\"), 'the island still shows Playing / Not playing for the synth tracks');",
     "    assert.ok(js.includes(\"(pvPlaying?'Playing · ':'Not playing · ')+previewTrack.artistName\"), 'the island shows Playing / Not playing with the preview artist');")
# Repair 18: the synth-fallback test becomes the synth-is-gone test.
trep("""  test('the synth tracks stay as the offline fallback', ()=>{
    const js = read('js/app.js');
    assert.ok(js.includes('const MUSIC_TRACKS=['), 'the synth tracks still exist');
    assert.ok(js.includes('Demo synth tracks'), 'the Music app still labels the synth section');
    assert.ok(js.includes('id="mu-list"'), 'the synth track list still exists');
  });""",
"""  test('the synth tracks are gone — previews are the only music (Repair 29)', ()=>{
    const js = read('js/app.js');
    for (const gone of ['MUSIC_TRACKS', 'musicStart', 'musicStop', 'musicPlaying', 'musicTotalBeats', 'musicSchedule', 'musicCtx', 'Demo synth tracks', 'id="mu-list"', 'id="mu-vol"', 'id="mu-name"', 'id="mu-play"', 'id="mu-prev"', 'id="mu-next"', 'id="mu-prog"', 'id="mu-time"']) {
      assert.ok(!js.includes(gone), `the synth is gone — still found: ${gone}`);
    }
    assert.ok(js.includes('Dilruba Dilnasheen'), 'the default track is Dilruba Dilnasheen');
  });""")
# Repair 18: the old preview-card styling is replaced by the Spotify styling.
trep("""  test('search + preview styling exists', ()=>{
    const css = read('css/styles.css');
    assert.ok(css.includes('.mu-search{'), 'the search row is styled');
    assert.ok(css.includes('.mu-res{'), 'result rows are styled');
    assert.ok(css.includes('#mu-pv[hidden]{display:none}'), 'the preview card stays hidden until a track is picked');
  });""",
"""  test('Spotify styling exists (Repair 29)', ()=>{
    const css = read('css/styles.css');
    assert.ok(css.includes('.sp{background:#121212'), 'the Music app is Spotify dark #121212');
    assert.ok(css.includes('.sp-search{'), 'the search row is styled');
    assert.ok(css.includes('.sp-row{'), 'track rows are styled');
    assert.ok(css.includes('.sp-now img{'), 'the large cover art is styled');
    assert.ok(css.includes('#1DB954'), 'Spotify green is used in the Music app');
    assert.ok(!css.includes('.mu-pv-top{'), 'the old preview card styling is gone');
  });""")

with open("tests/test.js", "w") as f:
    f.write(t)
print("updated Repair 29 tests")

TESTS = """
  // ------------------------------------------------ Repair round 29 (2026-12-04)
  describe('Repair round 29: toasts reach the Action Center; Spotify music; synth gone; Dilruba Dilnasheen default', ()=>{
    const js = read('js/app.js');
    const css = read('css/styles.css');
    const html = read('index.html');
    test('toast() records every toast in NOTIFS, deduped and capped at 20', ()=>{
      // Runtime proof: extract the real toast() + showToastEl() and run them
      // with stubs (same grab+eval pattern as the calendar test).
      const fs=require('fs');
      const src=fs.readFileSync('js/app.js','utf8');
      const grab=(name)=>{
        const start=src.indexOf('function '+name);
        const brace=src.indexOf('{',start);
        let i=brace, depth=0, j=i;
        for(; j<src.length; j++){ if(src[j]==='{') depth++; if(src[j]==='}'){ depth--; if(depth===0){ j++; break; } } }
        return src.slice(start,j);
      };
      const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
      const icon=()=>'';
      const dndOn=()=>false;
      let NOTIFS=[];
      const saveNotifs=()=>{};
      const updateBellBadge=()=>{};
      const notifBarOpen=()=>false;
      const renderNotifs=()=>{};
      global.document={getElementById:()=>null};
      try{
        const showToastEl=eval('('+grab('showToastEl')+')');
        const toast=eval('('+grab('toast')+')');
        toast('Wallpaper: Mountains');
        assert.equal(NOTIFS.length, 1, 'the first toast is recorded in NOTIFS');
        assert.equal(NOTIFS[0].title, 'Wallpaper: Mountains');
        toast('Wallpaper: Mountains');
        assert.equal(NOTIFS.length, 1, 'the same toast is not recorded twice (dedupe)');
        toast('Screenshot saved.');
        assert.equal(NOTIFS.length, 2, 'a different toast is recorded');
        assert.equal(NOTIFS[0].title, 'Screenshot saved.', 'newest first');
        for(let i=0;i<25;i++) toast('Toast '+i);
        assert.equal(NOTIFS.length, 20, 'NOTIFS is capped at 20');
        assert.equal(NOTIFS[0].title, 'Toast 24', 'newest first after the cap');
      } finally { delete global.document; }
    });
    test('toast() does not ping the Dynamic Island and notify() is unchanged', ()=>{
      assert.ok(js.includes('function notify(o){'), 'notify() still exists');
      assert.ok(js.includes('islNewNotif();'), 'notify() still pings the island');
      const toastSrc=js.slice(js.indexOf('function toast(m){'), js.indexOf('function clearNotifs()'));
      assert.ok(!toastSrc.includes('islNewNotif'), 'toast() never pings the island');
      assert.ok(toastSrc.includes('NOTIFS.unshift(n)'), 'toast() records the message');
      assert.ok(toastSrc.includes('NOTIFS=NOTIFS.slice(0,20)'), 'toast() caps at 20');
    });
    test('zero references to the synth engine anywhere in js/app.js', ()=>{
      for (const gone of ['MUSIC_TRACKS', 'musicStart', 'musicStop', 'musicPlaying', 'musicTotalBeats', 'musicSchedule', 'musicCtx', 'musicGain', 'musicTimer', 'musicIv', 'musicIdx', 'musicTrack', 'musicNoteStart', 'musicElapsed', 'musicPlayNote', 'Demo synth tracks']) {
        assert.ok(!js.includes(gone), `the synth is gone — still found: ${gone}`);
      }
      assert.ok(!js.includes('AudioContext'), 'no WebAudio synth context is created any more');
    });
    test('Dilruba Dilnasheen is the default preview track', ()=>{
      assert.ok(js.includes('trackId:6819312875'), 'the default track id is 6819312875');
      assert.ok(js.includes("trackName:'Dilruba Dilnasheen'"), 'the default track is Dilruba Dilnasheen');
      assert.ok(js.includes("artistName:'Rito Riba & Siddhant Kaushal'"), 'the default artist is Rito Riba & Siddhant Kaushal');
      assert.ok(js.includes('previewUrl:'), 'the default track has a preview URL');
      assert.ok(js.includes('mzaf_11876332998341388059.plus.aac.p.m4a'), 'the preview URL is the iTunes audio asset');
      assert.ok(js.includes('previewTrack=DEFAULT_TRACK'), 'the default track is set at boot');
      assert.ok(js.includes('previewList=[DEFAULT_TRACK]'), 'the preview list starts with the default track');
      assert.ok(html.includes('>Dilruba Dilnasheen<'), 'the island shows the default track before any search');
      assert.ok(js.includes('30-sec preview'), 'the UI still says 30-sec preview honestly');
    });
    test('the Music app has the Spotify design markers', ()=>{
      assert.ok(css.includes('.sp{background:#121212'), 'very dark #121212 background');
      assert.ok(css.includes('#1DB954'), 'green #1DB954 accent');
      assert.ok(css.includes('.sp-now img{width:220px;height:220px'), 'a large square cover art');
      assert.ok(css.includes('.sp-ctl #sp-play{width:56px;height:56px;border-radius:50%;background:#1DB954'), 'a large circular green play button');
      assert.ok(css.includes('.sp-prog i{'), 'a thin progress bar');
      assert.ok(css.includes('.sp-row{'), 'a track list with rows');
      assert.ok(css.includes('.sp-row.playing'), 'the playing row is highlighted');
      assert.ok(js.includes('id="sp-art"'), 'the now-playing cover exists');
      assert.ok(js.includes('Up next'), 'the track list is headed Up next');
      assert.ok(!css.includes('#1DB954') || css.indexOf('#1DB954')>=css.indexOf('.sp{'), 'Spotify green only appears from the Music app block onward');
    });
    test('the island and Quick Settings show the preview track, not a synth track', ()=>{
      assert.ok(js.includes('previewTrack.trackName'), 'the island shows the preview track name');
      assert.ok(js.includes('previewTrack.artistName'), 'the island shows the preview artist');
      assert.ok(js.includes('previewTrack?previewTrack.trackName'), 'the island pill shows the preview track');
      assert.ok(js.includes("esc(tr?tr.trackName:'\\\\u2014')"), 'the Quick Settings card shows the preview track name');
      assert.ok(js.includes('30-sec preview'), 'the Quick Settings card labels it a 30-sec preview');
      assert.ok(js.includes('previewPrev()') && js.includes('previewNext()'), 'prev/next cycle the preview list');
    });
  });
"""

with open("tests/test.js") as f:
    t = f.read()
assert t.rstrip().endswith("});"), "tests/test.js does not end with the top-level describe close"
t = t.rstrip()
assert t.endswith("});")
t = t[: t.rfind("});")] + TESTS + "\n});\n"
with open("tests/test.js", "w") as f:
    f.write(t)
print("appended Repair 29 tests")

for cmd in (["node", "--check", "js/app.js"],
            ["node", "--check", "scripts/kv-worker.js"],
            ["node", "--check", "tests/test.js"]):
    subprocess.run(cmd, check=True)
print("node --check OK (Node 24)")
subprocess.run(["node", "--test", "tests/test.js"], check=True)
print("node --test OK (Node 24)")
for cmd in (["/home/hatch/workspace/tools/node20/bin/node", "--check", "js/app.js"],
            ["/home/hatch/workspace/tools/node20/bin/node", "--check", "scripts/kv-worker.js"],
            ["/home/hatch/workspace/tools/node20/bin/node", "--check", "tests/test.js"]):
    subprocess.run(cmd, check=True)
print("node --check OK (Node 20)")
subprocess.run(["/home/hatch/workspace/tools/node20/bin/node", "--test", "tests/test.js"], check=True)
print("node --test OK (Node 20)")
