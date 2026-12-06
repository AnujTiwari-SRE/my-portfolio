#!/usr/bin/env node
/* CodeMirror 6 runtime check (no browser): proves the three parts of the
   CodeMirror 6 rebuild against mocks — (1) the vendored bundle loads and
   exposes the CM6 API, (2) the editor pure slice opens files with the right
   language, does file ops and builds correct Run payloads, (3) the worker
   /api/proxy route guards Referer/private IPs, strips framing headers and
   rewrites links/forms to stay inside /api/proxy, (4) the browser points
   at /api/proxy with a sandbox that omits allow-same-origin.
   Run: node scripts/check_cm6_runtime.js
   NOTE: no 'use strict' here on purpose — the pure/worker slices are eval'd
   with direct eval, and their function declarations must land in this
   module's scope (strict mode would hide them inside the eval). */
const fs = require('fs');
const path = require('path');
const assert = require('node:assert');
const ROOT = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8');
const wk = fs.readFileSync(path.join(ROOT, 'scripts', 'kv-worker.js'), 'utf8');
const css = fs.readFileSync(path.join(ROOT, 'css', 'styles.css'), 'utf8');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const bundlePath = path.join(ROOT, 'public', 'vendor', 'codemirror-6.bundle.js');
const bundle = fs.readFileSync(bundlePath, 'utf8');
let pass = 0;
function ok(c, msg) { assert.ok(c, msg); pass++; console.log('PASS  ' + msg); }

function readJson(rel) { return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')); }
const D = { projects: readJson('data/projects.json') };

/* ================= (0) source-level markers ================= */
ok(fs.statSync(bundlePath).size > 500000, 'the vendored bundle is ' + fs.statSync(bundlePath).size + ' bytes (real CodeMirror, not a stub)');
ok(bundle.includes('window.CM6') && bundle.includes('cm6-bundle-1'), 'the bundle exposes window.CM6 with its version marker');
ok(html.includes('<script src="vendor/codemirror-6.bundle.js"></script>'), 'index.html loads the bundle before js/app.js');
ok(html.indexOf('vendor/codemirror-6.bundle.js') < html.indexOf('js/app.js'), 'the bundle script tag comes before the app script');
ok(js.includes('new CM6.EditorView(') && js.includes('showMinimap.compute'), 'the editor mounts a real CM6.EditorView with a minimap');
ok(js.includes('window.CM6') && js.includes('The editor bundle did not load'), 'the editor guards a missing bundle with an honest error');
ok(wk.indexOf('if (url.pathname === "/api/proxy") {') !== -1 && wk.indexOf('if (url.pathname === "/api/proxy") {') < wk.indexOf('if (url.pathname.startsWith("/api/os/")) {'), 'the worker routes /api/proxy in the fetch handler before the /api/os/ branch');
ok(wk.slice(wk.indexOf('async function handleWall'), wk.indexOf('async function handleProxy')).indexOf('handleApiProxy') === -1, 'handleWall does not route /api/proxy (it only serves /api/os/wall)');
ok(wk.includes('function handleApiProxy(') && wk.includes('function handleProxy('), 'both /api/proxy and /api/os/proxy exist (old route kept)');
ok(js.includes("sandbox=\"allow-scripts allow-forms allow-popups\""), 'the browser iframe sandbox is allow-scripts allow-forms allow-popups');
ok(!js.includes('allow-same-origin'), 'the iframe sandbox omits allow-same-origin');
ok(js.includes('https://html.duckduckgo.com/html/?q='), 'the omnibox falls back to DuckDuckGo HTML search');

/* ================= (1) the bundle loads and works ================= */
global.self = global;
global.window = global;
Object.defineProperty(global, 'navigator', { value: { userAgent: 'node' }, configurable: true });
function mkEl(tag) {
  const el = {
    tagName: (tag || 'div').toUpperCase(), style: {}, dataset: {},
    children: [], className: '', textContent: '',
    setAttribute() {}, getAttribute() { return null; },
    appendChild(c) { this.children.push(c); return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i !== -1) this.children.splice(i, 1); },
    addEventListener() {}, removeEventListener() {}, getBoundingClientRect() { return { width: 800, height: 600, top: 0, left: 0 }; },
  };
  return el;
}
global.document = {
  createElement: (t) => mkEl(t),
  createTextNode: (t) => ({ textContent: t }),
  body: mkEl('body'),
  documentElement: { style: {} },
};
global.getComputedStyle = () => ({ getPropertyValue: () => '', font: '13px monospace' });
global.requestAnimationFrame = (fn) => setTimeout(fn, 0);
global.MutationObserver = class { observe() {} disconnect() {} };
global.ResizeObserver = class { observe() {} disconnect() {} };
global.IntersectionObserver = class { observe() {} disconnect() {} };
require(bundlePath);
const CM6 = global.window.CM6;
ok(CM6 && CM6.EditorView && CM6.EditorState && CM6.Compartment, 'CM6 exposes EditorView, EditorState and Compartment');
ok(CM6.langs && Object.keys(CM6.langs).length === 13, 'CM6 exposes 13 languages (js/ts/tsx/go/rust/py/json/md/html/css/yaml + jsx)');
ok(typeof CM6.vim === 'function' && typeof CM6.showMinimap === 'object', 'CM6 exposes vim (function) and showMinimap (facet)');
ok(typeof CM6.searchKeymap !== 'undefined' && Array.isArray(CM6.searchKeymap), 'CM6 exposes the search keymap (Ctrl/Cmd+F)');
ok(typeof CM6.fontTheme === 'function', 'CM6 exposes fontTheme(px)');
{
  const st = CM6.EditorState.create({ doc: 'let a = 1;', extensions: [CM6.langs.js()] });
  ok(st.doc.toString() === 'let a = 1;', 'EditorState.create works with the JS language');
  const stRs = CM6.EditorState.create({ doc: 'fn main(){}', extensions: [CM6.langs.rs()] });
  ok(stRs.doc.toString() === 'fn main(){}', 'EditorState.create works with the Rust language');
  ok(st.doc.lineAt(1).text === 'let a = 1;', 'the state exposes doc.lineAt (cursor/line API)');
  const st2 = st.update({ changes: { from: 0, to: 0, insert: '// ' } }).state;
  ok(st2.doc.toString() === '// let a = 1;', 'a state transaction inserts text (the edit path CodeMirror uses)');
  // NOTE: EditorView construction needs a real browser DOM (EditContext,
  // contentEditable, selection APIs) — the mount is proven in the browser,
  // not in node. The node check proves the bundle loads and the state/edit
  // engine works; the pure-slice checks below prove files open with the
  // right language detected.
}

