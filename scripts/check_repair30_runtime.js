#!/usr/bin/env node
/* Repair 30 runtime check (2026-12-04): the dock opener is a slim curved
   vertical bar (a tall parenthesis) with a chevron (>) in the centre.
   Verifies the markup (curved bar path + chevron path + gradient, no text
   labels, no circles), the CSS (transparent button, no capsule border,
   drop-shadow breathe, chevron flips when open, handle hides with the menu
   open), and the JS (pin toggle still works, aria-label updates, no label
   textContent update left).
   Run: node scripts/check_repair30_runtime.js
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

// 1. Markup: curved bar + chevron + gradient, no labels, no circles.
check('handle element exists', html.includes('id="side-dock-handle"'));
check('curved bar path present (M24 8 Q34 66 24 124)',
  html.includes('M24 8 Q34 66 24 124'));
check('bar uses the cyan->violet gradient',
  html.includes('url(#sdHandleGrad)') && html.includes('id="sdHandleGrad"'));
check('gradient stops are cyan #22d3ee and violet #8b5cf6',
  html.includes('<stop offset="0" stop-color="#22d3ee"/>') &&
  html.includes('<stop offset="1" stop-color="#8b5cf6"/>'));
check('chevron path present (M7 59 L15 66 L7 73)',
  html.includes('M7 59 L15 66 L7 73'));
check('chevron is a > (points right, tip at x=15)',
  html.includes('M7 59 L15 66 L7 73'));
check('no text labels in the handle (no sd-tab-lbl)',
  !html.includes('sd-tab-lbl'));
check('no circles in the handle (no <circle in the handle button)',
  (() => {
    const i = html.indexOf('id="side-dock-handle"');
    const j = html.indexOf('</button>', i);
    return i >= 0 && j > i && !html.slice(i, j).includes('<circle');
  })());
check('no line arrow in the handle (no M2 2l5 5-5 5)',
  !html.includes('M2 2l5 5-5 5'));
check('handle svg fills the box (viewBox 0 0 36 132)',
  html.includes('<svg viewBox="0 0 36 132"'));

// 2. CSS: transparent button, no capsule, drop-shadow breathe, flip, hide.
check('handle button is transparent (no capsule background)',
  css.includes('color:#22d3ee;background:transparent;'));
check('no ::before gradient border on the handle',
  !css.includes('#side-dock-handle::before'));
check('no .sd-tab-lbl rules left',
  !css.includes('.sd-tab-lbl{'));
check('handle still 36px x 132px, same position',
  css.includes('#side-dock-handle{position:absolute;left:calc(100% + 8px);top:50%;transform:translateY(-50%);width:36px;height:132px;'));
check('handle svg fills the box',
  css.includes('#side-dock-handle svg{width:36px;height:132px;'));
check('chevron flips 180deg when the dock is open',
  css.includes('#side-dock.open #side-dock-handle svg{transform:rotate(180deg)}'));
check('breathe is a drop-shadow glow (cyan + violet), not a box-shadow',
  css.includes('@keyframes sd-breathe{50%{filter:drop-shadow(0 0 8px rgba(34,211,238,.75)) drop-shadow(0 0 20px rgba(139,92,246,.4))}}'));
check('handle hides while the icon menu is open',
  css.includes('#side-dock.menu-open #side-dock-handle{opacity:0;pointer-events:none}'));
check('hover brightens the chevron and glows the bar',
  css.includes('#side-dock-handle:hover{color:#fff}') &&
  css.includes('#side-dock-handle:hover svg{filter:drop-shadow(0 0 6px rgba(34,211,238,.9))}'));
check('handle has no backdrop-filter blur rectangle',
  !css.includes('#side-dock-panel,#side-dock-handle{backdrop-filter:blur(8px)') &&
  !css.includes('#side-dock-panel,#side-dock-handle{backdrop-filter:blur(12px)'));

// 3. JS: pin toggle intact, aria-label updates, no label code left.
check('pin click handler still toggles dockPinned',
  js.includes("dockPinned=!dockPinned; sd.classList.toggle('pinned', dockPinned);"));
check('aria-label still updates (Unpin sidebar / Keep sidebar open)',
  js.includes("tab.setAttribute('aria-label', dockPinned?'Unpin sidebar':'Keep sidebar open');"));
check('no sd-tab-lbl reference left in js',
  !js.includes('sd-tab-lbl'));
check('dock click toggle still ignores the handle (it pins instead)',
  js.includes("!e.target.closest('#side-dock-handle')"));

if (fail) {
  console.log(`\n${fail} check(s) FAILED`);
  process.exit(1);
}
console.log('\nAll Repair 30 runtime checks passed.');
