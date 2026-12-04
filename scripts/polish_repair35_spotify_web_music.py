#!/usr/bin/env python3
"""Repair 35 (2026-12-04): the Music app looks like the real Spotify web
player (open.spotify.com) — three-part layout, all functionality kept.

The user asked (2026-12-04 17:23 IST): "Make the music app more real just
similar to how the browser spotify open." The app is restructured into the
Spotify web layout:
  1. LEFT SIDEBAR (.sp-side, 220px, #000): "Music" brand, nav Home/Search,
     and a "Your Library" list (#sp-lib) of the current queue (ytList) as
     compact rows. Clicking a library row plays that track. Home scrolls
     the main area to the top; Search focuses #mu-q.
  2. MAIN AREA (.sp-main, flex 1, scrolls): a greeting ("Good morning" /
     "Good afternoon" / "Good evening" from the hour), the search box, the
     note, the now-playing detail as a HORIZONTAL hero (art ~180px left,
     meta + controls + progress + time right), then "Up next" + #mu-results.
  3. BOTTOM BAR (.sp-bar, already pinned): kept, and the volume control
     moves into it on the right (speaker glyph + #sp-vol). The volume
     label+slider leave .sp-now.

Preserved exactly: every player id (#mu-q, #mu-go, #mu-results, #sp-art,
#sp-name, #sp-artist, #sp-prev, #sp-play, #sp-next, #sp-prog, #sp-time,
#sp-vol, #sp-bar-art, #sp-bar-name, #sp-bar-artist, #sp-bar-prev,
#sp-bar-play, #sp-bar-next, #sp-bar-prog), paintNow(), renderList(),
doSearch(), the yt* engine, the 250ms paint interval, click-to-seek, and
the volume oninput handler. renderList also renders #sp-lib from the same
list, and paintNow highlights the playing library row too (needed because
the ENDED auto-advance calls ytNext() without renderList). Search still
uses the YouTube Data API v3 with YT_API_KEY and the same fallback message.
Default track is still Dilruba Dilnasheen. The note stays.

Palette: Spotify dark #121212 + green #1DB954 (the named exception — the
Music app does NOT use our Aero cyan). No Spotify logo, brand assets, or
trademark in the UI text; the brand heading is just "Music".

Responsive: below 560px viewport width the sidebar hides (.sp-side
display:none) so the player works on a phone.

Run: python3 scripts/polish_repair35_spotify_web_music.py
Then: node --check js/app.js && node --check scripts/kv-worker.js &&
      node --check tests/test.js && node --test tests/test.js
      (and the same with ~/workspace/tools/node20/bin/node)
"""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent


def replace(path, old, new, count=1):
    p = ROOT / path
    s = p.read_text()
    n = s.count(old)
    assert n == count, f"{path}: expected {count} occurrence(s) of {old[:70]!r}..., found {n}"
    p.write_text(s.replace(old, new))


def replace_line(path, startswith, new_line):
    """Replace the whole line that starts with `startswith` (unique)."""
    p = ROOT / path
    lines = p.read_text().splitlines(keepends=True)
    hits = [i for i, ln in enumerate(lines) if ln.startswith(startswith)]
    assert len(hits) == 1, f"{path}: expected 1 line starting with {startswith!r}, found {len(hits)}"
    i = hits[0]
    old = lines[i]
    lines[i] = new_line
    p.write_text(''.join(lines))
    return old


# ---------------------------------------------------------------- js/app.js
# (1) Greeting, computed from the hour, before the markup.
replace('js/app.js',
    "function openMusic(){\n  const win=openWindow('music','Music Player','');\n  const b=win.querySelector('.win-body');\n",
    "function openMusic(){\n  const win=openWindow('music','Music Player','');\n  const b=win.querySelector('.win-body');\n  const hr=new Date().getHours();\n  const greet=hr<12?'Good morning':hr<18?'Good afternoon':'Good evening';\n")

