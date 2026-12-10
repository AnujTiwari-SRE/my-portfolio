/* Runtime check: Phase 5 — chat phone/tablet layouts, tablet terminal.
   Evals the REAL chat slice of js/app.js (muShell..muShowView) plus the REAL
   viewportProfile() in a vm against a minimal DOM mock, then drives the
   Phase 5 functions: muTabletPane, muRightVisible, muToggleRight,
   muSyncPill, muSyncTitle, muShowView. Run:
   node scripts/check_phase5_runtime.js */
const fs = require('fs');
const path = require('path');
const assert = require('node:assert');
const vm = require('node:vm');
let pass = 0;
function ok(c, msg) { assert.ok(c, msg); pass++; console.log('PASS  ' + msg); }
const ROOT = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8');
const chatJs = js.slice(js.indexOf('function muShell(){'), js.indexOf('function muSearchOverlay(q){'));
assert.ok(chatJs.length > 20000, 'chat slice found, len=' + chatJs.length);
assert.ok(chatJs.includes('function muTabletPane(){'), 'slice has muTabletPane');
assert.ok(chatJs.includes('function muSyncTitle(){'), 'slice has muSyncTitle');
const vpStart = js.indexOf('function viewportProfile(w, h){');
const vpEnd = js.indexOf("return 'desktop';", vpStart);
const vpJs = js.slice(vpStart, js.indexOf('}', vpEnd) + 1);
assert.ok(vpJs.includes("if (w<=359) return 'cover';"), 'viewportProfile slice found');

/* ---- mocks ---- */
function makeClassList() {
  const set = new Set();
  return {
    add: (c) => { set.add(c); }, remove: (c) => { set.delete(c); },
    toggle: (c) => { if (set.has(c)) { set.delete(c); return false; } set.add(c); return true; },
    contains: (c) => set.has(c),
    _set: set,
  };
}
function makeEl() {
  return {
    textContent: '', innerHTML: '', hidden: false, value: '', style: {},
    classList: makeClassList(), dataset: {},
    focus() {}, click() {}, addEventListener() {},
    querySelector: () => null, querySelectorAll: () => [],
  };
}
const titleEl = makeEl();
const pillEl = makeEl();
const backdropEl = makeEl();
const inputEl = makeEl();
const shellEl = makeEl();
shellEl.clientWidth = 820;
shellEl.querySelector = (sel) => (sel === '#mu-pill' ? pillEl : sel === '#mu-backdrop' ? backdropEl : null);
const mockWin = makeEl();
mockWin.querySelector = (sel) => {
  if (sel === '.mu-top-title') return titleEl;
  if (sel === '#mu-input') return inputEl;
  if (sel.startsWith('#mu-view-')) return makeEl();
  return null;
};
mockWin.querySelectorAll = () => [];
const documentMock = {
  querySelector: (sel) => (sel === '#mu-shell' ? shellEl : null),
  body: { dataset: { vp: 'tablet' } },
};
const MU = {
  view: 'chat',
  current: { id: 'mu-1', title: 'What is Ciago OS?', messages: [{ role: 'user', content: 'What is Ciago OS?' }] },
  chats: [],
};
const sandbox = {
  console, document: documentMock, windows: { copilot: mockWin },
  MU, localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  setTimeout, clearTimeout, Date, innerWidth: 390, innerHeight: 844,
};
vm.createContext(sandbox);
vm.runInContext(chatJs, sandbox);
vm.runInContext(vpJs, sandbox);
const { muTabletPane, muRightVisible, muToggleRight, muSyncPill, muSyncTitle, muShowView, viewportProfile } = sandbox;

/* ---- viewportProfile: the widths the tablet rules depend on ---- */
ok(viewportProfile(390) === 'phone', '390px is profile phone');
ok(viewportProfile(340) === 'cover', '340px is profile cover (true cover, <=359)');
ok(viewportProfile(820) === 'fold', '820px is profile fold — the tablet reference width, so tablet rules must cover fold too');
ok(viewportProfile(1024) === 'tablet', '1024px is profile tablet');
ok(viewportProfile(1440) === 'laptop', '1440px is profile laptop');