/* ================= (2) the editor pure slice ================= */
function sliceJs(fromMarker, toMarker) {
  const a = js.indexOf(fromMarker);
  if (a === -1) throw new Error('marker missing: ' + fromMarker);
  const b = toMarker ? js.indexOf(toMarker, a) : js.length;
  if (b === -1) throw new Error('end marker missing: ' + toMarker);
  return js.slice(a, b);
}
const pure = sliceJs(
  '/* ===== Build 2 — Code editor (VS Code-like editor) =====',
  '/* --- DOM layer --- */',
);
const stubSrc = [
  // D is the outer const {projects} — the pure slice only reads D.projects.
  'var __store = {};',
  'var localStorage = { getItem: function(k){ return k in __store ? __store[k] : null; }, setItem: function(k,v){ __store[k]=String(v); }, removeItem: function(k){ delete __store[k]; } };',
].join('\n');
eval(stubSrc + '\n' + pure);
{
  // A file opens with the right language detected.
  const st = codeNewState();
  codeOpenFile(st, 'linux-perf-doctor', 'doctor.py');
  ok(st.tabs[st.active].lang === 'Python' && st.tabs[st.active].file === 'doctor.py', 'opening doctor.py creates a Python tab');
  codeOpenFile(st, 'campus-meet', 'src/api.js');
  ok(st.tabs[st.active].lang === 'JavaScript', 'opening src/api.js creates a JavaScript tab');
  ok(codeLangKeyOf('src/api.js') === 'js' && codeLangKeyOf('src/match.ts') === 'ts' && codeLangKeyOf('notes.md') === 'md', 'CodeMirror language keys map by extension');
  // File ops: create / rename / delete / Reset Workspace.
  codeCreateFile('local', 'notes.md', '# hello');
  ok(codeWorkspaceList().filter((g) => g.slug === 'local')[0].files.indexOf('notes.md') !== -1, 'create adds a file to Local Files');
  codeRenameFile('local', 'notes.md', 'todo.md');
  const local2 = codeWorkspaceList().filter((g) => g.slug === 'local')[0];
  ok(local2.files.indexOf('todo.md') !== -1 && local2.files.indexOf('notes.md') === -1 && codeGetContent('local', 'todo.md') === '# hello', 'rename moves the file and keeps its content');
  codeDeleteFile('local', 'todo.md');
  ok(codeWorkspaceList().filter((g) => g.slug === 'local')[0].files.indexOf('todo.md') === -1, 'delete removes the local file');
  codeDeleteFile('campus-meet', 'src/api.js');
  ok(codeWorkspaceList().filter((g) => g.slug === 'campus-meet')[0].files.indexOf('src/api.js') === -1, 'deleting a sample hides it');
  codeResetWorkspace();
  const after = codeWorkspaceList();
  ok(after.filter((g) => g.slug === 'campus-meet')[0].files.indexOf('src/api.js') !== -1, 'Reset Workspace restores the hidden sample');
  ok(after.filter((g) => g.slug === 'local')[0].files.length === 0, 'Reset Workspace clears local files');
  // Run: the Worker source executes JS for real.
  const wsrc = codeRunJSSource('console.log("hi"); console.log(1+1);');
  let got = null;
  new Function('postMessage', wsrc)((m) => { got = m; });
  ok(got && got.type === 'done' && got.out === 'hi\n2', 'the JS Worker source executes with captured console (hi, 2)');
  // Run: Piston payloads are pinned and the async path streams stdout.
  ok(JSON.stringify(codePistonPayload('Go', 'package main')).indexOf('"version":"1.16.2"') !== -1, 'Go Piston payload pins 1.16.2');
  ok(codePistonPayload('Python', 'print(1)').version === '3.10.0', 'Python Piston payload pins 3.10.0');
  ok(codePistonPayload('TypeScript', 'console.log(1)').version === '5.0.3', 'TypeScript Piston payload pins 5.0.3');
  ok(codePistonPayload('Rust', 'fn main(){}').version === '1.68.2', 'Rust Piston payload pins 1.68.2');
  ok(codeRunFile({ lang: 'JavaScript', content: '' }).worker === true, 'Run routes JavaScript to the Worker');
  ok(codeRunFile({ lang: 'Go', content: '' }).piston === true, 'Run routes Go to Piston');
  ok(codeRunFile({ lang: 'Markdown', content: '' }).ok === false, 'Run on Markdown gives an honest cannot-run note');
}

