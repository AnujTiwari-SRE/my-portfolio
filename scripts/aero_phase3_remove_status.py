import re

# User (2026-12-02 21:41 IST): remove the "root unlocked —
# offer-letter.txt available" line from the taskbar. The line is the
# #task-status element (it shows either that text or 'ready · mode:
# ...'). Remove the element entirely — the taskbar right side is then
# just tray + clock, like Windows. The unlock itself still works:
# completing the 3 hacker challenges still shows the toast and still
# unlocks ~/secret/offer-letter.txt in Files.

h_path = "index.html"
h = open(h_path, encoding="utf-8").read()
old = '      <span id="task-status" class="muted">ready</span>\n'
assert h.count(old) == 1, "task-status element not found"
h = h.replace(old, "")
open(h_path, "w", encoding="utf-8").write(h)
print("task-status element removed")

js_path = "js/app.js"
js = open(js_path, encoding="utf-8").read()
old = "function updateTaskbar(){ const st=$('#task-status'); if(st) st.textContent = (flags.flag&&flags.idor&&flags.root)?'★ root unlocked — offer-letter.txt available':'ready · mode: '+mode; syncDockDots(); }"
assert js.count(old) == 1, "updateTaskbar not found"
js = js.replace(old, "function updateTaskbar(){ syncDockDots(); }")
open(js_path, "w", encoding="utf-8").write(js)
print("updateTaskbar simplified (no status text)")

css_path = "css/styles.css"
css = open(css_path, encoding="utf-8").read()
old = "#taskbar-right #task-status{font-size:12px;white-space:nowrap}\n"
assert css.count(old) == 1, "task-status rule not found"
css = css.replace(old, "")
old = "#taskbar-right #task-status{display:none}"
assert css.count(old) == 1, "small-screen task-status rule not found"
css = css.replace(old, "")
open(css_path, "w", encoding="utf-8").write(css)
print("task-status CSS removed")

t_path = "tests/test.js"
t = open(t_path, encoding="utf-8").read()
old = "    assert.ok(html.includes('id=\"task-status\"'), 'taskbar must have a #task-status element');"
assert t.count(old) == 1, "task-status test not found"
t = t.replace(old, "    assert.ok(!html.includes('id=\"task-status\"'), 'no status line in the taskbar (user, 2026-12-02 21:41 IST)');\n    assert.ok(!js.includes('root unlocked — offer-letter.txt available'), 'the root-unlocked line is gone from the taskbar');")
open(t_path, "w", encoding="utf-8").write(t)
print("tests updated")
