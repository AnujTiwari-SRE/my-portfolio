import pathlib

# ---------- index.html: GNOME Shell top bar ----------
p = pathlib.Path('index.html'); s = p.read_text()
old_top = '''  <header id="topbar">
    <span class="brand">◆ Ciago OS</span>
    <div class="menu"><button data-menu="apps">Applications ▾</button><div class="dropdown" id="menu-apps"></div></div>
    <div class="menu"><button data-menu="places">Places ▾</button><div class="dropdown" id="menu-places"></div></div>
    <div class="menu"><button data-menu="system">System ▾</button><div class="dropdown" id="menu-system"></div></div>
    <button class="btn small ghost" id="search-btn" title="Ctrl+K"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 5 5"/></svg> Search (Ctrl+K)</button>
    <span id="tray" title="Quick settings — click to open Control Center"><span id="tray-wifi" title="Wi-Fi"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5a11 11 0 0 1 15 0"/><path d="M7.5 14a7 7 0 0 1 9 0"/><circle cx="12" cy="17.5" r="1.3" fill="currentColor" stroke="none"/></svg></span><span id="tray-batt" title="Battery"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 7V3.5M15 7V3.5"/><path d="M7 7h10v4a5 5 0 0 1-10 0Z"/><path d="M12 16v4.5"/></svg></span><button id="tray-vol" title="Sound on/off — click to toggle"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z"/><path d="M15 9.5a4 4 0 0 1 0 5M17.8 7a8 8 0 0 1 0 10"/></svg></button></span>
    <span id="clock">—</span>
  </header>
  <div id="cc-panel" role="dialog" aria-label="Quick settings" style="display:none"></div>'''
new_top = '''  <header id="topbar">
    <div class="tb-left">
      <button id="ws-pill" class="tb-pill" title="Activities — workspaces and open windows"><span class="ws-dot">●</span><span>1</span></button>
      <button class="brand tb-pill" id="brand-btn" title="About Ciago OS"><span id="brand-ico"></span><span class="tb-label">Ciago OS</span></button>
      <div class="menu"><button data-menu="apps" class="tb-pill">Applications</button><div class="dropdown" id="menu-apps"></div></div>
      <div class="menu"><button data-menu="places" class="tb-pill">Places</button><div class="dropdown" id="menu-places"></div></div>
      <div class="menu"><button data-menu="system" class="tb-pill">System</button><div class="dropdown" id="menu-system"></div></div>
      <button class="tb-pill" id="search-btn" title="Ctrl+K">Search (Ctrl+K)</button>
    </div>
    <button id="clock" class="tb-pill tb-clock" title="Calendar, world clocks and notifications">—</button>
    <div class="tb-right">
      <div id="tray" class="tb-pill tb-tray" role="button" tabindex="0" title="Quick settings — click to open Control Center"><span id="tray-wifi" title="Wi-Fi"></span><span id="tray-batt" title="Battery"></span><button id="tray-vol" title="Sound on/off — click to toggle"></button><span id="tray-power" title="Power"></span></div>
    </div>
  </header>
  <div id="cc-panel" role="dialog" aria-label="Quick settings" style="display:none"></div>
  <div id="cal-popover" class="gnome-pop" role="dialog" aria-label="Calendar, world clocks and notifications" style="display:none"></div>
  <div id="app-grid" role="dialog" aria-label="Activities — open windows and applications" style="display:none"></div>'''
assert old_top in s
s = s.replace(old_top, new_top)
p.write_text(s)
print('index.html top bar replaced')

