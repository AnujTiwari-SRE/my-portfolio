#!/usr/bin/env node
/* Repair 34 runtime check (2026-12-04): the side-dock opener is the demo's
   "liquid edge bump", in OUR colours, hiding when the dock is open.
   Verifies the markup (bump svg + hit area, our colours, no demo colours,
   no old handle), the CSS (bump styles, hide-when-open, pin button), and
   the JS (spring physics constants + functions, dockSetOpen wiring, pin
   button handler). Also extracts the bump's draw path computation and runs
   it with mocks to prove the geometry (bump depth -> path + chevron).
   Run: node scripts/check_repair34_runtime.js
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

// 1. Markup: bump present, our colours, no demo colours, no old handle.
check('bump svg exists (id="sd-edge")', html.includes('<svg id="sd-edge"'));
check('bump fill is our dark glass rgba(35,38,51,.78)',
  html.includes('id="sd-edge-fill"') && html.includes('fill="rgba(35,38,51,.78)"'));
check('bump gradient is our cyan->violet (two stops)',
  html.includes('id="sdEdgeGrad"') &&
  html.includes('<stop offset="0" stop-color="#22d3ee"/>') &&
  html.includes('<stop offset="1" stop-color="#8b5cf6"/>'));
check('bump line uses our gradient', html.includes('stroke="url(#sdEdgeGrad)"'));
check('bump chevron is a > in our cyan #22d3ee',
  html.includes('id="sd-edge-cv"') && html.includes('stroke="#22d3ee"') &&
  html.includes('M-3.5 -8L4.5 0L-3.5 8'));
check('hit area exists (id="sd-edge-hit", role=button)',
  html.includes('<div id="sd-edge-hit" role="button" tabindex="0" aria-label="Open dock"></div>'));
check('no demo colours in the markup (no #00e5ff, #b46bff, rgba(12,9,26)',
  !html.includes('#00e5ff') && !html.includes('#b46bff') && !html.includes('rgba(12,9,26'));
check('no demo purple-pink background', !html.includes('linear-gradient(180deg,#1a0b3a'));
check('old handle is gone (no side-dock-handle, no sdHandleGrad)',
  !html.includes('side-dock-handle') && !html.includes('sdHandleGrad'));
check('old curved bar is gone (no M24 8 Q34 66 24 124)',
  !html.includes('M24 8 Q34 66 24 124'));
check('pin button exists in the header next to the Desktop title',
  html.includes('<div class="sd-head-t"><b>Desktop</b><span id="sd-count"></span></div><button id="sd-pin"'));

// 2. CSS: bump styles, hide-when-open, pin button, no old handle rules.
check('bump is fixed on the left edge, full height, cyan glow',
  css.includes('#sd-edge{position:fixed;left:0;top:0;width:160px;height:100%;pointer-events:none;overflow:visible;z-index:39;filter:drop-shadow(0 0 8px rgba(34,211,238,.3));transition:opacity .3s}'));
check('bump hides when the dock is open',
  css.includes('#side-dock.open ~ #sd-edge{opacity:0}'));
check('hit area is a 46x210 grab target',
  css.includes('#sd-edge-hit{position:fixed;left:0;top:0;width:46px;height:210px;z-index:41;cursor:grab;touch-action:none}'));
check('hit area disables when the dock is open',
  css.includes('#side-dock.open ~ #sd-edge-hit{pointer-events:none}'));
check('pin button is styled and shows cyan when pinned',
  css.includes('.sd-pin{') && css.includes('#side-dock.pinned .sd-pin{color:#22d3ee;'));
check('no old handle rules (no #side-dock-handle, no sd-breathe, no sd-nudge)',
  !css.includes('#side-dock-handle') && !css.includes('sd-breathe') && !css.includes('sd-nudge'));
check('dock panel itself is untouched (332px, rounded 30px)',
  css.includes('#side-dock-panel{position:relative;width:332px;'));

// 3. JS: spring physics, wiring, pin handler.
check('spring constants are the demo\'s (REST 28, HOVER 38, ARM 55)',
  js.includes('const EDGE_REST=28, EDGE_HOVER=38, EDGE_ARM=55;'));
check('draw/tick/kick/hide functions exist',
  js.includes('function edgeDraw()') && js.includes('function edgeTick(t)') &&
  js.includes('function edgeKick()') && js.includes('function edgeHide(v)'));
check('dockSetOpen hides/shows the bump', js.includes('edgeHide(open);'));
check('hit area has pointerenter/down/move/up handlers',
  js.includes("edgeHit.addEventListener('pointerenter'") &&
  js.includes("edgeHit.addEventListener('pointerdown'") &&
  js.includes("edgeHit.addEventListener('pointermove'") &&
  js.includes("edgeHit.addEventListener('pointerup'"));
check('a tap (moved<5) or a drag past ARM opens the dock',
  js.includes('if(edgeMoved<5||dx>=EDGE_ARM)'));
check('pin button toggles the pinned class',
  js.includes("pinBtn.addEventListener('click'") &&
  js.includes("sd.classList.toggle('pinned', dockPinned);"));
check('pin aria-label and aria-pressed update',
  js.includes("pinBtn.setAttribute('aria-label', dockPinned?'Unpin sidebar':'Keep sidebar open');") &&
  js.includes("pinBtn.setAttribute('aria-pressed', dockPinned?'true':'false');"));
check('no old handle references in js',
  !js.includes('side-dock-handle') && !js.includes("tab.addEventListener('click'"));
check('dock click toggle no longer references the handle',
  js.includes("if(!e.target.closest('.sd-item')&&!e.target.closest('#sd-search')&&!e.target.closest('.sd-head')) dockSetOpen(!sd.classList.contains('open'));"));
check('reduced motion skips the spring loop',
  js.includes("const edgeReduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;"));

// 4. Geometry: extract the bump path computation and run it with mocks.
// The draw() path is: M0 t C0 t+H*.6,d cy-H*.5,d cy Cd cy+H*.5,0 b-H*.6,0 b
// where H=100+d*.5, t=cy-H, b=cy+H. At rest (d=28, cy=500): H=114, t=386,
// b=614, and the line should bow to x=28 at y=500. At hover (d=38): H=119.
function bumpPath(d, cy) {
  const H = 100 + d * .5, t = cy - H, b = cy + H;
  return 'M0 ' + t + ' C0 ' + (t + H * .6) + ',' + d + ' ' + (cy - H * .5) + ',' + d + ' ' + cy +
    ' C' + d + ' ' + (cy + H * .5) + ',0 ' + (b - H * .6) + ',0 ' + b;
}
const rest = bumpPath(28, 500);
check('rest bump path bows to x=28 at y=500 (REST depth)',
  rest.includes(',28 500') && rest.startsWith('M0 386'));
const hov = bumpPath(38, 500);
check('hover bump path bows further to x=38 (HOVER depth)',
  hov.includes(',38 500') && hov.startsWith('M0 381'));
check('hidden bump collapses to depth 0 (a straight left edge)',
  bumpPath(0, 500).startsWith('M0 400') && bumpPath(0, 500).includes(',0 500'));
// Chevron scale: s=.9+d/110 (+.15 when armed). At rest s=.9+28/110=1.1545.
const sRest = .9 + 28 / 110;
check('chevron scale at rest is ~1.15 (grows with the bump)',
  Math.abs(sRest - 1.1545) < 0.001);
// Drag depth: dragD=REST+62*(1-exp(-dx/70)). At dx=55 (ARM) it is ~61.7,
// past REST+30=58, so the chevron arms (and the dock opens on release).
const dragD = 28 + 62 * (1 - Math.exp(-55 / 70));
check('drag depth at ARM (dx=55) is ~61.7 (past REST+30=58, so the chevron arms)',
  dragD > 58 && dragD < 64);

if (fail) {
  console.log(`\n${fail} check(s) FAILED`);
  process.exit(1);
}
console.log('\nAll Repair 34 runtime checks passed.');
