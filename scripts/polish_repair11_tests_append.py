#!/usr/bin/env python3
"""Append the Repair 11 describe to tests/test.js."""
import sys

APPEND = """
describe('Repair round 11 (user, 2026-12-04 00:02 IST): rename Copilot to ChatGPT, single-layer genie/wobble, maximize skip, dock refactor', () => {
  test('ChatGPT is the name everywhere the user sees it, and it is out of the Start menu only', () => {
    const js = read('js/app.js'); const html = read('index.html');
    assert.ok(js.includes("['ChatGPT','copilot']"), 'the taskbar dock shows ChatGPT (the icon is the ChatGPT icon)');
    assert.ok(js.includes("['ChatGPT','copilot'],['Action Center','control']"), 'Ctrl+K Spotlight still lists ChatGPT');
    assert.ok(js.includes('<b>ChatGPT</b>'), 'the chat panel header says ChatGPT');
    assert.ok(js.includes("Hi, I\\\\u2019m ChatGPT."), 'the chat greeting says ChatGPT');
    assert.ok(js.includes('placeholder="Ask ChatGPT…'), 'the chat input says Ask ChatGPT');
    assert.ok(js.includes("return 'I am ChatGPT inside Ciago OS"), 'the "who are you" answer says ChatGPT');
    assert.ok(js.includes('asks ChatGPT about Anuj'), 'the terminal ask help says ChatGPT');
    assert.ok(!js.includes("['ChatGPT','copilot','copilot']"), 'ChatGPT is NOT in the Start menu app list (user, 2026-12-04)');
    assert.ok(!js.includes("AG_PINNED=['terminal','files','projects','calc','notes','calendar','monitor','music','copilot']"), 'ChatGPT is NOT pinned in Start (user, 2026-12-04)');
    assert.ok(js.includes("if(id==='copilot'){ hideCcPanel(); return toggleCopilot(); }"), 'the dock icon still opens the ChatGPT panel via route(copilot)');
    assert.ok(js.includes("copilot:'copilot'"), 'the dock icon map still maps the copilot id (internal id unchanged)');
  });
  test('genie: one layer — a clip-path funnel from the Compiz geometry, carried to the icon by a transform', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('function genieClipPoly(g, rect, icon, p)'), 'a clip-path polygon builder exists');
    assert.ok(js.includes('const GENIE_CLIP_ROWS = 20'), 'the outline is sampled at 20 points per side');
    assert.ok(js.includes('const y = Math.max(0, Math.min(rect.h, r.y - rect.y))'), 'rows are clamped to the window box (the clip cannot show content outside it)');
    assert.ok(js.includes("el.style.clipPath = genieClipPoly(g, rect, icon, cur)"), 'the clip-path is updated every frame from the Compiz rows');
    assert.ok(js.includes("const s = 1 - cur * (1 - Math.min(1, icon.w / rect.w))"), 'the window shrinks toward the icon width as the funnel closes');
    assert.ok(js.includes("const tx = (icx - cx) * cur - rect.w * (s - 1) / 2"), 'the transform carries the window centre onto the icon centre (verified numerically: p=1 lands exactly on the icon)');
    assert.ok(js.includes("el.style.backdropFilter = 'none'"), 'the blur is off while the genie runs');
    assert.ok(js.includes('if (el._genieBlur !== undefined)'), 'the blur is restored when the genie ends');
    assert.ok(!js.includes('genieBuildStrips') && !js.includes('genieApplyStrips') && !js.includes('GENIE_ROWS'), 'no strips, no strip layer, no strip row count');
    assert.ok(js.includes(', DUR=800'), 'the genie still takes ~800ms like the recording');
  });
  test('wobble: one layer — a velocity tilt + skew that pivots around the grab point and settles flat', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('function wobbleStartDrag(el, sx, sy, ox, oy)') && js.includes('function wobbleFrame(el)') && js.includes('function wobbleTeardown(el, commit)'), 'the wobble entry points exist');
    assert.ok(js.includes('const WOB_MAX_ROT = 6, WOB_MAX_SKEW = 3'), 'the tilt is capped');
    assert.ok(js.includes('el.style.transformOrigin = ((sx - r.left) / r.width * 100).toFixed(1)'), 'the tilt pivots around the grab point, like holding a sheet');
    assert.ok(js.includes('w.vx=(e.clientX - w.lastX)/dt'), 'the velocity is measured from the pointer');
    assert.ok(js.includes('w.vx *= 0.82; w.vy *= 0.82'), 'the velocity decays when the pointer stops');
    assert.ok(js.includes('w.rot += (targetRot - w.rot) * 0.3'), 'the tilt is smoothed toward its target, not snapped');
    assert.ok(js.includes('if (Math.abs(w.rot) < 0.05 && Math.abs(w.sk) < 0.05'), 'the settle waits until the tilt is flat');
    assert.ok(!js.includes('wobbleModel') && !js.includes('wobbleBuildTiles') && !js.includes('wobbleRenderTiles') && !js.includes('pendX'), 'no spring grid, no tiles, no pointer-delta accumulator');
    assert.ok(js.includes("el.style.left = Math.max(0, w.origin.x + w.totalDx) + 'px'"), 'the dragged offset is committed to left/top on settle');
  });
  test('maximize skips the animation when the window is already full-screen (the phone lag)', () => {
    const js = read('js/app.js');
    const fn = js.slice(js.indexOf('function toggleMaxSpring'), js.indexOf('function toggleMaxSpring') + js.slice(js.indexOf('function toggleMaxSpring')).indexOf('\\nfunction ', 1));
    assert.ok(fn.includes('if(Math.abs(r0.width-r1.width)<2'), 'the before/after rects are compared');
    assert.ok(fn.includes('return;'), 'nothing changes, so it returns before the FLIP runs');
    assert.ok(!fn.includes('rotate('), 'still no rotation in the maximize keyframes');
    assert.ok(fn.includes('duration:300'), 'still 300ms on desktop');
  });
  test('dock: modern floating card — header, search, rows with name + type, minimal handle', () => {
    const html = read('index.html'); const css = read('css/styles.css'); const js = read('js/app.js');
    assert.ok(html.includes('id="side-dock-panel"'), 'the panel exists');
    assert.ok(html.includes('class="sd-head"') && html.includes('id="sd-count"'), 'the header has the logo, a Desktop title and an item count');
    assert.ok(html.includes('id="sd-search"'), 'the panel has a search box');
    assert.ok(html.includes('class="sd-foot"'), 'the panel has a footer hint');
    assert.ok(css.includes('#side-dock-panel{width:284px'), 'the panel is a floating card (284px, fully rounded)');
    assert.ok(css.includes('border-radius:22px'), 'the panel is fully rounded, not attached to the edge');
    assert.ok(css.includes('.sd-item{display:flex;align-items:center;gap:11px'), 'items are rows (icon + name + type), not bare icons');
    assert.ok(js.includes('function sdTypeLabel(name, isDir)'), 'each row shows a file type (Folder, PDF document, Markdown, Text file…)');
    assert.ok(js.includes("sq.addEventListener('input'"), 'typing in the search filters the rows');
    assert.ok(css.includes('width:24px;height:72px'), 'the handle is a slim minimal tab');
    assert.ok(!css.includes('linear-gradient(180deg,#3584e4,#7c5cff) border-box') && !css.includes('@keyframes dockGlow'), 'no gradient border, no breathing glow');
    assert.ok(!js.includes('<div class="sd-cap">Applications</div>'), 'the old Applications caption is gone (the header replaces it)');
    assert.ok(js.includes('1+0.28*Math.max(0,1-d/90)'), 'the RocketDock magnification is kept (same idea, modern look)');
  });
});
"""

s = open("tests/test.js").read()
assert "Repair round 11" not in s, "Repair 11 describe already appended"
open("tests/test.js", "w").write(s.rstrip() + "\n" + APPEND)
print("appended Repair 11 describe")
