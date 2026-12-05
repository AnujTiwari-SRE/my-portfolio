#!/usr/bin/env node
/* Repair 38 runtime check — runs the REAL functions from js/app.js with
   mocks (no browser needed) and asserts behaviour, not just strings.
   Part 1: Terminal-here sets cwd. Part 3: single-layer clip-path wobble.
   Parts 2 + 4 are verified against the real source / data files. */
const fs = require('fs');
const assert = require('node:assert');

const src = fs.readFileSync('js/app.js', 'utf8');
let pass = 0;
function ok(cond, msg) { assert.ok(cond, msg); pass++; console.log('PASS  ' + msg); }
function grab(name) {
  const start = src.indexOf('function ' + name);
  assert.ok(start >= 0, name + ' not found');
  const brace = src.indexOf('{', start);
  let i = brace, depth = 0, j = i;
  for (; j < src.length; j++) {
    if (src[j] === '{') depth++;
    if (src[j] === '}') { depth--; if (depth === 0) { j++; break; } }
  }
  return src.slice(start, j);
}

/* ---------- Part 1: Terminal here sets cwd ---------- */
const ctxCode = `
  let cwd = '/home/anuj';
  let opened = 0, titled = 0;
  function openTerminal(){ opened++; }
  function setTermTitle(){ titled++; }
  function feSelectedEntries(){ return []; }
  function feOpenEntry(){}
  function feRestore(){}
  function feDeletePermanent(){}
  function feRename(){}
  function feDeleteToTrash(){}
  function feNewFolder(){}
  function feRenderItems(){}
  function toast(){}
  const navigator = {};
  ${grab('feItemMenu')}
  ${grab('feEmptyMenu')}
  return {
    getCwd: () => cwd,
    feItemMenu, feEmptyMenu,
    counts: () => ({opened, titled}),
  };
`;
const ctx = new Function(ctxCode)();
function termHere(items) {
  const it = items.find((x) => x && x.label === 'Terminal here');
  assert.ok(it, 'Terminal here item exists');
  it.fn();
  return ctx.getCwd();
}
// Main branch: right-click a folder inside /home/anuj/projects.
let cwd = termHere(ctx.feItemMenu({}, '/home/anuj/projects', { dir: true, name: 'myapp', effParent: '/home/anuj/projects' }));
ok(cwd === '/home/anuj/projects/myapp', 'Part 1: Terminal here on a folder sets cwd to that folder (got ' + cwd + ')');
// Main branch: right-click a file -> current folder.
cwd = termHere(ctx.feItemMenu({}, '/home/anuj', { dir: false, name: 'about.txt', effParent: '/home/anuj' }));
ok(cwd === '/home/anuj', 'Part 1: Terminal here on a file sets cwd to its folder (got ' + cwd + ')');
// This PC branch: right-click Projects in the thispc view.
cwd = termHere(ctx.feItemMenu({}, 'thispc', { dir: true, name: 'Projects', effParent: 'thispc', nav: '/home/anuj/projects', full: '/home/anuj/projects' }));
ok(cwd === '/home/anuj/projects', 'Part 1: Terminal here on a This PC entry sets cwd to its path (got ' + cwd + ')');
// Empty-space menu: right-click empty space in /home/anuj/projects.
cwd = termHere(ctx.feEmptyMenu({}, '/home/anuj/projects'));
ok(cwd === '/home/anuj/projects', 'Part 1: Terminal here on empty space sets cwd to the current folder (got ' + cwd + ')');
// Empty-space menu in thispc (not a real path) falls back to /home/anuj.
cwd = termHere(ctx.feEmptyMenu({}, 'thispc'));
ok(cwd === '/home/anuj', 'Part 1: Terminal here in This PC falls back to /home/anuj (got ' + cwd + ')');
ok(ctx.counts().opened === 5 && ctx.counts().titled === 5, 'Part 1: openTerminal + setTermTitle called on every Terminal-here');

/* ---------- Part 3: single-layer clip-path wobble ---------- */
const wob = new Function(`
  const WOB_GRID = 4, WOB_MASS = 15, WOB_FRICTION = 3, WOB_K = 8;
  ${grab('wobbleModel')}
  ${grab('wobbleStep')}
  ${grab('wobbleRestError')}
  ${grab('wobbleRenderClip')}
  return { wobbleModel, wobbleStep, wobbleRestError, wobbleRenderClip };
`)();
const rect = { x: 100, y: 100, w: 300, h: 200 };
const m = wob.wobbleModel(rect);
const el = { style: {} };
function polyPts(el) {
  const cp = el.style.clipPath;
  assert.ok(cp && cp.startsWith('polygon(') && cp.endsWith(')'), 'clip-path is a polygon');
  return cp.slice(8, -1).split(',').map((s) => s.trim().split(/\s+/).map((v) => parseFloat(v)));
}
// (a) ONE clip-path polygon at rest, 12 boundary points, the rest rectangle.
wob.wobbleRenderClip(el, m, rect, 0, 0);
let pts = polyPts(el);
ok(pts.length === 12, 'Part 3: ONE clip-path polygon with 12 boundary points (got ' + pts.length + ')');
ok(pts[0][0] === 0 && pts[0][1] === 0 && pts[3][0] === 300 && pts[3][1] === 0 && pts[6][0] === 300 && pts[6][1] === 200 && pts[9][0] === 0 && pts[9][1] === 200,
  'Part 3: at rest the polygon IS the window rectangle (corners 0,0 / 300,0 / 300,200 / 0,200)');
