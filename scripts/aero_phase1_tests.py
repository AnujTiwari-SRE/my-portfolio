#!/usr/bin/env python3
"""Aero Phase 1 test patch: update the 20 tests that assert the old Fedora/GNOME
shell so they assert the Aero shell instead. Run from ~/workspace/ciago-os-portfolio."""
import sys

P = 'tests/test.js'
s = open(P).read()
def rep(old, new, count=1, optional=False):
    global s
    n = s.count(old)
    if n == 0:
        if optional:
            print('SKIP (optional):', old[:70].replace('\n','\\n')); return
        print('FAIL: not found:', old[:90].replace('\n','\\n')); sys.exit(1)
    if n != count:
        print(f'FAIL: found {n}x, expected {count}x:', old[:90].replace('\n','\\n')); sys.exit(1)
    s = s.replace(old, new)
    print('ok:', old[:60].replace('\n','\\n'))

# --- 372: Control Center is a bottom-right dropdown above the taskbar now ---
rep("  test('Control Center: Fedora GNOME quick settings DROPDOWN (top-right), not a window', () => {",
    "  test('Control Center: quick settings DROPDOWN (bottom-right, above the taskbar), not a window', () => {")
rep("    assert.ok(css.includes('#cc-panel{') && css.includes('position:fixed') && css.includes('top:44px') && css.includes('right:8px'), '#cc-panel must be a fixed top-right dropdown under the 36px top bar');",
    "    assert.ok(css.includes('#cc-panel{') && css.includes('position:fixed') && css.includes('bottom:68px') && css.includes('right:8px'), '#cc-panel must be a fixed bottom-right dropdown above the 60px taskbar');")

# --- 525: the top-bar menus are gone; Settings lives in the App Grid / taskbar ---
rep("""  test('Settings lives under System menu only, not in Applications menu', () => {
    const js = read('js/app.js');
    const apps = js.match(/\\$\\('#menu-apps'\\)\\.innerHTML = (.*?)\\.map/);
    const sys = js.match(/\\$\\('#menu-system'\\)\\.innerHTML = (.*?)\\.map/);
    assert.ok(apps, 'Applications menu list not found');
    assert.ok(sys, 'System menu list not found');
    assert.ok(!apps[1].includes("'Settings'"), 'Settings must NOT appear in the Applications menu');
    assert.ok(sys[1].includes("['Settings','settings']"), 'Settings must appear in the System menu');
    assert.ok(!sys[1].includes("'Control Center'"), 'Control Center must NOT appear in the System menu either — the tray is its entry point');
  });""",
"""  test('Aero: no top-bar menus — Settings lives in the App Grid, reachable from Start', () => {
    const js = read('js/app.js');
    const html = read('index.html');
    assert.ok(!js.includes('function buildMenus()'), 'buildMenus must be gone — there is no top bar in Aero');
    assert.ok(!html.includes('id="topbar"'), 'no #topbar element in Aero');
    assert.ok(!html.includes('id="menu-apps"'), 'no Applications menu in Aero');
    assert.ok(js.includes("['Settings','settings'"), 'Settings must still be an app (App Grid tile)');
    assert.ok(html.includes('id="task-start"'), 'Start button opens the App Grid');
    assert.ok(js.includes("ts.onclick=()=>toggleAppGrid()"), 'Start button toggles the App Grid');
  });""")

