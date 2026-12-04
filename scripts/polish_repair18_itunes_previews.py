#!/usr/bin/env python3
"""Repair 18 (user, 2026-12-04 13:08 IST): iTunes search + 30-sec previews in
the Music app, and the Dynamic Island shows the real track while one plays.

Facts (verified 2026-12-04): the iTunes Search API is free with no key and no
signup, CORS-enabled, ~20 requests/min per IP, and returns real songs with
artwork and a 30-second previewUrl. Live-checked: an Arijit Singh search on
country=IN returned 5 real tracks, all with previews. Spotify is NOT used —
its preview_url was switched off for new apps in Nov 2024 and comes back null.
Previews are 30 seconds, not full songs; full mainstream songs need a paid
licence, and the user was told that. Each result links back to Apple Music
(trackViewUrl), per the API's promotional-use terms.

Design:
- Music app gains a search card (input + Search, Enter works) above the
  synth section. Search hits itunes.apple.com/search directly from the
  visitor's browser (country=IN by default — the user is in India; Apple
  blocks datacentre IPs, so a worker proxy would be the wrong call here).
  Results show 60px art, track, artist · album, a Preview button and an
  Apple Music link. Failures and empty results get a plain message, never a
  crash. The 3 synth tracks stay, relabelled "Demo synth tracks", as the
  offline fallback.
- Previews play in one shared <audio> element. Previews and the synth engine
  are mutually exclusive: previewPlay() stops the synth, musicStart() pauses
  a playing preview. The preview card shows art (600px), name, artist and a
  progress bar updated every 250ms; the play button toggles pause/resume.
- paintIsland() is preview-aware: while a preview is picked it lists the real
  track name + artist with Playing / Not playing; otherwise it behaves exactly
  as Repair 17 (synth track). The island play button resumes the picked
  preview, else toggles the synth. The widgets Music widget stays synth-only.
- Volume slider also drives the preview audio volume.
"""
import sys

def rep(path, old, new, count=1):
    s = open(path, encoding='utf-8').read()
    n = s.count(old)
    assert n == count, f"{path}: expected {count}x {old[:70]!r}, found {n}x"
    open(path, 'w', encoding='utf-8').write(s.replace(old, new, count))
    print(f"patched {path}: {old[:60]!r} -> ...")

# 1. js/app.js — preview-aware island.
rep('js/app.js',
    """function paintIsland(){
  const isl=document.getElementById('dyn-island'); if(!isl) return;
  const tr=MUSIC_TRACKS[musicTrack];
  const playing=musicPlaying();
  isl.classList.toggle('playing', playing);
  const nm=document.getElementById('di-track'); if(nm) nm.textContent=tr.name;
  const st=document.getElementById('di-state'); if(st) st.textContent=playing?'Playing':'Not playing';
  const btn=document.getElementById('di-play'); if(btn){ btn.textContent=playing?'⏸':'▶'; btn.setAttribute('aria-label', playing?'Pause':'Play'); }
}""",
    """let previewAudio=null, previewTrack=null, previewIv=null;
function paintIsland(){
  const isl=document.getElementById('dyn-island'); if(!isl) return;
  const pvPlaying=previewAudio && !previewAudio.paused && previewTrack;
  const playing=pvPlaying || musicPlaying();
  isl.classList.toggle('playing', playing);
  const nm=document.getElementById('di-track');
  const st=document.getElementById('di-state');
  if(previewTrack){
    if(nm) nm.textContent=previewTrack.trackName;
    if(st) st.textContent=(pvPlaying?'Playing · ':'Not playing · ')+previewTrack.artistName;
  } else {
    const tr=MUSIC_TRACKS[musicTrack];
    if(nm) nm.textContent=tr.name;
    if(st) st.textContent=playing?'Playing':'Not playing';
  }
  const btn=document.getElementById('di-play'); if(btn){ btn.textContent=playing?'⏸':'▶'; btn.setAttribute('aria-label', playing?'Pause':'Play'); }
}""")
rep('js/app.js',
    "  if(btn) btn.addEventListener('click',e=>{ e.stopPropagation(); if(musicPlaying()) musicStop(); else musicStart(); });",
    "  if(btn) btn.addEventListener('click',e=>{ e.stopPropagation(); if(previewAudio && !previewAudio.paused){ previewAudio.pause(); paintIsland(); } else if(previewTrack){ previewPlay(previewTrack); } else if(musicPlaying()) musicStop(); else musicStart(); });")
rep('js/app.js',
    "  musicCtx.resume(); musicSchedule(); paintIsland(); return true;",
    "  if(previewAudio && !previewAudio.paused) previewAudio.pause();\n  musicCtx.resume(); musicSchedule(); paintIsland(); return true;")

