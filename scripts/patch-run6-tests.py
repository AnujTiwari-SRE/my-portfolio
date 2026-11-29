#!/usr/bin/env python3
"""Run-6 test updates: mode pill removed, procedural videos removed,
Breach 60fps added, 1080p (80-chunk) videos, white-flash fix, tooltip clamp.
All replacements are asserted."""
import re

def rep(path, old, new, count=1):
    with open(path) as f:
        s = f.read()
    n = s.count(old)
    assert n >= count, f"{path}: expected >= {count} of {old[:90]!r}, found {n}"
    s = s.replace(old, new, count)
    with open(path, 'w') as f:
        f.write(s)

T = 'tests/test.js'

# --- v23 test: video labels + cycle order ---
rep(T, "    assert.ok(js.includes(\"'video-rain':'Matrix Rain — video'\") && js.includes(\"'video-neon':'Neon Grid — video'\"), 'Step 3 video wallpapers are labelled too');",
    "    assert.ok(js.includes(\"'video-breach60':'Data Breach 60fps — live wallpaper'\"), 'the user\\'s third video is labelled too');\n    assert.ok(!js.includes(\"'video-rain':'Matrix Rain — video'\") && !js.includes(\"'video-neon':'Neon Grid — video'\") && !js.includes('bg-video-rain') && !js.includes('bg-video-neon'), 'the procedural videos are gone from the labels and presets (the v28 migration names only the old style keys)');")
rep(T, '    assert.ok(js.includes("const BG_ORDER=[\'assassin\',\'hacker\',\'anime\',\'skull\',\'mystic\',\'itachi\',\'video-rain\',\'video-neon\',\'video-gojo\',\'video-breach\'];"), \'one shared wallpaper cycle order (6 photos + 4 videos)\');',
    '    assert.ok(js.includes("const BG_ORDER=[\'assassin\',\'hacker\',\'anime\',\'skull\',\'mystic\',\'itachi\',\'video-gojo\',\'video-breach\',\'video-breach60\'];"), \'one shared wallpaper cycle order (6 photos + 3 user videos)\');')

# --- Step 0 test: the top-bar mode pill is GONE (mode is picked at login; QS keeps its Mode pill) ---
rep(T, """  test('mode switcher pill exists in the top bar and switches modes', () => {
    const html = read('index.html');
    assert.ok(html.includes('id="mode-pill"'), 'mode pill in the top bar');
    assert.ok(html.includes('data-mode="recruiter"'), 'Recruiter segment');
    assert.ok(html.includes('data-mode="hacker"'), 'Hacker segment');
    const js = read('js/app.js');
    assert.ok(js.includes('function setMode(m){'), 'setMode exists');
    assert.ok(js.includes('function syncModePill(){'), 'syncModePill exists');
    assert.ok(js.includes("document.querySelectorAll('#mode-pill button').forEach(b=>b.onclick=()=>setMode(b.dataset.mode)); syncModePill();"), 'pill wired at login and synced');
    assert.ok(js.includes("runCmd(out,'fastfetch')"), 'Hacker mode pre-runs fastfetch in the terminal');
    assert.ok(js.includes("route('readme')"), 'Recruiter mode opens the README');
  });""",
"""  test('top-bar mode pill is removed (mode is picked at login; Quick Settings keeps its Mode pill)', () => {
    const html = read('index.html');
    assert.ok(!html.includes('id="mode-pill"'), 'no mode pill element in the top bar');
    assert.ok(!html.includes('data-mode="recruiter"') && !html.includes('data-mode="hacker"'), 'no Recruiter/Hacker segments in the top bar');
    const css = read('css/styles.css');
    assert.ok(!css.includes('.mode-pill'), 'no mode-pill CSS left');
    assert.ok(!css.includes('#mode-pill'), 'no #mode-pill selector left anywhere in the CSS');
    const js = read('js/app.js');
    assert.ok(js.includes('function setMode(m){'), 'setMode still exists (Quick Settings + login use it)');
    assert.ok(js.includes('function syncModePill(){'), 'syncModePill still exists (safe no-op without the pill)');
    assert.ok(!js.includes("document.querySelectorAll('#mode-pill button').forEach(b=>b.onclick=()=>setMode(b.dataset.mode));"), 'top-bar pill wiring is gone');
    assert.ok(js.includes("runCmd(out,'fastfetch')"), 'Hacker mode pre-runs fastfetch in the terminal');
    assert.ok(js.includes("route('readme')"), 'Recruiter mode opens the README');
    assert.ok(js.includes("pill('mode',icon('shield'),'Mode',mode==='hacker'?'Hacker':'Recruiter',mode==='hacker')"), 'Quick Settings still offers the Mode pill');
  });""")

