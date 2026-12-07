/* Runtime check: responsiveness fix — notification pills clear of windows,
   phone taskbar fits, avatar pill clears the composer (user, 2026-12-07).
   Verifies the REAL openWindow() top clamp from js/app.js by extracting it
   and running it against several viewport sizes, and pins the CSS rules the
   fix relies on. Run: node scripts/check_responsive_runtime.js */
const fs = require('fs');
const path = require('path');
const assert = require('node:assert');
let pass = 0;
function ok(c, msg) { assert.ok(c, msg); pass++; console.log('PASS  ' + msg); }
const ROOT = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(ROOT, 'css', 'styles.css'), 'utf8');

/* ---- Fix 1: window top reservation (CSS) ---- */
ok(css.includes('body[data-vp="phone"] .window{left:0!important;top:132px!important;'), 'phone full-sheet window starts at top:132px');
ok(css.includes('body[data-vp="cover"] .window{left:0!important;top:148px!important;'), 'cover full-sheet window starts at top:148px (longest toast wraps to 3 lines at <=359px)');
ok(css.includes('@media (max-width:768px){.window{left:0!important;top:132px!important;'), '<=768px full-sheet window starts at top:132px');
ok(css.includes('body.kb-open[data-vp="fold"] .window,body.kb-open[data-vp="tablet"] .window{top:132px!important;'), 'keyboard-open fold/tablet window starts at top:132px');
ok(!css.includes('.window{left:0!important;top:0!important;width:100%!important;height:100%!important;min-width:0}'), 'no full-sheet window rule still starts at top:0');

/* ---- Fix 1: openWindow() top clamp (real code, executed) ---- */
const m = js.match(/el\.style\.top=Math\.max\(136,Math\.round\(Math\.max\(0,\(availH-H\)\/2\)\)\)\+'px';/);
ok(m, 'openWindow() clamps the window top to >=136px');
// Rebuild the exact clamp expression from the shipped code and run it.
const clampTop = new Function('availH', 'H', 'return Math.max(136,Math.round(Math.max(0,(availH-H)/2)));');
const cases = [
  // [availH, H, expected] — desktop 1080p tall window, tablet tall window,
  // small window (clamp is a no-op), short window.
  [1020, 816, 136], [878, 702, 136], [878, 200, 339], [600, 200, 200],
  [938, 750, 136], [1020, 400, 310],
];
for (const [availH, H, expected] of cases) {
  const got = clampTop(availH, H);
  ok(got === expected, `clampTop(${availH}, ${H}) = ${got} (expected ${expected})`);
}

/* ---- Fix 2: taskbar grid + shrink ---- */
ok(css.includes('@media (max-width:1199px){#taskbar{grid-template-columns:minmax(0,auto) minmax(0,1fr) minmax(0,auto)}#taskbar-apps{justify-content:flex-start}'), '<=1199px taskbar grid sizes sides to content, centre scrolls, strip starts at the left edge');
ok(css.includes('#taskbar{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,auto) minmax(0,1fr);'), 'desktop taskbar grid is unchanged (truly centred)');
ok(css.includes('#taskbar .dock-item{width:40px}'), 'phone centre icons are 40px');
ok(css.includes('#tray{gap:4px;padding:3px 6px}'), 'phone tray is tightened');
ok(!css.includes('#taskbar-left{display:none'), 'no taskbar item is removed on phone');
ok(css.includes('@media (max-width:359px){#task-search{display:none}#tray-batt{font-size:0}}'), 'cover only: search pill + battery % text hide below 359px (frees ~78px at 320px)');

/* ---- Fix 3: avatar pill clearance ---- */
const pillPad = '.mu-shell:not(.mu-right-open) .mu-messages{padding-top:56px}';
ok(css.includes(pillPad), 'thread starts below the pill while it is visible');
ok(css.split(pillPad).length - 1 === 2, 'pill-clearance thread rule exists in both the phone and the cover container queries');
const helloPad = '.mu-shell:not(.mu-right-open) #mu-hello{padding-top:56px;justify-content:safe center}';
ok(css.includes(helloPad), 'home view starts below the pill while it is visible (.mu-hello is a sibling of .mu-messages, not inside it)');
ok(css.split(helloPad).length - 1 === 1, 'pill-clearance home-view rule exists in the phone container query (56px)');
ok(css.includes('.mu-shell:not(.mu-right-open) #mu-hello{padding-top:46px;justify-content:safe center}'), 'cover home view uses 46px (at 320x568 the main pane is only ~254px tall; 56px left the composer 5px below the main bottom)');
ok(css.includes('body.kb-open .mu-shell .mu-pill{display:none}'), 'pill is hidden while the keyboard is open (short main pane cannot fit greeting + composer + pill clearance)');
ok(css.includes('.mu-shell .mu-pill{top:56px;padding:4px 10px 4px 4px;font-size:12px}'), 'pill position and look are unchanged');

/* ---- Close button fix: title text clears the traffic lights (user, 2026-12-07) ---- */
// The 32px buttons (css:527) form a 112px row starting at left:12px, so the
// row ends at 124px. The old left:12px put the text span over the buttons
// and every tap on close/min/max landed on SPAN.win-title-text instead.
const smallTitle = 'body[data-vp="cover"] .win-title-text,body[data-vp="phone"] .win-title-text,body[data-vp="fold"] .win-title-text,body[data-vp="tablet"] .win-title-text{left:134px;right:12px;justify-content:flex-start}';
ok(css.includes(smallTitle), 'small-profile title text starts at left:134px, clear of the 112px button row');
ok(!css.includes('.win-title-text{left:12px;right:122px;'), 'the old left:12px title rule (text over the buttons) is gone');
const btnRowEnd = 12 + 32 + 8 + 32 + 8 + 32; // left + 3x32px buttons + 2x8px gaps
const titleLeft = Number(smallTitle.match(/left:(\d+)px/)[1]);
ok(titleLeft >= btnRowEnd + 10, `title left (${titleLeft}px) clears the button row (ends ${btnRowEnd}px) with a 10px gap`);
ok(css.includes('.win-title-text{position:absolute;left:76px;right:12px;'), 'desktop title text still starts at left:76px (untouched)');
ok(css.includes('body[data-vp="cover"] .term-window .win-title-text,body[data-vp="phone"] .term-window .win-title-text,body[data-vp="fold"] .term-window .win-title-text,body[data-vp="tablet"] .term-window .win-title-text{left:164px}'), 'terminal title text is already clear (164px > 124px button row, and past the 132px term-hdr-left)');
// Title must still be readable at the narrowest width: 320px cover leaves
// 320 - 134 - 12 = 174px for the text (the old right:122px left only 64px).
ok(320 - titleLeft - 12 >= 150, `cover title width at 320px is ${320 - titleLeft - 12}px (>=150px, readable)`);

console.log(`\n${pass} checks passed.`);
