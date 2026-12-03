#!/usr/bin/env python3
"""Repair 11c test updates + the Repair 11c describe."""
import sys

def patch(path, old, new, count=1):
    s = open(path).read()
    n = s.count(old)
    assert n == count, f"{path}: anchor not unique/found ({n}): {old[:100]!r}"
    open(path, "w").write(s.replace(old, new, 1))
    print(f"  patched: {old[:70]!r}...")

T = "tests/test.js"
patch(T,
  "    assert.ok(js.includes('w.vx *= 0.82; w.vy *= 0.82'), 'the velocity decays when the pointer stops, so the tilt eases back to flat');",
  "    assert.ok(js.includes('const decay = Math.pow(0.82, dt / 16.7)') && js.includes('w.vx *= decay; w.vy *= decay'), 'the velocity decays in wall-clock time, so the tilt eases back to flat at any frame rate (Repair 11c)');")
patch(T,
  "    assert.ok(fn.includes('duration:300'), '300ms, not 380ms');",
  "    assert.ok(fn.includes('duration:250'), '250ms, not 300ms — snappier, like the video (Repair 11c)');\n    assert.ok(fn.includes(\"el.style.backdropFilter='none'\"), 'the backdrop blur is off during the FLIP — re-blurring the wallpaper every frame was the lag (Repair 11c)');\n    assert.ok(fn.includes(\"el.style.backdropFilter=savedBlur||''\"), 'the blur is restored when the animation ends');")
patch(T,
  "    assert.ok(js.includes('w.vx *= 0.82; w.vy *= 0.82'), 'the velocity decays when the pointer stops');",
  "    assert.ok(js.includes('const decay = Math.pow(0.82, dt / 16.7)'), 'the velocity decays in wall-clock time, not per frame (Repair 11c)');")
patch(T,
  "    assert.ok(fn.includes('duration:300'), 'still 300ms on desktop');",
  "    assert.ok(fn.includes('duration:250'), 'still 250ms on desktop (Repair 11c)');")
patch(T,
  "    assert.ok(js.includes(\"w.rot += (targetRot - w.rot) * 0.2\"), 'the tilt eases toward its target more gently');",
  "    assert.ok(js.includes(\"w.rot += (targetRot - w.rot) * (1 - Math.pow(0.8, dt / 16.7))\"), 'the tilt eases toward its target in wall-clock time (Repair 11c)');\n    assert.ok(js.includes('const w=el._wob; setTimeout(()=>{ if(el._wob===w) wobbleTeardown(el,true); },600)'), 'a guarded fallback forces the window flat 600ms after release if the frame loop is stalled');")

APPEND = """
describe('Repair round 11c (user, 2026-12-04 00:29 IST): maximize still laggy, hidden Copilot label, drag not settling flat', () => {
  test('maximize is smooth: blur off during the FLIP, 250ms, no rotation', () => {
    const js = read('js/app.js');
    const fn = js.slice(js.indexOf('function toggleMaxSpring'), js.indexOf('function toggleMaxSpring') + js.slice(js.indexOf('function toggleMaxSpring')).indexOf('\\nfunction ', 1));
    assert.ok(fn.includes("el.style.backdropFilter='none'") && fn.includes("el.style.webkitBackdropFilter='none'"), 'both backdrop-filter properties are off during the animation');
    assert.ok(fn.includes('duration:250'), '250ms');
    assert.ok(!fn.includes('rotate('), 'still no rotation');
    assert.ok(fn.includes("el.style.backdropFilter=savedBlur||''") && fn.includes("el.style.webkitBackdropFilter=savedBlurW||''"), 'the blur comes back when the animation ends');
  });
  test('the chat panel has no hidden Copilot label left', () => {
    const html = read('index.html'); const js = read('js/app.js');
    assert.ok(html.includes('aria-label="ChatGPT"'), 'the popover dialog is labelled ChatGPT');
    assert.ok(!html.includes('aria-label="Copilot"'), 'no Copilot aria-label anywhere in the markup');
    assert.ok(!js.includes('aria-label="Copilot"'), 'no Copilot aria-label built by JS either');
  });
  test('the drag settles flat in wall-clock time, even when frames are slow', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('lastFrame: performance.now()'), 'the wobble tracks the real time between frames');
    assert.ok(js.includes('const dt = Math.min(100, Math.max(1, now - (w.lastFrame || now)))'), 'the frame delta is measured and capped');
    assert.ok(js.includes('const decay = Math.pow(0.82, dt / 16.7)'), 'the velocity decay is time-based');
    assert.ok(js.includes('setTimeout(()=>{ if(el._wob===w) wobbleTeardown(el,true); },600)'), 'a guarded 600ms fallback forces it flat');
  });
});
"""
s = open(T).read()
assert "Repair round 11c" not in s, "Repair 11c describe already appended"
open(T, "w").write(s.rstrip() + "\n" + APPEND)
print("appended Repair 11c describe")
