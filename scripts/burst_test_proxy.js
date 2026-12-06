#!/usr/bin/env node
/* Burst test for the Ciago Browser proxy (iteration 12).
   Fires 25 concurrent requests against live /api/proxy — the ciagotech.com
   HTML document + its entry bundle + its 23 modulepreload chunks — and
   requires every one to answer 200 (zero 403/429/500/502/1101). Then runs
   node --check on the entry bundle + all 23 chunks. Also fetches one chunk
   with NO Referer to prove the signed &_pt token alone opens the gate.

   Usage: node scripts/burst_test_proxy.js [--base https://ciago-os.anuj-7af.workers.dev]
   Exit 0 = all 200 + all parse OK + the no-Referer _pt check passes.
   Writes fetched JS to /tmp/burst/ for the node --check step.
*/
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const BASE = (process.argv.find(a => a.startsWith('--base=')) || '').slice(7)
  || 'https://ciago-os.anuj-7af.workers.dev';
const TARGET = 'https://ciagotech.com/';
const PROXY = u => `${BASE}/api/proxy?url=${encodeURIComponent(u)}`;
const OUT = '/tmp/burst';
fs.mkdirSync(OUT, { recursive: true });

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  // 1. The document (with the site Referer, like the browser's proxy nav).
  console.log('Fetching proxied HTML for', TARGET);
  const htmlRes = await fetch(PROXY(TARGET), { headers: { Referer: BASE + '/' } });
  console.log('  HTML status:', htmlRes.status);
  if (htmlRes.status !== 200) {
    console.log('FAIL: the document itself did not return 200');
    process.exit(1);
  }
  const html = await htmlRes.text();
  fs.writeFileSync(path.join(OUT, 'ciagotech.html'), html);

  // 2. Extract the entry script src + the 23 modulepreload hrefs.
  const entryM = html.match(/<script[^>]*type="module"[^>]*src="([^"]+)"/);
  const entry = entryM ? entryM[1] : null;
  const preloads = [...new Set([...html.matchAll(/<link[^>]*rel="modulepreload"[^>]*href="([^"]+)"/g)].map(m => m[1]))];
  console.log('  entry:', entry ? entry.slice(-60) : 'NOT FOUND');
  console.log('  modulepreload hrefs:', preloads.length);
  if (!entry || preloads.length !== 23) {
    console.log('FAIL: expected 1 entry + 23 modulepreload hrefs, got',
      entry ? 1 : 0, '+', preloads.length);
    process.exit(1);
  }
  const hasPt = entry.includes('&_pt=') && preloads.every(u => u.includes('&_pt='));
  console.log('  rewritten URLs carry &_pt=:', hasPt ? 'YES' : 'NO (pre-iteration-12 build?)');

  // 3. The burst: HTML + entry + 23 preloads = 25 concurrent requests.
  //    The entry is one of the preloads, so it is fetched twice (once as the
  //    entry, once as a preload) — exactly the browser's initial load.
  const urls = [PROXY(TARGET), entry, ...preloads];
  console.log(`\nBurst: ${urls.length} concurrent requests...`);
  const t0 = Date.now();
  const results = await Promise.all(urls.map(async (u, i) => {
    const label = i === 0 ? 'HTML' : (i === 1 ? 'entry' : 'preload ' + (i - 1));
    try {
      const r = await fetch(u, { headers: { Referer: PROXY(TARGET) } });
      const body = await r.text();
      return { label, url: u, status: r.status, bytes: body.length, body };
    } catch (e) {
      return { label, url: u, status: 'FETCH-ERROR', bytes: 0, body: '', err: String(e) };
    }
  }));
  const ms = Date.now() - t0;
  const byStatus = {};
  for (const r of results) byStatus[r.status] = (byStatus[r.status] || 0) + 1;
  console.log(`  done in ${ms}ms; statuses:`, JSON.stringify(byStatus));
  let bad = 0;
  for (const r of results) {
    if (r.status !== 200) {
      bad++;
      console.log(`  NON-200 [${r.label}] ${r.status} ${r.url.slice(0, 120)}${r.err ? ' — ' + r.err : ''}`);
    }
  }
  console.log(`  non-200 count: ${bad}`);

  // 4. node --check on the entry + all 23 chunks (the real parser, not a regex).
  console.log('\nnode --check on entry + 23 chunks:');
  const jsFiles = [];
  for (const r of results.slice(1)) { // skip the HTML
    const name = decodeURIComponent(r.url).split('/assets/').pop().split('&')[0]
      .replace(/[^A-Za-z0-9._-]/g, '_');
    const f = path.join(OUT, name || 'chunk.js');
    fs.writeFileSync(f, r.body);
    jsFiles.push(f);
  }
  let parseFail = 0;
  for (const f of jsFiles) {
    try {
      execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
    } catch (e) {
      parseFail++;
      console.log('  PARSE FAIL:', path.basename(f), String(e.stderr || e.message).split('\n')[0]);
    }
  }
  console.log(`  parsed OK: ${jsFiles.length - parseFail}/${jsFiles.length}`);

  // 5. No-Referer check: one chunk with neither Referer nor Origin — the
  //    signed &_pt token alone must open the gate (iteration 12).
  const probe = preloads[0];
  console.log('\nNo-Referer _pt check (one chunk, no Referer header):');
  const pr = await fetch(probe);
  console.log('  status:', pr.status, pr.status === 200 ? '(token gate works)' : '(TOKEN GATE FAILED)');

  const ok = bad === 0 && parseFail === 0 && pr.status === 200;
  console.log('\n' + (ok ? 'BURST TEST PASSED' : 'BURST TEST FAILED'));
  process.exit(ok ? 0 : 1);
}

main().catch(e => { console.error('burst test crashed:', e); process.exit(1); });
