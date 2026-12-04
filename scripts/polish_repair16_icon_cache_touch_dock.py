#!/usr/bin/env python3
"""Repair 16 (user, 2026-12-04 12:52 IST): the Widgets icon is STILL invisible
and the sidebar dock STILL feels laggy on the user's phone.

Root causes found by checking, not guessing:
1. Icon: the LIVE bytes of icons/win/widgets.png are already white — all 26,948
   opaque pixels are (255,255,255), identical to the local file, and aeroIcon()
   renders it as a plain <img> with no darkening filter. The server is correct.
   What the user and the cloud browser see is the OLD blue icon, still served
   from their browser caches: the worker sends images with
   `public, max-age=31536000, immutable`, so the same filename keeps showing
   the old bytes for up to a year. A hard refresh would fix one browser; the
   durable fix is a NEW FILENAME (widgets-white.png) so every cache — browser
   and edge — must fetch fresh bytes. The old file stays in place, harmless.
2. Dock lag on touch: the spotlight + magnification are hover-only effects.
   On a phone there is no hover, so they only cost per-frame layout + style
   writes during touch. Repair 16 skips both listeners entirely on coarse
   pointers, and drops the dock panel/handle blur 12px -> 8px on coarse
   pointers (the dock blur over a live/video wallpaper is the heaviest
   compositing cost on a phone GPU). Desktop (fine pointer) is unchanged.
"""
import hashlib, shutil, sys

def rep(path, old, new, count=1):
    s = open(path, encoding='utf-8').read()
    n = s.count(old)
    assert n == count, f"{path}: expected {count}x {old[:70]!r}, found {n}x"
    open(path, 'w', encoding='utf-8').write(s.replace(old, new, count))
    print(f"patched {path}: {old[:60]!r} -> ...")

# 1. New icon filename (same white bytes) — the cache-buster.
shutil.copy('public/icons/win/widgets.png', 'public/icons/win/widgets-white.png')
ha = hashlib.sha256(open('public/icons/win/widgets.png','rb').read()).hexdigest()
hb = hashlib.sha256(open('public/icons/win/widgets-white.png','rb').read()).hexdigest()
assert ha == hb, "new icon file differs from the recolored icon"
print("copied widgets.png -> widgets-white.png (identical bytes)")

# 2. js/app.js — mapping + coarse-pointer guards.
rep('js/app.js',
    "widgets:'icons/win/widgets.png'",
    "widgets:'icons/win/widgets-white.png'")
rep('js/app.js',
    "    const panel=document.getElementById('side-dock-panel');\n    if(panel){ let spotCX=0, spotCY=0, spotPending=false;",
    "    const panel=document.getElementById('side-dock-panel');\n    const coarsePointer=window.matchMedia('(pointer: coarse)').matches; /* Repair 16: on touch devices there is no hover, so the dock's hover-only effects (cursor spotlight, icon magnification) only cost frames — skip them entirely. The dock still opens on tap and rows still open on tap. */\n    if(panel && !coarsePointer){ let spotCX=0, spotCY=0, spotPending=false;")
rep('js/app.js',
    "    let magY=0, magPending=false;\n    dock.addEventListener('mousemove'",
    "    if(!coarsePointer){ let magY=0, magPending=false;\n    dock.addEventListener('mousemove'")
rep('js/app.js',
    "    }); }); /* Repair 15: magnification throttled to one layout pass per frame */",
    "    }); }); } /* Repair 15: magnification throttled to one layout pass per frame; Repair 16: skipped entirely on coarse pointers (touch has no hover) */")

# 3. css/styles.css — dock blur 12px -> 8px on coarse pointers only.
css = open('css/styles.css', encoding='utf-8').read()
assert '@media (pointer: coarse){\n  #side-dock-panel,#side-dock-handle{backdrop-filter:blur(8px)' not in css
css += """
/* Repair 16 — coarse pointers (touch): the dock's glass blur is the heaviest
   compositing cost on a phone over a live/video wallpaper, so drop it further
   for the dock only (12px -> 8px). Desktop blur is unchanged. */
@media (pointer: coarse){
  #side-dock-panel,#side-dock-handle{backdrop-filter:blur(8px) saturate(1.2);-webkit-backdrop-filter:blur(8px) saturate(1.2)}
}
"""
open('css/styles.css', 'w', encoding='utf-8').write(css)
print("appended Repair 16 coarse-pointer dock blur block to css/styles.css")