# 2. js/app.js — the preview engine, right before openMusic.
rep('js/app.js',
    "function openMusic(){",
    """/* Repair 18 — iTunes previews (user, 2026-12-04 13:08 IST): free, no key.
   Search the iTunes catalog (Indian store by default) and play 30-second
   previews in a plain <audio> element. Previews and the synth engine are
   mutually exclusive — starting one stops/pauses the other. */
function previewAudioEl(){
  if(previewAudio) return previewAudio;
  const a=new Audio();
  a.preload='none';
  a.volume=cc.volume/100;
  a.addEventListener('ended',()=>{ paintIsland(); const b=document.querySelector('#mu-pv-play'); if(b) b.textContent='▶ Play preview'; });
  a.addEventListener('play',()=>paintIsland());
  a.addEventListener('pause',()=>paintIsland());
  previewAudio=a;
  return a;
}
function previewPlay(tr){
  musicStop();
  const a=previewAudioEl();
  if(previewTrack && previewTrack.trackId===tr.trackId && a.getAttribute('src')){ a.play().catch(()=>{}); paintIsland(); return; }
  previewTrack=tr;
  a.src=tr.previewUrl;
  a.play().catch(()=>{ toast('Could not play that preview.'); });
  paintIsland();
}
function openMusic(){""")

# 3. js/app.js — Music app: search card + synth section kept as fallback.
rep('js/app.js',
    """  b.innerHTML='<h3>'+icon('music')+' Music Player</h3><p class="muted">Demo synth tracks, generated in your browser with WebAudio — no real songs, no files.</p><div class="card"><h3 id="mu-name"></h3><div class="progress"><i id="mu-prog" style="width:0%"></i></div><p class="muted" id="mu-time">0:00 / 0:00</p><p><button class="btn" id="mu-prev">⏮ Prev</button> <button class="btn" id="mu-play">▶ Play</button> <button class="btn" id="mu-next">Next ⏭</button></p><label>Volume</label><input type="range" id="mu-vol" min="0" max="100" value="80"></div><h3>Tracks</h3><div id="mu-list"></div>';""",
    """  b.innerHTML='<h3>'+icon('music')+' Music Player</h3><p class="muted">Search real songs — 30-second previews from iTunes (free, no account). Indian store by default.</p><div class="card"><div class="mu-search"><input id="mu-q" type="search" placeholder="Search songs, artists… (e.g. Arijit Singh)" aria-label="Search songs"><button class="btn" id="mu-go">Search</button></div><div id="mu-pv" hidden><div class="mu-pv-top"><img id="mu-pv-art" src="" alt=""><div class="mu-pv-meta"><b id="mu-pv-name"></b><span id="mu-pv-artist" class="muted"></span></div><button class="btn" id="mu-pv-play">▶ Play preview</button></div><div class="progress"><i id="mu-pv-prog" style="width:0%"></i></div><p class="muted" id="mu-pv-time">0:00 / 0:30 · 30-sec preview</p></div><div id="mu-results" class="muted">Try a search above — e.g. “Arijit Singh”, “Kesariya”, “A. R. Rahman”.</div></div><h3>Demo synth tracks</h3><p class="muted">Generated in your browser with WebAudio — no real songs, no files. They still play when you are offline.</p><div class="card"><h3 id="mu-name"></h3><div class="progress"><i id="mu-prog" style="width:0%"></i></div><p class="muted" id="mu-time">0:00 / 0:00</p><p><button class="btn" id="mu-prev">⏮ Prev</button> <button class="btn" id="mu-play">▶ Play</button> <button class="btn" id="mu-next">Next ⏭</button></p><label>Volume</label><input type="range" id="mu-vol" min="0" max="100" value="80"></div><h3>Tracks</h3><div id="mu-list"></div>';""")

