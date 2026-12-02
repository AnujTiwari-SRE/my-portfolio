import re

# Aero Phase 4, part 2 — side notification bar (user, 2026-11-30 21:06
# IST: "NO combined calendar+notifications popover — only the side
# notification bar"). Notifications move out of the clock's calendar
# popover into a slide-in bar on the right, opened from a bell button
# in the taskbar. The clock popover keeps calendar + world clocks only.

h_path = "index.html"
h = open(h_path, encoding="utf-8").read()
old = '  <div id="cal-popover" class="gnome-pop" role="dialog" aria-label="Calendar, world clocks and notifications" style="display:none"></div>'
assert h.count(old) == 1, "cal-popover not found"
h = h.replace(old, old + '\n  <div id="notif-bar" role="dialog" aria-label="Notifications" style="display:none"></div>')
old = '<button id="clock" class="tb-pill tb-clock" title="Calendar, world clocks and notifications">—</button>'
assert h.count(old) == 1, "clock button not found"
h = h.replace(old, '<button id="tray-bell" class="tb-pill tb-bell" title="Notifications"><span id="tray-bell-ico"></span><span id="tray-bell-badge" class="bell-badge" style="display:none">0</span></button>\n      <button id="clock" class="tb-pill tb-clock" title="Calendar and world clocks">—</button>')
open(h_path, "w", encoding="utf-8").write(h)
print("notif-bar element + tray bell added")

js_path = "js/app.js"
js = open(js_path, encoding="utf-8").read()

# 1) Bell icon + wiring (in enterOS, next to the tray wiring).
old = "  const tray=$('#tray'); if(tray) tray.addEventListener('click', e=>{ if(e.target.closest('#tray-vol')) return; toggleCcPanel(); });"
assert js.count(old) == 1, "tray wiring not found"
js = js.replace(old, old + """
  const bell=$('#tray-bell'); if(bell){ const bi=$('#tray-bell-ico'); if(bi) bi.innerHTML=icon('bell'); bell.onclick=e=>{ e.stopPropagation(); toggleNotifBar(); }; }
  updateBellBadge();""")

# 2) notify() updates the badge and re-renders the bar when open.
old = """  NOTIFS.unshift(n); NOTIFS=NOTIFS.slice(0,20); saveNotifs();
  showToastEl(n);
}"""
assert js.count(old) == 1, "notify not found"
js = js.replace(old, """  NOTIFS.unshift(n); NOTIFS=NOTIFS.slice(0,20); saveNotifs();
  updateBellBadge(); if(notifBarOpen()) renderNotifs();
  showToastEl(n);
}""")

# 3) clearNotifs() also updates the badge.
old = "function clearNotifs(){ NOTIFS=[]; saveNotifs(); }"
assert js.count(old) == 1, "clearNotifs not found"
js = js.replace(old, "function clearNotifs(){ NOTIFS=[]; saveNotifs(); updateBellBadge(); if(notifBarOpen()) renderNotifs(); }")

