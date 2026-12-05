#!/usr/bin/env python3
"""Repair 48 (6/7): update the Repair 41 runtime harness for the short strip.
The eval'd edgeOverlapSync now reads the sized element's height (fallback
60vh when absent, as in this harness); the old full-height geometry is gone.
Existing cases still pass with the fallback strip (y 160..640 at 800px tall);
add a top-only case (new behaviour) and a middle case."""
import io

P = 'scripts/check_repair41_runtime.js'
s = io.open(P, encoding='utf-8').read()

old = """let edgeCy = 400; // (Repair 47: unused now — the sliver strip is fixed at
// x 0-8, y 16..innerHeight-16, not centred on the pointer)"""
assert old in s, 'edgeCy comment not found'
new = """let edgeCy = 400; // (Repair 47: unused now — the sliver strip is fixed at
// x 0-8. Repair 48: the strip is SHORT (panel height - 24px, fallback 60vh),
// vertically centred — no sized element in this harness, so it falls back.)"""
s = s.replace(old, new, 1)

old = "global.innerHeight = 800; // viewport 800px tall, so the strip spans y 16..784"
assert old in s, 'innerHeight comment not found'
new = "global.innerHeight = 800; // viewport 800px tall; the strip falls back to 60vh and spans y 160..640"
s = s.replace(old, new, 1)

old = "ok(runSync() === false, 'window ending exactly at the strip top (y=16): sliver visible');"
assert old in s, 'case 8 not found'
new = "ok(runSync() === false, 'window ending at y=16, above the short strip (starts y=160): sliver visible');"
s = s.replace(old, new, 1)

old = "console.log('\\nAll Repair 41 runtime checks passed (' + pass + ' checks).');"
assert old in s, 'final log not found'
new = """// 9. A window covering only the top of the screen does not reach the short
// strip (Repair 48: the strip starts at y=160 with the 60vh fallback).
edgeOverlap = false;
global.windows = { notes: rect(0, 0, 800, 100) };
ok(runSync() === false, 'window covering only the top (ends y=100, strip starts y=160): sliver visible');
// 10. A window in the middle, covering the short strip, hides it.
edgeOverlap = false;
global.windows = { notes: rect(0, 300, 800, 500) };
ok(runSync() === true, 'window covering the short strip in the middle: sliver hidden');
""" + old
s = s.replace(old, new, 1)

io.open(P, 'w', encoding='utf-8').write(s)
print('R41 harness: short-strip geometry + 2 new cases')
