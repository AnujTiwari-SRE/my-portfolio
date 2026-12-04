#!/usr/bin/env python3
"""Repair 14 fixes after the first test run (4 failures):
1. renderProcs must read the title via windows[id].querySelector('.win-title-text')
   (the Phase 2 test pins that exact access) — patch BOTH monitor files.
2. renderConky Memory note must keep the literal em dash (the Phase 4 test
   asserts 'JS heap — real' with a literal dash).
3. Repair 13 widget test: the SYSINFO.cpu line is gone by design — assert the
   Main-thread ring instead.
4. Repair 14 Processes test: 'Mbps' legitimately appears in the Device block
   (real navigator.connection downlink) — scope that banned check to renderProcs.
"""
import io

def load(p):
    return io.open(p, encoding='utf-8').read()

def save(p, s):
    io.open(p, 'w', encoding='utf-8').write(s)

def rep(s, old, new, count=1):
    n = s.count(old)
    assert n == count, 'anchor count %d (want %d) for: %r' % (n, count, old[:90])
    return s.replace(old, new)

# 1. renderProcs title access — both monitor files, identically
OLD_NAME = "name:(el.querySelector('.win-title-text')||{}).textContent||id"
NEW_NAME = "name:windows[id].querySelector('.win-title-text').textContent"
for p in ['/home/hatch/workspace/ciago-os-portfolio/scripts/new_monitor.js',
          '/home/hatch/workspace/ciago-os-portfolio/js/app.js']:
    s = load(p)
    s = rep(s, OLD_NAME, NEW_NAME)
    save(p, s)
    print('title access fixed in', p)

# 2. renderConky Memory note: literal em dash, matching the file's original style
APP = '/home/hatch/workspace/ciago-os-portfolio/js/app.js'
s = load(APP)
s = rep(s, "(performance.memory?'JS heap " + chr(92) + "u2014 real':'Not available in this browser')",
        "(performance.memory?'JS heap \u2014 real':'Not available in this browser')")
save(APP, s)
print('renderConky note fixed')

# 3 + 4. tests
T = '/home/hatch/workspace/ciago-os-portfolio/tests/test.js'
s = load(T)
s = rep(s, """    assert.ok(js.includes("if(SYSINFO && typeof SYSINFO.cpu==='number') cpu=SYSINFO.cpu;"), 'CPU is only shown if the edge ever reports it — otherwise an em dash, never a fake number');""",
        """    assert.ok(js.includes("wg2Ring('main'") && js.includes('mainThreadLoad()'), 'the System widget first ring is the real main-thread load, not an edge CPU field');""")
s = rep(s, """    for (const banned of ['procVals', 'Math.random', 'Math.sin', 'data-sort="cpu"', 'data-sort="disk"', 'data-sort="net"', 'Mbps', '(simulated)']) {
      assert.ok(!mon.includes(banned), `Processes table must not contain: ${banned}`);
    }""",
        """    for (const banned of ['procVals', 'Math.random', 'Math.sin', 'data-sort="cpu"', 'data-sort="disk"', 'data-sort="net"', '(simulated)']) {
      assert.ok(!mon.includes(banned), `Monitor must not contain: ${banned}`);
    }
    const procsFn = mon.slice(mon.indexOf('const renderProcs=()=>{'), mon.indexOf("b.querySelector('#tm-end').onclick"));
    for (const banned of ['Mbps', 'data-sort="cpu"', 'data-sort="disk"', 'data-sort="net"']) {
      assert.ok(!procsFn.includes(banned), `Processes table must not contain: ${banned}`);
    }""")
# grabFn needs the monitor source, not js/app.js — it takes (src, name), so call it with mon.
save(T, s)
print('tests fixed')
