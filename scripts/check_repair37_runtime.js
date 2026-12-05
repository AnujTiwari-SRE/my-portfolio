#!/usr/bin/env node
/* Repair 37 runtime check (2026-12-05): lag (all screens) + island toast
   overlap + new-demo opener + Action Center scroll + taller collapsed
   island + island View fix.
   Verifies the CSS/JS by string checks AND by extracting the real
   edgeDraw / positionToasts / dockScheduleClose functions from js/app.js
   and running them with mocks (cosine bump geometry, toast top below the
   island in both states, no auto-close on coarse pointers).
   Run: node scripts/check_repair37_runtime.js
   Exits non-zero on any failure. */
const fs = require('fs');
const path = require('path');

const repo = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(repo, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(repo, 'css/styles.css'), 'utf8');
const js = fs.readFileSync(path.join(repo, 'js/app.js'), 'utf8');

let fail = 0;
const check = (name, ok) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
  if (!ok) fail++;
};

/* Extract a function/arrow body from js/app.js by brace matching. */
function extractFn(src, startMarker) {
  const i = src.indexOf(startMarker);
  if (i < 0) return null;
  const brace = src.indexOf('{', i);
  let depth = 0;
  for (let j = brace; j < src.length; j++) {
    if (src[j] === '{') depth++;
    else if (src[j] === '}') { depth--; if (depth === 0) return src.slice(i, j + 1); }
  }
  return null;
}

// ---------- Part A: no blur on windows + dock panel, all screens ----------
check('no-blur rule exists for .window and #side-dock-panel (all screens)',
  css.includes('.window,#side-dock-panel{backdrop-filter:none;-webkit-backdrop-filter:none;background:rgba(35,38,51,.94)}'));
check('the no-blur rule comes after the Repair 15/16 media queries',
  css.indexOf('.window,#side-dock-panel{backdrop-filter:none') > css.indexOf('@media (pointer: coarse){\n  #side-dock-panel{backdrop-filter:blur(8px)'));
check('desktop blur still exists for the island',
  css.includes('#dyn-island{') && css.includes('backdrop-filter:blur(24px) saturate(1.4)'));
check('desktop blur still exists for the Action Center',
  css.includes('#action-center{') && css.includes('backdrop-filter:blur(24px) saturate(1.4)'));
check('the video still plays (videoShouldPlay unchanged)',
  js.includes("function videoShouldPlay(){ return isVideoBg(bgSettings.style) && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches; }"));

// ---------- Part B/E: positionToasts (real function, mocked) ----------
const ptSrc = extractFn(js, 'function positionToasts(){');
check('positionToasts is a real top-level function', !!ptSrc);
{
  // Mock environment: a fake document + island state.
  const box = { style: {} };
  const isl = { offsetTop: 10 };
  const fakeDoc = { getElementById: (id) => (id === 'toasts' ? box : id === 'dyn-island' ? isl : null) };
  const ISL_ACT = { music: { h: 202 }, search: { h: 312 } };
  let ISL_OPEN = false, ISL_CUR = 'music';
  const islClosedH = () => 48;
  // Evaluate the extracted function in a scope with the mocks.
  const fn = new Function('document', 'ISL_ACT', 'ISL_OPEN', 'ISL_CUR', 'islClosedH',
    ptSrc.replace('function positionToasts(){', 'return (function(){') + ')();');
  // Closed (collapsed pill 48): top = 10 + 48 + 12 = 70.
  let top = fn(fakeDoc, ISL_ACT, false, 'music', islClosedH);
  check('toast top below the COLLAPSED island (10 + 48 + 12 = 70px)',
    box.style.top === '70px');
  // Open on the music pane: top = 10 + 48 + 202 + 12 = 272.
  fn(fakeDoc, ISL_ACT, true, 'music', islClosedH);
  check('toast top below the EXPANDED island, music pane (10 + 48 + 202 + 12 = 272px)',
    box.style.top === '272px');
  // Open on the search pane (tallest): 10 + 48 + 312 + 12 = 382.
  fn(fakeDoc, ISL_ACT, true, 'search', islClosedH);
  check('toast top below the EXPANDED island, search pane (10 + 48 + 312 + 12 = 382px)',
    box.style.top === '382px');
  // The inline top is never cleared.
  check('positionToasts never clears the inline top (no empty-string assignment)',
    !ptSrc.includes("box.style.top=''"));
  check('positionToasts is called from islOpen, islSetHeight, islClose and showToastEl',
    (js.match(/positionToasts\(\);/g) || []).length >= 4);
}

