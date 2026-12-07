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

  /* ============ (5) an empty feed refresh keeps the last good feed ============ */
  const wk = fs.readFileSync(path.join(ROOT, 'scripts', 'kv-worker.js'), 'utf8');
  const wkKv = wk.slice(wk.indexOf('async function kvGet'), wk.indexOf('/* ---------- rate limiting'));
  const wkRepos = wk.slice(wk.indexOf('const FEED_REPOS'), wk.indexOf('async function refreshFeed'));
  const wkRefresh = wk.slice(wk.indexOf('async function refreshFeed(env)'), wk.indexOf('async function handleFeed'));
  assert.ok(wkKv.includes('function kvJson') && wkRefresh.includes('async function refreshFeed'), 'worker slices found');
  const feedSandbox = {
    console, Date, AbortSignal,
    MEM: { kv: {} },
    /* checkHealth is stubbed: the refresh only needs its services list. */
    checkHealth: async () => ({ services: [] }),
    fetch: async () => ({ ok: false, status: 403 }),
  };
  vm.createContext(feedSandbox);
  vm.runInContext(wkKv + '\n' + wkRepos + '\n' + wkRefresh, feedSandbox);
  const goodCommit = { repo: 'Ciago-Technologies/local-ci', msg: 'Add macOS verify workflow', date: '2026-11-28T00:00:00Z', url: 'https://github.com/Ciago-Technologies/local-ci/commit/abc', avatar: null };
  const seedFeed = (commits) => { feedSandbox.MEM.kv['os:feed:v1'] = JSON.stringify({ t: Date.now() - 3600000, commits, health: [] }); };
  const readFeed = () => JSON.parse(feedSandbox.MEM.kv['os:feed:v1']);
  /* GitHub fails (rate-limited egress IP) with a good feed cached. */
  seedFeed([goodCommit]);
  let fed = await feedSandbox.refreshFeed({});
  ok(fed.commits.length === 1 && fed.commits[0].msg === 'Add macOS verify workflow', 'empty refresh returns the last good commits, not [] (got ' + fed.commits.length + ')');
  ok(readFeed().commits.length === 1, 'the KV cache still holds the good commits after the failed refresh');
  /* GitHub fails with no previous feed: the honest empty result is cached. */
  delete feedSandbox.MEM.kv['os:feed:v1'];
  fed = await feedSandbox.refreshFeed({});
  ok(fed.commits.length === 0, 'with no previous feed a failed refresh honestly returns []');
  ok(readFeed().commits.length === 0, 'the empty result is cached only when there never was a good feed');
  /* GitHub succeeds: the fresh commits replace the cache. */
  feedSandbox.fetch = async () => ({ ok: true, json: async () => [{ commit: { message: 'Fix the feed\nmore detail', author: { date: '2026-12-07T00:00:00Z' } }, html_url: 'https://github.com/x', author: { avatar_url: 'https://a.png' }, committer: null }] });
  seedFeed([goodCommit]);
  fed = await feedSandbox.refreshFeed({});
  ok(fed.commits.length === 4 && fed.commits[0].msg === 'Fix the feed', 'a successful refresh returns the fresh commits (got ' + fed.commits.length + ')');
  ok(readFeed().commits[0].msg === 'Fix the feed', 'a successful refresh overwrites the cache with the fresh commits');

  /* ============ (6) Ctrl+, / Ctrl+/ open Settings/Shortcuts from any focus ============ */
  let settingsOpened = 0, shortcutsOpened = 0;
  const realSettings = sandbox.muOpenSettings, realShortcuts = sandbox.muOpenShortcuts;
  sandbox.muOpenSettings = () => { settingsOpened++; };
  sandbox.muOpenShortcuts = () => { shortcutsOpened++; };
  const keyEv = (key, ctrl, target) => ({ ctrlKey: ctrl, metaKey: false, key, target, preventDefault() {}, stopPropagation() {} });
  const resetCounts = () => { settingsOpened = 0; shortcutsOpened = 0; };
  ok(typeof sandbox.muDocKeys === 'function', 'muDocKeys is in the chat slice');
  /* The composer is focused: the event target is the composer input. */
  sandbox.muDocKeys(keyEv(',', true, els['#mu-input']));
  ok(settingsOpened === 1, 'Ctrl+, with the composer focused opens Settings');
  resetCounts();
  /* Focus is outside the chat window entirely. */
  sandbox.muDocKeys(keyEv(',', true, { tagName: 'BODY' }));
  ok(settingsOpened === 1, 'Ctrl+, with focus outside the chat window opens Settings');
  sandbox.muDocKeys(keyEv('/', true, { tagName: 'BODY' }));
  ok(shortcutsOpened === 1, 'Ctrl+/ with focus outside the chat window opens Shortcuts');
  resetCounts();
  /* Plain keys, no modifier: nothing opens. */
  sandbox.muDocKeys(keyEv(',', false, els['#mu-input']));
  sandbox.muDocKeys(keyEv('/', false, { tagName: 'BODY' }));
  ok(settingsOpened === 0 && shortcutsOpened === 0, 'a plain , or / without Ctrl opens nothing');
  /* Meta (Cmd) works too, for macOS. */
  sandbox.muDocKeys({ ctrlKey: false, metaKey: true, key: ',', target: els['#mu-input'], preventDefault() {}, stopPropagation() {} });
  ok(settingsOpened === 1, 'Cmd+, opens Settings');
  resetCounts();
  /* Chat closed: nothing opens. */
  sandbox.windows.copilot = null;
  sandbox.muDocKeys(keyEv(',', true, { tagName: 'BODY' }));
  ok(settingsOpened === 0, 'Ctrl+, with Chat closed opens nothing');
  sandbox.windows.copilot = mockWin;
  /* Chat minimised: nothing opens. */
  mockWin.style = { display: 'none' };
  sandbox.muDocKeys(keyEv(',', true, { tagName: 'BODY' }));
  ok(settingsOpened === 0, 'Ctrl+, with Chat minimised opens nothing');
  delete mockWin.style;
  sandbox.muOpenSettings = realSettings;
  sandbox.muOpenShortcuts = realShortcuts;

  /* ============ (7) the activity popup matches the Muse reference ============ */
  const recCls = () => { const s = {}; return { _s: s, add(c) { s[c] = true; }, remove(c) { delete s[c]; }, toggle(c, v) { if (v === undefined) v = !s[c]; if (v) s[c] = true; else delete s[c]; } }; };
  els['#mu-modal'] = { ...makeEl(), hidden: false, classList: recCls() };
  els['.mu-modal-card'] = { ...makeEl(), classList: recCls() };
  els['#mu-modal-body'] = { ...makeEl(), querySelector: () => null, querySelectorAll: () => [] };
  els['#mu-modal-title'] = makeEl();
  const doneAct = { id: 'a1', title: 'Asked: hi', desc: 'Chat · Nemotron 3 Ultra', t: Date.now() - 60000, status: 'done',
    steps: [{ label: 'Started', state: 'done' }, { label: 'Sent the question', state: 'done' }, { label: 'Waiting for the answer', state: 'done' }, { label: 'Received the answer', state: 'done' }, { label: 'Completed', state: 'done' }],
    subagent: { name: 'Nemotron 3 Ultra', steps: [{ label: 'Started', state: 'done' }, { label: 'Answered', state: 'done' }] },
    work: { command: 'POST /api/os/chat', output: 'Hello, Anuj.' }, summary: 'hi → Hello, Anuj.' };
  MU.activity = [doneAct];
  sandbox.muActivityDetail('a1');
  let detHtml = els['#mu-modal-body'].innerHTML;
  ok(detHtml.includes('mu-act-head') && detHtml.includes('Complete') && detHtml.includes('Asked: hi'), 'done popup: head shows the Complete badge and the title');
  ok(detHtml.includes('id="mu-act-x"'), 'done popup: the head has its own close button');
  ok(detHtml.includes('mu-act-cols') && detHtml.includes('mu-act-steps'), 'done popup: two columns with the steps list');
  ok(detHtml.includes('mu-act-part-agent') && detHtml.includes('mu-act-part-sub') && detHtml.includes('mu-act-detail-win'), 'done popup: 3 clearly separated parts — agent steps, subagent steps, details window');
  ok(detHtml.indexOf('mu-act-part-agent') < detHtml.indexOf('mu-act-part-sub') && detHtml.indexOf('mu-act-part-sub') < detHtml.indexOf('mu-act-detail-win'), 'done popup: the parts are in order — agent, subagent, then the details window');
  ok(detHtml.includes('mu-step-final') && detHtml.includes('Completed'), 'done popup: the final Completed step is highlighted');
  ok(detHtml.includes('Subagent — Nemotron 3 Ultra'), 'done popup: the SUBAGENT section names the subagent');
  ok(detHtml.includes('Summary') && detHtml.includes('hi → Hello, Anuj.'), 'done popup: the right column is the Summary');
  ok(!detHtml.includes('Current step'), 'done popup: no live-step section once complete');
  ok(els['#mu-modal'].classList._s['mu-act-mode'] === true, 'the activity popup hides the generic modal head (mu-act-mode)');
  const workAct = { id: 'a2', title: 'Replicate muse.ai UI', desc: '', t: Date.now(), status: 'working',
    steps: [{ label: 'Started', state: 'done' }, { label: 'Launched subagent', state: 'done' }, { label: 'Working...', state: 'working' }, { label: 'Completed', state: 'pending' }],
    subagent: { name: 'Nemotron 3 Ultra', steps: [{ label: 'Started', state: 'done' }, { label: 'Generating the answer', state: 'working' }] },
    work: { command: 'POST /api/os/chat', output: 'Waiting for the answer…' }, summary: '' };
  MU.activity = [doneAct, workAct];
  sandbox.muActivityDetail('a2');
  detHtml = els['#mu-modal-body'].innerHTML;
  ok(detHtml.includes('In progress') && detHtml.includes('Replicate muse.ai UI'), 'working popup: head shows the In progress badge and the title');
  ok(detHtml.includes('Current step') && detHtml.includes('Working...'), 'working popup: the right column shows the current step');
  ok(detHtml.includes('POST /api/os/chat') && detHtml.includes('Result'), 'working popup: the right column shows the real command and its Result');
  ok(detHtml.includes('Waiting for the answer…'), 'working popup: the right column shows the real output');

  /* ============ (8) the modal mode switch ============ */
  sandbox.muModalMode('set');
  ok(els['.mu-modal-card'].classList._s['mu-settings-card'] === true, 'set mode: the card gets the fixed-size settings class');
  ok(!els['.mu-modal-card'].classList._s['mu-act-card'] && !els['#mu-modal'].classList._s['mu-act-mode'], 'set mode: no activity classes');
  sandbox.muModalMode('top');
  ok(els['.mu-modal-card'].classList._s['mu-search-card'] === true, 'top mode: the card gets the narrow search class');
  ok(!els['.mu-modal-card'].classList._s['mu-settings-card'], 'top mode: the settings class is gone');
  sandbox.muModalMode('');
  ok(!els['.mu-modal-card'].classList._s['mu-search-card'] && !els['.mu-modal-card'].classList._s['mu-settings-card'], 'empty mode: all variant classes are off');

  /* ============ (9) the right-panel rows use the Muse icons by state ============ */
  els['#mu-tabpane'] = { ...makeEl(), querySelector: () => null, querySelectorAll: () => [] };
  MU.rightTab = 'activity';
  MU.activity = [workAct, doneAct];
  sandbox.muRenderTabPane();
  const paneHtml = els['#mu-tabpane'].innerHTML;
  ok(paneHtml.includes('mu-act-working') && paneHtml.includes('Replicate muse.ai UI'), 'the working row shows the sparkles icon');
  ok(paneHtml.includes('mu-act-check') && paneHtml.includes('Asked: hi'), 'the done row shows the checkmark icon');
  ok(paneHtml.indexOf('mu-act-working') < paneHtml.indexOf('Asked: hi'), 'the sparkles icon sits on the working row, not the done one');

  /* ============ (10) the Library is a sidebar + main Spaces page ============ */
  const libPane = { ...makeEl(), querySelector: () => null, querySelectorAll: () => [] };
  const libTitle = makeEl(), libTools = makeEl(), libQ = { ...makeEl(), addEventListener() {} }, libSel = makeEl(), libNew = makeEl();
  const libBox = { ...makeEl(), querySelector: (sel) => ({ '#mu-lib-pane': libPane, '#mu-lib-title': libTitle, '#mu-lib-tools': libTools, '#mu-lib-q': libQ, '#mu-lib-select': libSel, '#mu-lib-new-space': libNew }[sel] || null), querySelectorAll: () => [] };
  els['#mu-lib-list'] = libBox;
  MU.spaces = ['Space 1'];
  sandbox.muRenderLibrary();
  const libHtml = libBox.innerHTML;
  ok(libHtml.includes('mu-lib-side') && libHtml.includes('mu-lib-main'), 'the Library renders a sidebar and a main pane');
  ok(libHtml.includes('data-mu-lib-nav="spaces"') && libHtml.includes('data-mu-lib-nav="system"'), 'the sidebar lists Spaces through System files');
  ok(libHtml.includes('id="mu-lib-select"') && libHtml.includes('id="mu-lib-new-space"'), 'the Spaces head has Select and + Create a space');
  ok(libPane.innerHTML.includes('Space 1'), 'the Spaces pane lists the real saved space');
  MU.spaces = [];
  sandbox.muRenderLibrary();
  ok(libPane.innerHTML.includes('No spaces yet.'), 'with no spaces the pane shows the honest empty state');

  /* ============ (11) Fix batch 2: no scheduled tasks, no approval history ============ */
  MU.rightTab = 'activity';
  MU.activity = [{ id: 'mu-1', title: 'Asked: hi', desc: 'Chat', status: 'done', t: Date.now(), steps: [{ label: 'Started', state: 'done' }, { label: 'Completed', state: 'done' }] }];
  sandbox.muRenderTabPane();
  const actHtml = els['#mu-tabpane'].innerHTML;
  ok(actHtml.includes('Asked: hi'), 'the Activity tab still lists the real Today entries');
  ok(!actHtml.includes('scheduled tasks') && !actHtml.includes('mu-sched') && !actHtml.includes('See all scheduled tasks'), 'the Activity tab shows no scheduled tasks');
  MU.rightTab = 'approvals';
  sandbox.muRenderTabPane();
  const apprHtml = els['#mu-tabpane'].innerHTML;
  ok(apprHtml.includes('No approval history.'), 'the Approvals tab shows the honest empty state');
  ok(!apprHtml.includes('mu-appr') && !apprHtml.includes('MCP tool name'), 'no approval history entries are rendered');
  ok(Array.isArray(MU.approvals) && MU.approvals.length === 0, 'MU.approvals starts empty — no history is seeded');
  ok(!js.includes('CHAT_SCHED') && !js.includes('CHAT_APPROVALS_SEED'), 'both seeds are gone from page JS');

  /* ============ (12) Fix batch 2: the chat context covers Ciago OS + all three accounts ============ */
  const wkChat = fs.readFileSync(path.join(ROOT, 'scripts', 'kv-worker.js'), 'utf8');
  const chatSlice = wkChat.slice(wkChat.indexOf('const CHAT_FILES'), wkChat.indexOf('async function handleChat'));
  assert.ok(chatSlice.includes('async function buildChatContext'), 'chat context slice found');
  const chatSandbox = {
    console, Date,
    kvGet: async (env, key) => { try { return fs.readFileSync(path.join(ROOT, key), 'utf8'); } catch (e) { return null; } },
  };
  vm.createContext(chatSandbox);
  vm.runInContext(chatSlice, chatSandbox);
  const ctx = await chatSandbox.buildChatContext({});
  ok(ctx.includes('CIAGO-OS:'), 'the context includes the Ciago OS guide section');
  ok(ctx.includes('Project Hub') && ctx.includes('Developer Interaction Center'), 'the guide describes Project Hub from the real code');
  ok(ctx.includes('Linux, SQL, Bash, SRE'), 'the context carries the new resume title');
  ok(ctx.includes('Bitbucket') && ctx.includes('https://bitbucket.org/anujtiwari-sre'), 'the context mentions the Bitbucket workspace');
  ok(ctx.includes('GitLab') && ctx.includes('https://gitlab.com/AnujTiwari-Student'), 'the context mentions the GitLab account');
  ok(ctx.includes('GitHub') && ctx.includes('https://github.com/AnujTiwari-Student'), 'the context mentions the GitHub account');
  ok(ctx.includes('CIAGO-OS section describes Ciago OS itself'), 'the system prompt tells the model the guide covers the OS');

  console.log('\nAll ' + pass + ' muse.ai repair runtime checks passed.');
})();
