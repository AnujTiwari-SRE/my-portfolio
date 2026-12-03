#!/usr/bin/env python3
"""Repair 11h: clicking the dock search box collapses the dock (browser
check, 2026-12-04 01:33-01:36 IST).

The 11g browser check found the remaining menu/search bug: with the
icon menu open the dock panel and search box ARE visible (11g works),
but the moment the user clicks into the search box the panel slides
shut to a sliver and the search box goes off-screen — typing still
reaches the box and filters the list (the menu stays open, 11f works),
but the user types blind.

ROOT CAUSE (line 597): the dock's click handler toggles the panel on
ANY click that is not on a file row:
    sd.addEventListener('click',e=>{ if(!e.target.closest('.sd-item'))
        sd.classList.toggle('open'); });
The search box is not a .sd-item, so clicking it toggles the dock
closed. Hovering the search box kept the panel open (mouseenter), but
the click collapsed it — reproduced twice in the check.

FIX: the toggle now ignores clicks on the search box (and on the
header, which is also not a file row). Clicking a file row still
selects/opens it; clicking the dock's empty background still toggles.
"""
def patch(path, old, new, count=1):
    s = open(path).read()
    n = s.count(old)
    assert n == count, f"{path}: anchor not unique/found ({n}): {old[:100]!r}"
    open(path, "w").write(s.replace(old, new, 1))
    print(f"  patched: {old[:70]!r}...")

patch("js/app.js",
  "sd.addEventListener('click',e=>{ if(!e.target.closest('.sd-item')) sd.classList.toggle('open'); });",
  "sd.addEventListener('click',e=>{ if(!e.target.closest('.sd-item')&&!e.target.closest('#sd-search')&&!e.target.closest('.sd-head')) sd.classList.toggle('open'); }); /* Repair 11h: clicking the search box (or header) must not toggle the dock shut — the user clicks the search to type, and the menu stays open while they do */")

print("polish_repair11h_dock_search_click: ok")
