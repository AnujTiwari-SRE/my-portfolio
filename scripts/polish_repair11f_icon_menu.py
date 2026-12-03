#!/usr/bin/env python3
"""Repair 11f: the dock's right-click menu auto-closes, and its handle
shows next to the menu (user, 2026-12-04 00:56 IST, screenshot).

USER REPORT: "Its auto closes when i type something or right click
and when opened hide the arrow with the box only on open not on close."

1. AUTO-CLOSES WHEN TYPING: the menu opens on right-click, but to type
   in the dock search the user must click the search box first — and the
   document click closer (line 687) hides the icon menu on ANY click
   outside #icon-menu, including clicks inside the dock. So the menu
   dies the moment they click to type. Same for a touch long-press:
   the press point is on a dock item (outside #icon-menu), so the
   trailing click closes the menu it just opened.
   FIX: the document click closer now exempts #side-dock — clicks and
   typing inside the dock no longer close the icon menu. It still
   closes on a left-click on the desktop/a window, on Escape, or when
   an action is picked.
2. AUTO-CLOSES ON RIGHT-CLICK: right-clicking the desktop opens the
   desktop context menu, but the icon menu was left open beside it
   (two menus), and the desktop menu's buttons hide it via hideCtxMenu.
   FIX: the document contextmenu handler now hides the icon menu first,
   so a desktop right-click cleanly swaps menus; a right-click on a
   dock item still repositions the icon menu (its handler stops
   propagation, so the document handler never runs).
3. HIDE THE ARROW WITH THE BOX WHILE OPEN: while the menu is open the
   dock's handle (the ">" chevron in its pill) sits right beside the
   menu and looks cluttered. FIX: openIconMenu adds a `menu-open` class
   to #side-dock that fades the whole dock (sliver + handle) out, and
   hideIconMenu removes it so the dock comes back when the menu closes.
   Only while open — never on close.
"""
def patch(path, old, new, count=1):
    s = open(path).read()
    n = s.count(old)
    assert n == count, f"{path}: anchor not unique/found ({n}): {old[:100]!r}"
    open(path, "w").write(s.replace(old, new, 1))
    print(f"  patched: {old[:70]!r}...")

# 1. Clicks inside the dock no longer close the icon menu.
patch("js/app.js",
  "document.addEventListener('click', e=>{ const m=ctxMenuEl(); if(m&&m.classList.contains('open')&&!m.contains(e.target)) hideCtxMenu(); const im=iconMenuEl(); if(im&&im.classList.contains('open')&&!im.contains(e.target)) hideIconMenu();",
  "document.addEventListener('click', e=>{ const m=ctxMenuEl(); if(m&&m.classList.contains('open')&&!m.contains(e.target)) hideCtxMenu(); const im=iconMenuEl(); if(im&&im.classList.contains('open')&&!im.contains(e.target)&&!e.target.closest('#side-dock')) hideIconMenu(); /* Repair 11f: a click inside the dock (e.g. the search box, to type) must not close the icon menu */")

# 2. A desktop right-click cleanly swaps to the desktop menu.
patch("js/app.js",
  "  e.preventDefault(); hideCcPanel(); openCtxMenu(e.clientX, e.clientY);",
  "  e.preventDefault(); hideCcPanel(); hideIconMenu(); openCtxMenu(e.clientX, e.clientY); /* Repair 11f: do not leave the icon menu open beside the desktop menu */")

# 3. Hide the dock (handle + sliver) while the icon menu is open.
patch("js/app.js",
  "function openIconMenu(path, x, y){\n  const m=iconMenuEl(); if(!m) return;",
  "function openIconMenu(path, x, y){\n  const m=iconMenuEl(); if(!m) return;\n  const sd=document.getElementById('side-dock'); if(sd) sd.classList.add('menu-open'); /* Repair 11f: hide the dock handle + sliver while the menu is open */")
patch("js/app.js",
  "function hideIconMenu(){ const m=iconMenuEl(); if(m) m.classList.remove('open'); }",
  "function hideIconMenu(){ const m=iconMenuEl(); if(m) m.classList.remove('open'); const sd=document.getElementById('side-dock'); if(sd) sd.classList.remove('menu-open'); /* Repair 11f: show the dock again when the menu closes */ }")

# CSS: the menu-open dock fades out (handle + sliver together).
patch("css/styles.css",
  "#side-dock.open #side-dock-handle svg{transform:rotate(180deg)}",
  "#side-dock.open #side-dock-handle svg{transform:rotate(180deg)}\n#side-dock.menu-open{opacity:0;pointer-events:none} /* Repair 11f: hide the dock (handle + sliver) while its right-click menu is open; hideIconMenu removes the class */")

print("polish_repair11f_icon_menu: ok")
