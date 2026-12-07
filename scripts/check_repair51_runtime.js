/* Runtime check for Repair 51 (the 5 new user-supplied app icons, SVG).
   Runs the REAL eval'd code from js/app.js against mocks (node, no browser).
   Run: node scripts/check_repair51_runtime.js */
const fs = require('fs');
const path = require('path');
const assert = require('node:assert');
let pass = 0;
function ok(c, msg) { assert.ok(c, msg); pass++; console.log('PASS  ' + msg); }
const js = fs.readFileSync('js/app.js', 'utf8');

/* Eval the REAL ICONS + icon() so aeroIcon's fallback path is the real one. */
eval(js.slice(js.indexOf('const ICONS={'), js.indexOf('/* ---------- Aero icons'))); // eslint-disable-line no-eval
ok(typeof icon === 'function' && icon('terminal').includes('<svg'), 'the real ICONS + icon() are loaded (terminal glyph)');

/* Eval the REAL AERO_GRAD + AERO_GLYPH + APP_ICON_IMG + aeroIcon. NOTE: const
   bindings do not leak out of a direct eval (only function declarations do),
   so the eval returns all four in one object — one eval, one environment,
   so the extracted aeroIcon closes over the same APP_ICON_IMG. */
const aeroSlice = js.slice(js.indexOf('const AERO_GRAD='), js.indexOf('function updateTray(){'));
const __aero = eval(aeroSlice + '\n({APP_ICON_IMG, AERO_GLYPH, AERO_GRAD, aeroIcon})'); // eslint-disable-line no-eval
const APP_ICON_IMG = __aero.APP_ICON_IMG, AERO_GLYPH = __aero.AERO_GLYPH, AERO_GRAD = __aero.AERO_GRAD, aeroIconFn = __aero.aeroIcon;
ok(typeof aeroIconFn === 'function' && typeof APP_ICON_IMG === 'object', 'the real AERO_* + aeroIcon are loaded');

/* ================= 1. APP_ICON_IMG points the 5 apps at the new SVGs ================= */
const EXPECTED = {
  dbstudio: 'icons/db-studio-icon.svg',
  projecthub: 'icons/project-hub-icon.svg',
  browser: 'icons/ciago-browser-icon.svg',
  settings: 'icons/ciago-settings-icon.svg',
  scheduler: 'icons/scheduler-playground-icon.svg',
};
for (const [id, src] of Object.entries(EXPECTED)) {
  ok(APP_ICON_IMG[id] === src, "APP_ICON_IMG['" + id + "'] === '" + src + "'");
}
ok(APP_ICON_IMG.browser !== 'icons/ciago-os-logo.png', 'the browser entry is no longer the Ciago logo PNG');
ok(APP_ICON_IMG.browser === 'icons/ciago-browser-icon.svg' && fs.existsSync('public/icons/ciago-os-logo.png'), 'the Ciago logo file itself still exists (OS/launcher icon)');

/* ================= 2. aeroIcon renders the new <img> icons, not the gradient glyph ================= */
for (const [id, src] of Object.entries(EXPECTED)) {
  const html = aeroIconFn(id);
  ok(html.indexOf('<span class="aero-ico aero-img">') === 0 && html.indexOf('<img src="' + src + '"') !== -1,
    "aeroIcon('" + id + "') returns the aero-img span with <img src=\"" + src + "\">");
  ok(html.indexOf('--g1') === -1 && html.indexOf('linear-gradient') === -1,
    "aeroIcon('" + id + "') does NOT use the old gradient-glyph path");
}

/* ================= 3. another app is unchanged (gradient-glyph path still works) ================= */
/* Terminal has an APP_ICON_IMG entry (mac terminal PNG), so it never took
   the gradient path — use calc, which still renders from AERO_GRAD/Glyph. */
const calc = aeroIconFn('calc');
ok(calc.indexOf('aero-img') === -1 && calc.indexOf('--g1:#FBBF24') !== -1 && calc.indexOf('<svg') !== -1,
  "aeroIcon('calc') still uses the gradient path with the calculator glyph (unchanged)");
ok(aeroIconFn('files').indexOf('icons/mac/finder.png') !== -1, "aeroIcon('files') still uses the mac finder PNG (unchanged)");

/* ================= 4. the old glyphs stay as fallback ================= */
ok(AERO_GLYPH.dbstudio === 'chart' && AERO_GLYPH.projecthub === 'hub' && AERO_GLYPH.settings === 'gear' && AERO_GLYPH.scheduler === 'gauge' && AERO_GLYPH.browser === 'search',
  'AERO_GLYPH still lists the old glyphs as fallback (chart/hub/gear/gauge/search)');

/* ================= 5. the 5 SVG files exist and are valid 1024 icons ================= */
for (const src of Object.values(EXPECTED)) {
  const rel = 'public/' + src;
  ok(fs.existsSync(rel), rel + ' exists');
  const svg = fs.readFileSync(rel, 'utf8');
  ok(svg.startsWith('<svg') && svg.indexOf('viewBox="0 0 1024 1024"') !== -1 && svg.indexOf('<image') === -1,
    rel + ' is a self-contained 1024-viewBox SVG (no <image> embeds)');
}

/* ================= 6. the deploy strings name Muse.ai replication / run 47753685925 ================= */
ok(js.indexOf('Latest deploy — Muse.ai replication is live') !== -1, 'the Feeds card names Muse.ai replication');
ok(js.indexOf('Last known deploy: <b>Muse.ai replication</b>') !== -1, 'the Project Hub CI/CD tab names Muse.ai replication');
ok(js.indexOf('run 47753685925') !== -1 && js.indexOf('actions/runs/47753685925') !== -1, 'both places name run 47753685925');
ok(js.indexOf('Latest deploy — Repair 49 is live') === -1 && js.indexOf('Last known deploy: <b>Repair 49</b>') === -1, 'the old Repair 49 label strings are gone');
ok(js.indexOf('47556781612') === -1, 'the old run number 47556781612 is gone from js/app.js');

console.log('\nAll Repair 51 runtime checks passed (' + pass + ' checks).');
