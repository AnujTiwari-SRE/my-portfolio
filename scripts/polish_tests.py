#!/usr/bin/env python3
"""Update stale test needles for the polish round (Settings two-pane, Files
layout, Monitor polish, Win11 Quick Settings, centred Start Menu, macOS
widgets) and add new tests pinning the new structures.
"""
import io

T = 'tests/test.js'
t = io.open(T, encoding='utf-8').read()

def rep(old, new, n=1):
    global t
    assert old in t, 'NOT FOUND: ' + old[:90]
    t = t.replace(old, new, n)

# --- 1. Control Center dropdown test: pill() -> tile()/row() ---
rep("'cc-pill', 'cc-vol'", "'qs-tile', 'qs-grid', 'qs-music', 'qs-foot', 'qs-more-btn', 'cc-vol'")
rep('"pill(\'wifi\'", "pill(\'bt\'", "pill(\'power\'", "pill(\'night\'", "pill(\'dark\'", "pill(\'dnd\'", "pill(\'airplane\'", "pill(\'wallpaper\'"',
    '"tile(\'wifi\'", "tile(\'bt\'", "tile(\'power\'", "tile(\'dark\'", "row(\'night\'", "row(\'dnd\'", "row(\'airplane\'", "row(\'wallpaper\'"')

# --- 2. Wi-Fi/BT/Airplane test ---
rep('for (const needle of ["pill(\'wifi\'", "pill(\'bt\'", "pill(\'airplane\'"',
    'for (const needle of ["tile(\'wifi\'", "tile(\'bt\'", "row(\'airplane\'"')

# --- 3. Tray click / Esc test ---
rep("if(e.key==='Escape'){ $('#search-overlay').classList.remove('on'); hideCcPanel(); hideCalPopover(); hideAppGrid(); hideNotifBar(); }",
    "if(e.key==='Escape'){ $('#search-overlay').classList.remove('on'); hideCcPanel(); hideCalPopover(); hideAppGrid(); hideNotifBar(); closeQuickLook(); }")

# --- 4. Files sidebar resume -> This PC User Folders resume card ---
rep('assert.ok(js.includes("icon(\'doc\')+\' Anuj_Resume.pdf"), \'Files sidebar resume must use the doc icon\');',
    'assert.ok(js.includes(\'data-nav-resume="1"\'), \'Files This PC view links the resume\');\n    assert.ok(js.includes(\'<span class="nm">Anuj_Resume.pdf</span>\'), \'Files This PC User Folders show the resume with the doc icon\');')

# --- 5. App Grid overlay test: centred Start panel, no Open Windows ---
rep("for (const needle of ['function renderAppGrid()', 'function toggleAppGrid()', 'function hideAppGrid()', 'const AG_APPS=', 'Open Windows', 'Applications', 'id=\"ag-input\"', 'Type to search', 'taskbar-on-top']) {",
    "for (const needle of ['function renderAppGrid()', 'function toggleAppGrid()', 'function hideAppGrid()', 'const AG_APPS=', 'Recommended', 'Pinned', 'Applications', 'id=\"ag-input\"', 'Type here to search', 'ag-panel', 'ag-foot', 'taskbar-on-top']) {")
rep("assert.ok(css.includes('#app-grid{position:fixed;inset:0;'), 'app grid is a full-screen overlay');",
    "assert.ok(css.includes('#app-grid{position:fixed;inset:0;'), 'app grid container is full-screen (the panel inside it is centred)');\n    assert.ok(css.includes('.ag-panel{width:min(640px,94vw);'), 'Start Menu is a centred floating panel, not a full-screen overlay');\n    assert.ok(!js.includes('Open Windows'), 'the Start Menu has no Open Windows section — the taskbar dots show running apps');")

