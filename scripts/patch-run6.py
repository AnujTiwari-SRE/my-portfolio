#!/usr/bin/env python3
"""Run-6 patch: tooltip clamp, top-bar mode pill removal, procedural video
removal + Breach 60fps, white-flash fix (dark fallback + preload), 1080p
chunk cap 80, Conky 'Edge colo' label fix. All replacements are asserted."""
import re, sys

def rep(path, old, new, count=1):
    with open(path) as f:
        s = f.read()
    n = s.count(old)
    assert n >= count, f"{path}: expected >= {count} of {old[:80]!r}, found {n}"
    s = s.replace(old, new, count)
    with open(path, 'w') as f:
        f.write(s)

# ---------- CSS ----------
CSS = 'css/styles.css'
# 1. Dark fallback colour behind every photo wallpaper (kills the white flash
#    while the image loads — the background shorthand otherwise resets the
#    colour to transparent).
for name, fn in [('itachi', 'itachi.jpg'), ('assassin', 'bg-assassin.jpg'),
                 ('hacker', 'bg-hacker.jpg'), ('anime', 'bg-anime.jpg'),
                 ('skull', 'bg-skull.jpg'), ('mystic', 'bg-mystic.jpg')]:
    rep(CSS, f'body[data-bg="{name}"]{{background:url(/assets/{fn}) center/cover no-repeat fixed}}',
        f'body[data-bg="{name}"]{{background:#0b0b0e url(/assets/{fn}) center/cover no-repeat fixed}}')
# 2. Black body behind all video wallpapers (rain/neon gone; gojo/breach/breach60 added).
rep(CSS, 'body[data-bg="video-rain"],body[data-bg="video-neon"],body[data-bg="video-custom"]{background:#000}',
    'body[data-bg="video-gojo"],body[data-bg="video-breach"],body[data-bg="video-breach60"],body[data-bg="video-custom"]{background:#000}')
# 3. Remove the top-bar mode-pill styles.
rep(CSS, '.mode-pill{display:inline-flex;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);border-radius:999px;padding:2px;gap:2px;align-items:center}\n.mode-pill button{background:transparent;border:0;color:var(--text);font:inherit;font-size:12px;font-weight:600;padding:3px 10px;border-radius:999px;cursor:pointer;white-space:nowrap}\n.mode-pill button.on{background:var(--green);color:var(--btn-text)}\n', '')
# 4. Hide rules no longer reference the (removed) top-bar pill.
rep(CSS, 'body[data-vp="cover"] .menu,body[data-vp="cover"] #search-btn,body[data-vp="cover"] #copilot-btn,body[data-vp="cover"] #mode-pill{display:none}',
    'body[data-vp="cover"] .menu,body[data-vp="cover"] #search-btn,body[data-vp="cover"] #copilot-btn{display:none}')
rep(CSS, 'body[data-vp="phone"] #search-btn,body[data-vp="phone"] #copilot-btn,body[data-vp="phone"] #mode-pill{display:none}',
    'body[data-vp="phone"] #search-btn,body[data-vp="phone"] #copilot-btn{display:none}')
rep(CSS, '/* audit fix: on fold widths the bar overflows and clips the tray — hide Search + Mode here too (Search stays reachable via Ctrl+K / App Grid, Mode via the Quick Settings pill) */\nbody[data-vp="fold"] #search-btn,body[data-vp="fold"] #mode-pill{display:none}',
    '/* audit fix: on fold widths the bar overflows and clips the tray — hide Search here too (reachable via Ctrl+K / App Grid) */\nbody[data-vp="fold"] #search-btn{display:none}')

# ---------- index.html ----------
rep('index.html',
    '      <div class="mode-pill" id="mode-pill" role="group" aria-label="Session mode"><button data-mode="recruiter" class="on">Recruiter</button><button data-mode="hacker">Hacker</button></div>\n', '')