/* ================= (3) the worker /api/proxy route ================= */
const JSON_HDR = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };
function jres(obj, status = 200) { return new Response(JSON.stringify(obj), { status, headers: JSON_HDR }); }
function clientIp() { return '1.2.3.4'; }
function rateLimited() { return false; }
const pubHosts = { 'example.com': true, 'redirect.example': true, 'redirect-private.example': true };
async function resolvePublic(host) {
  if (pubHosts[host]) return { ok: true, ips: ['93.184.216.34'] };
  return { ok: false, reason: 'blocked host' };
}
/* Functional HTMLRewriter mock (as in the Repair 45 check): applies the
   registered handlers to the HTML string. prepend() inserts right after the
   <head> tag, so two prepends reproduce the real order (the second prepend
   ends up first). Extended with a form[action] handler. */
class HTMLRewriter {
  constructor() { this.handlers = {}; }
  on(sel, h) { this.handlers[sel] = h; return this; }
  async transform(res) {
    let html = await res.text();
    const headH = this.handlers['head'];
    if (headH) {
      const el = { prepend(content) { html = html.replace(/<head[^>]*>/i, (m) => m + content); } };
      headH.element(el);
    }
    const aH = this.handlers['a'];
    if (aH) {
      html = html.replace(/<a([^>]*?)href="([^"]*)"([^>]*)>/gi, (m, pre, href, post) => {
        let cur = href;
        const el = { getAttribute: () => cur, setAttribute: (k, v) => { if (k === 'href') cur = v; } };
        aH.element(el);
        return '<a' + pre + 'href="' + cur + '"' + post + '>';
      });
    }
    const fH = this.handlers['form'];
    if (fH) {
      html = html.replace(/<form([^>]*?)action="([^"]*)"([^>]*)>/gi, (m, pre, act, post) => {
        let cur = act;
        const el = { getAttribute: () => cur, setAttribute: (k, v) => { if (k === 'action') cur = v; } };
        fH.element(el);
        return '<form' + pre + 'action="' + cur + '"' + post + '>';
      });
    }
    return new Response(html, { status: res.status, headers: res.headers });
  }
}
const GH_HTML = '<!doctype html><html><head><title>Example</title><script src="https://example.com/app.js"></script></head><body><a href="/page">Page</a> <a href="https://example.com/x">Other</a> <a href="#top">Top</a><form action="/search"><input name="q"></form></body></html>';
let lastUpstreamHeaders = null;
const workerFetch = async (u, opts) => {
  lastUpstreamHeaders = opts && opts.headers ? [...opts.headers.entries()] : [];
  if (u === 'https://redirect.example/') return new Response('', { status: 301, headers: { location: 'https://example.com/' } });
  if (u === 'https://redirect-private.example/') return new Response('', { status: 301, headers: { location: 'http://10.0.0.5/' } });
  if (u === 'https://example.com/') return new Response(GH_HTML, {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'x-frame-options': 'DENY',
      'content-security-policy': "frame-ancestors 'none'",
      'content-security-policy-report-only': "report-uri /csp",
      'cross-origin-opener-policy': 'same-origin',
      'cross-origin-embedder-policy': 'require-corp',
      'set-cookie': 'session=abc; Path=/',
    },
  });
  if (u === 'https://example.com/page') return new Response(GH_HTML, { status: 200, headers: { 'content-type': 'text/html' } });
  if (u === 'https://example.com/doc.pdf') return new Response('%PDF-1.4', { status: 200, headers: { 'content-type': 'application/pdf' } });
  return new Response('not found', { status: 404, headers: { 'content-type': 'text/html' } });
};
global.fetch = workerFetch;
function sliceWk(fromMarker, toMarker) {
  const a = wk.indexOf(fromMarker);
  if (a === -1) throw new Error('worker marker missing: ' + fromMarker);
  const b = toMarker ? wk.indexOf(toMarker, a) : wk.length;
  if (b === -1) throw new Error('worker end marker missing: ' + toMarker);
  return wk.slice(a, b);
}
/* The real SSRF guards (pure) + the real proxy section. */
eval(sliceWk('function ipToNum(ip)', 'async function doh('));
eval(sliceWk('/* ---------- /api/os/proxy', 'async function handleApiOs'));
const mkReq = (target, referer, extraHeaders) => {
  const h = new Headers();
  if (referer !== null) h.set('referer', referer);
  if (extraHeaders) for (const [k, v] of Object.entries(extraHeaders)) h.set(k, v);
  return {
    method: 'GET',
    headers: h,
    url: 'https://ciago-os.anuj-7af.workers.dev/api/proxy?url=' + encodeURIComponent(target),
  };
};
const mkUrl = (target) => new URL('https://ciago-os.anuj-7af.workers.dev/api/proxy?url=' + encodeURIComponent(target));
const OWN = 'https://ciago-os.anuj-7af.workers.dev/';
const PAGES = 'https://anujtiwari-sre.github.io/my-portfolio/';

