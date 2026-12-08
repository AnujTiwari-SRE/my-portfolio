/* Runtime check for Repair 40 (PDF jumps, Browser framing race, mobile toolbar).
   Extracts the real browserHeadCheck / browserFrameBlocked / pdfScaleFor from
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
ok(!js.includes("frame.src='about:blank'"), 'the about:blank iframe reload is gone — PDF.js re-renders the canvas (ph7)');
ok(js.includes('const pdfRender=async()=>{'), 'the PDF.js canvas renderer exists');
ok(css.includes('@media (max-width:700px){.br-bar{flex-wrap:wrap}.br-bar input{flex:1 1 100%;order:9}}'), 'browser toolbar wraps on phones');

/* --- behaviour: run the real helpers with mocks --- */
const headSrc = js.slice(js.indexOf('function browserFrameBlocked'), js.indexOf('function browserFillPane'));
const pdfSrc = js.slice(js.indexOf('function pdfScaleFor'), js.indexOf('function openPDFViewer'));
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
  // PDF scale: Fit / zoom produce the right canvas scale for an A4 page.
  const mockPage = { getViewport: () => ({ width: 595 }) };
  ok(Math.abs(pdfScaleFor('fit', mockPage, 300) - 300 / 595) < 1e-9, 'Fit scales the A4 page to the frame width');
  ok(Math.abs(pdfScaleFor(100, mockPage, 300) - 96 / 72) < 1e-9, 'zoom 100 renders at 96/72 (PDF points to CSS px)');
  ok(Math.abs(pdfScaleFor(150, mockPage, 300) - 1.5 * 96 / 72) < 1e-9, 'zoom 150 scales 1.5x');
  console.log('\nAll Repair 40 runtime checks passed (' + pass + ' checks).');
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
