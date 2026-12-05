#!/usr/bin/env python3
"""Repair 49 (5/5): add the Repair 49 describe block to tests/test.js.

Appended at the end of the file (after the Repair 48 block). The column
insert behaviour itself is proven by the runtime harness
(scripts/check_repair49_runtime.js, which evals the real dbInsertColumn);
these tests pin the source shape: the star case keeps the trailing clause,
the old end-anchored regex is gone, the fallback separates with a space,
the handler still syncs the editor, and every tree row carries its icon
while column rows carry none.
"""
import io

P = 'tests/test.js'
s = io.open(P, encoding='utf-8').read()
assert "describe('Repair 49" not in s, 'Repair 49 block already present'
assert s.rstrip().endswith('});'), 'tests/test.js does not end with a describe close'

block = """
describe('Repair 49 — column clicks no longer glue onto the query + tree-row icons', () => {
  test('1. a column click replaces the star (keeping LIMIT/WHERE), extends a plain list, and never glues', () => {
    assert.ok(js.includes('/^select\\\\s+\\\\*\\\\s+from\\\\s+([a-z_]+)([\\\\s\\\\S]*)$/i'), 'the star case captures the trailing clause after the table name (Repair 49)');
    assert.ok(js.includes("'SELECT '+col+' FROM '+table+(m[2]||'')"), 'the star is replaced and the trailing clause (LIMIT / WHERE / ;) is kept (Repair 49)');
    assert.ok(!js.includes('from\\\\s+([a-z_]+)\\\\s*;?\\\\s*$'), 'the old end-anchored star regex is gone — it is what let LIMIT 5 fall through to the raw insert (Repair 49)');
    assert.ok(js.includes("box.value='SELECT '+m2[1].trim()+', '+col+' FROM '+table+(m2[3]||'');"), 'a later column click appends ", col" to the SELECT list, before FROM (Repair 49)');
    assert.ok(js.includes("const sepB=(s>0 && /[\\\\s,(]/.test(before[s-1])) ? ' ' : '';"), 'the fallback inserts a space before the column when the preceding character is not whitespace, a comma or "(" (Repair 49)');
    assert.ok(js.includes("const sepA=(after && /[A-Za-z0-9_]/.test(after[0])) ? ' ' : '';"), 'the fallback inserts a space after the column when the following character is a word character, so mid-query inserts never glue either (Repair 49)');
    assert.ok(js.includes('dbInsertColumn(qBox, parts[0], parts[1]); syncEditor();'), 'the column-click handler still re-syncs the highlight and gutter after the insert (Repair 49)');
    assert.ok(js.includes("qBox.value='SELECT * FROM '+x.dataset.dbt;"), 'clicking a table NAME still builds SELECT * FROM <table> (Repair 49 — unchanged)');
  });
  test('2. every tree row carries the reference icon, column rows carry none', () => {
    assert.ok(js.includes("'dbtable':'<svg") && js.includes("'viewPlus':'<svg") && js.includes("'fx':'<svg") && js.includes("'copy':'<svg"), 'the missing tree icons exist in ICONS (dbtable, viewPlus, fx, copy) (Repair 49)');
    assert.ok(js.includes("ic('database')+'Databases'") && js.includes("ic('database')+'portfolio'"), 'Databases and portfolio carry the database icon (Repair 49)');
    assert.ok(js.includes("ic('branch','db-ic-purple')+'Schemas'"), 'Schemas carries the purple branch icon (Repair 49)');
    assert.ok(js.includes("ic('grid','db-ic-purple')+'public'"), 'public carries the purple grid icon (Repair 49)');
    assert.ok(js.includes("ic('folder')+'Tables'"), 'Tables carries the blue folder icon (Repair 49)');
    assert.ok(js.includes("ic('dbtable','db-ic-blue')+esc(t)"), 'each table row carries the blue table icon (Repair 49)');
    assert.ok(js.includes("ic('viewPlus')+'Views'") && js.includes("ic('fx','db-ic-blue')+'Functions'") && js.includes("ic('copy')+'Relational Views'"), 'Views, Functions and Relational Views carry their icons (Repair 49)');
    const colLine = js.split('\\n').find(l => l.includes('db-col') && l.includes('def.cols.map'));
    assert.ok(colLine && !colLine.includes('icon(') && !colLine.includes('db-ic'), 'column rows render no icon, as in the image (Repair 49)');
    assert.ok(css.includes('.db-ic{flex:none;width:16px;height:16px;') && css.includes('.db-ic-blue{color:#60a5fa}') && css.includes('.db-ic-purple{color:#b46bff}'), 'the icon box and the blue/purple colour classes exist (Repair 49)');
    assert.ok(!js.includes('ciago_local (PostgreSQL') && !js.includes('local_prod'), 'the real connection name, no fictional local_prod (Repair 49)');
  });
});
"""
s = s.rstrip() + '\n' + block
io.open(P, 'w', encoding='utf-8').write(s)
print('tests/test.js: Repair 49 describe block appended')
