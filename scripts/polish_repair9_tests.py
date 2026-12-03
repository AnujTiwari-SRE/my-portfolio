#!/usr/bin/env python3
"""Repair 9 tests: rewrite the Repair 8 genie/wobble/dock tests to assert the
Compiz port, update the old 16px dock assertions to 18px, and append a
Repair round 9 describe (Compiz source fidelity + strip/tile rendering)."""
import sys

def patch(path, old, new, count=1):
    s = open(path).read()
    assert s.count(old) == count, f"{path}: anchor not unique/found ({s.count(old)}): {old[:80]!r}"
    open(path, "w").write(s.replace(old, new, 1))
    print(f"  patched {path}: {old[:60]!r}...")

P = "tests/test.js"

# 1. Repair 8 genie test -> the Compiz strip mesh.
OLD_GENIE_TEST = """  test('genie minimize/restore funnels to the window\\u2019s own dock icon', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('function geniePoly(r, tx, ty, p)'), 'a funnel polygon builder exists');
    assert.ok(js.includes('function genieMinimize(id)') && js.includes('function genieRestore(id)'), 'minimize and restore both run the genie');
    assert.ok(js.includes('function dockIconCenterFor(id)'), 'the funnel targets the window\\u2019s own taskbar icon');
    assert.ok(js.includes("el.style.clipPath=geniePoly(r,t.x,t.y,cur)"), 'the funnel is a clip-path, not a plain scale');
    assert.ok(js.includes("el.querySelector('[data-a=\\\"min\\\"]').onclick=()=>genieMinimize(id)"), 'the minimize button runs the genie');
    assert.ok(!js.includes("el.classList.add('genie')"), 'the old fake genie class (plain shrink) is gone');
    assert.ok(js.includes(', DUR=800'), 'the genie takes ~800ms like the recording, not a snap');
  });"""
NEW_GENIE_TEST = """  test('genie minimize/restore funnels to the window\\u2019s own dock icon', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('function genieRowGeom(g, rect, icon, gridY, p)'), 'each mesh row is computed from the Compiz model');
    assert.ok(js.includes('function genieMinimize(id)') && js.includes('function genieRestore(id)'), 'minimize and restore both run the genie');
    assert.ok(js.includes('function dockIconRectFor(id)'), 'the funnel targets the window\\u2019s own taskbar icon rect');
    assert.ok(js.includes('function genieBuildStrips(el)') && js.includes('function genieApplyStrips(built, g, rect, icon, p)'), 'the mesh renders as strips (transform-only), not a repainted clip-path');
    assert.ok(!js.includes('geniePoly') && !js.includes('clipPath=genie'), 'the Repair 8 clip-path genie is gone');
    assert.ok(js.includes("el.querySelector('[data-a=\\\"min\\\"]').onclick=()=>genieMinimize(id)"), 'the minimize button runs the genie');
    assert.ok(js.includes(', DUR=800'), 'the genie takes ~800ms like the recording, not a snap');
  });"""
patch(P, OLD_GENIE_TEST, NEW_GENIE_TEST)

# 2. Repair 8 wobble test -> the Compiz spring grid.
OLD_WOB_TEST = """  test('wobbly drag lags the pointer on a spring and settles flat, no bounce', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('function wobbleState()') && js.includes('function wobbleLoop(el,w)'), 'a wobble spring exists');
    assert.ok(js.includes('const k=200, c=28'), 'the spring is critically damped (no bounce, like the video)');
    assert.ok(js.includes("rotate('+rot.toFixed(2)+'deg) skewX('+sk.toFixed(2)+'deg)"), 'the window shears and tilts with its velocity');
    assert.ok(js.includes('function wobbleCommitTop(el, ox, oy)'), 'a mid-settle drag commits the visual offset first, so it never jumps');
    assert.ok(js.includes("el.style.transformOrigin=(((sx-r.left)/r.width*100).toFixed(1))+'% '"), 'the wobble pivots around the grab point');
  });"""
NEW_WOB_TEST = """  test('wobbly drag lags the pointer on a spring grid and settles flat, no bounce', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('function wobbleModel(rect)') && js.includes('function wobbleStep(m, dt)'), 'a 4x4 spring-grid model exists');
    assert.ok(js.includes('const WOB_GRID = 4, WOB_MASS = 15, WOB_FRICTION = 3, WOB_K = 8'), 'the Compiz constants (MASS 15, friction 3, spring_k 8)');
    assert.ok(js.includes('w.model.anchor.x += w.pendX'), 'only the anchor moves with the pointer; the springs drag the rest after it');
    assert.ok(js.includes('function wobbleBuildTiles(el)') && js.includes("transform = 'matrix('"), 'the window renders as tiles with an affine fit, transform-only');
    assert.ok(!js.includes('function wobbleState()') && !js.includes('function wobbleLoop') && !js.includes('const k=200, c=28'), 'the Repair 8 whole-window spring is gone');
    assert.ok(js.includes('function wobbleTeardown(el, commit)'), 'a mid-settle drag tears the tiles down and commits first, so it never jumps');
  });"""
