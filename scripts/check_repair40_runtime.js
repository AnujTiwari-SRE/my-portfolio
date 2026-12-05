/* Runtime check for Repair 40 (PDF jumps, Browser framing race, mobile toolbar).
   Extracts the real browserHeadCheck / browserFrameBlocked / pdfViewerURL from
   js/app.js and runs them against mocks. Run: node scripts/check_repair40_runtime.js */
const fs = require('fs');
const assert = require('node:assert');
let pass = 0;
function ok(c, msg) { assert.ok(c, msg); pass++; console.log('PASS  ' + msg); }
const js = fs.readFileSync('js/app.js', 'utf8');
const css = fs.readFileSync('css/styles.css', 'utf8');

/* --- source-level: the race + the reload are in place --- */
const fillFn = js.slice(js.indexOf('function browserFillPane'), js.indexOf('function renderBrowser'));
ok(!fillFn.includes('let done=false') && !fillFn.includes("if(done) return;"), 'browserFillPane has no done-flag race');
ok(fillFn.includes('browserHeadCheck(url, 0).then'), 'browserFillPane HEAD-checks before creating the iframe');
ok(fillFn.includes("fr.addEventListener('load',()=>{ setTimeout(hideProg, 300); })") && !fillFn.includes('finish'), 'the iframe load listener only hides the progress bar — it cannot suppress the card');
ok(js.includes("const pdfLoad=(url)=>{ frame.src='about:blank'; setTimeout(()=>{ frame.src=url; }, 60); };"), 'PDF jumps/zoom force a real reload via about:blank');
ok(css.includes('@media (max-width:700px){.br-bar{flex-wrap:wrap}.br-bar input{flex:1 1 100%;order:9}}'), 'browser toolbar wraps on phones');

/* --- behaviour: run the real helpers with mocks --- */
const headSrc = js.slice(js.indexOf('function browserFrameBlocked'), js.indexOf('function browserFillPane'));
const pdfSrc = js.slice(js.indexOf('function pdfViewerURL'), js.indexOf('/* ---------- Open Source'));
const URL_ = URL;
global.URL = URL_;
eval(headSrc + '\n' + pdfSrc);
// Mock fetch: google.com 301 -> www.google.com (XFO SAMEORIGIN); example.com 200, no XFO.
const heads = {
  'https://google.com': { status: 301, headers: { location: 'https://www.google.com/' } },
  'https://www.google.com/': { status: 200, headers: { 'x-frame-options': 'SAMEORIGIN', 'content-type': 'text/html' } },
  'https://example.com': { status: 200, headers: { 'content-type': 'text/html' } },
  'https://blocked.example': { status: 200, headers: { 'x-frame-options': 'DENY' } },
};
global.fetch = (u, o) => {
  const target = JSON.parse(o.body).target;
  const h = heads[target] || heads['https://example.com'];
  return Promise.resolve({ json: () => Promise.resolve({ ok: true, tool: 'curl', target, status: h.status, headers: h.headers }) });
};
(async () => {
  // Redirect chain: google.com (301, no XFO) -> www.google.com (XFO SAMEORIGIN) => blocked.
  const g = await browserHeadCheck('https://google.com', 0);
  ok(g.blocked === true, 'google.com is detected as blocked (redirect followed to www.google.com XFO SAMEORIGIN)');
  // Framable site: no XFO/CSP => not blocked.
  const e = await browserHeadCheck('https://example.com', 0);
  ok(e.blocked === false, 'example.com is detected as framable (no XFO/CSP)');
  // Direct DENY => blocked.
  const b = await browserHeadCheck('https://blocked.example', 0);
  ok(b.blocked === true && /DENY/i.test(b.reason), 'a DENY site is detected as blocked');
  // PDF fragments: zoom + page produce the right URL.
  ok(pdfViewerURL(100, 1) === 'public/Anuj_Resume.pdf#zoom=100&page=1', 'jump to p1 builds #zoom=100&page=1');
  ok(pdfViewerURL(150) === 'public/Anuj_Resume.pdf#zoom=150', 'zoom 150% builds #zoom=150');
  ok(pdfViewerURL('fit', 2) === 'public/Anuj_Resume.pdf#zoom=fit&page=2', 'fit + p2 builds #zoom=fit&page=2');
  // PDF reload helper: jump sets about:blank first, then the target URL.
  const frame = { src: 'public/Anuj_Resume.pdf#zoom=100' };
  const pdfLoad = (url) => { frame.src = 'about:blank'; setTimeout(() => { frame.src = url; }, 60); };
  pdfLoad(pdfViewerURL(100, 1));
  ok(frame.src === 'about:blank', 'a jump first blanks the frame (forces a real reload)');
  await new Promise((r) => setTimeout(r, 80));
  ok(frame.src === 'public/Anuj_Resume.pdf#zoom=100&page=1', '…then loads the target page URL');
  console.log('\nAll Repair 40 runtime checks passed (' + pass + ' checks).');
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