# (2) The markup: sidebar + main + bottom bar. The old line is replaced whole
# (found by its unique prefix); verify it is the old single-pane layout first.
old_inner = replace_line('js/app.js', "  b.innerHTML='<div class=\"sp\">",
    """  b.innerHTML='<div class="sp"><div class="sp-body"><div class="sp-side"><div class="sp-brand">Music</div><div class="sp-nav"><button class="sp-nav-it" data-nav="home">Home</button><button class="sp-nav-it" data-nav="search">Search</button></div><div class="sp-lib-h">Your Library</div><div id="sp-lib"></div></div><div class="sp-main"><div class="sp-greet" id="sp-greet">'+greet+'</div><div class="sp-search"><input id="mu-q" type="search" placeholder="Search songs, artists… (e.g. Arijit Singh)" aria-label="Search songs"><button class="btn" id="mu-go">Search</button></div><p class="sp-note">Full songs via YouTube — the video stays hidden, you hear the audio.</p><div class="sp-now"><img id="sp-art" src="" alt=""><div class="sp-now-right"><div class="sp-now-meta"><b id="sp-name"></b><span id="sp-artist"></span></div><div class="sp-ctl"><button id="sp-prev" aria-label="Previous track">⏮</button><button id="sp-play" aria-label="Play or pause">▶</button><button id="sp-next" aria-label="Next track">⏭</button></div><div class="sp-prog"><i id="sp-prog" style="width:0%"></i></div><p class="sp-time" id="sp-time">0:00 / --:-- · Full song via YouTube</p></div></div><h3>Up next</h3><div id="mu-results"></div></div></div><div class="sp-bar"><div class="sp-bar-prog"><i id="sp-bar-prog" style="width:0%"></i></div><img id="sp-bar-art" src="" alt=""><div class="sp-bar-meta"><b id="sp-bar-name"></b><span id="sp-bar-artist"></span></div><div class="sp-bar-ctl"><button id="sp-bar-prev" aria-label="Previous track">⏮</button><button id="sp-bar-play" aria-label="Play or pause">▶</button><button id="sp-bar-next" aria-label="Next track">⏭</button></div><div class="sp-bar-vol"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 9v6h4l5 5V4L7 9H3z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M16 8a5 5 0 0 1 0 8M18.5 5.5a9 9 0 0 1 0 13"/></svg><input type="range" id="sp-vol" min="0" max="100" value="80" aria-label="Volume"></div></div></div>';
""")
assert 'sp-scroll' in old_inner and 'sp-vol' in old_inner, 'the replaced line was not the old single-pane Music markup'

# (3) paintNow: also highlight the playing track in the library. This is
# needed because the ENDED auto-advance calls ytNext() without renderList,
# so the 250ms paint is what keeps the library highlight fresh.
replace('js/app.js',
    "    const durSpan=b.querySelector('.sp-row.playing .sp-row-dur');\n    if(durSpan && t.duration) durSpan.textContent=fmt(t.duration);\n  };",
    "    const durSpan=b.querySelector('.sp-row.playing .sp-row-dur');\n    if(durSpan && t.duration) durSpan.textContent=fmt(t.duration);\n    b.querySelectorAll('#sp-lib .sp-lib-row').forEach(r=>{ const lt=ytList[+r.dataset.i]; r.classList.toggle('playing', !!(lt&&ytTrack&&lt.videoId===ytTrack.videoId)); });\n  };")

# (4) renderList: also render the library (#sp-lib) from the same list.
# Clicking a library row plays that track, exactly like a .sp-row.
replace('js/app.js',
    "    res.querySelectorAll('.sp-row').forEach(x=>x.onclick=()=>{ const t=list[+x.dataset.i]; ytPlay(t); renderList(list); paintNow(); });\n  };",
    "    res.querySelectorAll('.sp-row').forEach(x=>x.onclick=()=>{ const t=list[+x.dataset.i]; ytPlay(t); renderList(list); paintNow(); });\n"
    "    const lib=b.querySelector('#sp-lib');\n"
    "    if(lib){\n"
    "      lib.innerHTML=list.map((t,i)=>'<div class=\"sp-lib-row'+(ytTrack&&t.videoId===ytTrack.videoId?' playing':'')+'\" data-i=\"'+i+'\"><img src=\"'+esc(t.artworkUrl100||'')+'\" alt=\"\"><div class=\"sp-lib-meta\"><b>'+esc(t.trackName||'')+'</b><span>'+esc(t.artistName||'')+'</span></div></div>').join('');\n"
    "      lib.querySelectorAll('.sp-lib-row').forEach(x=>x.onclick=()=>{ const t=list[+x.dataset.i]; ytPlay(t); renderList(list); paintNow(); });\n"
    "    }\n"
    "  };")

