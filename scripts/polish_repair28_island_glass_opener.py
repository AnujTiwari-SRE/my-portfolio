#!/usr/bin/env python3
"""Repair 28 (2026-12-04): Dynamic Island restyle + dock opener full UI
refactoring (user, 2026-12-04 15:51 + 15:53 + 15:55 IST, screenshot
image-4adc67e7.png of the collapsed dock handle).
The user corrected my first reading: the "dynamic ui" is the DYNAMIC
ISLAND, not the dock. So:
(a) Dynamic Island — its colour/background did not match ours, it was just
from the demo (solid black #000). Now it is OUR translucent glass:
rgba(35,38,51,.72) with blur(24px) saturate(1.4), so the wallpaper shows
through, plus a cyan-tinted glow shadow so it reads as ours and stands out
a bit more. Its child components get a little more padding: the pill
0 8px 0 14px -> 0 10px 0 16px, the body 4px 18px 16px -> 6px 20px 20px.
The body padding grows 6px in total, so every pane height in ISL_ACT grows
6px too (music 190->196, timer/sys 170->176, chg 120->126, notif 150->156,
search 300->306) so nothing clips. The play button's hover turns cyan.
The conic gradient border, art disc, progress bar, dots and the demo's
expand animation (26px -> 32px radius) are unchanged.
(b) Dock opener (the collapsed handle/tab in the screenshot) — full UI
refactoring, and ONLY the opener: the rest of the sidebar dock (panel,
rows, search, behaviour) does not change. The handle becomes a modern
translucent glass capsule in our colours: background .78 -> .55, width
32px -> 36px and gap 10px -> 12px so the vertical label and chevron have
proper padding, a 1px gradient border in our cyan->violet (via a ::before
with the same mask technique the panel uses) replacing the plain white
border, the chevron + label in our cyan #22d3ee (they use currentColor /
inherit, so one colour change does both), the chevron a touch bigger
(10x14 -> 12x16), the label a touch larger (11.5px -> 12px, tracking
.14em -> .16em), and the collapsed breathe glow gains a violet halo so it
reads as our gradient, not just cyan. Behaviour is untouched (pin, open/
close, breathe/nudge animations, menu-open hiding).
Tests intentionally updated: the island "black pill" assertion now expects
the glass background; the music pane height 190 -> 196; the three handle
size assertions 32px -> 36px; the handle gradient-border assertion now
expects the new cyan->violet border instead of asserting its absence.
A runtime check (scripts/check_repair28_runtime.js) proves the new values
from the real files.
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

# (a) Island: solid black -> OUR translucent glass + cyan glow shadow.
patch("css/styles.css",
      "background:#000;border-radius:26px;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.5);cursor:pointer;user-select:none;",
      "background:rgba(35,38,51,.72);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);border-radius:26px;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.5),0 0 24px rgba(34,211,238,.18);cursor:pointer;user-select:none;")
# (a) Island children: a little more padding on the pill and the body.
patch("css/styles.css",
      "#dyn-island .di-pill{position:absolute;left:0;right:0;top:0;height:40px;display:flex;align-items:center;gap:10px;padding:0 8px 0 14px}",
      "#dyn-island .di-pill{position:absolute;left:0;right:0;top:0;height:40px;display:flex;align-items:center;gap:10px;padding:0 10px 0 16px}")
patch("css/styles.css",
      "#dyn-island .di-body{position:absolute;left:0;right:0;top:40px;padding:4px 18px 16px;opacity:0;pointer-events:none;transition:opacity .25s}",
      "#dyn-island .di-body{position:absolute;left:0;right:0;top:40px;padding:6px 20px 20px;opacity:0;pointer-events:none;transition:opacity .25s}")
# (a) Island play button hover turns cyan (our colour).
patch("css/styles.css",
      "#dyn-island #di-play:hover{background:rgba(255,255,255,.26)}",
      "#dyn-island #di-play:hover{background:rgba(34,211,238,.35)}")
# (a) Pane heights +6px each to fit the extra body padding.
patch("js/app.js",
      "  music:{i:'\\u266a', t:()=>'Music', s:()=>'', r:()=>'', h:190},",
      "  music:{i:'\\u266a', t:()=>'Music', s:()=>'', r:()=>'', h:196},")
patch("js/app.js",
      "  timer:{i:'\\u23f1', t:()=>'Focus timer', s:()=>ISL_TIMER.run?'Running':'Ready', r:()=>islFmtTime(ISL_TIMER.left), h:170},",
      "  timer:{i:'\\u23f1', t:()=>'Focus timer', s:()=>ISL_TIMER.run?'Running':'Ready', r:()=>islFmtTime(ISL_TIMER.left), h:176},")
patch("js/app.js",
      "  sys:{i:'\\u25c9', t:()=>'System', s:()=>'Main thread \\u00b7 heap \\u00b7 latency', r:()=>'', h:170},",
      "  sys:{i:'\\u25c9', t:()=>'System', s:()=>'Main thread \\u00b7 heap \\u00b7 latency', r:()=>'', h:176},")
patch("js/app.js",
      "  chg:{i:'\\u26a1', t:()=>'Charging', s:()=>ISL_BATT.charging?'Power connected':'On battery', r:()=>ISL_BATT.level==null?'\\u2014':Math.round(ISL_BATT.level*100)+'%', h:120},",
      "  chg:{i:'\\u26a1', t:()=>'Charging', s:()=>ISL_BATT.charging?'Power connected':'On battery', r:()=>ISL_BATT.level==null?'\\u2014':Math.round(ISL_BATT.level*100)+'%', h:126},")
patch("js/app.js",
      "  notif:{i:'\\u2709', t:()=>'New notification', s:()=>NOTIFS.length?(NOTIF_APP[NOTIFS[0].category]||'Ciago OS'):'No notifications', r:()=>NOTIFS.length?'1':'', h:150},",
      "  notif:{i:'\\u2709', t:()=>'New notification', s:()=>NOTIFS.length?(NOTIF_APP[NOTIFS[0].category]||'Ciago OS'):'No notifications', r:()=>NOTIFS.length?'1':'', h:156},")
patch("js/app.js",
      "  search:{i:'\\u2315', t:()=>'Search', s:()=>'Apps, files, commands', r:()=>'', h:300}",
      "  search:{i:'\\u2315', t:()=>'Search', s:()=>'Apps, files, commands', r:()=>'', h:306}")

# (b) Dock opener: full UI refactoring (handle only — the panel is untouched).
patch("css/styles.css",
      "#side-dock-handle{position:absolute;left:calc(100% + 8px);top:50%;transform:translateY(-50%);width:32px;height:132px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;border:0;cursor:pointer;color:rgba(255,255,255,.75);background:rgba(35,38,51,.78);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);border:1px solid rgba(255,255,255,.14);border-radius:14px;box-shadow:0 10px 24px -8px rgba(0,0,0,.7);font:inherit;transition:background .2s,color .2s,box-shadow .4s;z-index:2}",
      "#side-dock-handle{position:absolute;left:calc(100% + 8px);top:50%;transform:translateY(-50%);width:36px;height:132px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;border:0;cursor:pointer;color:#22d3ee;background:rgba(35,38,51,.55);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);border-radius:16px;box-shadow:0 10px 24px -8px rgba(0,0,0,.7),0 0 18px rgba(34,211,238,.22);font:inherit;transition:background .2s,color .2s,box-shadow .4s;z-index:2}\n#side-dock-handle::before{content:'';position:absolute;inset:0;border-radius:inherit;padding:1px;pointer-events:none;background:linear-gradient(160deg,rgba(34,211,238,.9),rgba(255,255,255,.12) 40%,rgba(139,92,246,.9));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)}")
patch("css/styles.css",
      "#side-dock-handle:hover{color:#fff;background:rgba(34,211,238,.24)}",
      "#side-dock-handle:hover{color:#fff;background:rgba(34,211,238,.28)}")
patch("css/styles.css",
      "#side-dock-handle svg{width:10px;height:14px;transition:transform .5s cubic-bezier(.22,1,.36,1)}",
      "#side-dock-handle svg{width:12px;height:16px;transition:transform .5s cubic-bezier(.22,1,.36,1)}")
patch("css/styles.css",
      ".sd-tab-lbl{writing-mode:vertical-rl;font-size:11.5px;font-weight:500;letter-spacing:.14em;white-space:nowrap}",
      ".sd-tab-lbl{writing-mode:vertical-rl;font-size:12px;font-weight:600;letter-spacing:.16em;white-space:nowrap}")
patch("css/styles.css",
      "@keyframes sd-breathe{50%{box-shadow:0 0 0 1px rgba(34,211,238,.75),0 0 30px 2px rgba(34,211,238,.75)}}",
      "@keyframes sd-breathe{50%{box-shadow:0 0 0 1px rgba(34,211,238,.75),0 0 30px 2px rgba(34,211,238,.6),0 0 44px 4px rgba(139,92,246,.35)}}")
patch("css/styles.css",
      "#side-dock:not(.open) #side-dock-handle{animation:sd-breathe 2.8s ease-in-out infinite;color:#fff}",
      "#side-dock:not(.open) #side-dock-handle{animation:sd-breathe 2.8s ease-in-out infinite;color:#22d3ee}")

# Tests intentionally updated for the new behaviour (user instruction).
with open("tests/test.js") as f:
    t = f.read()
t = t.replace(
    "assert.ok(css.includes('background:#000;border-radius:26px'), 'the island is a black pill like the iPhone island (Repair 27: the closed radius is the demo\\'s 26px, so the expand animation grows as a rounded rectangle instead of a giant oval — a 26px radius on the 40px pill still renders as a pill)');",
    "assert.ok(css.includes('background:rgba(35,38,51,.72);backdrop-filter:blur(24px) saturate(1.4);'), 'the island is OUR translucent glass now, not the demo\\'s solid black (Repair 28: the user said the island colour/background did not match ours)');", 1)
t = t.replace(
    "assert.ok(js.includes(\"music:{i:'\\\\u266a', t:()=>'Music', s:()=>'', r:()=>'', h:190},\"), 'music has i/t/s/r/h like every other activity');",
    "assert.ok(js.includes(\"music:{i:'\\\\u266a', t:()=>'Music', s:()=>'', r:()=>'', h:196},\"), 'music has i/t/s/r/h like every other activity (Repair 28: pane heights grew 6px for the extra body padding)');", 1)
t = t.replace("width:32px;height:132px", "width:36px;height:132px")
t = t.replace(
    "assert.ok(!css.includes('linear-gradient(rgba(35,38,51,.78),rgba(35,38,51,.78)) padding-box'), 'no gradient-border fill any more — the handle is a minimal glass pill');",
    "assert.ok(css.includes(\"#side-dock-handle::before{content:'';position:absolute;inset:0;border-radius:inherit;padding:1px;pointer-events:none;background:linear-gradient(160deg,rgba(34,211,238,.9),rgba(255,255,255,.12) 40%,rgba(139,92,246,.9));\"), 'the opener has a 1px gradient border in our cyan->violet (Repair 28: full UI refactoring of the dock opener)');", 1)
with open("tests/test.js", "w") as f:
    f.write(t)
print("updated Repair 28 tests")

TESTS = """
  // ------------------------------------------------ Repair round 28 (2026-12-04)
  describe('Repair round 28: island in our translucent glass + dock opener refactored', ()=>{
    const js = read('js/app.js');
    const css = read('css/styles.css');
    test('the island is our translucent glass, not the demo solid black', ()=>{
      assert.ok(css.includes('background:rgba(35,38,51,.72);backdrop-filter:blur(24px) saturate(1.4);'), 'the island glass is our #232633 at 72% with blur, so the wallpaper shows through');
      assert.ok(!css.includes('background:#000;border-radius:26px'), 'the solid black island background is gone');
      assert.ok(css.includes('box-shadow:0 8px 24px rgba(0,0,0,.5),0 0 24px rgba(34,211,238,.18)'), 'the island carries a cyan glow so it stands out');
      assert.ok(css.includes('#dyn-island #di-play:hover{background:rgba(34,211,238,.35)}'), 'the play button hovers cyan');
      assert.ok(css.includes('border-radius:26px'), 'the demo-copy expand radius from Repair 27 is still there');
    });
    test('the island children have a little more padding, and the panes grew to fit', ()=>{
      assert.ok(css.includes('#dyn-island .di-pill{position:absolute;left:0;right:0;top:0;height:40px;display:flex;align-items:center;gap:10px;padding:0 10px 0 16px}'), 'the pill has a little more side padding');
      assert.ok(css.includes('#dyn-island .di-body{position:absolute;left:0;right:0;top:40px;padding:6px 20px 20px;'), 'the body has a little more padding');
      assert.ok(js.includes('h:196'), 'music pane grew 6px');
      assert.ok(js.includes('h:176'), 'timer/sys panes grew 6px');
      assert.ok(js.includes('h:126'), 'charging pane grew 6px');
      assert.ok(js.includes('h:156'), 'notification pane grew 6px');
      assert.ok(js.includes('h:306'), 'search pane grew 6px');
    });
    test('the dock opener is refactored — translucent, gradient border, cyan, roomier', ()=>{
      assert.ok(css.includes('#side-dock-handle{position:absolute;left:calc(100% + 8px);top:50%;transform:translateY(-50%);width:36px;height:132px;'), 'the opener is 36px wide now, so the label and chevron have proper padding');
      assert.ok(css.includes('color:#22d3ee;background:rgba(35,38,51,.55);'), 'the opener is translucent glass with the chevron and label in our cyan');
      assert.ok(css.includes('background:linear-gradient(160deg,rgba(34,211,238,.9),rgba(255,255,255,.12) 40%,rgba(139,92,246,.9));'), 'the opener border is our cyan->violet gradient');
      assert.ok(css.includes('@keyframes sd-breathe{50%{box-shadow:0 0 0 1px rgba(34,211,238,.75),0 0 30px 2px rgba(34,211,238,.6),0 0 44px 4px rgba(139,92,246,.35)}}'), 'the collapsed glow is our gradient, cyan + violet');
      assert.ok(css.includes('#side-dock-panel{position:relative;width:332px;'), 'the dock panel itself is untouched (only the opener changed)');
      assert.ok(css.includes('.sd-item{position:relative;background:transparent;border:0;padding:9px 12px 9px 10px;'), 'the dock rows are untouched');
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
print("appended Repair 28 tests")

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
