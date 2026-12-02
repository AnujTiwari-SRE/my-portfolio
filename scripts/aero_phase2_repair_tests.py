#!/usr/bin/env python3
"""Aero Phase 2 repair tests: pin the browser-verification fixes so they cannot
regress. Run from ~/workspace/ciago-os-portfolio."""
import sys

P = 'tests/test.js'
s = open(P).read()
def rep(old, new, count=1):
    global s
    n = s.count(old)
    if n == 0:
        print('FAIL: not found:', old[:90].replace('\n','\\n')); sys.exit(1)
    if n != count:
        print(f'FAIL: found {n}x, expected {count}x:', old[:90].replace('\n','\\n')); sys.exit(1)
    s = s.replace(old, new)
    print('ok:', old[:60].replace('\n','\\n'))

# (The .88 -> .78 window-glass needle update was applied directly above.)
# The notify dedupe test pins the old title+body form; update it for the edge key.
rep("""    assert.ok(js.includes("if(NOTIFS.some(x=>x.title===n.title && x.body===n.body)) return showToastEl(n);"), 'an identical notification is shown once and not re-saved');""",
"""    assert.ok(js.includes("const nkey=n.category==='edge'?n.title:n.title+'|'+n.body;"), 'an "Edge connected" event dedupes by title (the colo varies, same event); others by title+body');
    assert.ok(js.includes("if(NOTIFS.some(x=>(x.category==='edge'?x.title:x.title+'|'+x.body)===nkey)) return showToastEl(n);"), 'an identical notification is shown once and not re-saved');
    assert.ok(js.includes('One-time dedupe of notifications stored before the fix'), 'a one-time cleanup dedupes the notifications already stored in the browser');""")

new_tests = '''
describe('Aero Phase 2 repair: browser verification 2026-12-02 ~17:04 IST', () => {
  test('Files sets its title on .win-title-text, not the first span (traffic lights survive)', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("win.querySelector('.win-title-text').textContent = 'File Manager — '+path;"), 'renderFiles targets the centred title span');
    assert.ok(!js.includes("win.querySelector('.win-title span').textContent = 'File Manager"), 'the old selector wiped the traffic-light buttons out of the title bar');
    assert.ok(js.includes("windows[id].querySelector('.win-title-text').textContent"), 'System Monitor reads the window title from .win-title-text too');
  });
  test('Terminal header-left sits after the traffic lights, title clears it', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('.term-hdr-left{position:absolute;left:76px;top:0;bottom:0;display:flex;align-items:center;gap:8px}'), 'the new-tab + theme pill group is absolutely positioned after the lights (12+14+8+14+8+14=70px)');
    assert.ok(css.includes('.term-window .win-title-text{left:186px}'), 'the terminal title starts right of the header-left group so the "Kali Dark" pill never overlaps the green light');
  });
  test('the Terminal inner layer is translucent so the glass shows through', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('#term.term-kali{background:rgba(19,21,26,.55);'), 'the Kali terminal layer is 55% opaque, not 92%');
    assert.ok(css.includes('#term.term-adwaita{background:rgba(24,24,27,.55)}'), 'the Adwaita terminal layer is 55% opaque, not fully opaque');
  });
  test('the generic file icon is a document, not a folder', () => {
    const js = read('js/app.js');
    const doc = js.match(/'doc':'<svg[^>]*><path fill="currentColor" d="([^"]+)"/);
    const file = js.match(/'file':'<svg[^>]*><path fill="currentColor" d="([^"]+)"/);
    assert.ok(doc && file, 'doc and file icons must both be defined');
    assert.ok(file[1] === doc[1], 'the file icon uses the document shape (folded corner), not the folder shape');
  });
  test('long file names wrap in the Files grid', () => {
    const css = read('css/styles.css');
    assert.ok(css.includes('.file-item{') && css.includes('overflow-wrap:break-word'), 'file names like Anuj_Resume.pdf wrap instead of overflowing the grid cell');
  });
});
'''
s = s.rstrip() + '\n' + new_tests
open(P, 'w').write(s)
print('PATCH OK — repair tests added')
