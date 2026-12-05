/* Runtime check for Step 4 (terminal tools: git, kiri, curl, hidden CTF).
   Extracts the real VFS + fileList + fileContent + jwtDecode + runCmdOne +
   apiNet + git/kiri helpers from js/app.js and runs them against mocks,
   proving the commands and the full CTF chain work end-to-end.
   Run: node scripts/check_step4_runtime.js */
const fs = require('fs');
const path = require('path');
const assert = require('node:assert');
let pass = 0;
function ok(c, msg) { assert.ok(c, msg); pass++; console.log('PASS  ' + msg); }
const ROOT = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');
const D = {
  profile: JSON.parse(fs.readFileSync(path.join(ROOT, 'data/profile.json'), 'utf8')),
  projects: JSON.parse(fs.readFileSync(path.join(ROOT, 'data/projects.json'), 'utf8')),
  experience: JSON.parse(fs.readFileSync(path.join(ROOT, 'data/experience.json'), 'utf8')),
  education: JSON.parse(fs.readFileSync(path.join(ROOT, 'data/education.json'), 'utf8')),
  skills: JSON.parse(fs.readFileSync(path.join(ROOT, 'data/skills.json'), 'utf8')),
  socials: JSON.parse(fs.readFileSync(path.join(ROOT, 'data/socials.json'), 'utf8')),
  opensource: JSON.parse(fs.readFileSync(path.join(ROOT, 'data/opensource.json'), 'utf8')),
  system: JSON.parse(fs.readFileSync(path.join(ROOT, 'data/system.json'), 'utf8')),
  company: JSON.parse(fs.readFileSync(path.join(ROOT, 'data/company.json'), 'utf8')),
};
const CTF_JWT = js.match(/const CTF_JWT='([^']+)'/)[1];
ok(CTF_JWT.split('.').length === 3, 'CTF_JWT is a three-part token in the source');

/* --- brace-matching extractor (skips strings + comments) --- */
function extractDecl(src, marker) {
  const start = src.indexOf(marker);
  if (start < 0) throw new Error('not found: ' + marker);
  let i = src.indexOf('{', start);
  if (i < 0) throw new Error('no brace for: ' + marker);
  let depth = 0, state = null, j = i;
  while (j < src.length) {
    const ch = src[j], nx = src[j + 1];
    if (state === "'" || state === '"' || state === '`') {
      if (ch === '\\') { j += 2; continue; }
      if (ch === state) state = null;
      j++; continue;
    }
    if (state === '//') { if (ch === '\n') state = null; j++; continue; }
    if (state === '/*') { if (ch === '*' && nx === '/') { state = null; j += 2; continue; } j++; continue; }
    if (ch === '/' && nx === '/') { state = '//'; j += 2; continue; }
    if (ch === '/' && nx === '*') { state = '/*'; j += 2; continue; }
    if (ch === "'" || ch === '"' || ch === '`') { state = ch; j++; continue; }
    if (ch === '{') depth++;
    else if (ch === '}') { depth--; if (depth === 0) return src.slice(start, j + 1); }
    j++;
  }
  throw new Error('unbalanced braces for: ' + marker);
}
const VFS_SRC = extractDecl(js, 'const VFS = {') + ';';
const fileListSrc = extractDecl(js, 'function fileList(');
const fileContentSrc = extractDecl(js, 'function fileContent(');
const jwtDecodeSrc = extractDecl(js, 'function jwtDecode(');
const b64urlSrc = extractDecl(js, 'function b64urlToBytes(');
const splitCmdSrc = extractDecl(js, 'function splitCommands(');
const runCmdSrc = extractDecl(js, 'function runCmd(');
const runCmdOneSrc = extractDecl(js, 'function runCmdOne(');
const apiNetSrc = extractDecl(js, 'async function apiNet(');
const gitCmdSrc = extractDecl(js, 'function gitCmd(');
const kiriCmdSrc = extractDecl(js, 'function kiriCmd(');
const kiriLogsSrc = extractDecl(js, 'function kiriLogsFor(');
const gitCloneSrc = extractDecl(js, 'function gitClone(');
const clonableSrc = extractDecl(js, 'function clonableList(');
const gitEnsureSrc = extractDecl(js, 'function gitClonesEnsure(');

