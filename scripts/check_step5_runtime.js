/* Runtime check for Step 5 (Browser, DB Studio, CoveStack, PDF viewer).
   Extracts the real pure helpers from js/app.js (SQL parser/benchmark,
   CoveStack state, PDF fragment builder, Browser detector/URL normaliser)
   and runs them against mocks, proving they work end-to-end.
   Run: node scripts/check_step5_runtime.js */
const fs = require('fs');
const path = require('path');
const assert = require('node:assert');
let pass = 0;
function ok(c, msg) { assert.ok(c, msg); pass++; console.log('PASS  ' + msg); }
const ROOT = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');
const D = {
  profile: JSON.parse(fs.readFileSync(path.join(ROOT, 'data/profile.json'), 'utf8')),
  projects: JSON.parse(fs.readFileSync(path.join(ROOT, 'data/projects.json'), 'utf8')),
  experience: JSON.parse(fs.readFileSync(path.join(ROOT, 'data/experience.json'), 'utf8')),
  education: JSON.parse(fs.readFileSync(path.join(ROOT, 'data/education.json'), 'utf8')),
  skills: JSON.parse(fs.readFileSync(path.join(ROOT, 'data/skills.json'), 'utf8')),
  socials: JSON.parse(fs.readFileSync(path.join(ROOT, 'data/socials.json'), 'utf8')),
  opensource: JSON.parse(fs.readFileSync(path.join(ROOT, 'data/opensource.json'), 'utf8')),
  system: JSON.parse(fs.readFileSync(path.join(ROOT, 'data/system.json'), 'utf8')),
  company: JSON.parse(fs.readFileSync(path.join(ROOT, 'data/company.json'), 'utf8')),
};

/* --- brace-matching extractor (skips strings + comments) --- */
function extractDecl(src, marker) {
  const start = src.indexOf(marker);
  if (start < 0) throw new Error('not found: ' + marker);
  let i = src.indexOf('{', start);
  if (i < 0) throw new Error('no brace for: ' + marker);
  let depth = 0, state = null, j = i;
  while (j < src.length) {
    const ch = src[j], nx = src[j + 1];
    if (state === "'" || state === '"' || state === '`') {
      if (ch === '\\') { j += 2; continue; }
      if (ch === state) state = null;
      j++; continue;
    }
    if (state === '//') { if (ch === '\n') state = null; j++; continue; }
    if (state === '/*') { if (ch === '*' && nx === '/') { state = null; j += 2; continue; } j++; continue; }
    if (ch === '/' && nx === '/') { state = '//'; j += 2; continue; }
    if (ch === '/' && nx === '*') { state = '/*'; j += 2; continue; }
    if (ch === "'" || ch === '"' || ch === '`') { state = ch; j++; continue; }
    if (ch === '{') depth++;
    else if (ch === '}') { depth--; if (depth === 0) return src.slice(start, j + 1); }
    j++;
  }
  throw new Error('unbalanced braces for: ' + marker);
}

/* --- mocks --- */
const lsStore = new Map();
const localStorage = {
  getItem: (k) => (lsStore.has(k) ? lsStore.get(k) : null),
  setItem: (k, v) => lsStore.set(k, String(v)),
  removeItem: (k) => lsStore.delete(k),
};

/* --- extract + eval the real helpers --- */
/* const values (arrays/objects) cannot be eval'd as declarations — a const
   inside eval stays in that eval's scope — so read the literal and assign it
   here, where the extracted functions (which leak to module scope) can see it. */
function constVal(marker) {
  const start = js.indexOf(marker);
  if (start < 0) throw new Error('not found: ' + marker);
  const eq = js.indexOf('=', start);
  const end = js.indexOf(';\n', eq);
  return eval('(' + js.slice(eq + 1, end) + ')');
}
const COVESTACK_VPC_POOL = constVal('const COVESTACK_VPC_POOL=');
const COVESTACK_SIZES = constVal('const COVESTACK_SIZES=');
const PDF_SECTIONS = constVal('const PDF_SECTIONS=');
eval(extractDecl(js, 'function dbTables('));
eval(extractDecl(js, 'function dbQuery('));
eval(extractDecl(js, 'function dbBench('));
eval(extractDecl(js, 'function covestackLoad('));
eval(extractDecl(js, 'function covestackSave('));
eval(extractDecl(js, 'function covestackCreate('));
eval(extractDecl(js, 'function covestackIp(')); /* polish: covestackCreate now assigns an IP via covestackIp */
eval(extractDecl(js, 'function covestackSetStatus('));
eval(extractDecl(js, 'function covestackDelete('));
eval(extractDecl(js, 'function covestackNodes('));
eval(extractDecl(js, 'function pdfScaleFor('));
eval(extractDecl(js, 'function browserFrameBlocked('));
eval(extractDecl(js, 'function browserNavURL('));

