#!/usr/bin/env python3
"""Repair 13 part 4: update the old dock/wallpaper tests to the new structure,
and append the Repair 13 describe. Run from ~/workspace/ciago-os-portfolio.
"""
import sys

T = 'tests/test.js'

def rep(old, new, count=1):
    s = open(T).read()
    n = s.count(old)
    assert n == count, f"tests: expected {count}x {old[:80]!r}, found {n}x"
    open(T, 'w').write(s.replace(old, new))
    print(f"OK: {old[:70]!r}")

# --- T1 (line ~475): the Escape line now also closes the widgets panel ---
rep("closeQuickLook(); closeOverview(); }",
    "closeQuickLook(); closeOverview(); hideWidgets(); }")

# --- T2 (line ~591): Aurora is no longer the default ---
rep("  test('Aurora wallpaper is the default background; Itachi still served from KV as image chunks', () => {",
    "  test('Mountains wallpaper is the default background; Itachi still served from KV as image chunks', () => {")
rep("""    assert.ok(js.includes("const BG_DEFAULTS={style:'aurora'"), 'Aurora must be the default background style');
    assert.ok(js.includes('<option value="aurora">Aurora — glass waves (default)</option>'), 'Settings must offer Aurora first');""",
    """    assert.ok(js.includes("const BG_DEFAULTS={style:'mountains'"), 'Mountains must be the default background style (Repair 13)');
    assert.ok(js.includes('<option value="mountains">Mountains — lake sunset (default)</option>'), 'Settings must offer Mountains first, marked default');
    assert.ok(js.includes('<option value="aurora">Aurora — glass waves</option>'), 'Settings must still offer Aurora (no longer the default)');
    assert.ok(js.includes('ciago_bg_v24'), 'one-time migration (v24 flag) must move a saved aurora to mountains once');""")

# --- T3 (line ~1198): 9 photo backgrounds, Mountains default ---
rep("  test('only the 7 photo backgrounds exist; Aurora is the default', () => {",
    "  test('the 9 photo backgrounds exist; Mountains is the default', () => {")
rep("""    assert.ok(js.includes("const BG_DEFAULTS={style:'aurora'"), 'aurora is the default background');
    assert.ok(js.includes("const BG_LABELS={aurora:'Aurora — glass waves',assassin:'Cyber Assassin',hacker:'Faceless Hacker',anime:'Pink-Haired Hacker',skull:'Red Data Skull',mystic:'Mystic Hacker',itachi:'Itachi Wallpaper'"), 'the 7 photo backgrounds are labelled');""",
    """    assert.ok(js.includes("const BG_DEFAULTS={style:'mountains'"), 'mountains is the default background');
    assert.ok(js.includes("const BG_LABELS={mountains:'Mountains — lake sunset',valley:'Valley — sunset road',aurora:'Aurora — glass waves',assassin:'Cyber Assassin',hacker:'Faceless Hacker',anime:'Pink-Haired Hacker',skull:'Red Data Skull',mystic:'Mystic Hacker',itachi:'Itachi Wallpaper'"), 'the 9 photo backgrounds are labelled');""")
rep("""    assert.ok(js.includes("const BG_ORDER=['aurora','assassin','hacker','anime','skull','mystic','itachi','video-aurora','video-gojo','video-breach','video-breach60'];"), 'one shared wallpaper cycle order (7 photos + 4 live wallpapers)');""",
    """    assert.ok(js.includes("const BG_ORDER=['mountains','valley','aurora','assassin','hacker','anime','skull','mystic','itachi','video-aurora','video-gojo','video-breach','video-breach60'];"), 'one shared wallpaper cycle order (9 photos + 4 live wallpapers, mountains first)');""")

# --- T4 (line ~1218): Settings lists Mountains first ---
rep("  test('Settings offers the 7 photos; Emblem and Rain controls are gone', () => {",
    "  test('Settings offers the 9 photos; Emblem and Rain controls are gone', () => {")
