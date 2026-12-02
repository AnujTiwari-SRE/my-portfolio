import re

# Aero Phase 3 — Icons: tests. Appended after the sidebar one-line test.

t_path = "tests/test.js"
t = open(t_path, encoding="utf-8").read()
anchor = "    assert.ok(css.includes('.sidebar button{display:block;width:100%;text-align:left;background:none;border:0;color:var(--text);padding:7px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'), 'a long sidebar label truncates with an ellipsis instead of wrapping onto two lines');\n  });"
assert t.count(anchor) == 1, "sidebar test anchor not found exactly once"
new_tests = anchor + """
  test('Phase 3: taskbar uses squircle glass aero tiles, no Adwaita app icons', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("const DOCK_ICONS={home:'files',terminal:'terminal'"), 'the taskbar map holds aero keys, not image paths');
    assert.ok(js.includes("aeroIcon(k)"), 'the taskbar renders aero tiles');
    assert.ok(!js.includes('icons/adwaita/org.gnome.'), 'no Adwaita app icon files in the JS');
    assert.ok(!js.includes('x-office-document.svg'), 'no Adwaita document icon in the JS');
    assert.ok(!js.includes('function appIcon('), 'the dead APP_ICONS/appIcon fallback is gone');
  });
  test('Phase 3: app grid uses squircle glass aero tiles', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("aeroIcon(key)"), 'app grid tiles render aero tiles');
    assert.ok(!js.includes('AG_ICONS'), 'the AG_ICONS fallback map is gone');
    assert.ok(js.includes("['Contact','contact','avatar']"), 'Contact keeps the real avatar photo, not a tile');
  });
  test('Phase 3: desktop uses aero tiles, folders show the glossy blue folder', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("const DESK_ICONS={'README.md':'doc','Projects':'folder'"), 'desktop icons are aero keys');
    assert.ok(js.includes("spec==='folder'"), 'desktop folders take the folder branch');
    assert.ok(js.includes('aeroIcon(spec)'), 'desktop files render aero tiles');
  });
  test('Phase 3: the folder glyph is glossy bright blue (#67C2F0)', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('fill="#67C2F0"'), 'the folder body is folder-blue');
    assert.ok(js.includes('fill="#3E8FD0"'), 'the folder tab is the darker blue');
    assert.ok(js.includes("'folderW'"), 'a white folder-outline glyph exists for blue tiles');
  });
  test('Phase 3: aero tile CSS (squircle, gradient, gloss, sizes)', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('.aero-ico{display:inline-flex'), 'the aero tile class exists');
    assert.ok(css.includes('border-radius:12px;background:linear-gradient(155deg,var(--g1),var(--g2))'), 'tiles are squircles with a per-app gradient');
    assert.ok(css.includes('.ag-tile .aero-ico{width:56px;height:56px'), 'app grid tiles are 56px');
    assert.ok(css.includes('#taskbar .dock-item .ico .aero-ico{width:38px;height:38px'), 'taskbar tiles are 38px');
    assert.ok(css.includes('.dicon .aero-ico{width:48px;height:48px'), 'desktop tiles are 48px');
  });"""
t = t.replace(anchor, new_tests)
open(t_path, "w", encoding="utf-8").write(t)
print("Phase 3 tests added")
