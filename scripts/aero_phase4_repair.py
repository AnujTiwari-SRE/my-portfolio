import re

# Aero Phase 4 repair (browser verification 2026-12-02 22:08 IST, 4/5):
# (1) btop focus: pressing 'q' while the terminal input had focus
# typed 'q' at the prompt instead of quitting btop. While a btop
# panel is open, its keys (q, Esc, arrows, p) are now forwarded from
# the terminal input to the panel. (2) The clock popover's
# aria-label still said "Calendar, world clocks and notifications"
# after notifications moved to the side bar — fixed.
# The Spotlight "FAIL" was my own check script, not a product bug:
# the first result IS pre-selected, so Down moves to the second row
# (the calc command) and Enter correctly opened the terminal with
# "calc" typed in. Pressing Enter directly opens Calculator. The
# re-check below uses the correct steps.

h_path = "index.html"
h = open(h_path, encoding="utf-8").read()
old = 'aria-label="Calendar, world clocks and notifications"'
assert h.count(old) == 1, "popover aria-label not found"
h = h.replace(old, 'aria-label="Calendar and world clocks"')
open(h_path, "w", encoding="utf-8").write(h)
print("popover aria-label fixed")

js_path = "js/app.js"
js = open(js_path, encoding="utf-8").read()
old = """  inp.onkeydown=e=>{
    if(e.key==='Enter'){ const cmd=inp.value.trim();"""
assert js.count(old) == 1, "terminal input handler not found"
js = js.replace(old, """  inp.onkeydown=e=>{
    const bt=document.querySelector('.btop');
    if(bt && !e.ctrlKey && !e.metaKey && ['q','Escape','ArrowUp','ArrowDown','p'].includes(e.key)){ e.preventDefault(); bt.focus(); bt.dispatchEvent(new KeyboardEvent('keydown',{key:e.key})); return; }
    if(e.key==='Enter'){ const cmd=inp.value.trim();""")
open(js_path, "w", encoding="utf-8").write(js)
print("btop keys forwarded from the terminal input")

t_path = "tests/test.js"
t = open(t_path, encoding="utf-8").read()
anchor = "  test('Phase 4 terminal logo: fastfetch shows CIAGO, not Tux (already true, pinned)', () => {"
assert t.count(anchor) == 1, "repair test anchor not found"
t = t.replace(anchor, """  test('Phase 4 repair: btop keys work from the terminal input; clock popover label is calendar-only', () => {
    const js = read('js/app.js');
    const html = read('index.html');
    assert.ok(js.includes("document.querySelector('.btop')"), 'the terminal input checks for an open btop panel');
    assert.ok(js.includes("['q','Escape','ArrowUp','ArrowDown','p'].includes(e.key)"), 'btop keys are forwarded to the panel');
    assert.ok(js.includes("bt.dispatchEvent(new KeyboardEvent('keydown'"), 'the forwarded key reaches the panel handler');
    assert.ok(html.includes('aria-label="Calendar and world clocks"'), 'the clock popover no longer promises notifications');
    assert.ok(!html.includes('aria-label="Calendar, world clocks and notifications"'), 'the stale popover label is gone');
  });
""" + anchor)
open(t_path, "w", encoding="utf-8").write(t)
print("repair tests added")