/* ---------- DB Studio: SQL parser ---------- */
const all = dbQuery('SELECT * FROM projects');
ok(all.ok && all.rows.length === 10, 'SELECT * FROM projects returns all 10 real projects (got ' + all.rows.length + ')');
ok(all.cols.join(',') === 'slug,name,stack,url', 'projects columns are slug,name,stack,url');
const go = dbQuery("SELECT slug, stack FROM projects WHERE stack LIKE '%Go%' LIMIT 5");
ok(go.ok && go.rows.length >= 2 && go.rows.length <= 5, 'WHERE stack LIKE %Go% LIMIT 5 returns 2-5 rows (got ' + go.rows.length + ')');
ok(go.rows.every(r => r.stack.includes('Go')), 'every LIKE row really contains Go');
ok(Object.keys(go.rows[0]).join(',') === 'slug,stack', 'column projection returns only the requested columns');
const be = dbQuery("SELECT name FROM skills WHERE category = 'Backend' LIMIT 10");
ok(be.ok && be.rows.length === 9, 'WHERE category = Backend returns the 9 real Backend skills (got ' + be.rows.length + ')');
ok(be.rows.some(r => r.name === 'Node.js'), 'Backend skills include Node.js');
const exp = dbQuery('SELECT * FROM experience');
ok(exp.ok && exp.rows.length === 4 && exp.rows[0].company === 'Ciago Technologies', 'experience table has the 4 real roles, first is Ciago Technologies');
const badTable = dbQuery('SELECT * FROM users');
ok(!badTable.ok && /unknown table/.test(badTable.error) && /projects, experience, skills/.test(badTable.error), 'unknown table errors and names the valid tables');
const badCol = dbQuery('SELECT foo FROM projects');
ok(!badCol.ok && /unknown column/.test(badCol.error) && /slug, name, stack, url/.test(badCol.error), 'unknown column errors and names the valid columns');
const badSql = dbQuery('DROP TABLE projects');
ok(!badSql.ok && /could not parse/.test(badSql.error), 'non-SELECT input is rejected with the grammar usage');
const noRows = dbQuery("SELECT * FROM projects WHERE stack LIKE '%Fortran%'");
ok(noRows.ok && noRows.rows.length === 0, 'a LIKE with no match returns 0 rows (not an error)');

/* ---------- DB Studio: benchmark (real timings) ---------- */
const bench = dbBench('SELECT * FROM projects WHERE stack LIKE \'%Go%\'', 200);
ok(bench.runs === 200 && bench.ops > 0, 'benchmark ran 200 runs, ops/sec is a real positive number (' + bench.ops + ')');
ok(bench.p50 <= bench.p95 && bench.p95 <= bench.p99, 'p50 <= p95 <= p99 (' + bench.p50.toFixed(3) + ' <= ' + bench.p95.toFixed(3) + ' <= ' + bench.p99.toFixed(3) + ' ms)');
ok(bench.times.length === 200 && bench.min >= 0 && bench.max >= bench.min, '200 real per-run timings, min <= max');
ok(bench.p50 > 0 || bench.p50 === 0, 'p50 is a measured number (ms)');

