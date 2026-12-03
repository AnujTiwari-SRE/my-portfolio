#!/usr/bin/env python3
"""Repair 7 tray split, part 2 — the patches after the renderCcPanel
notif-wiring removal. (Part 1 applied cleanly up to that point; the
removal anchor matched twice because part 1 had already inserted the
same wiring block into renderNotifs, so it is anchored here on the
On-screen keyboard comment that follows renderCcPanel only.)
"""
import io

def patch(path, old, new):
    s = io.open(path, encoding='utf-8').read()
    assert old in s, 'NOT FOUND in %s :: %s' % (path, old[:80])
    assert s.count(old) == 1, 'NOT UNIQUE in %s :: %s (x%d)' % (path, old[:80], s.count(old))
    io.open(path, 'w', encoding='utf-8').write(s.replace(old, new, 1))
    print('patched %s :: %s' % (path, old[:70].replace('\n', ' ')))

def patch_all(path, old, new):
    s = io.open(path, encoding='utf-8').read()
    assert old in s, 'NOT FOUND in %s :: %s' % (path, old[:80])
    n = s.count(old)
    io.open(path, 'w', encoding='utf-8').write(s.replace(old, new))
    print('patched %s x%d :: %s' % (path, n, old[:70].replace('\n', ' ')))

JS = 'js/app.js'

# --- renderCcPanel: drop the notification wiring (now lives in renderNotifs)
patch(JS,
      "  const cl=b.querySelector('#notif-clear');\n"
      "  if(cl) cl.onclick=()=>{ clearNotifs(); };\n"
      "  b.querySelectorAll('.notif-x').forEach(x=>x.onclick=()=>{ NOTIFS.splice(+x.dataset.i,1); saveNotifs(); updateBellBadge(); renderNotifs(); });\n"
      "}\n\n/* ---------- On-screen keyboard",
      "}\n\n/* ---------- On-screen keyboard")

# --- clock closes both panels, then opens Calendar --------------------------
patch(JS,
      "const ck=$('#clock'); if(ck) ck.onclick=e=>{ e.stopPropagation(); route('calendar'); };",
      "const ck=$('#clock'); if(ck) ck.onclick=e=>{ e.stopPropagation(); hideCcPanel(); hideNotifBar(); route('calendar'); };")

# --- route + palettes know both entries -------------------------------------
patch(JS,
      "  if(id==='control') return toggleCcPanel();",
      "  if(id==='control') return toggleCcPanel();\n  if(id==='notifications') return toggleNotifBar();")
patch_all(JS,
      "['Action Center','control']",
      "['Quick Settings','control'],['Notifications','notifications']")

# --- Copilot docs + toasts name the split panels ----------------------------
patch(JS,
      "control:'control — opens the Action Center: quick settings + notifications.',",
      "control:'control — opens Quick Settings (Wi-Fi, Bluetooth, brightness, volume).',\n    notifications:'notifications — opens the Notifications panel (bell).',")
patch(JS,
      "case 'control': toggleCcPanel(); print(out,'Action Center '+(ccPanelOpen()?'opened':'closed')+' — click the Wi-Fi / battery / volume icons or the bell in the taskbar to toggle it.\\n'); break;",
      "case 'control': toggleCcPanel(); print(out,'Quick Settings '+(ccPanelOpen()?'opened':'closed')+' — click the Wi-Fi / battery / volume icons in the taskbar to toggle it; the bell opens Notifications.\\n'); break;\n    case 'notifications': toggleNotifBar(); print(out,'Notifications '+(notifBarOpen()?'opened':'closed')+' — click the bell in the taskbar to toggle it.\\n'); break;")
patch(JS,
      "w.title=wifiOn?\"Wi-Fi — Anuj's S24 (demo network)\":'Wi-Fi off — turn it on in the Action Center';",
      "w.title=wifiOn?\"Wi-Fi — Anuj's S24 (demo network)\":'Wi-Fi off — turn it on in Quick Settings';")
patch(JS,
      "toast('Sound is off — turn it on in the Action Center (or the speaker icon in the tray).');",
      "toast('Sound is off — turn it on in Quick Settings (or the speaker icon in the tray).');")

# --- the two doc copies describe the split (keeps 'opens from the taskbar')
patch_all(JS,
      "Action Center — control — Windows-style notifications + quick settings\n   that opens from the taskbar: click the Wi-Fi / battery / volume\n   icons or the bell in the taskbar (or type: control). Battery, volume +",
      "Quick Settings — control — Windows-style quick settings\n   that opens from the taskbar: click the Wi-Fi / battery / volume\n   icons in the taskbar (or type: control). Notifications open from the\n   bell in the taskbar (or type: notifications). Battery, volume +")

print('repair 7 tray split part 2 done')
