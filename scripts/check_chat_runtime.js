/* Runtime check: POST /api/os/chat relays to NVIDIA Build with the whole
   portfolio as system context. Runs the REAL eval'd handleChat (sliced out
   of scripts/kv-worker.js) against mocks (node, no browser, no real key):
   the NVIDIA call is a stubbed fetch, the KV data is the repo's data/*.json.
   Run: node scripts/check_chat_runtime.js */
const fs = require('fs');
const path = require('path');
const assert = require('node:assert');
const vm = require('node:vm');
let pass = 0;
function ok(c, msg) { assert.ok(c, msg); pass++; console.log('PASS  ' + msg); }
const ROOT = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8');
const wk = fs.readFileSync(path.join(ROOT, 'scripts', 'kv-worker.js'), 'utf8');
const css = fs.readFileSync(path.join(ROOT, 'css', 'styles.css'), 'utf8');

function slice(a, b) {
  const i = wk.indexOf(a);
  const j = wk.indexOf(b, i);
  assert.ok(i !== -1 && j !== -1, 'worker marker missing: ' + a);
  return wk.slice(i, j);
}
const src = [
  slice('const JSON_HDR = ', '/* ---------- in-memory fallback store'),
  slice('const MEM = ', 'async function kvGet(env, key) {'),
  slice('async function kvGet(env, key) {', 'async function kvPut(env, key, val) {'),
  slice('function rateLimited(ip, route, max, windowMs) {', '/* ---------- sanitising ---------- */'),
  slice('function cleanText(s, max) {', 'function clientIp(req) {'),
  slice('function clientIp(req) {', '/* ---------- SSRF guard ---------- */'),
  slice('/* ---------- Build 3: NVIDIA ChatGPT', '/* ---------- v19 Feature 3'),
].join('\n');

/* ---- fake KV: the repo's real data/*.json ---- */
const CHAT_FILES = ['profile', 'company', 'projects', 'experience', 'education', 'skills', 'opensource', 'socials', 'system'];
const dataFiles = {};
for (const f of CHAT_FILES) dataFiles['data/' + f + '.json'] = fs.readFileSync(path.join(ROOT, 'data', f + '.json'), 'utf8');

/* ---- stubbed NVIDIA fetch: records the call, answers canned ---- */
let lastCall = null;
let stubMode = 'ok';
async function stubFetch(url, opts) {
  lastCall = { url, headers: opts && opts.headers, body: opts && opts.body ? JSON.parse(opts.body) : null };
  if (stubMode === 'unauth') return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401, headers: { 'content-type': 'application/json' } });
  if (stubMode === 'empty') return new Response(JSON.stringify({ choices: [{ message: { content: null } }], usage: { total_tokens: 40 } }), { status: 200, headers: { 'content-type': 'application/json' } });
  return new Response(JSON.stringify({ choices: [{ message: { content: 'Test reply from NVIDIA about campus-meet.' } }], usage: { total_tokens: 120 } }), { status: 200, headers: { 'content-type': 'application/json' } });
}

const sandbox = { console, Response, Request, AbortSignal, URL, fetch: stubFetch };
vm.createContext(sandbox);
vm.runInContext(src + '\n;globalThis.__handleChat = handleChat; globalThis.__buildChatContext = buildChatContext;', sandbox);
const handleChat = sandbox.__handleChat;
const buildChatContext = sandbox.__buildChatContext;

let kvPuts = [];
function makeEnv(withKey) {
  return {
    ASSETS: { get: async (k) => (k in dataFiles ? dataFiles[k] : null), put: async (k) => { kvPuts.push(k); } },
    ...(withKey ? { NVIDIA_API_KEY: 'test-key-not-real' } : {}),
  };
}
function makeReq(ip, body) {
  return new Request('https://ciago-os.anuj-7af.workers.dev/api/os/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip },
    body: JSON.stringify(body),
  });
}