/* --- mocks --- */
const lsStore = new Map();
const localStorage = {
  getItem: (k) => (lsStore.has(k) ? lsStore.get(k) : null),
  setItem: (k, v) => lsStore.set(k, String(v)),
  removeItem: (k) => lsStore.delete(k),
};
const fetchCalls = [];
async function fetchMock(url, opts) {
  fetchCalls.push({ url, opts });
  if (url === '/api/os/ip') return { ok: true, status: 200, json: async () => ({ ip: '203.0.113.7' }) };
  if (url === '/api/os/net') {
    const body = JSON.parse((opts && opts.body) || '{}');
    if (body.tool === 'curl') {
      return { ok: true, status: 200, json: async () => ({ ok: true, tool: 'curl', target: body.target, output: 'HTTP/1.1 200 OK\ncontent-type: text/html\n\n(mock headers for ' + body.target + ')' }) };
    }
    if (body.tool === 'nmap') {
      return { ok: true, status: 200, json: async () => ({ ok: true, tool: 'nmap', target: body.target, output: 'Starting Nmap 7.94\nNmap scan report for ' + body.target + '\n80/tcp open http\n443/tcp open https' }) };
    }
    return { ok: false, status: 400, json: async () => ({ error: 'unknown tool' }) };
  }
  return { ok: false, status: 404, json: async () => ({ error: 'not found' }) };
}
const atobFn = (typeof atob === 'function') ? atob : (s) => Buffer.from(s, 'base64').toString('binary');
const btoaFn = (typeof btoa === 'function') ? btoa : (s) => Buffer.from(s, 'binary').toString('base64');

/* --- build the sandbox: real data + mocks + the real extracted code --- */
const src = `
  let D = ${JSON.stringify(D)};
  let cwd = '/home/anuj';
  let termRoot = false;
  let flags = {flag:false, idor:false, root:false};
  let ctf = {shadow:false, nmap:false, jwt:false, root:false};
  let kiriState = {containers:[], cluster:false, next:1};
  let gitClones = [];
  let feState = {names:{}, gone:{}, moved:{}, trash:[]};
  let DESK = {files:{}, dirs:{}};
  let SSH_KEYS = null;
  let INSTRUCTION_TXT = 'test';
  let windows = {};
  let termHist = [], histIdx = -1;
  let termTabs = [], termActive = 0;
  const CTF_JWT = ${JSON.stringify(CTF_JWT)};
  const outLines = [];
  const wallpaperCalls = [];
  const termTitleCalls = [];
  const esc = s => String(s==null?'':s).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  function print(out, s){ outLines.push(String(s)); }
  function setTermTitle(){ termTitleCalls.push(1); }
  function setWallpaper(style){ wallpaperCalls.push(style); }
  function saveFlags(){}
  function checkHackerComplete(){}
  function saveCtf(){ localStorage.setItem('ciago_ctf', JSON.stringify(ctf)); }
  function saveKiri(){ localStorage.setItem('ciago_kiri', JSON.stringify(kiriState)); }
  function saveGitClones(){ localStorage.setItem('ciago_git_clones', JSON.stringify(gitClones)); }
  function deskList(p){ return []; }
  function resolveTermPath(a){ return a; }
  function deskWrite(){}
  function deskMkdir(){ return true; }
  function deskRm(){}
  function notify(){}
  ${VFS_SRC}
  ${fileListSrc}
  ${fileContentSrc}
  ${jwtDecodeSrc}
  ${b64urlSrc}
  ${splitCmdSrc}
  ${runCmdSrc}
  ${runCmdOneSrc}
  ${apiNetSrc}
  ${gitCmdSrc}
  ${kiriCmdSrc}
  ${kiriLogsSrc}
  ${gitCloneSrc}
  ${clonableSrc}
  ${gitEnsureSrc}
  return {runCmdOne, runCmd, fileList, fileContent, jwtDecode, gitCmd, kiriCmd, gitClone, VFS, outLines, wallpaperCalls, termTitleCalls, getState: ()=>({cwd, termRoot, ctf, kiriState, gitClones, ls: Object.fromEntries(lsStore)}), setCwd: (v)=>{ cwd = v; }};
`;
const api = new Function('localStorage', 'fetch', 'TextDecoder', 'atob', 'btoa', 'lsStore', src)(
  localStorage, fetchMock, TextDecoder, atobFn, btoaFn, lsStore
);
const tick = () => new Promise((r) => setTimeout(r, 10));
function out() { const t = api.outLines.join(''); api.outLines.length = 0; return t; }
function run(cmd) { api.runCmdOne({}, cmd); return out(); }