rep("""    assert.ok(js.includes('value="aurora">Aurora — glass waves (default)'), 'Settings lists the aurora first');""",
    """    assert.ok(js.includes('value="mountains">Mountains — lake sunset (default)'), 'Settings lists the mountains first (the new default)');""")

# --- T5 (line ~1566): the shared cycle order starts with the new wallpapers ---
rep("""    assert.ok(js.includes("const BG_ORDER=['aurora','assassin','hacker','anime','skull','mystic','itachi','video-aurora','video-gojo','video-breach','video-breach60'];"), 'single cycle order incl. videos');""",
    """    assert.ok(js.includes("const BG_ORDER=['mountains','valley','aurora','assassin','hacker','anime','skull','mystic','itachi','video-aurora','video-gojo','video-breach','video-breach60'];"), 'single cycle order incl. videos (mountains + valley first)');""")

# --- T6 (line ~2350): the collapsed dock hides fully; the tab sits outside the panel ---
rep("""    assert.ok(css.includes('#side-dock{position:fixed;left:0;top:50%;transform:translate(calc(-100% + 24px),-50%)'), 'the dock hides at the left edge showing a visible 24px tab (Repair 11 minimal handle)');""",
    """    assert.ok(css.includes('#side-dock{position:fixed;left:0;top:50%;transform:translate(calc(-100% - 8px),-50%)'), 'the dock hides at the left edge; the 32px tab sits outside the panel (Repair 13)');""")

# --- T7 (line ~2387): new collapsed offset, row gap, hover tint ---
rep("""    assert.ok(css.includes('translate(calc(-100% + 24px),-50%)'), 'the collapsed dock shows a 24px sliver (Repair 11 minimal handle)');""",
    """    assert.ok(css.includes('translate(calc(-100% - 8px),-50%)'), 'the collapsed dock hides the panel and leaves the 32px tab visible (Repair 13)');""")
rep("""    assert.ok(css.includes('#side-dock-items{display:flex;flex-direction:column;gap:2px'), 'dock rows are packed tight (Repair 11 row layout)');""",
    """    assert.ok(css.includes('#side-dock-items{display:flex;flex-direction:column;gap:4px'), 'dock rows are spaced 4px apart (Repair 13)');""")
rep("""    assert.ok(css.includes('.sd-item:hover{background:rgba(255,255,255,.08)'), 'docked items highlight on hover');""",
    """    assert.ok(css.includes('.sd-item:hover{background:rgba(255,255,255,.06)'), 'docked items highlight on hover');""")

# --- T8 (line ~2434): the default wallpaper preload follows the new default ---
rep("""    assert.ok(html.includes('rel="preload" as="image" href="assets/bg-aurora.jpg"'), 'the default wallpaper is preloaded');""",
    """    assert.ok(html.includes('rel="preload" as="image" href="assets/bg-mountains.jpg"'), 'the default wallpaper is preloaded');""")

# --- T9 (line ~2443): the handle is now a 32x132 tab outside the panel ---
rep("""    assert.ok(css.includes('#side-dock-handle{position:absolute;right:0;top:50%'), 'the handle sits at the dock right edge, vertically centred');""",
    """    assert.ok(css.includes('#side-dock-handle{position:absolute;left:calc(100% + 8px);top:50%'), 'the tab sits outside the panel right edge, vertically centred');""")
rep("""    assert.ok(css.includes('width:24px;height:72px'), 'the handle is a slim floating tab (Repair 11)');""",
    """    assert.ok(css.includes('width:32px;height:132px'), 'the tab is a 32px-wide, 132px-tall collapse tab (Repair 13)');""", count=2)

# --- T10 (line ~2511): the breathing glow is back (accent), the slide ease changed ---
rep("""    assert.ok(!css.includes('@keyframes dockGlow'), 'no breathing glow any more — the handle is minimal');""",
    """    assert.ok(css.includes('@keyframes sd-breathe'), 'the breathing glow is back on the collapsed tab — in the Ciago accent, not copper (Repair 13)');
    assert.ok(!css.includes('@keyframes dockGlow'), 'the old dockGlow keyframe is gone');""")
