#!/usr/bin/env python3
"""Repair 23 (2026-12-04): Files window scrollbars (user screenshots
image-1499a0aa / image-a4d0abdc / image-f18a94f5, 2026-12-04 14:43 IST).
User requirements: (a) NO scrollbar on the whole Files window; (b) the
sidebar scrolls internally but with NO visible scrollbar; (c) ONLY the files
area scrolls, and its scrollbar appears only when there are enough files.
Root cause: .win-body{overflow:auto} + .file-layout{height:100%} + the
sidebar having NO overflow rule of its own — when the sidebar's content
(Quick Access + expanded This PC + Places) is taller than the window, it
overflows the layout and the window body shows the scrollbar (visible in SS3
even with an empty folder — that scrollbar is the window body's, not the
files area's; .fe-content was already overflow:auto).
Fix, all scoped to Files so no other window changes:
  #win-files .win-body{overflow:hidden}  (window never scrolls)
  .file-layout{overflow:hidden}          (layout clipped to the window)
  .file-layout .sidebar{overflow-y:auto;scrollbar-width:none}
  .file-layout .sidebar::-webkit-scrollbar{display:none}
  (sidebar scrolls internally, scrollbar invisible in Firefox + Chromium)
  .fe-content keeps overflow:auto (files area scrolls, scrollbar only on
  overflow); .file-preview keeps overflow:auto (its own scroll).
"""
import subprocess

def patch(path, old, new, must=1):
    with open(path) as f:
        s = f.read()
    n = s.count(old)
    assert n == must, f"{path}: expected {must} occurrence(s) of {old[:60]!r}, found {n}"
    with open(path, "w") as f:
        f.write(s.replace(old, new, 1))
    print(f"patched {path}: {old[:50]!r}")

patch("css/styles.css",
      ".file-layout{display:flex;gap:0;height:100%}",
      ".file-layout{display:flex;gap:0;height:100%;overflow:hidden}")
patch("css/styles.css",
      ".file-layout .sidebar{width:230px}",
      ".file-layout .sidebar{width:230px;overflow-y:auto;scrollbar-width:none}\n.file-layout .sidebar::-webkit-scrollbar{display:none}\n#win-files .win-body{overflow:hidden}")

TESTS = """
  // ------------------------------------------------ Repair round 23 (2026-12-04)
  describe('Repair round 23: Files window scrollbars — no window scrollbar, sidebar scrolls invisibly, only files scroll', ()=>{
    const css = read('css/styles.css');
    test('the Files window itself never scrolls', ()=>{
      assert.ok(css.includes('#win-files .win-body{overflow:hidden}'), 'the Files window body is overflow hidden');
      assert.ok(css.includes('.file-layout{display:flex;gap:0;height:100%;overflow:hidden}'), 'the Files layout is clipped to the window');
      assert.ok(css.includes('.win-body{flex:1;overflow:auto;'), 'other windows keep the generic scrolling window body');
    });
    test('the sidebar scrolls internally with no visible scrollbar', ()=>{
      assert.ok(css.includes('.file-layout .sidebar{width:230px;overflow-y:auto;scrollbar-width:none}'), 'the sidebar scrolls vertically and hides its scrollbar in Firefox');
      assert.ok(css.includes('.file-layout .sidebar::-webkit-scrollbar{display:none}'), 'the sidebar scrollbar is hidden in Chromium/Safari');
    });
    test('only the files area (and the preview pane) scroll, and only on overflow', ()=>{
      assert.ok(css.includes('.fe-content{flex:1;min-height:0;overflow:auto}'), 'the files area scrolls with overflow auto — scrollbar only when files overflow');
      assert.ok(css.includes('.file-preview{width:300px;'), 'the preview pane is still 300px');
      assert.ok(css.includes('overflow:auto;display:flex;flex-direction:column;gap:12px}'), 'the preview pane still scrolls on its own');
      assert.ok(css.includes('.file-main{display:flex;flex-direction:column;overflow:hidden}'), 'the file main column never scrolls as a whole');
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
print("appended Repair 23 tests")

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
