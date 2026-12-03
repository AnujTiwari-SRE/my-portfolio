#!/usr/bin/env python3
"""Repair 7 (user, 2026-12-03 20:54 IST) — test updates + new describe.

The tray split retires #action-center, the Start menu changes shape and
the dock geometry changes, so the old assertions that pinned those are
updated in place (line-based replacement, so the JS \" escapes in the
test file never need matching). A new Repair 7 describe asserts the
dock handle + capped magnification, the Start restructure, the Files
grid alignment, the tray split, the /etc + /var content and the image
caching.
"""
import io

T = 'tests/test.js'

def patch_line(path, needle, new_line):
    lines = io.open(path, encoding='utf-8').read().split('\n')
    hits = [i for i, l in enumerate(lines) if needle in l]
    assert len(hits) == 1, 'needle %r: %d hits in %s' % (needle[:60], len(hits), path)
    lines[hits[0]] = new_line
    io.open(path, 'w', encoding='utf-8').write('\n'.join(lines))
    print('patched line :: %s' % needle[:60])

# --- the merged panel is gone: two panels now --------------------------------
patch_line(T, "id=\"action-center\"'), 'index.html must have the #action-center element",
           "    assert.ok(html.includes('id=\"qs-panel\"') && html.includes('id=\"notif-panel\"'), 'index.html must have the two split panels (Quick Settings + Notifications)');")
patch_line(T, "'#action-center must be hidden by default",
           "    assert.ok(html.includes('style=\"display:none\"'), 'both panels must be hidden by default');")
patch_line(T, "'#action-center must be a fixed bottom-right dropdown",
           "    assert.ok(css.includes('#qs-panel,#notif-panel{') && css.includes('position:fixed') && css.includes('bottom:68px') && css.includes('right:8px'), 'both panels must be fixed bottom-right dropdowns above the 60px taskbar');")
patch_line(T, "the action center stacks notifications above quick settings",
           "    assert.ok(js.includes(\"getElementById('notif-panel')\") && !js.includes(\"notifsHTML()+'</div><div\"), 'notifications render into their own panel — renderCcPanel no longer stacks them above Quick Settings');")
patch_line(T, "'#action-center.open must show it",
           "    assert.ok(css.includes('#qs-panel.open,#notif-panel.open{display:block}'), 'both panels show with .open');")
patch_line(T, "'the tray opens the Action Center panel'",
           "    assert.ok(js.includes(\"tray.onclick=e=>{ e.stopPropagation(); if(e.target.closest('#tray-vol')) return; toggleCcPanel(); }\"), 'the tray opens Quick Settings');")
patch_line(T, "Ctrl+K search must still find the Action Center",
           "    assert.ok(js.includes(\"['Quick Settings','control']\"), 'Ctrl+K search must still find Quick Settings');")
patch_line(T, "html.indexOf('id=\"action-center\"') < html.indexOf('id=\"main\"')",
           "    assert.ok(html.indexOf('id=\"qs-panel\"') < html.indexOf('id=\"main\"') && html.indexOf('id=\"notif-panel\"') < html.indexOf('id=\"main\"'), 'both panels must sit outside #main (not inside the windows area)');")
patch_line(T, "@media (max-width:400px){#action-center{padding:12px",
           "    assert.ok(css.includes('@media (max-width:400px){#qs-panel,#notif-panel{padding:12px'), 'very narrow screens get tighter panel padding');")
patch_line(T, "'Action Center — control'",
           "    for (const needle of ['Calculator — calc', 'Notes — notes', 'Calendar — calendar', 'System Monitor — monitor', 'File Search — search', 'Music Player — music', 'Quick Settings — control', 'Notifications — notifications']) {")
patch_line(T, "html.includes('id=\"action-center\"'), 'a Windows-style Action Center element exists",
           "    assert.ok(html.includes('id=\"qs-panel\"') && html.includes('id=\"notif-panel\"'), 'Quick Settings and Notifications are separate Windows-style panels');")
