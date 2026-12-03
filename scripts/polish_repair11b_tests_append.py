#!/usr/bin/env python3
"""Append the Repair 11b describe to tests/test.js."""
APPEND = """
describe('Repair round 11b (user, 2026-12-04 00:24/00:26 IST): dock header overlap, dragging looks broken, taskbar Y-centering', () => {
  test('dock header does not overlap: the search box sits below the header, not inside it', () => {
    const html = read('index.html'); const css = read('css/styles.css');
    assert.ok(html.includes('</div></div><input id="sd-search"'), 'the search input follows the closed header, it is not a flex item inside it');
    assert.ok(!html.includes('<div class="sd-head-t"><b>Desktop</b><span id="sd-count"></span></div><input id="sd-search"'), 'the search is no longer squeezed into the header flex row (it painted over "Desktop" / "5 items")');
    assert.ok(css.includes('.sd-head{display:flex;align-items:center;gap:10px;margin-bottom:10px}'), 'the header is a clean row: logo + title + count');
    assert.ok(css.includes('#sd-search{width:100%'), 'the search is a full-width block below the header');
  });
  test('dragging is a gentle tilt only: no skew, smoothed velocity, full-screen windows drag flat', () => {
    const js = read('js/app.js');
    assert.ok(!js.includes('skewX'), 'no skew anywhere in the drag path');
    assert.ok(js.includes('const WOB_MAX_ROT = 3'), 'the tilt cap is 3 deg');
    assert.ok(js.includes('w.vx=w.vx*0.6+ivx*0.4'), 'the velocity is an exponential moving average');
    assert.ok(js.includes('const flat = r.width >= innerWidth - 4 && r.height >= innerHeight - 100'), 'full-screen windows are detected');
    assert.ok(js.includes('const targetRot = w.flat ? 0 : clampN(w.vx * 2.5, -WOB_MAX_ROT, WOB_MAX_ROT)'), 'a full-screen window gets no tilt at all');
    assert.ok(js.includes("w.rot += (targetRot - w.rot) * 0.2"), 'the tilt eases toward its target more gently');
  });
  test('taskbar items are centred on the Y axis of the whole bar, safe-area included', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('#taskbar{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,auto) minmax(0,1fr);height:calc(60px + env(safe-area-inset-bottom, 0px));'), 'the desktop bar height folds the bottom safe-area inset in');
    assert.ok(css.includes('#taskbar{height:calc(54px + env(safe-area-inset-bottom, 0px));'), 'the phone bar does the same');
    assert.ok(!css.includes('padding-bottom:max(0px,env(safe-area-inset-bottom))'), 'no bottom padding shrinking the content box any more (that pushed the items high)');
    assert.ok(css.includes('align-items:center'), 'the grid centres its items in the full bar height');
  });
});
"""
s = open("tests/test.js").read()
assert "Repair round 11b" not in s, "Repair 11b describe already appended"
open("tests/test.js", "w").write(s.rstrip() + "\n" + APPEND)
print("appended Repair 11b describe")
