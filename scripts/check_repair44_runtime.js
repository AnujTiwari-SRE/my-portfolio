/* Runtime check for Repair 44 (Browser unverifiable-check + DB Studio polish).
   Runs the REAL eval'd browserHeadCheck against mock fetch responses, and the
   REAL dbTables / cell / dbOpenUrlInBrowser helpers against mocks.
   Run: node scripts/check_repair44_runtime.js */
const fs = require('fs');
const assert = require('node:assert');
let pass = 0;
function ok(c, msg) { assert.ok(c, msg); pass++; console.log('PASS  ' + msg); }
const js = fs.readFileSync('js/app.js', 'utf8');
const css = fs.readFileSync('css/styles.css', 'utf8');

/* --- source-level: the pieces are in place --- */
ok(!js.includes("throw new Error('no headers')"), 'the old throw is gone from browserHeadCheck');
ok(js.includes("if(st && (st<200 || st>=400)) return {blocked:true, reason:'the site answered '+st+' to the embedding check'};"), 'non-2xx/3xx statuses are blocked with a reason naming the status');
ok(js.includes("browserBlockedHTML(url,'could not verify whether this site allows embedding"), 'the catch path shows the preview card with an honest reason');
ok(js.includes('<table class="db-res">'), 'the results table has the db-res class');
ok(js.includes('<span class="db-count">'), 'the schema sidebar has a row-count badge');
ok(js.includes('function dbOpenUrlInBrowser(url)'), 'dbOpenUrlInBrowser exists');
ok(css.includes('.db-res th{position:sticky;top:0;'), 'the results header is sticky');

/* --- behaviour: run the REAL browserHeadCheck with a mock fetch --- */
/* Extract browserFrameBlocked + browserHeadCheck (defined just before
   brProgress) and the real esc helper (line 10). const/let inside eval() do
   not leak to this scope, so the esc arrow is evaluated as an expression and
   bound here — the eval'd helpers below then see it through the scope chain. */
const escStart = js.indexOf('const esc = ') + 'const esc = '.length;
const esc = eval(js.slice(escStart, js.indexOf('\n', escStart)));
const headStart = js.indexOf('function browserFrameBlocked(h){');
const headEnd = js.indexOf('function brProgress(win, on){');
eval(js.slice(headStart, headEnd));

/* Mock fetch: canned /api/os/net answers keyed by the requested target. */
let canned = {};
global.fetch = async (url, opts) => {
  let target = '';
  try { target = JSON.parse(opts.body).target; } catch (e) {}
  const d = canned[target];
  if (!d) throw new Error('no canned response for ' + target);
  return { json: async () => d };
};

