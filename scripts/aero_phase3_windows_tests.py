import re

# Tests for: 80% windows, Windows-like calculator, single dock tooltip.
# Also updates the stale test that asserted the dock title attribute.

t_path = "tests/test.js"
t = open(t_path, encoding="utf-8").read()

def rep(old, new, label):
    global t
    assert t.count(old) == 1, label + ": expected 1 occurrence, got %d" % t.count(old)
    t = t.replace(old, new)

# Stale: dock items asserted the native title attribute.
rep("    assert.ok(js.includes(\"title=\\\"'+l+'\\\"\"), 'dock items must have tooltips (icon-only, Fedora style)');",
    "    assert.ok(js.includes(\"aria-label=\\\"'+l+'\\\"\"), 'dock items carry aria-labels (the custom tip shows them; the native title tooltip no longer doubles them)');",
    "dock title test")

anchor = "    assert.ok(css.includes('.dicon .aero-ico{width:48px;height:48px'), 'desktop tiles are 48px');"
assert t.count(anchor) == 1, "Phase 3 CSS test anchor not found"
add = anchor + """
  test('every app window opens at the 80% default (monitor, readme, notes, ...)', () => {
    const js = read('js/app.js');
    for (const call of ["openWindow('monitor','System Monitor','')", "openWindow('readme','README.txt', readmeHTML())", "openWindow('notes','Notes','')", "openWindow('calendar','Calendar','')", "openWindow('music','Music Player','')", "openWindow('scheduler','Scheduler Playground — Ciago CNCP', '')", "openWindow('projects','Projects — 8 + Open Source', '')", "openWindow('opensource','Open Source Contributions', '')", "openWindow('company','Ciago Technologies', '')", "openWindow('trash','Trash', '')", "openWindow('guestbook','guestbook.log — /var/log/guestbook.log','')", "openWindow('filesearch','File Search','')"]) {
      assert.ok(js.includes(call), 'window must open at the 80% default: ' + call);
    }
    for (const pin of ["openWindow('monitor','System Monitor','',620,500)", "openWindow('readme','README.txt', readmeHTML(), 620, 440)", "openWindow('notes','Notes','',680,460)", "openWindow('calendar','Calendar','',520,480)"]) {
      assert.ok(!js.includes(pin), 'the fixed-size pin is gone: ' + pin);
    }
    assert.ok(js.includes("openWindow('terminal','Terminal'"), 'Terminal stays compact (720x460), as before');
    assert.ok(js.includes("openWindow('shutdown','Shutdown'"), 'Shutdown stays a small dialog');
  });
  test('Calculator is Windows-like: compact window, display + grid, no cut-off row', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    assert.ok(js.includes("openWindow('calc','Calculator','',340,540)"), 'Calculator opens compact, Windows-style (340x540)');
    assert.ok(!js.includes("Works offline in your browser"), 'the heading + description paragraph are gone — display + buttons only, like Windows Calculator');
    assert.ok(js.includes("b.classList.add('calc-body')"), 'the calculator body gets the flex layout');
    assert.ok(css.includes('.calc-body{display:flex;flex-direction:column}'), 'calculator body is a flex column');
    assert.ok(css.includes('.calc-body .calc-grid{flex:1;grid-auto-rows:1fr'), 'the button grid stretches to fill the window, so the bottom row is never cut off');
    assert.ok(css.includes('.calc-body #calc-display{'), 'the display is borderless and large, Windows-style');
  });
  test('dock tooltip shows once: aria-label + custom tip, no native title', () => {
    const js = read('js/app.js');
    assert.ok(!js.includes('title="'+l+'"'), 'dock items carry no native title attribute');
    assert.ok(js.includes("tip.textContent=b.getAttribute('aria-label')"), 'the custom tip reads the aria-label');
    assert.ok(js.includes('aria-label="Show Applications"'), 'the Show Applications button uses aria-label too');
  });"""
t = t.replace(anchor, add)
open(t_path, "w", encoding="utf-8").write(t)
print("window/calculator/tooltip tests added")
