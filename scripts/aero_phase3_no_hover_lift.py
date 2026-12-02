import re

# User (2026-12-02 20:59 IST, screenshot): the taskbar icon goes upward
# on hover — remove the lift, keep it clean like Windows (hover = just
# a background highlight). The launch bounce on click stays: it is the
# "app is opening" cue, not a hover animation.
# (The folder fix from the previous message is already on GitHub; this
# commit rides the same deploy.)

css_path = "css/styles.css"
css = open(css_path, encoding="utf-8").read()

old = ".dock-item:hover{background:rgba(255,255,255,.12);transform:translateY(-4px) scale(1.1)}"
assert css.count(old) == 1, "dock hover lift not found"
css = css.replace(old, ".dock-item:hover{background:rgba(255,255,255,.12)}")
old2 = "transition:transform .18s cubic-bezier(.34,1.56,.64,1),background .15s ease;"
assert css.count(old2) == 1, "dock transition not found"
css = css.replace(old2, "transition:background .15s ease;")
open(css_path, "w", encoding="utf-8").write(css)
print("hover lift removed")

t_path = "tests/test.js"
t = open(t_path, encoding="utf-8").read()
anchor = "    assert.ok(css.includes('.ag-avatar{display:block;margin:0 auto;'), 'the app-grid photo is block-level, centred like the tiles');\n  });"
assert t.count(anchor) == 1, "alignment test anchor not found"
add = anchor + """
  test('taskbar icons do not lift on hover (user, 2026-12-02 20:59 IST)', () => {
    const css = read('css/styles.css');
    assert.ok(!css.includes('translateY(-4px) scale(1.1)'), 'the hover lift + scale is gone');
    assert.ok(css.includes('.dock-item:hover{background:rgba(255,255,255,.12)}'), 'hover is just a background highlight, like Windows');
    assert.ok(!css.includes('transition:transform .18s cubic-bezier(.34,1.56,.64,1)'), 'no springy transform transition on the dock items');
  });"""
t = t.replace(anchor, add)
open(t_path, "w", encoding="utf-8").write(t)
print("hover test added")
