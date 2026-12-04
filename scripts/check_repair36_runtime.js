#!/usr/bin/env node
/* Repair 36 runtime check: 720p video wallpapers on phones/tablets, 1080p on desktop.
   - Runs the REAL useLowResVideo() and videoSrcFor() extracted from js/app.js
     with mock windows (coarse phone, narrow tablet, wide desktop, no window).
   - Verifies the three 720p files exist in public/assets/ with the right sizes
     and VP9 1280x720 resolution (ffprobe), and the 1080p files are untouched.
   - Verifies the posters and videoShouldPlay are unchanged.
*/
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const js = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');

let pass = 0, fail = 0;
function check(name, ok, detail) {
  if (ok) { pass++; console.log('PASS  ' + name); }
  else { fail++; console.log('FAIL  ' + name + (detail ? ' — ' + detail : '')); }
}

// --- 1. Extract the real functions from js/app.js and run them with mocks ---
function extract(re, label) {
  const m = js.match(re);
  if (!m) { check(label + ' found in js/app.js', false); return null; }
  return m[0];
}
const presetsSrc = extract(/const VIDEO_PRESETS=\{[^;]*\};/, 'VIDEO_PRESETS');
const lowResSrc = extract(/function useLowResVideo\(\)\{[^}]*\}catch\(e\)\{ return false; \} \}/, 'useLowResVideo');
const srcForSrc = extract(/function videoSrcFor\(s\)\{[^}]*if\(!p\) return ''[^}]*\}/, 'videoSrcFor');
check('VIDEO_PRESETS extracted', !!presetsSrc);
check('useLowResVideo extracted', !!lowResSrc);
check('videoSrcFor extracted', !!srcForSrc);

if (presetsSrc && lowResSrc && srcForSrc) {
  // Build a sandbox: fake window + bgSettings, then the real code.
  function makeCtx(win) {
    const ctx = { bgSettings: { videoUrl: 'https://example.com/custom.webm' } };
    const code = presetsSrc + '\n' + lowResSrc + '\n' + srcForSrc + '\n' +
      'ctx.useLowResVideo = useLowResVideo; ctx.videoSrcFor = videoSrcFor;';
    // `window` is a free variable inside useLowResVideo; bind it via a param.
    const fn = new Function('window', 'bgSettings', 'ctx', code);
    fn(win, ctx.bgSettings, ctx);
    return ctx;
  }
  const coarsePhone = { matchMedia: q => ({ matches: q === '(pointer: coarse)' }), innerWidth: 390 };
  const narrowTablet = { matchMedia: () => ({ matches: false }), innerWidth: 1024 };
  const wideDesktop = { matchMedia: () => ({ matches: false }), innerWidth: 1920 };
  const boundary1199 = { matchMedia: () => ({ matches: false }), innerWidth: 1199 };
  const boundary1200 = { matchMedia: () => ({ matches: false }), innerWidth: 1200 };

  const phone = makeCtx(coarsePhone);
  const tablet = makeCtx(narrowTablet);
  const desktop = makeCtx(wideDesktop);
  const b1199 = makeCtx(boundary1199);
  const b1200 = makeCtx(boundary1200);

  check('coarse phone: useLowResVideo() is true', phone.useLowResVideo() === true);
  check('narrow tablet (1024px): useLowResVideo() is true', tablet.useLowResVideo() === true);
  check('wide desktop (1920px): useLowResVideo() is false', desktop.useLowResVideo() === false);
  check('width 1199: useLowResVideo() is true (tablet breakpoint)', b1199.useLowResVideo() === true);
  check('width 1200: useLowResVideo() is false (desktop)', b1200.useLowResVideo() === false);

  check('phone: videoSrcFor(video-gojo) is the 720p file', phone.videoSrcFor('video-gojo') === 'assets/bg-video-gojo-720p.webm', phone.videoSrcFor('video-gojo'));
  check('phone: videoSrcFor(video-breach) is the 720p file', phone.videoSrcFor('video-breach') === 'assets/bg-video-breach-720p.webm', phone.videoSrcFor('video-breach'));
  check('phone: videoSrcFor(video-breach60) is the 720p file', phone.videoSrcFor('video-breach60') === 'assets/bg-video-breach60-720p.webm', phone.videoSrcFor('video-breach60'));
  check('tablet: videoSrcFor(video-gojo) is the 720p file', tablet.videoSrcFor('video-gojo') === 'assets/bg-video-gojo-720p.webm', tablet.videoSrcFor('video-gojo'));
  check('desktop: videoSrcFor(video-gojo) is the 1080p file', desktop.videoSrcFor('video-gojo') === 'assets/bg-video-gojo.webm', desktop.videoSrcFor('video-gojo'));
  check('desktop: videoSrcFor(video-breach) is the 1080p file', desktop.videoSrcFor('video-breach') === 'assets/bg-video-breach.webm', desktop.videoSrcFor('video-breach'));
  check('desktop: videoSrcFor(video-breach60) is the 1080p file', desktop.videoSrcFor('video-breach60') === 'assets/bg-video-breach60.webm', desktop.videoSrcFor('video-breach60'));
  check('video-custom still returns the custom URL', desktop.videoSrcFor('video-custom') === 'https://example.com/custom.webm', desktop.videoSrcFor('video-custom'));
  check('unknown style still returns empty string', desktop.videoSrcFor('nope') === '');

  // No window at all (Node): useLowResVideo must return false, videoSrcFor 1080p.
  const noWin = makeCtx(undefined);
  check('no window: useLowResVideo() is false', noWin.useLowResVideo() === false);
  check('no window: videoSrcFor(video-gojo) is the 1080p file', noWin.videoSrcFor('video-gojo') === 'assets/bg-video-gojo.webm', noWin.videoSrcFor('video-gojo'));
}