# ---------- js/app.js ----------
JS = 'js/app.js'
# 5. BG_LABELS: drop my procedural videos, add the user's Breach 60fps.
rep(JS, "const BG_LABELS={assassin:'Cyber Assassin',hacker:'Faceless Hacker',anime:'Pink-Haired Hacker',skull:'Red Data Skull',mystic:'Mystic Hacker',itachi:'Itachi Wallpaper','video-rain':'Matrix Rain — video','video-neon':'Neon Grid — video','video-custom':'Custom Video URL','video-gojo':'Gojo — live wallpaper','video-breach':'Data Breach — live wallpaper'};",
    "const BG_LABELS={assassin:'Cyber Assassin',hacker:'Faceless Hacker',anime:'Pink-Haired Hacker',skull:'Red Data Skull',mystic:'Mystic Hacker',itachi:'Itachi Wallpaper','video-custom':'Custom Video URL','video-gojo':'Gojo — live wallpaper','video-breach':'Data Breach — live wallpaper','video-breach60':'Data Breach 60fps — live wallpaper'};")
# 6. BG_ORDER: 6 photos + 3 user videos.
rep(JS, "const BG_ORDER=['assassin','hacker','anime','skull','mystic','itachi','video-rain','video-neon','video-gojo','video-breach'];",
    "const BG_ORDER=['assassin','hacker','anime','skull','mystic','itachi','video-gojo','video-breach','video-breach60'];")
# 7. VIDEO_PRESETS: only the user's three videos.
rep(JS, "const VIDEO_PRESETS={'video-rain':{src:'assets/bg-video-rain.webm',poster:'assets/bg-video-rain.jpg'},'video-neon':{src:'assets/bg-video-neon.webm',poster:'assets/bg-video-neon.jpg'},'video-gojo':{src:'assets/bg-video-gojo.webm',poster:'assets/bg-video-gojo.jpg'},'video-breach':{src:'assets/bg-video-breach.webm',poster:'assets/bg-video-breach.jpg'}};",
    "const VIDEO_PRESETS={'video-gojo':{src:'assets/bg-video-gojo.webm',poster:'assets/bg-video-gojo.jpg'},'video-breach':{src:'assets/bg-video-breach.webm',poster:'assets/bg-video-breach.jpg'},'video-breach60':{src:'assets/bg-video-breach60.webm',poster:'assets/bg-video-breach60.jpg'}};")
# 8. Poster fallback must not point at the removed rain preset.
rep(JS, "function videoPosterFor(s){ return (VIDEO_PRESETS[s] ? VIDEO_PRESETS[s].poster : VIDEO_PRESETS['video-rain'].poster); }",
    "function videoPosterFor(s){ return (VIDEO_PRESETS[s] ? VIDEO_PRESETS[s].poster : VIDEO_PRESETS['video-gojo'].poster); }")
# 9. Migration: a saved 'video-rain'/'video-neon' style moves to the user's Gojo video.
rep(JS, "try{ const saved=JSON.parse(localStorage.getItem('ciago_bg')||'null'); if(saved) bgSettings={...BG_DEFAULTS,...saved}; if(saved && saved.style && ![...BG_ORDER,'video-custom'].includes(saved.style) && !localStorage.getItem('ciago_bg_v23')){ bgSettings.style='assassin'; localStorage.setItem('ciago_bg_v23','1'); saveBgSettings(); } }catch(e){}",
    "try{ const saved=JSON.parse(localStorage.getItem('ciago_bg')||'null'); if(saved) bgSettings={...BG_DEFAULTS,...saved}; if(saved && saved.style && ![...BG_ORDER,'video-custom'].includes(saved.style) && !localStorage.getItem('ciago_bg_v23')){ bgSettings.style='assassin'; localStorage.setItem('ciago_bg_v23','1'); saveBgSettings(); } }catch(e){}\ntry{ const s28=JSON.parse(localStorage.getItem('ciago_bg')||'null'); if(s28 && (s28.style==='video-rain'||s28.style==='video-neon') && !localStorage.getItem('ciago_bg_v28')){ bgSettings.style='video-gojo'; localStorage.setItem('ciago_bg_v28','1'); saveBgSettings(); } }catch(e){}")
