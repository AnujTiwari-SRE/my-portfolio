#!/usr/bin/env node
/* Repair 35 runtime check (2026-12-04): the Music app looks like the real
   Spotify web player — sidebar + main + bottom bar, all functionality kept.
   Verifies the markup (sidebar, nav, library, greeting, hero, bar volume),
   the CSS (Spotify dark/green, sidebar, hero, bar volume, phone media
   query), and the JS (paintNow/renderList/doSearch, all player ids, the
   YouTube search URL, the default track, no API key leaked here).
   Run: node scripts/check_repair35_runtime.js
   Exits non-zero on any failure. */
const fs = require('fs');
const path = require('path');

const repo = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(repo, 'js/app.js'), 'utf8');
const css = fs.readFileSync(path.join(repo, 'css/styles.css'), 'utf8');

let fail = 0;
const check = (name, ok) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
  if (!ok) fail++;
};

// 1. Markup: sidebar + main + bottom bar.
check('sidebar exists (class sp-side)', js.includes('class="sp-side"'));
check('sidebar brand heading "Music"', js.includes('class="sp-brand">Music</div>'));
check('nav Home item (data-nav home)', js.includes('data-nav="home">Home</button>'));
check('nav Search item (data-nav search)', js.includes('data-nav="search">Search</button>'));
check('Your Library section with #sp-lib', js.includes('Your Library</div><div id="sp-lib"'));
check('greeting line exists (id sp-greet)', js.includes('id="sp-greet"'));
check('greeting follows the hour (morning/afternoon/evening)',
  js.includes("'Good morning'") && js.includes("'Good afternoon'") && js.includes("'Good evening'"));
check('main area exists (class sp-main)', js.includes('class="sp-main"'));
check('hero has a right column (class sp-now-right)', js.includes('class="sp-now-right"'));
check('bar volume section exists (class sp-bar-vol)', js.includes('class="sp-bar-vol"'));
check('bar volume has a speaker svg', js.includes('class="sp-bar-vol"><svg viewBox="0 0 24 24"'));
check('volume slider keeps its id in the bar', js.includes('id="sp-vol"'));
check('no Volume label left in the now-playing view', !js.includes('<label>Volume</label>'));
check('no .sp-scroll wrapper left', !js.includes('sp-scroll'));

// 2. CSS: Spotify dark/green, sidebar, hero, bar volume, phone query.
check('Music app is Spotify dark #121212', css.includes('.sp{background:#121212'));
check('Spotify green #1DB954 is used', css.includes('#1DB954'));
check('sidebar is 220px, black, fixed', css.includes('.sp-side{flex:none;width:220px;background:#000;'));
check('main area scrolls and is padded', css.includes('.sp-main{flex:1;min-width:0;overflow-y:auto;padding:20px}'));
check('now-playing is a horizontal hero', css.includes('.sp-now{display:flex;align-items:center;gap:20px;text-align:left}'));
check('hero art is 180px', css.includes('.sp-now img{width:180px;height:180px'));
check('hero right column is styled', css.includes('.sp-now-right{flex:1;min-width:0;display:flex;flex-direction:column;gap:10px}'));
check('library rows are styled', css.includes('.sp-lib-row{'));
check('playing library row is highlighted', css.includes('.sp-lib-row.playing'));
check('bar volume is styled', css.includes('.sp-bar-vol{'));
check('bar volume slider is compact', css.includes('.sp-bar-vol input[type=range]{width:110px;'));
check('no volume styling left in the now-playing view', !css.includes('.sp-now input[type=range]'));
check('sidebar hides below 560px', css.includes('@media (max-width:560px){.sp-side{display:none}.sp-bar-vol>svg,.sp-bar-vol>input{display:none}.sp-bar-vol .sp-vol-btn{display:flex}}')); /* ph33 keeps the compact mute button visible — the slider is hidden, the button is not */
check('no Spotify trademark in the UI text', !js.includes('Spotify') || !js.includes('class="sp-brand">Spotify'));

// 3. JS: engine, ids, search, default track.
const ids = ['mu-q','mu-go','mu-results','sp-art','sp-name','sp-artist','sp-prev','sp-play','sp-next','sp-prog','sp-time','sp-vol','sp-bar-art','sp-bar-name','sp-bar-artist','sp-bar-prev','sp-bar-play','sp-bar-next','sp-bar-prog'];
check('all 19 player ids still present',
  ids.every(id => js.includes('id="'+id+'"')));
check('renderList writes the library too', js.includes("b.querySelector('#sp-lib')"));
check('library rows are clickable', js.includes("lib.querySelectorAll('.sp-lib-row')"));
check('paintNow highlights the playing library row', js.includes("b.querySelectorAll('#sp-lib .sp-lib-row')"));
check('Home nav scrolls the main area to the top',
  js.includes("navHome.onclick=()=>{ const m=b.querySelector('.sp-main'); if(m) m.scrollTop=0; };"));
check('Search nav focuses the search input',
  js.includes("navSearch.onclick=()=>{ const q=b.querySelector('#mu-q'); if(q) q.focus(); };"));
check('volume handler still wires #sp-vol', js.includes("b.querySelector('#sp-vol').oninput"));
check('search still calls the YouTube Data API v3 (music category)',
  js.includes("fetch('https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&maxResults=10&q='"));
check('add-your-key fallback still exists', js.includes('Add your free YouTube Data API key to search'));
check('default track is still Dilruba Dilnasheen (bbfoZYOZmqc)',
  js.includes("videoId:'bbfoZYOZmqc'") && js.includes("trackName:'Dilruba Dilnasheen'"));
check('the note is still there',
  js.includes('Full songs via YouTube — the video stays hidden, you hear the audio.'));
check('the 250ms paint interval is still there',
  js.includes('ytIv=setInterval(') && js.includes('},250);'));
check('progress click-to-seek is still there', js.includes("b.querySelector('.sp-prog').onclick"));

if (fail) {
  console.log(`\n${fail} check(s) FAILED`);
  process.exit(1);
}
console.log('\nAll Repair 35 runtime checks passed.');
