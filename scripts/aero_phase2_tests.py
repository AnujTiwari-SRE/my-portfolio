#!/usr/bin/env python3
"""Aero Phase 2 tests patch: rewrite the window-chrome + sizing + notification
tests for the Aero values, and add tests for the toast/notify split, the dedupe,
the bottom-right toasts, and the Files preview pane.
Run from ~/workspace/ciago-os-portfolio."""
import sys

P = 'tests/test.js'
s = open(P).read()
def rep(old, new, count=1):
    global s
    n = s.count(old)
    if n == 0:
        print('FAIL: not found:', old[:90].replace('\n','\\n')); sys.exit(1)
    if n != count:
        print(f'FAIL: found {n}x, expected {count}x:', old[:90].replace('\n','\\n')); sys.exit(1)
    s = s.replace(old, new)
    print('ok:', old[:60].replace('\n','\\n'))

# ---------- Window buttons: Aero traffic lights, left, glass ----------
rep("""  test('Window buttons: Libadwaita HeaderBar, 24px circular, real Adwaita symbolic icons, centred title', () => {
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
    assert.ok(js.includes("if(e.target.closest('button'))return;"), 'drag-to-move must ignore clicks on window buttons (closest catches the SVG icon inside the button)');
    assert.ok(css.includes('@media (max-width:768px){.window{left:0!important;top:0!important;width:100%!important;height:100%!important'), 'screens under 768px maximise windows below the top bar');
  });""",
"""  test('Window buttons: Aero traffic lights on the left, glass window, centred title', () => {
    const css = read('css/styles.css');
    const js = read('js/app.js');
    for (const needle of ['.win-title{height:42px;background:rgba(38,45,55,.7)', '.win-title-text{position:absolute', 'left:64px;right:12px', 'justify-content:center', '.win-btns{display:flex;gap:8px', 'position:absolute;left:12px;top:0;bottom:0', 'width:14px;height:14px', 'border-radius:50%', '.win-btns button.close{background:#FC665A', '.win-btns button.min{background:#F8C235', '.win-btns button.max{background:#34C542', '.window{position:absolute;background:rgba(35,38,51,.88)', 'backdrop-filter:blur(24px)', 'border:1px solid rgba(255,255,255,.16)', 'border-radius:10px', 'box-shadow:0 20px 50px rgba(0,0,0,.65)']) {
      assert.ok(css.includes(needle), `Aero window CSS missing: ${needle}`);
    }
    assert.ok(!css.includes('.win-title{height:40px;background:#2a2a2f'), 'old Fedora titlebar is gone');
    assert.ok(!css.includes('.window{position:absolute;background:#1e1e22'), 'old opaque window background is gone');
    assert.ok(!css.includes('.win-btns button.close:hover{background:#e81123'), 'old red-hover close button is gone');
    assert.ok(js.includes('class="win-title-text"'), 'window title span must carry .win-title-text');
    for (const b of ['data-a="min"', 'data-a="max"', 'data-a="close"']) {
      assert.ok(js.includes(b), `window button missing: ${b}`);
    }
    assert.ok(js.includes('data-a="close"') && js.indexOf('data-a="close"') < js.indexOf('data-a="min"'), 'traffic-light order is close, min, max (left to right)');
    assert.ok(!js.includes("icon('winMin')") && !js.includes("icon('winMax')") && !js.includes("icon('winClose')"), 'traffic lights are plain coloured circles, not Adwaita SVG icons');
    assert.ok(js.includes("if(e.target.closest('button'))return;"), 'drag-to-move must ignore clicks on window buttons');
    assert.ok(css.includes('@media (max-width:768px){.window{left:0!important;top:0!important;width:100%!important;height:100%!important'), 'screens under 768px maximise windows');
  });""")

# ---------- Windows honour their requested size ----------
rep("""  test('windows open centred at 75% of the viewport', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("const smallWin=['calc','keyboard','shutdown'].includes(id);"), 'only calc/keyboard/shutdown stay small');
    assert.ok(js.includes('const frameW=innerWidth>=1920?1440:innerWidth;'), 'ultrawide spawns inside a centred 1440px reference frame (Step 1)');
    assert.ok(js.includes('Math.round(frameW*0.8)'), 'openWindow defaults to 80% of the frame');
    assert.ok(js.includes('Math.round((innerHeight-36)*0.8)'), 'openWindow height is 80% under the 36px top bar');
    assert.ok(js.includes("el.style.left=Math.max(0,Math.round((((dual&&!smallWin)?innerWidth/2:innerWidth)-W)/2))+'px';"), 'window is centred horizontally (left segment on dual-screen foldables)');
    assert.ok(!js.includes("el.style.left=(40+ (winCount%5)*36)+'px';"), 'old cascade offset is gone');
  });""",
"""  test('windows honour the size they ask for (Aero Phase 2 fix 1)', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('const availH=innerHeight-60;'), 'available height is the viewport minus the 60px taskbar (no top bar)');
    assert.ok(js.includes("let W=w?Math.max(320,Math.min(w,innerWidth-16)):Math.round(frameW*0.8)"), 'a window that asks for a width gets it, clamped to the viewport');
    assert.ok(js.includes("H=h?Math.max(200,Math.min(h,availH-16)):Math.round(availH*0.8)"), 'a window that asks for a height gets it, clamped to the viewport');
    assert.ok(!js.includes('Math.round((innerHeight-36)*0.8)'), 'the old 36px-top-bar height formula is gone');
    assert.ok(js.includes('const frameW=innerWidth>=1920?1440:innerWidth;'), 'ultrawide spawns inside a centred 1440px reference frame (Step 1)');
    assert.ok(js.includes("el.style.left=Math.max(0,Math.round((((dual&&!smallWin)?innerWidth/2:innerWidth)-W)/2))+'px';"), 'window is centred horizontally (left segment on dual-screen foldables)');
    assert.ok(!js.includes("el.style.left=(40+ (winCount%5)*36)+'px';"), 'old cascade offset is gone');
  });""")

