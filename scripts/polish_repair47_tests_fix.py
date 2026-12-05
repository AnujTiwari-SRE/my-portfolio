#!/usr/bin/env python3
"""Repair 47, part 8b: fix three wrong needles in the Repair 47 tests.
- The sliver CSS rules have transform:translateY(-50%) between top:50% and
  the width, so the needles '#sd-edge{...top:50%;width:8px' and
  '#sd-edge-hit{...top:50%;width:24px' never match. Include the transform.
- The browser rail rule is '.br-side{width:56px;padding:10px 6px}' (two
  declarations), so the needle '.br-side{width:56px}' (closing brace right
  after 56px) never matches. Drop the brace.
- phRunAction cds with a 'dir' variable (const dir=phProjectDir(p)), not
  with phProjectDir(p) inline, so the needle "phExec('cd '+phProjectDir(p)"
  never matches. Assert the dir form instead.
"""
P_T = '/home/hatch/workspace/ciago-os-portfolio/tests/test.js'
t = open(P_T, encoding='utf-8').read()
orig = t

def rep_all(old, new, n, msg):
    global t
    assert t.count(old) == n, 'anchor count wrong: ' + msg + ' (expected ' + str(n) + ', got ' + str(t.count(old)) + ')'
    t = t.replace(old, new)

rep_all("#sd-edge{position:fixed;left:0;top:50%;width:8px",
        "#sd-edge{position:fixed;left:0;top:50%;transform:translateY(-50%);width:8px",
        6, 'sliver rule needle')
rep_all("#sd-edge-hit{position:fixed;left:0;top:50%;width:24px",
        "#sd-edge-hit{position:fixed;left:0;top:50%;transform:translateY(-50%);width:24px",
        5, 'hit-area needle')
rep_all(".br-side{width:56px}",
        ".br-side{width:56px;",
        1, 'browser rail needle')
rep_all("""phExec('cd '+phProjectDir(p)""",
        """phExec('cd '+dir""",
        1, 'phExec cd needle')

assert t != orig, 'no change made'
open(P_T, 'w', encoding='utf-8').write(t)
print('Repair 47 part 8b (test needle fixes) applied to tests/test.js')
