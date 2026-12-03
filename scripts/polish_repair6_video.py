#!/usr/bin/env python3
"""Repair 6 follow-up (user, 2026-12-03 20:22 IST): video wallpapers
take 5+ seconds to start moving.

Root cause, two parts:
1. <video preload="metadata"> — the browser only fetched the video
   headers up front, so on switch it had to download 2-3.4 MB of
   .webm from scratch before the first frame moved.
2. The worker served every static asset (including .webm) with
   `cache-control: no-store`, so the browser never cached the
   videos — every switch re-downloaded them.

Fix:
- preload="auto" on #bg-video: the current video's media starts
  downloading at page load.
- prefetchVideoWallpapers() after entering the OS: the other two
  video wallpapers are fetched on idle (skipped on save-data), so
  switching to any of them plays from the browser cache.
- The worker serves .webm/.mp4 with `public, max-age=31536000,
  immutable` (those files never change under the same name);
  everything else keeps no-store so deploys stay fresh.
Also fixes the Repair 6 test error at tests/test.js:1388
(`html is not defined` in the mobile widgets test).
"""
import io

def patch(path, old, new, n=1):
    s = io.open(path, encoding='utf-8').read()
    if old not in s:
        if new in s:
            print('already:', old[:60].replace('\n', ' '))
            return
        raise AssertionError('NOT FOUND in %s: %s' % (path, old[:90]))
    s = s.replace(old, new, n)
    io.open(path, 'w', encoding='utf-8').write(s)
    print('patched', path, '::', old[:60].replace('\n', ' '))

# 1. test error: the mobile widgets test uses `html` without defining it
patch('tests/test.js',
      "    const css = read('css/styles.css');\n    const js = read('js/app.js');\n    assert.ok(!html.includes('id=\"widgets\"'), 'there is no widgets column to hide — it is gone on every profile');",
      "    const css = read('css/styles.css');\n    const js = read('js/app.js');\n    const html = read('index.html');\n    assert.ok(!html.includes('id=\"widgets\"'), 'there is no widgets column to hide — it is gone on every profile');")

# 2. preload the background video's media, not just its metadata
patch('index.html',
      '<video id="bg-video" autoplay loop muted playsinline preload="metadata" aria-hidden="true"></video>',
      '<video id="bg-video" autoplay loop muted playsinline preload="auto" aria-hidden="true"></video>')

# 3. prefetch the other video wallpapers on idle after entering the OS
patch('js/app.js',
      "function maybePlayVideo(){ const v=document.getElementById('bg-video'); if(!v) return; if(videoShouldPlay()){ const p=v.play(); if(p && p.catch) p.catch(()=>{}); } else v.pause(); }",
      """function maybePlayVideo(){ const v=document.getElementById('bg-video'); if(!v) return; if(videoShouldPlay()){ const p=v.play(); if(p && p.catch) p.catch(()=>{}); } else v.pause(); }
function prefetchVideoWallpapers(){
  try{
    if(navigator.connection && navigator.connection.saveData) return;
    const cur=videoSrcFor(bgSettings.style);
    const go=()=>{ Object.values(VIDEO_PRESETS).forEach(p=>{ if(p.src && p.src!==cur) fetch(p.src).catch(()=>{}); }); };
    if('requestIdleCallback' in window) requestIdleCallback(go, {timeout:8000});
    else setTimeout(go, 4000);
  }catch(e){}
}""")
patch('js/app.js',
      "  renderWidgets();\n  fetchSysinfo(true).then(s=>{",
      "  renderWidgets();\n  prefetchVideoWallpapers();\n  fetchSysinfo(true).then(s=>{")

# 4. worker: videos are immutable, cache them for a year
patch('scripts/kv-worker.js',
      '      ".webm": "video/webm",\n      ".mp4": "video/mp4",\n    };',
      '      ".webm": "video/webm",\n      ".mp4": "video/mp4",\n    };\n    const IMMUTABLE_MEDIA = new Set([".webm", ".mp4"]); /* Repair 6: video wallpapers never change under the same name — let the browser cache them */\n    function cacheHdr(ext){ return IMMUTABLE_MEDIA.has(ext) ? "public, max-age=31536000, immutable" : "no-store"; }')
patch('scripts/kv-worker.js',
      'return new Response(b64ToBytes(b64), { headers: { "content-type": types[path.slice(path.lastIndexOf("."))] || "application/octet-stream", "cache-control": "no-store" } });',
      'return new Response(b64ToBytes(b64), { headers: { "content-type": types[path.slice(path.lastIndex("."))] || "application/octet-stream", "cache-control": cacheHdr(path.slice(path.lastIndexOf("."))) } });')
patch('scripts/kv-worker.js',
      'return new Response(b64ToBytes(b64), { headers: { "content-type": types[ext2] || "text/plain; charset=utf-8", "cache-control": "no-store" } });',
      'return new Response(b64ToBytes(b64), { headers: { "content-type": types[ext2] || "text/plain; charset=utf-8", "cache-control": cacheHdr(ext2) } });')
patch('scripts/kv-worker.js',
      'return new Response(val, { headers: { "content-type": types[ext] || "text/plain; charset=utf-8", "cache-control": "no-store" } });',
      'return new Response(val, { headers: { "content-type": types[ext] || "text/plain; charset=utf-8", "cache-control": cacheHdr(ext) } });')

