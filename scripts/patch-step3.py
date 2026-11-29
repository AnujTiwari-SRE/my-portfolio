import pathlib

P = pathlib.Path('/home/hatch/workspace/ciago-os-portfolio')
HTML = P / 'index.html'
CSS = P / 'css/styles.css'
JS = P / 'js/app.js'
WORKER = P / 'scripts/kv-worker.js'

def rep(path, old, new, n=1):
    s = path.read_text()
    c = s.count(old)
    assert c == n, f'{path.name}: expected {n} of {old[:60]!r}, found {c}'
    path.write_text(s.replace(old, new, 1))
    print('ok:', old[:60].replace('\n', ' '))

# ---------- index.html ----------
# Video layer goes BEFORE the rain canvas so the canvas can draw over it.
rep(HTML, '<canvas id="bg-canvas" aria-hidden="true"></canvas>',
         '<video id="bg-video" autoplay loop muted playsinline preload="metadata" aria-hidden="true"></video>\n<canvas id="bg-canvas" aria-hidden="true"></canvas>')
rep(HTML, 'css/styles.css?v=26', 'css/styles.css?v=27')
rep(HTML, 'js/app.js?v=26', 'js/app.js?v=27')

# ---------- CSS ----------
css = CSS.read_text()
block = '''
/* ---- Step 3: video wallpapers + Guestbook alignment ---- */
#bg-video{position:fixed;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;display:none;z-index:0}
body[data-bg="video-rain"],body[data-bg="video-neon"],body[data-bg="video-custom"]{background:#000}
.gb-form{display:flex;gap:10px;margin-top:12px;align-items:center}
.gb-form input,.gb-form button{height:40px;border-radius:8px}
.gb-form #gb-name{width:130px;flex:none}
.gb-form #gb-msg{flex:1;min-width:0}
.gb-form #gb-sign{flex:none}
@media (max-width:639px){.gb-form{flex-direction:column;align-items:stretch}.gb-form #gb-name{width:100%}}
'''
assert 'Step 3: video wallpapers' not in css
CSS.write_text(css + block)
print('ok: Step 3 CSS block appended')

# ---------- JS: background registry ----------
rep(JS, r"""const BG_DEFAULTS={style:'assassin',emblem:'>_',rain:'medium'};""",
        r"""const BG_DEFAULTS={style:'assassin',emblem:'>_',rain:'medium',videoUrl:''};""")
rep(JS, r"""const BG_LABELS={assassin:'Cyber Assassin',hacker:'Faceless Hacker',anime:'Pink-Haired Hacker',skull:'Red Data Skull',mystic:'Mystic Hacker',itachi:'Itachi Wallpaper'};""",
        r"""const BG_LABELS={assassin:'Cyber Assassin',hacker:'Faceless Hacker',anime:'Pink-Haired Hacker',skull:'Red Data Skull',mystic:'Mystic Hacker',itachi:'Itachi Wallpaper','video-rain':'Matrix Rain — video','video-neon':'Neon Grid — video','video-custom':'Custom Video URL'};
const BG_ORDER=['assassin','hacker','anime','skull','mystic','itachi','video-rain','video-neon'];
const VIDEO_PRESETS={'video-rain':{src:'assets/bg-video-rain.webm',poster:'assets/bg-video-rain.jpg'},'video-neon':{src:'assets/bg-video-neon.webm',poster:'assets/bg-video-neon.jpg'}};
function isVideoBg(s){ return s==='video-custom' || !!VIDEO_PRESETS[s]; }
function videoSrcFor(s){ return s==='video-custom' ? (bgSettings.videoUrl||'') : (VIDEO_PRESETS[s] ? VIDEO_PRESETS[s].src : ''); }
function videoPosterFor(s){ return (VIDEO_PRESETS[s] ? VIDEO_PRESETS[s].poster : VIDEO_PRESETS['video-rain'].poster); }""")
rep(JS, r"""!['assassin','hacker','anime','skull','mystic','itachi'].includes(saved.style)""",
        r"""![...BG_ORDER,'video-custom'].includes(saved.style)""")