// ---------- Part C: edgeDraw (real function, mocked) — cosine bump ----------
const edSrc = extractFn(js, 'function edgeDraw(){');
check('edgeDraw is present in js/app.js', !!edSrc);
check('edgeDraw uses the new cosine polyline (N=44, H=150+d*.9, skew from edgeVy)',
  !!edSrc && edSrc.includes('H=150+d*.9') && edSrc.includes('N=44') &&
  edSrc.includes('Math.cos(Math.PI*w)') && edSrc.includes('edgeVy/1500'));
check('the old Bezier draw is gone', !js.includes('H=100+d*.5'));
check('chevron scale base is 0.7 (smaller than the demo 0.9)',
  !!edSrc && edSrc.includes('s=.7+d/110'));
{
  // Run the real edgeDraw with mocks and inspect the generated path.
  const calls = {};
  const mkEl = (name) => ({
    setAttribute: (k, v) => { calls[name + ':' + k] = v; },
    style: {},
  });
  const edgeLine = mkEl('line'), edgeFill = mkEl('fill'), edgeCv = mkEl('cv'), edgeHit = mkEl('hit');
  let edgeD = 32, edgeVy = 0, edgeCy = 500, edgeDrag = false;
  const EDGE_REST = 32;
  const fn = new Function('edgeD', 'edgeVy', 'edgeCy', 'edgeDrag', 'EDGE_REST',
    'edgeLine', 'edgeFill', 'edgeCv', 'edgeHit',
    edSrc.replace('function edgeDraw(){', 'return (function(){') + ')();');
  // Rest (d=32, cy=500, Vy=0): H=150+32*.9=178.8, path starts M0 321.2, max x=32 at y=500.
  fn(32, 0, 500, false, 32, edgeLine, edgeFill, edgeCv, edgeHit);
  const restPath = calls['line:d'] || '';
  check('rest bump is the cosine curve (starts M0 321.2, bows to x=32.0 at y=500.0)',
    restPath.startsWith('M0 321.2') && restPath.includes('32.0 500.0'));
  check('rest bump is tall (H=178.8, spans y 321.2 to 678.8)',
    restPath.includes('678.8'));
  check('the fill closes the same path (path + Z)',
    (calls['fill:d'] || '') === restPath + 'Z');
  // Chevron scale at rest: s=.7+32/110=0.9909.
  const cvT = calls['cv:transform'] || '';
  check('chevron scale at rest is ~0.99 (smaller than the old ~1.15)',
    cvT.includes('scale(0.990909090909091)') || cvT.includes('scale(0.9909'));
  // Hover (d=44): H=150+44*.9=189.6, starts M0 310.4, max x=44.0.
  fn(44, 0, 500, false, 32, edgeLine, edgeFill, edgeCv, edgeHit);
  const hovPath = calls['line:d'] || '';
  check('hover bump bows further to x=44.0 (starts M0 310.4)',
    hovPath.startsWith('M0 310.4') && hovPath.includes('44.0 500.0'));
  // Hidden (d=0): straight left edge — every L segment has x=0.0, starts M0 350.0.
  fn(0, 0, 500, false, 32, edgeLine, edgeFill, edgeCv, edgeHit);
  const hidPath = calls['line:d'] || '';
  const hidXs = hidPath.split('L').slice(1).map(s => parseFloat(s.split(' ')[0]));
  check('hidden bump collapses to a straight left edge (starts M0 350.0, every x is 0.0)',
    hidPath.startsWith('M0 350.0') && hidXs.length > 0 && hidXs.every(x => x === 0));
  // Skew: Vy=1500 -> sk=.3, Hu=178.8*1.3=232.44, so the path starts M0 267.6.
  fn(32, 1500, 500, false, 32, edgeLine, edgeFill, edgeCv, edgeHit);
  const skewPath = calls['line:d'] || '';
  check('vertical velocity skews the bump (liquid tilt, starts M0 267.6)',
    skewPath.startsWith('M0 267.6'));
  // Hit area follows cy-130 (260px tall).
  check('hit area translate is cy-130 (260px tall)',
    !!edSrc && edSrc.includes("edgeHit.style.transform='translateY('+(edgeCy-130)+'px)'"));
}
check('hit-area CSS is 260px tall',
  css.includes('#sd-edge-hit{position:fixed;left:0;top:0;width:46px;height:260px'));
check('drag clamp is [170, innerHeight-170]',
  js.includes('edgeCyt=Math.min(Math.max(e.clientY,170),innerHeight-170);'));
check('no demo colours in the bump markup',
  !html.includes('#00e5ff') && !html.includes('#b46bff') && !html.includes('rgba(12,9,26'));

