#!/usr/bin/env python3
"""Repair 37: update tests/test.js for the new behaviour.
Verifies every replacement count. Run: python3 scripts/polish_repair37_tests.py
"""
import io, sys

def rep(path, old, new, expect=1):
    s = io.open(path, encoding='utf-8').read()
    n = s.count(old)
    if n != expect:
        print('FAIL %s: expected %d of %r, found %d' % (path, expect, old[:70], n))
        sys.exit(1)
    io.open(path, 'w', encoding='utf-8').write(s.replace(old, new))
    print('ok: %r' % old[:60].replace('\n', ' '))

T = 'tests/test.js'

# Hit area 210px -> 260px (5 assertions, all about the bump hit area)
rep(T, "#sd-edge-hit{position:fixed;left:0;top:0;width:46px;height:210px", "#sd-edge-hit{position:fixed;left:0;top:0;width:46px;height:260px", 5)
rep(T, "46x210", "46x260", 5)

# Action Center opens as flex, not block
rep(T, "assert.ok(css.includes('#action-center.open{display:block}'), '#action-center.open must show it');",
        "assert.ok(css.includes('#action-center.open{display:flex}'), '#action-center.open must show it as a flex column (Repair 37)');")
rep(T, "\"p.style.display='block'; p.classList.add('open')\"",
        "\"p.style.display='flex'; p.classList.add('open')\"")

# The panel itself no longer scrolls (Repair 37: only the notification list scrolls)
rep(T, "    assert.ok(css.includes('overflow-y:auto;overflow-x:hidden'), 'panel must scroll vertically but never sideways');",
        "    assert.ok(css.includes('#action-center{') && css.includes('overflow:hidden'), 'the panel itself no longer scrolls — only the notification list does (Repair 37)');\n    assert.ok(css.includes('.notif-list{') && css.includes('overflow-y:auto'), 'the notification list still scrolls vertically');")

# Notification list 300px -> 140px (user, 2026-12-05: only ~2 cards visible, scroll for more)
rep(T, "    assert.ok(css.includes('max-height:300px'), 'the list only scrolls when there are more notifications than fit');",
        "    assert.ok(css.includes('.notif-list{') && /\\.notif-list\\{[^}]*max-height:140px/.test(css), 'the list shows ~2 cards and scrolls for more (Repair 37)');")
rep(T, "    test('the notification list is left alone — it already scrolls (user, 2026-12-04 16:34 IST)', ()=>{",
        "    test('the notification list shows ~2 cards and scrolls (user, 2026-12-05: only the list scrolls, Quick Settings stays fixed)', ()=>{")
rep(T, "      assert.ok(rule.includes('max-height:300px'), 'the list only scrolls when it overflows');",
        "      assert.ok(rule.includes('max-height:140px'), 'the list is capped at ~2 cards (Repair 37)');")

# Edge constants 28/38 -> 32/44 (new demo)
rep(T, "      assert.ok(js.includes('const EDGE_REST=28, EDGE_HOVER=38, EDGE_ARM=55;'), 'REST 28, HOVER 38, ARM 55 — the demo\\'s constants');",
        "      assert.ok(js.includes('const EDGE_REST=32, EDGE_HOVER=44, EDGE_ARM=55;'), 'REST 32, HOVER 44, ARM 55 — the NEW demo\\'s constants (Repair 37)');")

# First-load peek: on coarse pointers it now closes directly (dockScheduleClose is a no-op there)
rep(T, "    assert.ok(js.includes(\"setTimeout(dockScheduleClose, 2200); } }, 700)\"), 'first-load peek: opens ~700ms after load, closes ~2.2s later if not hovered');",
        "    assert.ok(js.includes(\"setTimeout(()=>{ if(window.matchMedia('(pointer: coarse)').matches){ if(!dockBusy()) dockSetOpen(false); } else dockScheduleClose(); }, 2200); } }, 700)\"), 'first-load peek: opens ~700ms after load, closes ~2.2s later (directly on touch, via dockScheduleClose on desktop) (Repair 37)');")

print('Repair 37 test patch applied.')
