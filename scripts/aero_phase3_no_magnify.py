import re

# User (2026-12-02 21:14 IST):
# 1) "Make desktop folder little bit small it looking larger then rest
#    of desktop application icons." — 56x48 reads bigger than the 48px
#    tiles (17% more area). Shrink to 52x44: still a folder, slightly
#    smaller than the tiles' presence, clearly above the old flat 37px.
#    Small profiles: 47x40 -> 43x37.
# 2) "And still little bit lift up on hovering the taskbar apps." —
#    the CSS hover lift was removed, but buildDock() still runs a
#    macOS-style dock MAGNIFICATION on mousemove: icons within 90px of
#    the cursor grow up to 1.32x and lift up to ~7px (translateY +
#    scale set as inline style on .ico). That is the lift the user
#    still sees. Remove the magnification block entirely, and the
#    launch bounce too (it also jumps the icon up 10px on click) —
#    the user has now complained twice about icons moving upward, so
#    no taskbar icon moves at all anymore. Hover = background
#    highlight only; click = the app just opens.

js_path = "js/app.js"
js = open(js_path, encoding="utf-8").read()

# 1) Drop the magnification block (4 lines, starting at the
#    matchMedia line, ending at its closing "  }").
lines = js.split("\n")
out = []
i = 0
removed = 0
while i < len(lines):
    if lines[i].startswith("  if(dock && matchMedia('(pointer:fine)').matches){ let magRaf=0;"):
        # skip until the closing "  }" line (inclusive)
        assert lines[i + 3].rstrip() == "  }", "magnification block shape changed"
        i += 4
        removed += 1
        continue
    out.append(lines[i])
    i += 1
assert removed == 1, "magnification block not found"
js = "\n".join(out)

# 2) Drop the launch bounce from the dock click handler.
old = "document.querySelectorAll('#taskbar-apps [data-open]').forEach(b=>b.onclick=()=>{ b.classList.remove('launch'); void b.offsetWidth; b.classList.add('launch'); route(b.dataset.open); });"
assert js.count(old) == 1, "dock onclick not found"
js = js.replace(old, "document.querySelectorAll('#taskbar-apps [data-open]').forEach(b=>b.onclick=()=>route(b.dataset.open));")
open(js_path, "w", encoding="utf-8").write(js)
print("dock magnification + launch bounce removed from js")

css_path = "css/styles.css"
css = open(css_path, encoding="utf-8").read()

# 3) Drop the bounce CSS + keyframes.
old = ".dock-item.launch .ico{animation:dockBounce .5s cubic-bezier(0.22,1,0.36,1)}\n"
assert css.count(old) == 1, "launch bounce rule not found"
css = css.replace(old, "")
old = "@keyframes dockBounce{0%{transform:scale(1)}30%{transform:scale(1.28) translateY(-10px)}60%{transform:scale(.94)}100%{transform:scale(1)}}\n"
assert css.count(old) == 1, "dockBounce keyframes not found"
css = css.replace(old, "")

# 4) Folder a little smaller: 56x48 -> 52x44 (47x40 -> 43x37 small).
old = ".dicon-sym .ic{width:56px;height:48px;filter:drop-shadow(0 2px 4px rgba(0,0,0,.55))}"
assert css.count(old) == 1, "dicon-sym rule not found"
css = css.replace(old, ".dicon-sym .ic{width:52px;height:44px;filter:drop-shadow(0 2px 4px rgba(0,0,0,.55))}")
old = ".dicon-sym .ic{width:47px;height:40px}"
assert css.count(old) == 1, "small-profile dicon-sym rule not found"
css = css.replace(old, ".dicon-sym .ic{width:43px;height:37px}")
open(css_path, "w", encoding="utf-8").write(css)
print("folder 52x44 (43x37 small)")

t_path = "tests/test.js"
t = open(t_path, encoding="utf-8").read()
old = "    assert.ok(css.includes('.dicon-sym .ic{width:56px;height:48px'), 'the desktop folder is 56 wide and 48 tall — same height as the 48px tiles, its natural folder ratio');"
assert t.count(old) == 1, "folder size test not found"
t = t.replace(old, "    assert.ok(css.includes('.dicon-sym .ic{width:52px;height:44px'), 'the desktop folder is 52 wide and 44 tall — a touch smaller than the 48px tiles, its natural folder ratio');")
old = "    assert.ok(!css.includes('transition:transform .18s cubic-bezier(.34,1.56,.64,1)'), 'no springy transform transition on the dock items');"
assert t.count(old) == 1, "hover test anchor not found"
t = t.replace(old, old + """
    const js2 = read('js/app.js');
    assert.ok(!js2.includes('magRaf'), 'the dock magnification (icons growing + lifting near the cursor) is gone');
    assert.ok(!js2.includes("classList.add('launch')"), 'no launch bounce on click');
    assert.ok(!css.includes('dockBounce'), 'no dockBounce animation left in the CSS');""")
open(t_path, "w", encoding="utf-8").write(t)
print("tests updated")