(async () => {
  // Piston async run (mock fetch, so no network): stdout streams back.
  const mockPiston = async (u, o) => {
    ok(u === 'https://emkc.org/api/v2/piston/execute', 'codeRunPiston posts to the Piston execute endpoint');
    const body = JSON.parse(o.body);
    ok(body.language === 'go' && body.version === '1.16.2', 'codeRunPiston sends the pinned Go payload');
    return { ok: true, json: async () => ({ run: { stdout: 'hello\n', stderr: '', code: 0 } }) };
  };
  const pr = await codeRunPiston('Go', 'package main', mockPiston);
  ok(pr.ok === true && pr.out.trim() === 'hello', 'codeRunPiston returns stdout from the Piston response');

  /* ---------- /api/proxy ---------- */
  // 1. A foreign Referer is rejected with 403 JSON.
  let r = await handleApiProxy(mkReq('https://example.com/', 'https://evil.example/'), {}, mkUrl('https://example.com/'));
  ok(r.status === 403, 'a foreign Referer gets 403');
  ok((await r.text()).indexOf('bad referer') !== -1, 'the 403 names the bad referer');
  // 2. No Referer and no Origin at all is rejected.
  r = await handleApiProxy(mkReq('https://example.com/', null), {}, mkUrl('https://example.com/'));
  ok(r.status === 403, 'a missing Referer and Origin gets 403');
  // 3. The GitHub Pages preview origin is allowed.
  r = await handleApiProxy(mkReq('https://example.com/', PAGES), {}, mkUrl('https://example.com/'));
  ok(r.status === 200, 'the GitHub Pages preview origin is allowed');
  // 4. The own origin proxies a 200 HTML page: base + shim + link/form rewrites.
  r = await handleApiProxy(mkReq('https://example.com/', OWN), {}, mkUrl('https://example.com/'));
  ok(r.status === 200, 'the own origin proxies a framable HTML page with 200');
  let body = await r.text();
  ok(body.indexOf('<base href="https://example.com/"') !== -1, 'the base tag is injected');
  ok(body.indexOf('<script>(function(){') !== -1, 'the storage/cookie shim script is injected');
  ok(body.indexOf('<script>(function(){') < body.indexOf('<base href='), 'the shim comes BEFORE the base tag (first in <head>)');
  ok(body.indexOf('href="https://ciago-os.anuj-7af.workers.dev/api/proxy?url=https%3A%2F%2Fexample.com%2Fpage"') !== -1, 'a relative link is rewritten to an ABSOLUTE worker-origin proxy URL (iteration 9: a relative one would resolve against <base> and point at the upstream)');
  ok(body.indexOf('href="#top"') !== -1, 'an in-page # anchor is left alone');
  ok(body.indexOf('<form action="https://ciago-os.anuj-7af.workers.dev/api/proxy?url=https%3A%2F%2Fexample.com%2Fsearch"') !== -1, 'a form action is rewritten to an ABSOLUTE proxy URL');
  ok(body.indexOf('"/api/proxy?url=') === -1 && body.indexOf("='/api/proxy?url=") === -1, 'the served HTML contains ZERO relative /api/proxy?url= URLs');
  ok(body.indexOf('/api/os/proxy?url=') === -1, 'no link or form leaks to the old /api/os/proxy route (the /api/os/proxy-log beacon is not a link/form leak)');
  // 5. The framing/CSP response headers are stripped.
  ok(r.headers.get('x-frame-options') === null, 'x-frame-options is stripped from the response');
  ok(r.headers.get('content-security-policy') === null, 'content-security-policy is stripped from the response');
  ok(r.headers.get('content-security-policy-report-only') === null, 'content-security-policy-report-only is stripped');
  ok(r.headers.get('cross-origin-opener-policy') === null, 'cross-origin-opener-policy is stripped');
  ok(r.headers.get('cross-origin-embedder-policy') === null, 'cross-origin-embedder-policy is stripped');
  ok(r.headers.get('set-cookie') === null, 'set-cookie is stripped from the response');
  // 6. Cloudflare forwarding headers, cookies and Authorization are not
  //    forwarded upstream; a normal header is.
  await handleApiProxy(
    mkReq('https://example.com/', OWN, { 'cf-ray': 'abc123', 'x-forwarded-for': '1.2.3.4', cookie: 'session=x', authorization: 'Bearer z', 'user-agent': 'test-agent' }),
    {}, mkUrl('https://example.com/'),
  );
  const sent = Object.fromEntries(lastUpstreamHeaders.map(([k, v]) => [k.toLowerCase(), v]));
  ok(!('cf-ray' in sent) && !('x-forwarded-for' in sent), 'cf-* and x-forwarded-* headers are not forwarded upstream');
  ok(!('cookie' in sent) && !('authorization' in sent), 'cookie and authorization are not forwarded upstream');
  ok(sent['user-agent'] === 'test-agent', 'a normal header (user-agent) is forwarded upstream');
  // 7. Private/loopback literal IPs are rejected before fetching.
  r = await handleApiProxy(mkReq('http://127.0.0.1/x', OWN), {}, mkUrl('http://127.0.0.1/x'));
  ok(r.status === 403 && (await r.text()).indexOf('private/loopback') !== -1, '127.0.0.1 is rejected as a private target');
  r = await handleApiProxy(mkReq('http://localhost/x', OWN), {}, mkUrl('http://localhost/x'));
  ok(r.status === 403, 'localhost is rejected');
  r = await handleApiProxy(mkReq('http://10.0.0.5/x', OWN), {}, mkUrl('http://10.0.0.5/x'));
  ok(r.status === 403, '10.0.0.5 is rejected');
  r = await handleApiProxy(mkReq('http://192.168.1.1/x', OWN), {}, mkUrl('http://192.168.1.1/x'));
  ok(r.status === 403, '192.168.1.1 is rejected');
  r = await handleApiProxy(mkReq('ftp://example.com/x', OWN), {}, mkUrl('ftp://example.com/x'));
  ok(r.status === 403, 'a non-HTTP(S) protocol is rejected');
  // 8. A redirect to a private IP is rejected (resolvePublic runs on every hop).
  r = await handleApiProxy(mkReq('https://redirect-private.example/', OWN), {}, mkUrl('https://redirect-private.example/'));
  ok(r.status === 403 && (await r.text()).indexOf('private/loopback') !== -1, 'a redirect to a private IP is rejected');
  r = await handleApiProxy(mkReq('https://redirect.example/', OWN), {}, mkUrl('https://redirect.example/'));
  ok(r.status === 200, 'a redirect to a public host is followed to 200');
  // 9. Non-HTML upstream: 415 as a readable HTML error page.
  r = await handleApiProxy(mkReq('https://example.com/doc.pdf', OWN), {}, mkUrl('https://example.com/doc.pdf'));
  ok(r.status === 415, 'a PDF upstream returns 415');
  body = await r.text();
  ok(body.indexOf('<!doctype html>') === 0 && /only text\/html and JavaScript are proxied/.test(body), 'the 415 is an HTML error page naming the two proxied types');
  // 10. A blocked host is rejected.
  r = await handleApiProxy(mkReq('https://blocked.example/', OWN), {}, mkUrl('https://blocked.example/'));
  ok(r.status === 403, 'a blocked host returns 403');

  /* ================= (4) the browser rewire ================= */
  const escStart = js.indexOf('const esc = ') + 'const esc = '.length;
  const esc = eval(js.slice(escStart, js.indexOf('\n', escStart)));
  eval(js.slice(js.indexOf('function browserIsOwnOrigin'), js.indexOf('function browserProxyURL')));
  eval(js.slice(js.indexOf('function browserProxyURL'), js.indexOf('function browserHostInfo')));
  eval(js.slice(js.indexOf('function browserRealURL'), js.indexOf('function browserNavURL')));
  eval(js.slice(js.indexOf('function browserNavURL'), js.indexOf('function browserTabTitle')));
  ok(browserProxyURL('https://example.com/') === 'https://ciago-os.anuj-7af.workers.dev/api/proxy?url=https%3A%2F%2Fexample.com%2F', 'browserProxyURL now points at /api/proxy');
  ok(browserRealURL('https://ciago-os.anuj-7af.workers.dev/api/proxy?url=https%3A%2F%2Fexample.com%2F') === 'https://example.com/', 'browserRealURL decodes an /api/proxy URL back to the real URL');
  ok(browserRealURL('https://ciago-os.anuj-7af.workers.dev/api/os/proxy?url=https%3A%2F%2Fexample.com%2F') === 'https://example.com/', 'browserRealURL still decodes the old /api/os/proxy URL');
  ok(browserNavURL('example.com') === 'https://example.com', 'the omnibox prepends https:// for a bare domain');
  ok(browserNavURL('how to fix wifi') === 'https://html.duckduckgo.com/html/?q=how%20to%20fix%20wifi', 'the omnibox falls back to DuckDuckGo HTML search for a query');
  ok(browserNavURL('') === 'home', 'an empty omnibox goes to the new-tab home page');

  console.log('---');
  console.log('All CodeMirror 6 runtime checks passed (' + pass + ' checks).');
})().catch((e) => {
  console.error('RUNTIME CHECK CRASHED:', e && e.stack || e);
  process.exitCode = 1;
});
