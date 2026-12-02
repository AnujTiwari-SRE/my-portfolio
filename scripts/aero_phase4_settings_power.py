import re

# Aero Phase 4, part 6 — Settings absorbs the old app-menu items +
# Power splash goes Aero (user, 2026-11-30). Settings gains an
# Applications section (Terminal theme + Music volume — the per-app
# preferences that used to live in the top-bar app menus). Shut down
# no longer opens a small window: it shows a full-screen Aero power
# splash (Ciago logo, "Powering Down…", then "Ciago OS is off" with
# Power on / Back to desktop), like the reference Power Splash screen.

h_path = "index.html"
h = open(h_path, encoding="utf-8").read()
old = '  <div id="app-grid" role="dialog" aria-label="Activities — open windows and applications"></div>'
assert h.count(old) == 1, "app-grid element not found"
h = h.replace(old, old + '\n  <div id="power-splash" role="dialog" aria-label="Power" style="display:none"></div>')
open(h_path, "w", encoding="utf-8").write(h)
print("power-splash element added")

js_path = "js/app.js"
js = open(js_path, encoding="utf-8").read()

# 1) Settings Applications section.
old = "<button class=\"btn\" id=\"set-layout\">'+icon('refresh')+' Reset Layout — minimize all windows</button><p class=\"muted\">Theme, background and Hacker Mode progress are saved in this browser (localStorage).</p>"
assert js.count(old) == 1, "settings layout button not found"
js = js.replace(old, "<button class=\"btn\" id=\"set-layout\">'+icon('refresh')+' Reset Layout — minimize all windows</button><h3>Applications</h3><p class=\"muted\">Per-app preferences live here now (they used to be in the top-bar app menus).</p><label>'+icon('terminal')+' Terminal theme</label><select id=\"set-term-theme\"><option value=\"kali\">Kali Dark</option><option value=\"adwaita\">Adwaita Dark</option></select><label>'+icon('music')+' Music volume</label><input id=\"set-volume\" type=\"range\" min=\"0\" max=\"100\" value=\"80\" style=\"width:100%\"><p class=\"muted\">Theme, background and Hacker Mode progress are saved in this browser (localStorage).</p>")
old = "  syncSetBtns();\n  kbBtn.onclick="
assert js.count(old) == 1, "settings wiring anchor not found"
js = js.replace(old, """  syncSetBtns();
  const ttSel=win.querySelector('#set-term-theme'); if(ttSel){ ttSel.value=termTheme; ttSel.onchange=()=>{ termTheme=ttSel.value; localStorage.setItem('ciago_term_theme',termTheme); applyTermTheme(); }; }
  const vol=win.querySelector('#set-volume'); if(vol){ vol.value=cc.volume; vol.oninput=()=>{ cc.volume=+vol.value; saveCc(); applyVolume(); }; }
  kbBtn.onclick=""")

# 2) Power splash: route + functions + smallWin cleanup.
old = "  if(id==='shutdown'){ openWindow('shutdown','Shutdown', '<h2>Ciago OS is off.</h2><p>Your progress is saved on this device.</p><button class=\"btn\" onclick=\"location.reload()\">Power on again</button>', 420, 240); return; }"
assert js.count(old) == 1, "shutdown route not found"
js = js.replace(old, "  if(id==='shutdown'){ showPowerSplash(); return; }")
old = "  const smallWin=['calc','keyboard','shutdown'].includes(id);"
assert js.count(old) == 1, "smallWin not found"
js = js.replace(old, "  const smallWin=['calc','keyboard'].includes(id);")
old = "function updateTaskbar(){ syncDockDots(); }"
assert js.count(old) == 1, "updateTaskbar not found"
js = js.replace(old, """function updateTaskbar(){ syncDockDots(); }
function showPowerSplash(){ const s=document.getElementById('power-splash'); if(!s) return; hideAppGrid(); hideCcPanel(); hideCalPopover(); hideNotifBar();
  s.innerHTML='<div class="pw-inner"><img src="icons/ciago-os-logo.png" alt="Ciago OS"><h2>Powering Down…</h2><p class="muted">Saving your session…</p></div>'; s.style.display='flex';
  setTimeout(()=>{ if(s.style.display==='none') return; s.innerHTML='<div class="pw-inner"><img src="icons/ciago-os-logo.png" alt="Ciago OS"><h2>Ciago OS is off.</h2><p>Your progress is saved on this device.</p><button class="btn" onclick="location.reload()">Power on again</button> <button class="btn ghost" id="pw-back">Back to desktop</button></div>'; const b=s.querySelector('#pw-back'); if(b) b.onclick=()=>{ s.style.display='none'; }; }, 1400); }""")
open(js_path, "w", encoding="utf-8").write(js)
print("Settings Applications section + power splash built")

css_path = "css/styles.css"
css = open(css_path, encoding="utf-8").read()
anchor = "#notif-bar{position:fixed;top:0;right:0;bottom:60px;"
assert css.count(anchor) == 1, "notif-bar rule not found"
css = css.replace(anchor, """#power-splash{position:fixed;inset:0;z-index:9500;background:rgba(13,21,38,.92);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);display:none;align-items:center;justify-content:center;text-align:center}
.pw-inner img{width:96px;height:96px;border-radius:20px;box-shadow:0 12px 32px rgba(0,0,0,.5)}
.pw-inner h2{color:var(--text);font-size:24px;margin:18px 0 6px}
.pw-inner p{color:var(--muted)}
.pw-inner .btn{margin-top:12px}
""" + anchor)
open(css_path, "w", encoding="utf-8").write(css)
print("power-splash CSS added")

t_path = "tests/test.js"
t = open(t_path, encoding="utf-8").read()
anchor = "  test('Phase 4 btop: a real interactive terminal monitor', () => {"
assert t.count(anchor) == 1, "phase4 test anchor not found"
t = t.replace(anchor, """  test('Phase 4 Settings absorbs app-menu items + Aero power splash', () => {
    const js = read('js/app.js');
    const html = read('index.html');
    const css = read('css/styles.css');
    assert.ok(js.includes('<h3>Applications</h3>'), 'Settings has an Applications section');
    assert.ok(js.includes('id="set-term-theme"'), 'Terminal theme lives in Settings now');
    assert.ok(js.includes('id="set-volume"'), 'Music volume lives in Settings now');
    assert.ok(js.includes("ttSel.value=termTheme"), 'the Settings theme picker follows the terminal theme');
    assert.ok(js.includes("vol.oninput=()=>{ cc.volume=+vol.value"), 'the Settings volume slider drives the real volume');
    assert.ok(html.includes('id="power-splash"'), 'a full-screen power splash element exists');
    assert.ok(js.includes('function showPowerSplash()'), 'shut down shows the splash');
    assert.ok(js.includes("if(id==='shutdown'){ showPowerSplash(); return; }"), 'the shutdown route opens the splash, not a small window');
    assert.ok(js.includes('Powering Down'), 'the splash shows a Powering Down state first');
    assert.ok(js.includes('Ciago OS is off.'), 'the splash ends on the off screen');
    assert.ok(js.includes('icons/ciago-os-logo.png'), 'the splash uses the real Ciago logo');
    assert.ok(!js.includes("openWindow('shutdown'"), 'no more small shutdown window');
    assert.ok(css.includes('#power-splash{position:fixed;inset:0;'), 'the splash covers the whole screen');
    assert.ok(css.includes('.pw-inner img{width:96px;height:96px'), 'the splash logo is large');
  });
""" + anchor)
open(t_path, "w", encoding="utf-8").write(t)
print("phase4 part-6 tests added")