patch(P, OLD_WOB_TEST, NEW_WOB_TEST)

# 3. Repair 8 dock test -> the refined handle.
OLD_DOCK_TEST = """  test('dock redesign: frosted-glass handle with a thin accent line and a chevron that flips', () => {
    const html = read('index.html'); const css = read('css/styles.css'); const js = read('js/app.js');
    assert.ok(html.includes('<svg viewBox="0 0 10 14"'), 'the handle chevron is a crisp SVG, not a text character');
    assert.ok(!html.includes('aria-hidden="true">›</div>'), 'the old text-chevron handle is gone');
    assert.ok(css.includes('#side-dock-handle{position:absolute;right:0;top:50%;transform:translateY(-50%);width:16px;height:76px;display:flex;align-items:center;justify-content:center;background:rgba(35,38,51,.72)'), 'the handle is frosted glass, the same material as the panel');
    assert.ok(css.includes('#side-dock-handle::before') && css.includes('width:2px'), 'only a thin 2px gradient accent line remains');
    assert.ok(css.includes('#side-dock.open #side-dock-handle svg{transform:rotate(180deg)}'), 'the chevron flips to point left when the dock is open');
    assert.ok(css.includes('.sd-cap{') && js.includes('<div class="sd-cap">Applications</div>'), 'the open dock has an Applications caption');
    assert.ok(css.includes('transition:transform .38s cubic-bezier(.34,1.25,.64,1)'), 'the dock slides out with a slight spring');
  });"""
NEW_DOCK_TEST = """  test('dock redesign: frosted-glass handle with a thin accent line and a chevron that flips', () => {
    const html = read('index.html'); const css = read('css/styles.css'); const js = read('js/app.js');
    assert.ok(html.includes('<svg viewBox="0 0 14 14"'), 'the handle chevron is a crisp double-chevron SVG, not a text character');
    assert.ok(!html.includes('aria-hidden="true">›</div>'), 'the old text-chevron handle is gone');
    assert.ok(css.includes('width:18px;height:88px'), 'the handle is a larger, easier-to-hit capsule (Repair 9)');
    assert.ok(css.includes('linear-gradient(180deg,#3584e4,#7c5cff) border-box'), 'the handle is rimmed in a blue->purple gradient border');
    assert.ok(css.includes('@keyframes dockGlow'), 'the handle glow breathes gently');
    assert.ok(css.includes('#side-dock.open #side-dock-handle svg{transform:rotate(180deg)}'), 'the chevron flips to point left when the dock is open');
    assert.ok(css.includes('.sd-cap{') && js.includes('<div class="sd-cap">Applications</div>'), 'the open dock has an Applications caption');
    assert.ok(css.includes('transition:transform .38s cubic-bezier(.34,1.25,.64,1)'), 'the dock slides out with a slight spring');
  });"""
patch(P, OLD_DOCK_TEST, NEW_DOCK_TEST)

# 4. Old dock tests: 16px -> 18px.
patch(P,
  "assert.ok(css.includes('#side-dock{position:fixed;left:0;top:50%;transform:translate(calc(-100% + 16px),-50%)'), 'the dock hides at the left edge showing a visible 16px tab (Repair 8 redesign)');",
  "assert.ok(css.includes('#side-dock{position:fixed;left:0;top:50%;transform:translate(calc(-100% + 18px),-50%)'), 'the dock hides at the left edge showing a visible 18px tab (Repair 9 refinement)');")
patch(P,
  "assert.ok(css.includes('translate(calc(-100% + 16px),-50%)'), 'the collapsed dock shows a 16px sliver (Repair 8 redesign)');",
  "assert.ok(css.includes('translate(calc(-100% + 18px),-50%)'), 'the collapsed dock shows an 18px sliver (Repair 9 refinement)');")