# 4) The notification bar helpers, right after clearNotifs.
old = "function clearNotifs(){ NOTIFS=[]; saveNotifs(); updateBellBadge(); if(notifBarOpen()) renderNotifs(); }"
assert js.count(old) == 1, "clearNotifs (updated) not found"
js = js.replace(old, old + """
function notifBarEl(){ return document.getElementById('notif-bar'); }
function notifBarOpen(){ const b=notifBarEl(); return !!b && b.style.display!=='none'; }
function updateBellBadge(){ const b=document.getElementById('tray-bell-badge'); if(!b) return; b.textContent=String(NOTIFS.length); b.style.display=NOTIFS.length?'':'none'; }
function toggleNotifBar(){ const b=notifBarEl(); if(!b) return; if(notifBarOpen()){ hideNotifBar(); } else { hideCcPanel(); hideCalPopover(); renderNotifs(); b.style.display='block'; } }
function hideNotifBar(){ const b=notifBarEl(); if(b) b.style.display='none'; }
function renderNotifs(){
  const b=notifBarEl(); if(!b) return;
  const notifs=NOTIFS.slice(0,20);
  const list=(notifs.length
    ? '<div class="notif-list">'+notifs.map((n,i)=>{
        const app=NOTIF_APP[n.category]||'Ciago OS';
        return '<div class="notif-card"><div class="notif-head"><span class="notif-app-ico">'+icon(n.icon||'bell')+'</span><b>'+esc(app)+'</b><span class="notif-time">'+esc(timeAgo(n.t))+'</span><button class="notif-x" data-i="'+i+'" aria-label="Dismiss notification">\\u00d7</button></div><div class="notif-title">'+esc(n.title)+'</div>'+(n.body?'<div class="notif-body">'+esc(n.body)+'</div>':'')+'</div>';
      }).join('')+'</div>'
    : '<div class="cal-empty">'+icon('bell')+'<h4>No Notifications</h4><p>Notifications from Ciago OS appear here.</p></div>');
  b.innerHTML='<div class="notif-bar-head"><h3>Notifications</h3>'+(notifs.length?'<button class="cal-clear" id="notif-clear">Clear all</button>':'')+'</div>'+list;
  const cl=b.querySelector('#notif-clear');
  if(cl) cl.onclick=()=>{ clearNotifs(); };
  b.querySelectorAll('.notif-x').forEach(x=>x.onclick=()=>{ NOTIFS.splice(+x.dataset.i,1); saveNotifs(); updateBellBadge(); renderNotifs(); });
}
document.addEventListener('click', e=>{ const b=notifBarEl(); if(b && b.style.display!=='none' && !b.contains(e.target) && !e.target.closest('#tray-bell')) hideNotifBar(); });""")

# 5) Escape also closes the notification bar.
old = "  if(e.key==='Escape'){ $('#search-overlay').classList.remove('on'); hideCcPanel(); hideCalPopover(); hideAppGrid(); }"
assert js.count(old) == 1, "Escape handler not found"
js = js.replace(old, "  if(e.key==='Escape'){ $('#search-overlay').classList.remove('on'); hideCcPanel(); hideCalPopover(); hideAppGrid(); hideNotifBar(); }")

# 6) renderCalPopover: drop the notifications column — calendar only.
old = """  const notifs=NOTIFS.slice(0,8);
  const left=(notifs.length
    ? '<div class="notif-list">'+notifs.map((n,i)=>{
        const app=NOTIF_APP[n.category]||'Ciago OS';
        return '<div class="notif-card"><div class="notif-head"><span class="notif-app-ico">'+icon(n.icon||'bell')+'</span><b>'+esc(app)+'</b><span class="notif-time">'+esc(timeAgo(n.t))+'</span><button class="notif-x" data-i="'+i+'" aria-label="Dismiss notification">\\u00d7</button></div><div class="notif-title">'+esc(n.title)+'</div>'+(n.body?'<div class="notif-body">'+esc(n.body)+'</div>':'')+'</div>';
      }).join('')+'</div>'
    : '<div class="cal-empty">'+icon('bell')+'<h4>No Notifications</h4><p>Notifications from Ciago OS appear here.</p></div>')
    + '<div class="notif-foot">'
    + (notifs.length?'<button class="cal-clear" id="cal-clear">Clear</button>':'') + '</div>';
  p.innerHTML='<div class="cal-pop"><div class="cal-left">'+left+'</div>'
    +'<div class="cal-right"><div class="cal-date">'+esc(weekday)+'</div><div class="cal-big">'+monthLong+' '+t.day+' '+t.year+'</div>'
    +'<div class="cal-grid">'+cells+'</div>'
    +'<div class="cal-today-row"><b>Today</b><span>No Events</span></div>'
    +'<div id="wc-times" style="display:none"></div>'
    +'<div class="cal-actions"><button id="cal-wc">Add World Clocks…</button><button id="cal-wx">Select Weather Location…</button></div>'
    +'<p id="cal-wx-line" class="muted" style="display:none">Bengaluru — 28°C, clear (demo weather).</p>'
    +'</div></div>';"""