# 4. tests/test.js — point the icon test at the new filename; assert the old
#    mapping is gone; add the Repair 16 describe.
rep('tests/test.js',
    "    const p = 'public/icons/win/widgets.png';",
    "    const p = 'public/icons/win/widgets-white.png';")
rep('tests/test.js',
    "    assert.ok(fs.existsSync(p), 'public/icons/win/widgets.png exists');",
    "    assert.ok(fs.existsSync(p), 'public/icons/win/widgets-white.png exists');")
rep('tests/test.js',
    "    assert.ok(js.includes(\"widgets:'icons/win/widgets.png'\"), 'the taskbar Widgets button still maps to icons/win/widgets.png');",
    "    assert.ok(js.includes(\"widgets:'icons/win/widgets-white.png'\"), 'the taskbar Widgets button maps to the new widgets-white.png filename');\n    assert.ok(!js.includes(\"widgets:'icons/win/widgets.png'\"), 'the mapping no longer points at the old widgets.png filename — the rename busts the 1-year immutable cache');")
t = open('tests/test.js', encoding='utf-8').read()
assert "describe('Repair round 16" not in t
t += """
describe('Repair round 16 (user, 2026-12-04 12:52 IST): widgets icon still invisible (stale cache), dock still laggy on touch', ()=>{
  test('widgets icon lives under a new filename so no cache can serve the old blue icon', ()=>{
    const fs = require('fs');
    const js = read('js/app.js');
    assert.ok(fs.existsSync('public/icons/win/widgets-white.png'), 'public/icons/win/widgets-white.png exists');
    assert.ok(js.includes("widgets:'icons/win/widgets-white.png'"), 'the taskbar Widgets button maps to the new filename');
    assert.ok(!js.includes("widgets:'icons/win/widgets.png'"), 'nothing maps to the old widgets.png filename any more');
    const a = fs.readFileSync('public/icons/win/widgets.png');
    const b = fs.readFileSync('public/icons/win/widgets-white.png');
    assert.ok(a.equals(b), 'the new file carries the same white pixels as the recolored icon');
  });
  test('dock spotlight and magnification are skipped entirely on coarse pointers', ()=>{
    const js = read('js/app.js');
    assert.ok(js.includes("window.matchMedia('(pointer: coarse)')"), 'the dock checks for a coarse pointer');
    assert.ok(js.includes('if(panel && !coarsePointer)'), 'the spotlight is not attached on coarse pointers');
    assert.ok(js.includes('if(!coarsePointer){ let magY=0'), 'the magnification is not attached on coarse pointers');
    // Desktop behaviour is unchanged: the handlers and their rAF throttling are still there.
    assert.ok(js.includes("panel.addEventListener('pointermove'"), 'the spotlight handler still exists for fine pointers');
    assert.ok(js.includes("dock.addEventListener('mousemove'"), 'the magnification handler still exists for fine pointers');
  });
  test('dock glass blur drops further on coarse pointers only', ()=>{
    const css = read('css/styles.css');
    assert.ok(css.includes('@media (pointer: coarse){'), 'a coarse-pointer media query exists');
    const mq = css.split('@media (pointer: coarse){')[1];
    assert.ok(mq.includes('#side-dock-panel,#side-dock-handle{backdrop-filter:blur(8px)'), 'the dock panel and handle drop to blur(8px) on touch');
    assert.ok(css.includes('#side-dock-panel{position:relative;width:332px;'), 'the desktop dock panel rule is still there');
  });
});
"""
open('tests/test.js', 'w', encoding='utf-8').write(t)
print("appended Repair 16 describe to tests/test.js")

# 5. Attribution — new filename + why it was renamed.
rep('public/icons/ATTRIBUTION.md',
    "`win/widgets.png`",
    "`win/widgets-white.png`")
rep('public/icons/ATTRIBUTION.md',
    "set to #FFFFFF, alpha channel unchanged. |",
    "set to #FFFFFF, alpha channel unchanged. Renamed to widgets-white.png in Repair 16 (2026-12-04): the old filename was served with a 1-year immutable cache, so browsers kept showing the blue icon; the new filename forces a fresh fetch. |")

print("Repair 16 patch applied OK")
sys.exit(0)
