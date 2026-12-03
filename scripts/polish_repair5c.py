#!/usr/bin/env python3
"""Repair round 5c (user, 2026-12-03): Windows-style Action Center.

Replaces the side notification bar (#notif-bar) and the separate
Quick Settings flyout (#cc-panel) with ONE bottom-right panel
(#action-center), like Windows: notifications on top (with Clear
all), quick settings below (tiles, sliders, music card, more
toggles, footer actions). The bell and the tray icons both open it;
the clock still opens the Calendar app (Repair 3 decision kept).

Kept function names (toggleCcPanel, renderCcPanel, ...) now point
at the action center so every existing call site keeps working;
renderCcPanel renders the whole panel, renderNotifs is a wrapper.
User-visible labels change: Control Center -> Action Center.
"""
import io

JS = 'js/app.js'
CSS = 'css/styles.css'
HTML = 'index.html'

def patch(path, old, new, n=1):
    s = io.open(path, encoding='utf-8').read()
    assert old in s, 'NOT FOUND in %s: %s' % (path, old[:90])
    s = s.replace(old, new, n)
    io.open(path, 'w', encoding='utf-8').write(s)
    print('patched', path, '::', old[:60].replace('\n', ' '))

def splice(path, start_marker, end_marker, new_text):
    s = io.open(path, encoding='utf-8').read()
    a = s.index(start_marker)
    b = s.index(end_marker, a)
    s = s[:a] + new_text + s[b:]
    io.open(path, 'w', encoding='utf-8').write(s)
    print('spliced', path, '::', start_marker[:50])

# --- 1. one panel element ---
patch(HTML,
      '  <div id="cc-panel" role="dialog" aria-label="Quick settings" style="display:none"></div>\n  <div id="notif-bar" role="dialog" aria-label="Notifications" style="display:none"></div>\n',
      '  <div id="action-center" role="dialog" aria-label="Action Center" style="display:none"></div>\n')

# --- 2. both getters point at the action center ---
patch(JS,
      "function notifBarEl(){ return document.getElementById('notif-bar'); }",
      "function notifBarEl(){ return document.getElementById('action-center'); }")
patch(JS,
      "function ccPanelEl(){ return document.getElementById('cc-panel'); }",
      "function ccPanelEl(){ return document.getElementById('action-center'); }")

# --- 3. renderNotifs becomes a notifsHTML builder + wrapper ---
NEW_NOTIFS = r'''function notifsHTML(){
  const notifs=NOTIFS.slice(0,20);
  const list=(notifs.length
    ? '<div class="notif-list">'+notifs.map((n,i)=>{
        const app=NOTIF_APP[n.category]||'Ciago OS';
        return '<div class="notif-card"><div class="notif-head"><span class="notif-app-ico">'+icon(n.icon||'bell')+'</span><b>'+esc(app)+'</b><span class="notif-time">'+esc(timeAgo(n.t))+'</span><button class="notif-x" data-i="'+i+'" aria-label="Dismiss notification">\u00d7</button></div><div class="notif-title">'+esc(n.title)+'</div>'+(n.body?'<div class="notif-body">'+esc(n.body)+'</div>':'')+'</div>';
      }).join('')+'</div>'
    : '<div class="cal-empty">'+icon('bell')+'<h4>No Notifications</h4><p>Notifications from Ciago OS appear here.</p></div>');
  return '<div class="notif-bar-head"><h3>Notifications</h3>'+(notifs.length?'<button class="cal-clear" id="notif-clear">Clear all</button>':'')+'</div>'+list;
}
function renderNotifs(){ renderCcPanel(); }
'''
splice(JS, 'function renderNotifs(){', "document.addEventListener('click', e=>{ const b=notifBarEl();", NEW_NOTIFS)

# --- 4. toggleNotifBar no longer hides the (same) panel before opening ---
patch(JS,
      "function toggleNotifBar(){ const b=notifBarEl(); if(!b) return; if(notifBarOpen()){ hideNotifBar(); } else { hideCcPanel(); renderNotifs(); b.style.display='block'; } }",
      "function toggleNotifBar(){ const b=notifBarEl(); if(!b) return; if(notifBarOpen()){ hideNotifBar(); } else { renderNotifs(); b.style.display='block'; } }")

# --- 5. renderCcPanel renders notifications + quick settings ---
patch(JS,
      "  b.innerHTML='<div class=\"cc-slider-row\">",
      "  b.innerHTML='<div class=\"ac-sec\">'+notifsHTML()+'</div><div class=\"ac-sec\"><div class=\"ac-sec-h\">Quick settings</div><div class=\"cc-slider-row\">")
