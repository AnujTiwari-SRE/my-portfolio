#!/usr/bin/env python3
"""Repair 31 (2026-12-04): full songs via the official YouTube IFrame Player
API + a Spotify-style bottom "now playing" bar (user, 2026-12-04 16:21 IST).
The iTunes 30-second previews are gone. Playback is the official YouTube
IFrame Player API (free, no key needed to play): a hidden 0x0 YT.Player
driven from the Spotify-style UI. The video stays hidden — the player
shows the cover art and the Spotify UI, never a video frame. The default
song is Dilruba Dilnasheen by Rito Riba (official video 2FKcnukhIfI,
verified live via YouTube oEmbed 2026-12-04). Search uses the YouTube
Data API v3 and needs the free key in YT_API_KEY (the user creates it in
Google Cloud Console); until it is set the search box shows a clear
message and the default song still plays in full. No unofficial
YouTube-to-MP3 / ripper API is used anywhere.
The Spotify look (#121212 + #1DB954) stays only in the Music app. The
bottom bar is pinned under the scrolling content inside the Music window
(the .sp column: .sp-scroll flexes and scrolls, .sp-bar is flex:none).
Durations come from the YouTube player (getDuration) or the known track
duration (the default's 173s came from the iTunes trackTimeMillis lookup);
search results show the real duration once the player reports it, and
'—' until then. Nothing is fabricated.
Tests intentionally updated: every test that asserted the iTunes preview
behaviour (previewTrack/previewAudio/previewPlay, the iTunes search URL,
'30-sec preview', the 0:30 durations, the synth-fallback wording) now
asserts the YouTube behaviour instead. The Files preview pane is
untouched (its 'preview' identifiers are files, not music).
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
    """Replace the span from start_marker through the end of end_marker."""
    with open(path) as f:
        s = f.read()
    i = s.index(start_marker)
    j = s.index(end_marker, i) + len(end_marker)
    with open(path, "w") as f:
        f.write(s[:i] + new_text + s[j:])
    print(f"replaced span in {path}: {start_marker[:50]!r} .. {end_marker[:40]!r}")

# ---------------------------------------------------------------- js/app.js
# (1) applyVolume now drives the YouTube player.
patch("js/app.js",
      "function applyVolume(){ if(typeof previewAudio!=='undefined' && previewAudio) previewAudio.volume=soundOn()?cc.volume/100:0; }",
      "function applyVolume(){ ytSetVolume(soundOn()?cc.volume:0); }")

# (2) renderWidgetMusic -> YouTube track + ytToggle.
patch("js/app.js",
      r"""function renderWidgetMusic(){
  const el=document.getElementById('widget-music'); if(!el) return;
  const tr=previewTrack;
  const playing=previewAudio && !previewAudio.paused && previewTrack;
  el.innerHTML='<div class="wg-head"><span>'+icon('music')+' Music</span></div><p class="wg-track">'+esc(tr?tr.trackName:'\u2014')+' <span class="muted">· '+esc(tr?tr.artistName:'')+' · 30-sec preview</span></p><button class="btn small" id="wg-mu-play">'+(playing?'Pause':'Play')+'</button> <button class="btn small ghost" id="wg-mu-open">Open Player</button>';
  el.querySelector('#wg-mu-play').onclick=()=>{ if(previewAudio && !previewAudio.paused){ previewAudio.pause(); } else if(previewTrack){ previewPlay(previewTrack); } renderWidgetMusic(); };
  el.querySelector('#wg-mu-open').onclick=()=>route('music');
}""",
      r"""function renderWidgetMusic(){
  const el=document.getElementById('widget-music'); if(!el) return;
  const tr=ytTrack;
  const playing=ytPlaying();
  el.innerHTML='<div class="wg-head"><span>'+icon('music')+' Music</span></div><p class="wg-track">'+esc(tr?tr.trackName:'\u2014')+' <span class="muted">· '+esc(tr?tr.artistName:'')+' · Full song via YouTube</span></p><button class="btn small" id="wg-mu-play">'+(playing?'Pause':'Play')+'</button> <button class="btn small ghost" id="wg-mu-open">Open Player</button>';
  el.querySelector('#wg-mu-play').onclick=()=>{ ytToggle(); renderWidgetMusic(); };
  el.querySelector('#wg-mu-open').onclick=()=>route('music');
}""")

# (3) wg2Paint music section -> YouTube track + ytTime.
patch("js/app.js",
      r"""  /* Music — the real player: current preview track, play state and progress. */
  const tr=previewTrack;
  const tn=document.getElementById('wg2-track'); if(tn) tn.textContent=tr?tr.trackName:'\u2014';
  const ts=document.getElementById('wg2-track-sub'); if(ts) ts.textContent=tr?tr.artistName+' \u00b7 30-sec preview':'';
  const pvPlaying2=previewAudio && !previewAudio.paused && previewTrack;
  const pp=document.getElementById('wg2-pp'); if(pp) pp.textContent=pvPlaying2?'\u23f8':'\u25b6';
  const mus=document.getElementById('wg2-mus'); if(mus) mus.classList.toggle('playing', !!pvPlaying2);
  const prog=document.getElementById('wg2-prog');
  if(prog){ const frac=(previewAudio && previewAudio.duration)?previewAudio.currentTime/previewAudio.duration:0; prog.style.width=Math.min(100, frac*100)+'%'; }""",
      r"""  /* Music — the real player: current YouTube track, play state and progress. */
  const tr=ytTrack;
  const tn=document.getElementById('wg2-track'); if(tn) tn.textContent=tr?tr.trackName:'\u2014';
  const ts=document.getElementById('wg2-track-sub'); if(ts) ts.textContent=tr?tr.artistName+' \u00b7 Full song via YouTube':'';
  const pvPlaying2=ytPlaying();
  const pp=document.getElementById('wg2-pp'); if(pp) pp.textContent=pvPlaying2?'\u23f8':'\u25b6';
  const mus=document.getElementById('wg2-mus'); if(mus) mus.classList.toggle('playing', !!pvPlaying2);
  const prog=document.getElementById('wg2-prog');
  if(prog){ const tm=ytTime(); const frac=tm.dur>0?tm.cur/tm.dur:0; prog.style.width=Math.min(100, frac*100)+'%'; }""")

# (4) wg2Wire music actions -> ytToggle/ytPrev/ytNext.
patch("js/app.js",
      r"""    if(act){ const k=act.dataset.wg2; if(k==='pp'){ if(previewAudio && !previewAudio.paused){ previewAudio.pause(); } else if(previewTrack){ previewPlay(previewTrack); } } else if(k==='prev'){ previewPrev(); } else if(k==='next'){ previewNext(); } wg2Paint(); return; }""",
      r"""    if(act){ const k=act.dataset.wg2; if(k==='pp'){ ytToggle(); } else if(k==='prev'){ ytPrev(); } else if(k==='next'){ ytNext(); } wg2Paint(); return; }""")

# (5) Music section header + DEFAULT_TRACK (YouTube) + YT_API_KEY.
patch("js/app.js",
      r"""/* --- Music (Repair 29): the WebAudio demo synth tracks are gone (user,
   2026-12-04 16:06 IST). The only music system is the iTunes 30-second
   preview player below (previewAudio / previewTrack / previewPlay), with
   Dilruba Dilnasheen by Rito Riba as the default track. --- */