# --- 536: the GNOME Dash is gone; the Aero taskbar holds the app icons ---
rep("""  test('Dock is a GNOME Dash: real Adwaita icons 44px, 4px running dots, separator + Show Apps', () => {
    const css = read('css/styles.css');
    const js = read('js/app.js');
    const dockRule = css.match(/#dock\\{[^}]*\\}/)[0];
    assert.ok(/position:fixed/.test(dockRule), 'the dock must be fixed to the viewport, not a flex column on the left');
    assert.ok(/left:50%/.test(dockRule) && /bottom:10px/.test(dockRule), 'the dock must be centred at the bottom (left:50%, bottom:10px)');
    assert.ok(/border-radius:20px/.test(dockRule), 'the dock must be a rounded floating bar like the GNOME dash (20px)');
    assert.ok(/backdrop-filter:blur\\(20px\\)/.test(dockRule), 'the dock must blur the wallpaper behind it (blur-xl)');
    assert.ok(/#222226/.test(dockRule), 'the dock uses the GNOME dash surface #222226 at 85%');
    assert.ok(/rgba\\(255,255,255,.1\\)/.test(dockRule), 'the dock border is white/10');""",
"""  test('Aero taskbar: full-width bottom glass bar, centred app icons, running dots, Start + Search + tray', () => {
    const css = read('css/styles.css');
    const js = read('js/app.js');
    const html = read('index.html');
    const barRule = css.match(/#taskbar\\{[^}]*\\}/)[0];
    assert.ok(/display:flex/.test(barRule), 'the taskbar is a flex bar, not a hidden strip');
    assert.ok(!/display:none/.test(barRule), 'the taskbar is visible in Aero (the old display:none strip is gone)');
    assert.ok(/height:60px/.test(barRule), 'the taskbar is 60px tall');
    assert.ok(/backdrop-filter:blur\\(20px\\)/.test(barRule), 'the taskbar blurs the wallpaper behind it (glass)');
    assert.ok(html.includes('id="taskbar-apps"'), 'the taskbar has a centred app-icon row');
    assert.ok(html.includes('id="task-start"'), 'Start button (Ciago logo) is on the left');
    assert.ok(html.includes('id="task-search"'), 'search pill is on the left');
    assert.ok(html.includes('id="task-copilot"'), 'Copilot button is on the left');
    assert.ok(html.includes('id="tray"'), 'the tray lives in the taskbar');
    assert.ok(html.includes('id="clock"'), 'the clock lives in the taskbar');
    assert.ok(js.includes("$('#taskbar-apps')"), 'buildDock renders the app icons into #taskbar-apps');""")

# --- 586: Aurora is the default wallpaper now ---
rep("    assert.ok(js.includes(\"const BG_DEFAULTS={style:'assassin'\"), 'Cyber Assassin must be the default background style');",
    "    assert.ok(js.includes(\"const BG_DEFAULTS={style:'aurora'\"), 'Aurora must be the default background style');")
rep("    assert.ok(js.includes('<option value=\"assassin\">Cyber Assassin (default)</option>'), 'Settings must offer Cyber Assassin first');",
    "    assert.ok(js.includes('<option value=\"aurora\">Aurora — glass waves (default)</option>'), 'Settings must offer Aurora first');\n    assert.ok(js.includes('<option value=\"assassin\">Cyber Assassin</option>'), 'Settings must still offer Cyber Assassin');")
rep("  test('Cyber Assassin wallpaper is the default background; Itachi still served from KV as image chunks', () => {",
    "  test('Aurora wallpaper is the default background; Itachi still served from KV as image chunks', () => {")

# --- 601: panel quirks — the dock assertion becomes the taskbar ---
rep("    assert.ok(/#dock\\{[^}]*position:fixed/.test(css), 'the dock is fixed to the bottom — no flex order involved any more');",
    "    assert.ok(/#taskbar\\{[^}]*display:flex/.test(css), 'the taskbar is a visible flex bar at the bottom');")

# --- 612: Aero is the default theme now ---
rep("  test('Quick Settings is exactly the Fedora panel: same measurements, full labels, Fedora dark default', () => {",
    "  test('Quick Settings panel: same measurements, full labels, Aero glass default', () => {")
rep("    assert.ok(html.includes('data-theme=\"fedora\"'), 'index.html must default to the fedora theme');",
    "    assert.ok(html.includes('data-theme=\"aero\"'), 'index.html must default to the aero theme');")
rep("    assert.ok(js.includes(\"savedTheme||'fedora'\"), 'JS default theme must be fedora');",
    "    assert.ok(js.includes(\"savedTheme||'aero'\"), 'JS default theme must be aero');")
rep("    assert.ok(js.includes('<option value=\"fedora\">Fedora Dark (default)</option>'), 'Settings must list Fedora Dark first as the default');",
    "    assert.ok(js.includes('<option value=\"aero\">Aero Glass (default)</option>'), 'Settings must list Aero Glass first as the default');\n    assert.ok(js.includes('<option value=\"fedora\">Fedora Dark</option>'), 'Fedora Dark must still be available in Settings');")