// (c) No tile/clone elements are created: the render only writes two styles.
ok(Object.keys(el).length === 1 && Object.keys(el.style).length === 2 && 'clipPath' in el.style && 'transform' in el.style,
  'Part 3: no tile/clone elements created — only clipPath + transform are written');
// (b) The polygon tracks the grid boundary: drag the anchor 40px right,
//     step the springs, render with the drag translate — the outline must
//     deform (lag behind) instead of staying the rest rectangle.
m.anchor.x += 40;
let vel = 0;
for (let i = 0; i < 5; i++) vel = wob.wobbleStep(m, 16.7);
wob.wobbleRenderClip(el, m, rect, 40, 0);
pts = polyPts(el);
ok(pts.length === 12, 'Part 3: polygon still has 12 points while dragging');
const restRing = [[0, 0], [100, 0], [200, 0], [300, 0], [300, 66.7], [300, 133.3], [300, 200], [200, 200], [100, 200], [0, 200], [0, 133.3], [0, 66.7]];
const maxDev = Math.max(...pts.map(([x, y], i) => Math.max(Math.abs(x - restRing[i][0]), Math.abs(y - restRing[i][1]))));
ok(maxDev > 1, 'Part 3: polygon tracks the grid — outline deforms while dragging (max deviation ' + maxDev.toFixed(1) + 'px)');
ok(el.style.transform === 'translate3d(40.0px,0.0px,0)', 'Part 3: the drag translate carries the window (got ' + el.style.transform + ')');
// (d) The spring still settles: hold the anchor, step until rest.
for (let i = 0; i < 400; i++) wob.wobbleStep(m, 16.7);
ok(wob.wobbleRestError(m) < 0.6, 'Part 3: spring settles (rest error ' + wob.wobbleRestError(m).toFixed(3) + ' < 0.6)');
wob.wobbleRenderClip(el, m, rect, 40, 0);
pts = polyPts(el);
const settledDev = Math.max(...pts.map(([x, y], i) => Math.max(Math.abs(x - restRing[i][0]), Math.abs(y - restRing[i][1]))));
ok(settledDev < 1, 'Part 3: settled polygon is back to the rest rectangle (max deviation ' + settledDev.toFixed(2) + 'px)');

/* ---------- Part 2: sidebar (source) — Repair 38b: only the This PC button
   row is gone; heading stays, Browser storage is the main list WITH the
   sub-list ---------- */
ok(src.includes("'<div class=\"sb-h\">This PC</div>'"), 'Part 2: the This PC heading stays');
ok(!src.includes("This PC</span></button>") && !src.includes("feFolderSVG('This PC')"), 'Part 2: no This PC button row');
ok(src.includes('data-pc-x') && src.includes('_fePcOpen'), 'Part 2: Browser storage has an expand chevron + toggle state');
ok(src.includes('const pcKids'), 'Part 2: the sub-list (Home/Projects/Desktop/Experience/Skills) is back under Browser storage');
ok(src.includes('Browser storage') && src.includes('data-thispc'), 'Part 2: Browser storage button present');
ok(src.includes("if(path==='thispc')"), 'Part 2: the thispc VIEW still exists');

/* ---------- Part 4: GitLab data ---------- */
const projects = JSON.parse(fs.readFileSync('data/projects.json', 'utf8'));
const os = JSON.parse(fs.readFileSync('data/opensource.json', 'utf8'));
ok(projects.length === 10, 'Part 4: 10 projects');
ok(projects.some((p) => p.slug === 'osier' && p.stack.includes('Rust')), 'Part 4: Osier present (Rust)');
ok(projects.some((p) => p.slug === 'wexra' && p.githubUrl === 'https://gitlab.com/ciago-technologies-group/wexra'), 'Part 4: wexra present (GitLab URL)');
ok(os.opened === 16 && os.prs.length === 16, 'Part 4: opened 16, 16 PR entries');
ok(os.prs.filter((p) => p.url.startsWith('https://gitlab.com/')).length === 5, 'Part 4: exactly 5 GitLab MRs');
for (const n of [9714, 8098, 9712, 9675, 4616]) {
  ok(os.prs.some((p) => p.number === n), 'Part 4: GitLab MR ' + n + ' present');
}
ok(!os.prs.some((p) => /test:|Token verify|Serve live verification/i.test(p.title)), 'Part 4: no throwaway test MRs');
ok(os.merged === 1 && os.goalMerged === 100, 'Part 4: merged 1, goal 100');

console.log('\nAll Repair 38 runtime checks passed (' + pass + ' checks).');
