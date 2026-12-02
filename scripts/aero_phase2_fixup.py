#!/usr/bin/env python3
"""Aero Phase 2 fix-up: remove the dead winMin/winMax/winClose icon definitions
(the traffic lights are plain circles now) and update the 4 tests that still
assert the old Fedora window style / sheet offsets / seeded-notification strings.
Run from ~/workspace/ciago-os-portfolio."""
import sys

def patch(path, pairs):
    s = open(path).read()
    for old, new in pairs:
        n = s.count(old)
        if n == 0:
            print('FAIL: not found in', path, ':', old[:80].replace('\n','\\n')); sys.exit(1)
        if n != 1:
            print(f'FAIL: found {n}x in {path}:', old[:80].replace('\n','\\n')); sys.exit(1)
        s = s.replace(old, new)
        print('ok:', old[:60].replace('\n','\\n'))
    open(path, 'w').write(s)

# --- app.js: drop the three dead window-button icon definitions ---
s = open('js/app.js').read()
for name in ['winClose', 'winMax', 'winMin']:
    lines = [ln for ln in s.split('\n') if ln.strip().startswith("'"+name+"':")]
    assert len(lines) == 1, (name, len(lines))
    s = s.replace(lines[0] + '\n', '')
    print('ok: removed dead icon', name)
open('js/app.js', 'w').write(s)

# --- tests/test.js ---
patch('tests/test.js', [
    # Fedora icons: the window controls are traffic-light circles now, not icons.
    ("""    for (const ic of ["icon('battFull')", "icon('winMin')", "icon('winMax')", "icon('winClose')", "icon('appGrid')"]) {
      assert.ok(js.includes(ic), `real Adwaita symbolic icon must be wired: ${ic}`);
    }""",
     """    for (const ic of ["icon('battFull')", "icon('appGrid')"]) {
      assert.ok(js.includes(ic), `real Adwaita symbolic icon must be wired: ${ic}`);
    }
    assert.ok(!js.includes("icon('winMin')") && !js.includes("icon('winMax')") && !js.includes("icon('winClose')"), 'window controls are Aero traffic-light circles now, not Adwaita icons (Phase 2)');"""),
    # Fedora shift complete: the window body is Aero glass now.
    ("""    assert.ok(css.includes('.window{position:absolute;background:#1e1e22;border:1px solid #38383f;border-radius:14px'), 'window body must use the Libadwaita surface #1e1e22 with #38383f border and 14px radius');""",
     """    assert.ok(css.includes('.window{position:absolute;background:rgba(35,38,51,.88)'), 'window body must use the Aero glass surface #232633 at 88% with blur (Phase 2)');
    assert.ok(css.includes('border:1px solid rgba(255,255,255,.16);border-radius:10px'), 'Aero window border is a 1px light line with a 10px radius');"""),
    # Notification panel: assert the seeding behaviour is gone (the strings still
    # appear in the one-time cleanup that removes already-seeded demos).
    ("""    assert.ok(!js.includes('ciago_notifs_seeded'), 'no seeded-demo flag: the notification list starts empty');
    assert.ok(!js.includes('Software Updates Downloaded'), 'seeded demo notification "Software Updates Downloaded" is gone');
    assert.ok(!js.includes('File Operations'), 'seeded demo notification "File Operations" is gone');""",
     """    assert.ok(!js.includes("localStorage.setItem('ciago_notifs_seeded','1')"), 'no seeding flag is written: the notification list starts empty');
    assert.ok(js.includes("localStorage.removeItem('ciago_notifs_seeded')"), 'a one-time cleanup removes the seeded demos from browsers that already got them');"""),
    # Sheets on small profiles: no top bar any more.
    ("""    assert.ok(css.includes('body[data-vp="cover"] .window{left:0!important;top:30px!important;'), 'cover sheet: top 30px');
    assert.ok(css.includes('height:calc(100dvh - 30px - 60px)!important'), 'cover sheet: bottom 60px');
    assert.ok(css.includes('body[data-vp="phone"] .window{left:0!important;top:32px!important;'), 'phone sheet: top 32px');
    assert.ok(css.includes('height:calc(100dvh - 32px - 66px)!important'), 'phone sheet: bottom 66px');""",
     """    assert.ok(css.includes('body[data-vp="cover"] .window{left:0!important;top:0!important;'), 'cover sheet: top 0 (no top bar)');
    assert.ok(css.includes('height:calc(100dvh - 60px)!important'), 'cover sheet: bottom 60px (taskbar only)');
    assert.ok(css.includes('body[data-vp="phone"] .window{left:0!important;top:0!important;'), 'phone sheet: top 0 (no top bar)');
    assert.ok(css.includes('height:calc(100dvh - 66px)!important'), 'phone sheet: bottom 66px');"""),
])
print('PATCH OK — fix-ups applied')
