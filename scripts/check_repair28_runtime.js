// One-off runtime check for Repair 28: prove the island glass + padding and
// the dock opener refactoring from the real files (not from a re-typed copy).
const fs = require('fs');
const js = fs.readFileSync('js/app.js', 'utf8');
const css = fs.readFileSync('css/styles.css', 'utf8');
let fail = 0;

// (a) Island: OUR translucent glass, not the demo's solid black.
const islRule = css.match(/#dyn-island\{[^}]*\}/);
if (!islRule) { console.log('FAIL: could not find the #dyn-island CSS rule'); fail++; }
else {
  if (!islRule[0].includes('background:rgba(35,38,51,.72)')) { console.log('FAIL: island background is not our translucent glass'); fail++; }
  else console.log('PASS island background is our translucent glass rgba(35,38,51,.72)');
  if (!islRule[0].includes('backdrop-filter:blur(24px) saturate(1.4)')) { console.log('FAIL: island has no backdrop blur'); fail++; }
  else console.log('PASS island has backdrop blur (translucent)');
  if (islRule[0].includes('background:#000')) { console.log('FAIL: island still has the solid black background'); fail++; }
  else console.log('PASS the solid black island background is gone');
  if (!islRule[0].includes('0 0 24px rgba(34,211,238,.18)')) { console.log('FAIL: island has no cyan glow shadow'); fail++; }
  else console.log('PASS island carries a cyan glow shadow');
}
// (a) Island children padding.
const pill = css.match(/#dyn-island \.di-pill\{[^}]*\}/);
if (!pill || !pill[0].includes('padding:0 10px 0 16px')) { console.log('FAIL: pill padding is not 0 10px 0 16px'); fail++; }
else console.log('PASS pill padding is 0 10px 0 16px');
const body = css.match(/#dyn-island \.di-body\{[^}]*\}/);
if (!body || !body[0].includes('padding:6px 20px 20px')) { console.log('FAIL: body padding is not 6px 20px 20px'); fail++; }
else console.log('PASS body padding is 6px 20px 20px');
// (a) Pane heights grew 6px each.
const heights = { music: 196, timer: 176, sys: 176, chg: 126, notif: 156, search: 306 };
for (const [k, h] of Object.entries(heights)) {
  const m = js.match(new RegExp('  ' + k + ':\\{[^}]*h:' + h + '\\}'));
  if (!m) { console.log('FAIL: ' + k + ' pane height is not ' + h); fail++; }
  else console.log('PASS ' + k + ' pane height is ' + h);
}
// (b) Dock opener: translucent, gradient border, cyan, roomier.
const handle = css.match(/#side-dock-handle\{[^}]*\}/);
if (!handle) { console.log('FAIL: could not find the #side-dock-handle CSS rule'); fail++; }
else {
  if (!handle[0].includes('width:36px;height:132px')) { console.log('FAIL: opener is not 36px wide'); fail++; }
  else console.log('PASS opener is 36px wide (proper padding)');
  if (!handle[0].includes('background:rgba(35,38,51,.55)')) { console.log('FAIL: opener background is not translucent .55'); fail++; }
  else console.log('PASS opener background is translucent rgba(35,38,51,.55)');
  if (!handle[0].includes('color:#22d3ee')) { console.log('FAIL: opener chevron/label are not our cyan'); fail++; }
  else console.log('PASS opener chevron + label are our cyan #22d3ee');
  if (handle[0].includes('border:1px solid rgba(255,255,255,.14)')) { console.log('FAIL: opener still has the plain white border'); fail++; }
  else console.log('PASS the plain white opener border is gone');
}
if (!css.includes('#side-dock-handle::before{content:')) { console.log('FAIL: opener has no ::before gradient border'); fail++; }
else if (!css.includes('linear-gradient(160deg,rgba(34,211,238,.9),rgba(255,255,255,.12) 40%,rgba(139,92,246,.9))')) { console.log('FAIL: opener gradient border is not our cyan->violet'); fail++; }
else console.log('PASS opener has a 1px gradient border in our cyan->violet');
if (!css.includes('0 0 44px 4px rgba(139,92,246,.35)')) { console.log('FAIL: collapsed glow has no violet halo'); fail++; }
else console.log('PASS collapsed glow has a violet halo (our gradient)');
// (b) The rest of the dock is untouched.
if (!css.includes('#side-dock-panel{position:relative;width:332px;')) { console.log('FAIL: the dock panel changed (it must not)'); fail++; }
else console.log('PASS the dock panel is untouched');
if (!css.includes('.sd-item{position:relative;background:transparent;border:0;padding:9px 12px 9px 10px;')) { console.log('FAIL: the dock rows changed (they must not)'); fail++; }
else console.log('PASS the dock rows are untouched');
console.log(fail === 0 ? 'ALL RUNTIME CHECKS PASS' : fail + ' RUNTIME CHECK(S) FAILED');
process.exit(fail === 0 ? 0 : 1);
