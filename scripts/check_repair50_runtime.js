/* Runtime check for Repair 50 (cross-table column clicks land in the SELECT
   list + hidden DB Studio sidebar scrollbars).
   Runs the REAL eval'd code from js/app.js against mocks (node, no browser).
   Run: node scripts/check_repair50_runtime.js */
const fs = require('fs');
const assert = require('node:assert');
let pass = 0;
function ok(c, msg) { assert.ok(c, msg); pass++; console.log('PASS  ' + msg); }
const js = fs.readFileSync('js/app.js', 'utf8');
const css = fs.readFileSync('css/styles.css', 'utf8');

/* --- Real data, as the app reads it --- */
const D = {
  projects: JSON.parse(fs.readFileSync('data/projects.json', 'utf8')),
  experience: JSON.parse(fs.readFileSync('data/experience.json', 'utf8')),
  skills: JSON.parse(fs.readFileSync('data/skills.json', 'utf8')),
};
const escStart = js.indexOf('const esc = ') + 'const esc = '.length;
const esc = eval(js.slice(escStart, js.indexOf('\n', escStart))); // eslint-disable-line no-eval

/* Eval the REAL ICONS + icon() so the tree renders the real icons. */
eval(js.slice(js.indexOf('const ICONS={'), js.indexOf('/* ---------- Aero icons'))); // eslint-disable-line no-eval
ok(typeof icon === 'function' && icon('database').includes('<svg') && icon('dbtable').includes('<svg'), 'the real ICONS + icon() are loaded (database, dbtable)');

/* Eval the real DB layer (dbTables..dbTermPush), as the Repair 46 revised /
   Repair 48 / Repair 49 harnesses do. */
const dbSlice = js.slice(js.indexOf('function dbTables(){'), js.indexOf('function openDBStudio(){'));
eval(dbSlice); // eslint-disable-line no-eval

/* ================= 1. the exact screenshot scenario ================= */
function mkBox(value, pos) {
  const p = (pos == null ? value.length : pos);
  return {
    value: value, selectionStart: p, selectionEnd: p,
    focus() {}, setSelectionRange(s, e) { this.selectionStart = s; this.selectionEnd = e; },
  };
}
/* The user's screenshot History: "name SELECT * FROM projects LIMIT 5" —
   clicking skills.name on a projects query dropped "name" at the start
   with only a space. Repair 50: the column lands in the SELECT list. */
let box = mkBox('SELECT * FROM projects LIMIT 5');
dbInsertColumn(box, 'skills', 'name');
ok(box.value === 'SELECT name FROM projects LIMIT 5', 'screenshot scenario: skills.name on SELECT * FROM projects LIMIT 5 replaces the * (was: "name SELECT * FROM projects LIMIT 5")');
ok(box.value.indexOf('name SELECT') === -1, 'the broken "name SELECT ..." form never appears');
dbInsertColumn(box, 'skills', 'category');
ok(box.value === 'SELECT name, category FROM projects LIMIT 5', 'second cross-table click appends ", category" to the SELECT list');
dbInsertColumn(box, 'experience', 'role');
ok(box.value === 'SELECT name, category, role FROM projects LIMIT 5', 'third cross-table click extends the list again, LIMIT kept');
dbInsertColumn(box, 'skills', 'name');
ok(box.value === 'SELECT name, category, role FROM projects LIMIT 5', 'clicking a column already in the list is a no-op (no duplicate)');
ok(!/LIMIT 5\w/.test(box.value) && !/5name/.test(box.value), 'no glued token anywhere in the query');

/* Cross-table on a WHERE query: list extends, WHERE kept. */
box = mkBox('SELECT slug, stack FROM projects WHERE stack LIKE \'%Go%\'');
dbInsertColumn(box, 'experience', 'role');
ok(box.value === 'SELECT slug, stack, role FROM projects WHERE stack LIKE \'%Go%\'', 'cross-table click extends a list and keeps the WHERE clause');

/* ================= 2. same-table cases from Repair 49, unchanged ================= */
box = mkBox('SELECT * FROM projects LIMIT 5');
dbInsertColumn(box, 'projects', 'name');
ok(box.value === 'SELECT name FROM projects LIMIT 5', 'same-table click 1 still replaces the * (Repair 49)');
dbInsertColumn(box, 'projects', 'category');
ok(box.value === 'SELECT name, category FROM projects LIMIT 5', 'same-table click 2 still appends to the list (Repair 49)');
box = mkBox('SELECT * FROM projects LIMIT 5;');
dbInsertColumn(box, 'projects', 'name');
ok(box.value === 'SELECT name FROM projects LIMIT 5;', 'the trailing semicolon is kept (Repair 49)');
box = mkBox('select * from projects limit 5');
dbInsertColumn(box, 'projects', 'name');
ok(box.value === 'SELECT name FROM projects limit 5', 'lowercase query: star replaced, trailing clause kept as-is (Repair 49)');
box = mkBox('SELECT * FROM projects');
dbInsertColumn(box, 'projects', 'name');
ok(box.value === 'SELECT name FROM projects', 'plain SELECT * FROM <table> still works (Repair 49)');

