#!/usr/bin/env python3
"""Repair 49 fix-up (after first test run): two failures to correct.

1. Island palette test: there is no "/* Repair 18" comment in css/styles.css,
   so the island test's slice (Repair 17 marker .. indexOf('/* Repair 18')
   == -1) runs to the end of the file, and it bans #b46bff there. The
   .db-ic-purple rule I added after the .db-chev rule sits after the marker,
   so it trips the test. Move the three .db-ic rules to just BEFORE the
   Repair 17 marker (same #b46bff value, kept — it is our syn-kw purple).
2. My Repair 49 tests used js/css without defining them: each describe
   defines const js/css/html locally (see the Repair 48 block). Add them.
"""
import io

# ---------- css/styles.css: relocate the .db-ic rules ----------
P = 'css/styles.css'
s = io.open(P, encoding='utf-8').read()
old = """.db-group.collapsed .db-chev svg{transform:rotate(-90deg)}
.db-ic{flex:none;width:16px;height:16px;display:inline-flex;align-items:center;justify-content:center;color:var(--muted)}
.db-ic-blue{color:#60a5fa}
.db-ic-purple{color:#b46bff}"""
assert old in s, 'db-ic rules not found after the chev rule'
s = s.replace(old, ".db-group.collapsed .db-chev svg{transform:rotate(-90deg)}", 1)
old = "/* Repair 17 — Dynamic Island (user, 2026-12-04 13:01 IST): an always-visible"
assert old in s, 'Repair 17 marker not found'
new = """.db-ic{flex:none;width:16px;height:16px;display:inline-flex;align-items:center;justify-content:center;color:var(--muted)}
.db-ic-blue{color:#60a5fa}
.db-ic-purple{color:#b46bff}
/* Repair 49: tree-row icon box + colours — placed before the Repair 17
   marker because the island palette test slices from there to the end of
   the file and bans #b46bff there (it is our syn-kw purple, not the demo
   violet, but the slice cannot tell them apart). */
""" + old
s = s.replace(old, new, 1)
io.open(P, 'w', encoding='utf-8').write(s)
print('css/styles.css: .db-ic rules moved before the Repair 17 marker')

# ---------- tests/test.js: define js/css in the Repair 49 describe ----------
P = 'tests/test.js'
s = io.open(P, encoding='utf-8').read()
old = """describe('Repair 49 — column clicks no longer glue onto the query + tree-row icons', () => {
  test('1."""
assert old in s, 'Repair 49 describe not found'
new = """describe('Repair 49 — column clicks no longer glue onto the query + tree-row icons', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  test('1."""
s = s.replace(old, new, 1)
io.open(P, 'w', encoding='utf-8').write(s)
print('tests/test.js: js/css defined in the Repair 49 describe')
