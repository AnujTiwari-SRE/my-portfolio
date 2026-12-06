#!/usr/bin/env python3
"""Repair 50 (3c/4): update the Repair 48 runtime harness for the same
deliberate CSS change (scripts/check_repair48_runtime.js).

It pinned the exact tree-body rule ending in "overflow-x:hidden}";
Repair 50 appends ";scrollbar-width:none" to that rule. Update the pinned
string — the behaviour guarded (the tree scrolls vertically only) is
unchanged.
"""
import io

P = 'scripts/check_repair48_runtime.js'
s = io.open(P, encoding='utf-8').read()

old = """ok(css.includes('.db-side .db-tree-body{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden}'), 'the tree body scrolls vertically only');"""
assert old in s, 'Repair 48 harness tree-body assertion not found'
new = """ok(css.includes('.db-side .db-tree-body{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;scrollbar-width:none}'), 'the tree body scrolls vertically only, with its scrollbar hidden (Repair 50)');"""
s = s.replace(old, new, 1)

io.open(P, 'w', encoding='utf-8').write(s)
print('scripts/check_repair48_runtime.js: tree-body assertion updated for the hidden scrollbar')
