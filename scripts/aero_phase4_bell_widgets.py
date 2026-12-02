import re

# Bell + widgets repair (user, 2026-12-03 01:08 IST):
# (1) The tray bell was invisible: ICONS has 'bellOff' but no 'bell',
# so icon('bell') returned '' — the button existed (its
# "Notifications" tooltip showed on hover) but the span was empty.
# Same for the empty-state bell and notification card icons.
# Fix: add the missing 'bell' glyph.
# (2) The glass widgets were missing: a recovery-mode boot runs
# setConky(false), which writes ciago_conky='0' to localStorage
# FOREVER — every later login hid the widgets. Fix: recovery hides
# them for that session only (conkySessionOff flag, no write), and a
# one-time migration clears a stored '0' that was never a deliberate
# Settings choice (ciago_conky_user flag, set by the Settings toggle).

js_path = "js/app.js"
js = open(js_path, encoding="utf-8").read()

# (1) bell glyph, right before bellOff
old = " 'bellOff':'<svg"
assert js.count(old) == 1, "bellOff anchor not found"
assert "'bell':'<svg" not in js, "bell glyph already present"
js = js.replace(old, " 'bell':'<svg class=\"ic\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9\"/><path d=\"M13.7 21a2 2 0 0 1-3.4 0\"/></svg>',\n" + old)
print("bell glyph added")

# (2a) conkyOn: session flag + migration for stuck-off profiles
old = "function conkyOn(){ try{ return localStorage.getItem('ciago_conky')!=='0'; }catch(e){ return true; } }"
assert js.count(old) == 1, "conkyOn not found"
js = js.replace(old, "let conkySessionOff=false;\nfunction conkyOn(){ try{ if(conkySessionOff) return false; const v=localStorage.getItem('ciago_conky'); if(v==='0' && !localStorage.getItem('ciago_conky_user')){ localStorage.setItem('ciago_conky','1'); return true; } return v!=='0'; }catch(e){ return true; } }")
print("conkyOn migration added")

# (2b) Settings toggle records a deliberate user choice
old = "wgBtn.onclick=()=>{ setConky(!conkyOn()); syncSetBtns(); };"
assert js.count(old) == 1, "widget toggle not found"
js = js.replace(old, "wgBtn.onclick=()=>{ try{ localStorage.setItem('ciago_conky_user','1'); }catch(e){} setConky(!conkyOn()); syncSetBtns(); };")
print("Settings toggle records the user choice")

# (2c) recovery mode: session-only hide, never persisted
old = "if(bootMode==='recovery'){ setConky(false); toast('Recovery mode — minimal services (Conky off)'); }"
assert js.count(old) == 1, "recovery branch not found"
js = js.replace(old, "if(bootMode==='recovery'){ conkySessionOff=true; refreshConky(); toast('Recovery mode — minimal services (Conky off for this session)'); }")
print("recovery mode no longer persists widgets-off")

open(js_path, "w", encoding="utf-8").write(js)

t_path = "tests/test.js"
t = open(t_path, encoding="utf-8").read()
anchor = "  test('taskbar is Windows-like: logo is the launcher, no desktop duplicates (user, 2026-12-02 21:19 IST)', () => {"
assert t.count(anchor) == 1, "repair test anchor not found"
t = t.replace(anchor, """  test('Bell + widgets repair: bell glyph exists; recovery cannot stick widgets off (user, 2026-12-03 01:08 IST)', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("'bell':'<svg"), 'ICONS has a bell glyph — icon(bell) no longer returns empty');
    assert.ok(js.includes("bi.innerHTML=icon('bell')"), 'the tray bell is filled from the bell glyph');
    assert.ok(js.includes('let conkySessionOff=false'), 'recovery hide is a session flag');
    assert.ok(js.includes("if(v==='0' && !localStorage.getItem('ciago_conky_user'))"), 'a stored widgets-off with no deliberate user choice is cleared once');
    assert.ok(js.includes("localStorage.setItem('ciago_conky_user','1')"), 'the Settings widget toggle records a deliberate choice');
    assert.ok(js.includes("conkySessionOff=true; refreshConky()"), 'recovery mode hides widgets for this session only');
    assert.ok(!js.includes("if(bootMode==='recovery'){ setConky(false)"), 'recovery mode no longer writes widgets-off to storage');
  });
""" + anchor)
open(t_path, "w", encoding="utf-8").write(t)
print("repair tests added")
