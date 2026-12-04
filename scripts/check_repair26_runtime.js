// One-off runtime check for Repair 26: extract the ISL_ACT literal from
// js/app.js and call t()/s()/r() on EVERY activity, proving paintIsland's
// right-value line can no longer throw. This is the check Repair 24 lacked.
const fs = require('fs');
const src = fs.readFileSync('js/app.js', 'utf8');
const m = src.match(/const ISL_ACT=\{[\s\S]*?\n\};/);
if (!m) { console.log('FAIL: could not extract ISL_ACT'); process.exit(1); }
// ISL_ACT references ISL_TIMER / ISL_BATT / NOTIFS / NOTIF_APP in its
// closures — stub them so the getters can run.
const ISL_TIMER = { left: 1500, run: false };
const ISL_BATT = { level: null, charging: false, api: false };
const NOTIFS = [];
const NOTIF_APP = {};
const islFmtTime = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
let ISL_ACT;
eval(m[0].replace('const ISL_ACT', 'ISL_ACT'));
const keys = ['music', 'timer', 'sys', 'chg', 'notif', 'search'];
let fail = 0;
for (const k of keys) {
  const a = ISL_ACT[k];
  if (!a) { console.log('FAIL: activity ' + k + ' is missing'); fail++; continue; }
  for (const prop of ['i', 't', 's', 'r', 'h']) {
    if (a[prop] === undefined) { console.log('FAIL: ' + k + ' is missing ' + prop); fail++; }
  }
  try {
    const t = a.t(), s = a.s(), r = a.r();
    if (typeof t !== 'string' || typeof s !== 'string' || typeof r !== 'string') {
      console.log('FAIL: ' + k + ' t()/s()/r() did not all return strings: ' + JSON.stringify([t, s, r])); fail++;
    } else {
      console.log('PASS ' + k + ': t=' + JSON.stringify(t) + ' s=' + JSON.stringify(s) + ' r=' + JSON.stringify(r) + ' h=' + a.h);
    }
  } catch (e) {
    console.log('FAIL: ' + k + ' threw calling t()/s()/r(): ' + e.message); fail++;
  }
}
// Simulate the exact paintIsland right-value line for the default activity.
try {
  const rv = ISL_ACT['music'].r ? ISL_ACT['music'].r() : '';
  console.log('PASS paintIsland rv line for music returns ' + JSON.stringify(rv) + ' without throwing');
} catch (e) {
  console.log('FAIL: paintIsland rv line still throws for music: ' + e.message); fail++;
}
console.log(fail === 0 ? 'ALL RUNTIME CHECKS PASS' : fail + ' RUNTIME CHECK(S) FAILED');
process.exit(fail === 0 ? 0 : 1);