/* ================= 3. fallback still never glues ================= */
/* Genuine fallback cases: no * and no plain list to extend. */
box = mkBox('SELECT count(*) FROM projects');
dbInsertColumn(box, 'projects', 'slug');
ok(box.value === 'SELECT count(*) FROM projects slug', 'non-plain SELECT list: fallback inserts with a space (Repair 49)');
box = mkBox('SELECT count(*) FROM projects', 7); // cursor mid-query, right after "SELECT "
dbInsertColumn(box, 'projects', 'slug');
ok(box.value === 'SELECT slug count(*) FROM projects', 'mid-query cursor on a non-plain list: space after the inserted column, never glued');
box = mkBox('', 0);
dbInsertColumn(box, 'projects', 'slug');
ok(box.value === 'slug', 'empty editor: the column is inserted bare (Repair 49)');
box = mkBox('WHERE stack LIKE \'%Go%\'', 0);
dbInsertColumn(box, 'projects', 'slug');
ok(box.value === 'slug WHERE stack LIKE \'%Go%\'', 'a query with no SELECT at all: fallback inserts at the cursor with a space after');
ok(!/slugWHERE/.test(box.value), 'no glued token in the fallback result');

/* Table-name click still builds the query (delegated handler, source check
   as in the Repair 48 / Repair 49 harnesses — openDBStudio needs a DOM). */
const clickStart = js.indexOf('b._dbClick=(e)=>{');
const clickEnd = js.indexOf("b.addEventListener('click', b._dbClick);", clickStart);
const clickFn = js.slice(clickStart, clickEnd);
ok(clickFn.indexOf("qBox.value='SELECT * FROM '+x.dataset.dbt;") !== -1, 'the table-name branch still builds SELECT * FROM <table>');
ok(clickFn.indexOf('dbInsertColumn(qBox, parts[0], parts[1]); syncEditor();') !== -1, 'the column branch still inserts then re-syncs the highlight and gutter');
ok(clickFn.indexOf('[data-dbtoggle]') !== -1 && clickFn.indexOf('[data-dbtoggle]') < clickFn.indexOf('[data-dbt]'), 'the chevron toggle branch still runs before the table-name branch');

/* Chevron toggle still works (same re-eval pattern as the Repair 48 / 49 harnesses). */
eval(dbSlice + '\n dbCollapsed["tables"] = true;'); // eslint-disable-line no-eval
let tree = dbTreeHTML();
ok(tree.includes('<div class="db-group collapsed" data-dbg="tables">'), 'collapsing Tables still marks its group collapsed');
ok(tree.includes('data-dbt="projects"'), 'a collapsed group still keeps its table buttons in the HTML');
eval(dbSlice); // reset: fresh dbCollapsed
tree = dbTreeHTML();
ok(!tree.includes('collapsed'), 'toggling back expands everything again');
ok(tree.includes('data-dbtoggle="conn"') && tree.includes('data-dbtoggle="tbl:skills"'), 'chevrons intact on every parent node');

/* ================= 4. hidden sidebar scrollbars ================= */
ok(css.includes('.db-side .db-tree-body{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;scrollbar-width:none}'), 'the tree body hides its scrollbar but keeps overflow-y:auto');
ok(css.includes('.db-side .db-tree-body::-webkit-scrollbar{display:none}'), 'the tree body hides its WebKit scrollbar');
ok(css.includes('.db-side #db-hist{flex-shrink:0;max-height:132px;overflow-y:auto;overflow-x:hidden;scrollbar-width:none}'), 'the History list hides its scrollbar but keeps overflow-y:auto');
ok(css.includes('.db-side #db-hist::-webkit-scrollbar{display:none}'), 'the History list hides its WebKit scrollbar');
ok(!css.includes('.db-side .db-tree-body{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden}'), 'the old unhidden tree-body rule is gone');
ok(!css.includes('.db-side #db-hist{flex-shrink:0;max-height:132px;overflow-y:auto;overflow-x:hidden}'), 'the old unhidden History rule is gone');

console.log('\nAll Repair 50 runtime checks passed (' + pass + ' checks).');
