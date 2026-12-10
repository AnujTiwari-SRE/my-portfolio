// One-off runtime check for Repair 31: prove the YouTube player wiring, the
// bottom now-playing bar, and that the iTunes previews are gone — from the
// real files (not from a re-typed copy). The YT player itself cannot run in
// Node (it needs the browser + the YouTube API), so this proves the wiring
// and the default track data, and extracts DEFAULT_TRACK to verify its fields.
const fs = require('fs');
const js = fs.readFileSync('js/app.js', 'utf8');
const css = fs.readFileSync('css/styles.css', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
let fail = 0;
const ok = (cond, msg) => { if (cond) console.log('PASS ' + msg); else { console.log('FAIL ' + msg); fail++; } };

// (1) The YouTube player is wired.
ok(js.includes("tag.src='https://www.youtube.com/iframe_api'"), 'the IFrame API script is loaded lazily');
ok(js.includes('new YT.Player('), 'a YT.Player is created');
ok(js.includes('loadVideoById'), 'tracks load by video id');
ok(js.includes('function ytPlay(tr){') && js.includes('function ytToggle(){') && js.includes('function ytPrev(){') && js.includes('function ytNext(){'), 'ytPlay/ytToggle/ytPrev/ytNext all exist');
ok(js.includes('function ytPlaying(){'), 'ytPlaying() exists');
ok(js.includes('YT_ENDED'), 'the player auto-advances on ENDED');

// (2) The default track is the official Dilruba Dilnasheen video (extracted, not re-typed).
const m = js.match(/const DEFAULT_TRACK=\{([^}]*)\};/);
if (!m) { console.log('FAIL could not find DEFAULT_TRACK'); fail++; }
else {
  const def = eval('({' + m[1] + '})');
  ok(def.videoId === 'bbfoZYOZmqc', 'default videoId is bbfoZYOZmqc (got ' + def.videoId + ')');
  ok(def.trackName === 'Dilruba Dilnasheen', 'default track is Dilruba Dilnasheen');
  ok(def.artistName === 'Rito Riba & Siddhant Kaushal', 'default artist is Rito Riba & Siddhant Kaushal');
  ok(def.trackViewUrl === 'https://www.youtube.com/watch?v=bbfoZYOZmqc', 'default track links to the YouTube video');
  ok(typeof def.duration === 'number' && def.duration === 173, 'default duration is 173s (from the iTunes trackTimeMillis lookup)');
  ok(def.artworkUrl100 && def.artworkUrl100.includes('823375513346_Cover.jpg'), 'the cover art is the Dilfek artwork');
  ok(!('previewUrl' in def) && !('trackId' in def), 'the default track has no iTunes previewUrl/trackId any more');
}

// (3) The API key constant exists and is empty.
ok(js.includes("const YT_API_KEY=''"), 'YT_API_KEY exists and is empty');
ok(js.includes('Add your free YouTube Data API key to search'), 'the search shows the add-your-key message');
ok(js.includes('the default song still plays in full'), 'the message says the default song still plays');

// (4) The iTunes previews are gone.
for (const gone of ['previewAudio', 'previewPlay', 'previewTrack', 'previewList', 'previewIdx', 'itunes.apple.com', '30-sec preview', '30-second preview', '0:30']) {
  ok(!js.includes(gone), 'no ' + gone + ' remains in js/app.js');
}
ok(!html.includes('30-sec preview'), 'no 30-sec preview remains in index.html');

// (5) The bottom now-playing bar exists.
ok(js.includes('class="sp-bar"'), 'the bar markup is in the Music app');
ok(js.includes('id="sp-bar-art"') && js.includes('id="sp-bar-name"') && js.includes('id="sp-bar-artist"'), 'the bar has a small cover + name + artist');
ok(js.includes('id="sp-bar-play"') && js.includes('id="sp-bar-prev"') && js.includes('id="sp-bar-next"'), 'the bar has play/pause + prev/next');
ok(js.includes('id="sp-bar-prog"'), 'the bar has a thin progress line');
ok(css.includes('.sp-bar{'), 'the bar is styled');
ok(css.includes('.sp-bar img{width:56px;height:56px'), 'the bar cover is 56px');
ok(css.includes('.sp-scroll{flex:1;min-height:0;overflow-y:auto}'), 'the main content scrolls above the bar');

// (6) Full duration + seeking.
ok(js.includes('getDuration()') && js.includes('getCurrentTime()'), 'elapsed/duration come from the YouTube player');
ok(js.includes('function ytSeek(frac){') && js.includes('seekTo(frac*dur, true)'), 'seeking works via the player');
ok(js.includes('Full song via YouTube'), 'the UI says full song via YouTube');

// (7) The island, Quick Settings and widgets show the YouTube track.
ok(js.includes('ytTrack.trackName') && js.includes('ytTrack.artistName'), 'the island/QS/widgets read ytTrack');
ok(html.includes('Full song via YouTube'), 'the island pane says full song via YouTube');

// (8) The Spotify look is intact and only in the Music app.
ok(css.includes('.sp{background:#121212'), 'the Music app is still Spotify dark #121212');
ok(css.includes('#1DB954'), 'Spotify green is still used');
ok(!js.includes('MUSIC_TRACKS') && !js.includes('musicStart'), 'the synth is still gone');

console.log(fail === 0 ? 'ALL RUNTIME CHECKS PASS' : fail + ' RUNTIME CHECK(S) FAILED');
process.exit(fail === 0 ? 0 : 1);