(async () => {
  /* ---------- git ---------- */
  let t = run('git status');
  ok(t.includes('On branch main') && t.includes('nothing to commit, working tree clean'), 'git status: clean tree on main');
  t = run('git branch');
  ok(t.trim() === '* main', 'git branch: main');
  t = run('git remote -v');
  ok(t.includes('origin\thttps://github.com/AnujTiwari-SRE/my-portfolio (fetch)') && t.includes('gitlab\thttps://gitlab.com/anujtiwari-sre/ciago-os-portfolio (fetch)') && t.includes('bitbucket\thttps://bitbucket.org/anujtiwari-sre/ciago-os-portfolio (fetch)'), 'git remote -v: the three real remotes');
  t = run('git log');
  ok(t.includes('Portfolio history') && t.includes('Jio') && t.includes('Microtex') && !/^[0-9a-f]{7,40} /m.test(t), 'git log: real experience entries, no invented hashes');
  t = run('git log --career');
  ok(t.includes('Jio') && t.includes('Microtex') && t.includes('Synapsesphere'), 'git log --career: unchanged career output');
  t = run('git diff');
  ok(t.trim() === 'no changes', 'git diff: no changes on a clean tree');
  t = run('git clone unknown-repo');
  ok(t.includes('not a known repo') && t.includes('linux-perf-doctor') && t.includes('https://github.com/Ciago-Technologies/local-ci'), 'git clone unknown: error + the real clonable repos');
  t = run('git clone campus-meet');
  ok(t.includes('is private') && t.includes('no remote URL'), 'git clone campus-meet: private, no URL');
  t = run('git clone linux-perf-doctor');
  ok(t.includes("Cloning into 'projects/linux-perf-doctor'") && t.includes('local demo clone'), 'git clone linux-perf-doctor: clones + labels it a demo');
  ok(api.VFS['/home/anuj/projects/linux-perf-doctor'] && api.VFS['/home/anuj/projects/linux-perf-doctor'].includes('README.md'), 'clone creates the VFS folder with a README');
  ok(api.fileList('/home/anuj/projects').includes('linux-perf-doctor'), 'clone shows up in the Files listing for ~/projects');
  ok(api.fileContent('README.md', '/home/anuj/projects/linux-perf-doctor').includes('linux-perf-doctor') && api.fileContent('README.md', '/home/anuj/projects/linux-perf-doctor').includes('local demo clone'), 'clone README has the real project info');
  t = run('git clone linux-perf-doctor');
  ok(t.includes('already cloned'), 'git clone twice: already cloned');
  t = run('git clone https://github.com/Ciago-Technologies/local-ci');
  ok(t.includes("Cloning into 'projects/local-ci'"), 'git clone accepts the real GitHub URL');
  t = run('git status');
  ok(t.includes('Untracked files') && t.includes('linux-perf-doctor/') && t.includes('local-ci/'), 'git status: clones show as untracked');
  t = run('git diff');
  ok(t.includes('new file (local clone, untracked) linux-perf-doctor/'), 'git diff: clone shows as a new untracked file');
  ok(api.getState().ls['ciago_git_clones'] && JSON.parse(api.getState().ls['ciago_git_clones']).includes('linux-perf-doctor'), 'clones persist in ciago_git_clones');
  t = run('git');
  ok(t.includes('usage: git status'), 'bare git prints usage');

  /* ---------- kiri ---------- */
  t = run('kiri ps');
  ok(t.includes('no containers running'), 'kiri ps: none running at first');
  t = run('kiri images');
  ok(t.includes('ciago-os') && t.includes('linux-perf-doctor') && t.includes('covestack-cloud') && t.includes('local-ci'), 'kiri images: the real projects as images');
  t = run('kiri run no-such-image');
  ok(t.includes('image not found'), 'kiri run unknown image: error');
  t = run('kiri run linux-perf-doctor');
  ok(t.includes('c1') && t.includes('linux-perf-doctor-1') && t.includes('local demo container'), 'kiri run: starts a container with an id');
  t = run('kiri ps');
  ok(t.includes('c1') && t.includes('linux-perf-doctor-1') && t.includes('running'), 'kiri ps: the running container is listed');
  t = run('kiri logs c1');
  ok(t.includes('perf-doctor') && t.includes('logs are simulated'), 'kiri logs: plausible lines, labelled simulated');
  t = run('kiri k8s status');
  ok(t.includes('CoveStack local cluster: DOWN'), 'kiri k8s status: cluster down at first');
  t = run('kiri k8s up');
  ok(t.includes('CoveStack local cluster is up') && t.includes('covestack-cloud'), 'kiri k8s up: starts the cluster naming CoveStack');
  t = run('kiri k8s status');
  ok(t.includes('CoveStack local cluster: UP') && t.includes('linux-perf-doctor-1'), 'kiri k8s status: up, with the running pod');
  t = run('kiri stop c1');
  ok(t.includes('stopped'), 'kiri stop: stops the container');
  t = run('kiri ps');
  ok(t.includes('no containers running') && t.includes('1 stopped'), 'kiri ps: none running after stop');
  t = run('kiri stop nope');
  ok(t.includes('no such container'), 'kiri stop unknown: error');
  t = run('kiri');
  ok(t.includes('usage: kiri ps'), 'bare kiri prints usage');
  ok(api.getState().ls['ciago_kiri'] && JSON.parse(api.getState().ls['ciago_kiri']).cluster === true, 'kiri state persists in ciago_kiri');

  /* ---------- curl ---------- */
  t = run('curl -s https://example.com');
  await tick();
  t += out();
  ok(t.includes('HTTP/1.1 200 OK') && !t.includes('usage:') && !t.includes('curl:'), 'curl -s: just the result, no usage/error noise');
  t = run('curl https://example.com');
  await tick();
  t += out();
  ok(t.includes('HTTP/1.1 200 OK'), 'plain curl <url>: fetches via apiNet like -I');
  t = run('curl -I https://example.com');
  await tick();
  t += out();
  ok(t.includes('HTTP/1.1 200 OK'), 'curl -I still works');
  t = run('curl ifconfig.me');
  await tick();
  t += out();
  ok(t.includes('203.0.113.7'), 'curl ifconfig.me still works');
  t = run('curl -s');
  await tick();
  t += out();
  ok(t.trim() === '', 'curl -s with no URL prints nothing (silent)');
  t = run('curl');
  ok(t.includes('usage: curl'), 'bare curl prints usage');

  /* ---------- hidden CTF, end to end ---------- */
  ok(api.getState().ctf.shadow === false && api.getState().ctf.nmap === false && api.getState().ctf.jwt === false, 'CTF starts with all steps undone');
  t = run('su root');
  ok(t.includes('something was left in /etc') && api.getState().termRoot === false, 'su root before any step: refused, hints at /etc');
  t = run('cat /etc/shadow.bak');
  ok(t.includes('root:$6$') && t.includes(CTF_JWT), 'cat /etc/shadow.bak: fake shadow line + the real JWT');
  ok(api.getState().ctf.shadow === true, 'reading shadow.bak marks the shadow step');
  ok(api.getState().ls['ciago_ctf'] && JSON.parse(api.getState().ls['ciago_ctf']).shadow === true, 'CTF shadow step persists in ciago_ctf');
  t = run('su root');
  ok(t.includes('Find the open port') && api.getState().termRoot === false, 'su root after shadow only: refused, hints at the open port');
  t = run('nmap localhost');
  ok(t.includes('9090/tcp open') && t.includes('22/tcp') && t.includes('simulated scan'), 'nmap localhost: 9090/tcp open, same format as the edge scan');
  ok(api.getState().ctf.nmap === true, 'nmap localhost marks the nmap step');
  t = run('nmap example.com');
  await tick();
  t += out();
  ok(!t.includes('9090/tcp') && fetchCalls.some((c) => c.url === '/api/os/net'), 'nmap other host: no 9090, still goes through apiNet');
  t = run('su root');
  ok(t.includes('decode the token') && api.getState().termRoot === false, 'su root after shadow+nmap: refused, hints at decoding the token');
  const dec = api.jwtDecode(CTF_JWT);
  ok(dec && dec.p.step === 'nmap localhost' && dec.p.port === 9090, 'the CTF JWT decodes to the nmap step');
  t = run('jwt decode ' + CTF_JWT);
  ok(t.includes('nmap localhost') && t.includes('9090') && t.includes('CTF token') && t.includes('trusts only root'), 'jwt decode: payload shown, step marked, next hint printed');
  ok(api.getState().ctf.jwt === true, 'jwt decode marks the jwt step');
  t = run('su root');
  ok(t.includes('ROOT — Ciago OS CTF complete') && t.includes('Secret wallpaper unlocked: Cyber Assassin'), 'su root after all steps: root badge + secret wallpaper');
  ok(api.getState().termRoot === true && api.getState().ctf.root === true, 'su root sets the root prompt and the ctf root step');
  ok(api.wallpaperCalls.includes('assassin'), 'the secret wallpaper is the existing assassin preset');
  ok(api.getState().ls['ciago_ctf'] && JSON.parse(api.getState().ls['ciago_ctf']).root === true, 'CTF root step persists');
  // Hacker Mode flags are untouched by the CTF.
  ok(api.getState().ls['ciago_flags'] === undefined, 'the CTF never touches the Hacker Mode flags');

  console.log('\nAll Step 4 runtime checks passed (' + pass + ' checks).');
})().catch((e) => { console.error('RUNTIME CHECK FAILED:', e.message); process.exit(1); });