rep("    assert.ok(css.includes('body[data-theme=\"fedora\"]{--bg:#242424'), 'fedora theme vars must exist (dark gray + blue accent)');",
    "    assert.ok(css.includes('body[data-theme=\"fedora\"]{--bg:#242424'), 'fedora theme vars must exist (dark gray + blue accent)');\n    assert.ok(css.includes('body[data-theme=\"aero\"]{--bg:#0d1526'), 'aero theme vars must exist (dark navy + cyan accent)');")
rep("    assert.ok(css.includes('--green:#3584e4'), 'fedora accent is Fedora blue #3584e4');",
    "    assert.ok(css.includes('--green:#3584e4'), 'fedora accent is Fedora blue #3584e4');\n    assert.ok(css.includes('--green:#67c2f0'), 'aero accent is folder blue #67c2f0');")

# --- 709: the clock pill shows the date; #task-date is gone ---
rep("""  test('Taskbar shows the date (IST) next to the status', () => {
    const html = read('index.html');
    const js = read('js/app.js');
    assert.ok(html.includes('id="task-date"'), 'taskbar must have a #task-date element');
    assert.ok(js.includes("$('#task-date')"), 'clock() must fill #task-date');
    assert.ok(js.includes('toLocaleDateString'), 'task date must use toLocaleDateString');""",
"""  test('Taskbar clock pill shows the date + time (IST) next to the status', () => {
    const html = read('index.html');
    const js = read('js/app.js');
    assert.ok(html.includes('id="clock"'), 'taskbar must have a #clock element');
    assert.ok(js.includes("$('#clock')"), 'clock() must fill #clock');
    assert.ok(js.includes('Asia/Kolkata'), 'clock must use IST');
    assert.ok(html.includes('id="task-status"'), 'taskbar must have a #task-status element');""")

# --- 747: no top bar in Aero; the taskbar carries clock/tray/search ---
rep("""  test('Top bar is a 30px GNOME Shell panel: workspace pill, centred clock, unified quick-settings pill', () => {
    const css = read('css/styles.css');
    const html = read('index.html');
    const js = read('js/app.js');
    assert.ok(css.includes('#topbar{height:36px;'), 'top bar must be 36px like GNOME Shell (v21: a little taller)');
    assert.ok(css.includes('backdrop-filter:blur(16px)'), 'top bar blurs the wallpaper like a GNOME panel');
    assert.ok(!html.includes('id="ws-pill"'), 'the leftmost workspace 1 pill is removed (v21)');
    assert.ok(js.includes('function toggleAppGrid()') && js.includes("appsBtn.onclick=()=>toggleAppGrid()"), 'App Grid stays reachable via the dock Show Apps button and Super key');
    assert.ok(html.includes('id="clock" class="tb-pill tb-clock"'), 'clock must be a pill');
    assert.ok(css.includes('.tb-clock{position:static;transform:none;justify-self:center'), 'clock pill is a real centred grid item (mobile fix 2026-11-30: absolute centring let the left pills run into it)');
    assert.ok(html.includes('id="tray" class="tb-pill tb-tray"'), 'tray icons must live in one rounded quick-settings pill');
    assert.ok(html.includes('id="tray-power"'), 'shutdown icon belongs in the unified pill');
    assert.ok(css.includes('.tb-pill{display:inline-flex') && css.includes('border-radius:999px'), 'top-bar items are GNOME pills (rounded-full)');
    assert.ok(css.includes('.tb-pill:hover{background:rgba(255,255,255,.15)}'), 'pill hover is white/15 like GNOME');
    assert.ok(js.includes("icon('panDown')"), 'menu carets use the real pan-down-symbolic icon');
    assert.ok(js.includes('icons/ciago-os-logo.png'), 'brand uses the real Ciago OS logo PNG (Step 0)');
    assert.ok(js.includes("icon('search')"), 'Search button uses the real system-search-symbolic icon');
    assert.ok(css.includes('background:#28282d') && css.includes('border:1px solid rgba(255,255,255,.09)') && css.includes('border-radius:14px'), 'menus are Libadwaita popovers (14px radius, #28282d, white/09 border)');
  });""",
"""  test('Aero: no top bar — the taskbar carries search, clock and the tray', () => {
    const css = read('css/styles.css');
    const html = read('index.html');
    const js = read('js/app.js');
    assert.ok(!html.includes('id="topbar"'), 'no top bar in Aero — the bottom taskbar is the only system bar');
    assert.ok(!css.includes('#topbar{height:36px;'), 'no 36px top-bar rule left');
    assert.ok(!html.includes('id="ws-pill"'), 'no workspace pill');
    assert.ok(js.includes('function toggleAppGrid()') && js.includes("appsBtn.onclick=()=>toggleAppGrid()"), 'App Grid stays reachable via the taskbar Show Apps button and Super key');
    assert.ok(html.includes('id="clock" class="tb-pill tb-clock"'), 'clock must be a pill in the taskbar');
    assert.ok(html.includes('id="tray" class="tb-pill tb-tray"'), 'tray icons must live in one rounded quick-settings pill in the taskbar');
    assert.ok(html.includes('id="tray-power"'), 'shutdown icon belongs in the unified pill');
    assert.ok(html.includes('id="task-search"'), 'search pill lives in the taskbar');
    assert.ok(html.includes('id="task-copilot"'), 'Copilot button lives in the taskbar');
    assert.ok(js.includes('icons/ciago-os-logo.png'), 'Start button uses the real Ciago OS logo PNG');
    assert.ok(!js.includes("icon('panDown')"), 'no menu carets left — the top-bar menus are gone');
  });""")