# (5) Nav handlers: Home scrolls the main area to the top, Search focuses
# the search input. Wired after the volume handler (the volume wiring itself
# is unchanged — #sp-vol still lives in the same window body, now in the bar).
replace('js/app.js',
    "  b.querySelector('#sp-vol').value=cc.volume;\n  b.querySelector('#sp-vol').oninput=e=>{ cc.volume=+e.target.value; saveCc(); applyVolume(); updateTray(); };\n}",
    "  b.querySelector('#sp-vol').value=cc.volume;\n  b.querySelector('#sp-vol').oninput=e=>{ cc.volume=+e.target.value; saveCc(); applyVolume(); updateTray(); };\n"
    "  const navHome=b.querySelector('[data-nav=\"home\"]');\n"
    "  if(navHome) navHome.onclick=()=>{ const m=b.querySelector('.sp-main'); if(m) m.scrollTop=0; };\n"
    "  const navSearch=b.querySelector('[data-nav=\"search\"]');\n"
    "  if(navSearch) navSearch.onclick=()=>{ const q=b.querySelector('#mu-q'); if(q) q.focus(); };\n}")

# ---------------------------------------------------------------- css/styles.css
# (1) .sp: no padding any more (the sidebar is flush); overflow hidden so
# the black sidebar stays inside the rounded corners.
replace('css/styles.css',
    '.sp{background:#121212;border-radius:16px;padding:20px;color:#fff;display:flex;flex-direction:column;height:100%}',
    '.sp{background:#121212;border-radius:16px;color:#fff;display:flex;flex-direction:column;height:100%;overflow:hidden}')

# (2) .sp-scroll is replaced by the body/sidebar/main layout.
replace('css/styles.css',
    '.sp-scroll{flex:1;min-height:0;overflow-y:auto}',
    '.sp-body{flex:1;min-height:0;display:flex}\n'
    '.sp-side{flex:none;width:220px;background:#000;padding:16px 12px;overflow-y:auto}\n'
    '.sp-brand{font-size:20px;font-weight:700;margin:0 0 16px;padding:0 8px}\n'
    '.sp-nav{display:flex;flex-direction:column;gap:4px;margin-bottom:20px}\n'
    '.sp-nav-it{display:flex;align-items:center;background:transparent;border:0;color:#b3b3b3;font:inherit;font-weight:700;font-size:14px;text-align:left;padding:10px 8px;border-radius:6px;cursor:pointer}\n'
    '.sp-nav-it:hover{color:#fff}\n'
    '.sp-lib-h{font-size:12px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#b3b3b3;margin:0 8px 8px}\n'
    '.sp-lib-row{display:flex;align-items:center;gap:10px;padding:6px 8px;border-radius:6px;cursor:pointer}\n'
    '.sp-lib-row:hover{background:rgba(255,255,255,.08)}\n'
    '.sp-lib-row.playing{background:rgba(29,185,84,.15)}\n'
    '.sp-lib-row.playing .sp-lib-meta b{color:#1DB954}\n'
    '.sp-lib-row img{width:40px;height:40px;border-radius:4px;object-fit:cover;flex:none;background:#282828}\n'
    '.sp-lib-meta{flex:1;min-width:0;display:flex;flex-direction:column;line-height:1.3}\n'
    '.sp-lib-meta b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13px}\n'
    '.sp-lib-meta span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px;color:#b3b3b3}\n'
    '.sp-main{flex:1;min-width:0;overflow-y:auto;padding:20px}\n'
    '.sp-greet{font-size:24px;font-weight:700;margin:4px 0 16px}')

# (3) .sp-now becomes a horizontal hero: art left, the rest right.
replace('css/styles.css',
    '.sp-now{display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px}',
    '.sp-now{display:flex;align-items:center;gap:20px;text-align:left}')