# --- 6. Window size test: widgets-rail inset ---
rep('"let W=w?Math.max(320,Math.min(w,innerWidth-16)):Math.round(frameW*0.8)"',
    '"let W=w?Math.max(320,Math.min(w,innerWidth-16-widgetsRail)):Math.round(frameW*0.8)"')
rep("assert.ok(js.includes('const frameW=innerWidth>=1920?1440:innerWidth;'), 'ultrawide spawns inside a centred 1440px reference frame (Step 1)');",
    "assert.ok(js.includes('const widgetsRail=(typeof conkyOn===\\'function\\' && innerWidth>700 && conkyOn())?270:0;'), 'centred windows keep clear of the 270px desktop widgets rail');\n    assert.ok(js.includes('const frameW=(innerWidth>=1920?1440:innerWidth)-widgetsRail;'), 'ultrawide spawns inside a centred 1440px reference frame, minus the widgets rail (Step 1)');")
rep('"el.style.left=Math.max(0,Math.round((((dual&&!smallWin)?innerWidth/2:innerWidth)-W)/2))+\'px\';"',
    '"el.style.left=Math.max(0,Math.round((((dual&&!smallWin)?innerWidth/2:(innerWidth-widgetsRail))-W)/2))+\'px\';"')

# --- 7. Copilot/WhatsNew test ---
rep('"pill(\'whatsnew\'", "pill(\'share\'"',
    '"row(\'whatsnew\'", "row(\'share\'"')

# --- 8. Mode pill tests -> Mode toggle in the More section ---
rep("assert.ok(js.includes(\"pill('mode',icon('shield'),'Mode',mode==='hacker'?'Hacker':'Recruiter',mode==='hacker')\"), 'Quick Settings still offers the Mode pill');",
    "assert.ok(js.includes(\"row('mode',icon('shield'),'Mode',mode==='hacker'?'Hacker':'Recruiter',mode==='hacker')\"), 'Quick Settings still offers the Mode toggle (in More toggles)');")
rep("test('Quick Settings has a Mode pill that toggles the mode', () => {",
    "test('Quick Settings has a Mode toggle that switches the mode', () => {")
rep("assert.ok(js.includes(\"pill('mode',icon('shield'),'Mode',mode==='hacker'?'Hacker':'Recruiter',mode==='hacker')\"), 'Mode pill in Quick Settings');",
    "assert.ok(js.includes(\"row('mode',icon('shield'),'Mode',mode==='hacker'?'Hacker':'Recruiter',mode==='hacker')\"), 'Mode toggle in Quick Settings');")

# --- 9. Conky collapse test -> widgets hidden on small profiles (collapse code removed) ---
rep("test('CIAGO EDGE card is hidden on mobile (user, 2026-11-30) — collapse code remains', () => {",
    "test('CIAGO EDGE widgets are hidden on mobile (user, 2026-11-30) — no collapse code', () => {")
rep("    assert.ok(css.includes('body[data-vp=\"cover\"] #conky.collapsed .row,'), 'collapsed conky hides its rows');\n    assert.ok(js.includes(\"if(['cover','phone'].includes(viewportProfile())) el.classList.add('collapsed');\"), 'conky starts collapsed on small profiles');\n    assert.ok(js.includes(\"el.classList.toggle('collapsed')\"), 'tapping the header toggles the card');",
    "    assert.ok(css.includes('#widgets{display:none}'), 'the whole widgets column is hidden on small profiles');\n    assert.ok(!js.includes(\"el.classList.add('collapsed')\"), 'the dead per-card collapse code is gone — the column hides as one');\n    assert.ok(!js.includes(\"el.classList.toggle('collapsed')\"), 'no collapse toggle left');")

# --- 10. Conky Edge label test ---
rep("assert.ok(js.includes(\"'<div class=\\\"row\\\"><span>Edge</span><b>'\"), 'Conky shows a short \"Edge\" label');",
    "assert.ok(js.includes(\"Edge '+esc(sys&&sys.colo\"), 'the Network widget shows a short Edge label');")