const DEFAULT_TRACK={trackId:6819312875, trackName:'Dilruba Dilnasheen', artistName:'Rito Riba & Siddhant Kaushal', collectionName:'Dilfek - EP', artworkUrl100:'https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/a5/61/9c/a5619ce1-804e-f099-26d0-43df477ff378/823375513346_Cover.jpg/100x100bb.jpg', previewUrl:'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/31/32/9e/31329e93-cc60-df8c-152a-28cbe31c5e57/mzaf_11876332998341388059.plus.aac.p.m4a', trackViewUrl:'https://music.apple.com/in/album/dilruba-dilnasheen/6819312748?i=6819312875&uo=4', trackTimeMillis:173138};""",
      r"""/* --- Music (Repair 31): the iTunes previews are gone (user,
   2026-12-04 16:21 IST — full songs now). The only music system is the
   official YouTube IFrame Player API below (ytPlayer / ytTrack / ytPlay),
   with Dilruba Dilnasheen by Rito Riba as the default track. --- */
/* Repair 31 — the YouTube Data API key (user, 2026-12-04 16:21 IST): the user
   creates a free YouTube Data API key in Google Cloud Console and pastes it
   here. Search shows a clear message until it is set; the default song
   still plays in full without it. */
const YT_API_KEY='';
/* Default track: Dilruba Dilnasheen, official YouTube video 2FKcnukhIfI
   (verified live via YouTube oEmbed 2026-12-04). The cover art is the
   iTunes artwork (600x600 variant used in the player). duration is in
   seconds — 173s came from the iTunes trackTimeMillis lookup; the YouTube
   player reports the real duration once loaded and overrides it. */
