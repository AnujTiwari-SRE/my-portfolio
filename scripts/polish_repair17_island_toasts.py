#!/usr/bin/env python3
"""Repair 17 (user, 2026-12-04 13:01 IST): mac-style notification popup at top
centre + an always-visible Dynamic Island on laptop/desktop, tablet and phone.

What the user asked, in their words: the notification popup should be like Mac
and come at the top in the centre; a Dynamic Island in the laptop look, mobile
look and tab look, on all screens; remember it for the other screen sizes when
that phase (Phase 5) comes; on PC/laptop the island is always visible and when
nothing is playing it lists a song with "Not playing".

Design:
- Toasts move from bottom-right (above the taskbar) to top centre, as a narrow
  (360px) frosted-glass mac-like card that slides down. They sit just below
  the island (58px desktop / 54px tablet / 48px phone) so the two never
  overlap. The transient popup still feeds the same NOTIFS / bell list.
- The island is a black pill at top centre, inside #desktop (so it appears
  only after login, like the toasts). Idle: music-note + current track name
  (default "Boot Sequence") + "Not playing" + a play button. Playing:
  animated equaliser bars + "Playing" + pause button. The play button toggles
  the shared music engine; clicking the island body opens the Music app.
  paintIsland() is called from musicStart/musicStop (the single choke points,
  so the widgets Music controls update it too) and from enterOS.
- Responsive sizing now via media queries (desktop 40px / tablet 36px /
  phone 32px). Phase 5 must still carry the island into the phone + tablet
  DEFAULT layouts and verify it there — recorded in MEMORY.md.
"""
import sys

def rep(path, old, new, count=1):
    s = open(path, encoding='utf-8').read()
    n = s.count(old)
    assert n == count, f"{path}: expected {count}x {old[:70]!r}, found {n}x"
    open(path, 'w', encoding='utf-8').write(s.replace(old, new, count))
    print(f"patched {path}: {old[:60]!r} -> ...")

# 1. index.html — the island, right before the toasts (inside #desktop > #main).
rep('index.html',
    '    <div id="toasts" aria-live="polite"></div>',
    '    <div id="dyn-island" role="status" aria-live="polite" title="Music — click to open the Music app"><svg class="di-note" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z"/></svg><span class="di-eq" aria-hidden="true"><i></i><i></i><i></i></span><span class="di-meta"><b id="di-track">Boot Sequence</b><span id="di-state">Not playing</span></span><button id="di-play" aria-label="Play">▶</button></div>\n    <div id="toasts" aria-live="polite"></div>')

# 2. js/app.js — paint the island at login, on music start/stop, and wire it.
rep('js/app.js',
    "function enterOS(m){ mode=m; localStorage.setItem('ciago_mode', m); $('#lock').style.display='none'; $('#desktop').classList.add('on'); clock(); updateTray();",
    "function enterOS(m){ mode=m; localStorage.setItem('ciago_mode', m); $('#lock').style.display='none'; $('#desktop').classList.add('on'); clock(); updateTray(); paintIsland();")
rep('js/app.js',
    "function musicStop(){ if(musicTimer){ clearTimeout(musicTimer); musicTimer=null; } if(musicCtx) musicCtx.suspend(); }",
    "function musicStop(){ if(musicTimer){ clearTimeout(musicTimer); musicTimer=null; } if(musicCtx) musicCtx.suspend(); paintIsland(); }\n/* Repair 17 — Dynamic Island (user, 2026-12-04 13:01 IST): an always-visible system pill at top centre. Idle lists the current song with \"Not playing\"; while playing it shows animated bars and a pause button. The play button toggles the shared music engine; clicking the island opens the Music app. */\nfunction paintIsland(){\n  const isl=document.getElementById('dyn-island'); if(!isl) return;\n  const tr=MUSIC_TRACKS[musicTrack];\n  const playing=musicPlaying();\n  isl.classList.toggle('playing', playing);\n  const nm=document.getElementById('di-track'); if(nm) nm.textContent=tr.name;\n  const st=document.getElementById('di-state'); if(st) st.textContent=playing?'Playing':'Not playing';\n  const btn=document.getElementById('di-play'); if(btn){ btn.textContent=playing?'⏸':'▶'; btn.setAttribute('aria-label', playing?'Pause':'Play'); }\n}\n(function wireIsland(){\n  const isl=document.getElementById('dyn-island'); if(!isl) return;\n  const btn=document.getElementById('di-play');\n  if(btn) btn.addEventListener('click',e=>{ e.stopPropagation(); if(musicPlaying()) musicStop(); else musicStart(); });\n  isl.addEventListener('click',()=>{ openMusic(); });\n})();")