# 10. Preload helper: fetch the target photo/poster first, then swap — so the
#     first wallpaper change never shows a blank (white) gap. The sequence
#     guard means only the latest requested wallpaper applies if the user
#     cycles quickly.
rep(JS, "function applyBackground(){",
    "function bgImageUrlFor(s){ return s==='itachi' ? 'assets/itachi.jpg' : (['assassin','hacker','anime','skull','mystic'].includes(s) ? 'assets/bg-'+s+'.jpg' : ''); }\nlet wallpaperSeq=0;\nfunction setWallpaper(style){ const url=isVideoBg(style) ? videoPosterFor(style) : bgImageUrlFor(style); if(!url || style==='video-custom'){ bgSettings.style=style; saveBgSettings(); applyBackground(); return; } const my=++wallpaperSeq; const img=new Image(); let done=false; const go=()=>{ if(done||my!==wallpaperSeq) return; done=true; bgSettings.style=style; saveBgSettings(); applyBackground(); }; img.onload=go; img.onerror=go; img.src=url; setTimeout(go,1500); }\nfunction applyBackground(){")
# 11. cycleWallpaper uses the preload helper.
rep(JS, "function cycleWallpaper(){ const i=BG_ORDER.indexOf(bgSettings.style); bgSettings.style=BG_ORDER[(i+1)%BG_ORDER.length]; saveBgSettings(); applyBackground(); toast('Wallpaper: '+(BG_LABELS[bgSettings.style]||bgSettings.style)); }",
    "function cycleWallpaper(){ const i=BG_ORDER.indexOf(bgSettings.style); const next=BG_ORDER[(i+1)%BG_ORDER.length]; setWallpaper(next); toast('Wallpaper: '+(BG_LABELS[next]||next)); }")
# 12. Remove the top-bar pill wiring (syncModePill stays — it is a safe no-op
#     now and setMode/Quick Settings still call it).
rep(JS, "  document.querySelectorAll('#mode-pill button').forEach(b=>b.onclick=()=>setMode(b.dataset.mode)); syncModePill();",
    "  syncModePill();")
# 13. Settings background select: drop my videos, add the user's Breach 60fps.
rep(JS, '<option value="video-rain">Matrix Rain — video</option><option value="video-neon">Neon Grid — video</option>', '')
rep(JS, '<option value="video-breach">Data Breach — live wallpaper</option>',
    '<option value="video-breach">Data Breach — live wallpaper</option><option value="video-breach60">Data Breach 60fps — live wallpaper</option>')
# 14. Settings background change uses the preload helper.
rep(JS, "  bgStyle.onchange=()=>{ bgSettings.style=bgStyle.value; saveBgSettings(); applyBackground(); syncBgUrlRow(); };",
    "  bgStyle.onchange=()=>{ setWallpaper(bgStyle.value); syncBgUrlRow(); };")
# 15. Dock tooltip: clamp it inside the viewport so a long label (e.g. Show
#     Applications, the rightmost dock item) never overflows the edge.
rep(JS, "dock.onmouseover=(e)=>{ const b=e.target.closest('.dock-item'); if(!b||!tip) return; const r=b.getBoundingClientRect(); tip.textContent=b.title; tip.style.left=(r.left+r.width/2)+'px'; tip.style.top=(r.top-8)+'px'; tip.classList.add('show'); };",
    "dock.onmouseover=(e)=>{ const b=e.target.closest('.dock-item'); if(!b||!tip) return; const r=b.getBoundingClientRect(); tip.textContent=b.title; tip.style.top=(r.top-8)+'px'; tip.classList.add('show'); const hw=tip.offsetWidth/2; tip.style.left=Math.max(hw+8,Math.min(innerWidth-hw-8,r.left+r.width/2))+'px'; };")
# 16. Conky label was literally truncated ('Edge colo') — shorten to 'Edge'.
rep(JS, "'<div class=\"row\"><span>Edge colo</span><b>'+esc(sys&&sys.colo?sys.colo:'—')+'</b></div>'",
    "'<div class=\"row\"><span>Edge</span><b>'+esc(sys&&sys.colo?sys.colo:'—')+'</b></div>'")

# ---------- Worker: 1080p videos need more than 40 chunks (40 x 45KB = 1.8MB). ----------
rep('scripts/kv-worker.js', "      for (let i = 0; i < 40; i++) {", "      for (let i = 0; i < 80; i++) {")

print("run-6 patch applied")
