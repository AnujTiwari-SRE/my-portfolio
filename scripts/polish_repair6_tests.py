#!/usr/bin/env python3
"""Repair 6 test updates: widgets are gone, tray is Windows-style,
left RocketDock added, real icons wired in."""
import io

def patch(path, old, new, n=1):
    s = io.open(path, encoding='utf-8').read()
    if old not in s:
        if new in s:
            print('already:', old[:60].replace('\n', ' '))
            return
        raise AssertionError('NOT FOUND: ' + old[:90])
    s = s.replace(old, new, n)
    io.open(path, 'w', encoding='utf-8').write(s)
    print('ok:', old[:60].replace('\n', ' '))

T = 'tests/test.js'

# 1. tray: no power icon; Windows order tray -> clock -> bell; two-line clock
patch(T,
      "    assert.ok(html.includes('id=\"tray-power\"'), 'shutdown icon belongs in the unified pill');",
      "    assert.ok(!html.includes('id=\"tray-power\"'), 'Windows has no power icon in the tray — power lives in the Action Center footer and the Start power row');\n    assert.ok(html.indexOf('id=\"clock\"') < html.indexOf('id=\"tray-bell\"'), 'Windows order: tray pill, clock, then the bell at the far right');\n    assert.ok(html.includes('id=\"clock-time\"') && html.includes('id=\"clock-date\"'), 'the clock shows time over date, like Windows');")

# 2. notify test: widgets gone
patch(T,
      "  test('GNOME notify store + toasts under the clock + Conky widget', () => {",
      "  test('GNOME notify store + toasts under the clock (widgets removed, user 2026-12-03)', () => {")
patch(T,
      "    for (const needle of ['function notify(o)', 'function toast(m)', 'NOTIFS', 'ciago_notifs', 'function fetchSysinfo(', '/api/os/sysinfo', 'function wallPoll(', '/api/os/wall', 'function renderConky(', 'function conkyOn()', 'function setConky(', 'Edge connected']) {",
      "    for (const needle of ['function notify(o)', 'function toast(m)', 'NOTIFS', 'ciago_notifs', 'function fetchSysinfo(', '/api/os/sysinfo', 'function wallPoll(', '/api/os/wall', 'Edge connected']) {")
patch(T,
      "    assert.ok(html.includes('id=\"conky\"'), 'Conky widget must exist');\n    assert.ok(js.includes('id=\"set-widget\"'), 'Desktop Widget toggle lives in Settings now');",
      "    assert.ok(!html.includes('id=\"conky\"') && !html.includes('id=\"widgets\"'), 'no widgets rail on the desktop any more (user, 2026-12-03)');\n    assert.ok(!js.includes('id=\"set-widget\"'), 'the Settings Desktop Widget toggle is gone with the widgets');")

# 3. window size: widgetsRail is 0 now
patch(T,
      "    assert.ok(js.includes('const widgetsRail=(typeof conkyOn===\\'function\\' && innerWidth>700 && conkyOn())?270:0;'), 'centred windows keep clear of the 270px desktop widgets rail');",
      "    assert.ok(js.includes('const widgetsRail=0;'), 'no widgets rail any more — centred windows use the full viewport');")

# 4. recovery mode no longer touches widgets
patch(T,
      "    assert.ok(js.includes(\"if(bootMode===\\'recovery\\'){ conkySessionOff=true; refreshConky();\"), 'recovery mode is a real minimal-services boot (widgets off for this session only)');",
      "    assert.ok(js.includes(\"if(bootMode==='recovery'){ toast('Recovery mode — minimal services'); }\"), 'recovery mode is a real minimal-services boot (no widgets to turn off any more)');")

# 5. Conky redesign test -> widgets CSS is gone
patch(T,
      """  test('Conky redesign keeps the blurry background', () => {
    const css = read('css/styles.css'); const js = read('js/app.js');
    assert.ok(css.includes('#conky{') && css.includes('backdrop-filter:blur(12px)'), 'Conky keeps its blurry background');
    assert.ok(js.includes('wg-head') && js.includes('renderGpuCard()'), 'the GPU card has a header (the old Edge LIVE card is gone)');
    assert.ok(css.includes('#conky .ck-live{'), 'LIVE badge is styled');
  });""",
      """  test('Conky widget CSS is gone with the widgets (user, 2026-12-03)', () => {
    const css = read('css/styles.css'); const js = read('js/app.js');
    assert.ok(!css.includes('#conky{') && !css.includes('#widgets{') && !css.includes('.widget{'), 'no Conky/widgets CSS left');
    assert.ok(js.includes('function renderGpuCard()'), 'the GPU helper stays as a guarded no-op for the Monitor app');
  });""")

