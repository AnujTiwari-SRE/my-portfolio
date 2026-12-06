/* Runtime check for Repair 49 (column clicks no longer glue onto the query
   + tree-row icons).
   Runs the REAL eval'd code from js/app.js against mocks (node, no browser).
   Run: node scripts/check_repair49_runtime.js */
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
   Repair 48 harnesses do. */
const dbSlice = js.slice(js.indexOf('function dbTables(){'), js.indexOf('function openDBStudio(){'));
eval(dbSlice); // eslint-disable-line no-eval

/* ================= 1. dbInsertColumn: the reported bug, fixed ================= */
function mkBox(value, pos) {
  const p = (pos == null ? value.length : pos);
  return {
    value: value, selectionStart: p, selectionEnd: p,
    focus() {}, setSelectionRange(s, e) { this.selectionStart = s; this.selectionEnd = e; },
  };
}
/* The exact query from the user's screenshot: clicking name, category,
   period, role, company glued them onto "LIMIT 5". */
let box = mkBox('SELECT * FROM projects LIMIT 5');
dbInsertColumn(box, 'projects', 'name');
ok(box.value === 'SELECT name FROM projects LIMIT 5', 'click 1 on SELECT * FROM projects LIMIT 5 replaces the * with the column (was: LIMIT 5name)');
dbInsertColumn(box, 'projects', 'category');
ok(box.value === 'SELECT name, category FROM projects LIMIT 5', 'click 2 appends ", category" to the SELECT list');
dbInsertColumn(box, 'projects', 'slug');
ok(box.value === 'SELECT name, category, slug FROM projects LIMIT 5', 'click 3 extends the list again, LIMIT kept');
dbInsertColumn(box, 'projects', 'name');
ok(box.value === 'SELECT name, category, slug FROM projects LIMIT 5', 'clicking a column already in the list is a no-op (no duplicate)');
ok(!/LIMIT 5\w/.test(box.value) && !/5name/.test(box.value), 'no glued token anywhere in the query');

box = mkBox('SELECT slug, stack FROM projects WHERE stack LIKE \'%Go%\'');
dbInsertColumn(box, 'projects', 'url');
ok(box.value === 'SELECT slug, stack, url FROM projects WHERE stack LIKE \'%Go%\'', 'extending a list keeps the WHERE clause');
box = mkBox('SELECT * FROM projects LIMIT 5;');
dbInsertColumn(box, 'projects', 'name');
ok(box.value === 'SELECT name FROM projects LIMIT 5;', 'the trailing semicolon is kept');
box = mkBox('select * from projects limit 5');
dbInsertColumn(box, 'projects', 'name');
ok(box.value === 'SELECT name FROM projects limit 5', 'lowercase query: star replaced, trailing clause kept as-is');
box = mkBox('SELECT * FROM projects');
dbInsertColumn(box, 'projects', 'name');
ok(box.value === 'SELECT name FROM projects', 'plain SELECT * FROM <table> still works');

/* Repair 50: a column of ANOTHER table now takes the star/list path too —
   the star case is table-agnostic, so clicking skills.name on
   "SELECT * FROM projects LIMIT 5" replaces the * (it no longer falls
   through to the raw cursor insert). */
box = mkBox('SELECT * FROM experience'); // column of another table
dbInsertColumn(box, 'projects', 'slug');
ok(box.value === 'SELECT slug FROM experience', 'cross-table column click: the star is replaced, the query FROM table is kept (Repair 50)');
/* Fallback (Repair 50 — unchanged): no * and no plain list to extend —
   insert at the cursor with a space, never glued. */
box = mkBox('SELECT count(*) FROM projects');
dbInsertColumn(box, 'projects', 'slug');
ok(box.value === 'SELECT count(*) FROM projects slug', 'non-plain SELECT list: fallback inserts with a space');
box = mkBox('SELECT name FROM projects LIMIT 5', 7); // cursor mid-query, right after "SELECT "
dbInsertColumn(box, 'experience', 'period');
ok(box.value === 'SELECT name, period FROM projects LIMIT 5', 'cross-table click on a plain list appends ", period" to the list (Repair 50)');
box = mkBox('SELECT slug FROM projects', 6); // cursor right after "SELECT" (no trailing space)
dbInsertColumn(box, 'experience', 'role');
ok(box.value === 'SELECT slug, role FROM projects', 'cross-table click appends to the list regardless of cursor position (Repair 50)');
box = mkBox('SELECT * FROM experience '); // cursor at the end, after a space
dbInsertColumn(box, 'projects', 'slug');
ok(box.value === 'SELECT slug FROM experience ', 'cross-table star click: trailing space kept with the trailing clause (Repair 50)');
box = mkBox('SELECT * FROM experience', 7); // cursor mid-query, right before the *
dbInsertColumn(box, 'projects', 'slug');
ok(box.value === 'SELECT slug FROM experience', 'cross-table star click replaces the * wherever the cursor sits (Repair 50)');
box = mkBox('', 0);
dbInsertColumn(box, 'projects', 'slug');
ok(box.value === 'slug', 'empty editor: the column is inserted bare');

/* Table-name click still builds the query (delegated handler, source check
   as in the Repair 48 harness — openDBStudio needs a DOM). */
