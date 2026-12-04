#!/usr/bin/env python3
"""Append the Repair 12 describe to tests/test.js."""
APPEND = """
describe('Repair round 12 (user, 2026-12-04 11:26 IST): revert the drag to the page-like tile wobble, fix the maximize shutter; the genie is untouched', () => {
  test('the drag is the tile wobble again, not the Repair 11 rigid tilt', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    assert.ok(js.includes('function wobbleModel(rect)') && js.includes('function wobbleBuildTiles(el)') && js.includes('function wobbleRenderTiles(built, m)'), 'the spring grid + 3x3 tiles are back');
    assert.ok(css.includes('.wob-layer{position:fixed;inset:0;pointer-events:none;z-index:6000}') && css.includes('.wob-tile{position:absolute;overflow:hidden;will-change:transform;transform-origin:top left;contain:paint}'), 'the tile CSS is back');
    assert.ok(!js.includes('WOB_MAX_ROT') && !js.includes('targetRot'), 'no rigid tilt remains');
    assert.ok(js.includes('const flat = r.width >= innerWidth - 4 && r.height >= innerHeight - 100'), 'a full-screen window still drags flat');
  });
  test('the wobble math is right: the anchor follows the pointer, the springs lag, the tiles deform', () => {
    const fs = require('fs');
    const src = fs.readFileSync('js/app.js', 'utf8');
    const grab = (name) => {
      const start = src.indexOf('function ' + name);
      const brace = src.indexOf('{', start);
      let i = brace, depth = 0, j = i;
      for (; j < src.length; j++) { if (src[j] === '{') depth++; if (src[j] === '}') { depth--; if (depth === 0) { j++; break; } } }
      return src.slice(start, j);
    };
    const wobbleModel = eval('(' + grab('wobbleModel') + ')');
    const wobbleStep = eval('(' + grab('wobbleStep') + ')');
    const m = wobbleModel({x: 100, y: 100, w: 300, h: 200});
    assert.strictEqual(m.pts.length, 16, 'a 4x4 grid of points');
    assert.strictEqual(m.springs.length, 24, 'springs between horizontal and vertical neighbours');
    assert.strictEqual(m.anchor.immobile, true, 'the anchor is immobile in the model (the pointer moves it)');
    // Move the anchor 40px right: the far corner must lag behind it.
    m.anchor.x += 40;
    let vel = 0;
    for (let i = 0; i < 30; i++) vel = wobbleStep(m, 16.7);
    const corner = m.pts[15];
    assert.ok(corner.x > 400 && corner.x < 440, 'after 30 steps the far corner has moved toward the anchor but still lags it (got ' + corner.x.toFixed(1) + ')');
    assert.ok(vel > 0, 'the grid is still moving (velocity sum > 0)');
    // Let it settle with the anchor held still: it must come back to rest.
    for (let i = 0; i < 400; i++) wobbleStep(m, 16.7);
    const wobbleRestError = eval('(' + grab('wobbleRestError') + ')');
    assert.ok(wobbleRestError(m) < 0.6, 'after 400 steps the grid is back at rest (error < 0.6, got ' + wobbleRestError(m).toFixed(3) + ')');
  });
  test('maximize defers the .max layout until the animation finishes', () => {
    const js = read('js/app.js');
    const fn = js.slice(js.indexOf('function toggleMaxSpring'), js.indexOf('/* Open / close: quick scale + fade'));
    assert.ok(fn.includes('r1={left:0, top:0, width:innerWidth, height:innerHeight-60}'), 'the maximize target is the .max rect, computed without toggling the class');
    assert.ok(fn.includes('el._preMaxRect={left:r0.left, top:r0.top, width:r0.width, height:r0.height}'), 'the pre-max rect is saved so restoring goes back to the same place');
    assert.ok(fn.includes("const done=()=>{ el.classList.toggle('max');"), 'the .max class is applied in the animation finish handler, not before it runs');
    assert.ok(fn.includes("el.style.backdropFilter='none'"), 'the blur is still off during the animation');
    assert.ok(fn.includes('duration:250'), 'still 250ms');
    assert.ok(!fn.includes('rotate('), 'still no rotation');
    assert.ok(fn.includes('if(Math.abs(r0.width-r1.width)<2'), 'the already-full-screen early return is kept');
  });
  test('the genie (minimize) is untouched', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('function genieClipPoly(g, rect, icon, p)') && js.includes('const GENIE_CLIP_ROWS = 20'), 'the single-layer clip-path genie is still there');
    assert.ok(js.includes("el.style.clipPath = genieClipPoly(g, rect, icon, cur)"), 'the funnel is still a clip-path polygon on the window itself');
  });
});
"""
s = open("tests/test.js").read()
assert "Repair round 12" not in s, "Repair 12 describe already appended"
open("tests/test.js", "w").write(s.rstrip() + "\n" + APPEND)
print("appended Repair 12 describe")
