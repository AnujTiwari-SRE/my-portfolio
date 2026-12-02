import re

# User (2026-12-02 21:19 IST): remove Show Applications from the
# taskbar (the Ciago logo already opens the app grid), and remove the
# taskbar apps that are also on the desktop (Projects, README.txt) —
# taskbar layout like Windows / the reference images: logo, search,
# Copilot, centred pinned apps, tray. Projects + README stay reachable
# from the desktop icon, the app grid and Ctrl+K; only the taskbar
# buttons go.

js_path = "js/app.js"
js = open(js_path, encoding="utf-8").read()

old = "const DOCK_ICONS={home:'files',terminal:'terminal',projects:'projects',calc:'calc',notes:'notes',calendar:'calendar',monitor:'monitor',music:'music',readme:'doc',contact:'avatar'};"
assert js.count(old) == 1, "DOCK_ICONS not found"
js = js.replace(old, "const DOCK_ICONS={home:'files',terminal:'terminal',calc:'calc',notes:'notes',calendar:'calendar',monitor:'monitor',music:'music',contact:'avatar'};")

old = "const items=[['Home','home'],['Terminal','terminal'],['Projects','projects'],['Calculator','calc'],['Notes','notes'],['Calendar','calendar'],['Monitor','monitor'],['Music','music'],['README.txt','readme'],['Contact','contact']];"
assert js.count(old) == 1, "dock items not found"
js = js.replace(old, "const items=[['Home','home'],['Terminal','terminal'],['Calculator','calc'],['Notes','notes'],['Calendar','calendar'],['Monitor','monitor'],['Music','music'],['Contact','contact']];")

old = "\n    +'<span class=\"dock-sep\" aria-hidden=\"true\"></span>'\n    +'<button class=\"dock-item\" data-apps=\"1\" aria-label=\"Show Applications\"><span class=\"ico\">'+icon('appGrid')+'</span></button>';"
assert js.count(old) == 1, "separator + Show Applications tail not found"
js = js.replace(old, ";")

old = "  const appsBtn=document.querySelector('#taskbar-apps [data-apps]'); if(appsBtn) appsBtn.onclick=()=>toggleAppGrid();\n"
assert js.count(old) == 1, "appsBtn wiring not found"
js = js.replace(old, "")

old = "/* ---------- Activities overview / App Grid (Show Applications) ---------- */"
assert js.count(old) == 1, "app grid comment not found"
js = js.replace(old, "/* ---------- Activities overview / App Grid ---------- */")
open(js_path, "w", encoding="utf-8").write(js)
print("Show Applications + Projects/README removed from the taskbar")

css_path = "css/styles.css"
css = open(css_path, encoding="utf-8").read()
old = ".dock-sep{width:1px;height:28px;background:rgba(255,255,255,.12);margin:0 4px;flex-shrink:0}\n"
assert css.count(old) == 1, "dock-sep rule not found"
css = css.replace(old, "")
open(css_path, "w", encoding="utf-8").write(css)
print("dead dock-sep rule removed")

t_path = "tests/test.js"
t = open(t_path, encoding="utf-8").read()

old = "    assert.ok(css.includes('.dock-sep{width:1px;height:28px;background:rgba(255,255,255,.12)'), 'a vertical separator sits before Show Apps');"
assert t.count(old) == 1, "dock-sep test not found"
t = t.replace(old, "    assert.ok(!css.includes('.dock-sep'), 'no separator — it only divided the apps from Show Applications');")

old = "    assert.ok(js.includes(\"const DOCK_ICONS={home:'files',terminal:'terminal',projects:'projects'\"), 'dock map holds aero keys, not image paths');"
assert t.count(old) == 1, "DOCK_ICONS test not found"
t = t.replace(old, "    assert.ok(js.includes(\"const DOCK_ICONS={home:'files',terminal:'terminal',calc:'calc'\"), 'dock map holds aero keys, not image paths — and no Projects/README (they live on the desktop)');")

old = """    assert.ok(js.includes('data-apps="1"'), 'Show Applications button exists at the end of the dock');
    assert.ok(js.includes("icon('appGrid')"), 'Show Applications uses the real view-app-grid-symbolic icon');
    assert.ok(js.includes('function toggleAppGrid()'), 'Show Applications toggles the App Grid overlay');"""
assert t.count(old) == 1, "Show Applications tests not found"
t = t.replace(old, """    assert.ok(!js.includes('data-apps="1"'), 'no Show Applications button — the Ciago logo opens the grid');
    assert.ok(js.includes("ts.onclick=()=>toggleAppGrid()"), 'the Ciago logo (task-start) opens the App Grid overlay');
    assert.ok(js.includes('function toggleAppGrid()'), 'the App Grid overlay still exists');""")

old = "    assert.ok(!js.includes('data-app=\"'), 'no data-app wiring left (data-apps is the Show Applications button, not the old launcher row)');"
assert t.count(old) == 1, "data-app test not found"
t = t.replace(old, "    assert.ok(!js.includes('data-app=\"'), 'no data-app wiring left (the old launcher row is gone)');")

old = "  test('App Grid overlay: Show Applications + workspace pill open it, search filters it', () => {"
assert t.count(old) == 1, "app grid test name not found"
t = t.replace(old, "  test('App Grid overlay: the Ciago logo opens it, search filters it', () => {")

old = "    assert.ok(js.includes(\"appsBtn.onclick=()=>toggleAppGrid();\"), 'Show Applications button opens the grid');"
assert t.count(old) == 1, "appsBtn test not found"
t = t.replace(old, "    assert.ok(js.includes(\"ts.onclick=()=>toggleAppGrid();\"), 'the Ciago logo opens the grid');")

old = "'inline style=\"display:none\" on #app-grid beats the .open class in the stylesheet — that is why Show Applications did nothing in v15'"
assert t.count(old) == 1, "v15 message not found"
t = t.replace(old, "'inline style=\"display:none\" on #app-grid beats the .open class in the stylesheet — that is why the launcher did nothing in v15'")

old = "    assert.ok(js.includes('aria-label=\"Show Applications\"'), 'the Show Applications button uses aria-label too');\n"
assert t.count(old) == 1, "tooltip Show Applications assertion not found"
t = t.replace(old, "")

# New test pinning the Windows-like taskbar (user, 2026-12-02 21:19 IST).
anchor = "    assert.ok(!css.includes('dockBounce'), 'no dockBounce animation left in the CSS');"
assert t.count(anchor) == 1, "hover test anchor not found"
t = t.replace(anchor, anchor + """
  test('taskbar is Windows-like: logo is the launcher, no desktop duplicates (user, 2026-12-02 21:19 IST)', () => {
    const js = read('js/app.js');
    assert.ok(!js.includes("['Projects','projects']"), 'Projects is not on the taskbar — it lives on the desktop');
    assert.ok(!js.includes("['README.txt','readme']"), 'README.txt is not on the taskbar — it lives on the desktop');
    assert.ok(!js.includes('data-apps="1"'), 'no Show Applications grid button on the taskbar');
    assert.ok(js.includes("ts.onclick=()=>toggleAppGrid()"), 'the Ciago logo opens the app grid, like the Windows Start button');
    assert.ok(js.includes("['Home','home']"), 'Home (Files) stays pinned');
    assert.ok(js.includes("['Contact','contact']"), 'Contact stays pinned');
  });""")
open(t_path, "w", encoding="utf-8").write(t)
print("tests updated")
