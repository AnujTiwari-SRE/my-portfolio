/* Runtime check for the Step 5 polish (PDF pager, Browser polish, DB Studio
   polish, CoveStack polish). Extracts the real helpers from js/app.js and
   runs them against mocks. Run: node scripts/check_step5_polish_runtime.js */
const fs = require('fs');
const assert = require('node:assert');
let pass = 0;
function ok(c, msg) { assert.ok(c, msg); pass++; console.log('PASS  ' + msg); }
const js = fs.readFileSync('js/app.js', 'utf8');
const css = fs.readFileSync('css/styles.css', 'utf8');

/* Extract a source range and eval it, returning the named bindings. */
function grab(startMarker, endMarker, retExpr) {
  const s = js.indexOf(startMarker);
  const e = js.indexOf(endMarker, s);
  if (s < 0 || e < 0) throw new Error('marker not found: ' + startMarker + ' / ' + endMarker);
  return eval(js.slice(s, e) + '\n;(' + retExpr + ')');
}

/* The helpers below use the global esc(); provide the real implementation. */
global.esc = (s) => String(s == null ? '' : s).replace(/[&<>\"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* --- source-level: the polish is in place --- */
ok(js.includes('function pdfPageClamp(p)'), 'pdfPageClamp exists');
ok(js.includes('id="pdf-page-lbl"'), 'the Page X / 2 indicator exists');
ok(js.includes('function brProgress(win, on)'), 'brProgress exists');
ok(js.includes('function browserHostInfo(url)'), 'browserHostInfo exists');
ok(js.includes('class="br-tiles"'), 'bookmark tiles exist');
ok(js.includes('class="br-badge"'), 'the Blocked badge exists');
ok(js.includes('function dbToCSV(cols, rows)'), 'dbToCSV exists');
ok(js.includes('function dbInsertColumn(box, table, col)'), 'dbInsertColumn exists');
ok(js.includes('function covestackCost(droplets)'), 'covestackCost exists');
ok(js.includes('function covestackStatusPill(st)'), 'covestackStatusPill exists');
ok(css.includes('.br-progress{') && css.includes('@keyframes br-prog'), 'the progress bar CSS exists');
ok(css.includes('.cs-pill{') && css.includes('@keyframes cs-spin'), 'the status pill + spinner CSS exists');
ok(!/backdrop-filter/.test(css.slice(css.indexOf('Step 5 polish'))), 'no backdrop-filter in the new polish CSS');

/* --- PDF mapping (pdftotext truth) + clamp --- */
const pdf = grab('const PDF_SECTIONS=', 'function openPDFViewer', '{PDF_SECTIONS, PDF_PAGES, pdfPageClamp, pdfScaleFor}');
ok(pdf.PDF_PAGES === 2, 'the PDF has 2 pages');
const expect = [['Summary', 1], ['Skills', 1], ['Experience', 1], ['Projects', 1], ['Leadership', 2], ['Education', 2]];
ok(JSON.stringify(pdf.PDF_SECTIONS) === JSON.stringify(expect), 'the sidebar is the 6 real sections in PDF order (p1: Summary/Skills/Experience/Projects; p2: Leadership/Education)');
ok(pdf.pdfPageClamp(0) === 1, 'Prev on page 1 clamps to 1');
ok(pdf.pdfPageClamp(1) === 1, 'page 1 stays 1');
ok(pdf.pdfPageClamp(2) === 2, 'page 2 stays 2');
ok(pdf.pdfPageClamp(3) === 2, 'Next on page 2 clamps to 2');
ok(pdf.pdfPageClamp(99) === 2, 'a huge page clamps to 2');
ok(pdf.pdfPageClamp(NaN) === 1, 'a non-number page clamps to 1');
const mockPdfPage = { getViewport: () => ({ width: 595 }) };
ok(Math.abs(pdf.pdfScaleFor('fit', mockPdfPage, 300) - 300 / 595) < 1e-9, 'Fit scales the A4 page to the frame width');
ok(Math.abs(pdf.pdfScaleFor(100, mockPdfPage, 300) - 96 / 72) < 1e-9, 'zoom 100 renders at 96/72');

/* --- Browser hostname / initial --- */
const br = grab('function browserHostInfo', 'function browserHomeHTML', 'browserHostInfo');
const gh = br('https://github.com/AnujTiwari-SRE');
ok(gh.host === 'github.com' && gh.letter === 'G', 'github.com -> host github.com, initial G');
const gg = br('https://www.google.com/search?q=x');
ok(gg.host === 'www.google.com' && gg.letter === 'G', 'www.google.com -> initial G (www. stripped for the letter)');
const ci = br('https://ciagotech.com');
ok(ci.host === 'ciagotech.com' && ci.letter === 'C', 'ciagotech.com -> initial C');
ok(typeof gh.hue === 'number' && gh.hue >= 0 && gh.hue < 360, 'the hue is a valid 0-359 value');
ok(br('https://github.com/AnujTiwari-SRE').hue === gh.hue, 'the same hostname always gets the same hue');
ok(br('https://example.com').letter === 'E', 'example.com -> initial E');
ok(br('https://duckduckgo.com/').host === 'duckduckgo.com', 'duckduckgo.com -> host duckduckgo.com');

/* --- DB Studio: CSV, schema insert, history --- */
const db = grab('function dbToCSV', 'function openDBStudio', '{dbToCSV, dbInsertColumn, dbPushHistory, getHistory:()=>dbHistory}');
const csv = db.dbToCSV(['slug', 'stack'], [{ slug: 'a', stack: 'Go, Rust' }, { slug: 'b', stack: 'He said "hi"' }, { slug: 'c', stack: null }]);
ok(csv === 'slug,stack\na,"Go, Rust"\nb,"He said ""hi"""\nc,', 'CSV quotes fields with commas, doubles embedded quotes, and empties nulls');
const csv2 = db.dbToCSV(['name', 'category'], [{ name: 'Go', category: 'Languages' }]);
ok(csv2 === 'name,category\nGo,Languages', 'a plain result exports as plain CSV');
function mockBox(value, sel) {
  return { value: value, selectionStart: sel || 0, selectionEnd: sel || 0, focus() {}, setSelectionRange(s, e) { this.selectionStart = s; this.selectionEnd = e; } };
}
let box = mockBox('SELECT * FROM projects', 0);
db.dbInsertColumn(box, 'projects', 'slug');
ok(box.value === 'SELECT slug FROM projects', 'clicking a column replaces * with it');
box = mockBox('SELECT slug FROM projects', 0);
db.dbInsertColumn(box, 'projects', 'stack');
ok(box.value === 'SELECT slug, stack FROM projects', 'clicking a second column appends it to the list');
box = mockBox('SELECT slug FROM projects', 0);
db.dbInsertColumn(box, 'projects', 'slug');
ok(box.value === 'SELECT slug FROM projects', 'clicking a column already in the list changes nothing');
box = mockBox('SELECT slug FROM projects WHERE stack LIKE \'%Go%\'', 0);
db.dbInsertColumn(box, 'projects', 'name');
ok(box.value === 'SELECT slug, name FROM projects WHERE stack LIKE \'%Go%\'', 'appending a column keeps the WHERE clause');
box = mockBox('', 0);
db.dbInsertColumn(box, 'projects', 'slug');
ok(box.value === 'slug', 'with no SELECT to extend, the column is inserted at the cursor');
db.dbPushHistory('SELECT * FROM projects');
db.dbPushHistory('SELECT * FROM skills');
db.dbPushHistory('SELECT * FROM projects');
ok(JSON.stringify(db.getHistory()) === JSON.stringify(['SELECT * FROM projects', 'SELECT * FROM skills']), 'history dedupes and moves the re-run query to the front');
for (let i = 0; i < 9; i++) db.dbPushHistory('SELECT * FROM t' + i);
ok(db.getHistory().length === 8 && db.getHistory()[0] === 'SELECT * FROM t8', 'history keeps only the last 8 queries');

/* --- CoveStack: cost, IP, uptime, pills --- */
const cs = grab('const COVESTACK_RATES=', 'function covestackLoad', '{COVESTACK_RATES, covestackCost, covestackIp, covestackUptime, covestackStatusPill}');
ok(cs.COVESTACK_RATES.small.rate === 0.02 && cs.COVESTACK_RATES.medium.rate === 0.05 && cs.COVESTACK_RATES.large.rate === 0.10, 'the demo rates are small $0.02/h, medium $0.05/h, large $0.10/h');
const droplets = [
  { size: 'small', status: 'running' },
  { size: 'medium', status: 'running' },
  { size: 'large', status: 'stopped' },
];
const c = cs.covestackCost(droplets);
ok(c.droplets === 3 && c.running === 2 && c.vcpu === 7, '3 droplets, 2 running, 7 vCPUs (1+2+4)');
ok(c.hourly === 0.17, 'hourly $0.17 (0.02+0.05+0.10)');
ok(c.monthly === 124.1, 'monthly $124.10 (0.17 x 730 hours)');
const c0 = cs.covestackCost([]);
ok(c0.droplets === 0 && c0.running === 0 && c0.vcpu === 0 && c0.monthly === 0, 'no droplets -> zero cost');
ok(cs.covestackIp('10.0.0.0/24', 1) === '10.0.0.11', 'droplet 1 in subnet 0 gets 10.0.0.11');
ok(cs.covestackIp('10.0.3.0/24', 5) === '10.0.3.15', 'droplet 5 in subnet 3 gets 10.0.3.15');
const now = Date.now();
ok(cs.covestackUptime(now - 45000) === '45s', '45s uptime');
ok(cs.covestackUptime(now - 125000) === '2m 5s', '125s uptime is 2m 5s');
ok(cs.covestackUptime(now - 3720000) === '1h 2m', '3720s uptime is 1h 2m');
const runPill = cs.covestackStatusPill('running');
ok(runPill.includes('cs-pill cs-run') && runPill.includes('Running'), 'running pill is green with Running');
const provPill = cs.covestackStatusPill('provisioning');
ok(provPill.includes('cs-pill cs-prov') && provPill.includes('cs-spin') && provPill.includes('Provisioning'), 'provisioning pill is amber with a spinner');
const stopPill = cs.covestackStatusPill('stopped');
ok(stopPill.includes('cs-pill cs-stop') && stopPill.includes('Stopped'), 'stopped pill is grey with Stopped');

console.log('\nAll Step 5 polish runtime checks passed (' + pass + ' checks).');
