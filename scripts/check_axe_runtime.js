// F14 (2026-12-11): lightest Playwright/axe gate — puppeteer (already in
// mobile-simulator-headless/node_modules) + axe-core vendored in this repo
// at scripts/vendor/axe.min.js (NOT deployed: scripts/ is outside the KV
// collect() allowlist). No new browser download, no system packages, no
// Playwright install. Durable copy of the ph40 run script; run it from the
// repo root: node scripts/check_axe_runtime.js
// Boots the local dev server build, runs axe on the desktop, then opens
// Settings and runs axe scoped to the Settings window. Writes JSON to
// out/settings-findings-axe.json. Run: node settings-findings-axe.js
const puppeteer = (() => { try { return require('puppeteer'); } catch (e) { return require('/home/hatch/workspace/mobile-simulator-headless/node_modules/puppeteer'); } })();
const fs = require('fs');
const path = require('path');
const CHROME = '/home/hatch/workspace/tools/ms-playwright/chromium-1255/chrome-linux64/chrome';
const AXE = path.join(__dirname, 'vendor', 'axe.min.js');
const BASE = 'http://127.0.0.1:8787/';
const OUT = '/home/hatch/workspace/mobile-simulator-headless/out/settings-findings-axe.json';
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function boot(page) {
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.evaluate(async () => {
    const s = ms => new Promise(r => setTimeout(r, ms));
    try { sessionStorage.clear(); } catch (e) {}
    const grub = document.querySelector('#grub');
    if (grub && getComputedStyle(grub).display !== 'none') {
      const first = document.querySelector('#grub-list li');
      if (first) first.click();
    }
    await s(3000);
  });
  await page.waitForFunction(() => {
    const b = [...document.querySelectorAll('button')].find(x => /log in/i.test(x.innerText || ''));
    if (!b) return false;
    const r = b.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }, { timeout: 30000 });
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find(x => /log in/i.test(x.innerText || ''));
    if (b) b.click();
  });
  await page.waitForFunction(() => {
    const d = document.querySelector('#desktop');
    return d && d.classList.contains('on');
  }, { timeout: 30000 }).catch(() => {});
  await sleep(1500);
}

async function runAxe(page, context) {
  await page.addScriptTag({ path: AXE });
  return page.evaluate(async (ctx) => {
    const el = ctx === 'settings' ? document.querySelector('#win-settings') : document;
    if (!el) return { context: ctx, error: 'scope element not found' };
    const res = await window.axe.run(el, { resultTypes: ['violations'] });
    return {
      context: ctx,
      violations: res.violations.map(v => ({
        id: v.id, impact: v.impact, description: v.description,
        nodes: v.nodes.length,
        targets: v.nodes.slice(0, 3).map(n => n.target.join(' ')),
      })),
    };
  }, context);
}

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  await page.setViewport({ width: 1440, height: 900 });
  await boot(page);
  const desktop = await runAxe(page, 'desktop');
  console.log('desktop violations:', JSON.stringify(desktop.violations.map(v => v.id + '(' + v.impact + '):' + v.nodes), null, 0));
  await page.evaluate(() => { window.route && window.route('settings'); });
  await sleep(1200);
  const settings = await runAxe(page, 'settings');
  console.log('settings violations:', JSON.stringify(settings.violations.map(v => v.id + '(' + v.impact + '):' + v.nodes), null, 0));
  const out = { at: new Date().toISOString(), base: BASE, viewport: '1440x900', pageErrors: errors, desktop, settings };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
  console.log('wrote', OUT);
  await browser.close();
})().catch(e => { console.error('AXE RUN FAILED:', e.message); process.exit(1); });
