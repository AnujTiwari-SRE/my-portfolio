import pathlib, re

p = pathlib.Path('tests/test.js'); s = p.read_text()

# ---------- 1. Control Center dropdown: top:38px now, + wallpaper/reset pills ----------
s = s.replace("assert.ok(css.includes('#cc-panel{') && css.includes('position:fixed') && css.includes('top:46px') && css.includes('right:8px'), '#cc-panel must be a fixed top-right dropdown');",
              "assert.ok(css.includes('#cc-panel{') && css.includes('position:fixed') && css.includes('top:38px') && css.includes('right:8px'), '#cc-panel must be a fixed top-right dropdown under the 30px top bar');")
s = s.replace("""    for (const needle of ['function toggleCcPanel()', 'function hideCcPanel()', 'function renderCcPanel()', "case 'control'", 'cc-pill', 'cc-vol', 'cc-bright', 'cc-batt', 'cc-gear', 'cc-lock', 'cc-power', 'cc-shot', 'data-cc="', "pill('wifi'", "pill('bt'", "pill('power'", "pill('night'", "pill('dark'", "pill('dnd'", "pill('keyboard'", "pill('airplane'", 'ciago_cc', 'CC_DEFAULTS', 'function saveCc()', 'function applyCc()', 'function lockOS()', 'function applyDarkStyle()', 'soundOn()', 'saveBgSettings()', 'applyBackground()', 'function openKeyboard()', 'function kbIsOpen()', 'function kbType(', 'getDisplayMedia']) {""",
              """    for (const needle of ['function toggleCcPanel()', 'function hideCcPanel()', 'function renderCcPanel()', "case 'control'", 'cc-pill', 'cc-vol', 'cc-bright', 'cc-batt', 'cc-gear', 'cc-lock', 'cc-power', 'cc-shot', 'data-cc="', "pill('wifi'", "pill('bt'", "pill('power'", "pill('night'", "pill('dark'", "pill('dnd'", "pill('keyboard'", "pill('airplane'", "pill('wallpaper'", "pill('reset'", 'ciago_cc', 'CC_DEFAULTS', 'function saveCc()', 'function applyCc()', 'function lockOS()', 'function applyDarkStyle()', 'soundOn()', 'saveBgSettings()', 'applyBackground()', 'function openKeyboard()', 'function kbIsOpen()', 'function kbType(', 'getDisplayMedia']) {""")

# ---------- 2. Window buttons: Libadwaita (24px circular, real Adwaita symbolic icons, centred title) ----------
old_start = s.index("  test('Window buttons: Windows 11 style, top-right, flush, close is red', () => {")
old_end = s.index("  test('Control Center volume slider drives Music Player gain + tray icon', () => {")
new_test = """  test('Window buttons: Libadwaita HeaderBar, 24px circular, real Adwaita symbolic icons, centred title', () => {
    const css = read('css/styles.css');
    const js = read('js/app.js');
    for (const needle of ['.win-title{height:40px;background:#2a2a2f', '.win-title-text{position:absolute', 'justify-content:center', '.win-btns{display:flex;gap:6px', 'width:24px;height:24px', 'border-radius:50%', '.win-btns button.close:hover{background:#e81123', '.window{position:absolute;background:#1e1e22;border:1px solid #38383f;border-radius:14px', 'box-shadow:0 20px 50px rgba(0,0,0,.65)']) {
      assert.ok(css.includes(needle), `Libadwaita window CSS missing: ${needle}`);
    }
    assert.ok(!css.includes('width:46px;height:40px'), 'old Windows 11 flush buttons must be gone');
    assert.ok(!css.includes('.win-btns button.close{border-radius:0 9px 0 0'), 'old Windows close corner must be gone');
    assert.ok(js.includes('class="win-title-text"'), 'window title span must carry .win-title-text');
    for (const b of ['data-a="min"', 'data-a="max"', 'data-a="close"']) {
      assert.ok(js.includes(b), `window button missing: ${b}`);
    }
    for (const ic of ["icon('winMin')", "icon('winMax')", "icon('winClose')"]) {
      assert.ok(js.includes(ic), `window button must use the real Adwaita symbolic icon: ${ic}`);
    }
    assert.ok(js.includes("if(e.target.tagName==='BUTTON')return;"), 'drag-to-move must ignore clicks on window buttons');
    assert.ok(css.includes('@media (max-width:768px){.window{left:0!important;top:0!important;width:100%!important;height:100%!important'), 'screens under 768px maximise windows below the top bar');
  });

"""
s = s[:old_start] + new_test + s[old_end:]

