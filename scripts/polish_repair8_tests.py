#!/usr/bin/env python3
"""Repair 8 tests: window animations + dock redesign + stale-chunk fix."""
import sys

PATH = "tests/test.js"
s = open(PATH).read()
assert s.rstrip().endswith("});"), "unexpected test file tail"
block = r"""
describe('Repair round 8 (user, 2026-12-03 21:53 IST): GNOME/Fedora window animations + dock redesign + stale-chunk fix', () => {
  test('genie minimize/restore funnels to the window\u2019s own dock icon', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('function geniePoly(r, tx, ty, p)'), 'a funnel polygon builder exists');
    assert.ok(js.includes('function genieMinimize(id)') && js.includes('function genieRestore(id)'), 'minimize and restore both run the genie');
    assert.ok(js.includes('function dockIconCenterFor(id)'), 'the funnel targets the window\u2019s own taskbar icon');
    assert.ok(js.includes("el.style.clipPath=geniePoly(r,t.x,t.y,cur)"), 'the funnel is a clip-path, not a plain scale');
    assert.ok(js.includes("el.querySelector('[data-a=\"min\"]').onclick=()=>genieMinimize(id)"), 'the minimize button runs the genie');
    assert.ok(!js.includes("el.classList.add('genie')"), 'the old fake genie class (plain shrink) is gone');
    assert.ok(js.includes('const DUR=800'), 'the genie takes ~800ms like the recording, not a snap');
  });
  test('wobbly drag lags the pointer on a spring and settles flat, no bounce', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('function wobbleState()') && js.includes('function wobbleLoop(el,w)'), 'a wobble spring exists');
    assert.ok(js.includes('const k=200, c=28'), 'the spring is critically damped (no bounce, like the video)');
    assert.ok(js.includes("rotate('+rot.toFixed(2)+'deg) skewX('+sk.toFixed(2)+'deg)"), 'the window shears and tilts with its velocity');
    assert.ok(js.includes('function wobbleCommitTop(el, ox, oy)'), 'a mid-settle drag commits the visual offset first, so it never jumps');
    assert.ok(js.includes("el.style.transformOrigin=(((sx-r.left)/r.width*100).toFixed(1))+'% '"), 'the wobble pivots around the grab point');
  });
  test('maximize / unmaximize is a FLIP spring with a slight wobble', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('function toggleMaxSpring(id)'), 'a spring maximize helper exists');
    assert.ok(js.includes("el.querySelector('[data-a=\"max\"]').onclick=()=>toggleMaxSpring(id)"), 'the maximize button uses it');
    assert.ok(js.includes("rotate(-0.5deg)") && js.includes("rotate(0.3deg)"), 'the maximize overshoots with a slight wobble');
    assert.ok(js.includes("easing:'cubic-bezier(0.34,1.35,0.64,1)'"), 'the spring ease overshoots a touch');
  });
  test('open / close are quick scale + fade through the animation API, interruptible', () => {
    const js = read('js/app.js');
    assert.ok(js.includes('function animWinIn(el)'), 'open is a WAAPI scale+fade');
    assert.ok(js.includes("duration:220") && js.includes("duration:180"), 'open ~220ms, close ~180ms (quick, like the video)');
    assert.ok(js.includes('el._closeTimer=setTimeout'), 'close keeps a timer that a re-open can cancel');
    assert.ok(js.includes("if(el._closeTimer) clearTimeout(el._closeTimer)"), 're-opening mid-close cancels the removal and revives the window');
    assert.ok(!js.includes('@keyframes winIn') && !js.includes('.window.genie{'), 'the old CSS winIn/winOut/genie animations are gone');
  });
  test('overview: windows fly into a flat grid, tilting only mid-transition', () => {
    const js = read('js/app.js'); const html = read('index.html'); const css = read('css/styles.css');
    assert.ok(js.includes('function openOverview()') && js.includes('function closeOverview(focusId)') && js.includes('function toggleOverview()'), 'the overview opens, closes and toggles');
    assert.ok(html.includes('id="task-overview"') && html.includes('id="overview"') && html.includes('id="ov-search"'), 'the taskbar button, overlay and search exist');
    assert.ok(js.includes("rotateY('+tilt+'deg) rotateX(4deg)"), 'windows tilt in 3D during the transition');
    assert.ok(js.includes("{transform:'translate('+tx.toFixed(1)+'px,'+ty.toFixed(1)+'px) scale('+sc.toFixed(3)+')',offset:1}"), 'the final overview state is flat (no tilt), like the recording');
    assert.ok(js.includes("if(id==='overview') return toggleOverview();"), 'route() opens the overview');
    assert.ok(css.includes('#windows{perspective:1400px}'), 'the window layer has perspective for the 3D tilt');
    assert.ok(js.includes("if(e.key==='Escape')") && js.includes('closeOverview()'), 'Esc closes the overview');
  });
  test('dock redesign: frosted-glass handle with a thin accent line and a chevron that flips', () => {
    const html = read('index.html'); const css = read('css/styles.css'); const js = read('js/app.js');
    assert.ok(html.includes('<svg viewBox="0 0 10 14"'), 'the handle chevron is a crisp SVG, not a text character');
    assert.ok(!html.includes('<div id="side-dock-handle" aria-hidden="true">'), 'the old text-chevron handle is gone');
    assert.ok(css.includes('#side-dock-handle{position:absolute;right:0;top:50%;transform:translateY(-50%);width:16px;height:76px;display:flex;align-items:center;justify-content:center;background:rgba(35,38,51,.72)'), 'the handle is frosted glass, the same material as the panel');
    assert.ok(css.includes('#side-dock-handle::before') && css.includes('width:2px'), 'only a thin 2px gradient accent line remains');
    assert.ok(css.includes('#side-dock.open #side-dock-handle svg{transform:rotate(180deg)}'), 'the chevron flips to point left when the dock is open');
    assert.ok(css.includes('.sd-cap{') && js.includes('<div class="sd-cap">Applications</div>'), 'the open dock has an Applications caption');
    assert.ok(css.includes('transition:transform .38s cubic-bezier(.34,1.25,.64,1)'), 'the dock slides out with a slight spring');
  });
  test('uploader deletes stale trailing chunks when a file shrinks', () => {
    const py = read('scripts/kv_upload.py');
    assert.ok(py.includes('def delete_stale_chunks(token, account, base, new_count)'), 'a stale-chunk deleter exists');
    assert.ok(py.includes('def delete_value(token, account, key)'), 'a KV DELETE helper exists');
    assert.ok(py.includes('gone = delete_stale_chunks(token, account, base, len(g))'), 'every changed chunked file is checked after upload');
    assert.ok(py.includes('if tail.isdigit() and int(tail) >= new_count'), 'only chunks at or past the new count are deleted');
  });
});
"""
open(PATH, "w").write(s.rstrip() + "\n" + block)
print("polish_repair8_tests: ok")
