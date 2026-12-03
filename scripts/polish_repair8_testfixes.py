#!/usr/bin/env python3
"""Repair 8: update the stale old tests that asserted the behaviour Repair 8
deliberately replaced (CSS winIn/winOut/genie, mac-like level drag, 12px dock
sliver, old Esc line) + fix one Repair 8 needle ('const DUR=800' is actually
', DUR=800' in the source)."""
import sys

def patch(path, old, new, count=1):
    s = open(path).read()
    assert s.count(old) == count, f"{path}: anchor not unique/found ({s.count(old)}): {old[:80]!r}"
    open(path, "w").write(s.replace(old, new, 1))
    print(f"  updated: {old[:60]!r}...")

P = "tests/test.js"

# 1. Esc line now also closes the overview.
patch(P,
  "\"if(e.key==='Escape'){ $('#search-overlay').classList.remove('on'); hideCcPanel(); hideAppGrid(); hideNotifBar(); closeQuickLook(); }\"",
  "\"if(e.key==='Escape'){ $('#search-overlay').classList.remove('on'); hideCcPanel(); hideAppGrid(); hideNotifBar(); closeQuickLook(); closeOverview(); }\"")

# 2. Step 2 open/close test: the spring curve moved from CSS keyframes to WAAPI in JS.
OLD_SPRING = """  test('window open/close use the macOS spring curve, transform/opacity only (web-perf CLS)', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('cubic-bezier(0.22,1,0.36,1)'), 'spring curve present');
    assert.ok(css.includes('@keyframes winIn{from{opacity:0;transform:scale(.96) translateY(10px)}to{opacity:1;transform:scale(1) translateY(0)}}'), 'winIn animates transform/opacity only');
    assert.ok(css.includes('.window.closing{animation:winOut .18s cubic-bezier(0.22,1,0.36,1) forwards}'), 'close animates out');
    assert.ok(!css.includes('@import'), 'no CSS @import (render-blocking)');
  });"""
NEW_SPRING = """  test('window open/close use the spring curve, transform/opacity only (web-perf CLS)', () => {
    const js = read('js/app.js'); const css = read('css/styles.css');
    assert.ok(js.includes("easing:'cubic-bezier(0.22,1,0.36,1)'"), 'spring curve present (now in the JS animation calls)');
    assert.ok(js.includes('function animWinIn(el)'), 'open is a scale+fade through the animation API');
    assert.ok(js.includes("duration:220") && js.includes("duration:180"), 'open ~220ms, close ~180ms');
    assert.ok(!css.includes('@keyframes winIn') && !css.includes('@keyframes winOut'), 'no CSS winIn/winOut keyframes any more (Repair 8 drives open/close from JS so they stay interruptible)');
    assert.ok(!css.includes('@import'), 'no CSS @import (render-blocking)');
  });"""
patch(P, OLD_SPRING, NEW_SPRING)

# 3. Minimize test: the fake .genie shrink is now the real clip-path funnel.
OLD_MIN = """  test('minimize is a genie shrink toward the dock; restore replays the spring-in', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    assert.ok(js.includes("el.classList.add('genie')"), 'minimize adds .genie');
    assert.ok(css.includes('.window.genie{transition:transform .45s cubic-bezier(0.22,1,0.36,1),opacity .45s;transform:translateY(38vh) scale(.06);opacity:0;transform-origin:50% 100%}'), 'genie shrinks to the dock');
    assert.ok(js.includes("el.style.animation='none'; void el.offsetWidth; el.style.animation='';"), 'restore replays the spring-in');
  });"""
NEW_MIN = """  test('minimize is a real genie funnel toward the dock icon; restore runs it in reverse', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('function genieMinimize(id)') && js.includes('function genieRestore(id)'), 'minimize and restore both run the genie');
    assert.ok(js.includes('function geniePoly(r, tx, ty, p)'), 'the funnel is a clip-path polygon, not a plain shrink');
    assert.ok(!js.includes("el.classList.add('genie')"), 'the old fake genie class is gone');
    assert.ok(js.includes("if(el.style.display==='none'){ genieRestore(id); return el; }"), 're-opening a minimized window runs the reverse funnel');
  });"""
patch(P, OLD_MIN, NEW_MIN)

# 4. Drag test: mac-like level drag is superseded by the user-requested wobble.
OLD_DRAG = """  test('drag is mac-like: level 1:1 translate3d, no tilt or scale, position committed on drop', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    assert.ok(js.includes("el.classList.add('dragging')"), 'drag adds .dragging');
    assert.ok(!js.includes('scale(1.012)'), 'no scale-up while dragging (macOS windows stay the same size)');
    assert.ok(!js.includes('tilt'), 'no velocity tilt (macOS windows stay level)');
    assert.ok(js.includes("el.style.transform='translate3d('+dx+'px,'+dy+'px,0)'"), 'drag moves with a compositor translate3d, not left/top');
    assert.ok(js.includes('requestAnimationFrame(()=>{ rafId=0;'), 'drag updates are coalesced into one rAF per frame');
    assert.ok(js.includes("el.style.left=Math.max(0,ox+dx)+'px'; el.style.top=Math.max(0,oy+dy)+'px'; el.style.transform='';"), 'the dragged offset is committed to left/top on drop');"""
NEW_DRAG = """  test('drag is wobbly (GNOME, user 2026-12-03): spring lag + velocity tilt, settles flat, position committed on drop', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    assert.ok(js.includes("el.classList.add('dragging')"), 'drag adds .dragging');
    assert.ok(!js.includes('scale(1.012)'), 'no scale-up while dragging (windows stay the same size)');
    assert.ok(js.includes('function wobbleLoop(el,w)'), 'the drag runs on a spring loop, not a direct translate');
    assert.ok(js.includes("rotate('+rot.toFixed(2)+'deg) skewX('+sk.toFixed(2)+'deg)"), 'the window tilts and shears with its velocity while dragging');
    assert.ok(js.includes('const k=200, c=28'), 'the spring is critically damped so it settles flat with no bounce');
    assert.ok(js.includes("el.style.left=Math.max(0,ox+dx)+'px'; el.style.top=Math.max(0,oy+dy)+'px'; el.style.transform='';"), 'the dragged offset is committed to left/top once the spring settles');"""
patch(P, OLD_DRAG, NEW_DRAG)

# 5 + 6. Dock sliver 12px -> 16px (Repair 8 redesign).
patch(P,
  "assert.ok(css.includes('#side-dock{position:fixed;left:0;top:50%;transform:translate(calc(-100% + 12px),-50%)'), 'the dock hides at the left edge showing a visible 12px tab (Repair 7b)');",
  "assert.ok(css.includes('#side-dock{position:fixed;left:0;top:50%;transform:translate(calc(-100% + 16px),-50%)'), 'the dock hides at the left edge showing a visible 16px tab (Repair 8 redesign)');")
patch(P,
  "assert.ok(css.includes('translate(calc(-100% + 12px),-50%)'), 'the collapsed dock shows a 12px sliver (Repair 7b)');",
  "assert.ok(css.includes('translate(calc(-100% + 16px),-50%)'), 'the collapsed dock shows a 16px sliver (Repair 8 redesign)');")

# 7. Repair 8 genie duration needle.
patch(P,
  "assert.ok(js.includes('const DUR=800'), 'the genie takes ~800ms like the recording, not a snap');",
  "assert.ok(js.includes(', DUR=800'), 'the genie takes ~800ms like the recording, not a snap');")

print("polish_repair8_testfixes: ok")
