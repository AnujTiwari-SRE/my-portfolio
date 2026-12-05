/* Runtime check for Repair 41 (side-dock edge bump hides when an app overlaps it).
   Extracts the real edgeOverlapSync from js/app.js and runs it against mock
   windows. Run: node scripts/check_repair41_runtime.js */
const fs = require('fs');
const assert = require('node:assert');
let pass = 0;
function ok(c, msg) { assert.ok(c, msg); pass++; console.log('PASS  ' + msg); }
const js = fs.readFileSync('js/app.js', 'utf8');

/* --- source-level: the hooks are in place --- */
ok(js.includes('function edgeOverlapSync(){'), 'edgeOverlapSync exists');
ok(js.includes('function edgeSync(){ edgeHide(edgeDockOpen || edgeOverlap); }'), 'edgeSync hides the bump on dock-open OR overlap');
ok(js.includes("function updateTaskbar(){ renderTaskbarApps(); syncDockDots(); if(window._edgeOverlapSync) window._edgeOverlapSync(); }"), 'updateTaskbar re-checks overlap on visibility changes');
ok(js.includes("window._edgeOverlapSync=edgeOverlapSync;"), 'the sync is exposed to the window lifecycle');
ok(!js.includes('edgeHide(open);'), 'the old dock-only hide call is gone (replaced by edgeSync)');

/* --- behaviour: run the REAL edgeOverlapSync with mock windows --- */
/* Extract the real function (it closes over edgeCy / edgeOverlap / edgeSync /
   inside renderSideDock) and eval it in a scope that provides those locals. */
const fnStart = js.indexOf('    function edgeOverlapSync(){');
const fnEnd = js.indexOf('    function edgeSync()', fnStart);
const fnText = js.slice(fnStart, fnEnd).trim();
let edgeCy = 400; // (Repair 47: unused now — the sliver strip is fixed at
// x 0-8. Repair 48: the strip is SHORT (panel height - 24px, fallback 60vh),
// vertically centred — no sized element in this harness, so it falls back.)
global.innerHeight = 800; // viewport 800px tall; the strip falls back to 60vh and spans y 160..640
let edgeOverlap = false;
let edgeHidden = false;
let edgeHitCalls = [];
function edgeHide(v) { edgeHidden = v; edgeHitCalls.push(v); }
function edgeSync() { edgeHide(edgeOverlap); } // dock closed in this harness
global.windows = {};
eval(fnText); // defines edgeOverlapSync in this scope
const runSync = () => { edgeOverlapSync(); return edgeOverlap; };
const rect = (l, t, r, b) => ({ getBoundingClientRect: () => ({ left: l, top: t, right: r, bottom: b }), style: { display: 'flex' }, classList: { contains: () => false } });
// 1. Homescreen: no windows -> bump visible (no overlap).
global.windows = {};
ok(runSync() === false, 'homescreen (no windows): bump visible');
// 2. Maximized window (covers the whole desktop) -> overlap -> bump hidden.
global.windows = { files: rect(0, 0, 1920, 1020) };
ok(runSync() === true, 'maximized window (full desktop): bump hidden');
// 3. Floating window in the centre, not touching the left edge -> bump visible.
edgeOverlap = false;
global.windows = { calc: rect(700, 300, 1020, 700) };
ok(runSync() === false, 'floating window clear of the left edge: bump visible');
// 4. Floating window dragged over the left edge (covers the bump strip) -> hidden.
global.windows = { files: rect(0, 250, 800, 900) };
ok(runSync() === true, 'window covering the left edge: bump hidden');
// 5. Minimized window (display none) does not count -> bump visible again.
edgeOverlap = false;
const minWin = rect(0, 0, 1920, 1020); minWin.style.display = 'none';
global.windows = { files: minWin };
ok(runSync() === false, 'minimized window (display none): bump visible');
// 6. A closing window does not count.
edgeOverlap = false;
const closing = rect(0, 0, 1920, 1020); closing.classList = { contains: (c) => c === 'closing' };
global.windows = { files: closing };
ok(runSync() === false, 'closing window: bump visible');
// 7. A window just right of the sliver strip (x starts at 8) does not overlap.
edgeOverlap = false;
global.windows = { notes: rect(8, 0, 900, 800) };
ok(runSync() === false, 'window starting exactly at x=8 (just right of the strip): sliver visible');
// 8. A window above the sliver strip (ends at y=16, strip starts at 16) does not overlap.
edgeOverlap = false;
global.windows = { notes: rect(0, 0, 800, 16) };
ok(runSync() === false, 'window ending at y=16, above the short strip (starts y=160): sliver visible');
// 9. A window covering only the top of the screen does not reach the short
// strip (Repair 48: the strip starts at y=160 with the 60vh fallback).
edgeOverlap = false;
global.windows = { notes: rect(0, 0, 800, 100) };
ok(runSync() === false, 'window covering only the top (ends y=100, strip starts y=160): sliver visible');
// 10. A window in the middle, covering the short strip, hides it.
edgeOverlap = false;
global.windows = { notes: rect(0, 300, 800, 500) };
ok(runSync() === true, 'window covering the short strip in the middle: sliver hidden');
console.log('\nAll Repair 41 runtime checks passed (' + pass + ' checks).');
