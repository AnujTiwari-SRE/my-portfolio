#!/usr/bin/env python3
"""Repair 7 (user, 2026-12-03 20:54 IST) — split the tray: Windows 11 style.

The user noticed the bell, Wi-Fi and the rest all open the same panel.
At 20:10 they had chosen to keep the merged panel while the tray was
restyled; using it, the merged behaviour is what now bothers them, so
the panels split like real Windows 11:

- tray icons (Wi-Fi / battery / speaker) -> Quick Settings ONLY
  (#qs-panel: the 11 tiles, sliders, music card, footer).
- bell -> Notifications ONLY (#notif-panel: the notification list).
- clock -> Calendar app (unchanged), and now also closes both panels.
- opening one panel closes the other; each panel closes on an outside
  click, exempting only its own trigger (the Repair 5f lesson: both
  triggers stopPropagation, and the closers exempt them).

The Quick Settings CONTENT is unchanged (all 11 tiles, same order) and
the notifications content is unchanged — only the triggers split.
Ctrl+K and the terminal gain a `notifications` entry next to `control`.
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

HTML = 'index.html'
CSS = 'css/styles.css'
JS = 'js/app.js'

# --- HTML: one merged panel -> two panels ----------------------------------
patch(HTML,
      '  <div id="action-center" role="dialog" aria-label="Action Center" style="display:none"></div>',
      '  <div id="qs-panel" role="dialog" aria-label="Quick settings" style="display:none"></div>\n'
      '  <div id="notif-panel" role="dialog" aria-label="Notifications" style="display:none"></div>')
patch(HTML,
      'title="Action Center — click to open"',
      'title="Quick settings — click to open"')

# --- CSS: the shared panel rule now covers both panels ----------------------
patch(CSS,
      "#action-center{display:none;position:fixed;",
      "#qs-panel,#notif-panel{display:none;position:fixed;")
patch(CSS,
      "#action-center.open{display:block}",
      "#qs-panel.open,#notif-panel.open{display:block}")
patch(CSS,
      "@media (max-width:400px){#action-center{padding:12px;",
      "@media (max-width:400px){#qs-panel,#notif-panel{padding:12px;")

# --- JS: getters point at their own panel ----------------------------------
patch(JS,
      "function notifBarEl(){ return document.getElementById('action-center'); }",
      "function notifBarEl(){ return document.getElementById('notif-panel'); }")
patch(JS,
      "function ccPanelEl(){ return document.getElementById('action-center'); }",
      "function ccPanelEl(){ return document.getElementById('qs-panel'); }")

# --- JS: renderNotifs renders ONLY notifications into its own panel --------
patch(JS,
      "function renderNotifs(){ renderCcPanel(); }",
      "function renderNotifs(){\n"
      "  const b=notifBarEl(); if(!b) return;\n"
      "  b.innerHTML='<div class=\"ac-sec\">'+notifsHTML()+'</div>';\n"
      "  const cl=b.querySelector('#notif-clear');\n"
      "  if(cl) cl.onclick=()=>{ clearNotifs(); };\n"
      "  b.querySelectorAll('.notif-x').forEach(x=>x.onclick=()=>{ NOTIFS.splice(+x.dataset.i,1); saveNotifs(); updateBellBadge(); renderNotifs(); });\n"
      "}")

# --- JS: opening one panel closes the other --------------------------------
patch(JS,
      "function toggleNotifBar(){ const b=notifBarEl(); if(!b) return; if(notifBarOpen()){ hideNotifBar(); } else { renderNotifs(); b.style.display='block'; } }",
      "function toggleNotifBar(){ const b=notifBarEl(); if(!b) return; if(notifBarOpen()){ hideNotifBar(); } else { hideCcPanel(); renderNotifs(); b.style.display='block'; } }")
patch(JS,
      "function toggleCcPanel(){ const p=ccPanelEl(); if(!p) return; if(ccPanelOpen()){ hideCcPanel(); } else { renderCcPanel(); p.style.display='block'; p.classList.add('open'); } }",
      "function toggleCcPanel(){ const p=ccPanelEl(); if(!p) return; if(ccPanelOpen()){ hideCcPanel(); } else { hideNotifBar(); renderCcPanel(); p.style.display='block'; p.classList.add('open'); } }")

# --- JS: notif closer exempts only its own trigger (the bell) --------------
patch(JS,
      "document.addEventListener('click', e=>{ const b=notifBarEl(); if(b && b.style.display!=='none' && !b.contains(e.target) && !e.target.closest('#tray-bell') && !e.target.closest('#tray')) hideNotifBar(); });",
      "document.addEventListener('click', e=>{ const b=notifBarEl(); if(b && b.style.display!=='none' && !b.contains(e.target) && !e.target.closest('#tray-bell')) hideNotifBar(); }); /* Repair 7: the tray opens Quick Settings, not Notifications — a tray click must not keep this panel open */")

# --- JS: QS closer targets the QS panel ------------------------------------
patch(JS,
      "document.addEventListener('click', e=>{ const p=document.getElementById('action-center'); if(p && p.style.display!=='none' && !p.contains(e.target) && !e.target.closest('#tray') && !e.target.closest('.window')) hideCcPanel(); });",
      "document.addEventListener('click', e=>{ const p=document.getElementById('qs-panel'); if(p && p.style.display!=='none' && !p.contains(e.target) && !e.target.closest('#tray') && !e.target.closest('.window')) hideCcPanel(); });")

# --- JS: context-menu guard covers both panels ------------------------------
patch(JS,
      "if(e.target.closest('.window')||e.target.closest('#dock')||e.target.closest('#topbar')||e.target.closest('#action-center')||e.target.closest('#app-grid')||e.target.closest('#desktop-icons')) return;",
      "if(e.target.closest('.window')||e.target.closest('#dock')||e.target.closest('#topbar')||e.target.closest('#qs-panel')||e.target.closest('#notif-panel')||e.target.closest('#app-grid')||e.target.closest('#desktop-icons')) return;")

# --- JS: renderCcPanel renders ONLY Quick Settings now ----------------------
patch(JS,
      "  b.innerHTML='<div class=\"ac-sec\">'+notifsHTML()+'</div><div class=\"ac-sec\"><div class=\"ac-sec-h\">Quick settings</div>'",
      "  b.innerHTML='<div class=\"ac-sec\"><div class=\"ac-sec-h\">Quick settings</div>'")
patch(JS,
      "  const cl=b.querySelector('#notif-clear');\n"
      "  if(cl) cl.onclick=()=>{ clearNotifs(); };\n"
      "  b.querySelectorAll('.notif-x').forEach(x=>x.onclick=()=>{ NOTIFS.splice(+x.dataset.i,1); saveNotifs(); updateBellBadge(); renderNotifs(); });\n"
      "}",
      "}")

# --- JS: clock closes both panels, then opens Calendar ----------------------
patch(JS,
      "const ck=$('#clock'); if(ck) ck.onclick=e=>{ e.stopPropagation(); route('calendar'); };",
      "const ck=$('#clock'); if(ck) ck.onclick=e=>{ e.stopPropagation(); hideCcPanel(); hideNotifBar(); route('calendar'); };")

# --- JS: route + palettes know both entries ---------------------------------
patch(JS,
      "  if(id==='control') return toggleCcPanel();",
      "  if(id==='control') return toggleCcPanel();\n  if(id==='notifications') return toggleNotifBar();")
patch_all(JS,
      "['Action Center','control']",
      "['Quick Settings','control'],['Notifications','notifications']")

# --- JS: Copilot docs + toasts name the split panels ------------------------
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

# --- JS: the two doc copies describe the split (keeps 'opens from the taskbar')
patch_all(JS,
      "Action Center — control — Windows-style notifications + quick settings\n   that opens from the taskbar: click the Wi-Fi / battery / volume\n   icons or the bell in the taskbar (or type: control). Battery, volume +",
      "Quick Settings — control — Windows-style quick settings\n   that opens from the taskbar: click the Wi-Fi / battery / volume\n   icons in the taskbar (or type: control). Notifications open from the\n   bell in the taskbar (or type: notifications). Battery, volume +")

print('repair 7 tray split done')