# --- Step 1 tests: hide rules no longer mention the removed pill ---
rep(T, "    assert.ok(css.includes('body[data-vp=\"cover\"] .menu,body[data-vp=\"cover\"] #search-btn,body[data-vp=\"cover\"] #copilot-btn,body[data-vp=\"cover\"] #mode-pill{display:none}'), 'cover hides menus/search/copilot/mode');",
    "    assert.ok(css.includes('body[data-vp=\"cover\"] .menu,body[data-vp=\"cover\"] #search-btn,body[data-vp=\"cover\"] #copilot-btn{display:none}'), 'cover hides menus/search/copilot');")
rep(T, "    assert.ok(css.includes('body[data-vp=\"fold\"] #search-btn,body[data-vp=\"fold\"] #mode-pill{display:none}'), 'fold hides Search + Mode so the tray is never clipped (audit fix)');",
    "    assert.ok(css.includes('body[data-vp=\"fold\"] #search-btn{display:none}'), 'fold hides Search so the tray is never clipped (audit fix)');")

# --- Step 3 tests: black body rule, presets, sizes, registry, switcher ---
rep(T, "    assert.ok(css.includes('body[data-bg=\"video-rain\"],body[data-bg=\"video-neon\"],body[data-bg=\"video-custom\"]{background:#000}'), 'black body behind videos');",
    "    assert.ok(css.includes('body[data-bg=\"video-gojo\"],body[data-bg=\"video-breach\"],body[data-bg=\"video-breach60\"],body[data-bg=\"video-custom\"]{background:#000}'), 'black body behind videos');")
rep(T, """  test('video presets are local files, small enough for the 40-chunk KV limit', () => {
    assert.ok(exists('public/assets/bg-video-rain.webm'), 'rain video exists');
    assert.ok(exists('public/assets/bg-video-neon.webm'), 'neon video exists');
    assert.ok(exists('public/assets/bg-video-rain.jpg'), 'rain poster exists');
    assert.ok(exists('public/assets/bg-video-neon.jpg'), 'neon poster exists');
    for (const f of ['public/assets/bg-video-rain.webm', 'public/assets/bg-video-neon.webm', 'public/assets/bg-video-gojo.webm', 'public/assets/bg-video-breach.webm']) {
      const bytes = fs.statSync(path.join(ROOT, f)).size;
      assert.ok(bytes < 1800000, f + ' is ' + bytes + ' bytes — under the ~1.8MB (40-chunk) budget');
    }
    const gitignore = read('.gitignore');
    assert.ok(gitignore.includes('public/assets/bg-video-gojo-desktop.mp4'), 'Gojo original is deliberately gitignored (8MB, not served — only the .webm ships)');
    assert.ok(gitignore.includes('public/assets/bg-video-data-breach.mp4'), 'Data Breach original is deliberately gitignored (31MB, not served — only the .webm ships)');
  });""",
"""  test('video presets are local files, small enough for the 80-chunk KV limit (1080p)', () => {
    assert.ok(!exists('public/assets/bg-video-rain.webm'), 'procedural Matrix Rain video is removed');
    assert.ok(!exists('public/assets/bg-video-neon.webm'), 'procedural Neon Grid video is removed');
    assert.ok(!exists('public/assets/bg-video-rain.jpg'), 'procedural rain poster is removed');
    assert.ok(!exists('public/assets/bg-video-neon.jpg'), 'procedural neon poster is removed');
    for (const f of ['public/assets/bg-video-gojo.webm', 'public/assets/bg-video-breach.webm', 'public/assets/bg-video-breach60.webm']) {
      assert.ok(exists(f), f + ' exists');
      const bytes = fs.statSync(path.join(ROOT, f)).size;
      assert.ok(bytes < 3600000, f + ' is ' + bytes + ' bytes — under the ~3.6MB (80-chunk) budget');
    }
    const gitignore = read('.gitignore');
    assert.ok(gitignore.includes('public/assets/bg-video-gojo-desktop.mp4'), 'Gojo original is deliberately gitignored (8MB, not served — only the .webm ships)');
    assert.ok(gitignore.includes('public/assets/bg-video-data-breach.mp4'), 'Data Breach original is deliberately gitignored (31MB, not served — only the .webm ships)');
    assert.ok(gitignore.includes('public/assets/bg-video-data-breach-60fps.mp4'), 'Data Breach 60fps original is deliberately gitignored (30MB, not served — only the .webm ships)');
  });""")