# ---------- JS: video-aware applyBackground + pause logic ----------
rep(JS, r"""function applyBackground(){
  document.body.dataset.bg=bgSettings.style;
  const em=document.getElementById('bg-emblem');
  if(em){ em.style.display='none'; }
  bgRebuildDrops();
}""",
        r"""function applyBackground(){
  document.body.dataset.bg=bgSettings.style;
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
}
function videoShouldPlay(){ return isVideoBg(bgSettings.style) && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches; }
function maybePlayVideo(){ const v=document.getElementById('bg-video'); if(!v) return; if(videoShouldPlay()){ const p=v.play(); if(p && p.catch) p.catch(()=>{}); } else v.pause(); }
document.addEventListener('visibilitychange', maybePlayVideo);
try{ matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', maybePlayVideo); }catch(e){}""")

# ---------- JS: single wallpaper cycle order, used by QS + context menu ----------
rep(JS, r"""function cycleWallpaper(){ const order=['assassin','hacker','anime','skull','mystic','itachi']; const i=order.indexOf(bgSettings.style); bgSettings.style=order[(i+1)%order.length]; saveBgSettings(); applyBackground(); toast('Wallpaper: '+(BG_LABELS[bgSettings.style]||bgSettings.style)); }""",
        r"""function cycleWallpaper(){ const i=BG_ORDER.indexOf(bgSettings.style); bgSettings.style=BG_ORDER[(i+1)%BG_ORDER.length]; saveBgSettings(); applyBackground(); toast('Wallpaper: '+(BG_LABELS[bgSettings.style]||bgSettings.style)); }""")
rep(JS, r"""else if(k==='wallpaper'){ const styles=['assassin','hacker','anime','skull','mystic','itachi']; bgSettings.style=styles[(styles.indexOf(bgSettings.style)+1)%styles.length]; saveBgSettings(); applyBackground(); toast('Wallpaper: '+(BG_LABELS[bgSettings.style]||bgSettings.style)); }""",
        r"""else if(k==='wallpaper'){ cycleWallpaper(); }""")

# ---------- JS: Settings — video options + custom URL row ----------
rep(JS, r"""<option value="itachi">Itachi Wallpaper</option></select>""",
        r"""<option value="itachi">Itachi Wallpaper</option><option value="video-rain">Matrix Rain — video</option><option value="video-neon">Neon Grid — video</option><option value="video-custom">Custom video URL…</option></select><label id="set-bg-url-row" style="display:none">Video URL <input id="set-bg-url" type="url" placeholder="https://…/loop.mp4 or .webm" style="width:100%"></label>""")
rep(JS, r"""  const bgStyle=win.querySelector('#set-bg-style');
  bgStyle.value=bgSettings.style;
  bgStyle.onchange=()=>{ bgSettings.style=bgStyle.value; saveBgSettings(); applyBackground(); };""",
        r"""  const bgStyle=win.querySelector('#set-bg-style');
  bgStyle.value=bgSettings.style;
  const bgUrlRow=win.querySelector('#set-bg-url-row'), bgUrl=win.querySelector('#set-bg-url');
  const syncBgUrlRow=()=>{ if(bgUrlRow) bgUrlRow.style.display=bgStyle.value==='video-custom'?'block':'none'; };
  if(bgUrl){ bgUrl.value=bgSettings.videoUrl||''; bgUrl.onchange=()=>{ bgSettings.videoUrl=bgUrl.value.trim(); saveBgSettings(); if(bgStyle.value==='video-custom') applyBackground(); }; }
  syncBgUrlRow();
  bgStyle.onchange=()=>{ bgSettings.style=bgStyle.value; saveBgSettings(); applyBackground(); syncBgUrlRow(); };""")

# ---------- JS: Guestbook form alignment ----------
rep(JS, r"""<div style="display:flex;gap:8px;margin-top:12px"><input id="gb-name" placeholder="Your name" style="width:130px" aria-label="Your name"><input id="gb-msg" placeholder="Say hello (max 160 chars)" style="flex:1" aria-label="Message"><button class="btn" id="gb-sign">Sign</button></div>""",
        r"""<div class="gb-form"><input id="gb-name" placeholder="Your name" aria-label="Your name"><input id="gb-msg" placeholder="Say hello (max 160 chars)" aria-label="Message"><button class="btn" id="gb-sign">Sign</button></div>""")

# ---------- Worker: video MIME types (served via the generic chunk path) ----------
rep(WORKER, r"""      ".ttf": "font/ttf",
      ".woff2": "font/woff2",""",
        r"""      ".ttf": "font/ttf",
      ".woff2": "font/woff2",
      ".webm": "video/webm",
      ".mp4": "video/mp4",""")

print('ALL STEP 3 PATCHES OK')