assert js.count(old) == 1, "cal-popover notif block not found"
js = js.replace(old, """  p.innerHTML='<div class="cal-pop"><div class="cal-right"><div class="cal-date">'+esc(weekday)+'</div><div class="cal-big">'+monthLong+' '+t.day+' '+t.year+'</div>'
    +'<div class="cal-grid">'+cells+'</div>'
    +'<div class="cal-today-row"><b>Today</b><span>No Events</span></div>'
    +'<div id="wc-times" style="display:none"></div>'
    +'<div class="cal-actions"><button id="cal-wc">Add World Clocks…</button><button id="cal-wx">Select Weather Location…</button></div>'
    +'<p id="cal-wx-line" class="muted" style="display:none">Bengaluru — 28°C, clear (demo weather).</p>'
    +'</div></div>';""")
old = """  const cl=p.querySelector('#cal-clear');
  if(cl) cl.onclick=()=>{ clearNotifs(); renderCalPopover(); };
  p.querySelectorAll('.notif-x').forEach(x=>x.onclick=()=>{ NOTIFS.splice(+x.dataset.i,1); saveNotifs(); renderCalPopover(); });
"""
assert js.count(old) == 1, "cal-popover notif handlers not found"
js = js.replace(old, "")
open(js_path, "w", encoding="utf-8").write(js)
print("notifications moved to the side bar; calendar popover is calendar-only")

css_path = "css/styles.css"
css = open(css_path, encoding="utf-8").read()
anchor = "#toasts{position:fixed;bottom:68px;right:12px"
assert css.count(anchor) == 1, "toasts rule not found"
css = css.replace(anchor, """#notif-bar{position:fixed;top:0;right:0;bottom:60px;width:min(360px,92vw);z-index:7500;background:rgba(35,38,51,.88);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);border-left:1px solid rgba(255,255,255,.16);padding:16px;overflow-y:auto}
.notif-bar-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}
.notif-bar-head h3{margin:0;font-size:15px;color:var(--text)}
.tb-bell{position:relative;display:flex;align-items:center;justify-content:center;min-width:36px}
.tb-bell svg{width:16px;height:16px}
.bell-badge{position:absolute;top:-4px;right:-4px;min-width:16px;height:16px;border-radius:999px;background:#ef4444;color:#fff;font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center;padding:0 4px}
""" + anchor)
open(css_path, "w", encoding="utf-8").write(css)
print("notif-bar CSS added")

t_path = "tests/test.js"
t = open(t_path, encoding="utf-8").read()
anchor = "  test('Phase 4 Start launcher: avatar, Pinned Apps, Recent Files & Projects, power row', () => {"
assert t.count(anchor) == 1, "notif test anchor not found"
t = t.replace(anchor, """  test('Phase 4 side notification bar: bell in the taskbar, calendar popover is calendar-only', () => {
    const js = read('js/app.js');
    const html = read('index.html');
    const css = read('css/styles.css');
    assert.ok(html.includes('id="notif-bar"'), 'a side notification bar element exists');
    assert.ok(html.includes('id="tray-bell"'), 'a bell button sits in the taskbar');
    assert.ok(js.includes('function renderNotifs()'), 'notifications render into the side bar');
    assert.ok(js.includes('function toggleNotifBar()'), 'the bell toggles the side bar');
    assert.ok(js.includes('function updateBellBadge()'), 'the bell shows an unread count badge');
    assert.ok(js.includes("hideNotifBar()"), 'Escape closes the notification bar');
    assert.ok(!js.includes("'<div class=\\"cal-left\\">'"), 'the calendar popover has no notifications column left');
    assert.ok(!js.includes("id=\\"cal-clear\\""), 'no Clear button in the calendar popover any more');
    assert.ok(html.includes('title="Calendar and world clocks"'), 'the clock button no longer promises notifications');
    assert.ok(css.includes('#notif-bar{position:fixed;top:0;right:0;bottom:60px'), 'the bar slides in from the right, above the taskbar');
    assert.ok(css.includes('.bell-badge{'), 'the bell badge is styled');
  });
""" + anchor)
open(t_path, "w", encoding="utf-8").write(t)
print("notif-bar tests added")
