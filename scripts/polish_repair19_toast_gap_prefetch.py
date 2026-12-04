#!/usr/bin/env python3
"""Repair 19 (user, 2026-12-04 13:27 IST): the notification popup and the
Dynamic Island must not collide, and the lag is still not fixed — very laggy
at start, a little smoother with every window closed but still laggy.

Part A — collision: the toast slides in from translateY(-12px), so at the
start of its animation its top edge sits 12px above its resting position.
Resting gaps were only 8-9px (island bottom 50px desktop / 45px tablet /
40px phone vs toasts at 58/54/48px), so the toast's top 4px painted OVER the
island's bottom edge for the first ~0.3s of every notification. The browser
diagnostic (2026-12-04 13:29-13:33 IST) confirmed the SETTLED toast does not
overlap (a 10-15px strip of wallpaper shows between them) but could not
capture a mid-animation frame from stills — the user sees it live on their
phone, where the slide-in is visible. Fix: raise the toasts so even the
animation start clears the island — 64px desktop (island bottom 50px,
animation start 52px), 60px tablet (45px -> 48px), 56px phone (40px -> 44px).
The island itself is unchanged.

Part B — start lag: prefetchVideoWallpapers() fetches the other video
wallpapers (~5.4MB: breach 3.2MB + breach60 2.1MB) shortly after login,
competing with the page load and the current video on a phone connection.
On coarse pointers it now returns early — the current video is already
preloaded by the <video> element, and other videos load on demand when
picked. Desktop prefetch is unchanged.

Part C — REVERTED before shipping (user, 2026-12-04 13:42 IST: "make motion
back ... do something about the laggy without disrupting any of the
functionality"). The original plan — gating videoShouldPlay() on coarse
pointers so a live video wallpaper stays paused on its poster still — was
built and tested, then removed. The live video motion stays on phones.
The functionality-preserving lag option is a lower-resolution phone version
of the videos (same motion, cheaper decode): all three are VP9 1920x1080
24fps (gojo 3.4MB, breach 3.2MB, breach60 2.2MB); a 720p re-encode is the
candidate for the next lag repair.

NOTE (2026-12-04 ~13:39 IST): the first Repair 18 push picked up a MIX —
js/app.js + css/styles.css from Repair 18 but tests/test.js from Repair 19 —
because the working tree was modified while the push was running. The
pipeline's test step caught it and the deploy failed; the live site was
unaffected (still Repair 17). Never modify the working tree while a push
is running.
"""
import sys

def rep(path, old, new, count=1):
    s = open(path, encoding='utf-8').read()
    n = s.count(old)
    assert n == count, f"{path}: expected {count}x {old[:70]!r}, found {n}x"
    open(path, 'w', encoding='utf-8').write(s.replace(old, new, count))
    print(f"patched {path}: {old[:60]!r} -> ...")

# Part A — toasts sit lower so the slide-in never touches the island.
rep('css/styles.css',
    "#toasts{position:fixed;top:58px;left:50%;transform:translateX(-50%);",
    "#toasts{position:fixed;top:64px;left:50%;transform:translateX(-50%);")
rep('css/styles.css',
    "@media (max-width:1199px){ #dyn-island{min-width:240px;height:36px;top:9px} #toasts{top:54px} }",
    "@media (max-width:1199px){ #dyn-island{min-width:240px;height:36px;top:9px} #toasts{top:60px} }")
rep('css/styles.css',
    "#toasts{top:48px} }",
    "#toasts{top:56px} }")
# Two Repair 17 tests asserted the old 58px resting position — update both.
rep('tests/test.js',
    "    assert.ok(css.includes('#toasts{position:fixed;top:58px;left:50%;transform:translateX(-50%);'), 'the toast stack is top-centre, below the island');",
    "    assert.ok(css.includes('#toasts{position:fixed;top:64px;left:50%;transform:translateX(-50%);'), 'the toast stack is top-centre, below the island (Repair 19: 64px so the slide-in clears it)');")
rep('tests/test.js',
    "    assert.ok(css.includes('#toasts{position:fixed;top:58px;left:50%;transform:translateX(-50%);'), 'the toasts container sits at top centre');",
    "    assert.ok(css.includes('#toasts{position:fixed;top:64px;left:50%;transform:translateX(-50%);'), 'the toasts container sits at top centre (Repair 19: 64px so the slide-in clears the island)');")

# Part B — no video prefetch on phones.
rep('js/app.js',
    """function prefetchVideoWallpapers(){
  try{
    if(navigator.connection && navigator.connection.saveData) return;""",
    """function prefetchVideoWallpapers(){
  try{
    if(navigator.connection && navigator.connection.saveData) return;
    if(window.matchMedia('(pointer: coarse)').matches) return; /* Repair 19: on phones, fetching the other videos (~5MB) at startup competes with the page load — the current video is already preloaded by the <video> element; other videos load on demand when picked */""")

# Repair 19 tests.
t = open('tests/test.js', encoding='utf-8').read()
assert "describe('Repair round 19" not in t
t += """
describe('Repair round 19 (user, 2026-12-04 13:27 IST): toasts must not collide with the island; lag still not fixed', ()=>{
  test('toasts clear the island even at the start of the slide-in animation', ()=>{
    const css = read('css/styles.css');
    // Toast animation starts at translateY(-12px), so the toast's top edge is
    // 12px above its resting position for the first frames. Clearance math:
    // desktop island bottom 10+40=50px, toast rest 64px, animation start 52px;
    // tablet island bottom 9+36=45px, toast rest 60px, animation start 48px;
    // phone island bottom 8+32=40px, toast rest 56px, animation start 44px.
    assert.ok(css.includes('#toasts{position:fixed;top:64px;'), 'desktop toasts rest at 64px');
    assert.ok(css.includes("@media (max-width:1199px){ #dyn-island{min-width:240px;height:36px;top:9px} #toasts{top:60px} }"), 'tablet toasts rest at 60px');
    assert.ok(css.includes('#toasts{top:56px}'), 'phone toasts rest at 56px');
    assert.ok(css.includes('@keyframes toastIn{from{opacity:0;transform:translateY(-12px)}'), 'the slide-in still starts 12px above the resting position');
    assert.ok(css.includes('#dyn-island{position:fixed;top:10px;'), 'the island still sits at 10px on desktop');
  });
  test('phone startup no longer prefetches the other video wallpapers', ()=>{
    const js = read('js/app.js');
    assert.ok(js.includes("if(window.matchMedia('(pointer: coarse)').matches) return; /* Repair 19"), 'prefetch returns early on coarse pointers');
    assert.ok(js.includes('Object.values(VIDEO_PRESETS).forEach'), 'desktop prefetch of the other videos still exists');
    assert.ok(js.includes('prefetchVideoWallpapers();'), 'the prefetch still runs when entering the OS');
  });
});
"""
open('tests/test.js', 'w', encoding='utf-8').write(t)
print("appended Repair 19 describe to tests/test.js")
print("Repair 19 patch applied OK (Parts A + B; Part C reverted — motion stays)")
sys.exit(0)
