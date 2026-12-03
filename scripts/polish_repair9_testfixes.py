#!/usr/bin/env python3
"""Repair 9 test fixes: the three stale tests left by the Repair 8 rewrites."""
import sys

def patch(path, old, new, count=1):
    s = open(path).read()
    assert s.count(old) == count, f"{path}: anchor not unique/found ({s.count(old)}): {old[:80]!r}"
    open(path, "w").write(s.replace(old, new, 1))
    print(f"  patched {path}: {old[:60]!r}...")

P = "tests/test.js"

OLD_G = """    assert.ok(js.includes('function geniePoly(r, tx, ty, p)'), 'the funnel is a clip-path polygon, not a plain shrink');"""
NEW_G = """    assert.ok(js.includes('function genieRowGeom(g, rect, icon, gridY, p)'), 'the funnel is a Compiz mesh row, not a plain shrink');"""
patch(P, OLD_G, NEW_G)

OLD_D = """    assert.ok(js.includes('function wobbleLoop(el,w)'), 'the drag runs on a spring loop, not a direct translate');
    assert.ok(js.includes("rotate('+rot.toFixed(2)+'deg) skewX('+sk.toFixed(2)+'deg)"), 'the window tilts and shears with its velocity while dragging');
    assert.ok(js.includes('const k=200, c=28'), 'the spring is critically damped so it settles flat with no bounce');
    assert.ok(js.includes("el.style.left=Math.max(0,ox+dx)+'px'; el.style.top=Math.max(0,oy+dy)+'px'; el.style.transform='';"), 'the dragged offset is committed to left/top once the spring settles');"""
NEW_D = """    assert.ok(js.includes('function wobbleStep(m, dt)'), 'the drag runs on a Compiz spring grid, not a direct translate');
    assert.ok(js.includes('function wobbleBuildTiles(el)'), 'the window renders as tiles that bend with the springs while dragging');
    assert.ok(js.includes('const WOB_GRID = 4, WOB_MASS = 15, WOB_FRICTION = 3, WOB_K = 8'), 'the Compiz spring constants (MASS 15, friction 3, spring_k 8) settle it flat');
    assert.ok(js.includes("el.style.left = Math.max(0, w.origin.x + w.totalDx) + 'px'"), 'the dragged offset is committed to left/top once the springs settle');"""
patch(P, OLD_D, NEW_D)

OLD_H = """    assert.ok(css.includes('background:linear-gradient(180deg,#3584e4,#7c5cff)'), 'the handle is a bright blue-purple gradient, not dark glass');"""
NEW_H = """    assert.ok(css.includes('linear-gradient(180deg,#3584e4,#7c5cff) border-box'), 'the handle is rimmed in a blue-purple gradient border over glass (Repair 9)');"""
patch(P, OLD_H, NEW_H)

print("polish_repair9_testfixes: ok")
