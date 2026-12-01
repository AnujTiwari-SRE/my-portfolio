#!/usr/bin/env python3
"""Phone notification panel: metadata only (user, 2026-11-30).
On a phone the full notification cards (title + body text) cover the
screen. On cover/phone the panel now shows only the metadata — the head
row (app icon + app name + time + dismiss) and the title — and hides the
body text, with tighter cards so several notifications fit without
covering the screen. Desktop is untouched.
All replacements are asserted; the script exits non-zero if any is missing.
"""
import sys

CSS = 'css/styles.css'
TEST = 'tests/test.js'


def rep(path, old, new, label):
    with open(path) as f:
        s = f.read()
    assert old in s, 'MISSING in %s: %s' % (path, label)
    assert s.count(old) == 1, 'NOT UNIQUE in %s: %s (count %d)' % (path, label, s.count(old))
    with open(path, 'w') as f:
        f.write(s.replace(old, new))
    print('ok:', label)


# --- phone notification panel: metadata only ---
rep(CSS,
    'body[data-vp="cover"] #online-pill,body[data-vp="phone"] #online-pill{display:none}',
    'body[data-vp="cover"] #online-pill,body[data-vp="phone"] #online-pill{display:none}\n'
    '/* phone notification panel: metadata only (app + time + title), no body text — the full cards cover the screen */\n'
    'body[data-vp="cover"] .notif-body,body[data-vp="phone"] .notif-body{display:none}\n'
    'body[data-vp="cover"] .notif-card,body[data-vp="phone"] .notif-card{padding:8px 10px}\n'
    'body[data-vp="cover"] .notif-title,body[data-vp="phone"] .notif-title{margin-top:2px}',
    'phone notif panel metadata only')

# --- test ---
rep(TEST,
    "  test('2b. the online-member count is hidden on mobile', () => {",
    "  test('2c. phone notification panel shows metadata only — no body text', () => {\n"
    "    const css = read('css/styles.css');\n"
    "    assert.ok(css.includes('body[data-vp=\"cover\"] .notif-body,body[data-vp=\"phone\"] .notif-body{display:none}'), 'the notification body is hidden on cover/phone so the panel stays compact');\n"
    "    assert.ok(css.includes('body[data-vp=\"cover\"] .notif-card,body[data-vp=\"phone\"] .notif-card{padding:8px 10px}'), 'the cards are tighter on cover/phone');\n"
    "    assert.ok(css.includes('body[data-vp=\"cover\"] .notif-title,body[data-vp=\"phone\"] .notif-title{margin-top:2px}'), 'the title sits right under the head row on cover/phone');\n"
    "    assert.ok(css.includes('.notif-body{font-size:12px'), 'the desktop body rule is untouched');\n"
    "  });\n"
    "  test('2b. the online-member count is hidden on mobile', () => {",
    'test 2c phone notif metadata only')

print('all replacements applied')