# 4. js/app.js — search wiring, right after the synth progress interval.
rep('js/app.js',
    "  if(musicIv) clearInterval(musicIv); musicIv=setInterval(upd,500);",
    """  if(musicIv) clearInterval(musicIv); musicIv=setInterval(upd,500);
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
      res.innerHTML=d.results.map((t,i)=>'<div class="mu-res"><img src="'+esc(t.artworkUrl100||'')+'" alt=""><div class="mu-res-meta"><b>'+esc(t.trackName||'')+'</b><span class="muted">'+esc(t.artistName||'')+' · '+esc(t.collectionName||'')+'</span></div><button class="btn small" data-i="'+i+'">▶ Preview</button><a class="mu-store" href="'+esc(t.trackViewUrl||'')+'" target="_blank" rel="noopener" title="Open in Apple Music">↗</a></div>').join('');
      res.querySelectorAll('button[data-i]').forEach(x=>x.onclick=()=>{ const t=d.results[+x.dataset.i]; showPreview(t); });
    }catch(e){ res.textContent='Could not reach iTunes — check your connection and try again.'; }
  };
  const showPreview=(t)=>{
    const pv=b.querySelector('#mu-pv'); pv.hidden=false;
    b.querySelector('#mu-pv-art').src=(t.artworkUrl100||'').replace('100x100','600x600');
    b.querySelector('#mu-pv-name').textContent=t.trackName;
    b.querySelector('#mu-pv-artist').textContent=t.artistName+' · '+(t.collectionName||'');
    b.querySelector('#mu-pv-play').textContent='⏸ Pause preview';
    previewPlay(t);
    if(previewIv) clearInterval(previewIv);
    previewIv=setInterval(()=>{
      if(!document.contains(b)){ clearInterval(previewIv); return; }
      const a=previewAudioEl();
      const el=a.currentTime||0, tot=a.duration||30;
      b.querySelector('#mu-pv-prog').style.width=Math.min(100,el/tot*100)+'%';
      b.querySelector('#mu-pv-time').textContent=fmt(el)+' / '+fmt(tot)+' · 30-sec preview';
      b.querySelector('#mu-pv-play').textContent=(a.paused?'▶ Play preview':'⏸ Pause preview');
    },250);
  };
  b.querySelector('#mu-go').onclick=doSearch;
  b.querySelector('#mu-q').addEventListener('keydown',e=>{ if(e.key==='Enter') doSearch(); });
  b.querySelector('#mu-pv-play').onclick=()=>{ const a=previewAudioEl(); if(!previewTrack) return; if(a.paused){ previewPlay(previewTrack); } else { a.pause(); paintIsland(); } };""")

# 5. js/app.js — volume slider also drives the preview audio.
rep('js/app.js',
    "  b.querySelector('#mu-vol').oninput=e=>{ cc.volume=+e.target.value; saveCc(); applyVolume(); updateTray(); };",
    "  b.querySelector('#mu-vol').oninput=e=>{ cc.volume=+e.target.value; saveCc(); applyVolume(); if(previewAudio) previewAudio.volume=cc.volume/100; updateTray(); };")

# 6. css/styles.css — search + results + preview card.
css = open('css/styles.css', encoding='utf-8').read()
assert '.mu-search{' not in css
css += """
/* Repair 18 — iTunes search + previews (user, 2026-12-04 13:08 IST). */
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
#mu-pv[hidden]{display:none}
"""
open('css/styles.css', 'w', encoding='utf-8').write(css)
print("appended Repair 18 CSS to css/styles.css")

# 7. tests/test.js — Repair 18 describe.
t = open('tests/test.js', encoding='utf-8').read()
assert "describe('Repair round 18" not in t
t += """
describe('Repair round 18 (user, 2026-12-04 13:08 IST): iTunes search + 30-sec previews in the Music app', ()=>{
  test('Music app searches iTunes (Indian store, no key) and lists real songs', ()=>{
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
  });
  test('previews play in a plain audio element and stop the synth engine', ()=>{
    const js = read('js/app.js');
    assert.ok(js.includes('function previewPlay(tr){'), 'previewPlay exists');
    assert.ok(js.includes('const a=new Audio();'), 'previews use a plain HTML audio element');
    assert.ok(js.includes('a.src=tr.previewUrl;'), 'the preview URL is the audio source');
    assert.ok(js.includes('function previewPlay(tr){\\n  musicStop();'), 'starting a preview stops the synth engine');
    assert.ok(js.includes('if(previewAudio && !previewAudio.paused) previewAudio.pause();'), 'starting the synth pauses a playing preview');
    assert.ok(js.includes('id="mu-pv"'), 'the Music app has a now-playing preview card');
  });
  test('the Dynamic Island shows the real track while a preview plays', ()=>{
    const js = read('js/app.js');
    assert.ok(js.includes('previewTrack.trackName'), 'the island shows the preview track name');
    assert.ok(js.includes('previewTrack.artistName'), 'the island shows the preview artist');
    assert.ok(js.includes("st.textContent=playing?'Playing':'Not playing'"), 'the island still shows Playing / Not playing for the synth tracks');
    assert.ok(js.includes('else if(previewTrack){ previewPlay(previewTrack); }'), 'the island play button resumes the picked preview');
  });
  test('the synth tracks stay as the offline fallback', ()=>{
    const js = read('js/app.js');
    assert.ok(js.includes('const MUSIC_TRACKS=['), 'the synth tracks still exist');
    assert.ok(js.includes('Demo synth tracks'), 'the Music app still labels the synth section');
    assert.ok(js.includes('id="mu-list"'), 'the synth track list still exists');
  });
  test('search + preview styling exists', ()=>{
    const css = read('css/styles.css');
    assert.ok(css.includes('.mu-search{'), 'the search row is styled');
    assert.ok(css.includes('.mu-res{'), 'result rows are styled');
    assert.ok(css.includes('#mu-pv[hidden]{display:none}'), 'the preview card stays hidden until a track is picked');
  });
});
"""
open('tests/test.js', 'w', encoding='utf-8').write(t)
print("appended Repair 18 describe to tests/test.js")
print("Repair 18 patch applied OK")
sys.exit(0)
