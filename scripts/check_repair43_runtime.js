/* Runtime check for Repair 43 (Start menu right-click menu).
   Extracts the real Start-pin helpers and menu builder from js/app.js and
   runs them against mocks. Run: node scripts/check_repair43_runtime.js */
const fs = require('fs');
const assert = require('node:assert');
let pass = 0;
function ok(c, msg) { assert.ok(c, msg); pass++; console.log('PASS  ' + msg); }
const js = fs.readFileSync('js/app.js', 'utf8');

/* --- source-level: the pieces are in place --- */
ok(js.includes("grid.addEventListener('contextmenu', e=>{"), 'delegated contextmenu on #app-grid');
ok(js.includes("const pinnedTiles=getStartPins().map(id=>{"), 'renderAppGrid renders the Pinned grid from the dynamic list');
ok(js.includes("localStorage.getItem('ciago_start_pinned')"), 'Start pins persist under ciago_start_pinned');
ok(js.includes("function startMenuItems(id, isRecent){"), 'startMenuItems exists');
ok(js.includes("function openStartMenu(appId, isRecent, x, y){"), 'openStartMenu exists');
ok(!js.includes("const pinnedTiles=AG_PINNED.map(id=>{"), 'the fixed AG_PINNED render is gone');

/* --- behaviour: run the REAL helpers with mocks --- */
/* In-memory localStorage mock. */
const store = {};
global.localStorage = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; },
};
/* The real app list + pinned default, extracted from the file.
   (const/let inside eval() do not leak to this scope, so the array literals
   are evaluated and bound here as real consts — the eval'd helpers below
   then see them through the scope chain.) */
const agAppsStart = js.indexOf('const AG_APPS=') + 'const AG_APPS='.length;
const AG_APPS = eval(js.slice(agAppsStart, js.indexOf('];', agAppsStart) + 1));
const agPinnedStart = js.indexOf('const AG_PINNED=') + 'const AG_PINNED='.length;
const AG_PINNED = eval(js.slice(agPinnedStart, js.indexOf('];', agPinnedStart) + 1));
/* Mocks for the helpers' other dependencies. */
let renderGridCalls = 0;
function renderAppGrid() { renderGridCalls++; }
let RECENT_APPS = ['terminal', 'files', 'music', 'browser'];
global.windows = {};
let tbPins = ['home', 'terminal', 'calc'];
function getTaskbarPins() { return tbPins; }
const pinTbCalls = [], unpinTbCalls = [];
function pinTaskbarApp(id) { pinTbCalls.push(id); if (!tbPins.includes(id)) tbPins.push(id); }
function unpinTaskbarApp(id) { unpinTbCalls.push(id); tbPins = tbPins.filter((x) => x !== id); }
let overviewOpen = false;
let routeCalls = [], hideGridCalls = 0, closeCalls = [];
function route(id) { routeCalls.push(id); }
function hideAppGrid() { hideGridCalls++; }
function closeWin(id) { closeCalls.push(id); }
function icon(n) { return ''; }
let hideMenuCalls = 0;
function hideIconMenu() { hideMenuCalls++; }
const fakeMenu = { innerHTML: '', _open: false, classList: { add(c) { if (c === 'open') fakeMenu._open = true; } }, style: {}, querySelectorAll() { return []; } };
function iconMenuEl() { return fakeMenu; }

/* Extract + eval the real Start-pin helpers. The slice ends at let RECENT=[]
   (not at appGridEl) — the file's own `let RECENT_APPS=[];` sits between
   the helpers and appGridEl, and eval'ing it would create an eval-scope
   binding that shadows this check's RECENT_APPS. */
const helpersSrc = js.slice(js.indexOf('let START_PINS=null;'), js.indexOf('let RECENT=[];'));
eval(helpersSrc);
/* The real placeIconMenu (openStartMenu calls it) — function declarations
   from eval() do leak to this scope, so the eval'd menu code sees it.
   innerWidth/innerHeight are mocked for the placement math. */
global.innerWidth = 1920; global.innerHeight = 1080;
eval(js.slice(js.indexOf('function placeIconMenu'), js.indexOf('function openIconMenu')));
/* Extract + eval the real menu builder/action (up to route). */
const menuSrc = js.slice(js.indexOf('function startMenuItems'), js.indexOf('function route(id){'));
eval(menuSrc);

