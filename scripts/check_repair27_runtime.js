// One-off runtime check for Repair 27: prove the Hidden filter and the
// island radius from the real files (not from a re-typed copy).
const fs = require('fs');
const js = fs.readFileSync('js/app.js', 'utf8');
const css = fs.readFileSync('css/styles.css', 'utf8');
let fail = 0;

// (a) Island: the closed radius in the live CSS rule must be 26px (the
// demo's value), and the 999px closed radius must be gone.
const islRule = css.match(/#dyn-island\{[^}]*\}/);
if (!islRule) { console.log('FAIL: could not find the #dyn-island CSS rule'); fail++; }
else if (!islRule[0].includes('border-radius:26px')) { console.log('FAIL: #dyn-island rule does not use border-radius:26px: ' + islRule[0].slice(0, 120)); fail++; }
else { console.log('PASS island closed border-radius is 26px (demo value)'); }
if (css.includes('border-radius:999px;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.5)')) { console.log('FAIL: the 999px closed island radius is still present'); fail++; }
else { console.log('PASS the 999px closed island radius is gone'); }
if (!css.includes('#dyn-island.open{width:430px;max-width:94vw;border-radius:32px;cursor:default}')) { console.log('FAIL: the open island radius is no longer 32px'); fail++; }
else { console.log('PASS island open border-radius is still 32px'); }

// (b) Hidden filter: extract the exact filter line from feComputeItems and
// run it against a representative /home/anuj listing.
const filterLine = js.match(/if\(!isTrash && !win\._feShowH\) items=items\.filter\(en=>!en\.name\.startsWith\('\.'\)\);/);
if (!filterLine) { console.log('FAIL: the Hidden filter line is not in feComputeItems'); fail++; }
else {
  console.log('PASS the Hidden filter line is present in feComputeItems');
  const sample = [
    { name: '.ssh' }, { name: '.flag.txt' }, { name: 'README.md' },
    { name: 'Projects' }, { name: 'Anuj_Resume.pdf' }, { name: 'guestbook.log' },
  ];
  // Simulate the exact guard + filter for Hidden OFF.
  let isTrash = false, _feShowH = false, items = sample.slice();
  if (!isTrash && !_feShowH) items = items.filter(en => !en.name.startsWith('.'));
  const offNames = items.map(x => x.name).join(',');
  if (offNames === 'README.md,Projects,Anuj_Resume.pdf,guestbook.log') console.log('PASS Hidden OFF hides .ssh and .flag.txt, keeps the rest: ' + offNames);
  else { console.log('FAIL Hidden OFF gave: ' + offNames); fail++; }
  // Hidden ON: nothing is filtered.
  _feShowH = true; items = sample.slice();
  if (!isTrash && !_feShowH) items = items.filter(en => !en.name.startsWith('.'));
  if (items.length === 6) console.log('PASS Hidden ON shows all 6 items including .ssh and .flag.txt');
  else { console.log('FAIL Hidden ON gave ' + items.length + ' items'); fail++; }
  // Trash is exempt: dot-files deleted to Trash still show there.
  isTrash = true; _feShowH = false; items = [{ name: '.ssh' }, { name: 'README.md' }];
  if (!isTrash && !_feShowH) items = items.filter(en => !en.name.startsWith('.'));
  if (items.length === 2) console.log('PASS Trash is exempt — a deleted .ssh still shows in Trash');
  else { console.log('FAIL Trash filter gave ' + items.length + ' items'); fail++; }
}

// (b) Hidden button markup: the eye icon must be the escape (not a literal
// pictograph, which the test suite bans) and the class must be fe-hidden-btn.
const btn = js.match(/<button class="fe-hidden-btn" data-cmd="hidden"[^>]*>[^<]*Hidden<\/button>/);
if (!btn) { console.log('FAIL: the fe-hidden-btn markup is not in js/app.js'); fail++; }
else {
  console.log('PASS Hidden button markup found: ' + btn[0]);
  if (/[\u{1F000}-\u{1FAFF}]/u.test(js)) { console.log('FAIL: js/app.js contains a literal emoji pictograph'); fail++; }
  else console.log('PASS js/app.js has no literal emoji pictograph (the eye is an escape)');
}
console.log(fail === 0 ? 'ALL RUNTIME CHECKS PASS' : fail + ' RUNTIME CHECK(S) FAILED');
process.exit(fail === 0 ? 0 : 1);
