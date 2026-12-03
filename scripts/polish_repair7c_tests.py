#!/usr/bin/env python3
"""Repair 7c (user, 2026-12-03 21:26 IST) — test updates.

The split is reverted (one merged Action Center, bell grouped in the
tray pill) and the Start menu is back to the old Launchpad layout with
a full-width search and the smaller pinned icons kept. Old assertions
that pinned the split / the restructured Start menu are reverted in
place (line-based replacement, so the JS \" escapes in the test file
never need matching); the Repair 7 tray-split test becomes the merged
panel + grouped bell test.
"""
import io

T = 'tests/test.js'

def patch_line(path, needle, new_line):
    lines = io.open(path, encoding='utf-8').read().split('\n')
    hits = [i for i, l in enumerate(lines) if needle in l]
    assert len(hits) == 1, 'needle %r: %d hits in %s' % (needle[:60], len(hits), path)
    lines[hits[0]] = new_line
    io.open(path, 'w', encoding='utf-8').write('\n'.join(lines))
    print('patched line :: %s' % needle[:60])

def patch_all(path, old, new):
    s = io.open(path, encoding='utf-8').read()
    n = s.count(old)
    assert n >= 1, 'NOT FOUND in %s :: %s' % (path, old[:80])
    io.open(path, 'w', encoding='utf-8').write(s.replace(old, new))
    print('patched x%d :: %s' % (n, old[:60]))

# --- the merged panel is back -------------------------------------------------
patch_line(T, "index.html must have the two split panels (Quick Settings + Notifications)",
           "    assert.ok(html.includes('id=\"action-center\"'), 'index.html must have the #action-center element');")
patch_line(T, "'both panels must be hidden by default",
           "    assert.ok(html.includes('style=\"display:none\"'), '#action-center must be hidden by default');")
patch_line(T, "'both panels must be fixed bottom-right dropdowns above the 60px taskbar",
           "    assert.ok(css.includes('#action-center{') && css.includes('position:fixed') && css.includes('bottom:68px') && css.includes('right:8px'), '#action-center must be a fixed bottom-right dropdown above the 60px taskbar');")
patch_line(T, "notifications render into their own panel — renderCcPanel no longer stacks them above Quick Settings",
           "    assert.ok(js.includes(\"notifsHTML()+'</div><div\") && js.indexOf(\"notifsHTML()+'</div><div\") < js.indexOf('Quick settings'), 'the action center stacks notifications above quick settings');")
patch_line(T, "'both panels show with .open",
           "    assert.ok(css.includes('#action-center.open{display:block}'), '#action-center.open must show it');")
patch_line(T, "'the tray opens Quick Settings'",
           "    assert.ok(js.includes(\"tray.onclick=e=>{ e.stopPropagation(); if(e.target.closest('#tray-vol')) return; toggleCcPanel(); }\"), 'the tray opens the Action Center panel');")
patch_line(T, "Ctrl+K search must still find Quick Settings",
           "    assert.ok(js.includes(\"['Action Center','control']\"), 'Ctrl+K search must still find the Action Center');")
patch_line(T, "html.indexOf('id=\"qs-panel\"') < html.indexOf('id=\"main\"')",
           "    assert.ok(html.indexOf('id=\"action-center\"') < html.indexOf('id=\"main\"'), '#action-center must sit outside #main (not inside the windows area)');")
patch_line(T, "@media (max-width:400px){#qs-panel,#notif-panel{padding:12px",
           "    assert.ok(css.includes('@media (max-width:400px){#action-center{padding:12px'), 'very narrow screens get tighter panel padding');")
patch_line(T, "'Quick Settings — control', 'type: notifications'",
           "    for (const needle of ['Calculator — calc', 'Notes — notes', 'Calendar — calendar', 'System Monitor — monitor', 'File Search — search', 'Music Player — music', 'Action Center — control']) {")
patch_line(T, "html.includes('id=\"qs-panel\"') && html.includes('id=\"notif-panel\"'), 'Quick Settings and Notifications are separate Windows-style panels",
           "    assert.ok(html.includes('id=\"action-center\"'), 'a Windows-style Action Center element exists');")
patch_line(T, "'the bell toggles Notifications'",
           "    assert.ok(js.includes('function toggleNotifBar()'), 'the bell toggles the action center');")
patch_line(T, "'notifications render into their own panel'",
           "    assert.ok(js.includes('function renderNotifs()'), 'notifications render into the action center');")