const DEFAULT_TRACK={videoId:'2FKcnukhIfI', trackName:'Dilruba Dilnasheen', artistName:'Rito Riba & Siddhant Kaushal', collectionName:'Dilfek - EP', artworkUrl100:'https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/a5/61/9c/a5619ce1-804e-f099-26d0-43df477ff378/823375513346_Cover.jpg/100x100bb.jpg', trackViewUrl:'https://www.youtube.com/watch?v=2FKcnukhIfI', duration:173};""")

# (6) The preview state line -> YouTube state.
patch("js/app.js",
      "let previewAudio=null, previewTrack=DEFAULT_TRACK, previewIv=null, previewList=[DEFAULT_TRACK], previewIdx=0;",
      "let ytTrack=DEFAULT_TRACK, ytList=[DEFAULT_TRACK], ytIdx=0, ytIv=null;")

# (7) islPaintMusic -> YouTube track + ytTime.
patch("js/app.js",
      r"""function islPaintMusic(){
  const nm=document.getElementById('di-mu-name'); if(!nm) return;
  const sb=document.getElementById('di-mu-sub'), pg=document.getElementById('di-mu-prog'), pp=document.getElementById('di-mu-play');
  const t=previewTrack;
  nm.textContent=t?t.trackName:'\u2014';
  if(sb) sb.textContent=t?t.artistName+' \u00b7 30-sec preview':'';
  const frac=(t && previewAudio && previewAudio.duration)?previewAudio.currentTime/previewAudio.duration:0;
  if(pg) pg.style.width=Math.round(frac*100)+'%';
  const playing=previewAudio && !previewAudio.paused && previewTrack;
  if(pp) pp.textContent=playing?'\u23f8':'\u25b6';
}""",
      r"""function islPaintMusic(){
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
}""")

# (8) islDoAction music actions -> ytToggle/ytPrev/ytNext.
patch("js/app.js",
      r"""  if(a==='mu-play'){ if(previewAudio && !previewAudio.paused){ previewAudio.pause(); paintIsland(); } else if(previewTrack){ previewPlay(previewTrack); } }
  else if(a==='mu-prev'){ previewPrev(); }
  else if(a==='mu-next'){ previewNext(); }""",
      r"""  if(a==='mu-play'){ ytToggle(); }
  else if(a==='mu-prev'){ ytPrev(); }
  else if(a==='mu-next'){ ytNext(); }""")

# (9) paintIsland -> ytPlaying() + ytTrack.
patch("js/app.js",
      r"""  const pvPlaying=previewAudio && !previewAudio.paused && previewTrack;
  const playing=pvPlaying;""",
      r"""  const playing=ytPlaying();""")
patch("js/app.js",
      r"""  if(ISL_CUR==='music'){
    if(nm) nm.textContent=previewTrack?previewTrack.trackName:'\u2014';
    if(st) st.textContent=previewTrack?(pvPlaying?'Playing · ':'Not playing · ')+previewTrack.artistName:'Not playing';
  }""",
      r"""  if(ISL_CUR==='music'){
    if(nm) nm.textContent=ytTrack?ytTrack.trackName:'\u2014';
    if(st) st.textContent=ytTrack?(playing?'Playing · ':'Not playing · ')+ytTrack.artistName:'Not playing';
  }""")

# (10) wireIsland play button -> ytToggle.
patch("js/app.js",
      r"""  if(btn) btn.addEventListener('click',e=>{ e.stopPropagation(); if(previewAudio && !previewAudio.paused){ previewAudio.pause(); paintIsland(); } else if(previewTrack){ previewPlay(previewTrack); } });""",
      r"""  if(btn) btn.addEventListener('click',e=>{ e.stopPropagation(); ytToggle(); });""")

# (11) The iTunes preview engine block -> the YouTube engine.
YT_ENGINE = r"""/* Repair 31 — YouTube full songs (user, 2026-12-04 16:21 IST): the iTunes
   previews are gone. Playback is the official YouTube IFrame
   Player API (free, no key needed to play): a hidden 0x0 player driven
   from the Spotify-style UI. The video stays hidden — the player shows
   the cover art and the Spotify UI, never a video frame. The default
   song is Dilruba Dilnasheen by Rito Riba (official video 2FKcnukhIfI).
   Search uses the YouTube Data API v3 and needs the free key in
   YT_API_KEY above. */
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
  if(!host){ host=document.createElement('div'); host.id='yt-player'; host.style.cssText='position:fixed;width:0;height:0;overflow:hidden;visibility:hidden;'; document.body.appendChild(host); }
  ytPlayer=new YT.Player('yt-player',{
    height:'0', width:'0', videoId:ytTrack.videoId,
    playerVars:{playsinline:1, rel:0},
    events:{
      onReady:()=>{
        ytReady=true;
        ytPlayer.setVolume(soundOn()?cc.volume:0);
        const cbs=ytReadyCbs.splice(0); cbs.forEach(cb=>cb());
        paintIsland();
      },
      onStateChange:(e)=>{
        ytState=e.data;
        if(e.data===YT_ENDED){ ytNext(); return; }
        paintIsland();
      }
    }
  });
  return ytPlayer;
}
function ytWhenReady(cb){
  if(ytReady && ytPlayer){ cb(); return; }
  ytReadyCbs.push(cb);
  ytLoadApi();
  if(window.YT && window.YT.Player) ytEnsurePlayer();
}
function ytPlaying(){ return !!(ytPlayer && ytReady && ytState===YT_PLAYING); }
function ytPlay(tr){
  const i=ytList.findIndex(x=>x.videoId===tr.videoId); if(i>=0) ytIdx=i;
  ytTrack=tr;
  ytWhenReady(()=>{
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
  ytWhenReady(()=>{
    const dur=ytPlayer.getDuration()||0;
    if(dur>0) ytPlayer.seekTo(frac*dur, true);
  });
}
function ytSetVolume(v){ if(ytPlayer && ytReady) ytPlayer.setVolume(v); }"""
replace_span("js/app.js",
            "/* Repair 18 — iTunes previews (user, 2026-12-04 13:08 IST): free, no key.",
            "function previewNext(){ if(!previewList.length) return; previewIdx=(previewIdx+1)%previewList.length; previewPlay(previewList[previewIdx]); }",
            YT_ENGINE)

# (12) openMusic -> Spotify + YouTube + bottom now-playing bar.
NEW_OPENMUSIC = r"""/* Repair 31 (user, 2026-12-04 16:21 IST): the Music app plays FULL songs
   through the official YouTube player now — the iTunes previews
   are gone. Spotify look kept (#121212 + #1DB954), with a bottom
   "now playing" bar pinned under the scrolling content, like Spotify. */
function openMusic(){
  const win=openWindow('music','Music Player','');
  const b=win.querySelector('.win-body');
  b.innerHTML='<div class="sp"><div class="sp-scroll"><div class="sp-search"><input id="mu-q" type="search" placeholder="Search songs, artists… (e.g. Arijit Singh)" aria-label="Search songs"><button class="btn" id="mu-go">Search</button></div><p class="sp-note">Full songs via YouTube — the video stays hidden, you hear the audio.</p><div class="sp-now"><img id="sp-art" src="" alt=""><div class="sp-now-meta"><b id="sp-name"></b><span id="sp-artist"></span></div><div class="sp-ctl"><button id="sp-prev" aria-label="Previous track">⏮</button><button id="sp-play" aria-label="Play or pause">▶</button><button id="sp-next" aria-label="Next track">⏭</button></div><div class="sp-prog"><i id="sp-prog" style="width:0%"></i></div><p class="sp-time" id="sp-time">0:00 / --:-- · Full song via YouTube</p><label>Volume</label><input type="range" id="sp-vol" min="0" max="100" value="80"></div><h3>Up next</h3><div id="mu-results"></div></div><div class="sp-bar"><div class="sp-bar-prog"><i id="sp-bar-prog" style="width:0%"></i></div><img id="sp-bar-art" src="" alt=""><div class="sp-bar-meta"><b id="sp-bar-name"></b><span id="sp-bar-artist"></span></div><div class="sp-bar-ctl"><button id="sp-bar-prev" aria-label="Previous track">⏮</button><button id="sp-bar-play" aria-label="Play or pause">▶</button><button id="sp-bar-next" aria-label="Next track">⏭</button></div></div></div>';
  const fmt=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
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
  };
  const renderList=(list)=>{
    const res=b.querySelector('#mu-results');
    res.innerHTML=list.map((t,i)=>'<div class="sp-row'+(ytTrack&&t.videoId===ytTrack.videoId?' playing':'')+'" data-i="'+i+'"><img src="'+esc(t.artworkUrl100||'')+'" alt=""><div class="sp-row-meta"><b>'+esc(t.trackName||'')+'</b><span>'+esc(t.artistName||'')+' · '+esc(t.collectionName||'')+'</span></div><span class="sp-row-dur">'+(t.duration?fmt(t.duration):'—')+'</span><a class="sp-store" href="'+esc(t.trackViewUrl||'')+'" target="_blank" rel="noopener" title="Open in YouTube">↗</a></div>').join('');
    res.querySelectorAll('.sp-row').forEach(x=>x.onclick=()=>{ const t=list[+x.dataset.i]; ytPlay(t); renderList(list); paintNow(); });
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
}"""
replace_span("js/app.js",
            "/* Repair 29 (user, 2026-12-04 16:06 IST): the Music app looks like Spotify",
            "  b.querySelector('#sp-vol').oninput=e=>{ cc.volume=+e.target.value; saveCc(); applyVolume(); updateTray(); };\n}",
            NEW_OPENMUSIC)

# (13) renderCcPanel: the current track + the QS music card + its buttons.
patch("js/app.js",
      "  const tr=previewTrack;",
      "  const tr=ytTrack;")
patch("js/app.js",
      r"""    +'<div class="qs-music"><span class="qs-mu-ico">'+icon('music')+'</span><span class="qs-mu-txt"><b>'+esc(tr?tr.trackName:'\u2014')+'</b><i>'+esc(tr?tr.artistName+' \u00b7 30-sec preview':'')+'</i></span><span class="qs-mu-btns"><button id="qs-mu-prev" aria-label="Previous track">\u23ee</button><button id="qs-mu-play" aria-label="Play or pause">'+((previewAudio && !previewAudio.paused && previewTrack)?'\u23f8':'\u25b6')+'</button><button id="qs-mu-next" aria-label="Next track">\u23ed</button></span></div>'""",
      r"""    +'<div class="qs-music"><span class="qs-mu-ico">'+icon('music')+'</span><span class="qs-mu-txt"><b>'+esc(tr?tr.trackName:'\u2014')+'</b><i>'+esc(tr?tr.artistName+' \u00b7 Full song via YouTube':'')+'</i></span><span class="qs-mu-btns"><button id="qs-mu-prev" aria-label="Previous track">\u23ee</button><button id="qs-mu-play" aria-label="Play or pause">'+(ytPlaying()?'\u23f8':'\u25b6')+'</button><button id="qs-mu-next" aria-label="Next track">\u23ed</button></span></div>'""")
patch("js/app.js",
      r"""  if(muPlay) muPlay.onclick=()=>{ if(previewAudio && !previewAudio.paused){ previewAudio.pause(); } else if(previewTrack){ previewPlay(previewTrack); } renderCcPanel(); renderWidgetMusic(); };
  const muPrev=b.querySelector('#qs-mu-prev');
  if(muPrev) muPrev.onclick=()=>{ previewPrev(); renderCcPanel(); renderWidgetMusic(); };
  const muNext=b.querySelector('#qs-mu-next');
  if(muNext) muNext.onclick=()=>{ previewNext(); renderCcPanel(); renderWidgetMusic(); };""",
      r"""  if(muPlay) muPlay.onclick=()=>{ ytToggle(); renderCcPanel(); renderWidgetMusic(); };
  const muPrev=b.querySelector('#qs-mu-prev');
  if(muPrev) muPrev.onclick=()=>{ ytPrev(); renderCcPanel(); renderWidgetMusic(); };
  const muNext=b.querySelector('#qs-mu-next');
  if(muNext) muNext.onclick=()=>{ ytNext(); renderCcPanel(); renderWidgetMusic(); };""")

# ---------------------------------------------------------------- index.html
# Island music pane subtitle: full song, not a 30-sec preview.
patch("index.html",
      "Rito Riba &amp; Siddhant Kaushal · 30-sec preview",
      "Rito Riba &amp; Siddhant Kaushal · Full song via YouTube")

# ---------------------------------------------------------------- css/styles.css
# The .sp column: scrolling main content above a pinned bottom bar.
patch("css/styles.css",
      ".sp{background:#121212;border-radius:16px;padding:20px;color:#fff}",
      ".sp{background:#121212;border-radius:16px;padding:20px;color:#fff;display:flex;flex-direction:column;height:100%}\n.sp-scroll{flex:1;min-height:0;overflow-y:auto}")
patch("css/styles.css",
      ".sp-prog{width:100%;height:4px;border-radius:2px;background:rgba(255,255,255,.2);overflow:hidden}",
      ".sp-prog{width:100%;height:4px;border-radius:2px;background:rgba(255,255,255,.2);overflow:hidden;cursor:pointer}")
patch("css/styles.css",
      ".sp-store:hover{color:#fff}",
      """.sp-store:hover{color:#fff}
/* Repair 31: bottom "now playing" bar, pinned under the scrolling content, like Spotify. */
.sp-bar{flex:none;display:flex;align-items:center;gap:12px;padding-top:12px;margin-top:12px;border-top:1px solid rgba(255,255,255,.1);position:relative}
.sp-bar-prog{position:absolute;top:-1px;left:0;right:0;height:3px;background:rgba(255,255,255,.15);border-radius:2px;overflow:hidden}
.sp-bar-prog i{display:block;height:100%;background:#1DB954;width:0%}
.sp-bar img{width:56px;height:56px;border-radius:6px;object-fit:cover;flex:none;background:#282828}
.sp-bar-meta{flex:1;min-width:0;display:flex;flex-direction:column;line-height:1.3}
.sp-bar-meta b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:14px}
.sp-bar-meta span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px;color:#b3b3b3}
.sp-bar-ctl{display:flex;align-items:center;gap:10px;flex:none}
.sp-bar-ctl button{background:transparent;border:0;color:#b3b3b3;font-size:16px;cursor:pointer;padding:4px}
.sp-bar-ctl button:hover{color:#fff}
.sp-bar-ctl #sp-bar-play{width:40px;height:40px;border-radius:50%;background:#1DB954;color:#000;font-size:16px;display:flex;align-items:center;justify-content:center;padding:0}
.sp-bar-ctl #sp-bar-play:hover{background:#1ed760;color:#000}""")

# ---------------------------------------------------------------- tests/test.js
with open("tests/test.js") as f:
    t = f.read()

def treplace(old, new, must=1):
    global t
    n = t.count(old)
    assert n == must, f"tests: expected {must} of {old[:70]!r}, found {n}"
    t = t.replace(old, new, 1)
    print(f"test patched: {old[:50]!r}")

# Music Player test (line ~357): iTunes preview -> YouTube full songs.
treplace("test('Music Player: iTunes previews only, Spotify look, Dilruba Dilnasheen by default (Repair 29)', () => {",
         "test('Music Player: full songs via YouTube, Spotify look, Dilruba Dilnasheen by default (Repair 31)', () => {")
treplace("for (const needle of ['function openMusic()', \"case 'music'\", 'function previewPlay(tr){', 'previewPrev()', 'previewNext()', 'Dilruba Dilnasheen', '6819312875', 'id=\"mu-q\"', 'id=\"mu-go\"', 'id=\"mu-results\"', 'id=\"sp-play\"', 'id=\"sp-art\"', 'Up next']) {",
         "for (const needle of ['function openMusic()', \"case 'music'\", 'function ytPlay(tr){', 'ytPrev()', 'ytNext()', 'Dilruba Dilnasheen', '2FKcnukhIfI', 'id=\"mu-q\"', 'id=\"mu-go\"', 'id=\"mu-results\"', 'id=\"sp-play\"', 'id=\"sp-art\"', 'Up next', 'id=\"sp-bar-play\"', \"const YT_API_KEY=''\"]) {")
# Volume tests: previewAudio.volume -> ytSetVolume.
treplace("'previewAudio.volume=soundOn()?cc.volume/100:0', \"cc.volume=+vol.value\"",
         "'ytSetVolume(soundOn()?cc.volume:0)', \"cc.volume=+vol.value\"")
treplace("assert.ok(js.includes('previewAudio.volume=soundOn()?cc.volume/100:0'), 'the player volume respects the sound flag (off = muted)');",
         "assert.ok(js.includes('ytSetVolume(soundOn()?cc.volume:0)'), 'the player volume respects the sound flag (off = muted)');")
# Music widget test: preview -> YouTube.
treplace('assert.ok(js.includes("previewPlay(previewTrack)"), \'the music widget plays through the preview player\');',
         'assert.ok(js.includes("function ytPlay(tr){"), \'the music widget plays through the YouTube player\');')
treplace('assert.ok(js.includes("previewAudio.pause()"), \'the music widget pauses the preview\');',
         'assert.ok(js.includes("ytToggle(); renderWidgetMusic();"), \'the music widget toggles the YouTube player\');')
# Music widget (wg2) test.
treplace("assert.ok(js.includes('previewTrack.trackName') && js.includes('previewAudio') && js.includes('previewPlay(') && js.includes('previewPrev()') && js.includes('previewNext()'), 'the Music widget reads the preview player (track, play state, progress)');",
         "assert.ok(js.includes('ytTrack.trackName') && js.includes('ytPlayer') && js.includes('ytPlay(') && js.includes('ytPrev()') && js.includes('ytNext()'), 'the Music widget reads the YouTube player (track, play state, progress)');")
# Island state test.
treplace('assert.ok(js.includes("(pvPlaying?\'Playing · \':\'Not playing · \')+previewTrack.artistName"), \'the island state reads Playing / Not playing with the preview artist\');',
         'assert.ok(js.includes("(playing?\'Playing · \':\'Not playing · \')+ytTrack.artistName"), \'the island state reads Playing / Not playing with the YouTube track artist\');')
# Island follows the player test.
treplace("assert.ok(js.includes('function previewPlay(tr){'), 'the island plays through previewPlay');",
         "assert.ok(js.includes('function ytPlay(tr){'), 'the island plays through ytPlay');")
treplace("assert.ok(js.includes('function previewPrev(){'), 'the island has a previous-track action');",
         "assert.ok(js.includes('function ytPrev(){'), 'the island has a previous-track action');")
treplace("assert.ok(js.includes('function previewNext(){'), 'the island has a next-track action');",
         "assert.ok(js.includes('function ytNext(){'), 'the island has a next-track action');")
treplace("assert.ok(js.includes('else if(previewTrack){ previewPlay(previewTrack); }'), 'the island play button plays/resumes the preview');",
         "assert.ok(js.includes('e.stopPropagation(); ytToggle();'), 'the island play button toggles the YouTube player');")

# Repair 18 describe -> Repair 31 (YouTube). Rewrite its four tests.
treplace("describe('Repair round 18 (user, 2026-12-04 13:08 IST): iTunes search + 30-sec previews in the Music app', ()=>{",
         "describe('Repair round 31 (user, 2026-12-04 16:21 IST): full songs via YouTube in the Music app', ()=>{")
treplace("""  test('Music app searches iTunes (Indian store, no key) and lists real songs', ()=>{
    const js = read('js/app.js');
    assert.ok(js.includes('id="mu-q"'), 'the Music app has a search box');
    assert.ok(js.includes('id="mu-go"'), 'the Music app has a Search button');
    assert.ok(js.includes('id="mu-results"'), 'the Music app has a results list');
    assert.ok(js.includes("fetch('https://itunes.apple.com/search?term='"), 'search calls the iTunes Search API directly from the browser');
    assert.ok(js.includes('media=music&entity=song&country=IN'), 'search is music-only, Indian store by default');
    assert.ok(!js.includes('ITUNES_API_KEY'), 'no API key anywhere — the API is free and keyless');
    assert.ok(js.includes("esc(t.trackName||'')"), 'results show the real track name');
    assert.ok(js.includes("esc(t.artworkUrl100||'')"), 'results show real album art');
    assert.ok(js.includes('title="Open in Apple Music"'), 'each result links back to Apple Music');
  });""",
         """  test('Music app searches YouTube (free Data API key) and lists real songs', ()=>{
    const js = read('js/app.js');
    assert.ok(js.includes('id="mu-q"'), 'the Music app has a search box');
    assert.ok(js.includes('id="mu-go"'), 'the Music app has a Search button');
    assert.ok(js.includes('id="mu-results"'), 'the Music app has a results list');
    assert.ok(js.includes("fetch('https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&maxResults=10&q='"), 'search calls the YouTube Data API v3 (music category)');
    assert.ok(js.includes("const YT_API_KEY=''"), 'the key starts empty — the user pastes their free key here');
    assert.ok(js.includes('Add your free YouTube Data API key to search'), 'search shows a clear message until the key is set');
    assert.ok(js.includes('the default song still plays in full'), 'the message says the default song still plays');
    assert.ok(js.includes("esc(t.trackName||'')"), 'results show the real track name');
    assert.ok(js.includes("esc(t.artworkUrl100||'')"), 'results show real album art');
    assert.ok(js.includes('title="Open in YouTube"'), 'each result links back to YouTube');
  });""")
treplace("""  test('previews play in a plain audio element and stop the synth engine', ()=>{
    const js = read('js/app.js');
    assert.ok(js.includes('function previewPlay(tr){'), 'previewPlay exists');
    assert.ok(js.includes('const a=new Audio();'), 'previews use a plain HTML audio element');
    assert.ok(js.includes('a.src=tr.previewUrl;'), 'the preview URL is the audio source');
    assert.ok(js.includes('function previewPlay(tr){'), 'previewPlay exists');
    assert.ok(js.includes('previewIdx'), 'previewPlay tracks the current track in the preview list');
    assert.ok(js.includes('if(previewAudio && !previewAudio.paused){ previewAudio.pause(); }'), 'the play button pauses a playing preview');
    assert.ok(js.includes('id="sp-art"'), 'the Music app has a now-playing cover (Spotify style)');
  });""",
         """  test('full songs play through the hidden YouTube player', ()=>{
    const js = read('js/app.js');
    assert.ok(js.includes('function ytPlay(tr){'), 'ytPlay exists');
    assert.ok(js.includes("tag.src='https://www.youtube.com/iframe_api'"), 'the YouTube IFrame API script is loaded lazily');
    assert.ok(js.includes('new YT.Player('), 'a YT.Player is created');
    assert.ok(js.includes('loadVideoById'), 'a track loads by video id');
    assert.ok(js.includes('ytIdx'), 'ytPlay tracks the current track in the list');
    assert.ok(js.includes('function ytToggle(){'), 'the play button toggles the YouTube player');
    assert.ok(js.includes('id="sp-art"'), 'the Music app has a now-playing cover (Spotify style)');
  });""")
treplace("""  test('the Dynamic Island shows the real track while a preview plays', ()=>{
    const js = read('js/app.js');
    assert.ok(js.includes('previewTrack.trackName'), 'the island shows the preview track name');
    assert.ok(js.includes('previewTrack.artistName'), 'the island shows the preview artist');
    assert.ok(js.includes("(pvPlaying?'Playing · ':'Not playing · ')+previewTrack.artistName"), 'the island shows Playing / Not playing with the preview artist');
    assert.ok(js.includes('else if(previewTrack){ previewPlay(previewTrack); }'), 'the island play button resumes the picked preview');
  });""",
         """  test('the Dynamic Island shows the real track while a YouTube song plays', ()=>{
    const js = read('js/app.js');
    assert.ok(js.includes('ytTrack.trackName'), 'the island shows the YouTube track name');
    assert.ok(js.includes('ytTrack.artistName'), 'the island shows the YouTube track artist');
    assert.ok(js.includes("(playing?'Playing · ':'Not playing · ')+ytTrack.artistName"), 'the island shows Playing / Not playing with the YouTube artist');
    assert.ok(js.includes('e.stopPropagation(); ytToggle();'), 'the island play button toggles the YouTube player');
  });""")
treplace("""  test('the synth tracks are gone — previews are the only music (Repair 29)', ()=>{
    const js = read('js/app.js');
    for (const gone of ['MUSIC_TRACKS', 'musicStart', 'musicStop', 'musicPlaying', 'musicTotalBeats', 'musicSchedule', 'musicCtx', 'Demo synth tracks', 'id="mu-list"', 'id="mu-vol"', 'id="mu-name"', 'id="mu-play"', 'id="mu-prev"', 'id="mu-next"', 'id="mu-prog"', 'id="mu-time"']) {
      assert.ok(!js.includes(gone), `the synth is gone — still found: ${gone}`);
    }
    assert.ok(js.includes('Dilruba Dilnasheen'), 'the default track is Dilruba Dilnasheen');
  });""",
         """  test('the iTunes previews are gone — YouTube is the only music (Repair 31)', ()=>{
    const js = read('js/app.js');
    for (const gone of ['MUSIC_TRACKS', 'musicStart', 'musicStop', 'musicPlaying', 'musicTotalBeats', 'musicSchedule', 'musicCtx', 'Demo synth tracks', 'id="mu-list"', 'id="mu-vol"', 'id="mu-name"', 'id="mu-play"', 'id="mu-prev"', 'id="mu-next"', 'id="mu-prog"', 'id="mu-time"', 'previewUrl', 'previewAudio', 'previewPlay', 'previewTrack', 'previewList', 'previewIdx', 'itunes.apple.com', '30-sec preview', '30-second preview']) {
      assert.ok(!js.includes(gone), `the iTunes previews are gone — still found: ${gone}`);
    }
    assert.ok(js.includes('Dilruba Dilnasheen'), 'the default track is Dilruba Dilnasheen');
    assert.ok(js.includes("videoId:'2FKcnukhIfI'"), 'the default song is the official YouTube video');
  });""")

# Repair 29 describe: the default-track test -> YouTube.
treplace("""    test('Dilruba Dilnasheen is the default preview track', ()=>{
      assert.ok(js.includes('trackId:6819312875'), 'the default track id is 6819312875');
      assert.ok(js.includes("trackName:'Dilruba Dilnasheen'"), 'the default track is Dilruba Dilnasheen');
      assert.ok(js.includes("artistName:'Rito Riba & Siddhant Kaushal'"), 'the default artist is Rito Riba & Siddhant Kaushal');
      assert.ok(js.includes('previewUrl:'), 'the default track has a preview URL');
      assert.ok(js.includes('mzaf_11876332998341388059.plus.aac.p.m4a'), 'the preview URL is the iTunes audio asset');
      assert.ok(js.includes('previewTrack=DEFAULT_TRACK'), 'the default track is set at boot');
      assert.ok(js.includes('previewList=[DEFAULT_TRACK]'), 'the preview list starts with the default track');
      assert.ok(html.includes('>Dilruba Dilnasheen<'), 'the island shows the default track before any search');
      assert.ok(js.includes('30-sec preview'), 'the UI still says 30-sec preview honestly');
    });""",
         """    test('Dilruba Dilnasheen is the default YouTube track', ()=>{
      assert.ok(js.includes("videoId:'2FKcnukhIfI'"), 'the default video is the official YouTube video');
      assert.ok(js.includes("trackName:'Dilruba Dilnasheen'"), 'the default track is Dilruba Dilnasheen');
      assert.ok(js.includes("artistName:'Rito Riba & Siddhant Kaushal'"), 'the default artist is Rito Riba & Siddhant Kaushal');
      assert.ok(js.includes("trackViewUrl:'https://www.youtube.com/watch?v=2FKcnukhIfI'"), 'the default track links to YouTube');
      assert.ok(js.includes('ytTrack=DEFAULT_TRACK'), 'the default track is set at boot');
      assert.ok(js.includes('ytList=[DEFAULT_TRACK]'), 'the track list starts with the default track');
      assert.ok(html.includes('>Dilruba Dilnasheen<'), 'the island shows the default track before any search');
      assert.ok(js.includes('Full song via YouTube'), 'the UI says full song via YouTube, not 30-sec preview');
      assert.ok(!js.includes('30-sec preview'), 'no 30-sec preview language remains');
    });""")

# The island-logic test slices the island code between two markers; the
# Repair 18 block is gone, so the slice now ends at the Repair 31 block.
treplace("const islJs = js.slice(js.indexOf('/* Repair 17'), js.indexOf('/* Repair 18'));",
         "const islJs = js.slice(js.indexOf('/* Repair 17'), js.indexOf('/* Repair 31 — YouTube full songs'));")
# The Repair 29 describe's last test still asserted the preview track.
treplace("""    test('the island and Quick Settings show the preview track, not a synth track', ()=>{
      assert.ok(js.includes('previewTrack.trackName'), 'the island shows the preview track name');
      assert.ok(js.includes('previewTrack.artistName'), 'the island shows the preview artist');
      assert.ok(js.includes('previewTrack?previewTrack.trackName'), 'the island pill shows the preview track');
      assert.ok(js.includes("esc(tr?tr.trackName:'\\\\u2014')"), 'the Quick Settings card shows the preview track name');
      assert.ok(js.includes('30-sec preview'), 'the Quick Settings card labels it a 30-sec preview');
      assert.ok(js.includes('previewPrev()') && js.includes('previewNext()'), 'prev/next cycle the preview list');
    });""",
         """    test('the island and Quick Settings show the YouTube track, not a synth track', ()=>{
      assert.ok(js.includes('ytTrack.trackName'), 'the island shows the YouTube track name');
      assert.ok(js.includes('ytTrack.artistName'), 'the island shows the YouTube track artist');
      assert.ok(js.includes('ytTrack?ytTrack.trackName'), 'the island pill shows the YouTube track');
      assert.ok(js.includes("esc(tr?tr.trackName:'\\\\u2014')"), 'the Quick Settings card shows the YouTube track name');
      assert.ok(js.includes('Full song via YouTube'), 'the Quick Settings card labels it a full song via YouTube');
      assert.ok(js.includes('ytPrev()') && js.includes('ytNext()'), 'prev/next cycle the YouTube list');
    });""")

with open("tests/test.js", "w") as f:
    f.write(t)
print("updated Repair 29/31 tests")

TESTS = """
  // ------------------------------------------------ Repair round 31 (2026-12-04)
  describe('Repair round 31: full songs via the YouTube player + bottom now-playing bar', ()=>{
    const js = read('js/app.js');
    const css = read('css/styles.css');
    test('the YouTube player is wired (iframe_api, YT.Player, default video, empty key)', ()=>{
      assert.ok(js.includes("tag.src='https://www.youtube.com/iframe_api'"), 'the IFrame API script is loaded');
      assert.ok(js.includes('new YT.Player('), 'a YT.Player is created');
      assert.ok(js.includes("videoId:'2FKcnukhIfI'"), 'the default song is the official Dilruba Dilnasheen video');
      assert.ok(js.includes("const YT_API_KEY=''"), 'the YouTube Data API key constant exists and is empty');
      assert.ok(js.includes('function ytPlay(tr){'), 'ytPlay exists');
      assert.ok(js.includes('function ytToggle(){'), 'ytToggle exists');
      assert.ok(js.includes('function ytPrev(){'), 'ytPrev exists');
      assert.ok(js.includes('function ytNext(){'), 'ytNext exists');
      assert.ok(js.includes('loadVideoById'), 'tracks load by video id');
      assert.ok(js.includes('YT_ENDED'), 'the player auto-advances when a song ends');
      assert.ok(!js.includes('previewAudio') && !js.includes('previewPlay') && !js.includes('itunes.apple.com'), 'no iTunes preview playback remains');
    });
    test('the bottom now-playing bar exists in the Music app', ()=>{
      assert.ok(js.includes('class="sp-bar"'), 'the bar markup is in the Music app');
      assert.ok(js.includes('id="sp-bar-art"'), 'the bar has a small cover');
      assert.ok(js.includes('id="sp-bar-name"'), 'the bar shows the track name');
      assert.ok(js.includes('id="sp-bar-artist"'), 'the bar shows the artist');
      assert.ok(js.includes('id="sp-bar-play"'), 'the bar has a play/pause button');
      assert.ok(js.includes('id="sp-bar-prev"'), 'the bar has a previous button');
      assert.ok(js.includes('id="sp-bar-next"'), 'the bar has a next button');
      assert.ok(js.includes('id="sp-bar-prog"'), 'the bar has a thin progress line');
      assert.ok(css.includes('.sp-bar{'), 'the bar is styled');
      assert.ok(css.includes('.sp-bar img{width:56px;height:56px'), 'the bar cover is 56px');
      assert.ok(css.includes('.sp-scroll{flex:1;min-height:0;overflow-y:auto}'), 'the main content scrolls above the bar');
      assert.ok(css.includes('color:#fff;display:flex;flex-direction:column;height:100%}'), 'the Music app is a column with the bar pinned at the bottom');
    });
    test('the progress shows the full song duration and seeking works', ()=>{
      assert.ok(js.includes('getDuration()'), 'the duration comes from the YouTube player');
      assert.ok(js.includes('getCurrentTime()'), 'the elapsed time comes from the YouTube player');
      assert.ok(js.includes('function ytSeek(frac){'), 'seeking exists');
      assert.ok(js.includes('seekTo(frac*dur, true)'), 'seeking calls the player seekTo');
      assert.ok(js.includes("b.querySelector('.sp-prog').onclick"), 'clicking the progress bar seeks');
      assert.ok(!js.includes('0:30'), 'no 0:30 preview duration remains in the Music app');
    });
    test('the island, Quick Settings and widgets show the YouTube track', ()=>{
      assert.ok(js.includes('ytTrack.trackName'), 'the island shows the YouTube track name');
      assert.ok(js.includes('ytTrack.artistName'), 'the island shows the YouTube track artist');
      assert.ok(js.includes('Full song via YouTube'), 'the track is labelled a full song via YouTube');
      assert.ok(js.includes('function ytPlaying(){'), 'a single ytPlaying() answers the play state everywhere');
    });
    test('search shows the clear add-your-key message while YT_API_KEY is empty', ()=>{
      assert.ok(js.includes('Add your free YouTube Data API key to search'), 'the key message is shown');
      assert.ok(js.includes('the default song still plays in full'), 'the message says the default song still plays');
      assert.ok(js.includes('if(!YT_API_KEY){'), 'the search checks for the key first');
      assert.ok(js.includes('youtube/v3/search?part=snippet&type=video&videoCategoryId=10'), 'search uses the YouTube Data API v3 music category');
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
print("appended Repair 31 tests")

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