rep('js/app.js',
    "  if(!soundOn()){ toast('Sound is off — turn it on in the Action Center (or the speaker icon in the tray).'); return false; }",
    "  if(!soundOn()){ toast('Sound is off — turn it on in the Action Center (or the speaker icon in the tray).'); paintIsland(); return false; }")
rep('js/app.js',
    "  musicCtx.resume(); musicSchedule(); return true;",
    "  musicCtx.resume(); musicSchedule(); paintIsland(); return true;")

# 3. css/styles.css — toasts to top centre, mac-like; island styles + sizes.
rep('css/styles.css',
    "#toasts{position:fixed;bottom:68px;right:12px;left:auto;transform:none;z-index:9500;display:flex;flex-direction:column;gap:8px;align-items:flex-end;pointer-events:none;width:min(480px,92vw)}",
    "#toasts{position:fixed;top:58px;left:50%;transform:translateX(-50%);z-index:9500;display:flex;flex-direction:column;gap:8px;align-items:center;pointer-events:none;width:min(360px,92vw)}")
rep('css/styles.css',
    ".toast{pointer-events:auto;display:flex;gap:10px;align-items:flex-start;width:100%;background:rgba(40,40,45,.96);border:1px solid rgba(255,255,255,.12);border-radius:14px;padding:10px 14px;color:#f4f4f5;box-shadow:0 12px 32px rgba(0,0,0,.5);animation:toastIn .25s ease;font-size:13.5px;line-height:1.4}",
    ".toast{pointer-events:auto;display:flex;gap:10px;align-items:flex-start;width:100%;background:rgba(40,40,45,.82);backdrop-filter:blur(20px) saturate(1.4);-webkit-backdrop-filter:blur(20px) saturate(1.4);border:1px solid rgba(255,255,255,.14);border-radius:14px;padding:10px 14px;color:#f4f4f5;box-shadow:0 12px 32px rgba(0,0,0,.5);animation:toastIn .3s cubic-bezier(.22,1,.36,1);font-size:13.5px;line-height:1.4}")
rep('css/styles.css',
    "@keyframes toastIn{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:none}}",
    "@keyframes toastIn{from{opacity:0;transform:translateY(-12px)}to{opacity:1;transform:none}}")
css = open('css/styles.css', encoding='utf-8').read()
assert '#dyn-island{position:fixed;top:10px;' not in css
css += """
/* Repair 17 — Dynamic Island (user, 2026-12-04 13:01 IST): an always-visible
   system pill at top centre on laptop/desktop, also present on tablet and
   phone with smaller sizing. Idle lists the current song with "Not playing";
   while playing it shows animated equaliser bars and a pause button. The
   notification popups sit just below it, so the two never overlap. */
#dyn-island{position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:9400;display:flex;align-items:center;gap:10px;min-width:280px;max-width:92vw;height:40px;padding:0 8px 0 14px;background:#000;border-radius:999px;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.5);cursor:pointer;user-select:none}
#dyn-island .di-note{width:18px;height:18px;flex:none}
#dyn-island .di-eq{display:none;align-items:flex-end;gap:2px;height:16px;flex:none}
#dyn-island .di-eq i{width:3px;background:#22d3ee;border-radius:2px;transform-origin:bottom;animation:di-eq .9s ease-in-out infinite}
#dyn-island .di-eq i:nth-child(1){height:8px}
#dyn-island .di-eq i:nth-child(2){height:14px;animation-delay:.15s}
#dyn-island .di-eq i:nth-child(3){height:10px;animation-delay:.3s}
#dyn-island.playing .di-note{display:none}
#dyn-island.playing .di-eq{display:flex}
#dyn-island .di-meta{display:flex;flex-direction:column;min-width:0;line-height:1.15}
#dyn-island .di-meta b{font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#dyn-island .di-meta span{font-size:11px;color:rgba(255,255,255,.6)}
#dyn-island #di-play{flex:none;width:26px;height:26px;border-radius:50%;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:11px;cursor:pointer;display:flex;align-items:center;justify-content:center}
#dyn-island #di-play:hover{background:rgba(255,255,255,.26)}
@keyframes di-eq{0%,100%{transform:scaleY(.4)}50%{transform:scaleY(1)}}
@media (max-width:1199px){ #dyn-island{min-width:240px;height:36px;top:9px} #toasts{top:54px} }
@media (max-width:479px){ #dyn-island{min-width:0;width:min(220px,72vw);height:32px;top:8px;gap:8px;padding:0 6px 0 12px} #dyn-island .di-meta b{font-size:12px} #toasts{top:48px} }
"""
open('css/styles.css', 'w', encoding='utf-8').write(css)
print("appended Repair 17 island CSS to css/styles.css")

