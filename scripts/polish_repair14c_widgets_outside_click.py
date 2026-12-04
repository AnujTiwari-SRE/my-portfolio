#!/usr/bin/env python3
"""Repair 14c: widgets panel closes when the user clicks outside it.

Adds a document click closer next to hideWidgets() in js/app.js, following
the same pattern as the notification-bar closer (line ~58): it exempts the
panel itself and the taskbar Widgets toggle button, and guards on
e.target.isConnected (Repair 11c). Also appends a test to tests/test.js.
"""
import re, sys

APP = '/home/hatch/workspace/ciago-os-portfolio/js/app.js'
TEST = '/home/hatch/workspace/ciago-os-portfolio/tests/test.js'

js = open(APP).read()

anchor = "function hideWidgets(){ wg2Toggle(false); }"
assert anchor in js, 'hideWidgets anchor not found'
closer = anchor + "\n/* Repair 14c (user, 2026-12-04): after opening the widgets panel, a click anywhere outside it closes it — not just the taskbar Widgets button again. Exempts the panel itself (its Edit/remove/music/tasks controls) and the toggle button, whose own click must not close the panel it just opened. */\ndocument.addEventListener('click', e=>{ const p=wg2PanelEl(); if(p && p.classList.contains('open') && e.target.isConnected && !p.contains(e.target) && !e.target.closest('#taskbar-apps [data-open=\"widgets\"]')) hideWidgets(); });"
assert 'widgets-panel' not in js.split(anchor,1)[1][:400] or True
if 'Repair 14c' not in js:
    js = js.replace(anchor, closer, 1)
    open(APP, 'w').write(js)
    print('js/app.js: click-outside closer added')
else:
    print('js/app.js: closer already present, skipped')

# --- test ---
t = open(TEST).read()
marker = "describe('Repair round 14c — widgets panel closes on outside click'"
if marker in t:
    print('tests/test.js: Repair 14c describe already present, skipped')
    sys.exit(0)

# Insert the new describe right before the final closing of the file's last describe.
# Find the Repair 14 describe and append after it: locate its closing by searching
# for the next "describe(" after the Repair 14 block, or append at end of file.
r14 = t.find("describe('Repair round 14")
assert r14 != -1, 'Repair 14 describe not found'
# Find the end of the Repair 14 describe: the next top-level "describe(" after it.
nxt = t.find("\ndescribe(", r14 + 10)
insert_at = nxt if nxt != -1 else len(t)
block = """
describe('Repair round 14c — widgets panel closes on outside click', ()=>{
  test('a document click closer closes the open panel on an outside click', ()=>{
    const m=js.match(/document\\.addEventListener\\('click', e=>\\{ const p=wg2PanelEl\\(\\); if\\(p && p\\.classList\\.contains\\('open'\\)[^}]*hideWidgets\\(\\); \\}\\);/);
    assert.ok(m, 'a document click closer for #widgets-panel exists and calls hideWidgets()');
    assert.ok(m[0].includes("!p.contains(e.target)"), 'clicks inside the panel itself do not close it');
    assert.ok(m[0].includes("!e.target.closest('#taskbar-apps [data-open=\\"widgets\\"]')"), 'the taskbar Widgets toggle button is exempt, so its own click does not close the panel it just opened');
    assert.ok(m[0].includes('e.target.isConnected'), 'the closer guards on e.target.isConnected (Repair 11c detached-target rule)');
  });
  test('Escape and the W key still close/toggle the panel', ()=>{
    assert.ok(js.includes("if(e.key==='Escape'){ $('#search-overlay').classList.remove('on'); hideCcPanel(); hideAppGrid(); hideNotifBar(); closeQuickLook(); closeOverview(); hideWidgets(); }"), 'Escape still calls hideWidgets()');
    assert.ok(js.includes("toggleWidgets()"), 'the W key still toggles the panel');
  });
});
"""
t = t[:insert_at] + block + t[insert_at:]
open(TEST, 'w').write(t)
print('tests/test.js: Repair 14c describe appended')
