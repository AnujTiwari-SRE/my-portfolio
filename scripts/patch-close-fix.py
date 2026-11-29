#!/usr/bin/env python3
"""Close-button fix (user, 2026-11-29): closing a window (or a terminal
tab) often needed several clicks.

Root cause, from reading openWindow: the titlebar drag guard was
`if(e.target.tagName==='BUTTON')return;` — but the min/max/close buttons
contain an SVG icon, so a click on the x glyph targets the <svg>/<path>,
NOT the <button>. The guard failed, a drag started, and the drag moved
the window a pixel or two while the mouse was down, so the browser never
fired the button's click (mousedown and mouseup landed on different
elements). The user had to click again — and only a perfectly still click
worked.

Fix:
- The guard now uses `e.target.closest('button')`, which catches clicks
  on the SVG/path inside a button.
- The drag now arms on mousedown but only starts after the pointer moves
  more than 3px, so a plain click can never move the window and swallow
  itself. The drag float (scale 1.012 + shadow) now begins when the drag
  actually starts, which is the standard behaviour.
- The terminal tab close x gets padding (it was a bare glyph, easy to
  miss on a trackpad, so a click on it often just switched tabs).
Run: python3 scripts/patch-close-fix.py
"""


def patch(path, old, new):
    s = open(path).read()
    if old not in s:
        raise SystemExit(f"PATCH FAIL: {path}: needle not found:\n{old[:140]}")
    open(path, "w").write(s.replace(old, new, 1))
    print(f"patched {path}")


# 1. Guard: closest('button') catches the SVG icon inside the button.
patch("js/app.js",
      "  bar.addEventListener('mousedown',e=>{ if(e.target.tagName==='BUTTON')return; drag=true; sx=e.clientX; sy=e.clientY; ox=el.offsetLeft; oy=el.offsetTop; lastX=e.clientX; el.classList.add('dragging'); el.style.transform='scale(1.012)'; });",
      "  bar.addEventListener('mousedown',e=>{ if(e.target.closest('button'))return; dragArmed=true; sx=e.clientX; sy=e.clientY; ox=el.offsetLeft; oy=el.offsetTop; lastX=e.clientX; });")

# 2. Declare the arming flag next to `drag`.
patch("js/app.js",
      "  const bar=el.querySelector('.win-title'); let sx,sy,ox,oy,drag=false,snapSide=null,lastX=0;",
      "  const bar=el.querySelector('.win-title'); let sx,sy,ox,oy,drag=false,dragArmed=false,snapSide=null,lastX=0;")

# 3. Start the drag only after the pointer moves more than 3px.
patch("js/app.js",
      "  document.addEventListener('mousemove',e=>{ if(!drag)return;",
      "  document.addEventListener('mousemove',e=>{ if(dragArmed && !drag && Math.hypot(e.clientX-sx,e.clientY-sy)>3){ drag=true; el.classList.add('dragging'); } if(!drag)return;")

# 4. Mouseup always disarms, even when no drag started (a plain click).
patch("js/app.js",
      "  document.addEventListener('mouseup',()=>{ if(!drag) return; drag=false;",
      "  document.addEventListener('mouseup',()=>{ if(!dragArmed && !drag) return; dragArmed=false; if(!drag) return; drag=false;")

# 5. Terminal tab close x: a real click target, not a bare glyph.
patch("css/styles.css",
      ".term-tab b{margin-left:6px;opacity:.7}",
      ".term-tab b{margin-left:6px;opacity:.7;padding:2px 6px;border-radius:4px}")

# 6. Tests.
js_tests = open("tests/test.js").read()
new_test = """
  test('window buttons close on one click (drag guard + 3px threshold)', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("if(e.target.closest('button'))return;"), 'drag guard catches the SVG icon inside a titlebar button');
    assert.ok(!js.includes("if(e.target.tagName==='BUTTON')return;"), 'old tagName guard is gone (it missed clicks on the button icon)');
    assert.ok(js.includes('dragArmed=true'), 'drag arms on mousedown');
    assert.ok(js.includes('Math.hypot(e.clientX-sx,e.clientY-sy)>3'), 'drag only starts after 3px of movement, so a click cannot move the window');
    assert.ok(js.includes('if(!dragArmed && !drag) return; dragArmed=false;'), 'mouseup always disarms');
    const css = read('css/styles.css');
    assert.ok(css.includes('.term-tab b{margin-left:6px;opacity:.7;padding:2px 6px;border-radius:4px}'), 'terminal tab close x has padding (a real click target)');
  });
"""
marker = "  test('video wallpaper is cheaper to run (40 chunks, idle canvas, lighter blur)', () => {"
if "window buttons close on one click" not in js_tests:
    if marker not in js_tests:
        raise SystemExit("PATCH FAIL: tests/test.js: anchor test not found")
    open("tests/test.js", "w").write(js_tests.replace(marker, new_test + marker, 1))
    print("added close-button test")

print("patch-close-fix: done")