rep(T, "    assert.ok(js.includes(\"const VIDEO_PRESETS={'video-rain':{src:'assets/bg-video-rain.webm',poster:'assets/bg-video-rain.jpg'},'video-neon':{src:'assets/bg-video-neon.webm',poster:'assets/bg-video-neon.jpg'},'video-gojo':{src:'assets/bg-video-gojo.webm',poster:'assets/bg-video-gojo.jpg'},'video-breach':{src:'assets/bg-video-breach.webm',poster:'assets/bg-video-breach.jpg'}}\"), 'video preset registry (incl. user Gojo + Data Breach)');",
    "    assert.ok(js.includes(\"const VIDEO_PRESETS={'video-gojo':{src:'assets/bg-video-gojo.webm',poster:'assets/bg-video-gojo.jpg'},'video-breach':{src:'assets/bg-video-breach.webm',poster:'assets/bg-video-breach.jpg'},'video-breach60':{src:'assets/bg-video-breach60.webm',poster:'assets/bg-video-breach60.jpg'}}\"), 'video preset registry (only the user\\'s three videos)');")
rep(T, """  test('video wallpaper is cheaper to run (40 chunks, idle canvas, lighter blur)', () => {
    const worker = read('scripts/kv-worker.js');
    assert.ok(worker.includes('for (let i = 0; i < 40; i++)'), 'worker reassembles up to 40 chunks (~1.8MB) so 720p videos fit');""",
"""  test('video wallpaper is cheaper to run (80 chunks, idle canvas, lighter blur)', () => {
    const worker = read('scripts/kv-worker.js');
    assert.ok(worker.includes('for (let i = 0; i < 80; i++)'), 'worker reassembles up to 80 chunks (~3.6MB) so 1080p videos fit');""")
rep(T, '    assert.ok(js.includes("const BG_ORDER=[\'assassin\',\'hacker\',\'anime\',\'skull\',\'mystic\',\'itachi\',\'video-rain\',\'video-neon\',\'video-gojo\',\'video-breach\'];"), \'single cycle order incl. videos\');',
    '    assert.ok(js.includes("const BG_ORDER=[\'assassin\',\'hacker\',\'anime\',\'skull\',\'mystic\',\'itachi\',\'video-gojo\',\'video-breach\',\'video-breach60\'];"), \'single cycle order incl. videos\');')
rep(T, "    assert.ok(js.includes('<option value=\"video-rain\">Matrix Rain — video</option>'), 'Settings offers Matrix Rain video');\n    assert.ok(js.includes('<option value=\"video-neon\">Neon Grid — video</option>'), 'Settings offers Neon Grid video');",
    "    assert.ok(js.includes('<option value=\"video-breach60\">Data Breach 60fps — live wallpaper</option>'), 'Settings offers the user\\'s Data Breach 60fps video');\n    assert.ok(!js.includes('<option value=\"video-rain\">') && !js.includes('<option value=\"video-neon\">'), 'Settings no longer offers the procedural videos');")

