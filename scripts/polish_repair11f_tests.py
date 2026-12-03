#!/usr/bin/env python3
"""Append the Repair 11f describe to tests/test.js."""
APPEND = """
describe('Repair round 11f (user, 2026-12-04 00:56 IST): dock right-click menu auto-closes, handle shows beside it', () => {
  test('clicks inside the dock do not close the icon menu, so the user can type in the search while it is open', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("!im.contains(e.target)&&!e.target.closest('#side-dock')) hideIconMenu()"), 'the document click closer exempts the side dock');
    assert.ok(js.includes("if(m&&m.classList.contains('open')&&!m.contains(e.target)) hideCtxMenu()"), 'the desktop context menu still closes on an outside click');
  });
  test('a desktop right-click hides the icon menu before opening the desktop menu', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('hideCcPanel(); hideIconMenu(); openCtxMenu(e.clientX, e.clientY);'), 'the document contextmenu handler swaps menus cleanly');
  });
  test('the dock (handle + sliver) hides while the icon menu is open and returns when it closes', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    assert.ok(js.includes("sd.classList.add('menu-open')"), 'openIconMenu hides the dock');
    assert.ok(js.includes("sd.classList.remove('menu-open')"), 'hideIconMenu shows the dock again');
    assert.ok(css.includes('#side-dock.menu-open{opacity:0;pointer-events:none}'), 'the menu-open dock is invisible and untouchable');
  });
});
"""
s = open("tests/test.js").read()
assert "Repair round 11f" not in s, "Repair 11f describe already appended"
open("tests/test.js", "w").write(s.rstrip() + "\n" + APPEND)
print("appended Repair 11f describe")