# ---------- Notification panel: no seeded demos ----------
rep("""    for (const n of ['NOTIF_APP', 'function timeAgo(', 'notif-card', 'notif-time', 'notif-x', "ciago_notifs_seeded", 'Software Updates Downloaded', 'File Operations']) assert.ok(js.includes(n), 'missing: ' + n);""",
"""    for (const n of ['NOTIF_APP', 'function timeAgo(', 'notif-card', 'notif-time', 'notif-x']) assert.ok(js.includes(n), 'missing: ' + n);
    assert.ok(!js.includes('ciago_notifs_seeded'), 'no seeded-demo flag: the notification list starts empty');
    assert.ok(!js.includes('Software Updates Downloaded'), 'seeded demo notification "Software Updates Downloaded" is gone');
    assert.ok(!js.includes('File Operations'), 'seeded demo notification "File Operations" is gone');""")

# ---------- Windows centred vertically (Aero: no top bar) ----------
rep("""  test('windows are centred on the full viewport vertically', () => {
    const js = read('js/app.js');
    // Windows are absolute inside #windows, which starts below the 36px top bar,
    // so el.style.top is relative to #windows (rendered top = 36 + styledTop).
    // The band is [0, innerHeight-36-91]: top bar above, ~91px dock zone below.
    assert.ok(js.includes("el.style.top=Math.round(Math.max(0,(innerHeight-36-91-H)/2))+'px';"), 'window top centres in the #windows band between the top bar and the dock');
    assert.ok(!js.includes('(36+(innerHeight-90)-H)/2'), 'the v24 viewport-relative formula is gone: it rendered 36px too low');
    assert.ok(!js.includes("Math.max(0,(innerHeight-H)/2))+'px'"), 'full-viewport centring is gone: it left the window sitting on the dock');
  });""",
"""  test('windows are centred on the full viewport vertically', () => {
    const js = read('js/app.js');
    // Aero: no top bar. #windows spans the viewport minus the 60px taskbar,
    // so el.style.top centres the window in [0, innerHeight-60].
    assert.ok(js.includes("el.style.top=Math.round(Math.max(0,(availH-H)/2))+'px';"), 'window top centres in the band above the taskbar');
    assert.ok(!js.includes('(innerHeight-36-91-H)/2'), 'the old top-bar + dock-zone formula is gone');
    assert.ok(!js.includes('(36+(innerHeight-90)-H)/2'), 'the v24 viewport-relative formula is gone: it rendered 36px too low');
    assert.ok(!js.includes("Math.max(0,(innerHeight-H)/2))+'px'"), 'full-viewport centring is gone: it left the window sitting on the dock');
  });""")

