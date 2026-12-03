#!/usr/bin/env python3
"""Repair 11c (part 2): 'Clear all' closes the whole Action Center.

USER REPORT (2026-12-04 00:36 IST): clicking 'Clear all' in the
notifications section closes the Quick Settings panel too — it should
just clear the notifications and leave the panel open.

ROOT CAUSE: the 'Clear all' button's handler calls clearNotifs(), which
re-renders the whole panel (renderCcPanel sets innerHTML). That DESTROYS
the button the user just clicked. The click then bubbles up to the
document-click closer, which checks !panel.contains(e.target) — but
e.target is now a DETACHED element, so contains() is false, and the
closer thinks the click was outside the panel and hides it. The same
bug hits each notification's individual dismiss (X) button, which also
re-renders.

FIX (two layers):
1. The 'Clear all' and per-notification dismiss handlers stop the click
   from propagating to the document closer — the click was handled
   inside the panel, so the closer must never see it.
2. The document closer itself gains an isConnected guard: if the click
   target is no longer in the document, it was removed by its own
   handler (i.e. it WAS inside), so the closer skips it. This covers
   any other internal button that re-renders in future.
"""
import sys

def patch(path, old, new, count=1):
    s = open(path).read()
    n = s.count(old)
    assert n == count, f"{path}: anchor not unique/found ({n}): {old[:100]!r}"
    open(path, "w").write(s.replace(old, new, 1))
    print(f"  patched: {old[:70]!r}...")

# 1. Stop the click from reaching the document closer.
patch("js/app.js",
  "  const cl=b.querySelector('#notif-clear');\n  if(cl) cl.onclick=()=>{ clearNotifs(); };",
  "  const cl=b.querySelector('#notif-clear');\n  if(cl) cl.onclick=(e)=>{ e.stopPropagation(); clearNotifs(); }; /* Repair 11c: without this, the re-render detaches the button and the document closer thinks the click was outside */")
patch("js/app.js",
  "  b.querySelectorAll('.notif-x').forEach(x=>x.onclick=()=>{ NOTIFS.splice(+x.dataset.i,1); saveNotifs(); updateBellBadge(); renderNotifs(); });",
  "  b.querySelectorAll('.notif-x').forEach(x=>x.onclick=(e)=>{ e.stopPropagation(); NOTIFS.splice(+x.dataset.i,1); saveNotifs(); updateBellBadge(); renderNotifs(); }); /* Repair 11c: same detach-then-close bug as Clear all */")

# 2. The closer ignores clicks whose target was detached by its own handler.
patch("js/app.js",
  "document.addEventListener('click', e=>{ const b=notifBarEl(); if(b && b.style.display!=='none' && !b.contains(e.target) && !e.target.closest('#tray-bell') && !e.target.closest('#tray')) hideNotifBar(); });",
  "document.addEventListener('click', e=>{ const b=notifBarEl(); if(b && b.style.display!=='none' && e.target.isConnected && !b.contains(e.target) && !e.target.closest('#tray-bell') && !e.target.closest('#tray')) hideNotifBar(); }); /* Repair 11c: a detached target was removed by its own handler, so it was inside — do not close */")

print("polish_repair11c_clearall: ok")
