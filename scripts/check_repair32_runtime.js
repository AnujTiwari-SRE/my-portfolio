#!/usr/bin/env node
/* Repair 32 runtime check: prove the island padding fix from the real files
   (not just string assertions in the suite). The notification scrollbar was
   LEFT ALONE per the user's 2026-12-04 16:34 IST refinement — the list
   already scrolls (overflow-y:auto + max-height:300px), so nothing changed
   there; this check proves it is untouched.
   Run: node scripts/check_repair32_runtime.js
   Exits non-zero if any check fails. */
const fs = require('fs');
const css = fs.readFileSync('css/styles.css', 'utf8');
const js = fs.readFileSync('js/app.js', 'utf8');

let fail = 0;
function check(name, ok, extra) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? ' — ' + extra : ''));
  if (!ok) fail++;
}

// --- FIX 1a: pill subtitle is one line with an ellipsis (no wrap) ---
const spanRule = css.match(/#dyn-island \.di-meta span\{([^}]*)\}/);
check('pill subtitle rule exists', !!spanRule);
if (spanRule) {
  const r = spanRule[1];
  check('subtitle has white-space:nowrap', r.includes('white-space:nowrap'));
  check('subtitle has overflow:hidden', r.includes('overflow:hidden'));
  check('subtitle has text-overflow:ellipsis', r.includes('text-overflow:ellipsis'));
}
const pillRule = css.match(/#dyn-island \.di-pill\{([^}]*)\}/);
check('pill rule exists', !!pillRule);
if (pillRule) check('pill padding is 0 12px 0 18px', pillRule[1].includes('padding:0 12px 0 18px'), pillRule[1].match(/padding:[^;}]*/)?.[0]);

// --- FIX 1b: expanded pane body padding 10px 20px 22px ---
const bodyRule = css.match(/#dyn-island \.di-body\{([^}]*)\}/);
check('body rule exists', !!bodyRule);
if (bodyRule) check('body padding is 10px 20px 22px', bodyRule[1].includes('padding:10px 20px 22px'), bodyRule[1].match(/padding:[^;}]*/)?.[0]);

// --- FIX 1b: all six ISL_ACT heights grew by 6px ---
// Extract the real ISL_ACT literal and evaluate the h values with the
// activity keys, the same way the app uses them.
const actSrc = js.slice(js.indexOf('const ISL_ACT={'), js.indexOf('};', js.indexOf('const ISL_ACT={')) + 2);
const expected = { music: 202, timer: 182, sys: 182, chg: 132, notif: 162, search: 312 };
for (const [k, h] of Object.entries(expected)) {
  const m = actSrc.match(new RegExp('  ' + k + ':\\{[^}]*h:(\\d+)'));
  check('ISL_ACT ' + k + ' height is ' + h, !!m && Number(m[1]) === h, m ? 'found h:' + m[1] : 'not found');
}
check('no old heights remain (196/176/126/156/306)', !/h:(196|176|126|156|306)\b/.test(actSrc));

// --- Island itself untouched ---
check('pill height still 40px', css.includes('#dyn-island .di-pill{position:absolute;left:0;right:0;top:0;height:40px;'));
check('open width still 430px / 94vw', css.includes('#dyn-island.open{width:430px;max-width:94vw;border-radius:32px;cursor:default}'));
check('closed radius still 26px', css.includes('border-radius:26px;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.5)'));
check('island glass still ours', css.includes('background:rgba(35,38,51,.72);backdrop-filter:blur(24px) saturate(1.4);'));

// --- Notification list LEFT ALONE (user, 2026-12-04 16:34 IST): it already
// scrolls (overflow-y:auto + max-height:300px), so the scrollbar was not
// restyled. Prove it is untouched. ---
const notifRule = css.match(/\.notif-list\{([^}]*)\}/);
check('notif-list rule exists', !!notifRule);
if (notifRule) {
  const r = notifRule[1];
  check('list still scrolls vertically', r.includes('overflow-y:auto'));
  check('list max-height still 300px', r.includes('max-height:300px'));
  check('scrollbar stays hidden (scrollbar-width:none)', r.includes('scrollbar-width:none'));
}
check('hidden WebKit scrollbar unchanged', css.includes('.notif-list::-webkit-scrollbar{display:none;width:0;height:0}'));
check('no thin custom scrollbar was added', !css.includes('.notif-list::-webkit-scrollbar{width:4px}'));

console.log(fail === 0 ? 'ALL RUNTIME CHECKS PASS' : fail + ' RUNTIME CHECK(S) FAILED');
process.exit(fail === 0 ? 0 : 1);
