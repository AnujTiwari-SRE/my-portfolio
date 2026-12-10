/* Runtime check for Repair 39 (overview): windows sharp, bright, clickable.
   Extracts the real openOverview/closeOverview/ovBgClose from js/app.js and
   runs them against mocks. Run: node scripts/check_repair39_runtime.js */
const fs = require('fs');
const assert = require('node:assert');
let pass = 0;
function ok(c, msg) { assert.ok(c, msg); pass++; console.log('PASS  ' + msg); }
const js = fs.readFileSync('js/app.js', 'utf8');
const css = fs.readFileSync('css/styles.css', 'utf8');

/* --- stacking: parse the real z-indexes from the CSS --- */
function zOf(re) { const m = css.match(re); assert.ok(m, 'rule found: ' + re); return parseInt(m[1], 10); }
const ovZ = zOf(/#overview\{[^}]*z-index:(\d+)/);
const deskZ = zOf(/#desktop\{[^}]*z-index:(\d+)/);
ok(ovZ < deskZ, 'overview z-index (' + ovZ + ') is below #desktop (' + deskZ + ') — windows sit above the overlay');
ok(!/#overview\{[^}]*backdrop-filter/.test(css), 'no backdrop-filter on the overview — nothing blurs the windows');
ok(css.includes("body.ov-open #dyn-island,body.ov-open #toasts{display:none}"), 'island + toasts hide while the overview is open');

/* --- behaviour: run the real functions with mocks --- */
const src = js.slice(js.indexOf('/* ---------- Activities overview ---------- */'), js.indexOf('/* ---------- window manager ---------- */'));
// Minimal DOM mock: elements carry a tag/class set + closest() + classList.
function el(tag, cls, parent) {
  const set = new Set((cls || '').split(' ').filter(Boolean));
  return {
    tag, cls: set, parent: parent || null,
    classList: { add(c) { set.add(c); }, remove(c) { set.delete(c); }, contains(c) { return set.has(c); } },
    style: {}, listeners: {},
    closest(sel) {
      let n = this;
      while (n) {
        if (sel === '.window' && n.cls.has('window')) return n;
        if (sel === '#overview' && n.tag === 'overview') return n;
        if (sel === '#taskbar' && n.tag === 'taskbar') return n;
        n = n.parent;
      }
      return null;
    },
    addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); },
    removeEventListener(t, f) { this.listeners[t] = (this.listeners[t] || []).filter((x) => x !== f); },
  };
}
const bodyEl = { classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, contains(c) { return this._s.has(c); } } };
const listeners = {};
const doc = {
  body: bodyEl,
  contains() { return true; },
  getElementById(id) { return id === 'overview' ? ovEl : id === 'task-overview' ? taskOvBtn : null; },
  addEventListener(t, f, cap) { (listeners[t] = listeners[t] || []).push(f); },
  removeEventListener(t, f) { listeners[t] = (listeners[t] || []).filter((x) => x !== f); },
};
const ovEl = el('overview', '');
ovEl.style.display = 'none';
const taskOvBtn = { classList: { add() {}, remove() {} } };
const winEl = el('div', 'window');
winEl.querySelector = () => ({ textContent: 'Files — /home/anuj' });
const windows = { files: winEl };
// Stubs the overview code touches.
global.document = doc;
global.window = { innerWidth: 1920, innerHeight: 1000 };
global.innerWidth = 1920; global.innerHeight = 1000;
const REDUCED_MOTION = false;
let focused = null;
function focusWin(id) { focused = id; }
function updateTaskbar() {}
function genieTeardown() {}
function wobbleTeardown() {}
function toast() {}
// Step 6: openOverview filters by workspace — stub the real helpers
// (wsOf/currentWS) the same way focusWin/updateTaskbar are stubbed.
let currentWS = 1;
function wsOf(el){ return (el && (el._ws || 1)); }
// Evaluate the real overview block (it references the stubs above).
eval(src + '\nthis.__ov = {openOverview, closeOverview, ovBgClose, toggleOverview};');
const O = global.__ov || this.__ov;
// openOverview: marks the body, installs the background-close handler.
winEl.style.display = 'block';
winEl.getBoundingClientRect = () => ({ left: 100, top: 100, width: 800, height: 500, right: 900, bottom: 600 });
winEl.animate = () => ({ onfinish: null, oncancel: null, cancel() {} });
O.openOverview();
ok(bodyEl.classList.contains('ov-open'), 'openOverview adds ov-open to the body (island/toasts hide)');
ok((listeners.click || []).length >= 1, 'openOverview installs the background-close click handler');
ok(ovEl.style.display === 'block', 'the overview overlay is shown');
// ovBgClose: window click is left alone (no close).
let closed = false;
const realClose = O.closeOverview;
// Click on a window element -> must NOT close.
O.ovBgClose({ target: winEl, stopPropagation() {} });
ok(ovEl.style.display === 'block' && bodyEl.classList.contains('ov-open'), 'clicking a window does NOT close the overview (it switches instead)');
// Click on the overview UI -> must NOT close.
O.ovBgClose({ target: el('div', 'ov-label', ovEl), stopPropagation() {} });
ok(ovEl.style.display === 'block', 'clicking the overview UI does NOT close it');
// Click on empty desktop -> closes.
const bg = el('div', '');
O.ovBgClose({ target: bg, stopPropagation() {} });
ok(ovEl.style.display === 'none' && !bodyEl.classList.contains('ov-open'), 'clicking empty desktop closes the overview and restores the island');
// Reopen, then close via the API: handler is removed.
O.openOverview();
ok((listeners.click || []).length >= 1, 'reopen reinstalls the handler');
O.closeOverview();
ok(!bodyEl.classList.contains('ov-open') && (listeners.click || []).length === 0, 'closeOverview removes the handler and unmarks the body');
// Step 6: the overview lists only the current workspace's windows.
winEl._ws = 2;
O.openOverview();
ok(!bodyEl.classList.contains('ov-open') && ovEl.style.display === 'none', 'a window on workspace 2 is NOT listed while on workspace 1 (overview stays closed)');
winEl._ws = 1;
console.log('\nAll Repair 39 runtime checks passed (' + pass + ' checks).');
