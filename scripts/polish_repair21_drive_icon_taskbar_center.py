#!/usr/bin/env python3
"""Repair 21 (2026-12-04): two user-reported fixes, both measured, both small.
1. Sidebar drive icon renders GIANT: the Repair 20 sidebar's expanded This PC
   renders the drive child as <img src="icons/win/drive.png"> inside .sb-ico,
   but CSS only sized .sb-ico svg (16px) — never .sb-ico img. drive.png is
   512x512 natural, so it filled the whole sidebar (user screenshot
   image-e27ab28f.png). Fix: size .sb-ico img to 16px like the svg.
   (.pv-ico img 28px and .fe-drive-ico img 40/44px were already constrained.)
2. Taskbar Y-centring on the phone: the user's screenshot (image-63c51c8d.png,
   425x71) measured the logo/search/grid ~4px BELOW the bar centre
   (bar centre y42, content y45.5-47). Cause: the phone bar height is
   calc(54px + safe-area-inset-bottom) and the icons centre on the FULL height
   including the bottom gesture strip, while the eye judges the visible 54px.
   Fix: bottom padding = the safe-area inset, box-sizing border-box, so the
   content box is the visible 54px (desktop: inset is 0, no change).
"""
import subprocess, sys

def patch(path, old, new, must=1):
    with open(path) as f:
        s = f.read()
    n = s.count(old)
    assert n == must, f"{path}: expected {must} occurrence(s) of {old[:60]!r}, found {n}"
    with open(path, "w") as f:
        f.write(s.replace(old, new, 1))
    print(f"patched {path}: {old[:50]!r} -> {new[:50]!r}")

# 1. Sidebar drive icon: size .sb-ico img like .sb-ico svg (16px).
patch("css/styles.css",
      ".file-layout .sidebar .sb-ico svg{width:16px;height:16px}",
      ".file-layout .sidebar .sb-ico svg{width:16px;height:16px}\n.file-layout .sidebar .sb-ico img{width:16px;height:16px;object-fit:contain}")

# 2. Taskbar: bottom padding = safe-area inset, border-box, so icons centre
#    in the visible bar (54px phone / 60px desktop), not in 54px + gesture strip.
patch("css/styles.css",
      "padding:0 12px;z-index:60",
      "padding:0 12px env(safe-area-inset-bottom, 0px);box-sizing:border-box;z-index:60")

# 3. Tests.
TESTS = """
  // ------------------------------------------------ Repair round 21 (2026-12-04)
  describe('Repair round 21: sidebar drive icon size + phone taskbar Y-centring', ()=>{
    const js = read('js/app.js');
    const css = read('css/styles.css');
    test('sidebar drive icon is sized like the other sidebar icons (no giant image)', ()=>{
      assert.ok(css.includes('.file-layout .sidebar .sb-ico img{width:16px;height:16px;object-fit:contain}'), 'the sidebar drive <img> is constrained to 16px, like the svg icons');
      assert.ok(css.includes('.file-layout .sidebar .sb-ico svg{width:16px;height:16px}'), 'the sidebar svg icons are still 16px');
      assert.ok(js.includes('<span class="sb-ico"><img src="icons/win/drive.png"'), 'the sidebar This PC child still renders the drive image (now sized)');
      assert.ok(css.includes('.pv-ico img{width:28px;height:28px;object-fit:contain}'), 'the preview drive icon stays 28px');
      assert.ok(css.includes('.fe-drive-ico img{width:40px;height:40px;object-fit:contain}'), 'the This PC drive-card icon stays 40px');
    });
    test('taskbar icons centre in the visible bar, not in the safe-area strip', ()=>{
      const m = css.match(/#taskbar\\{[^}]*\\}/);
      assert.ok(m, 'the #taskbar rule exists');
      assert.ok(m[0].includes('padding:0 12px env(safe-area-inset-bottom, 0px)'), 'the bottom padding is the safe-area inset');
      assert.ok(m[0].includes('box-sizing:border-box'), 'the padding sits inside the declared height, so the content box is the visible bar');
      assert.ok(m[0].includes('height:calc(60px + env(safe-area-inset-bottom, 0px))'), 'the bar still reaches the screen edge (60px + inset)');
      assert.ok(css.includes("#taskbar{height:calc(54px + env(safe-area-inset-bottom, 0px))"), 'the phone bar is still 54px + inset');
      assert.ok(css.includes('#taskbar-left{display:flex;align-items:center;'), 'the left column still centres its items');
      assert.ok(css.includes('#taskbar-apps{display:flex;gap:4px;align-items:center;'), 'the centre column still centres its items');
      assert.ok(css.includes('#taskbar-right{display:flex;align-items:center;'), 'the right column still centres its items');
    });
  });
"""

with open("tests/test.js") as f:
    t = f.read()
assert t.rstrip().endswith("});"), "tests/test.js does not end with the top-level describe close"
t = t.rstrip()
assert t.endswith("});")
t = t[: t.rfind("});")] + TESTS + "\n});\n"
with open("tests/test.js", "w") as f:
    f.write(t)
print("appended Repair 21 tests")

for cmd in (["node", "--check", "js/app.js"],
            ["node", "--check", "scripts/kv-worker.js"],
            ["node", "--check", "tests/test.js"]):
    subprocess.run(cmd, check=True)
print("node --check OK (Node 24)")
subprocess.run(["node", "--test", "tests/test.js"], check=True)
print("node --test OK (Node 24)")
for cmd in (["/home/hatch/workspace/tools/node20/bin/node", "--check", "js/app.js"],
            ["/home/hatch/workspace/tools/node20/bin/node", "--check", "scripts/kv-worker.js"],
            ["/home/hatch/workspace/tools/node20/bin/node", "--check", "tests/test.js"]):
    subprocess.run(cmd, check=True)
print("node --check OK (Node 20)")
subprocess.run(["/home/hatch/workspace/tools/node20/bin/node", "--test", "tests/test.js"], check=True)
print("node --test OK (Node 20)")