# --- 11. renderFiles title test ---
rep("assert.ok(js.includes(\"win.querySelector('.win-title-text').textContent = 'File Manager — '+path;\"), 'renderFiles targets the centred title span');",
    "assert.ok(js.includes(\"win.querySelector('.win-title-text').textContent = 'Files — '+(isThisPC?'This PC':path);\"), 'renderFiles targets the centred title span');")

# --- 12. Settings Applications section test ---
rep("assert.ok(js.includes('<h3>Applications</h3>'), 'Settings has an Applications section');",
    "assert.ok(js.includes('<section data-sec=\"apps\" hidden><h2>Applications</h2>'), 'Settings has an Applications section in the two-pane layout');")

# --- 13. Widget honest CPU test ---
rep("assert.ok(js.includes('CPU simulated in-browser, like the System Monitor'), 'the widget labels its simulated CPU honestly');",
    "assert.ok(js.includes('Simulated in-browser'), 'the CPU widget labels its simulated numbers honestly');\n    assert.ok(js.includes('JS heap — real'), 'the Memory widget says when its number is the real JS heap');")

# --- 14. Launcher Pinned/Recent/footer test ---
rep("assert.ok(js.includes('Pinned Apps'), 'launcher has a Pinned Apps section');",
    "assert.ok(js.includes('Pinned <button'), 'launcher has a Pinned section');")
rep("assert.ok(js.includes('Recent Files &amp; Projects'), 'launcher has a Recent Files & Projects section');",
    "assert.ok(js.includes('Recommended'), 'launcher has a Recommended section');")
rep("assert.ok(css.includes('.ag-user img{width:56px;height:56px;border-radius:50%'), 'user avatar is a round photo');",
    "assert.ok(css.includes('.ag-panel .ag-user img{width:40px;height:40px}'), 'user avatar is a round photo in the footer');")
rep("assert.ok(css.includes('.ag-power{'), 'power row is styled');",
    "assert.ok(css.includes('.ag-foot{'), 'user + power footer is styled');")

