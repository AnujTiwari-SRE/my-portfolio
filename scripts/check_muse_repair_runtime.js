/* Runtime check: the muse.ai replication repair, exercised for real.
   Evals the REAL chat slice of js/app.js (copilotAsk..pkgFetch) in a vm
   against a minimal DOM/localStorage mock, then drives the repaired
   functions: Settings render (sendTimes), the live header status
   (Thinking... -> live step -> Connected), muNewChat, and the activity
   migration. Run: node scripts/check_muse_repair_runtime.js */
const fs = require('fs');
const path = require('path');
const assert = require('node:assert');
const vm = require('node:vm');
let pass = 0;
function ok(c, msg) { assert.ok(c, msg); pass++; console.log('PASS  ' + msg); }
const ROOT = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8');
const chatJs = js.slice(js.indexOf('async function copilotAsk(q, mode){'), js.indexOf('async function pkgFetch(q){'));
assert.ok(chatJs.length > 10000, 'chat slice found');

/* ---- mocks: localStorage, document, the chat window, real OS data ---- */
const store = new Map();
const localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, v); },
  removeItem: (k) => { store.delete(k); },
};
function makeEl() {
  return {
    textContent: '', innerHTML: '', hidden: false, value: '', style: {},
    classList: { add() {}, remove() {}, toggle() {} },
    focus() {}, click() {},
  };
}
const els = {
  '#mu-status-txt': makeEl(),
  '#mu-avatar': makeEl(),
  '#mu-status-ico': makeEl(),
  '#mu-pill-txt': makeEl(),
  '#mu-pill': makeEl(),
  '#mu-input': makeEl(),
  '#mu-tabpane': null,
};
const mockWin = {
  querySelector: (sel) => (sel in els ? els[sel] : null),
  querySelectorAll: () => [],
  addEventListener() {},
};
const documentMock = { querySelector: (sel) => (sel in els ? els[sel] : null) };
const D = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'profile.json'), 'utf8'));
const Dfull = { profile: D, projects: JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'projects.json'), 'utf8')) };

const sandbox = {
  console, localStorage, document: documentMock,
  windows: { copilot: mockWin },
  D: Dfull,
  VFS: { '/home/anuj': ['about.txt', 'resume.md', 'Anuj_Resume.pdf', '.flag.txt', 'projects', 'experience', 'skills'] },
  BG_ORDER: ['moonlit', 'aurora', 'video-aurora'],
  BG_LABELS: { moonlit: 'Moonlit Mountains', aurora: 'Aurora', 'video-aurora': 'Aurora — live wallpaper' },
  DEFAULT_TRACK: { trackName: 'Dilruba Dilnasheen', artistName: 'Rito Riba & Siddhant Kaushal' },
  setTimeout, clearTimeout, Date, fetch: async () => { throw new Error('no network in harness'); },
};
vm.createContext(sandbox);
/* esc is a top-level const outside the chat slice; the chat functions use it. */
vm.runInContext("const esc = s => String(s==null?'':s).replace(/[&<>\"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;'}[c]));", sandbox);
vm.runInContext(chatJs, sandbox);
/* Stub the heavy renderers so muNewChat only exercises its own logic. */
sandbox.muShowView = () => {};
sandbox.muRenderThread = () => {};
sandbox.muRenderSidebar = () => {};
/* let/const bindings do not attach to the vm global; read MU from the context. */
const MU = vm.runInContext('MU', sandbox);
const statusTxt = () => els['#mu-status-txt'].textContent;
const statusIco = () => els['#mu-status-ico'].innerHTML;
const pillTxt = () => els['#mu-pill-txt'].textContent;

