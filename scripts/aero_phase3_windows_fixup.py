import re

# Fix the 3 stale tests left by the tooltip + calculator changes.

t_path = "tests/test.js"
t = open(t_path, encoding="utf-8").read()

def rep(old, new, label):
    global t
    assert t.count(old) == 1, label + ": expected 1 occurrence, got %d" % t.count(old)
    t = t.replace(old, new)

rep("  test('Dock has a custom hover tooltip (native title alone did not show in checks)', () => {",
    "  test('Dock has a custom hover tooltip (no native title — it doubled the tip)', () => {",
    "tooltip test name")
rep("    assert.ok(js.includes('tip.textContent=b.title'), 'the tooltip must show the app name');",
    "    assert.ok(js.includes(\"tip.textContent=b.getAttribute('aria-label')\"), 'the tooltip must show the app name from aria-label');",
    "tooltip text")
rep("    assert.ok(js.includes(\"tip.textContent=b.title; tip.style.top=(r.top-8)+'px'; tip.classList.add('show');\"), 'tooltip text/top set before measuring its width');",
    "    assert.ok(js.includes(\"tip.textContent=b.getAttribute('aria-label')||''; tip.style.top=(r.top-8)+'px'; tip.classList.add('show');\"), 'tooltip text/top set before measuring its width');",
    "tooltip clamp")
rep("\"icon('calculator')\", \"icon('note')\"",
    "\"calc:'calculator'\", \"icon('note')\"",
    "calculator needle")

open(t_path, "w", encoding="utf-8").write(t)
print("stale tooltip/calculator tests updated")
