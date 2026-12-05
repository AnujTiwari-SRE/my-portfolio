#!/usr/bin/env python3
"""Repair 49 fix-up (2/2): the older runtime harnesses eval the DB slice
(dbTables..openDBStudio) to call dbTreeHTML(), but since Repair 49 that
function calls icon() for the tree-row icons — and icon() lives outside
the slice, so the R46r and R48 harnesses threw ReferenceError. Eval the
real ICONS + icon() before the DB slice in both harnesses, exactly as the
Repair 49 harness does. No production code changes here.
"""
import io

for P, anchor in [
    ('scripts/check_repair46r_runtime.js',
     "/* --- Eval the real DB layer (dbTables..dbTermPush) --- */\n"
     "eval(js.slice(js.indexOf('function dbTables(){'), js.indexOf('function openDBStudio(){')));"),
    ('scripts/check_repair48_runtime.js',
     "const dbSlice = js.slice(js.indexOf('function dbTables(){'), js.indexOf('function openDBStudio(){'));\n"
     "eval(dbSlice); // eslint-disable-line no-eval"),
]:
    s = io.open(P, encoding='utf-8').read()
    assert anchor in s, 'DB slice eval anchor not found in ' + P
    assert 'Repair 49: dbTreeHTML now calls icon()' not in s, 'already patched: ' + P
    new = ("/* Repair 49: dbTreeHTML now calls icon() for the tree-row icons — eval\n"
           "   the real ICONS + icon() first (same as the Repair 49 harness). */\n"
           "eval(js.slice(js.indexOf('const ICONS={'), js.indexOf('/* ---------- Aero icons'))); // eslint-disable-line no-eval\n"
           + anchor)
    s = s.replace(anchor, new, 1)
    io.open(P, 'w', encoding='utf-8').write(s)
    print(P + ': ICONS + icon() eval added before the DB slice')
