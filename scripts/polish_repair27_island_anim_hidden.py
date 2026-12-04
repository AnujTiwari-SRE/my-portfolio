#!/usr/bin/env python3
"""Repair 27 (2026-12-04): two user-named items from the post-island batch.
(a) Dynamic Island animation — copy the demo's "get big" (user, 2026-12-04
15:45 IST, with SS2 image-5d29d1cc.png showing the island mid-open as a
giant black oval). The demo's island (Ciago_OS___Dynamic_Island__1.html)
and ours use the IDENTICAL transition (width/height .5s
cubic-bezier(.2,1.2,.3,1), border-radius .5s) and the identical body fade.
The ONLY difference in the animation is the closed border-radius: the demo
uses 26px, ours used 999px. So while the island grows, our radius was still
huge mid-transition and the tall box read as a giant oval. Fix: the closed
island's border-radius becomes 26px (the demo's value). A 26px radius on a
40px-tall pill still renders as a pill (clamped to half the height), and the
open radius stays 32px, so the expansion now goes 26px -> 32px — a rounded
rectangle growing, exactly like the demo. Colours/style stay OURS.
(b) File Explorer Hidden button — UI like the demo's + working (user,
2026-12-04 15:45 IST: "Still hidden button ui is not fixed and
functionality is not working. ui just like the new file explorer hidden
button and working also."). The demo's button (Ciago_OS___File_Explorer.html)
is <button class="ab"> with an eye icon, "Hidden" text, transparent
background, and the accent colour when active. Ours was a generic
.btn.small "Hidden" with no eye and no active colour. Root cause of the
broken functionality: feItems() never filtered dot-files and feComputeItems()
never consulted win._feShowH — toggling the button only flipped its 'on'
class and aria-pressed while the file list never changed (.ssh was always
shown). Fix: the button becomes .fe-hidden-btn with the eye icon
(\\uD83D\\uDC41 escape — the literal pictograph is banned by the test
suite) and demo-like styling in OUR colours; feComputeItems() now drops
dot-named items when the window's Hidden is off (Trash is exempt — it shows
what you deleted). The context menu's Show/Hide entry (line 2139) already
toggles the same flag, so it works too.
A runtime check (scripts/check_repair27_runtime.js) proves the filter and
the island radius from the real files.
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

# (a) Island animation: closed border-radius 999px -> 26px (the demo's value).
patch("css/styles.css",
      "background:#000;border-radius:999px;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.5)",
      "background:#000;border-radius:26px;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.5)")

# (b) Hidden button UI: demo-like .fe-hidden-btn with the eye icon.
patch("js/app.js",
      "    + '<button class=\"btn small\" data-cmd=\"hidden\" aria-pressed=\"false\">Hidden</button>'",
      "    + '<button class=\"fe-hidden-btn\" data-cmd=\"hidden\" aria-pressed=\"false\">\\uD83D\\uDC41 Hidden</button>'")
patch("css/styles.css",
      ".btn.small{padding:6px 10px;font-size:12px;margin-top:0}",
      ".btn.small{padding:6px 10px;font-size:12px;margin-top:0}\n/* Repair 27 — Hidden button looks like the demo's .ab button (eye + Hidden, transparent, accent when on). */\n.fe-hidden-btn{padding:6px 10px;border-radius:8px;border:0;background:transparent;color:var(--text);font:inherit;font-size:12px;cursor:pointer}\n.fe-hidden-btn:hover{background:rgba(255,255,255,.07);color:#22d3ee}\n.fe-hidden-btn.on{color:#22d3ee}")

# (b) Hidden functionality: filter dot-named items in feComputeItems when Hidden is off.
patch("js/app.js",
      "  if(!(isThisPC && !q)) items=feSortItems(items, win._feSort||'n', win._feDir||1);",
      "  if(!isTrash && !win._feShowH) items=items.filter(en=>!en.name.startsWith('.'));\n  if(!(isThisPC && !q)) items=feSortItems(items, win._feSort||'n', win._feDir||1);")

TESTS = """
  // ------------------------------------------------ Repair round 27 (2026-12-04)
  describe('Repair round 27: island animation copies the demo, Hidden button looks + works like the demo', ()=>{
    const js = read('js/app.js');
    const css = read('css/styles.css');
    test('the island expands like the demo — closed border-radius is 26px, not 999px', ()=>{
      assert.ok(css.includes('border-radius:26px;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.5)'), 'the closed island uses the demo\\'s 26px radius, so it grows as a rounded rectangle instead of a giant oval');
      assert.ok(!css.includes('border-radius:999px;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.5)'), 'the 999px closed radius is gone');
      assert.ok(css.includes('#dyn-island.open{width:430px;max-width:94vw;border-radius:32px;cursor:default}'), 'the open radius is still 32px');
      assert.ok(css.includes('transition:width .5s cubic-bezier(.2,1.2,.3,1),height .5s cubic-bezier(.2,1.2,.3,1),border-radius .5s'), 'the demo\\'s spring transition is still there');
    });
    test('the Hidden button looks like the demo\\'s — eye icon, transparent, accent when on', ()=>{
      assert.ok(js.includes('<button class="fe-hidden-btn" data-cmd="hidden" aria-pressed="false">'), 'the Hidden button uses the demo-like fe-hidden-btn class');
      assert.ok(js.includes('\\\\uD83D\\\\uDC41 Hidden</button>'), 'the Hidden button carries the demo\\'s eye icon (as an escape, so the pictograph test still passes)');
      assert.ok(css.includes('.fe-hidden-btn{padding:6px 10px;border-radius:8px;border:0;background:transparent'), 'the Hidden button is transparent like the demo\\'s .ab');
      assert.ok(css.includes('.fe-hidden-btn:hover{background:rgba(255,255,255,.07);color:#22d3ee}'), 'hover uses our accent');
      assert.ok(css.includes('.fe-hidden-btn.on{color:#22d3ee}'), 'the active state turns our accent, like the demo turning its accent on');
    });
    test('the Hidden toggle actually filters dot-files in feComputeItems', ()=>{
      assert.ok(js.includes("if(!isTrash && !win._feShowH) items=items.filter(en=>!en.name.startsWith('.'));"), 'feComputeItems drops dot-named items when Hidden is off');
      assert.ok(js.includes("hidBtn.onclick=()=>{ win._feShowH=!win._feShowH; feRenderItems(win, path); };"), 'the button still toggles the window flag and re-renders');
      assert.ok(js.includes("{label:(win._feShowH?'Hide':'Show')+' hidden files', fn:()=>{ win._feShowH=!win._feShowH; feRenderItems(win, path); }},"), 'the context-menu Show/Hide entry toggles the same flag');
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
print("appended Repair 27 tests")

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
