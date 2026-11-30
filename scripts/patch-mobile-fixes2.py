#!/usr/bin/env python3
"""Mobile fixes round 2 (user, 2026-11-30, 3 screenshots).
1. Hide the online-member count (#online-pill) on mobile (cover/phone) so the
   crowded top bar has room and the clock stops colliding with the tray.
2. Smaller (- [] X) window buttons on mobile AND tablet (44px -> 32px) so the
   window title fits, and left-align the title (it was centred, so on a
   narrow phone it clipped on BOTH sides: 'out - Anuj Kumar Tiw').
   Title now starts at left:12px and truncates on the right with an
   ellipsis, reserving 122px for the 32px buttons (3x32 + 2x6 gap + 10 pad).
   The terminal keeps left:150px so its title clears the tab strip.
3. Guestbook alignment: the Sign button is a .btn, and .btn carries
   margin-top:16px, which pushed it ~8px below the two 40px inputs inside
   the centred .gb-form flex row. Override it to margin-top:0 in the form.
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


# --- 2. buttons 44px -> 32px, extended to fold/tablet ---
rep(CSS,
    'body[data-vp="cover"] .win-btns button,body[data-vp="phone"] .win-btns button{width:44px;height:44px}',
    'body[data-vp="cover"] .win-btns button,body[data-vp="phone"] .win-btns button,body[data-vp="fold"] .win-btns button,body[data-vp="tablet"] .win-btns button{width:32px;height:32px}',
    'win buttons 32px on cover/phone/fold/tablet')

# --- 2. title: left-aligned, left:12px, right:122px (was centred, right:158px) ---
rep(CSS,
    '/* 2. window title must clear the 44px mobile buttons (~154px on the right) */\nbody[data-vp="cover"] .win-title-text,body[data-vp="phone"] .win-title-text{right:158px}',
    '/* 2. window title is left-aligned on small profiles (it was centred, so on a\n   narrow phone it clipped on BOTH sides: "out - Anuj Kumar Tiw"). It now starts\n   at left:12px and truncates on the right, reserving 122px for the 32px buttons. */\n'
    'body[data-vp="cover"] .win-title-text,body[data-vp="phone"] .win-title-text,body[data-vp="fold"] .win-title-text,body[data-vp="tablet"] .win-title-text{left:12px;right:122px;justify-content:flex-start}\n'
    'body[data-vp="cover"] .term-window .win-title-text,body[data-vp="phone"] .term-window .win-title-text,body[data-vp="fold"] .term-window .win-title-text,body[data-vp="tablet"] .term-window .win-title-text{left:150px}',
    'title left-aligned on cover/phone/fold/tablet, terminal keeps 150px')

# --- 1. hide the online-member count on mobile ---
rep(CSS,
    'body[data-vp="cover"] #desktop-icons,body[data-vp="phone"] #desktop-icons{display:none}',
    'body[data-vp="cover"] #desktop-icons,body[data-vp="phone"] #desktop-icons{display:none}\n'
    '/* 1. hide the online-member count on mobile so the crowded top bar fits */\n'
    'body[data-vp="cover"] #online-pill,body[data-vp="phone"] #online-pill{display:none}',
    'online pill hidden on cover/phone')

# --- 3. guestbook Sign button: drop the .btn 16px top margin inside the form ---
rep(CSS,
    '.gb-form #gb-sign{flex:none}',
    '.gb-form #gb-sign{flex:none}\n.gb-form .btn{margin-top:0}',
    'guestbook Sign button margin-top:0')

# --- tests: rewrite test 2 for the new buttons + left-aligned title ---
rep(TEST,
    "  test('2. mobile window title clears the 44px buttons (right:158px)', () => {\n"
    "    const css = read('css/styles.css');\n"
    "    assert.ok(css.includes('body[data-vp=\"cover\"] .win-title-text,body[data-vp=\"phone\"] .win-title-text{right:158px}'), 'title text stops 158px from the right edge on cover/phone');\n"
    "  });",
    "  test('2. mobile + tablet window buttons are 32px and the title is left-aligned', () => {\n"
    "    const css = read('css/styles.css');\n"
    "    assert.ok(css.includes('body[data-vp=\"cover\"] .win-btns button,body[data-vp=\"phone\"] .win-btns button,body[data-vp=\"fold\"] .win-btns button,body[data-vp=\"tablet\"] .win-btns button{width:32px;height:32px}'), 'the (- [] X) buttons are 32px on cover/phone/fold/tablet, down from 44px');\n"
    "    assert.ok(!css.includes('width:44px;height:44px}'), 'no 44px window buttons remain');\n"
    "    assert.ok(css.includes('body[data-vp=\"cover\"] .win-title-text,body[data-vp=\"phone\"] .win-title-text,body[data-vp=\"fold\"] .win-title-text,body[data-vp=\"tablet\"] .win-title-text{left:12px;right:122px;justify-content:flex-start}'), 'the title starts at the left and truncates on the right instead of clipping on both sides');\n"
    "    assert.ok(css.includes('body[data-vp=\"cover\"] .term-window .win-title-text,body[data-vp=\"phone\"] .term-window .win-title-text,body[data-vp=\"fold\"] .term-window .win-title-text,body[data-vp=\"tablet\"] .term-window .win-title-text{left:150px}'), 'the terminal title still clears its 150px tab strip');\n"
    "  });\n"
    "  test('2b. the online-member count is hidden on mobile', () => {\n"
    "    const css = read('css/styles.css');\n"
    "    assert.ok(css.includes('body[data-vp=\"cover\"] #online-pill,body[data-vp=\"phone\"] #online-pill{display:none}'), 'the #online-pill (N online) is hidden on cover/phone so the top bar fits');\n"
    "  });",
    'test 2 rewritten + test 2b online pill')

# --- tests: guestbook Sign button alignment ---
rep(TEST,
    "    assert.ok(css.includes('.gb-form input,.gb-form button{height:40px;border-radius:8px}'), 'name/message/Sign share h-10 + rounded-lg');",
    "    assert.ok(css.includes('.gb-form input,.gb-form button{height:40px;border-radius:8px}'), 'name/message/Sign share h-10 + rounded-lg');\n"
    "    assert.ok(css.includes('.gb-form .btn{margin-top:0}'), 'the Sign button drops the .btn 16px top margin so it sits level with the inputs');",
    'guestbook Sign button alignment test')

print('all replacements applied')
