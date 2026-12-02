import re

# About back to the 80% default (user, 2026-12-02 19:21 IST):
# the 680x480 pin made About open too small and clip its content
# (the Open Resume / Contact buttons fall below the fold); the user
# said the Files window at 80% is good, so About opens at 80% too.

js_path = "js/app.js"
js = open(js_path, encoding="utf-8").read()
needle = "aboutHTML(), 680, 480)"
count = js.count(needle)
assert count == 4, "expected 4 About 680x480 call sites, found %d" % count
js = js.replace(needle, "aboutHTML())")
open(js_path, "w", encoding="utf-8").write(js)
print("app.js: replaced %d About call sites" % count)

# New test, after the Files-80% test.
t_path = "tests/test.js"
t = open(t_path, encoding="utf-8").read()
anchor = "    assert.ok(!js.includes(\"openWindow('files','File Manager — '+path, '', 860, 520)\"), 'the 860x520 pin that made Files open too small is gone');\n  });"
assert t.count(anchor) == 1, "Files-80% test anchor not found exactly once"
new_test = anchor + "\n  test('the About window opens at the 80% default again, not pinned to 680x480', () => {\n    const js = read('js/app.js');\n    assert.ok(js.includes(\"openWindow('about','About — Anuj Kumar Tiwari', aboutHTML())\"), 'About passes no fixed size, so openWindow falls back to its 80% default like Files');\n    assert.ok(!js.includes('aboutHTML(), 680, 480'), 'the 680x480 pin that made About open too small and clip its buttons is gone');\n  });"
t = t.replace(anchor, new_test)
open(t_path, "w", encoding="utf-8").write(t)
print("test.js: About-80% test added")
