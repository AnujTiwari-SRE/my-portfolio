#!/usr/bin/env python3
"""Repair 26 (2026-12-04): the expanded Dynamic Island is a big black EMPTY
box (user screenshot image-cabfd9ce.png, 2026-12-04 15:18 IST).
Root cause: paintIsland() fills the right-value #di-r with
ISL_ACT[ISL_CUR].r() on EVERY call, but the music activity in ISL_ACT had
NO r property (every other activity — timer, sys, chg, notif, search —
defines one). So paintIsland() threw a TypeError at that line on every call
with ISL_CUR='music' (the default), BEFORE it reached islPaintPane() — no
pane ever got the 'on' class and the dots were never built, while the island
still opened (height + 'open' are set before the throw), leaving an empty
black box. The pill looked normal only because its text is static HTML.
The static tests + node --check never caught it (they never run the code).
Fix: give the music activity an r property returning '' (consistent with
sys and search, which already return ''). Also guard the rv line so a
missing r can never crash paintIsland again.
A runtime check (scripts/check_repair26_runtime.js) extracts the ISL_ACT
literal from js/app.js and calls t()/s()/r() on EVERY activity, proving the
crash is gone — this is the check that must have existed for Repair 24.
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

patch("js/app.js",
      "  music:{i:'\\u266a', t:()=>'Music', h:190},",
      "  music:{i:'\\u266a', t:()=>'Music', s:()=>'', r:()=>'', h:190},")
patch("js/app.js",
      "  const rv=document.getElementById('di-r'); if(rv) rv.textContent=ISL_ACT[ISL_CUR].r();",
      "  const rv=document.getElementById('di-r'); if(rv) rv.textContent=ISL_ACT[ISL_CUR].r?ISL_ACT[ISL_CUR].r():'';")

TESTS = """
  // ------------------------------------------------ Repair round 26 (2026-12-04)
  describe('Repair round 26: the expanded island must not be empty (music activity needs r)', ()=>{
    const js = read('js/app.js');
    test('every island activity defines i, t, s, r and h — music included', ()=>{
      assert.ok(js.includes("music:{i:'\\\\u266a', t:()=>'Music', s:()=>'', r:()=>'', h:190},"), 'music has i/t/s/r/h like every other activity');
      for (const k of ['timer','sys','chg','notif','search']) {
        assert.ok(js.includes(k+':{i:'), k+' activity is still defined in ISL_ACT');
      }
      assert.ok(js.includes("if(rv) rv.textContent=ISL_ACT[ISL_CUR].r?ISL_ACT[ISL_CUR].r():'';"), 'the right-value line is guarded so a missing r can never crash paintIsland');
    });
    test('paintIsland still paints the panes after the right-value line', ()=>{
      const i = js.indexOf("if(rv) rv.textContent=ISL_ACT[ISL_CUR].r?ISL_ACT[ISL_CUR].r():'';");
      assert.ok(i > 0, 'guarded right-value line found');
      const j = js.indexOf('islPaintPane();', i);
      assert.ok(j > i, 'islPaintPane() still runs after the right-value line, so the panes and dots get built');
      assert.ok(js.includes("['music','timer','sys','chg','notif','search'].forEach(k=>{ const p=document.getElementById('di-pane-'+k); if(p) p.classList.toggle('on', k===ISL_CUR); });"), 'the pane toggle is intact');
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
print("appended Repair 26 tests")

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