# 6. Conky polish test -> widgets CSS is gone
patch(T,
      """  test('Conky polish keeps the blurry background', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('backdrop-filter:blur(12px)'), 'Conky blur is untouched');
    assert.ok(css.includes('#conky::before'), 'Conky has the new gradient accent line');
    assert.ok(css.includes('#conky .ck-head{margin-bottom:10px}'), 'Conky header has roomier spacing');
  });""",
      """  test('Conky polish rules are gone with the widgets (user, 2026-12-03)', () => {
    const css = read('css/styles.css'); const js = read('js/app.js');
    assert.ok(!css.includes('#conky::before'), 'no Conky gradient accent line left');
    assert.ok(!css.includes('#conky .ck-head'), 'no Conky header CSS left');
    assert.ok(js.includes('tm-processes'), 'the System Monitor app is the live monitor now');
  });""")

# 7. mobile widgets test -> no widgets at all
patch(T,
      "    assert.ok(css.includes('body[data-vp=\"cover\"] #conky,body[data-vp=\"phone\"] #conky{display:none}'), 'conky is hidden on small profiles (user asked for it gone on mobile)');\n    assert.ok(css.includes('#widgets{display:none}'), 'the whole widgets column is hidden on small profiles');",
      "    assert.ok(!html.includes('id=\"widgets\"'), 'there is no widgets column to hide — it is gone on every profile');\n    assert.ok(!css.includes('#conky'), 'no Conky CSS left at all');")

# 8. video wallpaper test: drop the conky blur needle
patch(T,
      "    assert.ok(css.includes('body[data-videobg=\"1\"] #conky{backdrop-filter:blur(6px)'), 'Conky blur lightened in video mode');",
      "    assert.ok(!css.includes('#conky'), 'no Conky rule left for video mode either');")

# 9. '5. the CIAGO EDGE / Conky bar is gone on mobile'
patch(T,
      """  test('5. the CIAGO EDGE / Conky bar is gone on mobile', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('body[data-vp="cover"] #conky,body[data-vp="phone"] #conky{display:none}'), 'Conky is display:none on cover/phone');
  });""",
      """  test('5. the CIAGO EDGE / Conky bar is gone on mobile', () => {
    const html = read('index.html');
    assert.ok(!html.includes('id="widgets"'), 'the widgets column is gone on mobile too — it no longer exists');
  });""")

# 10. Phase 4 glass widgets test -> widgets removed
patch(T,
      "  test('Phase 4 glass widgets: monitor card + calendar + music on the desktop', () => {",
      "  test('Phase 4 glass widgets are removed: no widgets on screen (user, 2026-12-03)', () => {")
patch(T,
      "    assert.ok(html.includes('id=\"widgets\"'), 'a widgets column sits on the desktop');",
      "    assert.ok(!html.includes('id=\"widgets\"'), 'the widgets column is gone (user, 2026-12-03)');")
patch(T,
      "    for (const w of ['id=\"conky\"', 'id=\"wg-mem\"', 'id=\"wg-net\"', 'id=\"wg-gpu\"']) assert.ok(html.includes(w), 'widget stays: ' + w);",
      "    for (const w of ['id=\"conky\"', 'id=\"wg-mem\"', 'id=\"wg-net\"', 'id=\"wg-gpu\"']) assert.ok(!html.includes(w), 'widget gone: ' + w);")
patch(T,
      "    assert.ok(css.includes('#widgets{position:fixed;right:14px;top:50px'), 'the widgets column lives top-right');\n    assert.ok(css.includes('.widget{background:rgba(35,38,51,.78)'), 'widgets are Aero glass');\n    assert.ok(css.includes('#widgets{display:none}'), 'widgets hide on small profiles');",
      "    assert.ok(!css.includes('#widgets{'), 'no widgets column CSS left');\n    assert.ok(!css.includes('.widget{'), 'no widget card CSS left');\n    assert.ok(css.includes('#side-dock{'), 'the hidden left dock replaces the widgets rail');")

# 11. Calendar macOS test: the red-today rule lives in the Calendar app now
patch(T,
      "    assert.ok(css.includes('.wg-cal .today{background:#FF3B30'), 'the desktop calendar widget matches with a red today circle');",
      "    assert.ok(css.includes('.macal-num.today{background:#FF3B30'), 'the Calendar app still marks today with a red circle (the desktop widget is gone)');")

