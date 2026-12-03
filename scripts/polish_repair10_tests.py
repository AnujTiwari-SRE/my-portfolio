#!/usr/bin/env python3
"""Repair 10 tests: the Copilot button is gone (Copilot is a dock app now),
the taskbar is a 3-column grid with truly centered icons, strips/tiles
overlap, and maximize has no rotation."""
import sys

def patch(path, old, new, count=1):
    s = open(path).read()
    assert s.count(old) == count, f"{path}: anchor not unique/found ({s.count(old)}): {old[:90]!r}"
    open(path, "w").write(s.replace(old, new, 1))
    print(f"  patched {path}: {old[:60]!r}...")

P = "tests/test.js"
patch(P,
  "    assert.ok(html.includes('id=\"task-copilot\"'), 'Copilot button is on the left');",
  "    assert.ok(!html.includes('id=\"task-copilot\"'), 'no Copilot pill button in the taskbar any more (Repair 10: Copilot is a dock app)');")
patch(P,
  "    assert.ok(html.includes('id=\"task-copilot\"'), 'Copilot button lives in the taskbar');",
  "    assert.ok(js.includes(\"['Copilot','copilot']\"), 'Copilot lives in the taskbar dock as a normal app icon');")
patch(P,
  "    assert.ok(html.includes('id=\"task-copilot\"'), 'Copilot taskbar button exists');",
  "    assert.ok(!html.includes('id=\"task-copilot\"'), 'no Copilot taskbar button — it is a dock app now');")
patch(P,
  "    assert.ok(css.includes('#task-copilot .task-search-txt{display:none}'), 'copilot text hides on narrow screens too');",
  "    assert.ok(!css.includes('#task-copilot'), 'no Copilot button styles left');")

# Append a Repair 10 describe after the Repair 9b smoothness test.
OLD_TAIL = """  test('dock refinement: gradient border, double chevron, breathing glow, 18px tab', () => {"""
NEW_TAIL = """  test('no tearing: genie strips and wobble tiles overlap by 2px', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("s.style.height = (stripH + 2) + 'px'"), 'each genie strip is 2px taller than its slice (1px overhang each side)');
    assert.ok(js.includes("s.style.top = (r.top + i * stripH - 1) + 'px'"), 'each strip starts 1px above its slice');
    assert.ok(js.includes("clip.style.marginTop = (-i * stripH + 1) + 'px'"), 'the strip clip is shifted back so the content stays aligned');
    assert.ok(js.includes("t.style.width = (tw + 2) + 'px'"), 'each wobble tile is 2px wider than its cell');
    assert.ok(js.includes("t.style.height = (th + 2) + 'px'"), 'each wobble tile is 2px taller than its cell');
    assert.ok(js.includes("clip.style.marginLeft = (-gx * tw + 1) + 'px'"), 'the tile clip is shifted back horizontally');
  });
  test('maximize is compositor-only: no rotation, promoted layer, 300ms, no overshoot', () => {
    const js = read('js/app.js');
    const fn = js.slice(js.indexOf('function toggleMaxSpring'));
    assert.ok(!fn.includes('rotate('), 'no rotation in the maximize keyframes (a rotated layer is re-rasterized every frame)');
    assert.ok(fn.includes("el.style.willChange='transform'"), 'the window is promoted to its own layer before the animation');
    assert.ok(fn.includes("el.style.willChange=''"), 'will-change is cleared when the animation ends');
    assert.ok(fn.includes('duration:300'), '300ms, not 380ms');
    assert.ok(fn.includes("easing:'cubic-bezier(0.22,1,0.36,1)'"), 'no overshoot ease (the 1.35 overshoot forced rasterizing larger than the final size)');
  });
  test('taskbar: Copilot is a dock app, icons truly centered in a 3-column grid', () => {
    const html = read('index.html'); const css = read('css/styles.css'); const js = read('js/app.js');
    assert.ok(!html.includes('id="task-copilot"'), 'the Copilot pill button is gone from the HTML');
    assert.ok(html.includes('id="taskbar-left"'), 'the left cluster (logo, search, overview) is wrapped so the grid can center the apps');
    assert.ok(css.includes('grid-template-columns:minmax(0,1fr) minmax(0,auto) minmax(0,1fr)'), 'the taskbar is a 3-column grid, so the center column sits on the real center');
    assert.ok(css.includes('#taskbar-apps{display:flex;gap:4px;align-items:center;justify-content:center;justify-self:center'), 'the app row is centered in its column');
    assert.ok(css.includes('#taskbar-right{display:flex;align-items:center;gap:10px;justify-self:end'), 'the tray + clock sit at the right edge');
    assert.ok(!css.includes('#task-copilot{'), 'no Copilot button styles left');
    assert.ok(js.includes("copilot:'copilot'"), 'the dock icon map has Copilot');
    assert.ok(js.includes("['Copilot','copilot']"), 'Copilot is in the taskbar dock');
    assert.ok(js.includes("['Copilot','copilot','copilot']"), 'Copilot is in the app list (app grid + Ctrl+K)');
    assert.ok(js.includes("const AG_PINNED=['terminal','files','projects','calc','notes','calendar','monitor','music','copilot']"), 'Copilot is pinned in Start');
    assert.ok(js.includes("if(id==='copilot'){ hideCcPanel(); return toggleCopilot(); }"), 'route(copilot) opens the Copilot popover');
    assert.ok(js.includes("!e.target.closest('[data-open=\"copilot\"]')"), 'clicking the dock Copilot icon does not instantly close the popover it just opened');
    assert.ok(!js.includes("$('#task-copilot')"), 'no wiring to the removed button remains');
  });
  test('dock refinement: gradient border, double chevron, breathing glow, 18px tab', () => {"""
patch(P, OLD_TAIL, NEW_TAIL)
print("polish_repair10_tests: ok")