// ---------- Part C: dockScheduleClose is a no-op on coarse pointers ----------
const dsSrc = extractFn(js, 'const dockScheduleClose=()=>{');
check('dockScheduleClose returns early on coarse pointers',
  !!dsSrc && dsSrc.includes("if(window.matchMedia('(pointer: coarse)').matches) return;"));
{
  let timeoutCalls = 0;
  const fakeSetTimeout = () => { timeoutCalls++; return 1; };
  const fakeMatch = (m) => ({ matches: m === '(pointer: coarse)' });
  const sd = { matches: () => false };
  const dockBusy = () => false;
  let dockCloseT = null;
  // Build a runnable copy: replace window.matchMedia / setTimeout / clearTimeout.
  const body = dsSrc
    .replace('const dockScheduleClose=()=>{', '')
    .replace(/}$/, '');
  const run = new Function('window', 'setTimeout', 'clearTimeout', 'dockBusy', 'sd', 'dockCloseT',
    body + '\nreturn dockCloseT;');
  // Coarse pointer: must NOT schedule.
  timeoutCalls = 0;
  run({ matchMedia: fakeMatch }, fakeSetTimeout, () => {}, dockBusy, sd, null);
  check('coarse pointer: dockScheduleClose schedules nothing', timeoutCalls === 0);
  // Fine pointer: must schedule the 450ms close.
  const fakeMatchFine = () => ({ matches: false });
  timeoutCalls = 0;
  run({ matchMedia: fakeMatchFine }, fakeSetTimeout, () => {}, dockBusy, sd, null);
  check('fine pointer: dockScheduleClose still schedules the 450ms close', timeoutCalls === 1);
}
check('a tap outside the dock closes it (document pointerdown closer)',
  js.includes("document.addEventListener('pointerdown',e=>{ if(!sd.classList.contains('open')) return; if(sd.contains(e.target)||(edgeHit&&edgeHit.contains(e.target))) return; if(!dockBusy()) dockSetOpen(false); });"));
check('Escape closes the dock',
  js.includes("document.addEventListener('keydown',e=>{ if(e.key!=='Escape'||!sd.classList.contains('open')) return;"));

// ---------- Part D: Action Center flex, 92px gap, list 140px ----------
check('panel max-height leaves a 24px top gap (100vh - 92px)',
  css.includes('max-height:calc(100vh - 92px)'));
check('panel is a flex column with overflow hidden when open',
  css.includes('#action-center.open{display:flex}') &&
  css.includes('overflow:hidden;flex-direction:column'));
check('notifications section flexes, Quick Settings is fixed',
  css.includes('#action-center>.ac-sec:nth-of-type(1){flex:1 1 auto;min-height:0;display:flex;flex-direction:column;overflow:hidden}') &&
  css.includes('#action-center>.ac-sec:nth-of-type(2){flex:none}'));
check('notification list is capped at 140px and still scrolls',
  /\.notif-list\{[^}]*max-height:140px/.test(css) && css.includes('.notif-list{') && css.includes('overflow-y:auto'));
check('both panel toggles show it as flex',
  js.includes("b.style.display='flex'") && js.includes("p.style.display='flex'"));
check('hideNotifBar removes the open class (Part D correction)',
  js.includes("function hideNotifBar(){ const b=notifBarEl(); if(b){ b.style.display='none'; b.classList.remove('open'); } }"));
check('ccPanelOpen recognises the flex display',
  js.includes("p.style.display==='flex'"));

// ---------- Part E: collapsed island +8px ----------
check('islClosedH is 48 / 44 / 40',
  js.includes("return 40; if(window.matchMedia('(max-width:1199px)').matches) return 44; return 48;"));
check('pill is 48px and the body top is 48px',
  css.includes('#dyn-island .di-pill{position:absolute;left:0;right:0;top:0;height:48px;') &&
  css.includes('#dyn-island .di-body{position:absolute;left:0;right:0;top:48px;'));
check('tablet island is 44px, phone island is 40px',
  css.includes('#dyn-island{min-width:240px;height:44px;top:9px}') &&
  css.includes('#dyn-island{min-width:0;width:min(220px,72vw);height:40px;top:8px'));
check('expanded pane heights are unchanged (music 202, search 312)',
  js.includes('h:202') && js.includes('h:312'));

// ---------- Part F: island View ----------
check('island action clicks stop propagation before islDoAction',
  js.includes("if(act){ e.stopPropagation(); islDoAction(act.dataset.diAct); return; }"));
check('nt-view closes the island and opens the Action Center',
  js.includes("else if(a==='nt-view'){ islClose(); toggleNotifBar(); }"));
check('the document click closer itself is unchanged',
  js.includes("document.addEventListener('click', e=>{ const b=notifBarEl();"));

if (fail) {
  console.log(`\n${fail} check(s) FAILED`);
  process.exit(1);
}
console.log('\nAll Repair 37 runtime checks passed.');
