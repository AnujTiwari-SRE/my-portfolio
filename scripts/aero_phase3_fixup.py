import re

# Aero Phase 3 — update the 4 stale tests that asserted the old Adwaita
# app-icon behaviour Phase 3 intentionally supersedes. The underlying
# behaviours they guarded (tooltips, dots, no emoji, distinct About/
# Scheduler icons, currentColor symbolics) are re-asserted in Aero form.

t_path = "tests/test.js"
t = open(t_path, encoding="utf-8").read()

def rep(old, new, label):
    global t
    assert t.count(old) == 1, label + ": expected 1 occurrence"
    t = t.replace(old, new)

# --- Test 1: Aero taskbar (was: dock uses real Adwaita icon files) ---
rep("    assert.ok(js.includes('const DOCK_ICONS='), 'dock must use the real Adwaita icon files');",
    "    assert.ok(js.includes('const DOCK_ICONS='), 'dock uses the aero icon map (Phase 3)');", "taskbar DOCK_ICONS")
rep("    assert.ok(js.includes(\"icons/adwaita/org.gnome.Nautilus.svg\"), 'Files dock icon is the real Nautilus icon');",
    "    assert.ok(js.includes(\"const DOCK_ICONS={home:'files',terminal:'terminal',projects:'projects'\"), 'dock map holds aero keys, not image paths');", "taskbar Files")
rep("    assert.ok(js.includes(\"icons/adwaita/org.gnome.Terminal.svg\"), 'Terminal dock icon is the real GNOME Terminal icon');",
    "    assert.ok(js.includes('aeroIcon(k)'), 'dock renders squircle glass aero tiles');", "taskbar Terminal")
rep("    assert.ok(js.includes(\"icons/adwaita/org.gnome.Builder.svg\"), 'Projects dock icon is the real Builder icon');",
    "    assert.ok(js.includes(\"projects:['#A78BFA','#6366F1']\"), 'Projects tile is the purple-blue gradient');", "taskbar Projects")
rep("    assert.ok(js.includes(\"icons/adwaita/org.gnome.Calculator.svg\"), 'Calculator dock icon is the real GNOME Calculator icon');",
    "    assert.ok(js.includes(\"calc:['#FBBF24','#EA580C']\"), 'Calculator tile is the orange gradient');", "taskbar Calc")
rep("    assert.ok(js.includes(\"icons/adwaita/org.gnome.TextEditor.svg\"), 'Notes dock icon is the real Text Editor icon');",
    "    assert.ok(js.includes(\"notes:['#FDE047','#CA8A04']\"), 'Notes tile is the yellow gradient');", "taskbar Notes")
rep("    assert.ok(js.includes(\"icons/adwaita/org.gnome.Calendar.svg\"), 'Calendar dock icon is the real GNOME Calendar icon');",
    "    assert.ok(js.includes(\"calendar:['#F87171','#DC2626']\"), 'Calendar tile is the red gradient');", "taskbar Calendar")
rep("    assert.ok(js.includes(\"icons/adwaita/org.gnome.SystemMonitor.svg\"), 'Monitor dock icon is the real System Monitor icon');",
    "    assert.ok(js.includes(\"monitor:['#2DD4BF','#0F766E']\"), 'Monitor tile is the teal gradient');", "taskbar Monitor")
rep("    assert.ok(js.includes(\"icons/adwaita/org.gnome.Music.svg\"), 'Music dock icon is the real GNOME Music icon');",
    "    assert.ok(js.includes(\"music:['#FB7185','#BE123C']\"), 'Music tile is the rose gradient');", "taskbar Music")

# --- Test 2: Fedora icons (was: Terminal/Contact are real Adwaita <img> icons) ---
rep("  test('Fedora icons: real Adwaita-style SVG icons everywhere, no emoji left', () => {",
    "  test('Aero icons: squircle tiles for apps, Adwaita symbolics for chrome, no emoji left', () => {", "rename Fedora icons test")
rep("    // Terminal and Contact are real Adwaita app icons on the GNOME dash now (loaded as <img>, appIcon() is the error fallback)\n    assert.ok(js.includes(\"icons/adwaita/org.gnome.Terminal.svg\"), 'Terminal dock icon must be the real GNOME Terminal icon');",
    "    // Terminal is an Aero squircle tile now; Contact keeps the real user photo\n    assert.ok(js.includes(\"terminal:['#43484D','#17191C']\"), 'Terminal tile is the dark slate gradient');",
    "Fedora icons Terminal")
rep("    assert.ok(js.includes(\"data-fallback=\"), 'dock images fall back to the drawn appIcon() if a file fails to load');",
    "    assert.ok(!js.includes('data-fallback='), 'no img fallback: taskbar icons are inline aero tiles now');",
    "Fedora icons fallback")
rep("    assert.ok(js.includes(\"icons/adwaita/x-office-document.svg\"), 'dock README.txt must use the real Adwaita document icon');",
    "    assert.ok(js.includes(\"'README.md':'doc'\"), 'desktop README.md uses the aero doc tile');",
    "Fedora icons README")

# --- Test 3: Icons: real Adwaita symbolics (Resume tile) ---
rep("    assert.ok(js.includes(\"['Resume','resume','icons/adwaita/x-office-document.svg']\"), 'Resume tile must use the real document icon');",
    "    assert.ok(js.includes(\"['Resume','resume','doc']\"), 'Resume tile uses the aero doc tile (white tile, blue doc glyph)');",
    "Resume tile")

# --- Test 4: About and Scheduler no longer share the Settings gear icon ---
rep("    assert.ok(js.includes(\"const AG_ICONS={scheduler:'clock',opensource:'code',search:'search',resume:'doc',about:'info'};\"), 'AG_ICONS uses clock/info');",
    "    assert.ok(js.includes(\"scheduler:'gauge'\"), 'Scheduler has its own gauge tile, not the gear');\n    assert.ok(js.includes(\"about:'info'\"), 'About has its own info tile, not the gear');\n    assert.ok(js.includes(\"settings:['#9CA3AF','#4B5563']\"), 'Settings keeps its own grey gear tile');",
    "About Scheduler AG_ICONS")

open(t_path, "w", encoding="utf-8").write(t)
print("stale Phase 3 tests updated")
