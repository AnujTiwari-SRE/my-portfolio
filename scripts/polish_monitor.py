#!/usr/bin/env python3
"""System Monitor polish (user screenshot 6, 2026-12-03): views flex-fill the
window (table area stretches, note + status bar pinned at the bottom), Disk +
Network columns, accent selected row, nav-rail alignment, plus a window
placement inset so centred windows no longer cover the desktop widgets rail.
Edits the source (scripts/new_monitor.js) and splices it into js/app.js;
CSS edits go to both styles.css and the source CSS file.
"""
import io

# ---------- 1. source JS ----------
SRC = 'scripts/new_monitor.js'
nm = io.open(SRC, encoding='utf-8').read()

# table wrap + Disk/Network columns (processes)
old = "'<table class=\"tm-table\"><thead><tr><th data-sort=\"name\">Name</th><th data-sort=\"cpu\">CPU</th><th data-sort=\"mem\">Memory</th><th>Status</th></tr></thead><tbody id=\"tm-rows\"></tbody></table>'"
new = "'<div class=\"tm-table-wrap\"><table class=\"tm-table\"><thead><tr><th data-sort=\"name\">Name</th><th data-sort=\"cpu\">CPU</th><th data-sort=\"mem\">Memory</th><th data-sort=\"disk\">Disk</th><th data-sort=\"net\">Network</th><th>Status</th></tr></thead><tbody id=\"tm-rows\"></tbody></table></div>'"
assert old in nm; nm = nm.replace(old, new, 1)

old = "CPU and Memory are simulated in your browser (labelled). Click a row to select it, double-click to bring its window forward."
new = "CPU, Memory, Disk and Network are simulated in your browser (labelled). Click a row to select it, double-click to bring its window forward."
assert old in nm; nm = nm.replace(old, new, 1)

# table wrap (services)
old = "'<table class=\"tm-table\"><thead><tr><th>Name</th><th>Status</th><th>Response</th></tr></thead><tbody id=\"tm-svc\"></tbody></table>'"
new = "'<div class=\"tm-table-wrap\"><table class=\"tm-table\"><thead><tr><th>Name</th><th>Status</th><th>Response</th></tr></thead><tbody id=\"tm-svc\"></tbody></table></div>'"
assert old in nm; nm = nm.replace(old, new, 1)

# status bar after the services view (inside .tm-main)
old = """    +'</div>'
    +'</div></div>';"""
new = """    +'</div>'
    +'<div class="tm-status" id="tm-status"></div>'
    +'</div></div>';"""
assert old in nm; nm = nm.replace(old, new, 1)

# proc values: disk + network
old = "const v=procVals[id]||(procVals[id]={cpu:5+Math.random()*40, mem:2+Math.random()*20});"
new = "const v=procVals[id]||(procVals[id]={cpu:5+Math.random()*40, mem:2+Math.random()*20, disk:0.1+Math.random()*1.5, net:0.1+Math.random()*4});"
assert old in nm; nm = nm.replace(old, new, 1)

old = "return {id:id, name:windows[id].querySelector('.win-title-text').textContent, cpu:v.cpu, mem:v.mem};"
new = "return {id:id, name:windows[id].querySelector('.win-title-text').textContent, cpu:v.cpu, mem:v.mem, disk:v.disk, net:v.net};"
assert old in nm; nm = nm.replace(old, new, 1)

old = "rowsEl.innerHTML=rows.map(r=>'<tr data-id=\"'+esc(r.id)+'\" class=\"'+(selId===r.id?'sel':'')+'\"><td>'+esc(r.name)+'</td><td>'+r.cpu.toFixed(1)+'%</td><td>'+r.mem.toFixed(1)+'%</td><td>Running</td></tr>').join('')||'<tr><td colspan=\"4\" class=\"muted\">No windows open.</td></tr>';"
new = "rowsEl.innerHTML=rows.map(r=>'<tr data-id=\"'+esc(r.id)+'\" class=\"'+(selId===r.id?'sel':'')+'\"><td>'+esc(r.name)+'</td><td>'+r.cpu.toFixed(1)+'%</td><td>'+r.mem.toFixed(1)+'%</td><td>'+r.disk.toFixed(1)+'%</td><td>'+r.net.toFixed(1)+' Mbps</td><td>Running</td></tr>').join('')||'<tr><td colspan=\"6\" class=\"muted\">No windows open.</td></tr>';"
assert old in nm; nm = nm.replace(old, new, 1)

# tick: disk/net random walk
old = "v.cpu=Math.max(0.5,Math.min(60,v.cpu+(Math.random()-0.5)*6)); v.mem=Math.max(0.5,Math.min(45,v.mem+(Math.random()-0.5)*1.5)); });"
new = "v.cpu=Math.max(0.5,Math.min(60,v.cpu+(Math.random()-0.5)*6)); v.mem=Math.max(0.5,Math.min(45,v.mem+(Math.random()-0.5)*1.5)); v.disk=Math.max(0,Math.min(30,v.disk+(Math.random()-0.5)*0.8)); v.net=Math.max(0,Math.min(50,v.net+(Math.random()-0.5)*2)); });"
assert old in nm; nm = nm.replace(old, new, 1)