# --- 767: calendar popover is bottom-anchored now ---
rep("    assert.ok(css.includes('.gnome-pop{position:fixed;top:44px;left:50%;transform:translateX(-50%)'), 'popover is centred under the clock pill');",
    "    assert.ok(css.includes('.gnome-pop{position:fixed;top:auto;bottom:68px;left:50%;transform:translateX(-50%)'), 'popover is centred above the taskbar');")

# --- 779 + 926: dock-on-top -> taskbar-on-top (in the needle arrays) ---
rep("'Type to search', 'dock-on-top'])", "'Type to search', 'taskbar-on-top'])")
rep("'hot-corner', 'dock-on-top'])", "'hot-corner', 'taskbar-on-top'])")

# --- 1022: Copilot button is in the taskbar now ---
rep("    assert.ok(html.includes('id=\"copilot-btn\"'), 'Copilot top-bar button exists');",
    "    assert.ok(html.includes('id=\"task-copilot\"'), 'Copilot taskbar button exists');")

# --- 1175: 7 photos now (aurora added), aurora default ---
rep("  test('only the 6 photo backgrounds exist; Cyber Assassin is the default', () => {",
    "  test('only the 7 photo backgrounds exist; Aurora is the default', () => {")
rep("    assert.ok(js.includes(\"const BG_DEFAULTS={style:'assassin'\"), 'assassin is the default background');",
    "    assert.ok(js.includes(\"const BG_DEFAULTS={style:'aurora'\"), 'aurora is the default background');")
rep("    assert.ok(js.includes(\"const BG_LABELS={assassin:'Cyber Assassin',hacker:'Faceless Hacker',anime:'Pink-Haired Hacker',skull:'Red Data Skull',mystic:'Mystic Hacker',itachi:'Itachi Wallpaper'\"), 'the 6 photo backgrounds are labelled');",
    "    assert.ok(js.includes(\"const BG_LABELS={aurora:'Aurora — glass waves',assassin:'Cyber Assassin',hacker:'Faceless Hacker',anime:'Pink-Haired Hacker',skull:'Red Data Skull',mystic:'Mystic Hacker',itachi:'Itachi Wallpaper'\"), 'the 7 photo backgrounds are labelled');")
rep("    assert.ok(js.includes(\"const BG_ORDER=['assassin','hacker','anime','skull','mystic','itachi','video-gojo','video-breach','video-breach60'];\"), 'one shared wallpaper cycle order (6 photos + 3 user videos)');",
    "    assert.ok(js.includes(\"const BG_ORDER=['aurora','assassin','hacker','anime','skull','mystic','itachi','video-aurora','video-gojo','video-breach','video-breach60'];\"), 'one shared wallpaper cycle order (7 photos + 4 live wallpapers)');")