replace('css/styles.css',
    '.sp-now img{width:220px;height:220px;max-width:70vw;border-radius:12px;object-fit:cover;box-shadow:0 12px 32px rgba(0,0,0,.6);background:#282828}',
    '.sp-now img{width:180px;height:180px;flex:none;border-radius:12px;object-fit:cover;box-shadow:0 12px 32px rgba(0,0,0,.6);background:#282828}\n'
    '.sp-now-right{flex:1;min-width:0;display:flex;flex-direction:column;gap:10px}')
replace('css/styles.css',
    '.sp-now-meta b{font-size:20px;display:block}',
    '.sp-now-meta b{font-size:22px;display:block}')

# (4) The volume leaves .sp-now (it lives in the bar now) — drop its rules.
replace('css/styles.css',
    ".sp-now label{color:#b3b3b3;font-size:12px}\n.sp-now input[type=range]{width:180px;accent-color:#1DB954}\n",
    '')

# (5) .sp-bar gets its own padding now that .sp has none; add the bar volume.
replace('css/styles.css',
    '.sp-bar{flex:none;display:flex;align-items:center;gap:12px;padding-top:12px;margin-top:12px;border-top:1px solid rgba(255,255,255,.1);position:relative}',
    '.sp-bar{flex:none;display:flex;align-items:center;gap:12px;padding:12px 20px 16px;border-top:1px solid rgba(255,255,255,.1);position:relative}')
replace('css/styles.css',
    '.sp-bar-ctl #sp-bar-play:hover{background:#1ed760;color:#000}',
    '.sp-bar-ctl #sp-bar-play:hover{background:#1ed760;color:#000}\n'
    '.sp-bar-vol{flex:none;display:flex;align-items:center;gap:8px;color:#b3b3b3}\n'
    '.sp-bar-vol svg{width:18px;height:18px;flex:none}\n'
    '.sp-bar-vol input[type=range]{width:110px;accent-color:#1DB954}\n'
    '@media (max-width:560px){.sp-side{display:none}}')

# ---------------------------------------------------------------- tests/test.js
# (1) The Spotify design-markers test: the hero art is 180px now, not 220px.
replace('tests/test.js',
    "      assert.ok(css.includes('.sp-now img{width:220px;height:220px'), 'a large square cover art');",
    "      assert.ok(css.includes('.sp-now img{width:180px;height:180px'), 'a large square cover art (Repair 35: horizontal hero)');")

# (2) The bottom-bar test: .sp-scroll is gone (the main area scrolls now),
# and .sp has overflow:hidden (the sidebar stays inside the rounded corners).
replace('tests/test.js',
    "      assert.ok(css.includes('.sp-scroll{flex:1;min-height:0;overflow-y:auto}'), 'the main content scrolls above the bar');",
    "      assert.ok(css.includes('.sp-main{flex:1;min-width:0;overflow-y:auto;padding:20px}'), 'the main area scrolls above the bar (Repair 35)');")
replace('tests/test.js',
    "      assert.ok(css.includes('color:#fff;display:flex;flex-direction:column;height:100%}'), 'the Music app is a column with the bar pinned at the bottom');",
    "      assert.ok(css.includes('color:#fff;display:flex;flex-direction:column;height:100%;overflow:hidden}'), 'the Music app is a column with the bar pinned at the bottom (Repair 35)');")

