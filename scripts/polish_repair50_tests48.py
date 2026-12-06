#!/usr/bin/env python3
"""Repair 50 (3b/4): update the Repair 48 test that pinned the old
tree-body rule (tests/test.js).

The Repair 48 test asserted the exact tree-body rule ending in
"overflow-x:hidden}"; Repair 50 appends ";scrollbar-width:none" to that
rule (the scrollbar is hidden, scrolling still works). Update the pinned
string to the new rule — the behaviour the Repair 48 test guards (the
tree scrolls vertically only) is unchanged.
"""
import io

P = 'tests/test.js'
s = io.open(P, encoding='utf-8').read()

old = """    assert.ok(css.includes('.db-side .db-tree-body{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden}'), 'the tree scrolls vertically only');"""
assert old in s, 'Repair 48 tree-body assertion not found'
new = """    assert.ok(css.includes('.db-side .db-tree-body{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;scrollbar-width:none}'), 'the tree scrolls vertically only, with its scrollbar hidden (Repair 50)');"""
s = s.replace(old, new, 1)

io.open(P, 'w', encoding='utf-8').write(s)
print('tests/test.js: Repair 48 tree-body assertion updated for the hidden scrollbar')