# --- 1195: Settings lists aurora first ---
rep("    assert.ok(js.includes('value=\"assassin\">Cyber Assassin (default)'), 'Settings lists the assassin first');",
    "    assert.ok(js.includes('value=\"aurora\">Aurora — glass waves (default)'), 'Settings lists the aurora first');")
rep("  test('Settings offers only the 6 photos; Emblem and Rain controls are gone', () => {",
    "  test('Settings offers the 7 photos; Emblem and Rain controls are gone', () => {")

# --- 1251: the logo is on the taskbar Start button now ---
rep("    assert.ok(js.includes(\"bi.innerHTML='<img src=\\\"icons/ciago-os-logo.png\\\" alt=\\\"Ciago OS logo\\\">';\"), 'top-left brand pill uses the logo PNG');",
    "    assert.ok(html.includes('<img src=\"icons/ciago-os-logo.png\" alt=\"Ciago OS\">'), 'taskbar Start button uses the logo PNG');")
rep("  test('logo renders on boot splash, lock screen and top-left pill', () => {",
    "  test('logo renders on boot splash, lock screen and taskbar Start button', () => {")

# --- 1335: taskbar-apps scrollbar, not the dock's ---
rep("    assert.ok(css.includes('#dock{scrollbar-width:none}'), 'dock scrollbar hidden on touch scroll');",
    "    assert.ok(css.includes('#taskbar-apps{scrollbar-width:none}'), 'taskbar app row scrollbar hidden on touch scroll');")

# --- 1513: canvas loop + videobg blur now include the aurora and the taskbar ---
rep("    assert.ok(js.includes(\"if(!bgRainOn() && !bgNodesOn()){ requestAnimationFrame(draw); return; }\"), 'canvas draw loop does no work when rain/nodes are off');",
    "    assert.ok(js.includes(\"if(!bgRainOn() && !bgNodesOn() && !bgAuroraOn()){ requestAnimationFrame(draw); return; }\"), 'canvas draw loop does no work when rain/nodes/aurora are off');")
rep("    assert.ok(js.includes(\"if(cv && !bgRainOn() && !bgNodesOn()){ const cx=cv.getContext('2d'); if(cx) cx.clearRect(0,0,cv.width,cv.height); }\"), 'canvas cleared once when switching to a style with no rain/nodes');",
    "    assert.ok(js.includes(\"if(cv && !bgRainOn() && !bgNodesOn() && !bgAuroraOn()){ const cx=cv.getContext('2d'); if(cx) cx.clearRect(0,0,cv.width,cv.height); }\"), 'canvas cleared once when switching to a style with no rain/nodes/aurora');")
rep("    assert.ok(css.includes('body[data-videobg=\"1\"] #topbar{backdrop-filter:blur(6px)'), 'top bar blur lightened in video mode');",
    "    assert.ok(css.includes('body[data-videobg=\"1\"] #taskbar{backdrop-filter:blur(8px)'), 'taskbar blur lightened in video mode');")
rep("    assert.ok(css.includes('body[data-videobg=\"1\"] #dock{backdrop-filter:blur(8px)'), 'dock blur lightened in video mode');",
    "    assert.ok(js.includes('function bgAuroraOn()'), 'live aurora is a canvas animation (video generation is unavailable in this region)');")

# --- 1536: the cycle order includes aurora + live aurora ---
rep("    assert.ok(js.includes(\"const BG_ORDER=['assassin','hacker','anime','skull','mystic','itachi','video-gojo','video-breach','video-breach60'];\"), 'single cycle order incl. videos');",
    "    assert.ok(js.includes(\"const BG_ORDER=['aurora','assassin','hacker','anime','skull','mystic','itachi','video-aurora','video-gojo','video-breach','video-breach60'];\"), 'single cycle order incl. videos');")

# --- 1697: the taskbar hides while the keyboard is open ---
rep("    assert.ok(css.includes('body.kb-open #dock{display:none}'), 'the dock hides while the keyboard is open');",
    "    assert.ok(css.includes('body.kb-open #taskbar{display:none}'), 'the taskbar hides while the keyboard is open');")

open(P, 'w').write(s)
print('PATCH OK — tests/test.js updated')