# 5. new Repair 6 tests (tray, widgets, dock, icons, video fast start)
s = io.open('tests/test.js', encoding='utf-8').read()
s += """
describe('Repair round 6 (user, 2026-12-03 20:10 IST): Windows tray, no widgets, hidden left dock, real icons', () => {
  test('tray is Windows-style: no power icon, clock before bell, two-line clock, whole-pill hover', () => {
    const html = read('index.html'); const css = read('css/styles.css'); const js = read('js/app.js');
    assert.ok(!html.includes('id="tray-power"'), 'no power icon in the tray');
    assert.ok(!js.includes('tray-power'), 'updateTray no longer fills a power icon');
    assert.ok(html.indexOf('id="tray"') < html.indexOf('id="clock"') && html.indexOf('id="clock"') < html.indexOf('id="tray-bell"'), 'order is tray pill, clock, bell');
    assert.ok(html.includes('id="clock-time"') && html.includes('id="clock-date"'), 'clock has time + date spans');
    assert.ok(js.includes("$('#clock-time')") && js.includes("$('#clock-date')"), 'clock() fills both spans');
    assert.ok(css.includes('#tray.tb-pill:hover{background:rgba(255,255,255,.15)}'), 'whole-pill hover');
  });
  test('no widgets on screen: rail, toggle, interval and recovery lines are gone', () => {
    const html = read('index.html'); const js = read('js/app.js'); const css = read('css/styles.css');
    assert.ok(!html.includes('id="widgets"'), 'no widgets rail in the markup');
    assert.ok(!js.includes('id="set-widget"'), 'no Settings widget toggle');
    assert.ok(js.includes('const widgetsRail=0;'), 'centred windows use the full viewport');
    assert.ok(!js.includes('setInterval(()=>{ refreshConky(); }'), 'no 2-minute Conky refresh interval');
    assert.ok(!js.includes('conkySessionOff=true'), 'recovery no longer touches widgets');
    assert.ok(!css.includes('#widgets{') && !css.includes('#conky'), 'no widgets CSS left');
  });
  test('hidden left RocketDock: sliver, slide-out, magnification, desktop items, desktop icons hidden', () => {
    const html = read('index.html'); const css = read('css/styles.css'); const js = read('js/app.js');
    assert.ok(html.includes('id="side-dock"'), 'the dock container exists');
    assert.ok(css.includes('#side-dock{position:fixed;left:0;top:50%;transform:translate(calc(-100% + 5px),-50%)'), 'the dock hides at the left edge showing only a 5px line');
    assert.ok(css.includes('#side-dock.open{transform:translate(0,-50%)}'), 'hover slides the dock out');
    assert.ok(js.includes('function renderSideDock()'), 'the dock renders from the desktop items');
    assert.ok(js.includes('renderSideDock();'), 'desktop changes re-render the dock');
    assert.ok(js.includes("dock.addEventListener('mousemove'"), 'mousemove drives the RocketDock magnification');
    assert.ok(js.includes('1+0.55*Math.max(0,1-d/110)'), 'icons grow near the cursor and shrink away from it');
    assert.ok(js.includes('openDesktopItem(path)'), 'a dock click opens the item');
    assert.ok(css.includes('#desktop-icons{display:none}'), 'the desktop icons are hidden — the dock is where they live now');
  });
  test('real icons: macOS app icons + Windows folder/file icons, with attribution', () => {
    const js = read('js/app.js'); const css = read('css/styles.css');
    assert.ok(js.includes('const APP_ICON_IMG='), 'the macOS icon map exists');
    assert.ok(js.includes("files:'icons/mac/finder.png'") && js.includes("terminal:'icons/mac/terminal.png'"), 'Finder and Terminal map to the real mac icons');
    assert.ok(js.includes('aero-img'), 'aeroIcon returns the image tile when a real icon exists');
    assert.ok(css.includes('.aero-ico.aero-img img{'), 'the image fills the squircle tile');
    assert.ok(js.includes('function fileIconImg('), 'folders and file types map to the Windows icons');
    assert.ok(js.includes('icons/win/drive.png'), 'the This PC drive uses the real Windows drive icon');
    assert.ok(js.includes('fileGridIcon(f, isDir)'), 'the Files grid uses the Windows file icons');
    for (const f of ['public/icons/mac/finder.png', 'public/icons/mac/terminal.png', 'public/icons/mac/vscode.png', 'public/icons/mac/stats.png', 'public/icons/mac/spotify.png', 'public/icons/mac/github.png', 'public/icons/mac/calendar.png', 'public/icons/mac/obsidian.png', 'public/icons/mac/chatgpt.png', 'public/icons/mac/raycast.png', 'public/icons/win/folder.png', 'public/icons/win/folder-projects.png', 'public/icons/win/desktop.png', 'public/icons/win/drive.png', 'public/icons/win/pdf.png', 'public/icons/win/markdown.png', 'public/icons/win/json.png', 'public/icons/win/notepad.png', 'public/icons/win/trash.png', 'public/icons/win/settings.png']) assert.ok(exists(f), 'missing icon file: ' + f);
    assert.ok(exists('public/icons/ATTRIBUTION.md'), 'the icon sources and licences are credited');
  });
  test('video wallpapers start fast: media preloads, other videos prefetched, worker caches videos immutable', () => {
    const html = read('index.html'); const js = read('js/app.js'); const worker = read('scripts/kv-worker.js');
    assert.ok(html.includes('preload="auto"'), 'the background video preloads its media, not just metadata');
    assert.ok(!html.includes('preload="metadata"'), 'no metadata-only preload left');
    assert.ok(js.includes('function prefetchVideoWallpapers()'), 'the other video wallpapers are prefetched after boot');
    assert.ok(js.includes('prefetchVideoWallpapers();'), 'the prefetch runs when entering the OS');
    assert.ok(worker.includes('IMMUTABLE_MEDIA'), 'the worker marks video assets immutable');
    assert.ok(worker.includes('".webm"') && worker.includes('max-age=31536000, immutable'), 'webm videos are served with a year-long immutable cache');
  });
});
"""
io.open('tests/test.js', 'w', encoding='utf-8').write(s)
print('repair 6 video fix + tests done')
