#!/usr/bin/env python3
"""Repair round 5e (browser verification 2026-12-03 16:13-16:18 IST).

Tray icons did not open the Action Center (5 attempts, plus a click
while open did not close it), while the bell worked fine. Root cause:
updateTray() runs on boot AND on every sound/volume change, and each
run did tray.addEventListener('click', ...) — stacking another
identical listener. Every tray click then fired toggleCcPanel N
times: with an even N the panel toggled open-then-closed (net
nothing). The bell uses onclick assignment, which replaces instead
of stacking — the tray now does the same. Also updates the two
stale "Control Center" tooltip texts to Action Center.
"""
import io

def patch(path, old, new, n=1):
    s = io.open(path, encoding='utf-8').read()
    assert old in s, 'NOT FOUND in %s: %s' % (path, old[:90])
    s = s.replace(old, new, n)
    io.open(path, 'w', encoding='utf-8').write(s)
    print('patched', path, '::', old[:60].replace('\n', ' '))

patch('js/app.js',
      "  const tray=$('#tray'); if(tray) tray.addEventListener('click', e=>{ if(e.target.closest('#tray-vol')) return; toggleCcPanel(); });",
      "  const tray=$('#tray'); if(tray) tray.onclick=e=>{ if(e.target.closest('#tray-vol')) return; toggleCcPanel(); };")
patch('js/app.js',
      "w.title=wifiOn?\"Wi-Fi — Anuj's S24 (demo network)\":'Wi-Fi off — turn it on in Control Center';",
      "w.title=wifiOn?\"Wi-Fi — Anuj's S24 (demo network)\":'Wi-Fi off — turn it on in the Action Center';")
patch('index.html',
      'title="Quick settings — click to open Control Center"',
      'title="Action Center — click to open"')
print('repair 5e done')