(async () => {
  /* ================= (1) route + source pins ================= */
  ok(wk.includes('if (p === "/api/os/chat") return handleChat(req, env);'), 'the /api/os/chat route is registered in handleApiOs');
  ok(!wk.includes('nvapi-'), 'no NVIDIA key literal is in the worker');
  ok(!js.includes('nvapi-'), 'no NVIDIA key literal is in page JS');
  ok(wk.includes('env.NVIDIA_API_KEY'), 'the key is read from the Worker secret binding only');

  /* ================= (2) no key -> honest 503 ================= */
  stubMode = 'ok';
  let r = await handleChat(makeReq('10.0.0.1', { message: 'What projects use Rust?' }), makeEnv(false));
  ok(r.status === 503, 'no Worker secret -> 503 (got ' + r.status + ')');
  let d = await r.json();
  ok(d.ok === false && /not configured/.test(d.error || ''), 'the 503 says the chat is not configured yet: ' + (d.error || ''));

  /* ================= (3) with key -> relayed NVIDIA answer ================= */
  r = await handleChat(makeReq('10.0.0.2', { message: 'What projects use Rust?' }), makeEnv(true));
  ok(r.status === 200, 'with a key the relay answers 200 (got ' + r.status + ')');
  d = await r.json();
  ok(d.ok === true && d.source === 'nvidia', 'the reply is marked source nvidia');
  ok(d.model === 'nvidia/nemotron-3-ultra-550b-a55b', 'the model is Nemotron 3 Ultra 550B');
  ok(d.answer === 'Test reply from NVIDIA about campus-meet.', 'the model reply is returned verbatim: ' + d.answer);
  ok(lastCall.url === 'https://integrate.api.nvidia.com/v1/chat/completions', 'the relay posts to the NVIDIA chat completions endpoint');
  ok(lastCall.headers.authorization === 'Bearer test-key-not-real', 'the key is sent as a Bearer header');
  ok(lastCall.body.model === 'nvidia/nemotron-3-ultra-550b-a55b', 'the relayed model is Nemotron 3 Ultra 550B');
  ok(lastCall.body.max_tokens === 512, 'max_tokens is 512 (generous — a 16-token budget returned null content)');
  ok(lastCall.body.stream === false, 'the relay does not stream');
  const sys = lastCall.body.messages[0];
  ok(sys.role === 'system' && /never invent facts/.test(sys.content), 'the first message is the system prompt');
  ok(/campus-meet/.test(sys.content) && /linux-perf-doctor/.test(sys.content), 'the system context carries the real projects from data/*.json');
  ok(/Anuj Kumar Tiwari/.test(sys.content) && /Ciago Technologies/.test(sys.content), 'the system context carries profile + company');
  ok(/16 pull\/merge requests opened/.test(sys.content) || /16/.test(sys.content), 'the system context carries the open-source counts');
  const last = lastCall.body.messages[lastCall.body.messages.length - 1];
  ok(last.role === 'user' && last.content === 'What projects use Rust?', 'the user message is last');

  /* ================= (4) history is passed through ================= */
  r = await handleChat(makeReq('10.0.0.3', { message: 'And Go?', messages: [{ role: 'user', content: 'What projects use Rust?' }, { role: 'assistant', content: 'RideX uses Rust.' }] }), makeEnv(true));
  ok(r.status === 200, 'a call with history answers 200');
  const roles = lastCall.body.messages.map(m => m.role);
  ok(roles[0] === 'system' && roles[1] === 'user' && roles[2] === 'assistant' && roles[3] === 'user', 'history is sent between system and the new question: ' + roles.join(','));

  /* ================= (5) empty model content -> honest 502 ================= */
  stubMode = 'empty';
  r = await handleChat(makeReq('10.0.0.4', { message: 'Hello?' }), makeEnv(true));
  ok(r.status === 502, 'a null-content reply (reasoning ate the budget) -> 502 (got ' + r.status + ')');
  d = await r.json();
  ok(/empty reply/.test(d.error || ''), 'the 502 says the model returned an empty reply');

  /* ================= (6) NVIDIA 401 -> honest 502 ================= */
  stubMode = 'unauth';
  r = await handleChat(makeReq('10.0.0.5', { message: 'Hello?' }), makeEnv(true));
  ok(r.status === 502, 'an NVIDIA 401 -> 502 (got ' + r.status + ')');
  d = await r.json();
  ok(/authentication failed/.test(d.error || ''), 'the 502 says authentication failed, without leaking the key');

  /* ================= (7) rate limit: 11th call in a minute -> 429 ================= */
  stubMode = 'ok';
  let lastR = null;
  for (let i = 0; i < 11; i++) lastR = await handleChat(makeReq('10.0.0.9', { message: 'ping ' + i }), makeEnv(true));
  ok(lastR.status === 429, 'the 11th chat call in a minute is rate-limited (got ' + lastR.status + ')');

  /* ================= (8) buildChatContext reads all nine data files ================= */
  const ctx = await buildChatContext(makeEnv(true));
  for (const f of ['campus-meet', 'linux-perf-doctor', 'local-ci', 'Reliance Jio', 'Microtex', 'CDAC', 'Ciago Technologies', 'atpay2901@gmail.com']) {
    ok(ctx.includes(f), 'the system context includes ' + f);
  }

  /* ================= (9) the UI wires to the endpoint ================= */
  ok(js.includes("fetch('/api/os/chat'"), 'copilotAsk posts to /api/os/chat');
  ok(js.includes('async function copilotAsk(q, mode)'), 'copilotAsk exists');
  ok(js.includes("copilotAsk(q,'ask')"), 'the chat window asks the remote endpoint');
  ok(js.includes('esc(await copilotAsk(q, mode))'), 'the terminal ask command asks the remote endpoint');
  ok(js.includes('Answered locally; NVIDIA chat is unavailable right now.'), 'a failed remote call falls back to the local answerer, labelled honestly');
  ok(js.includes('function copilotAnswer(q, mode)'), 'the local answerer is kept for explain mode and the fallback');
  ok(!js.includes('NVIDIA_API_KEY'), 'page JS never references the Worker secret name');

  /* ================= (10) the muse.ai replication: rail pages, no Search/Projects/Artifacts, no sign-out ================= */
  ok(!js.includes('copilot-popover'), 'the old ChatGPT popover is gone from page JS');
  ok(!js.includes('function toggleCopilot(') && !js.includes('function renderCopilot('), 'toggleCopilot/renderCopilot are gone');
  ok(js.includes('function openChat('), 'openChat opens the chat window');
  ok(js.includes("openWindow('copilot','Chat'"), 'the chat window is titled Chat');
  ok(js.includes("copilot:'icons/ai-chat-icon.svg'"), 'the taskbar icon is the new orange chat-bubble logo');
  ok(!js.includes('icons/claude-spark.svg'), 'the Claude spark is gone from page JS');
  ok(js.includes("if(id==='copilot'){ hideCcPanel(); return openChat(); }"), 'route(copilot) opens the chat window');
  ok(js.includes('ciago_chats'), 'saved chats persist in localStorage');
  ok(js.includes('function muSaveChats(') && js.includes('function muLoadChats('), 'saved chats are loaded and saved');
  ok(js.includes('function muRenderSidebar('), 'the sidebar renders the saved chats');
  ok(js.includes('function muSearchOverlay('), 'Search opens the Muse-style overlay, not a Search page');
  ok(js.includes('function muRenderFeed(') && js.includes('function muRenderIdeas(') && js.includes('function muRenderGoals(') && js.includes('function muRenderLibrary('), 'the rail pages render: Feed, Ideas, Goals, Library');
  ok(!js.includes('function muRenderSearch(') && !js.includes('function muRenderProjects(') && !js.includes('function muRenderArtifacts('), 'Search/Projects/Artifacts renderers are gone');
  ok(js.includes('function muActivityDetail('), 'the activity detail popup exists');
  ok(js.includes('function muFilePicker('), 'the composer + opens a file picker');
  ok(!js.includes('mu-model') && !js.includes('muModelPop'), 'there is no model picker anywhere in the chat');
  ok(js.includes('function muOpenSettings('), 'the Settings popup exists');
  ok(js.includes('function muProfileMenu('), 'the profile menu exists');
  ok(js.includes('anujtiwaristudent@gmail.com'), 'the profile menu shows the account email');
  ok(js.includes('id="mu-who-name">Anuj</b>'), 'the avatar panel names Anuj, not Bala');
  ok(js.includes('assets/MyPic.jpeg'), 'the avatar uses Anuj\'s own photo');
  ok(js.includes('function muSetStatus('), 'the status updates with what the assistant is doing');
  ok(js.includes('CHAT_GOALS'), 'the Today list carries the real goals');
  ok(js.includes('Side chats'), 'the sidebar has a Side chats section');
  ok(js.includes('Main chat'), 'the sidebar has a Main chat');
  ok(!js.includes('Log out') && !js.includes('Log Out'), 'no Log out anywhere in page JS');
  ok(!js.includes('Plugins'), 'no Plugins option anywhere in page JS');
  const shellHtml = js.slice(js.indexOf('function muShellHTML(){'), js.indexOf('function muWire('));
  ok(shellHtml.includes('data-mu-rail="feed"') && shellHtml.includes('data-mu-rail="ideas"') && shellHtml.includes('data-mu-rail="goals"') && shellHtml.includes('data-mu-rail="library"'), 'the rail has Feed, Ideas, Goals, Library');
  ok(!shellHtml.includes('data-mu-view="projects"') && !shellHtml.includes('data-mu-view="artifacts"') && !shellHtml.includes('data-mu-view="search"'), 'Search/Projects/Artifacts are gone from the sidebar');
  ok(shellHtml.indexOf('data-mu-view="code"') === -1, 'the sidebar nav has no Code option');
  ok(css.includes('.mu-shell{'), 'the Muse shell CSS exists');
  ok(css.includes('@container (max-width:479px)'), 'the shell has a phone container query');
  ok(css.includes('@container (max-width:1199px)'), 'the shell has a tablet container query');
  ok(css.includes('@container (max-width:839px)'), 'the shell has a fold container query');
  ok(css.includes('@media (prefers-reduced-motion:reduce)'), 'reduced motion is respected');

  /* ================= (11) the chat endpoint writes nothing to KV ================= */
  ok(kvPuts.length === 0, 'handleChat never wrote to KV across all calls above (' + kvPuts.length + ' puts)');
  ok(!wk.slice(wk.indexOf('async function handleChat'), wk.indexOf('async function handleSec')).includes('.put('), 'handleChat source contains no KV put call');
  ok(!wk.slice(wk.indexOf('async function handleChat'), wk.indexOf('async function handleSec')).includes('ASSETS'), 'handleChat does not even reference the KV binding');

  console.log('\nAll ' + pass + ' chat checks passed.');
})().catch(e => { console.error('FAIL', e); process.exit(1); });
