#!/usr/bin/env python3
"""Repair 9b tests: GENIE_ROWS 16 -> 11, and the no-blur rule for clones."""
import sys

def patch(path, old, new, count=1):
    s = open(path).read()
    assert s.count(old) == count, f"{path}: anchor not unique/found ({s.count(old)}): {old[:80]!r}"
    open(path, "w").write(s.replace(old, new, 1))
    print(f"  patched {path}: {old[:60]!r}...")

P = "tests/test.js"
patch(P,
  "    assert.ok(js.includes('const GENIE_ROWS = 16'), '16 mesh rows (Compiz default is 100; 16 is smooth in a browser)');",
  "    assert.ok(js.includes('const GENIE_ROWS = 11'), '10 mesh strips (Compiz default is 100; 10 is smooth in a browser and a third fewer layers)');")

# Append a Repair 9b test to the Repair 9 describe (anchor on its closing).
OLD_TAIL = """  test('dock refinement: gradient border, double chevron, breathing glow, 18px tab', () => {"""
NEW_TAIL = """  test('smoothness: animation clones carry no backdrop blur, fewer layers', () => {
    const css = read('css/styles.css'); const js = read('js/app.js');
    assert.ok(css.includes('.genie-strip .window,.wob-tile .window{backdrop-filter:none !important'), 'the clones drop the live backdrop blur (one blur per strip/tile, re-rendered every frame, is what stuttered the OS)');
    assert.ok(css.includes('background:rgba(35,38,51,.94) !important'), 'the clones use a solid glass background instead');
    assert.ok(css.includes('.genie-strip{position:absolute;overflow:hidden;will-change:transform;transform-origin:top left;contain:paint}'), 'strips are contained so the browser skips work outside the clip');
    assert.ok(css.includes('.wob-tile{position:absolute;overflow:hidden;will-change:transform;transform-origin:top left;contain:paint}'), 'tiles are contained the same way');
    assert.ok(js.includes('const GENIE_ROWS = 11'), 'fewer genie strips (10 instead of 15)');
  });
  test('dock refinement: gradient border, double chevron, breathing glow, 18px tab', () => {"""
patch(P, OLD_TAIL, NEW_TAIL)
print("polish_repair9b_tests: ok")