/* ---------- CoveStack: state + kiri sync ---------- */
let st = covestackLoad();
ok(st.droplets.length === 0 && st.next === 1, 'fresh CoveStack state is empty');
const created = covestackCreate(st, 'covestack-cloud', 'small');
ok(created.ok && created.droplet.status === 'provisioning', 'create returns a provisioning droplet');
ok(created.droplet.cidr === '10.0.0.0/24', 'first droplet gets VPC 10.0.0.0/24');
ok(created.droplet.image === 'covestack-cloud:latest', 'droplet image is the real project slug');
const created2 = covestackCreate(st, 'local-ci', 'medium');
ok(created2.ok && created2.droplet.cidr === '10.0.1.0/24', 'second droplet gets the next VPC CIDR');
ok(covestackSetStatus(st, created.droplet.id, 'running') && st.droplets[0].status === 'running', 'stop/start flips the droplet status');
ok(covestackSetStatus(st, 'nope', 'running') === false, 'setting status on an unknown droplet returns false');
const reloaded = covestackLoad();
ok(reloaded.droplets.length === 2 && reloaded.next === 3, 'state persists in localStorage across a reload');
ok(covestackDelete(reloaded, created2.droplet.id) && covestackLoad().droplets.length === 1, 'delete removes the droplet and persists');
const badCreate = covestackCreate(st, 'not-a-project', 'small');
ok(!badCreate.ok && /unknown project/.test(badCreate.error), 'creating from an unknown project errors and lists the real ones');
// kiri sync: no kiri state -> cluster down
lsStore.delete('ciago_kiri');
let nodes = covestackNodes();
ok(nodes.up === false && nodes.containers.length === 0, 'with no kiri state the cluster reads as DOWN');
// kiri sync: kiri ran -> cluster up + containers listed
lsStore.set('ciago_kiri', JSON.stringify({ containers: [{ id: 'c1', name: 'ciago-os-1', image: 'ciago-os:latest', status: 'running', started: 1 }], cluster: true, next: 2 }));
nodes = covestackNodes();
ok(nodes.up === true && nodes.containers.length === 1 && nodes.containers[0].name === 'ciago-os-1', 'kiri k8s up + a running container appear as nodes here');

/* ---------- PDF viewer: PDF.js scale (ph7 — the iframe + fragment builder are gone) ---------- */
const mockPdfPage = { getViewport: () => ({ width: 595 }) };
ok(Math.abs(pdfScaleFor('fit', mockPdfPage, 300) - 300 / 595) < 1e-9, 'Fit scales the A4 page to the frame width');
ok(Math.abs(pdfScaleFor(100, mockPdfPage, 300) - 96 / 72) < 1e-9, 'zoom 100 renders at 96/72 (PDF points to CSS px)');
ok(Math.abs(pdfScaleFor(150, mockPdfPage, 300) - 1.5 * 96 / 72) < 1e-9, 'zoom 150 scales 1.5x');
ok(Array.isArray(PDF_SECTIONS) && PDF_SECTIONS.length === 6 && PDF_SECTIONS[0][0] === 'Summary' && PDF_SECTIONS[5][0] === 'Education' && JSON.stringify(PDF_SECTIONS) === JSON.stringify([['Summary',1],['Skills',1],['Experience',1],['Projects',1],['Leadership',2],['Education',2]]), 'the 6 jump sections are the real resume sections in PDF order (Summary..Education)');
ok(PDF_SECTIONS.every(s => s[1] === 1 || s[1] === 2), 'every jump target is page 1 or 2 (the PDF has 2 pages)');

/* ---------- Browser: detector + URL normaliser ---------- */
ok(browserFrameBlocked({ 'x-frame-options': 'DENY' }).blocked === true, 'X-Frame-Options DENY blocks framing');
ok(browserFrameBlocked({ 'x-frame-options': 'SAMEORIGIN' }).blocked === true, 'X-Frame-Options SAMEORIGIN blocks framing');
ok(browserFrameBlocked({ 'content-security-policy': "default-src 'self'; frame-ancestors 'none'" }).blocked === true, "CSP frame-ancestors 'none' blocks framing");
ok(browserFrameBlocked({ 'content-security-policy': "frame-ancestors https://example.com" }).blocked === true, 'CSP frame-ancestors naming another origin blocks framing');
ok(browserFrameBlocked({}).blocked === false, 'no framing headers means the site may embed');
ok(browserFrameBlocked({ 'content-security-policy': "frame-ancestors *" }).blocked === false, "CSP frame-ancestors * allows embedding");
ok(browserFrameBlocked(null).blocked === false, 'missing headers do not count as blocked');
ok(browserNavURL('https://example.com/a') === 'https://example.com/a', 'a full URL passes through unchanged');
ok(browserNavURL('example.com') === 'https://example.com', 'a bare domain gets https://');
ok(browserNavURL('hello world') === 'https://duckduckgo.com/?q=hello%20world', 'bare words search via DuckDuckGo');
ok(browserNavURL('') === 'home', 'empty input goes home');
ok(browserNavURL('  github.com/AnujTiwari-SRE ') === 'https://github.com/AnujTiwari-SRE', 'whitespace is trimmed before normalising');

console.log('\nAll Step 5 runtime checks passed (' + pass + ' checks).');
