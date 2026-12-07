#!/usr/bin/env node
/* Burst test for the proxy-log KV write fix (logging fix 2026-12-07).
   Simulates ONE page load with many failing resources — the exact
   shape that wrote 375 keys in 3.5 minutes during the 02:15 IST
   browser check — and counts the KV puts it costs.

   Usage:
     node scripts/check_plog_burst.js [worker-file]
   Defaults to scripts/kv-worker.js. Pass a copy of HEAD's worker
   (git show HEAD:scripts/kv-worker.js > /tmp/kv-worker-old.js) to
   get the BEFORE count, and the current file for the AFTER count.

   The burst: a 50-entry beacon batch — 25 "resource failed:" events
   (the raw preload error), 20 "resource status:" follow-ups, 3 repeats
   of one console error, shim-loaded, page-loaded — plus 10 identical
   server-side proxy-errs (the same chunk 404ing on every load).
   Expected BEFORE (iteration 12): 50 + 10 = 60 puts.
   Expected AFTER:  1 batch key (23 kept entries) + 1 proxy-err key = 2 puts.
   Exit 0 when the count is <= 3 puts, 1 otherwise. */
/* NOTE: no 'use strict' here — the worker functions are eval'd into this
   module's scope (as in the proxy-scripts harness); strict mode would
   keep eval'd declarations in a separate scope and handleProxyLog would
   be undefined. */
const fs = require('node:fs');
const path = require('node:path');

const workerFile = process.argv[2] || path.join(__dirname, 'kv-worker.js');
const wk = fs.readFileSync(workerFile, 'utf8');

function sliceWk(fromMarker, toMarker) {
  const a = wk.indexOf(fromMarker);
  if (a === -1) throw new Error('worker marker missing: ' + fromMarker);
  const b = toMarker ? wk.indexOf(toMarker, a) : wk.length;
  if (b === -1) throw new Error('worker end marker missing: ' + toMarker);
  return wk.slice(a, b);
}
/* The real SSRF guards (pure) + the real proxy section (handleProxyLog,
   plogWrite/plogWriteBatch/plogDedupe, logProxyErr). Same slices as the
   proxy-scripts harness. */
eval(sliceWk('function ipToNum(ip)', 'async function doh('));
eval(sliceWk('/* ---------- /api/os/proxy', 'async function handleApiOs'));

const OWN = 'https://ciago-os.anuj-7af.workers.dev/';
let puts = 0;
const kvStore = new Map();
const env = { ASSETS: {
  get: async (k) => (kvStore.has(k) ? kvStore.get(k) : null),
  put: async (k, v) => { puts++; kvStore.set(k, v); },
  list: async (opts) => { const prefix = (opts && opts.prefix) || ''; const keys = [...kvStore.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })); return { keys, list_complete: true }; },
  delete: async (k) => { kvStore.delete(k); },
} };
const ctx = { waitUntil: (p) => { if (p && typeof p.catch === 'function') p.catch(() => {}); } };
const mkLogReq = (method, body, referer) => {
  const h = new Headers();
  if (referer) h.set('referer', referer);
  return { method, headers: h, url: 'https://ciago-os.anuj-7af.workers.dev/api/os/proxy-log', text: async () => body };
};
const mkLogUrl = () => new URL('https://ciago-os.anuj-7af.workers.dev/api/os/proxy-log');
const nowIso = () => new Date().toISOString();

async function main() {
  const entries = [];
  for (let i = 0; i < 25; i++) entries.push({ t: nowIso(), m: 'resource failed: link https://example.com/assets/chunk-' + i + '.js' });
  for (let i = 0; i < 20; i++) entries.push({ t: nowIso(), m: 'resource status: https://example.com/assets/chunk-' + i + '.js -> 404 Not Found' });
  for (let i = 0; i < 3; i++) entries.push({ t: nowIso(), m: 'burst console error: ChunkLoadError' });
  entries.push({ t: nowIso(), m: 'shim-loaded: https://example.com/' });
  entries.push({ t: nowIso(), m: 'page-loaded' });

  const r = await handleProxyLog(mkLogReq('POST', JSON.stringify({ entries }), null), env, mkLogUrl());
  const posted = await r.json();
  /* 10 identical server-side proxy-errs (same chunk 404ing repeatedly). */
  for (let i = 0; i < 10; i++) logProxyErr(env, ctx, 404, 'upstream', {}, 'https://example.com/assets/chunk-0.js');
  await new Promise((res) => setTimeout(res, 10));
  const g = await handleProxyLog(mkLogReq('GET', null, OWN), env, mkLogUrl());
  const log = await g.json();
  const plogKeys = [...kvStore.keys()].filter((k) => k.startsWith('plog:'));

  console.log('worker: ' + workerFile);
  console.log('beacon batch entries sent: ' + entries.length);
  console.log('POST response: ' + JSON.stringify(posted));
  console.log('server-side proxy-errs sent: 10 (identical)');
  console.log('KV puts: ' + puts);
  console.log('plog: keys created: ' + plogKeys.length);
  console.log('entries readable via GET: ' + log.length);
  console.log('resource-failed entries in log: ' + log.filter((e) => e.m.startsWith('resource failed: ')).length);
  console.log('duplicate console-error entries in log: ' + log.filter((e) => e.m === 'burst console error: ChunkLoadError').length);
  if (puts <= 3) { console.log('BURST OK: one page load costs ' + puts + ' KV writes (<= 3).'); process.exit(0); }
  console.log('BURST FAIL: one page load costs ' + puts + ' KV writes (expected <= 3).');
  process.exit(1);
}
main().catch((e) => { console.error('BURST CRASHED:', e); process.exit(1); });