# ---------- 3. Tray click: Esc needle now closes popovers too; volume toggle keeps stopPropagation ----------
s = s.replace("""    for (const needle of ["tray.addEventListener('click'", "if(e.target.closest('#tray-vol')) return; toggleCcPanel();", "p.style.display='block'; p.classList.add('open')", "p.style.display='none'; p.classList.remove('open')", "!p.contains(e.target) && !e.target.closest('#tray') && !e.target.closest('.window')", "if(e.key==='Escape'){ $('#search-overlay').classList.remove('on'); hideCcPanel(); }"]) {""",
              """    for (const needle of ["tray.addEventListener('click'", "if(e.target.closest('#tray-vol')) return; toggleCcPanel();", "p.style.display='block'; p.classList.add('open')", "p.style.display='none'; p.classList.remove('open')", "!p.contains(e.target) && !e.target.closest('#tray') && !e.target.closest('.window')", "if(e.key==='Escape'){ $('#search-overlay').classList.remove('on'); hideCcPanel(); hideCalPopover(); hideAppGrid(); }"]) {""")
s = s.replace("""    assert.ok(js.includes("tv.onclick=()=>setSound(!soundOn())"), 'tray volume button must keep its sound toggle');""",
              """    assert.ok(js.includes("tv.onclick=e=>{ e.stopPropagation(); setSound(!soundOn()); };"), 'tray volume button must keep its sound toggle without opening the panel');""")

# ---------- 4. Dock: GNOME Dash geometry, 44px real icons, 4px dots, Show Apps ----------
old_start = s.index("  test('Dock is a bottom Fedora-style bar, icon-only with tooltips and running dots', () => {")
old_end = s.index("  test('Dock has a custom hover tooltip (native title alone did not show in checks)', () => {")
new_test = """  test('Dock is a GNOME Dash: real Adwaita icons 44px, 4px running dots, separator + Show Apps', () => {
    const css = read('css/styles.css');
    const js = read('js/app.js');
    const dockRule = css.match(/#dock\\{[^}]*\\}/)[0];
    assert.ok(/position:fixed/.test(dockRule), 'the dock must be fixed to the viewport, not a flex column on the left');
    assert.ok(/left:50%/.test(dockRule) && /bottom:10px/.test(dockRule), 'the dock must be centred at the bottom (left:50%, bottom:10px)');
    assert.ok(/border-radius:20px/.test(dockRule), 'the dock must be a rounded floating bar like the GNOME dash (20px)');
    assert.ok(/backdrop-filter:blur\\(20px\\)/.test(dockRule), 'the dock must blur the wallpaper behind it (blur-xl)');
    assert.ok(/#222226/.test(dockRule), 'the dock uses the GNOME dash surface #222226 at 85%');
    assert.ok(/rgba\\(255,255,255,.1\\)/.test(dockRule), 'the dock border is white/10');
    assert.ok(!/(?:^|[\\{\\s;])order\\s*:/.test(dockRule), 'the dock rule must not set flex order — it is fixed, not a flex item (note: "border:1px" is not an order property)');
    assert.ok(!/width:92px/.test(dockRule), 'the old 92px left column must be gone');
    assert.ok(css.includes('.dock-item .ico img{width:44px;height:44px'), 'dock app icons are 44px tiles');
    assert.ok(css.includes('filter:drop-shadow(0 2px 4px rgba(0,0,0,.4))'), 'dock icons have a subtle drop shadow');
    assert.ok(css.includes('.dock-item.active::after,.dock-item.running::after,.dock-item.minimized::after'), 'running/focused/minimized dots exist');
    assert.ok(css.includes('width:4px;height:4px;border-radius:50%'), 'running dots are 4px');
    assert.ok(css.includes('.dock-item.minimized .ico{opacity:.5}'), 'minimized apps are dimmed');
    assert.ok(css.includes('.dock-sep{width:1px;height:28px;background:rgba(255,255,255,.12)'), 'a vertical separator sits before Show Apps');
    assert.ok(js.includes('const DOCK_ICONS='), 'dock must use the real Adwaita icon files');
    assert.ok(js.includes("icons/adwaita/org.gnome.Nautilus.svg"), 'Files dock icon is the real Nautilus icon');
    assert.ok(js.includes("icons/adwaita/org.gnome.Terminal.svg"), 'Terminal dock icon is the real GNOME Terminal icon');
    assert.ok(js.includes("icons/adwaita/org.gnome.Builder.svg"), 'Projects dock icon is the real Builder icon');
    assert.ok(js.includes("icons/adwaita/org.gnome.Calculator.svg"), 'Calculator dock icon is the real GNOME Calculator icon');
    assert.ok(js.includes("icons/adwaita/org.gnome.TextEditor.svg"), 'Notes dock icon is the real Text Editor icon');
    assert.ok(js.includes("icons/adwaita/org.gnome.Calendar.svg"), 'Calendar dock icon is the real GNOME Calendar icon');
    assert.ok(js.includes("icons/adwaita/org.gnome.SystemMonitor.svg"), 'Monitor dock icon is the real System Monitor icon');
    assert.ok(js.includes("icons/adwaita/org.gnome.Music.svg"), 'Music dock icon is the real GNOME Music icon');
    assert.ok(js.includes('data-apps="1"'), 'Show Applications button exists at the end of the dock');
    assert.ok(js.includes("icon('appGrid')"), 'Show Applications uses the real view-app-grid-symbolic icon');
    assert.ok(js.includes('function toggleAppGrid()'), 'Show Applications toggles the App Grid overlay');
    assert.ok(js.includes('function syncDockDots()'), 'dock dots sync focused/running/minimized state');
    assert.ok(js.includes("title=\\"'+l+'\\""), 'dock items must have tooltips (icon-only, Fedora style)');
    assert.ok(css.includes('#taskbar{display:none'), 'the old bottom taskbar strip is gone — the dock + top-bar clock replace it');
    assert.ok(js.includes("$('#clock')"), 'top-bar clock still shows the date');
    assert.ok(css.includes('#dock{bottom:6px;padding:6px 8px;gap:6px}'), 'small screens keep the fixed bottom bar with smaller icons');
  });

"""
s = s[:old_start] + new_test + s[old_end:]

