#!/usr/bin/env python3
"""Repair 50 (4/4): update the Repair 49 runtime harness for the deliberate
behaviour change (scripts/check_repair49_runtime.js).

The Repair 49 harness asserted the OLD cross-table fallback behaviour
("column of another table: inserted at the end with a space"). Repair 50
makes the star/list cases table-agnostic, so those cross-table clicks now
take the star/list path instead of the fallback. The same-table cases and
the genuine fallback cases (count(*), empty editor) are unchanged.
"""
import io

P = 'scripts/check_repair49_runtime.js'
s = io.open(P, encoding='utf-8').read()

old_r1 = """/* Fallback: no * and no plain list to extend — insert at the cursor with a
   space, never glued. */
box = mkBox('SELECT * FROM experience'); // wrong table for the clicked column
dbInsertColumn(box, 'projects', 'slug');
ok(box.value === 'SELECT * FROM experience slug', 'column of another table: inserted at the end with a space, not glued');"""
assert old_r1 in s, 'R49 harness fallback block not found'
new_r1 = """/* Repair 50: a column of ANOTHER table now takes the star/list path too —
   the star case is table-agnostic, so clicking skills.name on
   "SELECT * FROM projects LIMIT 5" replaces the * (it no longer falls
   through to the raw cursor insert). */
box = mkBox('SELECT * FROM experience'); // column of another table
dbInsertColumn(box, 'projects', 'slug');
ok(box.value === 'SELECT slug FROM experience', 'cross-table column click: the star is replaced, the query FROM table is kept (Repair 50)');"""
s = s.replace(old_r1, new_r1, 1)

old_fb = "box = mkBox('SELECT count(*) FROM projects');"
assert old_fb in s, 'count(*) case not found'
new_fb = """/* Fallback (Repair 50 — unchanged): no * and no plain list to extend —
   insert at the cursor with a space, never glued. */
box = mkBox('SELECT count(*) FROM projects');"""
s = s.replace(old_fb, new_fb, 1)

old_r2 = """box = mkBox('SELECT name FROM projects LIMIT 5', 7); // cursor mid-query, right after "SELECT "
dbInsertColumn(box, 'experience', 'period');
ok(box.value === 'SELECT period name FROM projects LIMIT 5', 'mid-query cursor: space after the inserted column too, so it never glues to the next word');"""
assert old_r2 in s, 'R49 harness period case not found'
new_r2 = """box = mkBox('SELECT name FROM projects LIMIT 5', 7); // cursor mid-query, right after "SELECT "
dbInsertColumn(box, 'experience', 'period');
ok(box.value === 'SELECT name, period FROM projects LIMIT 5', 'cross-table click on a plain list appends ", period" to the list (Repair 50)');"""
s = s.replace(old_r2, new_r2, 1)

old_r3 = """box = mkBox('SELECT slug FROM projects', 6); // cursor right after "SELECT" (no trailing space)
dbInsertColumn(box, 'experience', 'role');
ok(box.value === 'SELECT role slug FROM projects', 'mid-query cursor after a word: space before and after the inserted column');"""
assert old_r3 in s, 'R49 harness role case not found'
new_r3 = """box = mkBox('SELECT slug FROM projects', 6); // cursor right after "SELECT" (no trailing space)
dbInsertColumn(box, 'experience', 'role');
ok(box.value === 'SELECT slug, role FROM projects', 'cross-table click appends to the list regardless of cursor position (Repair 50)');"""
s = s.replace(old_r3, new_r3, 1)

old_r4 = """box = mkBox('SELECT * FROM experience '); // cursor at the end, after a space
dbInsertColumn(box, 'projects', 'slug');
ok(box.value === 'SELECT * FROM experience slug', 'cursor after a space: no extra space added before the column');"""
assert old_r4 in s, 'R49 harness trailing-space case not found'
new_r4 = """box = mkBox('SELECT * FROM experience '); // cursor at the end, after a space
dbInsertColumn(box, 'projects', 'slug');
ok(box.value === 'SELECT slug FROM experience ', 'cross-table star click: trailing space kept with the trailing clause (Repair 50)');"""
s = s.replace(old_r4, new_r4, 1)

old_r5 = """box = mkBox('SELECT * FROM experience', 7); // cursor mid-query, right before the *
dbInsertColumn(box, 'projects', 'slug');
ok(box.value === 'SELECT slug * FROM experience', 'cursor right before *: a space is added after the column, so it never glues to the star');"""
assert old_r5 in s, 'R49 harness before-star case not found'
new_r5 = """box = mkBox('SELECT * FROM experience', 7); // cursor mid-query, right before the *
dbInsertColumn(box, 'projects', 'slug');
ok(box.value === 'SELECT slug FROM experience', 'cross-table star click replaces the * wherever the cursor sits (Repair 50)');"""
s = s.replace(old_r5, new_r5, 1)

assert 'SELECT * FROM experience slug' not in s, 'an old cross-table fallback expectation is still left'
assert 'SELECT period name FROM projects' not in s, 'an old cross-table fallback expectation is still left'
assert 'SELECT role slug FROM projects' not in s, 'an old cross-table fallback expectation is still left'
assert 'SELECT slug * FROM experience' not in s, 'an old cross-table fallback expectation is still left'
io.open(P, 'w', encoding='utf-8').write(s)
print('scripts/check_repair49_runtime.js: cross-table cases updated to the Repair 50 behaviour')