# --- 15. new polish-round tests ---
NEW_TESTS = """
describe('Polish round (user, 2026-12-03): Settings, Files, Monitor, Quick Settings, Start, Widgets', () => {
  test('Settings is a two-pane window: nav + sections, all controls kept', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    for (const needle of ['set-layout', 'set-nav', 'data-sec="personal"', 'data-sec="system"', 'data-sec="apps"', 'data-sec="about"', 'Personalization', 'set-theme', 'set-bg-style', 'set-scan', 'set-keyboard', 'set-widget', 'set-layout', 'set-term-theme', 'set-volume', 'set-reset']) {
      assert.ok(js.includes(needle), `Settings two-pane missing: ${needle}`);
    }
    assert.ok(js.includes("sc.hidden=sc.dataset.sec!==b.dataset.sec"), 'nav switches the visible section');
    assert.ok(css.includes('.set-layout{display:flex;height:100%'), 'Settings layout is a flex two-pane');
    assert.ok(css.includes('.set-nav{width:210px'), 'Settings nav pane is 210px');
  });
  test('File Explorer: toolbar, address bar, command bar, grouped nav, This PC, status bar', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    for (const needle of ['fe-toolbar', 'fe-addr', 'fe-cmdbar', 'fe-status', 'data-thispc', 'Devices and Drives', 'User Folders', 'navigator.storage.estimate', 'Browser storage', 'Quick Access', 'This PC', 'Places', 'New Folder', 'Terminal Here', 'Quick Look (Space)', 'fe-search', 'data-addr', 'data-nav="back"', 'data-nav="fwd"', 'data-nav="up"', 'data-nav="refresh"']) {
      assert.ok(js.includes(needle), `File Explorer layout missing: ${needle}`);
    }
    assert.ok(js.includes('function openQuickLook('), 'Quick Look opens fullscreen from a selected file');
    assert.ok(js.includes('function closeQuickLook('), 'Quick Look closes');
    assert.ok(js.includes('const extraFolders={};'), 'New Folder keeps session-only folders');
    assert.ok(css.includes('.file-layout .sidebar{width:210px}'), 'Files nav pane is 210px');
    assert.ok(css.includes('.ql-overlay{position:fixed;inset:0;'), 'Quick Look is a fullscreen overlay');
  });
  test('System Monitor: views fill the window, status bar, Disk + Network, rail inset', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    for (const needle of ['tm-status', 'tm-table-wrap', 'data-sort="disk"', 'data-sort="net"', 'Mbps', 'widgetsRail', 'rgba(96,205,255,.14)']) {
      assert.ok(js.includes(needle) || css.includes(needle), `Monitor polish missing: ${needle}`);
    }
    assert.ok(css.includes('.tm-view{flex:1;display:flex;flex-direction:column;min-height:0}'), 'monitor views flex-fill the window');
    assert.ok(css.includes('.tm-foot{margin-top:auto;'), 'the monitor note pins to the bottom');
    assert.ok(css.includes('.tm-status{display:flex;'), 'monitor has a bottom status bar');
  });
  test('Quick Settings is a Windows 11 flyout: sliders, 2x2 tiles, music, footer', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    for (const needle of ['qs-grid', 'qs-tile', 'qs-music', 'qs-foot', 'qs-more-btn', 'qs-mu-play', 'More toggles', 'tile(\'wifi\'', 'tile(\'dark\'', 'tile(\'power\'', 'qs-mu-prev', 'qs-mu-next']) {
      assert.ok(js.includes(needle), `Quick Settings flyout missing: ${needle}`);
    }
    assert.ok(css.includes('.qs-grid{display:grid;grid-template-columns:1fr 1fr;'), 'quick settings tiles are a 2x2 grid');
    assert.ok(css.includes('.qs-tile.on{background:var(--green)'), 'an on tile uses the accent fill');
    assert.ok(!js.includes('cc-pill'), 'the old GNOME-style pill markup is gone');
  });
  test('Start Menu is a centred panel: search, Pinned, Recommended, user + power footer', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    for (const needle of ['ag-panel', 'ag-foot', 'ag-all-btn', 'All apps', 'Recommended', 'ag-settings-btn', 'data-pw="shutdown"', 'data-pw="restart"', 'data-pw="lock"']) {
      assert.ok(js.includes(needle), `Start Menu missing: ${needle}`);
    }
    assert.ok(css.includes('#app-grid{position:fixed;inset:0;z-index:8000;background:transparent;'), 'the launcher container is a transparent click-catcher');
    assert.ok(css.includes('.ag-panel{width:min(640px,94vw);'), 'the Start panel is centred at 640px');
  });
  test('Widgets are a macOS-style 3x2 grid of compact cards', () => {
    const js = read('js/app.js');
    const html = read('index.html');
    const css = read('css/styles.css');
    for (const id of ['wg-mem', 'wg-net', 'wg-edge']) {
      assert.ok(html.includes(`id="${id}"`), `widgets column is missing the ${id} card`);
      assert.ok(js.includes(id), `renderConky must fill the ${id} card`);
    }
    assert.ok(js.includes('pingHist'), 'the Network widget keeps a live ping history for its sparkline');
    assert.ok(css.includes('#widgets{position:fixed;right:14px;top:50px;width:320px;z-index:5;display:grid;grid-template-columns:1fr 1fr;'), 'widgets are a 2-column grid');
    assert.ok(css.includes('border-radius:18px'), 'widget cards use the mac 18px radius');
    assert.ok(css.includes('.wg-big{font-size:20px'), 'widget cards show a big value');
  });
});
"""

t = t.rstrip('\n') + '\n' + NEW_TESTS
io.open(T, 'w', encoding='utf-8').write(t)
print('tests updated')
