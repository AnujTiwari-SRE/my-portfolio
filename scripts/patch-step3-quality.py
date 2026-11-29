#!/usr/bin/env python3
"""Step 3 quality+lag fix (user, 2026-11-29): the Gojo video wallpaper
works but looks low-res (854x480 upscaled to a desktop screen) and the
OS lags while it plays.

Root causes, from reading the code:
- Quality: the video was transcoded to 854x480 to fit the worker's
  20-chunk (~900KB) cap. On a 1920x1080 screen that is a 2.25x upscale.
- Lag: (a) the rain canvas runs requestAnimationFrame forever and does a
  full-screen clearRect every frame even when nothing is drawn (rain/nodes
  are off for video backgrounds); (b) the always-visible frosted chrome
  (top bar 16px, dock 20px, Conky 12px backdrop-filter blur) is re-blurred
  every video frame by the compositor.

Fix:
- Worker readChunks cap 20 -> 40 (files up to ~1.8MB), so the videos can
  ship at 1280x720. The re-encode (ffmpeg, from the original MP4s) is
  done separately: 1280x720, 24fps, VP9 ~700k.
- The canvas draw loop returns early when neither rain nor nodes are on
  (no clearRect, no drawing), and applyBackground clears the canvas once
  when switching to a style with no rain/nodes (so no stale rain frame
  stays visible over the video).
- While a video background is active (body[data-videobg="1"]), the
  always-on blur is lightened (top bar 16->6px, dock 20->8px, Conky
  12->6px). Still frosted, far cheaper to composite. Photo backgrounds
  keep the full blur.
Run: python3 scripts/patch-step3-quality.py
"""
import sys

def patch(path, old, new):
    s = open(path).read()
    if old not in s:
        raise SystemExit(f"PATCH FAIL: {path}: needle not found:\n{old[:120]}")
    open(path, "w").write(s.replace(old, new, 1))
    print(f"patched {path}")

# 1. Worker: raise the chunk cap so a ~1.4MB video can be served.
patch("scripts/kv-worker.js",
      "      for (let i = 0; i < 20; i++) {",
      "      for (let i = 0; i < 40; i++) {")

# 2. JS: mark video mode on <body> + clear the canvas once when idle.
patch("js/app.js",
      "function applyBackground(){\n"
      "  document.body.dataset.bg=bgSettings.style;",
      "function applyBackground(){\n"
      "  document.body.dataset.bg=bgSettings.style;\n"
      "  document.body.dataset.videobg=isVideoBg(bgSettings.style)?'1':'';\n"
      "  const cv=document.getElementById('bg-canvas');\n"
      "  if(cv && !bgRainOn() && !bgNodesOn()){ const cx=cv.getContext('2d'); if(cx) cx.clearRect(0,0,cv.width,cv.height); }")

# 3. JS: the canvas draw loop does no work at all when rain/nodes are off.
patch("js/app.js",
      "  (function draw(){ x.clearRect(0,0,c.width,c.height);",
      "  (function draw(){ if(!bgRainOn() && !bgNodesOn()){ requestAnimationFrame(draw); return; } x.clearRect(0,0,c.width,c.height);")

# 4. CSS: lighter blur on the always-on chrome while a video plays.
css = open("css/styles.css").read()
block = (
    "\n/* video wallpaper: lighten the always-on frosted chrome so the\n"
    "   compositor is not re-blurring a moving video every frame\n"
    "   (user, 2026-11-29: the video wallpaper lagged the OS). Photo\n"
    "   backgrounds keep the full blur. */\n"
    'body[data-videobg="1"] #topbar{backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}\n'
    'body[data-videobg="1"] #dock{backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}\n'
    'body[data-videobg="1"] #conky{backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}\n'
    'body[data-videobg="1"][data-theme="macos"] #dock{backdrop-filter:blur(8px) saturate(1.4);-webkit-backdrop-filter:blur(8px) saturate(1.4)}\n'
)
if "body[data-videobg" not in css:
    open("css/styles.css", "a").write(block)
    print("appended video-mode blur CSS")

# 5. Tests: 20-chunk -> 40-chunk budget, plus needles for the new behaviour.
patch("tests/test.js",
      "  test('video presets are local files, small enough for the 20-chunk KV limit', () => {",
      "  test('video presets are local files, small enough for the 40-chunk KV limit', () => {")
patch("tests/test.js",
      "      assert.ok(bytes < 850000, f + ' is ' + bytes + ' bytes — under the ~900KB chunk budget');",
      "      assert.ok(bytes < 1800000, f + ' is ' + bytes + ' bytes — under the ~1.8MB (40-chunk) budget');")

js_tests = open("tests/test.js").read()
new_test = """
  test('video wallpaper is cheaper to run (40 chunks, idle canvas, lighter blur)', () => {
    const worker = read('scripts/kv-worker.js');
    assert.ok(worker.includes('for (let i = 0; i < 40; i++)'), 'worker reassembles up to 40 chunks (~1.8MB) so 720p videos fit');
    const js = read('js/app.js');
    assert.ok(js.includes("document.body.dataset.videobg=isVideoBg(bgSettings.style)?'1':'';"), 'applyBackground marks video mode on <body>');
    assert.ok(js.includes("if(!bgRainOn() && !bgNodesOn()){ requestAnimationFrame(draw); return; }"), 'canvas draw loop does no work when rain/nodes are off');
    assert.ok(js.includes("if(cv && !bgRainOn() && !bgNodesOn()){ const cx=cv.getContext('2d'); if(cx) cx.clearRect(0,0,cv.width,cv.height); }"), 'canvas cleared once when switching to a style with no rain/nodes');
    const css = read('css/styles.css');
    assert.ok(css.includes('body[data-videobg="1"] #topbar{backdrop-filter:blur(6px)'), 'top bar blur lightened in video mode');
    assert.ok(css.includes('body[data-videobg="1"] #dock{backdrop-filter:blur(8px)'), 'dock blur lightened in video mode');
    assert.ok(css.includes('body[data-videobg="1"] #conky{backdrop-filter:blur(6px)'), 'Conky blur lightened in video mode');
  });
"""
marker = "  test('video pauses when the tab hides or reduced motion is on', () => {"
if "video wallpaper is cheaper to run" not in js_tests:
    if marker not in js_tests:
        raise SystemExit("PATCH FAIL: tests/test.js: anchor test not found")
    open("tests/test.js", "w").write(js_tests.replace(marker, new_test + marker, 1))
    print("added video-cost test")

print("patch-step3-quality: done")
