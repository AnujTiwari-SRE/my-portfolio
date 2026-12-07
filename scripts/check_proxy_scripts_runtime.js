/* Runtime check: /api/proxy serves module scripts with CORS + rewrites
   script/modulepreload URLs, and the browser shows the External Profile
   card for login-walled sites. Runs the REAL eval'd code (worker
   handleApiProxy, browser browserExternalProfile/browserExternalHTML)
   against mocks (node, no browser).
   Run: node scripts/check_proxy_scripts_runtime.js */
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');
const assert = require('node:assert');
const vm = require('node:vm');
let pass = 0;
function ok(c, msg) { assert.ok(c, msg); pass++; console.log('PASS  ' + msg); }
const ROOT = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8');
const wk = fs.readFileSync(path.join(ROOT, 'scripts', 'kv-worker.js'), 'utf8');

/* ================= (1) the worker /api/proxy route ================= */
const JSON_HDR = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };
function jres(obj, status = 200) { return new Response(JSON.stringify(obj), { status, headers: JSON_HDR }); }
function clientIp() { return '1.2.3.4'; }
const rateCalls = [];
function rateLimited(ip, route, max, windowMs) { rateCalls.push({ route, max }); return false; }
const pubHosts = { 'example.com': true };
async function resolvePublic(host) {
  if (pubHosts[host]) return { ok: true, ips: ['93.184.216.34'] };
  return { ok: false, reason: 'blocked host' };
}
/* Functional HTMLRewriter mock (as in the CM6 check): applies the
   registered handlers to the HTML string. Extended with script[src] and
   link[href] handlers, so the proxy's script/modulepreload rewrites are
   exercised for real. */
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
    const mH = this.handlers['meta'];
    if (mH) {
      html = html.replace(/<meta([^>]*?)>/gi, (m, attrs) => {
        const a = {};
        m.replace(/([\w-]+)="([^"]*)"/g, (_, k, v) => { a[k.toLowerCase()] = v; return ''; });
        let content = 'content' in a ? a['content'] : null;
        let removed = false;
        const el = {
          getAttribute: (k) => { const lk = String(k).toLowerCase(); if (lk === 'content') return content; return lk in a ? a[lk] : null; },
          setAttribute: (k, v) => { if (String(k).toLowerCase() === 'content') content = v; },
          remove: () => { removed = true; },
        };
        mH.element(el);
        if (removed) return '';
        return content === null ? m : '<meta' + attrs.replace(/content="[^"]*"/i, 'content="' + content + '"') + '>';
      });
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
    const sH = this.handlers['script'];
    if (sH) {
      html = html.replace(/<script([^>]*?)src="([^"]*)"([^>]*)>/gi, (m, pre, src, post) => {
        let cur = src;
        const el = { getAttribute: (k) => (k === 'src' ? cur : null), setAttribute: (k, v) => { if (k === 'src') cur = v; } };
        sH.element(el);
        return '<script' + pre + 'src="' + cur + '"' + post + '>';
      });
    }
    const lH = this.handlers['link'];
    if (lH) {
      html = html.replace(/<link([^>]*?)href="([^"]*)"([^>]*)>/gi, (m, pre, href, post) => {
        const attrs = {};
        m.replace(/([\w-]+)="([^"]*)"/g, (_, k, v) => { attrs[k.toLowerCase()] = v; return ''; });
        let cur = href;
        const el = {
          getAttribute: (k) => { const lk = String(k).toLowerCase(); if (lk === 'href') return cur; return lk in attrs ? attrs[lk] : null; },
          setAttribute: (k, v) => { if (String(k).toLowerCase() === 'href') cur = v; },
        };
        lH.element(el);
        return '<link' + pre + 'href="' + cur + '"' + post + '>';
      });
    }
    /* Iteration 12: the $tsr manifest is an inline script whose TEXT the
       worker rewrites (root-relative "/assets/*.js" -> absolute signed
       proxy URLs). The mock delivers the whole text node as one chunk
       (lastInTextNode true), matching the worker's buffer-and-rewrite. */
    const tsrH = this.handlers['script[class="$tsr"]'];
    if (tsrH && tsrH.text) {
      html = html.replace(/<script class="\$tsr">([\s\S]*?)<\/script>/gi, (m, content) => {
        let out = content;
        const t = {
          text: content,
          lastInTextNode: true,
          /* Iteration 13: the mock must be FAITHFUL to Cloudflare
             HTMLRewriter — text.replace(str) defaults to {html:false},
             which HTML-escapes the replacement (& -> &amp;, < -> &lt;,
             > -> &gt;, " -> &quot;). Only {html:true} inserts raw. The
             old mock ignored the options and always inserted raw, which
             is exactly what let iteration 12's $tsr escaping bug ship
             (the live $tsr script's && became &amp;&amp;, a SyntaxError
             that blanked the frame). */
          replace: (newContent, opts) => {
            const s = String(newContent);
            out = (opts && opts.html) ? s : s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
          },
        };
        tsrH.text(t);
        return '<script class="$tsr">' + out + '</script>';
      });
    }
    return new Response(html, { status: res.status, headers: res.headers });
  }
}
const GH_HTML = '<!doctype html><html><head><title>Example</title>'
  + '<meta name="referrer" content="no-referrer">'
  + '<link rel="modulepreload" href="/assets/chunk-1.js">'
  + '<link rel="stylesheet" href="/assets/styles.css">'
  + '<script type="module" async src="/assets/index-B_uKpE9F.js"></script>'
  + '<script src="/assets/classic.js"></script>'
  + '<script class="$tsr">(self.$R=self.$R||{})["tsr"]=[];self.$_TSR={h(){this.hydrated=!0,this.c()},e(){this.streamEnded=!0,this.c()},c(){this.hydrated&&this.streamEnded&&(delete self.$_TSR,delete self.$R.tsr)},p(e){this.initialized?e():this.buffer.push(e)},buffer:[]};$_TSR.router=($R=>$R[0]={manifest:$R[1]={routes:$R[2]={__root__:$R[3]={preloads:$R[4]=["/assets/index-B_uKpE9F.js","/assets/useStore-DAs5vFz2.js"]}}}});</script>'
  + '<script>console.log("inline");</script>'
  + '</head><body><a href="/page">Page</a><form action="/search"><input name="q"></form></body></html>';
const workerFetch = async (u, opts) => {
  if (u === 'https://example.com/') return new Response(GH_HTML, {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'x-frame-options': 'DENY',
      'content-security-policy': "frame-ancestors 'none'",
      'referrer-policy': 'strict-origin-when-cross-origin',
      'set-cookie': 'session=abc; Path=/',
    },
  });
  if (u === 'https://example.com/assets/index-B_uKpE9F.js') return new Response('import{useStore}from"./useStore-DAs5vFz2.js";import{Link}from"./link-BZDdC2cM.js";import{navigate}from"./navigation-BSA8ZNxj.js";console.log(\'bundle\');const loadAbout=()=>import(\x60./about-D-Tq3Hqx.js\x60);', { status: 200, headers: { 'content-type': 'application/javascript; charset=utf-8' } });
  if (u === 'https://example.com/assets/chunk-1.js') return new Response("export const x = 1;", { status: 200, headers: { 'content-type': 'text/javascript' } });
  /* The ciagotech.com entry's 3 static relative imports (iteration 2) — they
     live next to the entry in /assets/, exactly as on the real site. */
  if (u === 'https://example.com/assets/useStore-DAs5vFz2.js') return new Response("export const useStore = () => ({});", { status: 200, headers: { 'content-type': 'application/javascript' } });
  if (u === 'https://example.com/assets/link-BZDdC2cM.js') return new Response("export const Link = {};", { status: 200, headers: { 'content-type': 'text/javascript' } });
  if (u === 'https://example.com/assets/navigation-BSA8ZNxj.js') return new Response('export const navigate = () => {}; import{helper}from"./nested-D123.js";', { status: 200, headers: { 'content-type': 'application/javascript' } });
  if (u === 'https://example.com/assets/about-D-Tq3Hqx.js') return new Response('export const About = {};', { status: 200, headers: { 'content-type': 'application/javascript' } });
  if (u === 'https://example.com/assets/nested-D123.js') return new Response('export const helper = 1;', { status: 200, headers: { 'content-type': 'application/javascript' } });
  if (u === 'https://example.com/shared.js') return new Response("export const shared = 1;", { status: 200, headers: { 'content-type': 'application/javascript' } });
  /* The TanStack Router manifest's route chunks (iteration 5) — absolute
     /assets/ paths, loaded by the router via dynamic import(). */
  if (u === 'https://example.com/assets/routes-DsahHUTw.js') return new Response('import{useStore}from"./useStore-DAs5vFz2.js";export const routes = {};', { status: 200, headers: { 'content-type': 'application/javascript' } });
  if (u === 'https://example.com/assets/accordion-BCeHEaV_.js') return new Response('export const Accordion = {};', { status: 200, headers: { 'content-type': 'application/javascript' } });
  if (u === 'https://example.com/assets/classic.js') return new Response("console.log('classic');", { status: 200, headers: { 'content-type': 'application/x-javascript' } });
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


/* ================= (2) the browser external-profile helpers ================= */
const escStart = js.indexOf('const esc = ') + 'const esc = '.length;
const esc = eval(js.slice(escStart, js.indexOf('\n', escStart)));
/* Eval the REAL external-profile helpers: the function declarations leak
   into this scope (direct eval), closing over BR_EXTERNAL_PROFILES. */
/* The card reads the portfolio data (D) — mock the real shape. */
const D = { profile: { name: 'Anuj Kumar Tiwari', title: 'Software Engineer', location: 'Bangalore, India' }, socials: [{ label: 'LinkedIn', url: 'https://www.linkedin.com/in/anuj-kumar-tiwari-770a84238' }] };
eval(js.slice(js.indexOf('const BR_EXTERNAL_PROFILES='), js.indexOf('function bindBrowserPane'))); // eslint-disable-line no-eval