# (3) Append the Repair 35 describe block at the end of the file (top level).
_p = ROOT / 'tests/test.js'
_s = _p.read_text()
assert 'Repair round 35' not in _s, 'the Repair 35 block is already in tests/test.js'
assert _s.endswith('});\n'), 'tests/test.js does not end with a top-level describe close'
_s += '''
// ------------------------------------------------ Repair round 35 (2026-12-04)
describe('Repair round 35: Music app looks like the Spotify web player (sidebar + main + bottom bar)', ()=>{
  const js = read('js/app.js');
  const css = read('css/styles.css');
  test('the sidebar exists: brand, Home/Search nav, Your Library', ()=>{
    assert.ok(js.includes('class="sp-side"'), 'the sidebar markup exists');
    assert.ok(js.includes('class="sp-brand"'), 'the sidebar has a brand heading');
    assert.ok(js.includes('data-nav="home"'), 'the sidebar has a Home nav item');
    assert.ok(js.includes('data-nav="search"'), 'the sidebar has a Search nav item');
    assert.ok(js.includes('Your Library'), 'the sidebar has a Your Library section');
    assert.ok(js.includes('id="sp-lib"'), 'the library list exists');
    assert.ok(css.includes('.sp-side{flex:none;width:220px;background:#000;'), 'the sidebar is 220px, black, fixed');
    assert.ok(css.includes('.sp-nav-it{'), 'the nav items are styled');
    assert.ok(css.includes('.sp-lib-row{'), 'the library rows are styled');
  });
  test('the main area has a greeting, the search, and a horizontal now-playing hero', ()=>{
    assert.ok(js.includes('id="sp-greet"'), 'the greeting line exists');
    assert.ok(js.includes("Good morning") && js.includes("Good afternoon") && js.includes("Good evening"), 'the greeting follows the hour');
    assert.ok(js.includes('class="sp-main"'), 'the main area exists');
    assert.ok(js.includes('class="sp-now-right"'), 'the hero has a right column for meta + controls');
    assert.ok(css.includes('.sp-main{flex:1;min-width:0;overflow-y:auto;padding:20px}'), 'the main area scrolls and is padded');
    assert.ok(css.includes('.sp-now{display:flex;align-items:center;gap:20px;text-align:left}'), 'the now-playing view is a horizontal hero');
    assert.ok(css.includes('.sp-now img{width:180px;height:180px'), 'the hero art is 180px');
  });
  test('the volume lives in the bottom bar, not in the now-playing view', ()=>{
    assert.ok(js.includes('class="sp-bar-vol"'), 'the bar has a volume section');
    assert.ok(js.includes('id="sp-vol"'), 'the volume slider keeps its id');
    assert.ok(!js.includes('<label>Volume</label>'), 'the old Volume label is gone from the now-playing view');
    assert.ok(css.includes('.sp-bar-vol{'), 'the bar volume is styled');
    assert.ok(css.includes('.sp-bar-vol input[type=range]{width:110px;'), 'the bar volume slider is compact');
    assert.ok(!css.includes('.sp-now input[type=range]'), 'no volume slider styling remains in the now-playing view');
  });
  test('the library renders the queue and highlights the playing track', ()=>{
    assert.ok(js.includes("b.querySelector('#sp-lib')"), 'renderList writes the library');
    assert.ok(js.includes('sp-lib-row'), 'library rows are rendered');
    assert.ok(js.includes("lib.querySelectorAll('.sp-lib-row')"), 'library rows are clickable');
    assert.ok(js.includes("b.querySelectorAll('#sp-lib .sp-lib-row')"), 'paintNow highlights the playing library row');
    assert.ok(css.includes('.sp-lib-row.playing'), 'the playing library row is highlighted');
  });
  test('every player id is still present and the search still uses YouTube', ()=>{
    for (const id of ['mu-q','mu-go','mu-results','sp-art','sp-name','sp-artist','sp-prev','sp-play','sp-next','sp-prog','sp-time','sp-vol','sp-bar-art','sp-bar-name','sp-bar-artist','sp-bar-prev','sp-bar-play','sp-bar-next','sp-bar-prog']) {
      assert.ok(js.includes('id="'+id+'"'), `the player id ${id} is still present`);
    }
    assert.ok(js.includes("fetch('https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&maxResults=10&q='"), 'search still calls the YouTube Data API v3');
    assert.ok(js.includes('Add your free YouTube Data API key to search'), 'the add-your-key fallback is still there');
    assert.ok(js.includes("videoId:'2FKcnukhIfI'"), 'the default track is still Dilruba Dilnasheen');
    assert.ok(js.includes('Full songs via YouTube — the video stays hidden, you hear the audio.'), 'the note is still there');
  });
  test('the sidebar hides below 560px so the player works on a phone', ()=>{
    assert.ok(css.includes('@media (max-width:560px){.sp-side{display:none}}'), 'the sidebar hides on narrow screens');
    assert.ok(!css.includes('.sp-scroll{'), 'the old .sp-scroll wrapper is gone');
  });
});
'''
_p.write_text(_s)

print("Repair 35 patch applied.")
