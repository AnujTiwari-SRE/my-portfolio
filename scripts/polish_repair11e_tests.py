#!/usr/bin/env python3
"""Append the Repair 11e describe to tests/test.js."""
APPEND = """
describe('Repair round 11e (user, 2026-12-04 00:49 IST): taskbar items still not vertically centred', () => {
  test('the three taskbar columns fill the full bar height so their children centre in the bar, not in a content-sized column', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('#taskbar{display:grid;'), 'taskbar is a grid');
    assert.ok(css.includes('align-content:center;'), 'the grid centres its row in the bar');
    assert.ok(css.includes('#taskbar-left{display:flex;align-items:center;gap:10px;justify-self:start;min-width:0;height:100%}'), 'left column fills the bar height');
    assert.ok(css.includes('justify-self:center;min-width:0;max-width:100%;overflow-x:auto;scrollbar-width:none;height:100%}'), 'centre column fills the bar height');
    assert.ok(css.includes('#taskbar-right{display:flex;align-items:center;gap:10px;justify-self:end;flex-shrink:0;height:100%}'), 'right column fills the bar height');
  });
  test('the 11b safe-area height is untouched', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('height:calc(60px + env(safe-area-inset-bottom, 0px))'), 'desktop bar height still folds in the safe area');
    assert.ok(css.includes('height:calc(54px + env(safe-area-inset-bottom, 0px))'), 'phone bar height still folds in the safe area');
    assert.ok(!css.includes('padding-bottom:max(0px,env(safe-area-inset-bottom))'), 'no bottom padding shrinking the content box');
  });
});
"""
s = open("tests/test.js").read()
assert "Repair round 11e" not in s, "Repair 11e describe already appended"
open("tests/test.js", "w").write(s.rstrip() + "\n" + APPEND)
print("appended Repair 11e describe")