patch(JS,
      "    +'<div class=\"cc-power-menu\" id=\"cc-power-menu\" style=\"display:none\"><button class=\"btn small\" id=\"cc-restart\">\\u21bb Restart</button> <button class=\"btn small ghost\" id=\"cc-shutdown\">\\u23fb Shut down</button></div>';",
      "    +'<div class=\"cc-power-menu\" id=\"cc-power-menu\" style=\"display:none\"><button class=\"btn small\" id=\"cc-restart\">\\u21bb Restart</button> <button class=\"btn small ghost\" id=\"cc-shutdown\">\\u23fb Shut down</button></div></div>';")
patch(JS,
      "    saveCc(); applyCc(); renderCcPanel();\n  });\n}",
      "    saveCc(); applyCc(); renderCcPanel();\n  });\n  const cl=b.querySelector('#notif-clear');\n  if(cl) cl.onclick=()=>{ clearNotifs(); };\n  b.querySelectorAll('.notif-x').forEach(x=>x.onclick=()=>{ NOTIFS.splice(+x.dataset.i,1); saveNotifs(); updateBellBadge(); renderNotifs(); });\n}")

# --- 6. remaining #cc-panel selectors ---
patch(JS,
      "document.addEventListener('click', e=>{ const p=document.getElementById('cc-panel');",
      "document.addEventListener('click', e=>{ const p=document.getElementById('action-center');")
patch(JS,
      "||e.target.closest('#cc-panel')||",
      "||e.target.closest('#action-center')||")

# --- 7. user-visible labels: Control Center -> Action Center ---
patch(JS,
      "    case 'control': toggleCcPanel(); print(out,'Control Center '+(ccPanelOpen()?'opened':'closed')+' — click the Wi-Fi / battery / volume icons in the top-right corner to toggle it.\\n'); break;",
      "    case 'control': toggleCcPanel(); print(out,'Action Center '+(ccPanelOpen()?'opened':'closed')+' — click the Wi-Fi / battery / volume icons or the bell in the taskbar to toggle it.\\n'); break;")
for _ in range(2):
    patch(JS, "['Control Center','control']", "['Action Center','control']")
patch(JS,
      "Control Center — control — Fedora-style quick settings that drop",
      "Action Center — control — Windows-style notifications + quick settings")
patch(JS,
      "down from the top-right corner: click the Wi-Fi / battery / volume",
      "that opens from the taskbar: click the Wi-Fi / battery / volume")
patch(JS,
      "icons in the top bar (or type: control)",
      "icons or the bell in the taskbar (or type: control)")

# --- 8. CSS: #cc-panel -> #action-center (glass, like the windows) ---
patch(CSS,
      "#cc-panel{display:none;position:fixed;top:auto;bottom:68px;right:8px;width:min(400px,calc(100vw - 16px));max-height:calc(100vh - 60px);overflow-y:auto;overflow-x:hidden;background:var(--panel);border:1px solid var(--border);border-radius:20px;box-shadow:0 18px 50px rgba(0,0,0,.7);padding:16px;z-index:8500;box-sizing:border-box;font-family:system-ui,-apple-system,\"Segoe UI\",Roboto,\"Helvetica Neue\",Arial,sans-serif}",
      "#action-center{display:none;position:fixed;top:auto;bottom:68px;right:8px;width:min(400px,calc(100vw - 16px));max-height:calc(100vh - 60px);overflow-y:auto;overflow-x:hidden;background:rgba(35,38,51,.78);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);border:1px solid rgba(255,255,255,.16);border-radius:20px;box-shadow:0 18px 50px rgba(0,0,0,.7);padding:16px;z-index:8500;box-sizing:border-box;font-family:system-ui,-apple-system,\"Segoe UI\",Roboto,\"Helvetica Neue\",Arial,sans-serif}\n.ac-sec{margin-bottom:16px}\n.ac-sec:last-child{margin-bottom:0}\n.ac-sec-h{font-size:12px;font-weight:700;color:var(--text-secondary);text-transform:uppercase;letter-spacing:.5px;margin:0 0 10px}")
patch(CSS,
      "#cc-panel.open{display:block}",
      "#action-center.open{display:block}")
patch(CSS,
      "@media (max-width:400px){#cc-panel{padding:12px;",
      "@media (max-width:400px){#action-center{padding:12px;")
# the old side bar rule is dead now
patch(CSS,
      "#notif-bar{position:fixed;top:0;right:0;bottom:60px;width:min(360px,92vw);z-index:7500;background:rgba(35,38,51,.88);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);border-left:1px solid rgba(255,255,255,.16);padding:16px;overflow-y:auto}\n",
      "")
print('repair 5c done')
