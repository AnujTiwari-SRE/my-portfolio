// One-off runtime check for Repair 29: prove the key behaviours from the real
// files (not from a re-typed copy).
const fs = require('fs');
const js = fs.readFileSync('js/app.js', 'utf8');
const css = fs.readFileSync('css/styles.css', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
let fail = 0;
const ok = (cond, msg) => { if (cond) console.log('PASS ' + msg); else { console.log('FAIL ' + msg); fail++; } };

// (1) toast() records to NOTIFS, deduped, capped at 20 — run the real function.
const grab = (name) => {
  const start = js.indexOf('function ' + name);
  const brace = js.indexOf('{', start);
  let i = brace, depth = 0, j = i;
  for (; j < js.length; j++) { if (js[j] === '{') depth++; if (js[j] === '}') { depth--; if (depth === 0) { j++; break; } } }
  return js.slice(start, j);
};
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const icon = () => '';
const dndOn = () => false;
let NOTIFS = [];
const saveNotifs = () => {};
const updateBellBadge = () => {};
const notifBarOpen = () => false;
const renderNotifs = () => {};
global.document = { getElementById: () => null };
try {
  /* F7 (2026-12-11): showToastEl now queues into TOAST_Q and pumps via
     pumpToast() — both must exist in this eval scope, as in tests/test.js.
     pumpToast returns early here: the document mock has no #toasts box. */
  let TOAST_Q=[], TOAST_SHOWING=false;
  const pumpToast = eval('(' + grab('pumpToast') + ')');
  const showToastEl = eval('(' + grab('showToastEl') + ')');
  const toast = eval('(' + grab('toast') + ')');
  toast('Wallpaper: Mountains');
  ok(NOTIFS.length === 1, 'toast() records the first toast in NOTIFS');
  ok(NOTIFS[0].title === 'Wallpaper: Mountains', 'the recorded toast has the right title');
  toast('Wallpaper: Mountains');
  ok(NOTIFS.length === 1, 'toast() dedupes an identical toast');
  toast('Screenshot saved.');
  ok(NOTIFS.length === 2 && NOTIFS[0].title === 'Screenshot saved.', 'a different toast is recorded, newest first');
  for (let i = 0; i < 25; i++) toast('Toast ' + i);
  ok(NOTIFS.length === 20, 'NOTIFS is capped at 20');
  ok(NOTIFS[0].title === 'Toast 24', 'newest first after the cap');
  // DND: the visible pill is suppressed but the record is still added.
  const toastSrc = js.slice(js.indexOf('function toast(m){'), js.indexOf('function clearNotifs()'));
  ok(!toastSrc.includes('islNewNotif'), 'toast() never pings the Dynamic Island');
  ok(toastSrc.includes('showToastEl(n)'), 'toast() still shows the pill (suppressed by DND inside showToastEl)');
  const notifySrc = js.slice(js.indexOf('function notify(o){'), js.indexOf('function showToastEl'));
  ok(notifySrc.includes('islNewNotif()'), 'notify() still pings the island');
} finally { delete global.document; }

// (2) Zero synth references.
for (const gone of ['MUSIC_TRACKS', 'musicStart', 'musicStop', 'musicPlaying', 'musicTotalBeats', 'musicSchedule', 'musicCtx', 'musicGain', 'musicTimer', 'musicIv', 'musicIdx', 'musicTrack', 'musicNoteStart', 'musicElapsed', 'musicPlayNote', 'Demo synth tracks', 'AudioContext']) {
  ok(!js.includes(gone), 'no reference to ' + gone + ' in js/app.js');
}

// (3) Dilruba Dilnasheen is the default preview track.
const m = js.match(/const DEFAULT_TRACK=\{[^}]*\};/);
ok(!!m, 'DEFAULT_TRACK is defined');
if (m) {
  const tr = eval('(' + m[0].slice('const DEFAULT_TRACK='.length, -1) + ')');
  ok(tr.trackId === 6819312875, 'default trackId is 6819312875 (got ' + tr.trackId + ')');
  ok(tr.trackName === 'Dilruba Dilnasheen', 'default trackName is Dilruba Dilnasheen');
  ok(tr.artistName === 'Rito Riba & Siddhant Kaushal', 'default artist is Rito Riba & Siddhant Kaushal');
  ok(typeof tr.previewUrl === 'string' && tr.previewUrl.indexOf('audio-ssl.itunes.apple.com') !== -1, 'default previewUrl is the iTunes audio asset');
  ok(tr.trackTimeMillis === 173138, 'default trackTimeMillis is 173138');
}
ok(js.includes('previewTrack=DEFAULT_TRACK'), 'previewTrack is set to the default at boot');
ok(js.includes('previewList=[DEFAULT_TRACK]'), 'the preview list starts with the default track');
ok(html.includes('>Dilruba Dilnasheen<'), 'the island shows Dilruba Dilnasheen before any search');
ok(js.includes('previewPrev()') && js.includes('previewNext()'), 'prev/next cycle the preview list');

// (4) Spotify design markers.
ok(css.includes('.sp{background:#121212'), 'Music app background is Spotify dark #121212');
ok(css.includes('#1DB954'), 'Music app uses Spotify green #1DB954');
ok(css.includes('.sp-now img{width:220px;height:220px'), 'a large square cover art');
ok(css.includes('.sp-ctl #sp-play{width:56px;height:56px;border-radius:50%;background:#1DB954'), 'a large circular green play button');
ok(css.includes('.sp-prog i{'), 'a thin progress bar');
ok(css.includes('.sp-row{'), 'a track list with rows');
ok(css.includes('.sp-row.playing'), 'the playing row is highlighted');
// Green appears only in the Music app block.
const spStart = css.indexOf('.sp{');
const beforeSp = css.slice(0, spStart);
ok(!beforeSp.includes('#1DB954'), 'Spotify green does not appear before the Music app block');

// (5) The island and Quick Settings show the preview track.
ok(js.includes('previewTrack.trackName'), 'the island shows the preview track name');
ok(js.includes('previewTrack.artistName'), 'the island shows the preview artist');
ok(js.includes("esc(tr?tr.trackName:'\\u2014')"), 'the Quick Settings card shows the preview track name');
ok(js.includes('30-sec preview'), 'the UI still says 30-sec preview honestly');
ok(!css.includes('.mu-pv-top{'), 'the old preview card styling is gone');

console.log(fail === 0 ? 'ALL RUNTIME CHECKS PASS' : fail + ' RUNTIME CHECK(S) FAILED');
process.exit(fail === 0 ? 0 : 1);