# --- New run-6 describe block (appended at the end) ---
with open(T, 'a') as f:
    f.write('''
describe('run 6 — tooltip clamp, top-bar mode pill gone, procedural videos gone, white-flash fix, 1080p', () => {
  test('dock tooltip is clamped inside the viewport (no overflow on hover)', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("const hw=tip.offsetWidth/2; tip.style.left=Math.max(hw+8,Math.min(innerWidth-hw-8,r.left+r.width/2))+'px';"), 'tooltip left is clamped to [half-width+8, innerWidth-half-width-8]');
    assert.ok(js.includes("tip.textContent=b.title; tip.style.top=(r.top-8)+'px'; tip.classList.add('show');"), 'tooltip text/top set before measuring its width');
  });
  test('no white flash on the first wallpaper change: dark fallback + preload', () => {
    const css = read('css/styles.css');
    for (const name of ['itachi', 'assassin', 'hacker', 'anime', 'skull', 'mystic']) {
      assert.ok(css.includes('body[data-bg="' + name + '"]{background:#0b0b0e url('), name + ' has a dark background colour behind its image');
    }
    const js = read('js/app.js');
    assert.ok(js.includes("function bgImageUrlFor(s)"), 'photo URL helper exists');
    assert.ok(js.includes("function setWallpaper(style)"), 'preload helper exists');
    assert.ok(js.includes("const my=++wallpaperSeq;"), 'only the latest requested wallpaper applies (rapid-cycle guard)');
    assert.ok(js.includes("setTimeout(go,1500);"), 'a slow load never blocks the switch for more than 1.5s');
    assert.ok(js.includes("const next=BG_ORDER[(i+1)%BG_ORDER.length]; setWallpaper(next);"), 'wallpaper cycling preloads before swapping');
    assert.ok(js.includes("bgStyle.onchange=()=>{ setWallpaper(bgStyle.value); syncBgUrlRow(); };"), 'Settings background change preloads before swapping');
    assert.ok(js.includes("ciago_bg_v28"), 'a v28 migration moves a saved procedural-video style to the user\\'s Gojo video');
  });
  test('procedural videos are fully gone from the site code', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    const html = read('index.html');
    assert.ok(!js.includes('bg-video-rain') && !js.includes('bg-video-neon'), 'no rain/neon file references in the app JS (the v28 migration names only the style keys)');
    assert.ok(!css.includes('video-rain') && !css.includes('video-neon'), 'no rain/neon in the CSS');
    assert.ok(!html.includes('video-rain') && !html.includes('video-neon'), 'no rain/neon in the HTML');
    assert.ok(js.includes("videoPosterFor(s){ return (VIDEO_PRESETS[s] ? VIDEO_PRESETS[s].poster : VIDEO_PRESETS['video-gojo'].poster); }"), 'poster fallback points at the user\\'s Gojo video, not the removed rain preset');
  });
  test('Conky edge label is not truncated', () => {
    const js = read('js/app.js');
    assert.ok(!js.includes("Edge colo</span>"), 'the truncated "Edge colo" label is gone');
    assert.ok(js.includes("'<div class=\\"row\\"><span>Edge</span><b>'"), 'Conky shows a short "Edge" label');
  });
  test('1080p video files are really 1920x1080', () => {
    const { execSync } = require('child_process');
    for (const f of ['public/assets/bg-video-gojo.webm', 'public/assets/bg-video-breach.webm', 'public/assets/bg-video-breach60.webm']) {
      const probe = execSync('ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 ' + path.join(ROOT, f)).toString().trim();
      assert.ok(probe === '1920,1080', f + ' is ' + probe + ', expected 1920,1080');
    }
  });
});
''')

print("run-6 test updates applied")
