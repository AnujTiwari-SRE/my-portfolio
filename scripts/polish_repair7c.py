#!/usr/bin/env python3
"""Repair 7c (user, 2026-12-03 21:26 IST) — the user corrects Repair 7:

1. Start menu: "I was not saying like this — I just mean the search
   bar full width and the SAME layout design. Revert back, just make
   the search bar full width, and the pinned-apps icon size is good
   now, preserve that." So: the old Launchpad layout returns (A-Z
   list left, Pinned Apps + Recent Apps right), the search stays a
   full-width row on top, and the smaller 44px pinned icons + equal
   88px tiles are kept. Pinned goes back to 4 columns (the right
   column is narrower than the full-width row was).

2. Tray: "revert it — I mean only to GROUP the bell icon with the
   Wi-Fi and other. You done different." So: the split is reverted —
   ONE merged Action Center again (notifications on top, Quick
   Settings below), opened by both the tray and the bell — and the
   bell moves INTO the tray pill, grouped with Wi-Fi, battery and
   volume, instead of sitting alone at the far right after the clock.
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
    n = s.count(old)
    assert n >= 1, 'NOT FOUND in %s :: %s' % (path, old[:80])
    io.open(path, 'w', encoding='utf-8').write(s.replace(old, new))
    print('patched x%d %s :: %s' % (n, path, old[:70].replace('\n', ' ')))

HTML = 'index.html'
CSS = 'css/styles.css'
JS = 'js/app.js'

# --- CSS: one panel, 4-col Pinned, bell styled as a pill icon ----------------
patch(CSS, '#qs-panel,#notif-panel{display:none;', '#action-center{display:none;')
patch(CSS, '#qs-panel.open,#notif-panel.open{display:block}', '#action-center.open{display:block}')
patch(CSS, '@media (max-width:400px){#qs-panel,#notif-panel{padding:12px', '@media (max-width:400px){#action-center{padding:12px')
patch(CSS, '#ag-pinned{grid-template-columns:repeat(6,1fr)}', '#ag-pinned{grid-template-columns:repeat(4,1fr)}')
patch(CSS, '.ag-panel.ag-launch-panel>.ag-h{margin:18px 0 10px}\n', '')
patch(CSS,
      '.tb-bell{position:relative;display:flex;align-items:center;justify-content:center;min-width:36px}',
      '.tb-bell{position:relative;display:flex;align-items:center;justify-content:center;background:none;border:0;color:var(--text);cursor:pointer}')

# --- JS: getters back to the one panel ---------------------------------------
patch(JS, "function notifBarEl(){ return document.getElementById('notif-panel'); }",
      "function notifBarEl(){ return document.getElementById('action-center'); }")
patch(JS, "function ccPanelEl(){ return document.getElementById('qs-panel'); }",
      "function ccPanelEl(){ return document.getElementById('action-center'); }")
patch(JS, "if(notifBarOpen()){ hideNotifBar(); } else { hideCcPanel(); renderNotifs(); b.style.display='block'; }",
      "if(notifBarOpen()){ hideNotifBar(); } else { renderNotifs(); b.style.display='block'; }")
patch(JS, "if(ccPanelOpen()){ hideCcPanel(); } else { hideNotifBar(); renderCcPanel(); p.style.display='block'; p.classList.add('open'); }",
      "if(ccPanelOpen()){ hideCcPanel(); } else { renderCcPanel(); p.style.display='block'; p.classList.add('open'); }")
patch(JS,
      "function renderNotifs(){\n  const b=notifBarEl(); if(!b) return;\n  b.innerHTML='<div class=\"ac-sec\">'+notifsHTML()+'</div>';\n  const cl=b.querySelector('#notif-clear');\n  if(cl) cl.onclick=()=>{ clearNotifs(); };\n  b.querySelectorAll('.notif-x').forEach(x=>x.onclick=()=>{ NOTIFS.splice(+x.dataset.i,1); saveNotifs(); updateBellBadge(); renderNotifs(); });\n}",
      "function renderNotifs(){ renderCcPanel(); } /* merged Action Center: notifications render as the top section of the one panel */")
patch(JS,
      "document.addEventListener('click', e=>{ const b=notifBarEl(); if(b && b.style.display!=='none' && !b.contains(e.target) && !e.target.closest('#tray-bell')) hideNotifBar(); }); /* Repair 7: the tray opens Quick Settings, not Notifications — a tray click must not keep this panel open */",
      "document.addEventListener('click', e=>{ const b=notifBarEl(); if(b && b.style.display!=='none' && !b.contains(e.target) && !e.target.closest('#tray-bell') && !e.target.closest('#tray')) hideNotifBar(); });")
patch(JS, "ck.onclick=e=>{ e.stopPropagation(); hideCcPanel(); hideNotifBar(); route('calendar'); };",
      "ck.onclick=e=>{ e.stopPropagation(); hideCcPanel(); route('calendar'); };")
patch(JS, "  if(id==='notifications') return toggleNotifBar();\n", "")
patch(JS, "document.addEventListener('click', e=>{ const p=document.getElementById('qs-panel');",
      "document.addEventListener('click', e=>{ const p=document.getElementById('action-center');")
patch(JS, "e.target.closest('#qs-panel')||e.target.closest('#notif-panel')",
      "e.target.closest('#action-center')")
patch(JS, "b.innerHTML='<div class=\"ac-sec\"><div class=\"ac-sec-h\">Quick settings</div>'",
      "b.innerHTML='<div class=\"ac-sec\">'+notifsHTML()+'</div><div class=\"ac-sec\"><div class=\"ac-sec-h\">Quick settings</div>'")
patch(JS, "  b.querySelector('#cc-shot').onclick=async()=>",
      "  const cl=b.querySelector('#notif-clear');\n  if(cl) cl.onclick=()=>{ clearNotifs(); };\n  b.querySelectorAll('.notif-x').forEach(x=>x.onclick=()=>{ NOTIFS.splice(+x.dataset.i,1); saveNotifs(); updateBellBadge(); renderNotifs(); });\n  b.querySelector('#cc-shot').onclick=async()=>")
patch_all(JS, "['Quick Settings','control'],['Notifications','notifications']", "['Action Center','control']")
patch(JS, "control:'control — opens Quick Settings (Wi-Fi, Bluetooth, brightness, volume).',",
      "control:'control — opens the Action Center (notifications + Quick Settings).',")
patch(JS, "    notifications:'notifications — opens the Notifications panel (bell).',\n", "")
patch(JS,
      "case 'control': toggleCcPanel(); print(out,'Quick Settings '+(ccPanelOpen()?'opened':'closed')+' — click the Wi-Fi / battery / volume icons in the taskbar to toggle it; the bell opens Notifications.\\n'); break;",
      "case 'control': toggleCcPanel(); print(out,'Action Center '+(ccPanelOpen()?'opened':'closed')+' — notifications on top, quick settings below; click the tray icons or the bell in the taskbar to toggle it.\\n'); break;")
patch(JS,
      "    case 'notifications': toggleNotifBar(); print(out,'Notifications '+(notifBarOpen()?'opened':'closed')+' — click the bell in the taskbar to toggle it.\\n'); break;\n",
      "")
patch(JS, "'Wi-Fi off — turn it on in Quick Settings'", "'Wi-Fi off — turn it on in the Action Center'")
patch(JS, "'Sound is off — turn it on in Quick Settings (or the speaker icon in the tray).'",
      "'Sound is off — turn it on in the Action Center (or the speaker icon in the tray).'")

# --- Start menu: old Launchpad layout returns, search stays full width -------
patch(JS,
      "    +'<h3 class=\"ag-h\">Pinned Apps</h3><div class=\"ag-grid\" id=\"ag-pinned\">'+pinnedTiles+'</div>'\n",
      "")
patch(JS,
      "    +'<div class=\"ag-right\"><h3 class=\"ag-h\">Recent Apps</h3>'+",
      "    +'<div class=\"ag-right\"><h3 class=\"ag-h\">Pinned Apps</h3><div class=\"ag-grid\" id=\"ag-pinned\">'+pinnedTiles+'</div>'\n    +'<h3 class=\"ag-h\">Recent Apps</h3>'+")

# --- docs (instruction.txt copy — real newlines) ------------------------------
patch(JS,
      "   Quick Settings — control — Windows-style quick settings\n   that opens from the taskbar: click the Wi-Fi / battery / volume\n   icons in the taskbar (or type: control). Notifications open from the\n   bell in the taskbar (or type: notifications). Battery, volume +",
      "   Action Center — control — Windows-style notifications +\n   quick settings that opens from the taskbar: click the tray\n   (Wi-Fi / battery / volume / bell) or type: control. Battery, volume +")

print('repair 7c done')