patch_line(T, "'the bell toggles the action center'",
           "    assert.ok(js.includes('function toggleNotifBar()'), 'the bell toggles Notifications');")
patch_line(T, "'notifications render into the action center'",
           "    assert.ok(js.includes('function renderNotifs()'), 'notifications render into their own panel');")
patch_line(T, "'the action center is a bottom-right panel above the taskbar'",
           "    assert.ok(css.includes('#qs-panel,#notif-panel{') && css.includes('bottom:68px') && css.includes('right:8px'), 'both panels are bottom-right, above the taskbar');")
patch_line(T, "test('Action Center keeps both sections and the bell badge'",
           "  test('Quick Settings and Notifications are separate panels (Windows 11 split)', () => {")
patch_line(T, "both getters point at the one panel",
           "    assert.ok(js.includes(\"getElementById('qs-panel')\") && js.includes(\"getElementById('notif-panel')\"), 'each getter points at its own panel');")

# --- Start menu: 6 across now -------------------------------------------------
patch_line(T, "#ag-pinned{grid-template-columns:repeat(4,1fr)}'), 'Pinned grid is 4 across, 2 rows",
           "    assert.ok(css.includes('#ag-pinned{grid-template-columns:repeat(6,1fr)}'), 'Pinned grid is 6 across — smaller equal tiles, no clipped tile');")

# --- Repair 6 dock test: geometry changed in Repair 7 -------------------------
patch_line(T, "transform:translate(calc(-100% + 5px),-50%)'), 'the dock hides at the left edge showing only a 5px line",
           "    assert.ok(css.includes('#side-dock{position:fixed;left:0;top:50%;transform:translate(calc(-100% + 9px),-50%)'), 'the dock hides at the left edge showing a visible 9px tab (Repair 7)');")
patch_line(T, "1+0.55*Math.max(0,1-d/110)",
           "    assert.ok(js.includes('1+0.28*Math.max(0,1-d/90)'), 'icons grow near the cursor and shrink away from it (Repair 7: capped at 1.28x so a hovered icon never covers its neighbours)');")

