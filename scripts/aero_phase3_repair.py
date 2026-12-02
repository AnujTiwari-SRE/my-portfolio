import re

# Aero Phase 3 repair: the desktop guestbook.log icon fell back to the
# white doc tile + grid glyph. Root cause: DESK_ICONS mapped it to 'note'
# (the ICONS glyph key), but aeroIcon() keys are app ids — 'notes'
# (plural). aeroIcon('note') found nothing in AERO_GRAD/AERO_GLYPH and
# fell back to AERO_GRAD.doc + the 'grid' glyph. Only guestbook.log was
# affected: every other DESK_ICONS/DOCK_ICONS/AG_APPS value is a real
# app id. Caught by the fresh-profile browser check + a node harness
# that rendered aeroIcon('note') exactly as the browser described it.

js_path = "js/app.js"
js = open(js_path, encoding="utf-8").read()
old = "'guestbook.log':'note'"
assert js.count(old) == 1, "guestbook.log note mapping not found exactly once"
js = js.replace(old, "'guestbook.log':'notes'")
open(js_path, "w", encoding="utf-8").write(js)
print("DESK_ICONS guestbook.log: note -> notes")

# Tests: pin the mapping and guard every aero id against the gradient map.
t_path = "tests/test.js"
t = open(t_path, encoding="utf-8").read()
anchor = "    assert.ok(js.includes(\"const DESK_ICONS={'README.md':'doc','Projects':'folder'\"), 'desktop icons are aero keys');"
assert t.count(anchor) == 1, "desktop test anchor not found"
add = anchor + """
    assert.ok(js.includes(\"'guestbook.log':'notes'\"), 'guestbook.log uses the app id notes, not the glyph key note — aeroIcon falls back to the white doc tile + grid glyph for unknown ids');
    assert.ok(!js.includes(\"'guestbook.log':'note'\"), 'the singular note key must not be passed to aeroIcon');"""
t = t.replace(anchor, add)
open(t_path, "w", encoding="utf-8").write(t)
print("tests added")
