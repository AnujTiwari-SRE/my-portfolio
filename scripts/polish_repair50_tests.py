#!/usr/bin/env python3
"""Repair 50 (3/4): update the Repair 49 test assertions for the deliberate
behaviour change, and add the Repair 50 describe block to tests/test.js.

The Repair 49 assertions pinned the table-gated insert ('FROM '+table);
Repair 50 makes the insert table-agnostic, so the star now keeps the
query's own FROM table (m[1]) and the list append keeps it too (m[2]).
The new block pins: a cross-table column click lands in the SELECT list
(never at the start with only a space), the same-table behaviour from
Repair 49 is unchanged, and the sidebar tree + History scrollbars are
hidden while scrolling still works.
"""
import io

P = 'tests/test.js'
s = io.open(P, encoding='utf-8').read()

old_star_assert = """    assert.ok(js.includes("'SELECT '+col+' FROM '+table+(m[2]||'')"), 'the star is replaced and the trailing clause (LIMIT / WHERE / ;) is kept (Repair 49)');"""
assert old_star_assert in s, 'Repair 49 star assertion not found'
new_star_assert = """    assert.ok(js.includes("'SELECT '+col+' FROM '+m[1]+(m[2]||'')"), "the star is replaced and the query's own FROM table is kept (Repair 50 — table-agnostic)");"""
s = s.replace(old_star_assert, new_star_assert, 1)

old_list_assert = """    assert.ok(js.includes("box.value='SELECT '+m2[1].trim()+', '+col+' FROM '+table+(m2[3]||'');"), 'a later column click appends ", col" to the SELECT list, before FROM (Repair 49)');"""
assert old_list_assert in s, 'Repair 49 list assertion not found'
new_list_assert = """    assert.ok(js.includes("box.value='SELECT '+m2[1].trim()+', '+col+' FROM '+m2[2]+(m2[3]||'');"), 'a later column click appends ", col" to the SELECT list, keeping the query FROM table (Repair 50 — table-agnostic)');"""
s = s.replace(old_list_assert, new_list_assert, 1)

assert "describe('Repair 50" not in s, 'Repair 50 block already present'
assert s.rstrip().endswith('});'), 'tests/test.js does not end with a describe close'

block = """
describe('Repair 50 — cross-table column clicks land in the SELECT list + hidden sidebar scrollbars', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  test('1. a column click lands in the SELECT list whichever table it belongs to', () => {
    assert.ok(js.includes("if(m){ box.value='SELECT '+col+' FROM '+m[1]+(m[2]||'');"), 'the star case replaces the * and keeps the query FROM table (Repair 50)');
    assert.ok(!js.includes('m[1].toLowerCase()===table'), 'the star-case table-match guard is gone (Repair 50)');
    assert.ok(js.includes("box.value='SELECT '+m2[1].trim()+', '+col+' FROM '+m2[2]+(m2[3]||'');"), 'a later column click appends ", col" keeping the query FROM table (Repair 50)');
    assert.ok(!js.includes('m2[2].toLowerCase()===table'), 'the list-case table-match guard is gone (Repair 50)');
    assert.ok(js.includes("if(list.includes(col.toLowerCase())){ box.focus(); return; }"), 'clicking a column already in the list is still a no-op (Repair 50 — duplicate check kept)');
    assert.ok(js.includes('dbInsertColumn(qBox, parts[0], parts[1]); syncEditor();'), 'the column-click handler still re-syncs the highlight and gutter after the insert (Repair 50)');
    assert.ok(js.includes("qBox.value='SELECT * FROM '+x.dataset.dbt;"), 'clicking a table NAME still builds SELECT * FROM <table> (Repair 50 — unchanged)');
  });
  test('2. the DB Studio sidebar scrolls with no visible scrollbar', () => {
    assert.ok(css.includes('.db-side .db-tree-body{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;scrollbar-width:none}'), 'the tree body hides its scrollbar (Repair 50)');
    assert.ok(css.includes('.db-side .db-tree-body::-webkit-scrollbar{display:none}'), 'the tree body hides its WebKit scrollbar (Repair 50)');
    assert.ok(css.includes('.db-side #db-hist{flex-shrink:0;max-height:132px;overflow-y:auto;overflow-x:hidden;scrollbar-width:none}'), 'the History list hides its scrollbar (Repair 50)');
    assert.ok(css.includes('.db-side #db-hist::-webkit-scrollbar{display:none}'), 'the History list hides its WebKit scrollbar (Repair 50)');
    assert.ok(css.includes('.db-side .db-tree-body{flex:1;min-height:0;overflow-y:auto;'), 'the tree still scrolls vertically — only the bar is hidden (Repair 50)');
  });
});
"""
s = s.rstrip() + '\n' + block
io.open(P, 'w', encoding='utf-8').write(s)
print('tests/test.js: Repair 49 assertions updated + Repair 50 block added')