# 4. tests/test.js — Repair 17 describe.
t = open('tests/test.js', encoding='utf-8').read()
assert "describe('Repair round 17" not in t
t += """
describe('Repair round 17 (user, 2026-12-04 13:01 IST): mac-style top-centre notifications + always-visible Dynamic Island', ()=>{
  test('notification popups are mac-style cards at top centre, below the island', ()=>{
    const css = read('css/styles.css');
    assert.ok(css.includes('#toasts{position:fixed;top:58px;left:50%;transform:translateX(-50%);'), 'the toasts container sits at top centre');
    assert.ok(!css.includes('#toasts{position:fixed;bottom:68px;'), 'no bottom-right toasts container remains');
    assert.ok(css.includes('width:min(360px,92vw)}'), 'the popup is a narrow mac-like card, not full-width');
    assert.ok(css.includes('backdrop-filter:blur(20px) saturate(1.4)'), 'the popup is frosted glass like macOS');
    assert.ok(css.includes('@keyframes toastIn{from{opacity:0;transform:translateY(-12px)}'), 'the popup slides down from the top');
    assert.ok(css.includes('@media (max-width:479px){ #dyn-island{'), 'the phone layout keeps the popup below the smaller island');
  });
  test('Dynamic Island exists, is always visible at top centre, and lists a song when idle', ()=>{
    const html = read('index.html');
    assert.ok(html.includes('id="dyn-island"'), 'the island element exists');
    assert.ok(html.includes('id="di-track"'), 'the island shows a track name');
    assert.ok(html.includes('id="di-state"'), 'the island shows a play state');
    assert.ok(html.includes('id="di-play"'), 'the island has a play/pause button');
    assert.ok(html.includes('>Boot Sequence<'), 'the idle island lists the first track by default');
    assert.ok(html.includes('>Not playing<'), 'the idle island says Not playing');
    const css = read('css/styles.css');
    assert.ok(css.includes('#dyn-island{position:fixed;top:10px;left:50%;transform:translateX(-50%);'), 'the island is fixed at top centre');
    assert.ok(css.includes('background:#000;border-radius:999px'), 'the island is a black pill like the iPhone island');
    assert.ok(css.includes('@media (max-width:1199px){ #dyn-island{'), 'the island shrinks on tablet');
    assert.ok(css.includes('@media (max-width:479px){ #dyn-island{'), 'the island shrinks on phone');
    const js = read('js/app.js');
    assert.ok(js.includes('function paintIsland(){'), 'paintIsland exists');
    assert.ok(js.includes("st.textContent=playing?'Playing':'Not playing'"), 'the island state reads Playing / Not playing');
    assert.ok(js.includes("isl.classList.toggle('playing', playing)"), 'the island gains a playing class while music plays');
  });
  test('the island follows the shared music engine and opens the Music app', ()=>{
    const js = read('js/app.js');
    assert.ok(js.includes('musicCtx.resume(); musicSchedule(); paintIsland(); return true;'), 'starting music repaints the island');
    assert.ok(js.includes('if(musicCtx) musicCtx.suspend(); paintIsland(); }'), 'stopping music repaints the island');
    assert.ok(js.includes('clock(); updateTray(); paintIsland();'), 'the island is painted at login');
    assert.ok(js.includes("isl.addEventListener('click',()=>{ openMusic(); });"), 'clicking the island opens the Music app');
    assert.ok(js.includes('if(musicPlaying()) musicStop(); else musicStart();'), 'the island play button toggles play/pause');
  });
});
"""
open('tests/test.js', 'w', encoding='utf-8').write(t)
print("appended Repair 17 describe to tests/test.js")
print("Repair 17 patch applied OK")
sys.exit(0)
