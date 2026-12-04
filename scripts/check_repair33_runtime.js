#!/usr/bin/env node
/* Repair 33 runtime check (2026-12-04): the YouTube Data API key is wired
   into the player. Verifies the key constant is set (a real Google API key
   prefix), the search URL is built with the key, the empty-key fallback
   message still exists, and the default Dilruba track is intact.
   Run: node scripts/check_repair33_runtime.js
   Exits non-zero on any failure. */
const fs = require('fs');
const path = require('path');

const repo = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(repo, 'js/app.js'), 'utf8');

let fail = 0;
const check = (name, ok) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
  if (!ok) fail++;
};

// 1. The key constant is set to a real Google API key (AIza prefix, 39 chars).
const m = js.match(/const YT_API_KEY='([^']*)';/);
check('YT_API_KEY constant exists', !!m);
check('YT_API_KEY is a real key (AIza prefix, 39 chars)',
  !!m && m[1].startsWith('AIza') && m[1].length === 39);
check('YT_API_KEY is not empty', !!m && m[1].length > 0);

// 2. Search builds the YouTube Data API v3 URL with the key.
check('search calls the YouTube Data API v3 (music category)',
  js.includes("fetch('https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&maxResults=10&q='"));
check('search appends the key', js.includes("'&key='+YT_API_KEY"));

// 3. The empty-key fallback message still exists (safety net).
check('empty-key fallback message still exists',
  js.includes('Add your free YouTube Data API key to search'));
check('fallback still guarded by if(!YT_API_KEY)',
  js.includes('if(!YT_API_KEY){'));
check('fallback still says the default song plays in full',
  js.includes('the default song still plays in full'));

// 4. The default Dilruba track is intact.
check('default track is Dilruba Dilnasheen (video 2FKcnukhIfI)',
  js.includes("videoId:'2FKcnukhIfI'") && js.includes('Dilruba Dilnasheen'));
check('YouTube IFrame API is loaded',
  js.includes("tag.src='https://www.youtube.com/iframe_api'"));

if (fail) {
  console.log(`\n${fail} check(s) FAILED`);
  process.exit(1);
}
console.log('\nAll Repair 33 runtime checks passed.');