(async () => {
  /* ============ (1) Settings renders — the sendTimes throw is gone ============ */
  ok(Array.isArray(MU.sendTimes), 'MU.sendTimes is initialised to an array');
  let html;
  ok((html = sandbox.muSettingsHTML('general')) && html.includes('Sent in the last minute'), 'muSettingsHTML(general) renders without throwing and shows the send count');
  /* Even if sendTimes were missing (the old bug), the guard keeps Settings open. */
  const saved = MU.sendTimes; delete MU.sendTimes;
  ok(sandbox.muSettingsHTML('general').includes('Sent in the last minute'), 'muSettingsHTML(general) still renders with sendTimes missing (|| [] guard)');
  MU.sendTimes = saved;

  /* ============ (2) the header status tracks the live activity ============ */
  sandbox.muSyncStatus();
  ok(statusTxt() === 'Connected', 'idle: the header status is Connected (got ' + statusTxt() + ')');
  ok(statusIco().includes('m5 12.5 4.5 4.5L19 7.5'), 'idle: the status icon is the green check');
  ok(pillTxt() === 'Connected', 'idle: the avatar pill also says Connected');
  /* A working chat activity, exactly as muSend logs it. */
  const act = sandbox.muLogActivity({ title: 'Asked: hi', desc: 'Chat \u00b7 Nemotron 3 Ultra', status: 'working',
    steps: [{ label: 'Started', state: 'done' }, { label: 'Sent the question', state: 'done' }, { label: 'Waiting for the answer', state: 'working' }, { label: 'Received the answer', state: 'pending' }, { label: 'Completed', state: 'pending' }],
    subagent: { name: 'Nemotron 3 Ultra', steps: [{ label: 'Started', state: 'done' }, { label: 'Received the question', state: 'done' }, { label: 'Generating the answer', state: 'working' }, { label: 'Answered', state: 'pending' }] },
    work: { command: 'POST /api/os/chat', output: 'Waiting for the answer\u2026' }, summary: 'hi' });
  ok(statusTxt() === 'Generating the answer', 'working: the header shows the live subagent step, not Thinking... (got ' + statusTxt() + ')');
  ok(statusIco().includes('M12 3.5c'), 'working: the status icon is the sparkles mark');
  ok(pillTxt() === 'Generating the answer', 'working: the avatar pill tracks the live step too');
  /* The work completes: the activity is done and the header returns to Connected. */
  sandbox.muUpdateActivity(act.id, { status: 'done',
    steps: [{ label: 'Started', state: 'done' }, { label: 'Sent the question', state: 'done' }, { label: 'Waiting for the answer', state: 'done' }, { label: 'Received the answer', state: 'done' }, { label: 'Completed', state: 'done' }],
    subagent: { name: 'Nemotron 3 Ultra', steps: [{ label: 'Started', state: 'done' }, { label: 'Received the question', state: 'done' }, { label: 'Generating the answer', state: 'done' }, { label: 'Answered', state: 'done' }] },
    work: { command: 'POST /api/os/chat', output: 'Hello, Anuj.' }, summary: 'hi \u2192 Hello, Anuj.' });
  ok(statusTxt() === 'Connected', 'done: the header returns to Connected (got ' + statusTxt() + ')');
  ok(statusIco().includes('m5 12.5 4.5 4.5L19 7.5'), 'done: the status icon is the green check again');
  /* A working activity with no subagent shows the activity step itself. */
  const act2 = sandbox.muLogActivity({ title: 'Checking feed endpoint', desc: '', status: 'working',
    steps: [{ label: 'Started', state: 'done' }, { label: 'Checking feed endpoint', state: 'working' }, { label: 'Completed', state: 'pending' }], subagent: null, work: null, summary: '' });
  ok(statusTxt() === 'Checking feed endpoint', 'working without a subagent: the header shows the activity step (got ' + statusTxt() + ')');
  sandbox.muUpdateActivity(act2.id, { status: 'done' });
  ok(statusTxt() === 'Connected', 'the header is Connected again after the second task finishes');
  /* muSend's tail (the exact lines that threw) no longer throws. */
  MU.sendTimes.push(Date.now()); MU.sendTimes = MU.sendTimes.filter((t) => Date.now() - t < 60000);
  ok(MU.sendTimes.length === 1, 'muSend tail: sendTimes push + filter runs without throwing');
  sandbox.muSetStatus('ready', 'Connected');
  ok(statusTxt() === 'Connected', 'muSend end: muSetStatus(ready, Connected) runs');

  /* ============ (3) the + next to Side chats creates a side chat ============ */
  MU.chats = []; MU.current = null;
  sandbox.muNewChat();
  ok(MU.chats.length === 1, 'one + click creates exactly one side chat entry');
  ok(MU.current && MU.current.id === MU.chats[0].id, 'the new blank chat is the current chat');
  ok(MU.chats[0].title === 'New chat' && MU.chats[0].messages.length === 0, 'the entry is a blank New chat');
  sandbox.muNewChat();
  ok(MU.chats.length === 1, 'a second + click on the still-blank chat does not pile up a duplicate');
  MU.current.messages.push({ role: 'user', content: 'hello' });
  sandbox.muNewChat();
  ok(MU.chats.length === 2, 'a + click after the chat has messages creates a second entry');
  ok(MU.chats[0].messages.length === 0, 'the newest entry is the blank one');

  /* ============ (4) old-schema activity entries migrate; none is blank ============ */
  store.set('ciago_chat_activity', JSON.stringify([
    { t: 1765000000000, text: 'Asked: hi' },
    { t: 1765000100000, text: 'Created a new workspace' },
    { t: 1765000200000 },
  ]));
  const loaded = sandbox.muLoadActivity();
  ok(loaded.length === 2, 'two titled entries load; the untitled one is dropped (got ' + loaded.length + ')');
  ok(loaded[0].title === 'Asked: hi' && loaded[0].id && loaded[0].status === 'done', 'the old {t, text} entry migrates to a titled, done entry with an id');
  ok(loaded[0].steps.length === 2 && loaded[0].steps[1].label === 'Completed', 'a migrated entry gets Started/Completed steps');
  ok(loaded.every((a) => a.title), 'every loaded entry has a real title');
  MU.activity = loaded;
  const s1 = sandbox.muLogActivity('A string entry');
  ok(s1.title === 'A string entry', 'a string activity always carries its title');
  const s2 = sandbox.muLogActivity({ desc: 'Only a desc' });
  ok(s2.title === 'Only a desc', 'an object activity without a title takes it from desc');
  const s3 = sandbox.muLogActivity({ summary: 'Only a summary' });
  ok(s3.title === 'Only a summary', 'an object activity without title/desc takes it from summary');

  console.log('\nAll ' + pass + ' muse.ai repair runtime checks passed.');
})();