# ---------- 5. Quick Settings panel: data-apps (Show Apps) is not the old data-app launcher ----------
s = s.replace("""    assert.ok(!js.includes('data-app'), 'no data-app wiring left');""",
              """    assert.ok(!js.includes('data-app="'), 'no data-app wiring left (data-apps is the Show Applications button, not the old launcher row)');""")

# ---------- 6. Fedora icons: dock now uses <img> files; tray icons are set from JS ----------
s = s.replace("""    // Terminal and Contact are coloured app icons on the Fedora-style bottom dock now
    assert.ok(js.includes("appIcon('terminal')"), 'Terminal dock icon must be the coloured app icon');
    assert.ok(js.includes("appIcon('mail')"), 'Contact dock icon must be the coloured app icon');""",
              """    // Terminal and Contact are real Adwaita app icons on the GNOME dash now (loaded as <img>, appIcon() is the error fallback)
    assert.ok(js.includes("icons/adwaita/org.gnome.Terminal.svg"), 'Terminal dock icon must be the real GNOME Terminal icon');
    assert.ok(js.includes("icons/adwaita/avatar-default.svg"), 'Contact dock icon must be the real avatar icon');
    assert.ok(js.includes("data-fallback="), 'dock images fall back to the drawn appIcon() if a file fails to load');
    // The real symbolic icons are inlined (currentColor) for tray/panel/window controls
    for (const ic of ["icon('panDown')", "icon('battFull')", "icon('winMin')", "icon('winMax')", "icon('winClose')", "icon('emblemSys')", "icon('appGrid')"]) {
      assert.ok(js.includes(ic), `real Adwaita symbolic icon must be wired: ${ic}`);
    }
    assert.ok(js.includes('viewBox="0 0 16 16"'), 'real Adwaita symbolic icons are 16×16 with currentColor fills');""")
s = s.replace("""    // Docs icon: README in the dock and in Files
    assert.ok(js.includes("[appIcon('doc'),'README.txt','readme']"), 'dock README.txt must use the coloured doc app icon');
    assert.ok(js.includes("icon('doc')+' Anuj_Resume.pdf"), 'Files sidebar resume must use the doc icon');
    // Tray uses SVG
    assert.ok(html.includes('id="tray-wifi"') && html.includes('<svg class="ic"'), 'tray must contain inline SVG icons');
    assert.ok(css.includes('.dock-item .ico svg{width:40px;height:40px}'), 'dock icons sized for SVG');
    assert.ok(css.includes('.cc-pill-ico svg{width:20px;height:20px;display:block}'), 'panel pill icons sized for SVG');""",
              """    // Docs icon: README in the dock and in Files
    assert.ok(js.includes("icons/adwaita/x-office-document.svg"), 'dock README.txt must use the real Adwaita document icon');
    assert.ok(js.includes("icon('doc')+' Anuj_Resume.pdf"), 'Files sidebar resume must use the doc icon');
    // Tray icons are set from JS (updateTray) with the real Adwaita symbolic icons
    assert.ok(html.includes('id="tray-wifi"') && js.includes("icon('wifi')"), 'tray Wi-Fi must use the real network-wireless-signal-excellent icon');
    assert.ok(js.includes("icon('battFull')"), 'tray battery must use the real battery-full-charged icon while charging');
    assert.ok(css.includes('.dock-item .ico img{width:44px;height:44px'), 'dock icons sized for real app icons');
    assert.ok(css.includes('.cc-pill-ico svg{width:20px;height:20px;display:block}'), 'panel pill icons sized for SVG');""")

# ---------- 7. Fedora shift: window body is now Libadwaita #1e1e22 ----------
s = s.replace("""    assert.ok(css.includes('.window{position:absolute;background:var(--panel)'), 'window body must use the theme panel colour');""",
              """    assert.ok(css.includes('.window{position:absolute;background:#1e1e22;border:1px solid #38383f;border-radius:14px'), 'window body must use the Libadwaita surface #1e1e22 with #38383f border and 14px radius');""")

p.write_text(s)
print('7 failing tests updated')
