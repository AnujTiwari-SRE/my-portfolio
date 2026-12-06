/* Runtime check for Repair 52 (Moonlit Mountains default wallpaper, curved
   dock opener back, new Music icon).
   Runs the REAL eval'd code from js/app.js against mocks (node, no browser).
   Run: node scripts/check_repair52_runtime.js */
const fs = require('fs');
const assert = require('node:assert');
let pass = 0;
function ok(c, msg) { assert.ok(c, msg); pass++; console.log('PASS  ' + msg); }
const js = fs.readFileSync('js/app.js', 'utf8');
const css = fs.readFileSync('css/styles.css', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');

/* --- extract the real single-line consts / functions and eval them --- */
function evalLine(prefix) {
  const start = js.indexOf(prefix);
  const end = js.indexOf('\n', start);
  const expr = js.slice(start + prefix.length, end).replace(/;\s*$/, '');
  return eval('(' + expr + ')'); // eslint-disable-line no-eval
}
const BG_DEFAULTS = evalLine('const BG_DEFAULTS=');
const BG_LABELS = evalLine('const BG_LABELS=');
const BG_ORDER = evalLine('const BG_ORDER=');
const APP_ICON_IMG = evalLine('const APP_ICON_IMG=');
eval(js.slice(js.indexOf('function bgImageUrlFor(s){'), js.indexOf('\n', js.indexOf('function bgImageUrlFor(s){')))); // eslint-disable-line no-eval
eval(js.slice(js.indexOf('function aeroIcon(id){'), js.indexOf('\n', js.indexOf('function aeroIcon(id){')))); // eslint-disable-line no-eval

/* ================= 1. the fresh-visitor default is Moonlit Mountains ================= */
ok(BG_DEFAULTS.style === 'moonlit', 'BG_DEFAULTS.style is moonlit — a fresh visitor gets Moonlit Mountains');
ok(BG_LABELS.moonlit === 'Moonlit Mountains — blossom tree', 'moonlit is labelled');
ok(BG_ORDER[0] === 'moonlit' && BG_ORDER[1] === 'mountains', 'moonlit is first in the cycle order, mountains second');
ok(bgImageUrlFor('moonlit') === 'assets/bg-moonlit.jpg', 'the real bgImageUrlFor resolves moonlit to assets/bg-moonlit.jpg');
ok(bgImageUrlFor(BG_DEFAULTS.style) === 'assets/bg-moonlit.jpg', 'the default style resolves to its file through the real function');
const moonlitPath = 'public/assets/bg-moonlit.jpg';
ok(fs.existsSync(moonlitPath), 'public/assets/bg-moonlit.jpg exists');
const moonlitStat = fs.statSync(moonlitPath);
ok(moonlitStat.size > 10000 && moonlitStat.size < 500000, 'bg-moonlit.jpg is a real image under 500KB (got ' + moonlitStat.size + ' bytes)');
const moonlitHead = fs.readFileSync(moonlitPath).subarray(0, 3);
ok(moonlitHead[0] === 0xFF && moonlitHead[1] === 0xD8 && moonlitHead[2] === 0xFF, 'bg-moonlit.jpg starts with the JPEG magic bytes');
ok(css.includes('body[data-bg="moonlit"]{background:#0d1526 url(/assets/bg-moonlit.jpg) center/cover no-repeat fixed}'), 'the CSS background rule serves the moonlit file');
ok(html.includes('rel="preload" as="image" href="assets/bg-moonlit.jpg"'), 'the default wallpaper is preloaded');
ok(js.includes('<option value="moonlit">Moonlit Mountains — blossom tree (default)</option>'), 'Settings offers moonlit first, marked default');
/* nothing was removed: every older wallpaper still resolves */
for (const [style, file] of [['mountains', 'assets/bg-mountains.jpg'], ['valley', 'assets/bg-valley.jpg'], ['aurora', 'assets/bg-aurora.jpg'], ['assassin', 'assets/bg-assassin.jpg'], ['hacker', 'assets/bg-hacker.jpg'], ['anime', 'assets/bg-anime.jpg'], ['skull', 'assets/bg-skull.jpg'], ['mystic', 'assets/bg-mystic.jpg'], ['itachi', 'assets/itachi.jpg']]) {
  ok(bgImageUrlFor(style) === file, 'the older wallpaper ' + style + ' still resolves to ' + file);
}

/* ================= 2. the opener renders the curved bump, translucent black ================= */
ok(html.includes('<svg id="sd-edge" aria-hidden="true"><path id="sd-edge-fill"'), 'the opener is an svg bump with a fill path');
ok(html.includes('fill="rgba(35,38,51,.78)"'), 'the bump fill is the File Explorer black-translucent value');
ok(!html.includes('id="sdEdgeGrad"') && !html.includes('id="sd-edge-line"'), 'no gradient def, no gradient line');
ok(html.includes('class="sd-edge-chev"') && html.includes('stroke="#22d3ee"'), 'the cyan chevron sits at the bump tip');
ok(css.includes('#sd-edge{position:fixed;left:0;top:0;width:160px;height:100%;pointer-events:none;overflow:visible;z-index:39'), 'the bump container is a full-height svg, no background, no flex');
ok(!css.includes('filter:drop-shadow(0 0 8px rgba(34,211,238,.3))'), 'no glow on the bump');
ok(!js.includes('function edgeSize(){') && !js.includes('window._edgeSize') && !js.includes('function edgeTick(t)') && !js.includes('function edgeKick()') && !js.includes('edgeDrag'), 'no edgeSize, no spring loop, no drag — nothing per-frame');
/* the REAL edgeDraw, against mocks — it closes over EDGE_D in the real code */
global.innerHeight = 800;
const EDGE_D = 28;
const attrs = {};
function mockPath() { return { setAttribute: (k, v) => { attrs[k] = v; } }; }
let mockFill = mockPath(), mockCv = mockPath();
global.document = { getElementById: (id) => (id === 'sd-edge-fill' ? mockFill : id === 'sd-edge-cv' ? mockCv : null) };
const drawStart = js.indexOf('    function edgeDraw(){');
const drawEnd = js.indexOf('\n    }', drawStart) + 6;
eval(js.slice(drawStart, drawEnd).trim()); // defines edgeDraw in this scope
edgeDraw();
ok(attrs.d === 'M0 286 C0 354.4,28 343,28 400 C28 457,0 445.6,0 514Z', 'innerHeight 800: the real edgeDraw renders the Repair 34 bezier bump, y 286..514');
ok(attrs.transform === 'translate(15 400) scale(1.155)', 'innerHeight 800: the chevron sits at the bump tip (x 15, y 400)');

/* ================= 3. the Music icon is the new purple note SVG ================= */
ok(APP_ICON_IMG.music === 'icons/music-app-icon.svg', 'APP_ICON_IMG.music points at the new SVG');
ok(aeroIcon('music').includes('<img src="icons/music-app-icon.svg"'), 'the real aeroIcon renders the new SVG for Music');
ok(!aeroIcon('music').includes('spotify.png'), 'the Spotify PNG is no longer the Music app icon');
const musicSvgPath = 'public/icons/music-app-icon.svg';
ok(fs.existsSync(musicSvgPath), 'public/icons/music-app-icon.svg exists');
const musicSvg = fs.readFileSync(musicSvgPath, 'utf8');
ok(musicSvg.includes('viewBox="0 0 1024 1024"'), 'the Music SVG is a 1024 viewBox icon');
ok(!musicSvg.includes('<image') && !musicSvg.includes('xlink:href'), 'the Music SVG is self-contained (no external image refs)');
ok(fs.existsSync('public/icons/mac/spotify.png'), 'the Spotify PNG file itself still exists in the repo');

/* ================= 4. the deploy labels name Build 3 NVIDIA Chat ================= */
ok(js.includes('Latest deploy — Build 3 NVIDIA Chat is live'), 'the Feeds card names Build 3 NVIDIA Chat');
ok(js.includes('Last known deploy: <b>Build 3 NVIDIA Chat</b>'), 'the Project Hub CI/CD tab names Build 3 NVIDIA Chat');
ok(js.includes('47679826742'), 'Feeds + CI/CD name the Build 3 NVIDIA Chat deploy run');

console.log('\nAll Repair 52 runtime checks passed (' + pass + ' checks).');