const clickStart = js.indexOf('b._dbClick=(e)=>{');
const clickEnd = js.indexOf("b.addEventListener('click', b._dbClick);", clickStart);
const clickFn = js.slice(clickStart, clickEnd);
ok(clickFn.indexOf("qBox.value='SELECT * FROM '+x.dataset.dbt;") !== -1, 'the table-name branch still builds SELECT * FROM <table>');
ok(clickFn.indexOf('dbInsertColumn(qBox, parts[0], parts[1]); syncEditor();') !== -1, 'the column branch still inserts then re-syncs the highlight and gutter');
ok(clickFn.indexOf('[data-dbtoggle]') !== -1 && clickFn.indexOf('[data-dbtoggle]') < clickFn.indexOf('[data-dbt]'), 'the chevron toggle branch still runs before the table-name branch');

/* ================= 2. the tree: every row has its icon ================= */
let tree = dbTreeHTML();
/* NOTE: every group head also holds the collapse chevron (an <svg>), so the
   row-icon checks look for the .db-ic wrapper / the icon's own markup, not
   just any <svg>. */
const headOf = (id) => {
  const m = tree.match(new RegExp('data-dbg="' + id + '"><div class="db-node db-parent">([\\s\\S]*?)</div><div class="db-children">'));
  return m ? m[1] : null;
};
ok(headOf('dbs') && headOf('dbs').includes('db-ic') && headOf('dbs').includes('ellipse cx="12" cy="5.5"') && headOf('dbs').includes('Databases'), 'Databases row carries the database icon');
ok(headOf('portfolio') && headOf('portfolio').includes('db-ic') && headOf('portfolio').includes('ellipse cx="12" cy="5.5"') && headOf('portfolio').includes('portfolio'), 'portfolio row carries the database icon');
ok(headOf('schemas') && headOf('schemas').includes('db-ic-purple') && headOf('schemas').includes('circle cx="6" cy="6"') && headOf('schemas').includes('Schemas'), 'Schemas row carries the purple branch icon');
ok(headOf('public') && headOf('public').includes('db-ic-purple') && headOf('public').includes('M2 1c-.554688') && headOf('public').includes('public'), 'public row carries the purple grid icon');
ok(headOf('tables') && headOf('tables').includes('db-ic') && headOf('tables').includes('fill="#3E8FD0"') && headOf('tables').includes('Tables'), 'Tables row carries the blue folder icon');
ok(headOf('views') && headOf('views').includes('db-ic') && headOf('views').includes('M12 8.5v7M8.5 12h7') && headOf('views').includes('Views'), 'Views row carries the circle-plus icon');
ok(headOf('funcs') && headOf('funcs').includes('db-ic-blue') && headOf('funcs').includes('>Fx<') && headOf('funcs').includes('Functions'), 'Functions row carries the blue Fx icon');
ok(headOf('relviews') && headOf('relviews').includes('db-ic') && headOf('relviews').includes('x="8.5" y="8.5"') && headOf('relviews').includes('Relational Views'), 'Relational Views row carries the copy icon');
ok(headOf('conn') && !headOf('conn').includes('db-ic') && headOf('conn').includes('Connections'), 'Connections keeps no row icon (chevron + label, as in the image)');
ok(headOf('local') && headOf('local').includes('db-dot') && headOf('local').includes('ciago_local (in-memory)'), 'the connection keeps its green dot');
const tblBtns = tree.match(/<button class="db-tbl"[^>]*>[\s\S]*?<\/button>/g) || [];
ok(tblBtns.length === 3, 'three table buttons (projects, experience, skills)');
ok(tblBtns.every(b => b.includes('db-ic-blue') && b.includes('<svg')), 'every table button carries the blue table icon');
ok(tblBtns.some(b => b.includes('data-dbt="projects"') && b.includes('projects')), 'projects button intact');
const colBtns = tree.match(/<button class="db-col"[^>]*>[\s\S]*?<\/button>/g) || [];
ok(colBtns.length === 9, 'nine column buttons (4 projects + 3 experience + 2 skills)');
ok(colBtns.every(b => !b.includes('<svg')), 'column rows render no icon, as in the image');
ok(tree.indexOf('users') === -1 && tree.indexOf('orders') === -1, 'no fictional tables from the reference image');
ok(css.includes('.db-ic{flex:none;width:16px;height:16px;') && css.includes('.db-ic-blue{color:#60a5fa}') && css.includes('.db-ic-purple{color:#b46bff}'), 'the icon box + blue/purple colour classes exist');

/* Chevron toggle still works (same re-eval pattern as the Repair 48 harness). */
eval(dbSlice + '\n dbCollapsed["tables"] = true;'); // eslint-disable-line no-eval
tree = dbTreeHTML();
ok(tree.includes('<div class="db-group collapsed" data-dbg="tables">'), 'collapsing Tables still marks its group collapsed');
ok(tree.includes('data-dbt="projects"'), 'a collapsed group still keeps its table buttons in the HTML');
eval(dbSlice); // reset: fresh dbCollapsed
tree = dbTreeHTML();
ok(!tree.includes('collapsed'), 'toggling back expands everything again');
ok(tree.includes('data-dbtoggle="conn"') && tree.includes('data-dbtoggle="tbl:skills"'), 'chevrons intact on every parent node');

console.log('\nAll Repair 49 runtime checks passed (' + pass + ' checks).');