(async () => {
  /* ---------- /api/proxy: HTML rewriting ---------- */
  let r = await handleApiProxy(mkReq('https://example.com/', OWN), {}, mkUrl('https://example.com/'));
  ok(r.status === 200, 'the own origin proxies a framable HTML page with 200');
  let body = await r.text();
  ok(body.indexOf('<base href="https://example.com/"') !== -1, 'the base tag is injected');
  ok(body.indexOf('<script>(function(){') !== -1, 'the storage/cookie shim script is injected');
  ok(body.indexOf('<script>(function(){') < body.indexOf('<base href='), 'the shim comes BEFORE the base tag (first in <head>)');
  ok(body.indexOf('href="https://ciago-os.anuj-7af.workers.dev/api/proxy?url=https%3A%2F%2Fexample.com%2Fpage"') !== -1, 'a relative link is rewritten to an ABSOLUTE worker-origin proxy URL (iteration 9)');
  ok(body.indexOf('<form action="https://ciago-os.anuj-7af.workers.dev/api/proxy?url=https%3A%2F%2Fexample.com%2Fsearch"') !== -1, 'a form action is rewritten to an ABSOLUTE proxy URL');
  /* Iteration 9: ZERO relative /api/proxy?url= URLs may survive in the
     served HTML — a relative one resolves against the injected <base> and
     points at the upstream, where it 404s (the error log's "resource
     failed: link https://ciagotech.com/api/proxy?url=..." entries). */
  ok(body.indexOf('"/api/proxy?url=') === -1 && body.indexOf("='/api/proxy?url=") === -1, 'the served HTML contains ZERO relative /api/proxy?url= URLs (every rewritten URL is absolute)');
  ok(body.indexOf('/api/os/proxy?url=') === -1, 'no link or form leaks to the old /api/os/proxy route (the /api/os/proxy-log beacon is not a link/form leak)');
  ok(r.headers.get('x-frame-options') === null, 'x-frame-options is stripped from the HTML response');
  ok(r.headers.get('content-security-policy') === null, 'content-security-policy is stripped from the HTML response');
  ok(r.headers.get('set-cookie') === null, 'set-cookie is stripped from the HTML response');
  /* ---------- iteration 5: the proxied document sends the full proxy Referer ---------- */
  ok(r.headers.get('referrer-policy') === 'no-referrer-when-downgrade', 'the proxied HTML sets Referrer-Policy: no-referrer-when-downgrade (the upstream strict-origin-when-cross-origin is stripped — with the opaque-origin iframe it made the browser send only the origin as Referer, so the subresource handler never fired)');
  ok(body.indexOf('content="no-referrer-when-downgrade"') !== -1, 'a <meta name="referrer"> in the page is forced to the same policy (it would otherwise override the header)');
  ok(body.indexOf('content="no-referrer"') === -1, 'the old no-referrer meta value is gone');

  /* ---------- /api/proxy: script + modulepreload rewriting ---------- */
  ok(body.indexOf('src="https://ciago-os.anuj-7af.workers.dev/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Findex-B_uKpE9F.js&_pt=') !== -1, 'the module entry script src is rewritten to an ABSOLUTE worker-origin proxy URL (iteration 12: signed with &_pt=)');
  ok(body.indexOf('src="https://ciago-os.anuj-7af.workers.dev/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Fclassic.js&_pt=') !== -1, 'a classic script src is rewritten to an ABSOLUTE proxy URL too (signed with &_pt=)');
  ok(body.indexOf('<script>console.log("inline");</script>') !== -1, 'an inline script is left alone (no src added)');
  ok(body.indexOf('href="https://ciago-os.anuj-7af.workers.dev/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Fchunk-1.js&_pt=') !== -1, 'a modulepreload link is rewritten to an ABSOLUTE proxy URL (signed with &_pt=)');
  ok(body.indexOf('href="/assets/styles.css"') !== -1, 'a stylesheet link is NOT rewritten (still loads directly from the origin)');

  /* ---------- iteration 9: the Pages preview origin produces absolute URLs with that origin ---------- */
  const mkPagesReq = (target) => {
    const h = new Headers();
    h.set('referer', 'https://anujtiwari-sre.github.io/');
    return { method: 'GET', headers: h, url: 'https://anujtiwari-sre.github.io/api/proxy?url=' + encodeURIComponent(target) };
  };
  const mkPagesUrl = (target) => new URL('https://anujtiwari-sre.github.io/api/proxy?url=' + encodeURIComponent(target));
  r = await handleApiProxy(mkPagesReq('https://example.com/'), {}, mkPagesUrl('https://example.com/'));
  ok(r.status === 200, 'the Pages preview origin proxies the page with 200 too');
  const pagesBody = await r.text();
  ok(pagesBody.indexOf('src="https://anujtiwari-sre.github.io/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Findex-B_uKpE9F.js&_pt=') !== -1, 'on the Pages origin the entry script src is absolute with the Pages origin (no hardcoded worker origin, signed with &_pt=)');
  ok(pagesBody.indexOf('href="https://anujtiwari-sre.github.io/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Fchunk-1.js&_pt=') !== -1, 'on the Pages origin the modulepreload link is absolute with the Pages origin too (signed with &_pt=)');
  ok(pagesBody.indexOf('"/api/proxy?url=') === -1 && pagesBody.indexOf("='/api/proxy?url=") === -1, 'on the Pages origin the served HTML also contains zero relative /api/proxy?url= URLs');

  /* ---------- /api/proxy: JavaScript served with CORS ---------- */
  r = await handleApiProxy(mkReq('https://example.com/assets/index-B_uKpE9F.js', OWN, { 'sec-fetch-dest': 'script' }), {}, mkUrl('https://example.com/assets/index-B_uKpE9F.js'));
  ok(r.status === 200, 'a proxied module script returns 200');
  ok(r.headers.get('access-control-allow-origin') === '*', 'the proxied script carries Access-Control-Allow-Origin: *');
  ok((r.headers.get('content-type') || '').indexOf('application/javascript') === 0, 'the proxied script keeps its JavaScript content-type');
  ok((await r.text()).indexOf("console.log('bundle')") !== -1, 'the proxied script body is served intact');
  r = await handleApiProxy(mkReq('https://example.com/assets/chunk-1.js', OWN, { 'sec-fetch-dest': 'script' }), {}, mkUrl('https://example.com/assets/chunk-1.js'));
  ok(r.status === 200 && r.headers.get('access-control-allow-origin') === '*', 'a text/javascript chunk is served with ACAO * too');
  r = await handleApiProxy(mkReq('https://example.com/assets/classic.js', OWN, { 'sec-fetch-dest': 'script' }), {}, mkUrl('https://example.com/assets/classic.js'));
  ok(r.status === 200 && r.headers.get('access-control-allow-origin') === '*', 'an application/x-javascript classic script is served with ACAO * too');
  ok(r.headers.get('set-cookie') === null, 'set-cookie is stripped from a proxied script response');

  /* ---------- iteration 3: import/export specifiers inside proxied JS are rewritten ---------- */
  /* rewriteJsImports directly (unit): minified from"./x.js", side-effect import, dynamic backtick import, ${...} skip, absolute path, bare specifier */
  const entryBase = new URL('https://example.com/assets/index-B_uKpE9F.js');
  const rwUnit = rewriteJsImports('import{useStore}from"./useStore-DAs5vFz2.js";import"./side.js";const r=()=>import(\x60./about-D-Tq3Hqx.js\x60);import{x}from"/assets/y.js";import React from"react";const d=()=>import(\x60./x-${n}.js\x60);', entryBase);
  ok(rwUnit.indexOf('/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2FuseStore-DAs5vFz2.js') !== -1, 'rewriteJsImports rewrites minified from"./x.js" (no space after from)');
  ok(rwUnit.indexOf('/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Fside.js') !== -1, 'rewriteJsImports rewrites a side-effect import "./side.js"');
  ok(rwUnit.indexOf('/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Fabout-D-Tq3Hqx.js') !== -1, 'rewriteJsImports rewrites a dynamic backtick import(`./x.js`)');
  ok(rwUnit.indexOf('/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Fy.js') !== -1, 'rewriteJsImports rewrites a root-absolute import "/assets/y.js" against the upstream origin');
  ok(rwUnit.indexOf('from"react"') !== -1, 'rewriteJsImports leaves a bare specifier ("react") alone');
  ok(rwUnit.indexOf('\x60./x-${n}.js\x60') !== -1, 'rewriteJsImports leaves a template-literal specifier with ${...} alone');
  /* ---------- iteration 10: rewriteJsImports must NOT append the match offset ---------- */
  /* The static + side-effect regexes have only 3 capture groups, so the old
     replacement function received the MATCH OFFSET as its 4th argument and
     appended it after the closing quote (from"...js"2372;) — a SyntaxError
     in every proxied bundle, so the app never hydrated. Substring checks
     passed with the artifact present, so these assert the EXACT output. */
  const rwSample = 'import{useStore}from"./useStore-DAs5vFz2.js";import"./side.js";const r=()=>import(\x60./about-D-Tq3Hqx.js\x60);import{x}from"/assets/y.js";import React from"react";';
  const rwExpected = 'import{useStore}from"/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2FuseStore-DAs5vFz2.js";import"/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Fside.js";const r=()=>import(\x60/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Fabout-D-Tq3Hqx.js\x60);import{x}from"/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Fy.js";import React from"react";';
  const rwOut = rewriteJsImports(rwSample, entryBase);
  ok(rwOut === rwExpected, 'rewriteJsImports output is EXACTLY the expected string (no offset digits after any specifier, dynamic closing paren kept)');
  ok(!/from"[^"]*\.js"\d/.test(rwOut) && !/import"[^"]*\.js"\d/.test(rwOut) && !/import\(`[^`]*\.js`\d/.test(rwOut), 'no offset artifact (specifier followed by digits) in any rewritten output');
  /* (c) the rewritten sample must PARSE as a module — a string check alone is
     what missed this bug; the live entry bundle failed node --check with
     SyntaxError: Unexpected number. */
  const rwTmp = path.join(os.tmpdir(), 'ciago-rw-iter10-' + process.pid + '.mjs');
  fs.writeFileSync(rwTmp, rwOut);
  let rwParseOk = true;
  try { execFileSync(process.execPath, ['--check', rwTmp], { stdio: 'pipe' }); } catch (e) { rwParseOk = false; }
  fs.unlinkSync(rwTmp);
  ok(rwParseOk, 'the rewritten sample parses as an ES module (node --check on the rewritten .mjs)');
  /* (a) the entry bundle served via /api/proxy has all 3 static imports + the lazy-route import rewritten */
  r = await handleApiProxy(mkReq('https://example.com/assets/index-B_uKpE9F.js', OWN, { 'sec-fetch-dest': 'script' }), {}, mkUrl('https://example.com/assets/index-B_uKpE9F.js'));
  const entryText = await r.text();
  for (const chunk of ['useStore-DAs5vFz2.js', 'link-BZDdC2cM.js', 'navigation-BSA8ZNxj.js']) {
    ok(entryText.indexOf('/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2F' + chunk) !== -1, 'the served entry has ./' + chunk + ' rewritten to /api/proxy?url=https://example.com/assets/' + chunk);
  }
  ok(entryText.indexOf('/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Fabout-D-Tq3Hqx.js') !== -1, 'the served entry has the lazy-route import ./about-D-Tq3Hqx.js rewritten to /api/proxy too');
  ok(entryText.indexOf('"./') === -1 && entryText.indexOf("'./") === -1 && entryText.indexOf('\x60./') === -1, 'no relative ./ specifier survives in the served entry');
  ok(entryText.indexOf("console.log('bundle')") !== -1, 'the served entry keeps its own code intact');
  /* Iteration 10: the served entry must carry no offset artifact and must
     parse as a module — the live entry failed node --check with
     SyntaxError: Unexpected number at the first offset (from"...js"2372;). */
  ok(!/from"[^"]*\.js"\d/.test(entryText) && !/import"[^"]*\.js"\d/.test(entryText), 'the served entry has no offset artifact after any rewritten specifier');
  const entryTmp = path.join(os.tmpdir(), 'ciago-entry-iter10-' + process.pid + '.mjs');
  fs.writeFileSync(entryTmp, entryText);
  let entryParseOk = true;
  try { execFileSync(process.execPath, ['--check', entryTmp], { stdio: 'pipe' }); } catch (e) { entryParseOk = false; }
  fs.unlinkSync(entryTmp);
  ok(entryParseOk, 'the served entry bundle parses as an ES module (node --check)');
  /* (b) fetching those rewritten URLs returns real JavaScript */
  for (const chunk of ['useStore-DAs5vFz2.js', 'link-BZDdC2cM.js', 'navigation-BSA8ZNxj.js']) {
    r = await handleApiProxy(mkReq('https://example.com/assets/' + chunk, OWN, { 'sec-fetch-dest': 'script' }), {}, mkUrl('https://example.com/assets/' + chunk));
    ok(r.status === 200 && (r.headers.get('content-type') || '').indexOf('javascript') !== -1 && r.headers.get('access-control-allow-origin') === '*', 'fetching the rewritten URL for ./' + chunk + ' returns real JavaScript with ACAO *');
  }
  r = await handleApiProxy(mkReq('https://example.com/assets/useStore-DAs5vFz2.js', OWN, { 'sec-fetch-dest': 'script' }), {}, mkUrl('https://example.com/assets/useStore-DAs5vFz2.js'));
  ok((await r.text()).indexOf('useStore') !== -1, 'the fetched useStore chunk body is the real chunk, not HTML');
  r = await handleApiProxy(mkReq('https://example.com/assets/about-D-Tq3Hqx.js', OWN, { 'sec-fetch-dest': 'script' }), {}, mkUrl('https://example.com/assets/about-D-Tq3Hqx.js'));
  ok(r.status === 200 && (await r.text()).indexOf('About') !== -1, 'the rewritten lazy-route chunk loads as real JavaScript too');
  /* (c) a chunk's own relative imports are rewritten when the chunk is served (nested imports) */
  r = await handleApiProxy(mkReq('https://example.com/assets/navigation-BSA8ZNxj.js', OWN, { 'sec-fetch-dest': 'script' }), {}, mkUrl('https://example.com/assets/navigation-BSA8ZNxj.js'));
  const navText = await r.text();
  ok(navText.indexOf('/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Fnested-D123.js') !== -1, 'the served navigation chunk has ./nested-D123.js rewritten to /api/proxy (resolved against the chunk URL)');
  ok(!/from"[^"]*\.js"\d/.test(navText) && !/import"[^"]*\.js"\d/.test(navText), 'the served navigation chunk has no offset artifact either (iteration 10)');
  r = await handleApiProxy(mkReq('https://example.com/assets/nested-D123.js', OWN, { 'sec-fetch-dest': 'script' }), {}, mkUrl('https://example.com/assets/nested-D123.js'));
  ok(r.status === 200 && (await r.text()).indexOf('helper') !== -1, 'the nested chunk loads as real JavaScript through its rewritten URL');

  /* ---------- /api/proxy: rate-limit buckets ---------- */
  rateCalls.length = 0;
  await handleApiProxy(mkReq('https://example.com/', OWN), {}, mkUrl('https://example.com/'));
  ok(rateCalls.length === 1 && rateCalls[0].route === 'apiproxy' && rateCalls[0].max === 10, 'a document fetch uses the apiproxy bucket at 10/min');
  rateCalls.length = 0;
  await handleApiProxy(mkReq('https://example.com/assets/index-B_uKpE9F.js', OWN, { 'sec-fetch-dest': 'script' }), {}, mkUrl('https://example.com/assets/index-B_uKpE9F.js'));
  ok(rateCalls.length === 1 && rateCalls[0].route === 'apiproxy-js' && rateCalls[0].max === 240, 'a script fetch uses the apiproxy-js bucket at 240/min');
  /* (b) iteration 11: the limit value in the worker source, and the burst
     test — 70 rapid script fetches through the REAL rate limiter must NOT
     429. The old 60/min limit is what the one-random-chunk-per-run pattern
     pointed at; this test would have caught it. */
  ok(wk.includes('isScriptFetch?240:10'), 'the worker source gives scripts 240/min (isScriptFetch?240:10)');
  ok(wk.includes('bounded bucket (240/min)'), 'the worker comment names the 240/min script bucket');
  const rateFnSrc = wk.slice(wk.indexOf('function rateLimited(ip, route, max, windowMs)'), wk.indexOf('/* ---------- sanitising ---------- */'));
  const realRateLimited = new Function('MEM', rateFnSrc + '\nreturn rateLimited;')({ kv: {}, rl: {} }); // eslint-disable-line no-new-func
  const burstMax = Number((wk.match(/isScriptFetch\?(\d+):10/) || [])[1]);
  ok(burstMax === 240, 'the parsed script-bucket max from the worker source is 240');
  let burstLimited = false;
  for (let i = 0; i < 70; i++) { if (realRateLimited('9.9.9.9', 'apiproxy-js', burstMax, 60 * 1000)) burstLimited = true; }
  ok(!burstLimited, '70 rapid script fetches through the real rate limiter do NOT 429');
  let burstLimited60 = false;
  for (let i = 0; i < 70; i++) { if (realRateLimited('8.8.8.8', 'apiproxy-js', 60, 60 * 1000)) burstLimited60 = true; }
  ok(burstLimited60, 'the same 70 fetches WOULD 429 at the old 60/min limit (the burst test is sensitive to the limit)');

  /* ---------- Referer-based proxy subresource resolution (iteration 2) ---------- */
  const ENTRY_REF = 'https://ciago-os.anuj-7af.workers.dev/api/proxy?url=' + encodeURIComponent('https://example.com/assets/index-B_uKpE9F.js');
  const mkSubReq = (path, referer, extraHeaders) => {
    const h = new Headers();
    if (referer !== null) h.set('referer', referer);
    if (extraHeaders) for (const [k, v] of Object.entries(extraHeaders)) h.set(k, v);
    return { method: 'GET', headers: h, url: 'https://ciago-os.anuj-7af.workers.dev' + path };
  };
  const mkSubUrl = (path) => new URL('https://ciago-os.anuj-7af.workers.dev' + path);
  /* (a) a relative chunk import with a proxy Referer returns the chunk JS with ACAO * */
  r = await handleProxySubresource(mkSubReq('/api/useStore-DAs5vFz2.js', ENTRY_REF, { 'sec-fetch-dest': 'script' }), {}, mkSubUrl('/api/useStore-DAs5vFz2.js'));
  ok(r !== null && r.status === 200, 'a chunk import with a proxy Referer is proxied (not null, 200)');
  ok(r.headers.get('access-control-allow-origin') === '*', 'the proxied chunk carries Access-Control-Allow-Origin: *');
  ok((await r.text()).indexOf('useStore') !== -1, 'the proxied chunk body is the real chunk, not the SPA fallback');
  /* (d) the entry module's 3 imports all resolve to JavaScript */
  for (const chunk of ['useStore-DAs5vFz2.js', 'link-BZDdC2cM.js', 'navigation-BSA8ZNxj.js']) {
    r = await handleProxySubresource(mkSubReq('/api/' + chunk, ENTRY_REF, { 'sec-fetch-dest': 'script' }), {}, mkSubUrl('/api/' + chunk));
    ok(r !== null && r.status === 200 && (r.headers.get('content-type') || '').indexOf('javascript') !== -1, 'the entry import ./' + chunk + ' resolves to JavaScript');
  }
  /* the resolution itself: /api/<chunk> lands next to the upstream entry; an escaped path stays absolute */
  ok(resolveProxySubresource(mkSubUrl('/api/useStore-DAs5vFz2.js'), new URL('https://example.com/assets/index-B_uKpE9F.js')).toString() === 'https://example.com/assets/useStore-DAs5vFz2.js', 'a /api/<chunk> path resolves next to the upstream entry module');
  ok(resolveProxySubresource(mkSubUrl('/shared.js'), new URL('https://example.com/assets/index-B_uKpE9F.js')).toString() === 'https://example.com/shared.js', 'a path that escaped /api/ resolves as an absolute upstream path');
  /* (b) the same path WITHOUT a proxy Referer is NOT proxied */
  ok(await handleProxySubresource(mkSubReq('/api/useStore-DAs5vFz2.js', null, { 'sec-fetch-dest': 'script' }), {}, mkSubUrl('/api/useStore-DAs5vFz2.js')) === null, 'the same chunk path with no Referer is NOT proxied (null, SPA fallback)');
  ok(await handleProxySubresource(mkSubReq('/api/useStore-DAs5vFz2.js', OWN, { 'sec-fetch-dest': 'script' }), {}, mkSubUrl('/api/useStore-DAs5vFz2.js')) === null, 'a Referer that is not a proxy URL is NOT proxied');
  ok(await handleProxySubresource(mkSubReq('/api/useStore-DAs5vFz2.js', 'https://evil.example/api/proxy?url=https://example.com/assets/index-B_uKpE9F.js', { 'sec-fetch-dest': 'script' }), {}, mkSubUrl('/api/useStore-DAs5vFz2.js')) === null, 'a proxy Referer from a foreign origin is NOT proxied');
  ok(await handleProxySubresource({ method: 'POST', headers: new Headers({ referer: ENTRY_REF }), url: 'https://ciago-os.anuj-7af.workers.dev/api/useStore-DAs5vFz2.js' }, {}, mkSubUrl('/api/useStore-DAs5vFz2.js')) === null, 'a non-GET subresource request is NOT proxied');
  /* (c) the SSRF protections still apply to the resolved upstream URL */
  r = await handleProxySubresource(mkSubReq('/api/x.js', 'https://ciago-os.anuj-7af.workers.dev/api/proxy?url=' + encodeURIComponent('http://127.0.0.1/assets/index.js'), { 'sec-fetch-dest': 'script' }), {}, mkSubUrl('/api/x.js'));
  ok(r !== null && r.status === 403 && (await r.text()).indexOf('private/loopback') !== -1, 'a proxy Referer pointing at a loopback upstream is refused with 403');
  r = await handleProxySubresource(mkSubReq('/api/x.js', 'https://ciago-os.anuj-7af.workers.dev/api/proxy?url=' + encodeURIComponent('http://169.254.169.254/latest/meta-data/'), { 'sec-fetch-dest': 'script' }), {}, mkSubUrl('/api/x.js'));
  ok(r !== null && r.status === 403, 'a proxy Referer pointing at the cloud metadata IP is refused with 403');
  /* (d2) the SSRF guards apply to absolute-path subresources too */
  r = await handleProxySubresource(mkSubReq('/assets/x.js', 'https://ciago-os.anuj-7af.workers.dev/api/proxy?url=' + encodeURIComponent('http://127.0.0.1/assets/index.js'), { 'sec-fetch-dest': 'script' }), {}, mkSubUrl('/assets/x.js'));
  ok(r !== null && r.status === 403 && (await r.text()).indexOf('private/loopback') !== -1, 'an absolute-path chunk with a loopback upstream Referer is refused with 403');
  /* the subresource path uses the script rate bucket */
  rateCalls.length = 0;
  await handleProxySubresource(mkSubReq('/api/useStore-DAs5vFz2.js', ENTRY_REF, { 'sec-fetch-dest': 'script' }), {}, mkSubUrl('/api/useStore-DAs5vFz2.js'));
  ok(rateCalls.length === 1 && rateCalls[0].route === 'apiproxy-js' && rateCalls[0].max === 240, 'a chunk import uses the apiproxy-js bucket at 240/min');

  /* ---------- iteration 3: a .js KV miss is a 404, not the SPA fallback ---------- */
  /* Eval the real default fetch handler (the KV-miss branch) with a mocked KV. */
  const fetchSrc = wk.slice(wk.indexOf('export default {')).replace('export default {', 'globalThis.__workerDefault = {');
  eval(fetchSrc);
  const mockEnv = { ASSETS: { get: async (key) => { if (key === 'js/app.js') return "console.log('app');"; if (key === 'assets/kv-chunk.js') return "export const kvChunk = 'from-kv';"; if (key === 'index.html') return '<!doctype html><html><head></head><body>SPA</body></html>'; return null; } } };
  const mkFetchReq = (path, referer) => { const h = new Headers(); if (referer) h.set('referer', referer); h.set('sec-fetch-dest', 'script'); return { method: 'GET', headers: h, url: 'https://ciago-os.anuj-7af.workers.dev' + path }; };
  r = await globalThis.__workerDefault.fetch(mkFetchReq('/api/useStore-DAs5vFz2.js', null), mockEnv, {});
  ok(r.status === 404, 'a .js path with no proxy Referer returns 404 (not the SPA fallback)');
  ok((r.headers.get('content-type') || '').indexOf('text/html') === -1, 'the 404 is not HTML');
  ok((await r.text()).indexOf('SPA') === -1, 'the 404 body is not the SPA fallback page');
  r = await globalThis.__workerDefault.fetch(mkFetchReq('/api/chunk.mjs', null), mockEnv, {});
  ok(r.status === 404, 'a .mjs path with no proxy Referer returns 404 too');
  r = await globalThis.__workerDefault.fetch(mkFetchReq('/api/useStore-DAs5vFz2.js', ENTRY_REF), mockEnv, {});
  ok(r.status === 200 && (await r.text()).indexOf('useStore') !== -1, 'the same .js path WITH a proxy Referer still proxies the real chunk (Referer fallback kept)');
  r = await globalThis.__workerDefault.fetch(mkFetchReq('/some-page', null), mockEnv, {});
  ok(r.status === 200 && (await r.text()).indexOf('SPA') !== -1, 'a non-.js path still gets the SPA fallback');
  r = await globalThis.__workerDefault.fetch(mkFetchReq('/js/app.js', null), mockEnv, {});
  ok(r.status === 200 && (await r.text()).indexOf("console.log('app')") !== -1, 'a real KV asset (/js/app.js) still serves from KV');

  /* ---------- iteration 5: absolute-path manifest chunks via the KV-miss branch ---------- */
  const PAGE_REF = 'https://ciago-os.anuj-7af.workers.dev/api/proxy?url=' + encodeURIComponent('https://example.com/');
  /* (a) a manifest chunk at an absolute /assets/ path with a full proxy Referer (the page URL, root) returns real JS with ACAO * */
  r = await globalThis.__workerDefault.fetch(mkFetchReq('/assets/routes-DsahHUTw.js', PAGE_REF), mockEnv, {});
  ok(r.status === 200 && (r.headers.get('content-type') || '').indexOf('javascript') !== -1, 'a manifest chunk /assets/routes-DsahHUTw.js with a full proxy Referer returns JavaScript');
  ok(r.headers.get('access-control-allow-origin') === '*', 'the manifest chunk carries Access-Control-Allow-Origin: *');
  ok((await r.text()).indexOf('routes') !== -1, 'the manifest chunk body is the real chunk, not HTML');
  r = await globalThis.__workerDefault.fetch(mkFetchReq('/assets/accordion-BCeHEaV_.js', PAGE_REF), mockEnv, {});
  ok(r.status === 200 && (await r.text()).indexOf('Accordion') !== -1, 'the accordion chunk loads as real JavaScript too');
  /* (b) the same path with an ORIGIN-ONLY Referer still 404s — that is the
     Referer the real browser sends under strict-origin-when-cross-origin
     from an opaque-origin iframe, and it carries no upstream information,
     so it cannot be resolved. The iteration-5 Referrer-Policy header is
     what makes the browser send the full proxy Referer instead. */
  r = await globalThis.__workerDefault.fetch(mkFetchReq('/assets/routes-DsahHUTw.js', OWN), mockEnv, {});
  ok(r.status === 404, 'the same chunk with an origin-only Referer still 404s (no upstream information in the Referer)');
  /* (c) a real KV asset under /assets/ still wins over the proxy */
  r = await globalThis.__workerDefault.fetch(mkFetchReq('/assets/kv-chunk.js', PAGE_REF), mockEnv, {});
  ok(r.status === 200 && (await r.text()).indexOf('from-kv') !== -1, 'a real KV asset under /assets/ serves from KV even with a proxy Referer');

  /* ---------- iteration 4: /api/os/proxy-log error-beacon diagnostics ---------- */
  /* handleProxyLog is eval'd by the same worker slice as handleApiProxy
     (it sits between handleProxySubresource and handleApiOs). */
  const kvStore = new Map();
  const logEnv = { ASSETS: { get: async (k) => (kvStore.has(k) ? kvStore.get(k) : null), put: async (k, v) => { kvStore.set(k, v); }, list: async (opts) => { const prefix = (opts && opts.prefix) || ''; const keys = [...kvStore.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })); return { keys, list_complete: true }; }, delete: async (k) => { kvStore.delete(k); } } };
  const mkLogReq = (method, body, referer) => {
    const h = new Headers();
    if (referer) h.set('referer', referer);
    return { method, headers: h, url: 'https://ciago-os.anuj-7af.workers.dev/api/os/proxy-log', text: async () => body };
  };
  const mkLogUrl = () => new URL('https://ciago-os.anuj-7af.workers.dev/api/os/proxy-log');
  /* (a) POST with NO Referer stores an entry (the beacon is ungated — it
     comes from an opaque-origin iframe); GET with the site Referer reads it */
  r = await handleProxyLog(mkLogReq('POST', JSON.stringify({ m: 'boom: test error @ https://example.com/assets/index.js:42:7' }), null), logEnv, mkLogUrl());
  ok(r.status === 200 && (await r.json()).ok === true, 'POST /api/os/proxy-log with no Referer stores the error and returns {ok:true}');
  ok(r.headers.get('access-control-allow-origin') === '*', 'the POST response carries Access-Control-Allow-Origin: *');
  ok(r.headers.get('cache-control') === 'no-store', 'the POST response is no-store');
  r = await handleProxyLog(mkLogReq('GET', null, OWN), logEnv, mkLogUrl());
  ok(r.status === 200, 'GET /api/os/proxy-log with the site Referer returns 200');
  let logArr = await r.json();
  ok(Array.isArray(logArr) && logArr.length === 1 && logArr[0].m.indexOf('boom: test error') === 0 && typeof logArr[0].t === 'string', 'the GET returns the stored entry with its message and ISO timestamp');
  /* (b) iteration 12: each write is its own plog: key, so nothing is
     lost to a concurrent read-modify-write; GET returns the latest 50 */
  for (let i = 2; i <= 55; i++) {
    await handleProxyLog(mkLogReq('POST', JSON.stringify({ m: 'err ' + i }), null), logEnv, mkLogUrl());
  }
  r = await handleProxyLog(mkLogReq('GET', null, OWN), logEnv, mkLogUrl());
  logArr = await r.json();
  ok(logArr.length === 50, 'after 55 posts the log holds the latest 50 entries');
  ok(logArr[0].m === 'err 6' && logArr[49].m === 'err 55', 'the oldest entries are dropped (newest last: err 6 .. err 55)');
  ok(logArr.every((e) => typeof e.t === 'string' && typeof e.seq === 'number'), 'every entry carries an ISO timestamp and a sequence number (same-millisecond ordering)');
  ok([...kvStore.keys()].every((k) => k.startsWith('plog:')), 'every stored entry lives under its own plog: key (no single shared array key)');
  /* (c) GET without a Referer is refused */
  r = await handleProxyLog(mkLogReq('GET', null, null), logEnv, mkLogUrl());
  ok(r.status === 403, 'GET /api/os/proxy-log without a Referer is refused with 403');
  /* (d) a bad body is a 400, not a stored entry */
  r = await handleProxyLog(mkLogReq('POST', 'not json', null), logEnv, mkLogUrl());
  ok(r.status === 400, 'a POST with an unparsable body returns 400');
  r = await handleProxyLog(mkLogReq('POST', JSON.stringify({ m: 42 }), null), logEnv, mkLogUrl());
  ok(r.status === 400, 'a POST with a non-string m returns 400');
  /* (e) the served shim contains the beacon listeners */
  r = await handleApiProxy(mkReq('https://example.com/', OWN), {}, mkUrl('https://example.com/'));
  body = await r.text();
  ok(body.indexOf("window.addEventListener('error'") !== -1, 'the served shim installs a window error listener');
  ok(body.indexOf('}},true)') !== -1, 'the served error listener uses the capture phase (catches resource-load failures too)');
  ok(body.indexOf("window.addEventListener('unhandledrejection'") !== -1, 'the served shim installs an unhandledrejection listener');
  ok(body.indexOf("navigator.sendBeacon(_lu,_b)") !== -1, 'the served shim beacons via the derived absolute log URL (a bare relative URL would resolve against <base> and be sent to the upstream)');
  ok(body.indexOf("window.location.origin") === -1, 'the served shim never reads location.origin (it is "null" in the opaque-origin iframe)');
  ok(body.indexOf('resource failed: ') !== -1, 'the served shim reports failed resource elements (tag + src/href)');
  /* (e2) iteration 11: the shim re-fetches a failed resource and beacons its
     HTTP status — the error event carries no status, so without this the log
     can only name the failed URL. */
  ok(body.indexOf('resource status: ') !== -1, 'the served shim beacons resource status: <url> -> <status> for a failed resource');
  ok(body.indexOf("fetch(_fu,{cache:'no-store'})") !== -1, 'the status re-fetch uses cache:no-store (it measures the live path, not a cache)');
  ok(body.indexOf("String(_tx||'').slice(0,200)") !== -1, 'a non-200 status beacon carries the first 200 chars of the body');
  ok(body.indexOf('fetch failed: ') !== -1, 'a rejected re-fetch is beaconed too (a worker error response carries no ACAO, so CORS rejects the read)');
  ok(body.indexOf('shim-loaded: ') !== -1 && body.indexOf('page-loaded') !== -1, 'the served shim beacons the iteration-6 heartbeat (shim-loaded + page-loaded)');
  ok(body.indexOf('keepalive:true') !== -1, 'the served shim falls back to fetch keepalive when sendBeacon is unavailable');
  /* (f) iteration 5: the shim wraps console.error/console.warn functionally —
     run the REAL shim in a vm with mocked window/document/navigator/console */
  const shimSrc = wk.slice(wk.indexOf('const PROXY_SHIM = `') + 'const PROXY_SHIM = `'.length, wk.indexOf('`;', wk.indexOf('const PROXY_SHIM = `')));
  const shimJs = shimSrc.replace(/^<script>/, '').replace(/<\/script>$/, '');
  const beacons = [];
  const origErrCalls = [];
  const origWarnCalls = [];
  const sandbox = {
    window: { addEventListener() {} },
    document: {},
    navigator: { sendBeacon(url, b) { beacons.push({ url, body: String(b) }); return true; } },
    console: { error(...a) { origErrCalls.push(a); }, warn(...a) { origWarnCalls.push(a); }, log() {}, info() {}, debug() {} },
  };
  vm.createContext(sandbox);
  vm.runInContext(shimJs, sandbox);
  ok(beacons.length === 1 && beacons[0].url === '/api/os/proxy-log' && beacons[0].body.indexOf('shim-loaded: ') !== -1, 'the shim beacons shim-loaded on execution (heartbeat — proves the shim ran and the beacon works)');
  sandbox.console.error('boom', new Error('kaput'), { x: 1 });
  ok(beacons.length === 2 && beacons[1].url === '/api/os/proxy-log', 'calling console.error beacons to /api/os/proxy-log');
  ok(beacons[1].body.indexOf('console.error: boom') !== -1 && beacons[1].body.indexOf('kaput') !== -1, 'the beaconed console.error message carries the args (string + Error message)');
  ok(origErrCalls.length === 1 && origErrCalls[0][0] === 'boom', 'the original console.error is still called with the same args');
  sandbox.console.warn('heads up', 42);
  ok(beacons.length === 3 && beacons[2].body.indexOf('console.warn: heads up 42') !== -1, 'calling console.warn beacons with a console.warn: prefix');
  ok(origWarnCalls.length === 1, 'the original console.warn is still called');
  sandbox.console.log('noisy');
  ok(beacons.length === 3, 'console.log is NOT beaconed');

  /* (g) iteration 6: the heartbeat functionally — shim-loaded carries the page
     URL (truncated), page-loaded fires on the load event (or immediately when
     readyState is already complete), and the fetch keepalive fallback fires
     when sendBeacon is undefined or returns false */
  function runShim(opts) {
    const beacons = [];
    const fetchCalls = [];
    const listeners = [];
    const sandbox2 = {
      window: {
        location: opts.location,
        addEventListener(type, fn) { listeners.push({ type, fn }); },
      },
      document: { readyState: opts.readyState, baseURI: opts.baseURI || 'https://ciago-os.anuj-7af.workers.dev/' },
      navigator: opts.sendBeacon === undefined
        ? {}
        : { sendBeacon(url, b) { beacons.push({ url, body: String(b) }); return opts.sendBeacon; } },
      fetch(url, init) { fetchCalls.push({ url, init }); },
      console: { error() {}, warn() {}, log() {}, info() {}, debug() {} },
    };
    vm.createContext(sandbox2);
    vm.runInContext(shimJs, sandbox2);
    return { beacons, fetchCalls, listeners };
  }
  const longUrl = 'https://ciago-os.anuj-7af.workers.dev/api/proxy?url=https%3A%2F%2Fciagotech.com%2F' + 'x'.repeat(250);
  let hb = runShim({ location: { href: longUrl }, readyState: 'loading', sendBeacon: true });
  ok(hb.beacons.length === 1 && hb.beacons[0].body.indexOf('shim-loaded: ') !== -1, 'with readyState loading, shim-loaded is the only beacon on execution');
  ok(hb.beacons[0].url === 'https://ciago-os.anuj-7af.workers.dev/api/os/proxy-log', 'the heartbeat beacons to the worker origin parsed from the document URL (not a bare relative URL)');
  ok(hb.beacons[0].body.indexOf(longUrl.slice(0, 200)) !== -1 && hb.beacons[0].body.indexOf(longUrl) === -1, 'the shim-loaded beacon carries the page URL truncated to 200 chars');
  ok(hb.beacons[0].body.indexOf('page-loaded') === -1, 'page-loaded has not fired yet while the page is still loading');
  const loadListener = hb.listeners.filter((l) => l.type === 'load');
  ok(loadListener.length === 1, 'the shim registers a window load listener while the page is still loading');
  loadListener[0].fn();
  ok(hb.beacons.length === 2 && hb.beacons[1].body.indexOf('page-loaded') !== -1, 'firing the load event beacons page-loaded');
  ok(hb.fetchCalls.length === 0, 'no fetch fallback is used while sendBeacon succeeds');
  hb = runShim({ location: { href: 'https://ciagotech.com/' }, readyState: 'complete', sendBeacon: true });
  ok(hb.beacons.length === 2 && hb.beacons[0].body.indexOf('shim-loaded: https://ciagotech.com/') !== -1 && hb.beacons[1].body.indexOf('page-loaded') !== -1, 'with readyState complete, page-loaded beacons immediately after shim-loaded');
  ok(hb.listeners.filter((l) => l.type === 'load').length === 0, 'with readyState complete no load listener is registered (it already fired)');
  hb = runShim({ location: { href: 'https://ciagotech.com/' }, readyState: 'loading', sendBeacon: undefined });
  ok(hb.beacons.length === 0 && hb.fetchCalls.length === 1, 'with sendBeacon undefined the heartbeat goes out via the fetch fallback');
  ok(hb.fetchCalls[0].url === 'https://ciagotech.com/api/os/proxy-log' && hb.fetchCalls[0].init.method === 'POST' && hb.fetchCalls[0].init.keepalive === true, 'the fallback POSTs to the origin parsed from the document URL with keepalive');
  ok(JSON.parse(hb.fetchCalls[0].init.body).entries[0].m.indexOf('shim-loaded: https://ciagotech.com/') !== -1, 'the fallback body carries the same shim-loaded message (batched: entries[0].m)');
  hb = runShim({ location: { href: 'https://ciagotech.com/' }, readyState: 'loading', sendBeacon: false });
  ok(hb.fetchCalls.length === 1 && JSON.parse(hb.fetchCalls[0].init.body).entries[0].m.indexOf('shim-loaded: ') !== -1, 'when sendBeacon returns false the heartbeat also falls back to fetch (the mock records the failed sendBeacon attempt, so only the fallback delivery is asserted)');

  /* (h) iteration 7: the beacon URL is derived from window.location.href, so
     it targets the DOCUMENT origin even though the injected <base> points at
     the upstream — and even though location.origin is the string "null" in
     the opaque-origin sandboxed iframe (so origin + path would rebuild a
     relative URL and the beacon would again be lost against <base>) */
  hb = runShim({ location: { origin: 'null', href: 'https://ciago-os.anuj-7af.workers.dev/api/proxy?url=https%3A%2F%2Fciagotech.com%2F' }, baseURI: 'https://ciagotech.com/', readyState: 'loading', sendBeacon: true });
  ok(hb.beacons.length === 1 && hb.beacons[0].url === 'https://ciago-os.anuj-7af.workers.dev/api/os/proxy-log', 'with location.origin "null" (opaque iframe) and a <base> at ciagotech.com, the beacon still targets the worker origin parsed from the document URL');
  ok(hb.beacons[0].url.indexOf('ciagotech.com') === -1 && hb.beacons[0].url.indexOf('null/') === -1, 'the beacon URL is neither the base origin nor a "null" origin');
  hb = runShim({ location: { origin: 'null', href: 'https://ciago-os.anuj-7af.workers.dev/api/proxy?url=https%3A%2F%2Fciagotech.com%2F' }, baseURI: 'https://ciagotech.com/', readyState: 'loading', sendBeacon: undefined });
  ok(hb.fetchCalls.length === 1 && hb.fetchCalls[0].url === 'https://ciago-os.anuj-7af.workers.dev/api/os/proxy-log', 'the fetch fallback uses the same derived absolute URL');
  hb = runShim({ location: { origin: 'https://anujtiwari-sre.github.io', href: 'https://anujtiwari-sre.github.io/api/proxy?url=https%3A%2F%2Fexample.com%2F' }, readyState: 'loading', sendBeacon: true });
  ok(hb.beacons.length === 1 && hb.beacons[0].url === 'https://anujtiwari-sre.github.io/api/os/proxy-log', 'on the Pages preview origin the beacon targets the Pages origin (no hardcoded worker origin)');
  hb = runShim({ location: undefined, readyState: 'loading', sendBeacon: true });
  ok(hb.beacons.length === 1 && hb.beacons[0].url === '/api/os/proxy-log', 'with no window.location the beacon falls back to the relative URL');
  hb = runShim({ location: { href: 'about:blank' }, readyState: 'loading', sendBeacon: true });
  ok(hb.beacons.length === 1 && hb.beacons[0].url === '/api/os/proxy-log', 'with an unparseable href (no ://) the beacon falls back to the relative URL');

  /* (i) iteration 11: the status diagnostic functionally — fire a fake
     resource error on a <link> in the vm and assert the shim (1) still
     beacons resource failed, (2) re-fetches the failed URL with
     cache:no-store, and (3) beacons the HTTP status from the re-fetch. */
  const stBeacons = [];
  const stFetchCalls = [];
  const stListeners = [];
  const sandbox3 = {
    window: {
      location: { href: 'https://ciago-os.anuj-7af.workers.dev/api/proxy?url=https%3A%2F%2Fexample.com%2F' },
      addEventListener(type, fn, cap) { stListeners.push({ type, fn, cap }); },
    },
    document: { readyState: 'loading', baseURI: 'https://ciago-os.anuj-7af.workers.dev/' },
    navigator: { sendBeacon(url, b) { stBeacons.push({ url, body: String(b) }); return true; } },
    fetch(url, init) {
      stFetchCalls.push({ url, init });
      return Promise.resolve({ status: 429, statusText: 'Too Many Requests', text: async () => '{"error":"rate limited — try again in a minute"}' });
    },
    console: { error() {}, warn() {}, log() {}, info() {}, debug() {} },
  };
  vm.createContext(sandbox3);
  vm.runInContext(shimJs, sandbox3);
  stBeacons.length = 0; // drop the shim-loaded heartbeat; only the error path is asserted
  const errListeners = stListeners.filter((l) => l.type === 'error');
  ok(errListeners.length === 1 && errListeners[0].cap === true, 'the shim registers exactly one capture-phase error listener');
  errListeners[0].fn({ target: { tagName: 'LINK', href: 'https://ciago-os.anuj-7af.workers.dev/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Faccordion.js' } });
  ok(stBeacons.length === 1 && stBeacons[0].body.indexOf('resource failed: link https://ciago-os.anuj-7af.workers.dev/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Faccordion.js') !== -1, 'a failed link still beacons resource failed: link <url>');
  ok(stFetchCalls.length === 1 && stFetchCalls[0].url === 'https://ciago-os.anuj-7af.workers.dev/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Faccordion.js' && stFetchCalls[0].init.cache === 'no-store', 'the shim re-fetches the failed URL with cache:no-store');
  await new Promise((r) => setTimeout(r, 25));
  ok(stBeacons.length === 2 && stBeacons[1].body.indexOf('resource status: https://ciago-os.anuj-7af.workers.dev/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Faccordion.js -> 429 Too Many Requests') !== -1, 'the re-fetch beacons the HTTP status (429 here)');
  ok(stBeacons[1].body.indexOf('rate limited') !== -1, 'a non-200 status beacon carries the first 200 chars of the body');
  /* a rejected re-fetch (e.g. a worker error response with no ACAO, so CORS
     rejects the read) is beaconed as fetch failed, not swallowed */
  const stBeacons2 = [];
  const stListeners2 = [];
  const sandbox4 = {
    window: {
      location: { href: 'https://ciago-os.anuj-7af.workers.dev/api/proxy?url=https%3A%2F%2Fexample.com%2F' },
      addEventListener(type, fn, cap) { stListeners2.push({ type, fn, cap }); },
    },
    document: { readyState: 'loading', baseURI: 'https://ciago-os.anuj-7af.workers.dev/' },
    navigator: { sendBeacon(url, b) { stBeacons2.push({ url, body: String(b) }); return true; } },
    fetch() { return Promise.reject(new TypeError('Failed to fetch')); },
    console: { error() {}, warn() {}, log() {}, info() {}, debug() {} },
  };
  vm.createContext(sandbox4);
  vm.runInContext(shimJs, sandbox4);
  stBeacons2.length = 0;
  stListeners2.filter((l) => l.type === 'error')[0].fn({ target: { tagName: 'SCRIPT', src: 'https://ciago-os.anuj-7af.workers.dev/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Findex.js' } });
  await new Promise((r) => setTimeout(r, 25));
  ok(stBeacons2.length === 2 && stBeacons2[1].body.indexOf('resource status: https://ciago-os.anuj-7af.workers.dev/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Findex.js -> fetch failed: Failed to fetch') !== -1, 'a rejected re-fetch beacons resource status: <url> -> fetch failed: <reason>');

  /* ---------- /api/proxy: non-HTML, non-JS still 415s ---------- */
  r = await handleApiProxy(mkReq('https://example.com/doc.pdf', OWN), {}, mkUrl('https://example.com/doc.pdf'));
  ok(r.status === 415, 'a PDF upstream still returns 415');
  body = await r.text();
  ok(body.indexOf('<!doctype html>') === 0 && /only text\/html and JavaScript are proxied/.test(body), 'the 415 is an HTML error page naming the two proxied types');

  /* ================= iteration 12: batched log, _pt token, DoH dedupe,
     extension classification, history shim, server-side proxy-err log,
     generalized subresource, $tsr rewrite ================= */
  /* (a) batched POST {entries:[...]} stores every entry; a single {m}
     still works (old clients / direct posts). Uses its own KV so the
     earlier 55-entry log is untouched. */
  const kvStore12 = new Map();
  const logEnv12 = { ASSETS: { get: async (k) => (kvStore12.has(k) ? kvStore12.get(k) : null), put: async (k, v) => { kvStore12.set(k, v); }, list: async (opts) => { const prefix = (opts && opts.prefix) || ''; const keys = [...kvStore12.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })); return { keys, list_complete: true }; }, delete: async (k) => { kvStore12.delete(k); } } };
  const nowIso = () => new Date().toISOString();
  const plogKeys = () => [...kvStore12.keys()].filter((k) => k.startsWith('plog:'));
  r = await handleProxyLog(mkLogReq('POST', JSON.stringify({ entries: [{ t: nowIso(), m: 'batch one' }, { t: nowIso(), m: 'batch two' }, { t: nowIso(), m: 'batch three' }] }), null), logEnv12, mkLogUrl());
  ok(r.status === 200 && (await r.json()).stored === 3, 'a batched POST {entries:[...]} stores all 3 entries and reports stored:3');
  ok(plogKeys().length === 1, 'the 3-entry batch wrote exactly ONE plog: key (one key per batch, not one per entry)');
  ok(Array.isArray(JSON.parse(kvStore12.get(plogKeys()[0]))) && JSON.parse(kvStore12.get(plogKeys()[0])).length === 3, 'the batch key value is the JSON array of the 3 entries');
  r = await handleProxyLog(mkLogReq('GET', null, OWN), logEnv12, mkLogUrl());
  let log12 = await r.json();
  ok(log12.length === 3 && log12[0].m === 'batch one' && log12[2].m === 'batch three', 'the batched entries are readable via GET, in order');
  r = await handleProxyLog(mkLogReq('POST', JSON.stringify({ m: 'single still works' }), null), logEnv12, mkLogUrl());
  ok(r.status === 200 && (await r.json()).stored === 1, 'a single {m} POST still stores (backward compatible)');
  /* (b) GET ?clear=1 deletes the whole prefix */
  r = await handleProxyLog(mkLogReq('GET', null, OWN), logEnv12, new URL('https://ciago-os.anuj-7af.workers.dev/api/os/proxy-log?clear=1'));
  ok(r.status === 200 && (await r.json()).cleared === true, 'GET ?clear=1 reports cleared:true');
  r = await handleProxyLog(mkLogReq('GET', null, OWN), logEnv12, mkLogUrl());
  ok((await r.json()).length === 0, 'the log is empty after clear');
  /* (c) the _pt token: mint, validate, gate */
  const pt = await proxyToken({}, 'https://example.com');
  ok(typeof pt === 'string' && pt.split('.').length === 2 && pt.split('.')[0].length > 0, 'proxyToken mints an exp.hmac token for the origin');
  const ptUrl = (target, token) => 'https://ciago-os.anuj-7af.workers.dev/api/proxy?url=' + encodeURIComponent(target) + (token ? '&_pt=' + encodeURIComponent(token) : '');
  const mkPtReq = (target, token) => ({ method: 'GET', headers: new Headers(), url: ptUrl(target, token) });
  ok(await proxyTokenValid({}, new URL(ptUrl('https://example.com/', pt))), 'a minted token validates for its own origin');
  ok(!(await proxyTokenValid({}, new URL(ptUrl('https://example.com/', pt + 'x')))), 'a tampered token does not validate');
  ok(!(await proxyTokenValid({}, new URL(ptUrl('https://other.example/', pt)))), 'a token minted for one origin does not validate for another origin');
  const expiredPt = (Math.floor(Date.now() / 1000) - 10) + '.' + pt.split('.')[1];
  ok(!(await proxyTokenValid({}, new URL(ptUrl('https://example.com/', expiredPt)))), 'an expired token does not validate');
  r = await handleApiProxy(mkPtReq('https://example.com/', pt), {}, new URL(ptUrl('https://example.com/', pt)));
  ok(r.status === 200, 'a request with a valid _pt and NO Referer passes the gate (200)');
  r = await handleApiProxy(mkPtReq('https://example.com/', '1.deadbeef'), {}, new URL(ptUrl('https://example.com/', '1.deadbeef')));
  ok(r.status === 403, 'a request with a bad _pt and no Referer is refused with 403');
  /* (d) DoH dedupe + cache: 5 concurrent calls to the same host perform
     1 underlying resolvePublic; a 6th sequential call is a cache hit. */
  const origResolvePublic = resolvePublic;
  let dohCalls = 0;
  resolvePublic = async (host) => { dohCalls++; await new Promise((res) => setTimeout(res, 20)); return origResolvePublic(host); };
  globalThis.__ciago_doh.cache.clear();
  globalThis.__ciago_doh.inflight.clear();
  const burstReqs = ['https://example.com/', 'https://example.com/assets/chunk-1.js', 'https://example.com/assets/classic.js', 'https://example.com/assets/useStore-DAs5vFz2.js', 'https://example.com/assets/about-D-Tq3Hqx.js'].map((t) => handleApiProxy(mkReq(t, OWN, { 'sec-fetch-dest': 'script' }), {}, mkUrl(t)));
  const burstRes = await Promise.all(burstReqs);
  ok(burstRes.every((x) => x.status === 200), '5 concurrent proxy calls to the same host all return 200');
  ok(dohCalls === 1, 'the 5 concurrent calls performed exactly 1 underlying resolvePublic (in-flight dedupe)');
  await handleApiProxy(mkReq('https://example.com/assets/nested-D123.js', OWN, { 'sec-fetch-dest': 'script' }), {}, mkUrl('https://example.com/assets/nested-D123.js'));
  ok(dohCalls === 1, 'a 6th sequential call is a cache hit (still 1 underlying resolvePublic)');
  resolvePublic = origResolvePublic;
  /* (e) extension classification: a .js/.css URL with NO Sec-Fetch-Dest
     still uses the script bucket; a document URL keeps the document bucket. */
  rateCalls.length = 0;
  await handleApiProxy(mkReq('https://example.com/assets/chunk-1.js', OWN), {}, mkUrl('https://example.com/assets/chunk-1.js'));
  ok(rateCalls.length === 1 && rateCalls[0].route === 'apiproxy-js' && rateCalls[0].max === 240, 'a .js URL with NO Sec-Fetch-Dest still uses the apiproxy-js bucket (extension classification)');
  rateCalls.length = 0;
  await handleApiProxy(mkReq('https://example.com/assets/styles.css', OWN), {}, mkUrl('https://example.com/assets/styles.css'));
  ok(rateCalls.length === 1 && rateCalls[0].route === 'apiproxy-js' && rateCalls[0].max === 240, 'a .css URL with no Sec-Fetch-Dest uses the apiproxy-js bucket too');
  rateCalls.length = 0;
  await handleApiProxy(mkReq('https://example.com/', OWN), {}, mkUrl('https://example.com/'));
  ok(rateCalls.length === 1 && rateCalls[0].route === 'apiproxy' && rateCalls[0].max === 10, 'a document URL (no extension, no header) keeps the apiproxy bucket at 10/min');
  /* (f) the $tsr manifest is rewritten to absolute signed proxy URLs */
  r = await handleApiProxy(mkReq('https://example.com/', OWN), {}, mkUrl('https://example.com/'));
  const tsrBody = await r.text();
  ok(tsrBody.indexOf('"/assets/index-B_uKpE9F.js"') === -1, 'the $tsr manifest asset string "/assets/index-B_uKpE9F.js" is rewritten (not left raw)');
  ok(tsrBody.indexOf('/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Findex-B_uKpE9F.js&_pt=') !== -1, 'the $tsr manifest asset is rewritten to an absolute signed proxy URL');
  ok(tsrBody.indexOf('/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2FuseStore-DAs5vFz2.js&_pt=') !== -1, 'the $tsr manifest second asset is rewritten too');
  ok(tsrBody.indexOf('href="/assets/styles.css"') !== -1, 'the stylesheet link is still NOT rewritten (only .js manifest assets are)');
  /* (f2) iteration 13: the $tsr rewrite must NOT HTML-escape the script.
     The live page broke because text.replace(rw2, {html:false}) turned
     the script's && into &amp;&amp; (and => into =&gt;) — invalid JS, a
     SyntaxError at the first &, and a blank white frame. The mock now
     faithfully escapes on {html:false}, so this fails on the old code. */
  const tsrMatch = tsrBody.match(/<script class="\$tsr">([\s\S]*?)<\/script>/i);
  ok(tsrMatch !== null, 'the proxied page still has a <script class="$tsr"> block');
  const tsrOut = tsrMatch[1];
  ok(tsrOut.indexOf('this.hydrated&&this.streamEnded') !== -1, 'the $tsr script keeps its raw && operators (not &amp;&amp;)');
  ok(tsrOut.indexOf('&amp;') === -1 && tsrOut.indexOf('&lt;') === -1 && tsrOut.indexOf('&gt;') === -1 && tsrOut.indexOf('&quot;') === -1, 'no HTML entities (&amp;/&lt;/&gt;/&quot;) survive inside the $tsr script');
  const tsrTmp = path.join(os.tmpdir(), 'ciago-tsr-' + Date.now() + '.js');
  fs.writeFileSync(tsrTmp, tsrOut);
  let tsrParseOk = true;
  try { execFileSync(process.execPath, ['--check', tsrTmp], { stdio: 'pipe' }); } catch (e) { tsrParseOk = false; }
  ok(tsrParseOk, 'the rewritten $tsr script parses as JS (node --check)');
  try { fs.unlinkSync(tsrTmp); } catch (e) {}
  /* (g) the history shim: served + functional (a throwing pushState is swallowed) */
  ok(tsrBody.indexOf('history.pushState=function') !== -1 && tsrBody.indexOf('history.replaceState=function') !== -1, 'the served shim wraps history.pushState/replaceState (TanStack createBrowserHistory no-throw)');
  const histBeacons = [];
  const histSandbox = {
    URL, /* the shim builds __PROXY_LOC__ with new URL() — a real browser has it; the vm context does not unless it is provided */
    window: { addEventListener() {}, location: { href: 'https://ciago-os.anuj-7af.workers.dev/api/proxy?url=https%3A%2F%2Fexample.com%2F' } },
    document: { readyState: 'loading' },
    navigator: { sendBeacon(url, b) { histBeacons.push({ url, body: String(b) }); return true; } },
    console: { error() {}, warn() {}, log() {}, info() {}, debug() {} },
    history: { pushState() { throw new Error('SecurityError'); }, replaceState() { throw new Error('SecurityError'); } },
  };
  vm.createContext(histSandbox);
  let histThrew = false;
  try { vm.runInContext(shimJs, histSandbox); } catch (e) { histThrew = true; }
  ok(!histThrew, 'the shim does not throw when history.pushState throws (opaque origin)');
  ok(histBeacons.length >= 1 && histBeacons[0].body.indexOf('shim-loaded: ') !== -1, 'the shim still beacons shim-loaded after wrapping a throwing history');
  /* ---------- iteration 14: virtual location (__PROXY_LOC__) ----------
     The proxied page location is /api/proxy?url=..., so TanStack Router
     matched only the root route and hydration did c[1] on a 1-entry branch
     -> "Invariant failed". The shim publishes the upstream URL as
     window.__PROXY_LOC__ and rewriteJsImports virtualizes location reads.
     (No history-state round-trip check here: Step 1 proved the cause is
     the location pathname, not history.state, so no in-memory state stack
     was added.) These initial-field checks run BEFORE the pushState('/x')
     probe below, which itself updates the virtual location. */
  const vloc = histSandbox.window.__PROXY_LOC__;
  ok(vloc && vloc.href === 'https://example.com/', 'the shim builds window.__PROXY_LOC__ from the proxy URL ?url= param (href is the upstream URL)');
  ok(vloc && vloc.pathname === '/' && vloc.search === '' && vloc.hash === '', 'the virtual location carries the upstream pathname/search/hash');
  ok(vloc && vloc.origin === 'https://example.com' && vloc.protocol === 'https:' && vloc.host === 'example.com' && vloc.hostname === 'example.com' && vloc.port === '', 'the virtual location carries the upstream origin/protocol/host/hostname/port');
  ok(vloc && typeof vloc.toString === 'function' && vloc.toString() === 'https://example.com/', 'the virtual location stringifies to its href');
  ok(typeof histSandbox.window.__PROXY_LOC_UPDATE__ === 'function', 'the shim publishes __PROXY_LOC_UPDATE__ for pushState/replaceState');
  let pushThrew = false;
  try { histSandbox.history.pushState({}, '', '/x'); } catch (e) { pushThrew = true; }
  ok(!pushThrew, 'the wrapped history.pushState swallows the SecurityError (no-throw)');
  ok(histSandbox.window.__PROXY_LOC__.pathname === '/x', 'even the no-throw probe pushState updated the virtual location pathname to /x');
  histSandbox.history.pushState({}, '', '/product/elitesand?x=1#top');
  ok(histSandbox.window.__PROXY_LOC__.pathname === '/product/elitesand', 'a pushState updates the virtual location pathname');
  ok(histSandbox.window.__PROXY_LOC__.search === '?x=1' && histSandbox.window.__PROXY_LOC__.hash === '#top', 'a pushState updates the virtual location search and hash');
  ok(histSandbox.window.__PROXY_LOC__.href === 'https://example.com/product/elitesand?x=1#top', 'a pushState updates the virtual location href (resolved against the upstream origin)');
  histSandbox.history.replaceState({}, '', '/developers');
  ok(histSandbox.window.__PROXY_LOC__.pathname === '/developers', 'a replaceState updates the virtual location pathname too');
  /* The location rewrite, functionally: the router history factory read. */
  const beSrc = "c=e?.parseLocation??(()=>U(`${t.location.pathname}${t.location.search}${t.location.hash}`,t.history.state));";
  const beOut = rewriteJsImports(beSrc, entryBase);
  ok(beOut.indexOf('(window.__PROXY_LOC__||t.location).pathname') !== -1, 'rewriteJsImports virtualizes t.location.pathname (the createBrowserHistory read that saw /api/proxy)');
  ok(beOut.indexOf('(window.__PROXY_LOC__||t.location).search') !== -1, 'rewriteJsImports virtualizes t.location.search');
  ok(beOut.indexOf('(window.__PROXY_LOC__||t.location).hash') !== -1, 'rewriteJsImports virtualizes t.location.hash');
  ok(beOut.indexOf('t.location.pathname') === -1, 'no raw t.location.pathname survives the rewrite');
  const locAssign = rewriteJsImports("return i.replace?window.location.replace(t):window.location.href=t,Promise.resolve();", entryBase);
  ok(locAssign.indexOf('window.location.replace(t)') !== -1, 'a window.location.replace() navigation is NOT rewritten');
  ok(locAssign.indexOf('window.location.href=t') !== -1, 'a window.location.href assignment is NOT rewritten (navigation must move the real iframe)');
  const locMisc = rewriteJsImports("if(o)throw window.location.reload(),new Promise(()=>{});var x=t.contentWindow.location.href;var y=document.baseURI||window.location.href;", entryBase);
  ok(locMisc.indexOf('window.location.reload()') !== -1, 'a window.location.reload() call is NOT rewritten');
  ok(locMisc.indexOf('t.contentWindow.location.href') !== -1, 'an iframe contentWindow.location read is NOT rewritten (a member-expression object, not the page location)');
  ok(locMisc.indexOf('(window.__PROXY_LOC__||window.location).href') !== -1, 'a window.location.href read IS virtualized to the upstream URL');
  const locParse = path.join(os.tmpdir(), 'ciago-loc-iter14-' + process.pid + '.mjs');
  fs.writeFileSync(locParse, beOut);
  let locParseOk = true;
  try { execFileSync(process.execPath, ['--check', locParse], { stdio: 'pipe' }); } catch (e) { locParseOk = false; }
  fs.unlinkSync(locParse);
  ok(locParseOk, 'the location-rewritten history factory still parses as an ES module (node --check)');
  /* (h) server-side proxy-err logging: a Referer-gate 403 writes a plog:
     entry with tag proxy-err and reason referer-gate. */
  const errBefore = [...kvStore12.keys()].filter((k) => k.startsWith('plog:')).length;
  r = await handleApiProxy(mkReq('https://example.com/', null), logEnv12, mkUrl('https://example.com/'));
  ok(r.status === 403, 'a request with no Referer and no token is refused with 403');
  await new Promise((res) => setTimeout(res, 5));
  const errKeys = [...kvStore12.keys()].filter((k) => k.startsWith('plog:'));
  ok(errKeys.length === errBefore + 1, 'the 403 wrote exactly one plog: entry');
  let errEntry = null;
  for (const k of errKeys) { const v = JSON.parse(kvStore12.get(k)); const arr = Array.isArray(v) ? v : [v]; for (const e of arr) { if (e && e.tag === 'proxy-err') errEntry = e; } }
  ok(errEntry && errEntry.reason === 'referer-gate' && errEntry.status === 403 && typeof errEntry.url === 'string', 'the logged entry has tag proxy-err, reason referer-gate, status 403 and the target URL');
  /* (h2) logging fix 2026-12-07: a realistic burst — one page load with
     many failing resources — costs ONE KV key, not one per entry.
     The batch mixes 20 noisy "resource failed:" events (dropped), 20
     "resource status:" follow-ups, 5 repeats of one console error
     (deduped to 1), plus shim-loaded and page-loaded. Expected kept:
     20 status + 1 console error + 2 lifecycle = 23 entries, 1 key. */
  const burstEntries = [];
  for (let i = 0; i < 20; i++) burstEntries.push({ t: nowIso(), m: 'resource failed: link https://example.com/assets/chunk-' + i + '.js' });
  for (let i = 0; i < 20; i++) burstEntries.push({ t: nowIso(), m: 'resource status: https://example.com/assets/chunk-' + i + '.js -> 404 Not Found' });
  for (let i = 0; i < 5; i++) burstEntries.push({ t: nowIso(), m: 'burst console error: ChunkLoadError' });
  burstEntries.push({ t: nowIso(), m: 'shim-loaded: https://example.com/' });
  burstEntries.push({ t: nowIso(), m: 'page-loaded' });
  const burstBefore = plogKeys().length;
  r = await handleProxyLog(mkLogReq('POST', JSON.stringify({ entries: burstEntries }), null), logEnv12, mkLogUrl());
  const burstJson = await r.json();
  ok(r.status === 200 && burstJson.stored === 23, 'the 47-entry burst stores exactly 23 (20 status + 1 deduped console error + shim-loaded + page-loaded)');
  ok(burstJson.dropped === 24, 'the burst reports dropped:24 (20 resource-failed + 4 duplicate console errors)');
  ok(plogKeys().length === burstBefore + 1, 'the 47-entry burst wrote exactly ONE new plog: key');
  r = await handleProxyLog(mkLogReq('GET', null, OWN), logEnv12, mkLogUrl());
  const burstLog = await r.json();
  ok(!burstLog.some((e) => e.m.startsWith('resource failed: ')), 'no "resource failed:" entry survives in the log');
  ok(burstLog.filter((e) => e.m === 'burst console error: ChunkLoadError').length === 1, 'the repeated console error appears exactly once in the log');
  ok(burstLog.some((e) => e.m === 'shim-loaded: https://example.com/') && burstLog.some((e) => e.m === 'page-loaded'), 'shim-loaded and page-loaded survive the burst');
  /* (h3) plogDedupe window: the same message is kept, then dropped
     inside 60s, then kept again after the window passes. */
  const dedupeNow = Date.now();
  const dedupeKept1 = plogDedupe([{ t: nowIso(), m: 'dedupe probe A' }], dedupeNow);
  ok(dedupeKept1.length === 1, 'plogDedupe keeps a message the first time');
  const dedupeKept2 = plogDedupe([{ t: nowIso(), m: 'dedupe probe A' }], dedupeNow + 30000);
  ok(dedupeKept2.length === 0, 'plogDedupe drops the same message 30s later (inside the 60s window)');
  const dedupeKept3 = plogDedupe([{ t: nowIso(), m: 'dedupe probe A' }], dedupeNow + 61000);
  ok(dedupeKept3.length === 1, 'plogDedupe keeps the same message again 61s later (window expired — one sample per minute)');
  /* (h4) plogWriteBatch writes one key for N entries; plogWrite keeps
     the single-entry wrapper (used by the server-side proxy-err log). */
  const batchBefore = plogKeys().length;
  const batchOk = await plogWriteBatch(logEnv12, [{ t: nowIso(), m: 'writeBatch one' }, { t: nowIso(), m: 'writeBatch two' }]);
  ok(batchOk === true && plogKeys().length === batchBefore + 1, 'plogWriteBatch writes one key for two entries');
  const singleOk = await plogWrite(logEnv12, { t: nowIso(), m: 'writeBatch lone entry' });
  ok(singleOk === true && plogKeys().length === batchBefore + 2, 'plogWrite still writes a lone entry as its own key');
  const singleDup = await plogWrite(logEnv12, { t: nowIso(), m: 'writeBatch lone entry' });
  ok(singleDup === false && plogKeys().length === batchBefore + 2, 'plogWrite dedupes an identical lone entry repeated inside the window (no new key)');
  /* (h5) backward compat: a pre-batching single-object value is still
     read by GET (the 375 keys written before this deploy stay visible). */
  await logEnv12.ASSETS.put('plog:1700000000000:oldstyle', JSON.stringify({ t: nowIso(), m: 'legacy single-object entry', seq: 1 }));
  r = await handleProxyLog(mkLogReq('GET', null, OWN), logEnv12, mkLogUrl());
  const compatLog = await r.json();
  ok(compatLog.some((e) => e.m === 'legacy single-object entry'), 'a legacy single-object plog: value is still returned by GET');
  /* (i) generalized subresource: an /api/os/proxy Referer proxies too,
     and an /assets/* path resolves against the upstream origin. */
  const OS_REF = 'https://ciago-os.anuj-7af.workers.dev/api/os/proxy?url=' + encodeURIComponent('https://example.com/assets/index-B_uKpE9F.js');
  r = await handleProxySubresource(mkSubReq('/assets/routes-DsahHUTw.js', OS_REF, { 'sec-fetch-dest': 'script' }), {}, mkSubUrl('/assets/routes-DsahHUTw.js'));
  ok(r !== null && r.status === 200 && (await r.text()).indexOf('routes') !== -1, 'a manifest chunk with an /api/os/proxy Referer is proxied too (generalized subresource handler)');
  ok(proxyRefererUpstream(mkSubReq('/assets/x.js', OS_REF, {}), mkSubUrl('/assets/x.js')) !== null, 'proxyRefererUpstream accepts an /api/os/proxy Referer');

  /* ---------- browser: external-profile fast path ---------- */
  ok(browserExternalProfile('https://www.linkedin.com/in/anuj-kumar-tiwari-770a84238') === 'linkedin.com', 'www.linkedin.com matches linkedin.com');
  ok(browserExternalProfile('https://linkedin.com/in/anuj-kumar-tiwari-770a84238') === 'linkedin.com', 'linkedin.com matches');
  ok(browserExternalProfile('https://x.com/someone') === 'x.com', 'x.com matches');
  ok(browserExternalProfile('https://www.x.com/someone') === 'x.com', 'www.x.com matches');
  ok(browserExternalProfile('https://www.instagram.com/foo') === 'instagram.com', 'instagram.com matches');
  ok(browserExternalProfile('https://ciagotech.com/') === '', 'ciagotech.com does NOT match (it proxies normally)');
  ok(browserExternalProfile('https://example.com/') === '', 'a normal site does NOT match');
  ok(browserExternalProfile('https://notlinkedin.com/') === '', 'notlinkedin.com does NOT match (no substring match)');
  ok(browserExternalProfile('home') === '', 'the browser home page does NOT match');
  const liCard = browserExternalHTML('https://www.linkedin.com/in/anuj-kumar-tiwari-770a84238');
  ok(liCard.indexOf('External Profile') !== -1, 'the LinkedIn card is titled External Profile');
  ok(liCard.indexOf('Open in New Tab') !== -1, 'the LinkedIn card offers Open in New Tab');
  ok(liCard.indexOf('LI-profile-badge') === -1, 'the LinkedIn card has no badge div any more');
  ok(liCard.indexOf('br-profile') !== -1, 'the LinkedIn card has its own profile block');
  ok(liCard.indexOf('Anuj Kumar Tiwari') !== -1, 'the profile block names Anuj');
  ok(liCard.indexOf('assets/MyPic.jpeg') !== -1, 'the profile block uses Anuj\'s own photo');
  ok(liCard.indexOf('anuj-kumar-tiwari-770a84238') !== -1, 'the profile block links the real LinkedIn profile');
  ok(liCard.indexOf('/api/proxy') === -1, 'the LinkedIn card never mentions the proxy (no doomed round-trip)');
  const xCard = browserExternalHTML('https://x.com/someone');
  ok(xCard.indexOf('External Profile') !== -1 && xCard.indexOf('Open in New Tab') !== -1, 'the X card is an External Profile card with Open in New Tab');
  ok(xCard.indexOf('br-profile') === -1, 'the X card has no profile block');
  ok(browserExternalHTML('https://www.instagram.com/foo').indexOf('Instagram') !== -1, 'the Instagram card names Instagram');
  ok(js.indexOf('platform.linkedin.com/badges') === -1, 'no badge URL anywhere in js/app.js');
  ok(js.indexOf("if(browserExternalProfile(extReal)){ pane.innerHTML=browserExternalHTML(extReal); bindBrowserPane(win,pane); return; }") !== -1, 'browserFillPane renders the card before the HEAD check');
  ok(js.indexOf('sandbox="allow-scripts allow-forms allow-popups"') !== -1, 'the iframe sandbox is unchanged');
  ok(js.indexOf('allow-same-origin') === -1, 'allow-same-origin appears nowhere in js/app.js');

  console.log('---');
  console.log('All proxy-scripts runtime checks passed (' + pass + ' checks).');
})().catch((e) => {
  console.error('RUNTIME CHECK CRASHED:', e && e.stack || e);
  process.exitCode = 1;
});
