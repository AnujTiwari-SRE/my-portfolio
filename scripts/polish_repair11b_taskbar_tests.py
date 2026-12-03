#!/usr/bin/env python3
"""Repair 11b (part 2): taskbar Y-centering + test updates for the wobble fix.

TASKBAR Y-CENTER (user screenshot 2026-12-04 00:26 IST): the logo, search
pill and overview button sit HIGH in the taskbar, not centred on its Y
axis. Cause: the taskbar is height:54px on the phone (60px desktop) PLUS
a padding-bottom of env(safe-area-inset-bottom) for the home indicator.
align-items:center centres the items inside the CONTENT box — and the
bottom padding shrinks that box, so the items are centred in the top
54px while the bar itself is 54px + the safe-area inset tall. They sit
high by half the inset. Fix: fold the safe-area inset into the HEIGHT
instead of the padding, so the content box IS the full bar and
align-items:center centres the items in the whole visible bar.

TESTS: the wobble lost its skew (Repair 11b part 1), so the five
assertions that mention the skew / the 6-deg cap / the vx*5 gain are
updated to the new tilt-only wobble.
"""
import sys

def patch(path, old, new, count=1):
    s = open(path).read()
    n = s.count(old)
    assert n == count, f"{path}: anchor not unique/found ({n}): {old[:100]!r}"
    open(path, "w").write(s.replace(old, new, 1))
    print(f"  patched: {old[:70]!r}...")

# ---------- 1. Taskbar Y-centering ----------
patch("css/styles.css",
  "#taskbar{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,auto) minmax(0,1fr);height:60px;",
  "#taskbar{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,auto) minmax(0,1fr);height:calc(60px + env(safe-area-inset-bottom, 0px));")
patch("css/styles.css",
  "#taskbar{padding-left:max(12px,env(safe-area-inset-left));padding-right:max(12px,env(safe-area-inset-right));padding-bottom:max(0px,env(safe-area-inset-bottom))}",
  "#taskbar{padding-left:max(12px,env(safe-area-inset-left));padding-right:max(12px,env(safe-area-inset-right))}")
patch("css/styles.css",
  "@media (max-width:700px){#main{flex-direction:column}#taskbar{height:54px;gap:6px;padding:0 8px}",
  "@media (max-width:700px){#main{flex-direction:column}#taskbar{height:calc(54px + env(safe-area-inset-bottom, 0px));gap:6px;padding:0 8px}")

# ---------- 2. Test updates: tilt-only wobble ----------
T = "tests/test.js"
patch(T, """    assert.ok(js.includes("el.style.transform = 'translate3d(' + w.totalDx.toFixed(1) + 'px,' + w.totalDy.toFixed(1) + 'px,0) rotate('"), 'the window tilts and skews as one layer while dragging — no tiles, no blocks');
    assert.ok(js.includes('const WOB_MAX_ROT = 6, WOB_MAX_SKEW = 3'), 'the tilt is capped (6 deg rotate, 3 deg skew) so it never looks broken');""",
        """    assert.ok(js.includes("el.style.transform = 'translate3d(' + w.totalDx.toFixed(1) + 'px,' + w.totalDy.toFixed(1) + 'px,0)'"), 'the window moves as one layer while dragging — no tiles, no blocks');
    assert.ok(js.includes('const WOB_MAX_ROT = 3'), 'the tilt is capped at a gentle 3 deg so it never looks broken (Repair 11b)');
    assert.ok(!js.includes('skewX'), 'no skew — a shear reads as broken, not wobbly (Repair 11b)');""")
patch(T, """    assert.ok(js.includes('const WOB_MAX_ROT = 6, WOB_MAX_SKEW = 3'), 'the tilt is capped so it never looks broken');""",
        """    assert.ok(js.includes('const WOB_MAX_ROT = 3'), 'the tilt is capped at a gentle 3 deg so it never looks broken (Repair 11b)');
    assert.ok(!js.includes('WOB_MAX_SKEW') && !js.includes('skewX'), 'no skew at all — it sheared the window into a parallelogram');""")
patch(T, """    assert.ok(js.includes('const targetRot = clampN(w.vx * 5, -WOB_MAX_ROT, WOB_MAX_ROT)'), 'the rotation follows the horizontal velocity, capped');
    assert.ok(js.includes('const targetSk = clampN(w.vy * 2.5, -WOB_MAX_SKEW, WOB_MAX_SKEW)'), 'the skew follows the vertical velocity, capped');""",
        """    assert.ok(js.includes('const targetRot = w.flat ? 0 : clampN(w.vx * 2.5, -WOB_MAX_ROT, WOB_MAX_ROT)'), 'the rotation follows the horizontal velocity, capped at 3 deg — and is 0 for a full-screen window');
    assert.ok(js.includes('w.vx=w.vx*0.6+ivx*0.4'), 'the velocity is smoothed (exponential moving average) so the tilt does not jump');""")
patch(T, """    assert.ok(js.includes("rotate(' + w.rot.toFixed(2) + 'deg) skewX('"), 'the wobble is a single transform, so there is no seam to open');""",
        """    assert.ok(js.includes("rotate(' + w.rot.toFixed(2) + 'deg)')"), 'the wobble is a single transform (tilt only, no skew), so there is no seam to open');""")
patch(T, """    assert.ok(js.includes('const WOB_MAX_ROT = 6, WOB_MAX_SKEW = 3'), 'the tilt is capped');""",
        """    assert.ok(js.includes('const WOB_MAX_ROT = 3'), 'the tilt is capped at a gentle 3 deg (Repair 11b)');
    assert.ok(js.includes('const flat = r.width >= innerWidth - 4'), 'a full-screen window drags flat — tilting the whole screen looks broken');""")

print("polish_repair11b_taskbar_tests: ok")