// --- 2. The 720p files exist, right sizes, VP9 1280x720 ---
const expected720 = {
  'public/assets/bg-video-gojo-720p.webm': 1631748,
  'public/assets/bg-video-breach-720p.webm': 779972,
  'public/assets/bg-video-breach60-720p.webm': 1550600,
};
for (const [f, size] of Object.entries(expected720)) {
  const full = path.join(ROOT, f);
  check(f + ' exists', fs.existsSync(full));
  if (fs.existsSync(full)) {
    check(f + ' is ' + size + ' bytes', fs.statSync(full).size === size, fs.statSync(full).size + ' bytes');
    const probe = execSync('ffprobe -v error -select_streams v:0 -show_entries stream=codec_name,width,height,r_frame_rate -of csv=p=0 ' + full).toString().trim();
    check(f + ' is VP9 1280x720 24fps', probe === 'vp9,1280,720,24/1', probe);
  }
}
const total720 = Object.values(expected720).reduce((a, b) => a + b, 0);
check('720p total is 3,962,320 bytes (3.96 MB)', total720 === 3962320, total720 + ' bytes');

// --- 3. The 1080p files and posters are untouched ---
const expected1080 = {
  'public/assets/bg-video-gojo.webm': 3388762,
  'public/assets/bg-video-breach.webm': 3232835,
  'public/assets/bg-video-breach60.webm': 2155980,
};
for (const [f, size] of Object.entries(expected1080)) {
  const full = path.join(ROOT, f);
  check(f + ' still exists at ' + size + ' bytes', fs.existsSync(full) && fs.statSync(full).size === size,
    fs.existsSync(full) ? fs.statSync(full).size + ' bytes' : 'missing');
  if (fs.existsSync(full)) {
    const probe = execSync('ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 ' + full).toString().trim();
    check(f + ' is still 1920x1080', probe === '1920,1080', probe);
  }
}
const total1080 = Object.values(expected1080).reduce((a, b) => a + b, 0);
check('1080p total is 8,777,577 bytes (8.78 MB)', total1080 === 8777577, total1080 + ' bytes');
check('720p saves ~55% (' + Math.round((1 - total720 / total1080) * 100) + '%)', total720 < total1080 / 2);
check('posters unchanged in js', js.includes("poster:'assets/bg-video-gojo.jpg'") && js.includes("poster:'assets/bg-video-breach.jpg'") && js.includes("poster:'assets/bg-video-breach60.jpg'"));
check('videoPosterFor unchanged', js.includes("videoPosterFor(s){ return (VIDEO_PRESETS[s] ? VIDEO_PRESETS[s].poster : VIDEO_PRESETS['video-gojo'].poster); }"));
check('videoShouldPlay unchanged (video motion stays on phones)', js.includes("function videoShouldPlay(){ return isVideoBg(bgSettings.style) && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches; }"));
check('prefetch still skips phones (Repair 19)', js.includes("if(window.matchMedia('(pointer: coarse)').matches) return; /* Repair 19"));
check('desktop prefetch still exists', js.includes('Object.values(VIDEO_PRESETS).forEach'));

console.log('\n' + pass + ' passed, ' + fail + ' failed.');
process.exit(fail ? 1 : 0);