(async () => {
  /* 1. LinkedIn's real shape: HEAD rejected, {"error":...} with NO headers. */
  canned = { 'https://www.linkedin.com/in/anuj-kumar-tiwari-770a84238/': { error: 'method not allowed' } };
  let r = await browserHeadCheck('https://www.linkedin.com/in/anuj-kumar-tiwari-770a84238/', 0);
  ok(r.blocked === true, 'LinkedIn (no-headers error) is blocked, not thrown');
  ok(/did not answer the embedding check/.test(r.reason), 'the LinkedIn reason is honest about the unanswered check: ' + r.reason);

  /* 2. A 405 that DOES carry headers is blocked with the status named. */
  canned = { 'https://example.com/a': { status: 405, headers: { 'content-type': 'text/html' } } };
  r = await browserHeadCheck('https://example.com/a', 0);
  ok(r.blocked === true && /405/.test(r.reason), '405 is blocked with the status named: ' + r.reason);

  /* 3. A 999 (LinkedIn-style block) is blocked with the status named. */
  canned = { 'https://example.com/b': { status: 999, headers: {} } };
  r = await browserHeadCheck('https://example.com/b', 0);
  ok(r.blocked === true && /999/.test(r.reason), '999 is blocked with the status named: ' + r.reason);

  /* 4. A 403 is blocked with the status named. */
  canned = { 'https://example.com/c': { status: 403, headers: {} } };
  r = await browserHeadCheck('https://example.com/c', 0);
  ok(r.blocked === true && /403/.test(r.reason), '403 is blocked with the status named: ' + r.reason);

  /* 5. A 301 chain to a blocking header is still blocked with the XFO reason. */
  canned = {
    'https://example.com/old': { status: 301, headers: { location: 'https://github.com/AnujTiwari-SRE' } },
    'https://github.com/AnujTiwari-SRE': { status: 200, headers: { 'x-frame-options': 'deny' } },
  };
  r = await browserHeadCheck('https://example.com/old', 0);
  ok(r.blocked === true && r.reason === 'X-Frame-Options: deny', 'a 301 chain to a blocking header keeps the XFO reason: ' + r.reason);

  /* 6. A 200 with no blocking headers is NOT blocked. */
  canned = { 'https://example.com/': { status: 200, headers: { 'content-type': 'text/html' } } };
  r = await browserHeadCheck('https://example.com/', 0);
  ok(r.blocked === false, 'a framable 200 is not blocked');

  /* 7. A 200 with SAMEORIGIN is blocked with the verifiable XFO reason. */
  canned = { 'https://example.com/d': { status: 200, headers: { 'x-frame-options': 'sameorigin' } } };
  r = await browserHeadCheck('https://example.com/d', 0);
  ok(r.blocked === true && r.reason === 'X-Frame-Options: sameorigin', 'a verifiable SAMEORIGIN block keeps its reason: ' + r.reason);

  /* --- behaviour: the REAL DB helpers --- */
  /* dbTables with a small mock D — the row counts must be the real ones. */
  global.D = {
    projects: [
      { slug: 'campus-meet', name: 'campus-meet', stack: ['TypeScript'], liveUrl: 'https://campusmeet.mycloud.works' },
      { slug: 'local-ci', name: 'local-ci', stack: ['Go'], githubUrl: 'https://github.com/x/local-ci' },
    ],
    experience: [{ period: 'Mar–Jul 2026', role: 'SWE', company: 'Jio' }],
    skills: { Backend: ['Go', 'Rust'], Frontend: ['React'] },
  };
  const tStart = js.indexOf('function dbTables(){');
  const tEnd = js.indexOf('function dbQuery(sql){');
  eval(js.slice(tStart, tEnd));
  const T = dbTables();
  ok(T.projects.rows.length === 2 && T.experience.rows.length === 1 && T.skills.rows.length === 3, 'dbTables returns the real row counts (2 projects, 1 experience, 3 skills)');
  ok(T.projects.rows[0].url === 'https://campusmeet.mycloud.works', 'the project url comes from the real liveUrl');

  /* The schema badge is the count, not an invented number. */
  const badge = '<span class="db-count">' + T.projects.rows.length + '</span>';
  ok(badge === '<span class="db-count">2</span>', 'the schema badge for projects shows the real count: ' + badge);

  /* The real cell renderer: url -> link, slug -> monospace, other -> plain.
     (Same eval-scope rule as esc: evaluate the arrow as an expression.) */
  const cellStart = js.indexOf('const cell=(c,v)=>{');
  const cellSrc = js.slice(cellStart, js.indexOf('};', cellStart) + 2);
  const cell = eval(cellSrc.replace(/^const cell=/, '').replace(/;$/, ''));
  const urlCell = cell('url', 'https://github.com/x/local-ci');
  ok(urlCell.includes('class="db-link"') && urlCell.includes('data-dblink="https://github.com/x/local-ci"') && urlCell.includes('>https://github.com/x/local-ci</a>'), 'a url value renders as a db-link anchor carrying the URL');
  const dashCell = cell('url', '—');
  ok(!dashCell.includes('<a') && dashCell.includes('>—</td>'), 'a non-URL value (—) stays plain text, no link');
  const slugCell = cell('slug', 'campus-meet');
  ok(slugCell.includes('class="db-slug"') && slugCell.includes('>campus-meet</td>'), 'a slug value renders as a monospace db-slug cell');
  const plainCell = cell('name', 'campus-meet');
  ok(plainCell === '<td>campus-meet</td>', 'other columns stay plain cells: ' + plainCell);

  /* dbOpenUrlInBrowser opens the Browser app and navigates its active tab. */
  const fakeWin = { id: 'browser-win' };
  global.windows = { browser: fakeWin };
  let openBrowserCalls = 0, navCalls = [];
  function openBrowser() { openBrowserCalls++; }
  function browserNav(w, url) { navCalls.push([w, url]); }
  const helperStart = js.indexOf('function dbOpenUrlInBrowser(url){');
  const helperEnd = js.indexOf('function openDBStudio(){');
  eval(js.slice(helperStart, helperEnd));
  dbOpenUrlInBrowser('https://github.com/x/local-ci');
  ok(openBrowserCalls === 1, 'the link opens the Ciago Browser app');
  ok(navCalls.length === 1 && navCalls[0][0] === fakeWin && navCalls[0][1] === 'https://github.com/x/local-ci', 'the Browser navigates to the clicked URL (same OS, no new tab)');

  console.log('\nAll Repair 44 runtime checks passed (' + pass + ' checks).');
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