rep("""    assert.ok(css.includes('transition:transform .38s cubic-bezier(.34,1.25,.64,1)'), 'the dock slides out with a slight spring');""",
    """    assert.ok(css.includes('transition:transform .55s cubic-bezier(.22,1,.36,1)'), 'the dock slides out with the demo ease (Repair 13)');""")

# --- T11 (line ~2600): new collapsed offset ---
rep("""    assert.ok(css.includes('translate(calc(-100% + 24px),-50%)'), 'the collapsed dock shows a 24px tab (Repair 11)');""",
    """    assert.ok(css.includes('translate(calc(-100% - 8px),-50%)'), 'the collapsed dock shows the 32px tab (Repair 13)');""")

# --- T12 (line ~2657): the panel is 332px / 30px corners, rows are roomier, tab is 32x132 ---
rep("""    assert.ok(css.includes('#side-dock-panel{width:284px'), 'the panel is a floating card (284px, fully rounded)');""",
    """    assert.ok(css.includes('#side-dock-panel{position:relative;width:332px'), 'the panel is a floating card (332px, fully rounded)');""")
rep("""    assert.ok(css.includes('border-radius:22px'), 'the panel is fully rounded, not attached to the edge');""",
    """    assert.ok(css.includes('border-radius:30px'), 'the panel is fully rounded, not attached to the edge');""")
rep("""    assert.ok(css.includes('.sd-item{background:transparent;border:0;padding:7px 8px;cursor:pointer;display:flex;align-items:center;gap:11px'), 'items are rows (icon + name + type), not bare icons');""",
    """    assert.ok(css.includes('.sd-item{position:relative;background:transparent;border:0;padding:9px 12px 9px 10px;cursor:pointer;display:flex;align-items:center;gap:14px'), 'items are rows (icon + name + type), not bare icons');""")
rep("""    assert.ok(css.includes('width:24px;height:72px'), 'the handle is a slim minimal tab');""",
    """    assert.ok(css.includes('width:32px;height:132px'), 'the tab is a slim collapse tab (Repair 13)');""")

# --- T13 (line ~2678): the search lives in its own wrapper below the header ---
rep("""    assert.ok(html.includes('</div></div><input id="sd-search"'), 'the search input follows the closed header, it is not a flex item inside it');""",
    """    assert.ok(html.includes('</div></div><div class="sd-search-wrap">'), 'the search sits in its own wrapper below the header, not inside it');""")
rep("""    assert.ok(css.includes('.sd-head{display:flex;align-items:center;gap:10px;margin-bottom:10px}'), 'the header is a clean row: logo + title + count');""",
    """    assert.ok(css.includes('.sd-head{display:flex;align-items:center;gap:12px;padding:0 6px}'), 'the header is a clean row: logo + title + count');""")

# --- T14 (line ~2804): the click toggle now also exempts the tab; hover uses pointerenter ---
rep("""    assert.ok(js.includes("if(!e.target.closest('.sd-item')&&!e.target.closest('#sd-search')&&!e.target.closest('.sd-head')) sd.classList.toggle('open');"), 'the dock click toggle ignores the search box and the header');""",
    """    assert.ok(js.includes("if(!e.target.closest('.sd-item')&&!e.target.closest('#sd-search')&&!e.target.closest('.sd-head')&&!e.target.closest('#side-dock-handle')) dockSetOpen(!sd.classList.contains('open'));"), 'the dock click toggle ignores the search box, the header and the tab (the tab pins instead)');""")
rep("""    assert.ok(js.includes("sd.addEventListener('mouseenter',()=>sd.classList.add('open'))"), 'hover still opens the dock');""",
    """    assert.ok(js.includes("sd.addEventListener('pointerenter', dockOpenNow)"), 'hover still opens the dock (pointerenter, 450ms close on leave)');""")

print("old tests updated")
