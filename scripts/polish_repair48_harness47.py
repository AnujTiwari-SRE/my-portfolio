#!/usr/bin/env python3
"""Repair 48 (7/7): update the Repair 47 runtime harness for the short strip
+ chevron + File Explorer background. The eval'd edgeOverlapSync now reads
the sized element's height; this harness mocks that element (edgeEl) so the
real-panel path is tested too."""
import io

P = 'scripts/check_repair47_runtime.js'
s = io.open(P, encoding='utf-8').read()

def rep(old, new, tag):
    global s
    assert old in s, 'anchor not found: ' + tag
    s = s.replace(old, new, 1)
    print('R47 harness: ' + tag)

rep("""ok(html.includes('<div id="sd-edge" aria-hidden="true"></div>'), 'the opener is a plain div in the markup');""",
    """ok(html.includes('<div id="sd-edge" aria-hidden="true"><svg class="sd-edge-chev"'), 'the opener is a div holding the centred chevron svg');""",
    'opener div holds the chevron')
rep("""ok(!html.includes('<svg id="sd-edge"') && !html.includes('sdEdgeGrad') && !html.includes('sd-edge-cv'), 'no svg bump, no gradient def, no chevron in the markup');""",
    """ok(!html.includes('<svg id="sd-edge"') && !html.includes('sdEdgeGrad') && !html.includes('sd-edge-cv'), 'no svg bump, no gradient def, no chevron id in the markup');""",
    'chevron message')
rep("""ok(css.includes('#sd-edge{position:fixed;left:0;top:50%;transform:translateY(-50%);width:8px'), 'the sliver is 8px wide, full height');""",
    """ok(css.includes('#sd-edge{position:fixed;left:0;top:50%;transform:translateY(-50%);width:8px'), 'the sliver is 8px wide, short strip');""",
    'sliver message: short strip')
rep("""ok(css.includes('background:linear-gradient(180deg,#22d3ee,#8b5cf6)'), 'the sliver gradient is ours (cyan -> violet)');""",
    """ok(css.includes('#sd-edge{position:fixed;left:0;top:50%;transform:translateY(-50%);width:8px;height:60vh;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:39;background:rgba(35,38,51,.78)'), 'the sliver is a short strip in the File Explorer background, chevron centred by flex');""",
    'sliver background is File Explorer black-translucent')
rep("""/* the overlap sync still works, with the new strip geometry (x 0-8, y 16..innerHeight-16) */""",
    """/* the overlap sync still works, with the new strip geometry (x 0-8, y centred
   on the sized strip height, fallback 60vh when no sized element exists) */""",
    'geometry comment')
rep("""ok(runSync() === false, 'window ending exactly at the strip top (y=16): sliver visible');""",
    """ok(runSync() === false, 'window ending at y=16, above the short strip (starts y=160): sliver visible');""",
    'strip-top case message')
rep("""ok(runSync() === true, 'window covering the left edge down to y=250: sliver hidden (the strip spans y 16..784)');""",
    """ok(runSync() === true, 'window covering the left edge down to y=250: sliver hidden (the strip spans y 160..640)');""",
    'strip-span case message')

# Mock the sized strip element so the real-panel path is tested.
old = """let edgeOverlap = false;
let edgeHidden = false;"""
assert old in s, 'harness overlap state not found'
new = """let edgeOverlap = false;
let edgeEl = null; // (Repair 48: the sized strip element — null falls back to 60vh)
let edgeHidden = false;"""
s = s.replace(old, new, 1)

old = """console.log('\\nAll Repair 47 runtime checks passed (' + pass + ' checks).');"""
assert old in s, 'final log not found'
new = """/* Repair 48: with a sized element the geometry follows the real strip height. */
edgeEl = { offsetHeight: 500 }; // dock panel 500px -> strip 476px, y 162..638
edgeOverlap = false;
windows = { notes: rect(0, 0, 800, 162) };
ok(runSync() === false, 'sized strip (panel 500): window ending exactly at the strip top (y=162): sliver visible');
edgeOverlap = false;
windows = { notes: rect(0, 0, 800, 200) };
ok(runSync() === true, 'sized strip (panel 500): window reaching y=200 overlaps the strip: sliver hidden');
edgeEl = { offsetHeight: 0 }; // no panel height -> 60vh fallback, y 160..640
edgeOverlap = false;
windows = { notes: rect(0, 0, 800, 160) };
ok(runSync() === false, 'panel height 0 falls back to 60vh: window ending at y=160: sliver visible');
edgeOverlap = false;
windows = { notes: rect(0, 0, 800, 161) };
ok(runSync() === true, 'panel height 0 falls back to 60vh: window reaching y=161 overlaps: sliver hidden');
edgeEl = null;

""" + old
s = s.replace(old, new, 1)

io.open(P, 'w', encoding='utf-8').write(s)
print('R47 harness: short-strip geometry + sized-element cases')
