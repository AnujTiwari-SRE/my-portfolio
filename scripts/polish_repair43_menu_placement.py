#!/usr/bin/env python3
"""Repair 43 (additional fix): the taskbar right-click menu opens far from
the click. Root cause: openTaskbarMenu (and openIconMenu) position the menu
with a HARDCODED 220px height clamp (top=min(y, innerHeight-220)). The
taskbar menu only has 2 items (~100px tall), so a right-click at the bottom
of the screen pushes it ~120px too high.
Fix: ONE shared helper placeIconMenu(x, y), called by all three #icon-menu
openers (openIconMenu, openTaskbarMenu, openStartMenu). It runs AFTER
innerHTML is set and the open class is added (so the menu is visible and
measurable), reads the menu's ACTUAL size via offsetWidth/offsetHeight, and
positions it at the cursor, shifting up/left only as far as its real size
requires to stay on screen. The desktop background menu (#ctx-menu, 260px
clamp) is a different element and is left alone.
"""
P_JS = '/home/hatch/workspace/ciago-os-portfolio/js/app.js'
js = open(P_JS, encoding='utf-8').read()
orig = js

# ---- 1. The shared helper (after hideIconMenu) ----
old = "function hideIconMenu(){ const m=iconMenuEl(); if(m) m.classList.remove('open'); const sd=document.getElementById('side-dock'); if(sd) sd.classList.remove('menu-open'); /* Repair 11f: show the dock again when the menu closes */ }"
new = old + """
/* Repair 43: one shared placer for every #icon-menu opener. It runs AFTER
   innerHTML is set and the open class is added (so the menu is visible and
   measurable) and uses the menu's REAL size — the old hardcoded 220px clamp
   pushed a 2-item (~100px) taskbar menu ~120px too high when right-clicking
   at the bottom of the screen. */
function placeIconMenu(x, y){
  const m=iconMenuEl(); if(!m) return;
  const mw=m.offsetWidth||220, mh=m.offsetHeight||120;
  m.style.left=Math.min(Math.max(x, 8), innerWidth-mw-8)+'px';
  m.style.top=Math.min(Math.max(y, 8), innerHeight-mh-8)+'px';
}"""
assert old in js, 'hideIconMenu not found'
js = js.replace(old, new, 1)

# ---- 2. openIconMenu: use the helper ----
old = """  m.style.left=Math.min(x, innerWidth-240)+'px'; m.style.top=Math.min(y, innerHeight-220)+'px';
  m.querySelectorAll('button').forEach(b=>b.onclick=()=>{ hideIconMenu(); iconMenuAction(b.dataset.a, path); });"""
new = """  placeIconMenu(x, y);
  m.querySelectorAll('button').forEach(b=>b.onclick=()=>{ hideIconMenu(); iconMenuAction(b.dataset.a, path); });"""
assert old in js, 'openIconMenu positioning not found'
js = js.replace(old, new, 1)

# ---- 3. openTaskbarMenu: use the helper ----
old = """  m.style.left=Math.min(x, innerWidth-240)+'px'; m.style.top=Math.min(y, innerHeight-220)+'px';
  m.querySelectorAll('button').forEach(b=>b.onclick=()=>{ hideIconMenu(); taskbarMenuAction(b.dataset.a, appId); });"""
new = """  placeIconMenu(x, y);
  m.querySelectorAll('button').forEach(b=>b.onclick=()=>{ hideIconMenu(); taskbarMenuAction(b.dataset.a, appId); });"""
assert old in js, 'openTaskbarMenu positioning not found'
js = js.replace(old, new, 1)

# ---- 4. openStartMenu: use the helper ----
old = """  m.style.left=Math.min(x, innerWidth-240)+'px'; m.style.top=Math.min(y, innerHeight-220)+'px';
  m.querySelectorAll('button').forEach(b=>b.onclick=()=>{ hideIconMenu(); startMenuAction(b.dataset.a, appId); });"""
new = """  placeIconMenu(x, y);
  m.querySelectorAll('button').forEach(b=>b.onclick=()=>{ hideIconMenu(); startMenuAction(b.dataset.a, appId); });"""
assert old in js, 'openStartMenu positioning not found'
js = js.replace(old, new, 1)

assert js != orig
open(P_JS, 'w', encoding='utf-8').write(js)
print('Repair 43 menu-placement patch applied')