/* 1. Default Start pinned list equals AG_PINNED. */
ok(JSON.stringify(getStartPins()) === JSON.stringify(AG_PINNED), 'default Start pinned list equals AG_PINNED (' + AG_PINNED.length + ' apps)');
ok(getStartPins().length === 8 && getStartPins()[0] === 'terminal' && getStartPins()[7] === 'music', 'default order is AG_PINNED order (terminal first, music last)');

/* 2. Pin/unpin to Start persists the order, no duplicates. */
renderGridCalls = 0;
pinStartApp('browser');
ok(getStartPins().includes('browser') && getStartPins().length === 9, 'pin to Start appends the app');
ok(store.ciago_start_pinned && JSON.parse(store.ciago_start_pinned).includes('browser'), 'pin to Start persists to localStorage');
pinStartApp('browser');
ok(getStartPins().length === 9, 'pinning twice does not duplicate');
ok(renderGridCalls === 2, 'pinning re-renders the grid');
unpinStartApp('browser');
ok(!getStartPins().includes('browser') && getStartPins().length === 8, 'unpin from Start removes it');
ok(JSON.parse(store.ciago_start_pinned).length === 8, 'unpin persists the shortened list');

/* 3. Unpinning from Start leaves the app in AG_APPS (so the A-Z list keeps it). */
unpinStartApp('terminal');
ok(!getStartPins().includes('terminal'), 'terminal unpinned from Start');
ok(AG_APPS.some((a) => a[1] === 'terminal'), 'terminal is still in AG_APPS after unpinning from Start');
pinStartApp('terminal'); // restore the default for the later checks
ok(getStartPins().length === 8, 're-pinning restores the default list');

/* 4. Removing a recent app drops it from RECENT_APPS and the stored list. */
removeRecentApp('music');
ok(!RECENT_APPS.includes('music') && RECENT_APPS.length === 3, 'Remove from recent drops the id from RECENT_APPS');
ok(JSON.parse(store.ciago_recent_apps).length === 3 && !JSON.parse(store.ciago_recent_apps).includes('music'), 'Remove from recent persists the shortened recent list');
removeRecentApp('music');
ok(RECENT_APPS.length === 3, 'removing a non-recent id is a no-op');

/* 5. startWindowId maps the two apps whose window id differs. */
ok(startWindowId('resume') === 'pdfviewer', 'resume opens the pdfviewer window');
ok(startWindowId('search') === 'filesearch', 'search opens the filesearch window');
ok(startWindowId('terminal') === 'terminal' && startWindowId('music') === 'music', 'all other apps map 1:1');

/* 6. startMenuItems for the three cases in the brief. */
/* (a) a pinned app with an open window: terminal is Start-pinned + taskbar-pinned, window open. */
global.windows = { terminal: { style: { display: 'flex' }, classList: { contains: () => false } } };
let items = startMenuItems('terminal', false).map((i) => i.a);
ok(items.join(',') === 'open,unpin-taskbar,unpin-start,close', '(a) pinned app + open window: Open, Remove from taskbar, Unpin from Start, Close window — got ' + items.join(','));
/* (b) an unpinned app with no window: browser is not pinned anywhere, no window. */
global.windows = {};
items = startMenuItems('browser', false).map((i) => i.a);
ok(items.join(',') === 'open,pin-taskbar,pin-start', '(b) unpinned app + no window: Open, Pin to taskbar, Pin to Start — got ' + items.join(','));
/* (c) a recent-apps row: files is Start-pinned, not taskbar-pinned, no window, in the recent list. */
items = startMenuItems('files', true).map((i) => i.a);
ok(items.join(',') === 'open,pin-taskbar,unpin-start,remove-recent', '(c) recent row: Open, Pin to taskbar, Unpin from Start, Remove from recent — got ' + items.join(','));
/* A minimized window does not count as an open window. */
global.windows = { terminal: { style: { display: 'none' }, classList: { contains: () => false } } };
ok(!startMenuItems('terminal', false).some((i) => i.a === 'close'), 'a minimized window is not offered Close window');