# 12. Bell + widgets repair test
patch(T,
      "  test('Bell + widgets repair: bell glyph exists; recovery cannot stick widgets off (user, 2026-12-03 01:08 IST)', () => {\n    const js = read('js/app.js');",
      "  test('Bell + widgets repair: bell glyph exists; widgets removed (user, 2026-12-03)', () => {\n    const js = read('js/app.js');\n    const html = read('index.html');")
patch(T,
      """    assert.ok(js.includes('let conkySessionOff=false'), 'recovery hide is a session flag');
    assert.ok(js.includes("if(v==='0' && !localStorage.getItem('ciago_conky_user'))"), 'a stored widgets-off with no deliberate user choice is cleared once');
    assert.ok(js.includes("localStorage.setItem('ciago_conky_user','1')"), 'the Settings widget toggle records a deliberate choice');
    assert.ok(js.includes("conkySessionOff=true; refreshConky()"), 'recovery mode hides widgets for this session only');
    assert.ok(!js.includes("if(bootMode==='recovery'){ setConky(false)"), 'recovery mode no longer writes widgets-off to storage');""",
      """    assert.ok(!html.includes('id="widgets"'), 'the widgets column is gone entirely (user, 2026-12-03)');
    assert.ok(!js.includes('setConky(!conkyOn())'), 'no Settings toggle flips widgets any more');
    assert.ok(js.includes("if(bootMode==='recovery'){ toast('Recovery mode — minimal services'); }"), 'recovery mode no longer touches widgets');""")

# 13. Settings two-pane: set-widget is gone from the controls list
patch(T,
      " 'set-theme', 'set-bg-style', 'set-scan', 'set-keyboard', 'set-widget', 'set-layout', 'set-term-theme', 'set-volume', 'set-reset']) {",
      " 'set-theme', 'set-bg-style', 'set-scan', 'set-keyboard', 'set-layout', 'set-term-theme', 'set-volume', 'set-reset']) {")

# 14. Widgets 3x2 grid test -> grid is gone
patch(T,
      "  test('Widgets are a macOS-style 3x2 grid of compact cards', () => {",
      "  test('Widgets grid is gone; the live monitor lives in the System Monitor app (user, 2026-12-03)', () => {")
patch(T,
      """    for (const id of ['wg-mem', 'wg-net', 'wg-gpu']) {
      assert.ok(html.includes(`id="${id}"`), `widgets column is missing the ${id} card`);
      assert.ok(js.includes(id), `renderConky must fill the ${id} card`);
    }""",
      """    for (const id of ['wg-mem', 'wg-net', 'wg-gpu']) {
      assert.ok(!html.includes(`id="${id}"`), `widget gone: ${id}`);
    }""")
patch(T,
      "    assert.ok(css.includes('#widgets{position:fixed;right:14px;top:50px;width:320px;z-index:5;display:grid;grid-template-columns:1fr 1fr;'), 'widgets are a 2-column grid');\n    assert.ok(css.includes('border-radius:18px'), 'widget cards use the mac 18px radius');\n    assert.ok(css.includes('.wg-big{font-size:20px'), 'widget cards show a big value');",
      "    assert.ok(!css.includes('#widgets{'), 'no widgets column CSS left');\n    assert.ok(css.includes('#side-dock-items{'), 'the side dock takes the widgets rail\\'s place on the desktop');\n    assert.ok(!css.includes('.wg-big{'), 'no widget big-value CSS left');")
patch(T,
      "    assert.ok(css.includes('.wg-spark{width:100%;height:54px;'), 'the Network sparkline is tall enough to read as a graph');",
      "    assert.ok(!css.includes('.wg-spark{'), 'no widget sparkline CSS left');")

# 15. Tray hover: whole pill now, Windows-style
patch(T,
      """  test('Tray hover highlights each icon on its own, not the whole tray as one pill', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('#tray.tb-pill:hover{background:transparent}'), 'the tray group itself has no pill hover any more');
    assert.ok(css.includes('#tray>span:hover,#tray>button:hover{background:rgba(255,255,255,.14)}'), 'each tray icon gets its own hover highlight');
    assert.ok(!css.includes('#tray-vol:hover{color:var(--green2)}'), 'the green volume hover is gone');
  });""",
      """  test('Tray hover highlights the whole pill, Windows-style (user, 2026-12-03)', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('#tray.tb-pill:hover{background:rgba(255,255,255,.15)}'), 'the whole tray pill highlights on hover, like Windows');
    assert.ok(!css.includes('#tray>span:hover,#tray>button:hover'), 'no per-icon hover any more');
    assert.ok(!css.includes('#tray-vol:hover{color:var(--green2)}'), 'the green volume hover is gone');
  });""")

print('repair 6 tests updated')