# --- new Repair 7 describe -----------------------------------------------------
DESCRIBE = """
describe('Repair round 7 (user, 2026-12-03 20:54 IST): dock polish, Start menu, Files alignment, tray split, /etc + /var, image caching', () => {
  test('dock: visible handle, capped magnification, roomier items', () => {
    const css = read('css/styles.css'); const js = read('js/app.js');
    assert.ok(css.includes('translate(calc(-100% + 9px),-50%)'), 'the collapsed dock shows a 9px sliver, not a barely-visible 5px line');
    assert.ok(css.includes('#side-dock::before'), 'a bright gradient chevron tab marks the hidden dock');
    assert.ok(css.includes('#side-dock::after'), 'an invisible hover catcher makes the thin edge easy to hit');
    assert.ok(js.includes('1+0.28*Math.max(0,1-d/90)'), 'magnification is capped at 1.28x so a hovered icon cannot cover its neighbours');
    assert.ok(css.includes('#side-dock-items{display:flex;flex-direction:column;gap:10px'), 'dock items have room between them');
    assert.ok(css.includes('.sd-item:hover{background:rgba(255,255,255,.08)'), 'docked items highlight on hover');
  });
  test('Start menu: full-width search, Pinned Apps below it, smaller equal tiles, 6 across', () => {
    const js = read('js/app.js'); const css = read('css/styles.css');
    assert.ok(!js.includes('<div class="ag-az"><div class="ag-search">'), 'the search bar is no longer inside the A-Z column');
    assert.ok(js.indexOf('id="ag-input"') < js.indexOf('Pinned Apps'), 'search sits above Pinned Apps');
    assert.ok(css.includes('#ag-pinned{grid-template-columns:repeat(6,1fr)}'), 'six pinned tiles per row');
    assert.ok(css.includes('.ag-panel.ag-launch-panel .ag-tile{height:88px'), 'every pinned tile is the same fixed height');
    assert.ok(css.includes('.ag-panel.ag-launch-panel .ag-tile .aero-ico{width:44px;height:44px'), 'pinned icons are smaller (44px)');
    assert.ok(css.includes('white-space:nowrap;overflow:hidden;text-overflow:ellipsis'), 'pinned labels stay on one line');
    assert.ok(css.includes('.ag-panel.ag-launch-panel>.ag-h{margin:18px 0 10px}'), 'vertical margin between the search and Pinned Apps');
  });
  test('Files grid: 2-line names align — fixed icon box, 2-line clamped labels', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('.file-item .ico{font-size:28px;display:flex;align-items:center;justify-content:center;height:48px'), 'every icon sits in a fixed 48px box');
    assert.ok(css.includes('-webkit-line-clamp:2') && css.includes('min-height:2.5em'), 'labels clamp to 2 lines at a fixed height so rows stay level');
  });
  test('tray split: bell opens Notifications only, tray opens Quick Settings only', () => {
    const html = read('index.html'); const js = read('js/app.js'); const css = read('css/styles.css');
    assert.ok(html.includes('id="qs-panel"') && html.includes('id="notif-panel"'), 'two panels exist');
    assert.ok(!html.includes('id="action-center"') && !js.includes("getElementById('action-center')"), 'the merged panel is gone');
    assert.ok(js.includes("function notifBarEl(){ return document.getElementById('notif-panel'); }"), 'the bell getter points at the notifications panel');
    assert.ok(js.includes("function ccPanelEl(){ return document.getElementById('qs-panel'); }"), 'the Quick Settings getter points at its own panel');
    assert.ok(js.includes('hideCcPanel(); renderNotifs();'), 'opening Notifications closes Quick Settings');
    assert.ok(js.includes('hideNotifBar(); renderCcPanel();'), 'opening Quick Settings closes Notifications');
    assert.ok(js.includes("if(id==='notifications') return toggleNotifBar();"), 'Ctrl+K and the terminal can open Notifications');
    assert.ok(js.includes("case 'notifications': toggleNotifBar();"), 'the terminal has a notifications command');
    assert.ok(css.includes('#qs-panel,#notif-panel{'), 'both panels share the bottom-right dropdown style');
  });
  test('/etc holds config files and /var holds logs (and more)', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("'/etc': ['hostname','hosts','resolv.conf','fstab','os-release','passwd','group','timezone','locale.conf','sudoers','ssh','nginx','systemd']"), '/etc lists real config files and directories');
    assert.ok(js.includes("'/var/log': ['syslog','auth.log','kern.log','boot.log','dpkg.log','nginx','guestbook.log','changelog.log']"), '/var/log lists real log files');
    assert.ok(js.includes("'/var/log/nginx': ['access.log','error.log']"), 'nginx logs live under /var/log/nginx');
    assert.ok(js.includes("'/root': ['.bashrc','.profile','notes.txt','todo.md']"), '/root has files too');
    assert.ok(js.includes("path==='/etc'&&name==='hostname'") && js.includes("path==='/var/log'&&name==='syslog'"), 'the files have real content');
    assert.ok(js.includes('Object.prototype.hasOwnProperty.call(VFS, dest)'), 'the terminal can cd into the system paths');
    assert.ok(js.includes("f.startsWith('/')&&f.slice(1).includes('/')"), 'the terminal can cat an absolute system path');
  });
  test('images load fast: immutable cache for images, logo + aurora preloaded', () => {
    const html = read('index.html'); const worker = read('scripts/kv-worker.js');
    assert.ok(worker.includes('".jpg"') && worker.includes('".png"'), 'images join videos in the immutable set');
    assert.ok(html.includes('rel="preload" as="image" href="icons/ciago-os-logo.png"'), 'the logo is preloaded');
    assert.ok(html.includes('rel="preload" as="image" href="assets/bg-aurora.jpg"'), 'the default wallpaper is preloaded');
  });
});
"""

s = io.open(T, encoding='utf-8').read()
assert 'Repair round 7' not in s
io.open(T, 'w', encoding='utf-8').write(s.rstrip('\n') + '\n' + DESCRIBE)
print('repair 7 tests done')