# ---------- New Phase 2 tests (appended at the end of the file) ----------
new_tests = '''
describe('Aero Phase 2: toasts are transient, notify dedupes, toasts sit bottom-right', () => {
  test('toast() never saves to the notification list (fix 2)', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('function showToastEl(n){'), 'the toast element is built by its own function');
    assert.ok(js.includes("function toast(m){ showToastEl({title:m, body:'', icon:'bell', category:'system'}); }"), 'toast() shows a floating toast and nothing else');
    assert.ok(!js.includes("function toast(m){ notify({title:m"), 'toast() no longer routes through notify()');
  });
  test('notify() dedupes by title+body so a repeated event is stored once (fix 2)', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("if(NOTIFS.some(x=>x.title===n.title && x.body===n.body)) return showToastEl(n);"), 'an identical notification is shown once and not re-saved');
    assert.ok(js.includes('NOTIFS.unshift(n); NOTIFS=NOTIFS.slice(0,20); saveNotifs();'), 'a new notification is still saved');
  });
  test('toasts sit bottom-right, above the taskbar (fix 3)', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('#toasts{position:fixed;bottom:68px;right:12px;left:auto;transform:none;'), 'the toast stack is bottom-right, above the 60px taskbar');
    assert.ok(!css.includes('#toasts{position:fixed;top:44px;left:50%;transform:translateX(-50%)'), 'the old top-centre toast stack is gone');
  });
  test('small-profile sheets no longer reserve space for the old top bar', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('body[data-vp="cover"] .window{left:0!important;top:0!important;'), 'cover sheets start at the top');
    assert.ok(css.includes('height:calc(100dvh - 60px)!important'), 'cover sheets end above the taskbar');
    assert.ok(css.includes('body[data-vp="phone"] .window{left:0!important;top:0!important;'), 'phone sheets start at the top');
    assert.ok(!css.includes('top:30px!important;width:100%!important;max-width:100vw;height:calc(100dvh - 30px - 60px)'), 'the old 30px top-bar offset on cover is gone');
    assert.ok(!css.includes('top:32px!important;width:100%!important;max-width:100vw;height:calc(100dvh - 32px - 66px)'), 'the old 32px top-bar offset on phone is gone');
  });
});

describe('Aero Phase 2: Files side preview pane', () => {
  test('Files has a 35% preview pane with code preview, Information, Quick Actions', () => {
    const js = read('js/app.js'); const css = read('css/styles.css');
    assert.ok(js.includes('id="file-preview"'), 'renderFiles adds the preview pane column');
    assert.ok(js.includes('function renderPreview(win, name, path){'), 'a preview renderer fills the pane');
    assert.ok(js.includes('function fileMeta(name, path){'), 'file metadata is computed from the real content');
    assert.ok(js.includes('function highlightCode(code, name){'), 'code preview is syntax-highlighted');
    assert.ok(js.includes('function fileTypeLabel(name){'), 'file type is labelled from the extension');
    assert.ok(css.includes('.file-preview{width:35%;'), 'the pane is 35% of the Files window');
    assert.ok(css.includes('.file-preview{width:35%;min-width:260px;flex-shrink:0;background:#1D1F26;'), 'the pane uses the reference #1D1F26 background');
    assert.ok(css.includes('.pv-codebox{background:#2C333D;'), 'the code panel uses the reference #2C333D background');
    for (const f of ['Type','Size','Created','Modified','Last Opened','Git Status','Permissions']) assert.ok(js.includes("'"+f+"'"), 'Information row missing: ' + f);
    for (const a of ['Open in VS Code','Run in Terminal','Share','More']) assert.ok(js.includes(a), 'Quick Action missing: ' + a);
    assert.ok(js.includes('Press Space to Quick Look fullscreen'), 'the Quick Look hint is present');
    assert.ok(css.includes('.syn-pre{color:#ED90C7}.syn-str{color:#E5965D}.syn-kw{color:#62ACDD}.syn-fn{color:#E0DE71}.syn-const{color:#72C2DD}'), 'the syntax palette matches the reference');
  });
  test('preview metadata is real, not placeholder data', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("const bytes=new Blob([content]).size;"), 'Size comes from the actual file content');
    assert.ok(js.includes("created:'Nov 29, 2026'"), 'Created is the real date the portfolio data was first committed');
    assert.ok(js.includes("git:'main'"), 'Git Status names the real deploy branch');
    assert.ok(!js.includes('Alex Mercer') && !js.includes('Lead Developer Aero'), 'no fictional placeholder identity in the preview pane');
    assert.ok(js.includes("fileContent(name, path)"), 'the preview shows the real file content');
  });
  test('selecting a file fills the preview pane; the old inline view is gone', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("renderPreview(win, f, path);"), 'clicking a file renders its preview');
    assert.ok(js.includes("classList.toggle('selected', x===b)"), 'the selected file is highlighted in the grid');
    assert.ok(!js.includes("body.querySelector('#file-view')"), 'the old inline #file-view under the grid is gone');
  });
});
'''
s = s.rstrip() + '\n' + new_tests
print('ok: new Phase 2 tests appended')

# ---------- kb-open sheet tests: the top-bar offsets are gone ----------
rep("assert.ok(css.includes('body.kb-open[data-vp=\"phone\"] .window{height:calc(100dvh - 32px - 12px)!important}'), 'phone sheets extend to 12px above the keyboard');",
    "assert.ok(css.includes('body.kb-open[data-vp=\"phone\"] .window{height:calc(100dvh - 12px)!important}'), 'phone sheets extend to 12px above the keyboard');")
rep("assert.ok(css.includes('body.kb-open[data-vp=\"fold\"] .window,body.kb-open[data-vp=\"tablet\"] .window{top:36px!important;left:0!important;width:100%!important;height:calc(100dvh - 36px - 12px)!important;max-width:100vw}'), 'iPad windows become a sheet above the keyboard');",
    "assert.ok(css.includes('body.kb-open[data-vp=\"fold\"] .window,body.kb-open[data-vp=\"tablet\"] .window{top:0!important;left:0!important;width:100%!important;height:calc(100dvh - 12px)!important;max-width:100vw}'), 'iPad windows become a sheet above the keyboard');")

open(P, 'w').write(s)
print('PATCH OK — tests updated')
