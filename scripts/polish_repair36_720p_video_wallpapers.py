#!/usr/bin/env python3
"""Repair 36: 720p video wallpapers on phones/tablets, 1080p on desktop (lag fix).

- Adds a src720 field to each VIDEO_PRESETS entry (the 720p re-encodes).
- Adds useLowResVideo() (true on coarse pointers or widths <=1199, false in Node).
- videoSrcFor() routes to src720 when low-res, else the 1080p src.
  This single change routes the <video> element AND the prefetch.
- Updates the test that asserts the exact VIDEO_PRESETS string.
- Appends a Repair 36 describe block to tests/test.js.

The three 720p files are copied into public/assets/ by cp (not by this script)
and committed as binary files.
"""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
JS = ROOT / "js" / "app.js"
TESTS = ROOT / "tests" / "test.js"


def replace(path, old, new, count=1):
    text = path.read_text()
    n = text.count(old)
    assert n == count, f"{path}: expected {count} occurrence(s) of {old[:80]!r}, found {n}"
    path.write_text(text.replace(old, new))
    print(f"patched {path.name}: {old[:60]!r} -> {new[:60]!r}")


def main():
    # --- 1. VIDEO_PRESETS: add src720 to each entry ---
    old_presets = (
        "const VIDEO_PRESETS={'video-gojo':{src:'assets/bg-video-gojo.webm',poster:'assets/bg-video-gojo.jpg'},"
        "'video-breach':{src:'assets/bg-video-breach.webm',poster:'assets/bg-video-breach.jpg'},"
        "'video-breach60':{src:'assets/bg-video-breach60.webm',poster:'assets/bg-video-breach60.jpg'}};"
    )
    new_presets = (
        "const VIDEO_PRESETS={'video-gojo':{src:'assets/bg-video-gojo.webm',src720:'assets/bg-video-gojo-720p.webm',poster:'assets/bg-video-gojo.jpg'},"
        "'video-breach':{src:'assets/bg-video-breach.webm',src720:'assets/bg-video-breach-720p.webm',poster:'assets/bg-video-breach.jpg'},"
        "'video-breach60':{src:'assets/bg-video-breach60.webm',src720:'assets/bg-video-breach60-720p.webm',poster:'assets/bg-video-breach60.jpg'}};"
    )
    replace(JS, old_presets, new_presets)

    # --- 2. useLowResVideo() helper + videoSrcFor() routing ---
    old_srcfor = (
        "function videoSrcFor(s){ return s==='video-custom' ? (bgSettings.videoUrl||'') : "
        "(VIDEO_PRESETS[s] ? VIDEO_PRESETS[s].src : ''); }"
    )
    new_srcfor = (
        "function useLowResVideo(){ try{ if(typeof window==='undefined' || !window.matchMedia) return false; "
        "return window.matchMedia('(pointer: coarse)').matches || window.innerWidth<=1199; }catch(e){ return false; } }\n"
        "function videoSrcFor(s){ if(s==='video-custom') return bgSettings.videoUrl||''; const p=VIDEO_PRESETS[s]; "
        "if(!p) return ''; return (useLowResVideo() && p.src720) ? p.src720 : p.src; }"
    )
    replace(JS, old_srcfor, new_srcfor)

    # --- 3. Update the test that asserts the exact VIDEO_PRESETS string ---
    old_test = (
        "    assert.ok(js.includes(\"const VIDEO_PRESETS={'video-gojo':{src:'assets/bg-video-gojo.webm',poster:'assets/bg-video-gojo.jpg'},"
        "'video-breach':{src:'assets/bg-video-breach.webm',poster:'assets/bg-video-breach.jpg'},"
        "'video-breach60':{src:'assets/bg-video-breach60.webm',poster:'assets/bg-video-breach60.jpg'}}\"), "
        "'video preset registry (only the user\\'s three videos)');"
    )
    new_test = (
        "    assert.ok(js.includes(\"const VIDEO_PRESETS={'video-gojo':{src:'assets/bg-video-gojo.webm',src720:'assets/bg-video-gojo-720p.webm',poster:'assets/bg-video-gojo.jpg'},"
        "'video-breach':{src:'assets/bg-video-breach.webm',src720:'assets/bg-video-breach-720p.webm',poster:'assets/bg-video-breach.jpg'},"
        "'video-breach60':{src:'assets/bg-video-breach60.webm',src720:'assets/bg-video-breach60-720p.webm',poster:'assets/bg-video-breach60.jpg'}}\"), "
        "'video preset registry (only the user\\'s three videos, each with a 720p file)');"
    )
    replace(TESTS, old_test, new_test)

    # --- 4. Append the Repair 36 describe block ---
    block = """
// ------------------------------------------------ Repair round 36 (2026-12-04)
describe('Repair round 36: 720p video wallpapers on phones/tablets, 1080p on desktop (lag fix)', ()=>{
  const js = read('js/app.js');
  test('every preset has a 720p file and the 720p files are real VP9 1280x720', ()=>{
    for (const f of ['public/assets/bg-video-gojo-720p.webm', 'public/assets/bg-video-breach-720p.webm', 'public/assets/bg-video-breach60-720p.webm']) {
      assert.ok(exists(f), f + ' exists');
      const bytes = fs.statSync(path.join(ROOT, f)).size;
      assert.ok(bytes < 2000000, f + ' is ' + bytes + ' bytes — under 2MB');
    }
    const { execSync } = require('child_process');
    for (const f of ['public/assets/bg-video-gojo-720p.webm', 'public/assets/bg-video-breach-720p.webm', 'public/assets/bg-video-breach60-720p.webm']) {
      const probe = execSync('ffprobe -v error -select_streams v:0 -show_entries stream=codec_name,width,height -of csv=p=0 ' + path.join(ROOT, f)).toString().trim();
      assert.ok(probe === 'vp9,1280,720', f + ' is ' + probe + ', expected vp9,1280,720');
    }
  });
  test('useLowResVideo is true on phones/tablets and false on desktop', ()=>{
    assert.ok(js.includes("function useLowResVideo(){"), 'the helper exists');
    assert.ok(js.includes("matchMedia('(pointer: coarse)').matches"), 'coarse pointers (phones/tablets) get the low-res video');
    assert.ok(js.includes('window.innerWidth<=1199'), 'narrow widths (phones/tablets, <=1199px) get the low-res video');
    assert.ok(js.includes("typeof window==='undefined'"), 'the helper returns false in Node (no window)');
  });
  test('videoSrcFor returns the 720p file when low-res and the 1080p file when not', ()=>{
    assert.ok(js.includes("function videoSrcFor(s){"), 'videoSrcFor exists');
    assert.ok(js.includes('useLowResVideo() && p.src720'), 'videoSrcFor routes to src720 when low-res');
    assert.ok(js.includes('src720:'), 'every preset carries a src720 field');
    assert.ok(js.includes("'assets/bg-video-gojo-720p.webm'"), 'Gojo has a 720p file');
    assert.ok(js.includes("'assets/bg-video-breach-720p.webm'"), 'Data Breach has a 720p file');
    assert.ok(js.includes("'assets/bg-video-breach60-720p.webm'"), 'Data Breach 60fps has a 720p file');
  });
  test('the 1080p files and the posters are unchanged', ()=>{
    for (const f of ['public/assets/bg-video-gojo.webm', 'public/assets/bg-video-breach.webm', 'public/assets/bg-video-breach60.webm']) {
      assert.ok(exists(f), f + ' still exists');
    }
    assert.ok(js.includes("src:'assets/bg-video-gojo.webm'"), 'Gojo 1080p src unchanged');
    assert.ok(js.includes("src:'assets/bg-video-breach.webm'"), 'Data Breach 1080p src unchanged');
    assert.ok(js.includes("src:'assets/bg-video-breach60.webm'"), 'Data Breach 60fps 1080p src unchanged');
    assert.ok(js.includes("poster:'assets/bg-video-gojo.jpg'"), 'Gojo poster unchanged');
    assert.ok(js.includes("videoPosterFor(s){ return (VIDEO_PRESETS[s] ? VIDEO_PRESETS[s].poster : VIDEO_PRESETS['video-gojo'].poster); }"), 'the poster helper is unchanged');
  });
  test('the video motion stays on phones — nothing is removed', ()=>{
    assert.ok(js.includes("function videoShouldPlay(){ return isVideoBg(bgSettings.style) && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches; }"), 'videoShouldPlay is unchanged (video still plays on phones)');
    assert.ok(js.includes("if(window.matchMedia('(pointer: coarse)').matches) return; /* Repair 19"), 'the prefetch still skips phones');
    assert.ok(js.includes('Object.values(VIDEO_PRESETS).forEach'), 'desktop prefetch of the other videos still exists');
  });
});
"""
    text = TESTS.read_text()
    assert "Repair round 36" not in text, "Repair 36 block already present"
    TESTS.write_text(text.rstrip("\n") + "\n" + block)
    print("appended Repair 36 describe block to tests/test.js")


if __name__ == "__main__":
    main()
    print("Repair 36 patch applied.")