/* 7. openStartMenu opens the #icon-menu with the right items, and refuses bad input. */
overviewOpen = false;
global.windows = {};
fakeMenu.innerHTML = ''; fakeMenu._open = false;
openStartMenu('browser', false, 300, 200);
ok(fakeMenu._open === true, 'openStartMenu opens the menu');
ok(fakeMenu.innerHTML.includes('data-a="open"') && fakeMenu.innerHTML.includes('Pin to taskbar') && fakeMenu.innerHTML.includes('Pin to Start'), 'the menu contains Open / Pin to taskbar / Pin to Start');
ok(!fakeMenu.innerHTML.includes('remove-recent') && !fakeMenu.innerHTML.includes('Close window'), 'no Remove from recent / Close window for a plain unpinned app with no window');
ok(fakeMenu.style.left === '300px' && fakeMenu.style.top === '200px', 'the menu is positioned at the cursor');
overviewOpen = true;
fakeMenu._open = false; fakeMenu.innerHTML = '';
openStartMenu('browser', false, 300, 200);
ok(fakeMenu._open === false && fakeMenu.innerHTML === '', 'the menu never opens while the overview is open');
overviewOpen = false;
openStartMenu('not-a-real-app', false, 300, 200);
ok(fakeMenu._open === false, 'the menu never opens for an id that is not in AG_APPS');

/* 8. startMenuAction dispatches correctly. */
routeCalls = []; hideGridCalls = 0; closeCalls = [];
startMenuAction('open', 'music');
ok(hideGridCalls === 1 && routeCalls[0] === 'music', 'Open hides the launcher and routes');
startMenuAction('pin-taskbar', 'browser');
ok(pinTbCalls.includes('browser'), 'Pin to taskbar calls the Repair 42 helper');
startMenuAction('unpin-taskbar', 'terminal');
ok(unpinTbCalls.includes('terminal'), 'Remove from taskbar calls the Repair 42 helper');
global.windows = { pdfviewer: { style: { display: 'flex' }, classList: { contains: () => false } } };
startMenuAction('close', 'resume');
ok(closeCalls[0] === 'pdfviewer', 'Close window on Resume closes the pdfviewer window');
/* 9. placeIconMenu: the shared placer measures the real menu size.
   The menu is a fake element with a known offsetWidth/offsetHeight; the
   viewport is mocked at 1920x1080. */
const placeSrc = js.slice(js.indexOf('function placeIconMenu'), js.indexOf('function openIconMenu'));
global.innerWidth = 1920; global.innerHeight = 1080;
const placeMenu = { offsetWidth: 220, offsetHeight: 100, style: {} };
function iconMenuElPlace() { return placeMenu; }
/* placeIconMenu closes over iconMenuEl — rebind it by evaluating a wrapper
   that calls the real function with the fake menu in scope. */
const placeFn = eval('(function(){ const iconMenuEl = iconMenuElPlace; ' + placeSrc.replace('function placeIconMenu', 'return function placeIconMenu') + ' })()');
placeFn(960, 540);
ok(placeMenu.style.left === '960px' && placeMenu.style.top === '540px', 'a click in the middle of the screen opens the menu at the cursor (960, 540)');
placeFn(960, 1050);
ok(placeMenu.style.top === '972px', 'a 100px-tall menu right-clicked at y=1050 (innerHeight-30) lands at top=972 (innerHeight-108), just above the taskbar — not innerHeight-220=860');
placeFn(1900, 540);
ok(placeMenu.style.left === '1692px', 'a click near the right edge shifts the menu left to innerWidth-mw-8 (1920-220-8=1692)');
placeFn(2, 2);
ok(placeMenu.style.left === '8px' && placeMenu.style.top === '8px', 'a click at the top-left corner clamps to the 8px margin');
placeMenu.offsetWidth = 260; placeMenu.offsetHeight = 200;
placeFn(960, 1000);
ok(placeMenu.style.top === '872px', 'a taller (200px) menu shifts further up (1080-200-8=872) — the placement follows the real size, not a hardcoded 220');
console.log('\nAll Repair 43 runtime checks passed (' + pass + ' checks).');
