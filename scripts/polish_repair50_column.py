#!/usr/bin/env python3
"""Repair 50 (1/4): make dbInsertColumn table-agnostic (js/app.js).

Root cause (user's screenshot, History entry "name SELECT * FROM projects
LIMIT 5"): the star case and the list case only fired when the clicked
column's table matched the query's FROM table. The user clicked
skills.name while the query was "SELECT * FROM projects LIMIT 5", so both
cases failed and the fallback inserted "name" at cursor 0 with only a
space. The skills case worked only because the table happened to match.

Fix: both cases are now table-agnostic — the clicked column always lands
in the SELECT list, and the query's own FROM table (with its original
spelling) plus the trailing clause are kept. The fallback is unchanged.
"""
import io

P = 'js/app.js'
s = io.open(P, encoding='utf-8').read()

old_comment = """  /* Repair 49: the old star case only matched when the query ENDED after
     the table name, so "SELECT * FROM projects LIMIT 5" fell through to the
     raw cursor insert and glued the column onto "LIMIT 5". The star case
     now keeps any trailing clause (WHERE / LIMIT / ;) after the table. */"""
assert old_comment in s, 'Repair 49 comment not found'
new_comment = """  /* Repair 50: the star/list cases were table-gated (m[1]===table), so a
     column of ANOTHER table fell through to the raw cursor insert — the
     user's screenshot: clicking skills.name on "SELECT * FROM projects
     LIMIT 5" gave "name SELECT * FROM projects LIMIT 5". Both cases are
     now table-agnostic: the clicked column always lands in the SELECT
     list, and the query's own FROM table (and trailing clause) are kept. */"""
s = s.replace(old_comment, new_comment, 1)

old_star = "  if(m && m[1].toLowerCase()===table){ box.value='SELECT '+col+' FROM '+table+(m[2]||''); box.focus(); return; }"
assert old_star in s, 'star-case if not found'
new_star = "  if(m){ box.value='SELECT '+col+' FROM '+m[1]+(m[2]||''); box.focus(); return; }"
s = s.replace(old_star, new_star, 1)

old_list = "  if(m2 && m2[2].toLowerCase()===table){"
assert old_list in s, 'list-case if not found'
s = s.replace(old_list, "  if(m2){", 1)

old_append = "      box.value='SELECT '+m2[1].trim()+', '+col+' FROM '+table+(m2[3]||'');"
assert old_append in s, 'list-append line not found'
s = s.replace(old_append, "      box.value='SELECT '+m2[1].trim()+', '+col+' FROM '+m2[2]+(m2[3]||'');", 1)

assert 'toLowerCase()===table' not in s.split('function dbInsertColumn')[1].split('function dbOpenUrlInBrowser')[0], 'a table-match guard is still left in dbInsertColumn'
io.open(P, 'w', encoding='utf-8').write(s)
print('js/app.js: dbInsertColumn is now table-agnostic (star + list cases)')