# ---------- css/styles.css: GNOME Shell top bar + Libadwaita popovers ----------
p = pathlib.Path('css/styles.css'); s = p.read_text()
old = '''#topbar{height:38px;background:var(--panel);border-bottom:1px solid var(--border);display:flex;align-items:center;gap:18px;padding:0 14px;position:relative;z-index:50}
#topbar .brand{color:var(--green2);font-weight:800}
.menu{position:relative}
.menu>button{background:none;border:0;color:var(--text);padding:6px 8px}
.menu>button:hover,.menu>button:focus{color:var(--green2);outline:1px solid var(--border)}
.dropdown{display:none;position:absolute;top:34px;left:0;background:var(--panel);border:1px solid var(--border);min-width:220px;box-shadow:0 10px 30px #000;z-index:60}
.dropdown.open{display:block}
.dropdown button{display:block;width:100%;text-align:left;background:none;border:0;color:var(--text);padding:9px 12px}
.dropdown button:hover{background:var(--green);color:#00150a}
#tray{display:flex;gap:12px;align-items:center;margin-left:auto;color:var(--text);font-size:14px;white-space:nowrap;cursor:pointer}
#tray button{background:none;border:0;color:var(--text);font-size:14px;padding:2px 4px;border-radius:4px}
#tray button:hover{background:color-mix(in srgb,var(--green) 16%,transparent)}
#clock{color:var(--text);font-size:12px;white-space:nowrap}'''
new = '''#topbar{height:30px;background:rgba(10,10,10,.62);border-bottom:1px solid rgba(255,255,255,.09);display:flex;align-items:center;gap:4px;padding:0 8px;position:relative;z-index:50;backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px)}
.tb-left{display:flex;align-items:center;gap:2px;min-width:0;flex:1}
.tb-right{display:flex;align-items:center;margin-left:auto}
.tb-pill{display:inline-flex;align-items:center;gap:6px;background:transparent;border:0;color:var(--text);padding:3px 10px;border-radius:999px;font-size:12.5px;font-weight:600;white-space:nowrap;cursor:pointer;font-family:inherit}
.tb-pill:hover{background:rgba(255,255,255,.15)}
.tb-pill:active,.tb-pill.on{background:rgba(255,255,255,.2)}
.tb-pill .ic{width:15px;height:15px}
.tb-clock{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font-weight:600}
.brand{color:var(--green2);font-weight:800}
.ws-dot{color:var(--green2);font-size:10px}
#tray{cursor:pointer;gap:11px;padding:3px 12px}
#tray-vol{background:none;border:0;color:var(--text);padding:0;display:flex;cursor:pointer}
#tray-vol:hover{color:var(--green2)}
#tray svg{width:16px;height:16px}
.menu{position:relative}
.dropdown{display:none;position:absolute;top:34px;left:0;background:#28282d;border:1px solid rgba(255,255,255,.09);min-width:220px;border-radius:14px;box-shadow:0 25px 50px -12px rgba(0,0,0,.55);z-index:60;padding:6px;overflow:hidden}
.dropdown.open{display:block}
.dropdown button{display:block;width:100%;text-align:left;background:none;border:0;color:var(--text);padding:8px 10px;border-radius:8px;font-size:13px}
.dropdown button:hover{background:var(--green);color:var(--btn-text)}
.gnome-pop{position:fixed;top:38px;left:50%;transform:translateX(-50%);width:min(360px,calc(100vw - 16px));background:#28282d;border:1px solid rgba(255,255,255,.09);border-radius:14px;box-shadow:0 25px 50px -12px rgba(0,0,0,.55);z-index:8500;padding:14px}
.gnome-pop h3{font-size:13px;color:var(--text);margin:0 0 8px}
.gnome-pop .muted{font-size:12px}
.cal-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;text-align:center;font-size:12px;margin:6px 0 12px}
.cal-grid span{padding:5px 0;border-radius:50%}
.cal-grid span.today{background:var(--green);color:var(--btn-text);font-weight:700}
.cal-grid span.wd{color:var(--muted);font-weight:700;padding:2px 0}
.cal-grid span.oth{opacity:.35}
.wc-row{display:flex;justify-content:space-between;padding:6px 2px;border-top:1px solid rgba(255,255,255,.08);font-size:13px}'''
assert old in s
s = s.replace(old, new)
# cc-panel sits under the 30px bar now
s = s.replace("#cc-panel{display:none;position:fixed;top:46px;", "#cc-panel{display:none;position:fixed;top:38px;")
# narrow screens: keep the bar usable
old_mq = "@media (max-width:700px){#main{flex-direction:column}#dock{bottom:6px;padding:6px 8px;gap:6px}.dock-item{width:44px}.dock-item .ico svg{width:34px;height:34px}.window{left:0!important;top:0!important;width:100%!important;height:100%!important;min-width:0}#bg-emblem{font-size:48vw}#topbar{gap:8px}.menu>button{padding:6px 4px}#tray{gap:6px}}"
new_mq = "@media (max-width:700px){#main{flex-direction:column}#dock{bottom:6px;padding:6px 8px;gap:6px}.dock-item{width:44px}.dock-item .ico svg{width:34px;height:34px}.window{left:0!important;top:0!important;width:100%!important;height:100%!important;min-width:0}#bg-emblem{font-size:48vw}#topbar{gap:2px;padding:0 4px}.tb-pill{padding:3px 6px}.menu>button{padding:3px 6px}#tray{gap:7px;padding:3px 8px}.menu[data-menu=\"places\"],.menu[data-menu=\"system\"]{display:none}.tb-label{display:none}}"
assert old_mq in s
s = s.replace(old_mq, new_mq)
p.write_text(s)
print('css top bar + popovers replaced')