/* ---- tablet 820px (fold): the right panel starts COLLAPSED (user,
   2026-12-10) — the avatar pill shows; toggle/pill reopen it in-flow ---- */
documentMock.body.dataset.vp = 'tablet'; shellEl.clientWidth = 820;
shellEl.classList._set.clear();
ok(muTabletPane() === true, 'tablet 820px: muTabletPane() is true');
ok(muRightVisible() === false, 'tablet 820px: muRightVisible() is false by default (panel starts collapsed)');
muSyncPill();
ok(pillEl.hidden === false, 'tablet 820px: the pill shows while the panel is collapsed');
muToggleRight();
ok(shellEl.classList.contains('mu-right-open'), 'tablet: the panel toggle opens the panel (mu-right-open, in-flow)');
ok(muRightVisible() === true, 'tablet: muRightVisible() is true after opening');
muSyncPill();
ok(pillEl.hidden === true, 'tablet: the pill hides once the panel is open');
muToggleRight();
ok(!shellEl.classList.contains('mu-right-open'), 'tablet: the panel toggle closes the panel again');
ok(muRightVisible() === false, 'tablet: muRightVisible() is false again after closing');

/* ---- fold 820px (the tablet reference width classifies as fold) ---- */
documentMock.body.dataset.vp = 'fold'; shellEl.clientWidth = 820;
shellEl.classList._set.clear();
ok(muTabletPane() === true, 'fold 820px: muTabletPane() is true — the fold profile is covered');
ok(muRightVisible() === false, 'fold 820px: the right panel starts collapsed, like tablet');

/* ---- phone 390px: no tablet pane, panel hidden, toggle opens it ---- */
documentMock.body.dataset.vp = 'phone'; shellEl.clientWidth = 390;
shellEl.classList._set.clear();
ok(muTabletPane() === false, 'phone 390px: muTabletPane() is false');
ok(muRightVisible() === false, 'phone 390px: muRightVisible() is false (shell <1366, panel closed)');
muToggleRight();
ok(shellEl.classList.contains('mu-right-open'), 'phone: the panel toggle opens the panel overlay (mu-right-open)');
ok(muRightVisible() === true, 'phone: muRightVisible() is true once opened');

/* ---- desktop 1400px: panel visible by width, toggle hides it ---- */
documentMock.body.dataset.vp = 'desktop'; shellEl.clientWidth = 1400;
shellEl.classList._set.clear();
ok(muTabletPane() === false, 'desktop 1400px: muTabletPane() is false');
ok(muRightVisible() === true, 'desktop 1400px: muRightVisible() is true by width');
muToggleRight();
ok(shellEl.classList.contains('mu-right-hidden'), 'desktop: the panel toggle hides the panel');
ok(muRightVisible() === false, 'desktop: muRightVisible() is false after hiding');

/* ---- phone header title: the conversation title on a narrow shell ---- */
documentMock.body.dataset.vp = 'phone'; shellEl.clientWidth = 390;
MU.view = 'chat';
MU.current = { id: 'mu-1', title: 'What is Ciago OS?', messages: [{ role: 'user', content: 'What is Ciago OS?' }] };
muSyncTitle();
ok(titleEl.textContent === 'What is Ciago OS?', 'phone 390px: the header shows our own conversation title');
shellEl.clientWidth = 1400;
muSyncTitle();
ok(titleEl.textContent === 'Chat', 'wide shell: the header keeps "Chat"');
shellEl.clientWidth = 390;
MU.current = { id: 'mu-2', title: 'New chat', messages: [] };
muSyncTitle();
ok(titleEl.textContent === 'Chat', 'phone blank chat: the header shows "Chat", not "New chat"');
MU.current = { id: 'mu-1', title: 'What is Ciago OS?', messages: [{ role: 'user', content: 'x' }] };
muShowView('chat');
ok(titleEl.textContent === 'What is Ciago OS?', 'muShowView keeps the conversation title on a narrow shell');
MU.view = 'feed';
muSyncTitle();
ok(titleEl.textContent === 'Feed', 'muSyncTitle shows the view name for Feed');

console.log('\nphase5 runtime: ' + pass + '/' + pass + ' pass');