patch_line(T, "'both panels are bottom-right, above the taskbar'",
           "    assert.ok(css.includes('#action-center{') && css.includes('bottom:68px') && css.includes('right:8px'), 'the action center is a bottom-right panel above the taskbar');")
patch_line(T, "test('Quick Settings and Notifications are separate panels (Windows 11 split)'",
           "  test('Action Center keeps both sections and the bell badge', () => {")
patch_line(T, "each getter points at its own panel",
           "    assert.ok(js.includes(\"getElementById('action-center')\"), 'both getters point at the one panel');")
patch_line(T, "the notifications closer exempts only the bell — a tray click opens Quick Settings instead",
           "    assert.ok(js.includes(\"!e.target.closest('#tray-bell') && !e.target.closest('#tray')) hideNotifBar()\"), 'the outside-click closer exempts the tray too, or the tray click would open the panel and the closer would shut it again');")

# --- clock closes the one panel, then opens Calendar --------------------------
patch_all(T, "ck.onclick=e=>{ e.stopPropagation(); hideCcPanel(); hideNotifBar(); route('calendar'); };",
          "ck.onclick=e=>{ e.stopPropagation(); hideCcPanel(); route('calendar'); };")

# --- Start menu: old Launchpad layout, 4 columns, small icons kept -----------
patch_line(T, "#ag-pinned{grid-template-columns:repeat(6,1fr)}'), 'Pinned grid is 6 across — smaller equal tiles, no clipped tile",
           "    assert.ok(css.includes('#ag-pinned{grid-template-columns:repeat(4,1fr)}'), 'Pinned grid is 4 across, 2 rows — no clipped 8th tile');")
patch_line(T, "six pinned tiles per row",
           "    assert.ok(css.includes('#ag-pinned{grid-template-columns:repeat(4,1fr)}'), 'four pinned tiles per row, like the old Launchpad layout');")
patch_line(T, ".ag-panel.ag-launch-panel>.ag-h{margin:18px 0 10px}'), 'vertical margin between the search and Pinned Apps",
           "    assert.ok(js.indexOf('ag-az-list') < js.indexOf('Pinned Apps') && js.indexOf('Pinned Apps') > js.indexOf('ag-launch'), 'the old Launchpad layout is back: A-Z list left, Pinned Apps right');")

# --- Repair 7 tray-split test becomes the merged + grouped-bell test ---------
patch_line(T, "test('tray split: bell opens Notifications only, tray opens Quick Settings only'",
           "  test('Action Center is one merged panel again; the bell is grouped in the tray pill', () => {")
patch_line(T, "'two panels exist'",
           "    assert.ok(html.includes('id=\"action-center\"'), 'one merged panel exists');")
patch_line(T, "'the merged panel is gone'",
           "    assert.ok(!html.includes('id=\"qs-panel\"') && !html.includes('id=\"notif-panel\"'), 'the split panels are gone');")
patch_line(T, "'the bell getter points at the notifications panel'",
           "    assert.ok(js.includes(\"function notifBarEl(){ return document.getElementById('action-center'); }\"), 'the bell getter points at the one panel');")
patch_line(T, "'the Quick Settings getter points at its own panel'",
           "    assert.ok(js.includes(\"function ccPanelEl(){ return document.getElementById('action-center'); }\"), 'the Quick Settings getter points at the same panel');")
patch_line(T, "'opening Notifications closes Quick Settings'",
           "    assert.ok(js.includes('function renderNotifs(){ renderCcPanel(); }'), 'notifications render as the top section of the one panel');")
patch_line(T, "'opening Quick Settings closes Notifications'",
           "    assert.ok(html.indexOf('id=\"tray-bell\"') > html.indexOf('id=\"tray\"') && html.indexOf('id=\"tray-bell\"') < html.indexOf('id=\"clock\"'), 'the bell sits inside the tray pill, grouped with Wi-Fi, battery and volume');")
patch_line(T, "'Ctrl+K and the terminal can open Notifications'",
           "    assert.ok(js.includes(\"['Action Center','control']\"), 'Ctrl+K and the terminal open the Action Center');")
patch_line(T, "'the terminal has a notifications command'",
           "    assert.ok(!js.includes(\"case 'notifications':\"), 'no separate notifications command any more');")
patch_line(T, "'both panels share the bottom-right dropdown style'",
           "    assert.ok(css.includes('#action-center{'), 'the one panel keeps the bottom-right dropdown style');")

print('repair 7c tests done')
