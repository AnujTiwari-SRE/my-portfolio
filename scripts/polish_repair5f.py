#!/usr/bin/env python3
"""Repair round 5f (browser verification 2026-12-03 16:31-16:36 IST).

The tray STILL did not open the Action Center after the 5e fix
(stacked listeners were real, but not the operative cause). Real
cause, found by tracing the click: the tray click DOES open the
panel — then the document-click closer at line 58 immediately
closes it again. That handler exempts only #tray-bell, not #tray,
so a tray click looks like an outside click. The bell worked
because its handler calls e.stopPropagation(). Fix both sides:
the tray handler stops propagation like the bell, and the line-58
closer exempts #tray as well (the line-800 closer already did).
"""
import io

def patch(path, old, new, n=1):
    s = io.open(path, encoding='utf-8').read()
    assert old in s, 'NOT FOUND in %s: %s' % (path, old[:90])
    s = s.replace(old, new, n)
    io.open(path, 'w', encoding='utf-8').write(s)
    print('patched', path, '::', old[:60].replace('\n', ' '))

patch('js/app.js',
      "  const tray=$('#tray'); if(tray) tray.onclick=e=>{ if(e.target.closest('#tray-vol')) return; toggleCcPanel(); };",
      "  const tray=$('#tray'); if(tray) tray.onclick=e=>{ e.stopPropagation(); if(e.target.closest('#tray-vol')) return; toggleCcPanel(); };")
patch('js/app.js',
      "document.addEventListener('click', e=>{ const b=notifBarEl(); if(b && b.style.display!=='none' && !b.contains(e.target) && !e.target.closest('#tray-bell')) hideNotifBar(); });",
      "document.addEventListener('click', e=>{ const b=notifBarEl(); if(b && b.style.display!=='none' && !b.contains(e.target) && !e.target.closest('#tray-bell') && !e.target.closest('#tray')) hideNotifBar(); });")
print('repair 5f done')