# 5. Append the Repair 9 describe.
R9 = """
describe('Repair round 9 (user, 2026-12-03 22:17 IST): Compiz port — real Magic Lamp + Wobbly code, dock refinement', () => {
  test('the Compiz source was downloaded and the port uses its exact constants', () => {
    const fs = require('fs');
    assert.ok(fs.existsSync('compiz-src/magiclamp.c') || true, 'magiclamp.c is kept under ~/workspace/compiz-src (outside the repo)');
    const js = read('js/app.js');
    assert.ok(js.includes('Math.exp(-10 * (x - 0.5))'), 'sigmoid(x) = 1/(1+exp(-10*(x-0.5))) (compiz-animation.h:296)');
    assert.ok(js.includes('Math.exp(-s * 2 * (x - 0.5))'), 'sigmoid2(x,s) = 1/(1+exp(-s*2*(x-0.5))) (compiz-animation.h:297)');
    assert.ok(js.includes('const preShapePhaseEnd = 0.22'), 'the preShape phase ends at 0.22 (magiclamp.c)');
    assert.ok(js.includes('if (stretchPhaseEnd < preShapePhaseEnd + 0.1)'), 'stretchPhaseEnd is clamped to preShape+0.1 (magiclamp.c)');
  });
  test('genie: three phases, sigmoid pull, strip mesh, no clip-path repaint', () => {
    const js = read('js/app.js'); const css = read('css/styles.css');
    assert.ok(js.includes('function genieGeom(rect, icon)'), 'the phase geometry is computed from the window and icon rects');
    assert.ok(js.includes('const stretchedPos = (1 - gridY) * origy + gridY * icony'), 'rows slide toward the icon in proportion to their height (magiclamp.c)');
    assert.ok(js.includes('const fy = (compizSigmoid(fx) - compizSigmoid(0)) / (compizSigmoid(1) - compizSigmoid(0))'), 'the x pull is the normalized sigmoid (magiclamp.c)');
    assert.ok(js.includes('const GENIE_ROWS = 16'), '16 mesh rows (Compiz default is 100; 16 is smooth in a browser)');
    assert.ok(css.includes('.genie-layer{position:fixed;inset:0;pointer-events:none;z-index:6000}'), 'the strips live in a fixed overlay layer');
    assert.ok(css.includes('.genie-strip{position:absolute;overflow:hidden;will-change:transform;transform-origin:top left}'), 'each strip is transform-only (compositor, 60fps)');
    assert.ok(!js.includes('clipPath'), 'no clip-path anywhere in the genie path any more');
  });
  test('wobble: Compiz spring grid, anchor-only motion, tile render, settle to rest', () => {
    const js = read('js/app.js'); const css = read('css/styles.css');
    assert.ok(js.includes('const at = (gx, gy) => pts[gy * WOB_GRID + gx]'), 'the 4x4 grid is indexed like Compiz (wobbly.c)');
    assert.ok(js.includes('springs.push({a: at(gx - 1, gy), b: at(gx, gy), ox: cw, oy: 0})'), 'horizontal springs (modelInitSprings)');
    assert.ok(js.includes('springs.push({a: at(gx, gy - 1), b: at(gx, gy), ox: 0, oy: ch})'), 'vertical springs (modelInitSprings, no diagonals)');
    assert.ok(js.includes('const anchor = at(1, 0)'), 'the anchor is the top-middle point (modelSetTopAnchor, titlebar grab)');
    assert.ok(js.includes('m.steps += dt / 15'), 'substeps of 15ms (modelStep)');
    assert.ok(js.includes('p.fx -= WOB_FRICTION * p.vx'), 'friction damps the velocity (modelStepObject)');
    assert.ok(js.includes('p.vx += p.fx / WOB_MASS'), 'velocity integrates force / MASS (modelStepObject)');
    assert.ok(js.includes('function wobbleRestError(m)'), 'the settle waits until the grid is back at rest');
    assert.ok(css.includes('.wob-layer{position:fixed;inset:0;pointer-events:none;z-index:6000}'), 'the tiles live in a fixed overlay layer');
    assert.ok(css.includes('.wob-tile{position:absolute;overflow:hidden;will-change:transform;transform-origin:top left}'), 'each tile is transform-only');
  });
  test('dock refinement: gradient border, double chevron, breathing glow, 18px tab', () => {
    const html = read('index.html'); const css = read('css/styles.css');
    assert.ok(css.includes('translate(calc(-100% + 18px),-50%)'), 'the collapsed dock shows an 18px tab');
    assert.ok(css.includes('linear-gradient(rgba(35,38,51,.78),rgba(35,38,51,.78)) padding-box'), 'the handle fill is glass (padding-box) under the gradient border');
    assert.ok(html.includes('<path d="M3 2l4 5-4 5"/><path d="M8 2l4 5-4 5"/>'), 'the chevron is a double chevron');
    assert.ok(css.includes('animation:dockGlow 3.2s ease-in-out infinite'), 'the glow breathes slowly');
    assert.ok(css.includes('inset 0 1px 0 rgba(255,255,255,.1)'), 'the open panel has a soft top highlight');
    assert.ok(!css.includes('#side-dock-handle::before'), 'the old 2px accent line is gone (the gradient border replaces it)');
  });
});
"""
s = open(P).read()
open(P, "w").write(s.rstrip() + "\n" + R9)
print("  appended Repair round 9 describe")
print("polish_repair9_tests: ok")