# tick: hoist uptime, add status-bar update
old = """    const st=b.querySelector('#tm-stats');
    if(st){
      const up=Math.floor((Date.now()-bootAt)/1000); const upStr=Math.floor(up/60)+'m '+String(up%60).padStart(2,'0')+'s';"""
new = """    const up=Math.floor((Date.now()-bootAt)/1000); const upStr=Math.floor(up/60)+'m '+String(up%60).padStart(2,'0')+'s';
    const sb=b.querySelector('#tm-status');
    if(sb) sb.innerHTML='<span>Processes <b>'+Object.keys(windows).length+'</b></span><span>CPU <b>'+Math.round(cpu)+'%</b> (simulated)</span><span>Memory <b>'+Math.round(ram)+'%</b> (simulated)</span><span>Session uptime <b>'+upStr+'</b></span>';
    const st=b.querySelector('#tm-stats');
    if(st){"""
assert old in nm; nm = nm.replace(old, new, 1)

io.open(SRC, 'w', encoding='utf-8').write(nm)

# ---------- 2. splice into js/app.js ----------
APP = 'js/app.js'
s = io.open(APP, encoding='utf-8').read()
start = s.index('/* --- System Monitor')
end = s.index('\nfunction ', s.index('function openMonitor(){', start) + 10)
s = s[:start] + nm.rstrip('\n') + s[end:]
io.open(APP, 'w', encoding='utf-8').write(s)

# ---------- 3. CSS (both files) ----------
CSS_EDITS = [
 (".tm-nav-btn{display:flex;align-items:center;gap:8px;padding:9px 10px;border-radius:8px;background:transparent;border:0;color:var(--text);cursor:pointer;font-size:14px;text-align:left}",
  ".tm-nav-btn{display:flex;align-items:center;gap:8px;padding:9px 10px;border-radius:8px;background:transparent;border:0;color:var(--text);cursor:pointer;font-size:14px;text-align:left;line-height:1.2}\n.tm-nav-btn svg{width:16px;height:16px;flex:none}"),
 (".tm-nav-btn.on{background:rgba(255,255,255,.14)}",
  ".tm-nav-btn.on{background:rgba(255,255,255,.14);box-shadow:inset 2px 0 0 #60CDFF}"),
 (".tm-main{flex:1;min-width:0;display:flex;flex-direction:column;padding:12px 14px;overflow:auto}",
  ".tm-main{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;padding:12px 14px;overflow:auto}\n.tm-view{flex:1;display:flex;flex-direction:column;min-height:0}\n.tm-table-wrap{flex:1;min-height:0;overflow:auto}"),
 (".tm-table th{text-align:left;color:var(--text-secondary);font-weight:600;padding:8px;",
  ".tm-table th{text-align:left;color:var(--text-secondary);font-weight:600;padding:8px 12px;"),
 (".tm-table td{padding:8px;",
  ".tm-table td{padding:9px 12px;"),
 (".tm-table tbody tr.sel{background:#383F49}",
  ".tm-table tbody tr.sel{background:rgba(96,205,255,.14);box-shadow:inset 2px 0 0 #60CDFF}"),
 (".tm-foot{margin-top:10px}",
  ".tm-foot{margin-top:auto;padding-top:12px}\n.tm-status{display:flex;gap:16px;flex-wrap:wrap;padding:9px 2px 0;border-top:1px solid var(--divider);margin-top:10px;font-size:12px;color:var(--text-secondary)}\n.tm-status b{color:var(--text)}"),
]
for path in ['css/styles.css', 'scripts/new_taskman_calendar.css']:
    c = io.open(path, encoding='utf-8').read()
    for old, new in CSS_EDITS:
        assert old in c, (path, old[:60])
        c = c.replace(old, new, 1)
    io.open(path, 'w', encoding='utf-8').write(c)

# ---------- 4. window placement: keep centred windows clear of the widgets rail ----------
s = io.open(APP, encoding='utf-8').read()
old = "  const frameW=innerWidth>=1920?1440:innerWidth;"
new = "  const widgetsRail=(typeof conkyOn==='function' && innerWidth>700 && conkyOn())?270:0; /* keep centred windows clear of the desktop widgets rail */\n  const frameW=(innerWidth>=1920?1440:innerWidth)-widgetsRail;"
assert old in s; s = s.replace(old, new, 1)
old = "let W=w?Math.max(320,Math.min(w,innerWidth-16)):Math.round(frameW*0.8)"
new = "let W=w?Math.max(320,Math.min(w,innerWidth-16-widgetsRail)):Math.round(frameW*0.8)"
assert old in s; s = s.replace(old, new, 1)
old = "el.style.left=Math.max(0,Math.round((((dual&&!smallWin)?innerWidth/2:innerWidth)-W)/2))+'px';"
new = "el.style.left=Math.max(0,Math.round((((dual&&!smallWin)?innerWidth/2:(innerWidth-widgetsRail))-W)/2))+'px';"
assert old in s; s = s.replace(old, new, 1)
io.open(APP, 'w', encoding='utf-8').write(s)
print('monitor polish done')
