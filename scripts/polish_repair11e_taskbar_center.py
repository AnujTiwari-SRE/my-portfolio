#!/usr/bin/env python3
"""Repair 11e: taskbar items are still not vertically centred (user,
2026-12-04 00:49 IST, third report — screenshot of the live taskbar).

MEASURED (from the user's screenshot, 1920x61): the search pill spans
y=16..56, centre y=36, in a bar whose centre is y=30.5 — the items sit
~5px LOW. The 11b fix (folding the safe-area inset into the height)
is live, so the bar height is right; the centring itself is the problem.

ROOT CAUSE: the three grid columns (#taskbar-left / #taskbar-apps /
#taskbar-right) size themselves to their CONTENT height, and the grid's
align-items:center centres the COLUMN — but the columns' contents have
uneven heights (logo button 46px, search pill ~40px, app icons 44px,
clock ~38px, tray pill ~26px), so each column's children are centred
inside a column that is itself only as tall as its tallest child, not
the bar. The visual result is the items sitting a few px off the bar's
true centre, and the offset differs per column.

FIX: make all three columns fill the full bar height (height:100%) so
their flex children are centred inside the FULL bar height, and add
align-content:center to the grid so the grid itself cannot leave the
row sitting high or low. The 11b height (calc with the safe-area inset)
is untouched.
"""
def patch(path, old, new, count=1):
    s = open(path).read()
    n = s.count(old)
    assert n == count, f"{path}: anchor not unique/found ({n}): {old[:100]!r}"
    open(path, "w").write(s.replace(old, new, 1))
    print(f"  patched: {old[:70]!r}...")

patch("css/styles.css",
  "#taskbar{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,auto) minmax(0,1fr);height:calc(60px + env(safe-area-inset-bottom, 0px));",
  "#taskbar{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,auto) minmax(0,1fr);height:calc(60px + env(safe-area-inset-bottom, 0px));align-content:center;")
patch("css/styles.css",
  "#taskbar-left{display:flex;align-items:center;gap:10px;justify-self:start;min-width:0}",
  "#taskbar-left{display:flex;align-items:center;gap:10px;justify-self:start;min-width:0;height:100%}")
patch("css/styles.css",
  "#taskbar-apps{display:flex;gap:4px;align-items:center;justify-content:center;justify-self:center;min-width:0;max-width:100%;overflow-x:auto;scrollbar-width:none}",
  "#taskbar-apps{display:flex;gap:4px;align-items:center;justify-content:center;justify-self:center;min-width:0;max-width:100%;overflow-x:auto;scrollbar-width:none;height:100%}")
patch("css/styles.css",
  "#taskbar-right{display:flex;align-items:center;gap:10px;justify-self:end;flex-shrink:0}",
  "#taskbar-right{display:flex;align-items:center;gap:10px;justify-self:end;flex-shrink:0;height:100%}")

print("polish_repair11e_taskbar_center: ok")
