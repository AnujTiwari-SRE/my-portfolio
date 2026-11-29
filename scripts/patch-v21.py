#!/usr/bin/env python3
"""v21: user feedback round — remove the workspace '1' pill, taller top bar
(30->36px), windows at 80%, desktop icons deselect on empty click, move
Keyboard / Reset Layout / Desktop Widget out of Quick Settings into
Settings, stretch the notification column, redesign the Conky widget
(blurry background kept).
"""
import pathlib
ROOT = pathlib.Path("/home/hatch/workspace/ciago-os-portfolio")

# ---------- index.html ----------
p = ROOT / "index.html"
s = p.read_text()
old_ws = '      <button id="ws-pill" class="tb-pill" title="Activities — workspaces and open windows"><span class="ws-dot">●</span><span>1</span></button>\n'
assert old_ws in s
s = s.replace(old_ws, '', 1)
s = s.replace('js/app.js?v=20', 'js/app.js?v=21')
p.write_text(s)
print("index.html OK")

# ---------- js/app.js ----------
p = ROOT / "js/app.js"
s = p.read_text()

# 1. drop the ws-pill wiring (App Grid stays reachable via dock Show Apps + Super + hot corner)
old = "  const ws=$('#ws-pill'); if(ws) ws.onclick=()=>toggleAppGrid();\n"
assert old in s
s = s.replace(old, '', 1)

# 2. windows open centred at 80% of the viewport (top bar now 36px)
old = "  const W=w||Math.round(innerWidth*0.75), H=h||Math.round((innerHeight-30)*0.75);"
assert old in s
s = s.replace(old, "  const W=w||Math.round(innerWidth*0.8), H=h||Math.round((innerHeight-36)*0.8);", 1)
old = "  el.style.left=Math.max(0,Math.round((innerWidth-W)/2))+'px'; el.style.top=Math.round(30+Math.max(0,(innerHeight-30-H)/2))+'px'; winCount++;"
assert old in s
s = s.replace(old, "  el.style.left=Math.max(0,Math.round((innerWidth-W)/2))+'px'; el.style.top=Math.round(36+Math.max(0,(innerHeight-36-H)/2))+'px'; winCount++;", 1)

# 3. desktop icons: click on empty desktop space clears the selection
anchor = "      document.addEventListener('pointermove',mv); document.addEventListener('pointerup',up);"
ai = s.index(anchor)
tail = s.index("  });\n}", ai)
insert = "  el.onclick=e=>{ if(!e.target.closest('.dicon')) el.querySelectorAll('.dicon').forEach(x=>x.classList.remove('sel')); };\n"
s = s[:tail] + insert + s[tail:]

# 4. Conky redesign (same live data, clearer header + services section)
old = "  el.innerHTML='<h4>Ciago Edge — live</h4>'"
assert old in s
s = s.replace(old, "  el.innerHTML='<div class=\"ck-head\"><span class=\"ck-dot\"></span><span>CIAGO EDGE</span><span class=\"ck-live\">LIVE</span></div>'", 1)
old = "    +'<div style=\"margin-top:6px\">'+dots+'</div>';"
assert old in s
s = s.replace(old, "    +'<div class=\"ck-div\"></div><div class=\"ck-label\">Services</div><div>'+dots+'</div>';", 1)

# 5. Quick Settings: drop Keyboard / Reset Layout / Desktop Widget pills
for line in [
    "    +pill('keyboard',icon('keyboard'),'Keyboard',kbIsOpen()?'On':'Off',kbIsOpen())\n",
    "    +pill('reset',icon('refresh'),'Reset Layout','Minimize all',false)\n",
    "    +pill('conky',icon('gauge'),'Desktop Widget',conkyOn()?'On':'Off',conkyOn())\n",
]:
    assert line in s, line
    s = s.replace(line, '', 1)
for branch in [
    "    else if(k==='keyboard'){ if(kbIsOpen()){ const w=windows['keyboard']; if(w){ w.style.display='none'; updateTaskbar(); } } else { openKeyboard(); } }\n",
    "    else if(k==='conky'){ setConky(!conkyOn()); }\n",
    "    else if(k==='reset'){ Object.values(windows).forEach(w=>w.style.display='none'); updateTaskbar(); toast('Window layout reset — all windows minimized.'); }\n",
]:
    assert branch in s, branch
    s = s.replace(branch, '', 1)

# 6. Settings: Desktop section with the three moved controls
anchor = '<p class="muted">Theme, background and Hacker Mode progress are saved in this browser (localStorage).</p><button class="btn" id="set-reset">'
assert anchor in s
desk = '<h3>Desktop</h3><p class="muted">Moved here from Quick Settings.</p><button class="btn" id="set-keyboard">On-screen Keyboard: Off</button> <button class="btn" id="set-widget">Desktop Widget: On</button> <button class="btn" id="set-layout">Reset Layout — minimize all windows</button>'
s = s.replace(anchor, desk + anchor, 1)
anchor2 = "  win.querySelector('#set-reset').onclick=()=>{ localStorage.removeItem('ciago_flags');"
assert anchor2 in s
wire = """  const kbBtn=win.querySelector('#set-keyboard'), wgBtn=win.querySelector('#set-widget');
  const syncSetBtns=()=>{ kbBtn.textContent='On-screen Keyboard: '+(kbIsOpen()?'On':'Off'); wgBtn.textContent='Desktop Widget: '+(conkyOn()?'On':'Off'); };
  syncSetBtns();
  kbBtn.onclick=()=>{ if(kbIsOpen()){ const w=windows['keyboard']; if(w){ w.style.display='none'; updateTaskbar(); } } else { openKeyboard(); } syncSetBtns(); };
  wgBtn.onclick=()=>{ setConky(!conkyOn()); syncSetBtns(); };
  win.querySelector('#set-layout').onclick=()=>{ Object.values(windows).forEach(w=>w.style.display='none'); updateTaskbar(); toast('Window layout reset — all windows minimized.'); };
"""
s = s.replace(anchor2, wire + anchor2, 1)
p.write_text(s)
print("js/app.js OK")

# ---------- css/styles.css ----------
p = ROOT / "css/styles.css"
s = p.read_text()
subs = [
    ('#topbar{height:30px;', '#topbar{height:36px;'),
    ('.gnome-pop{position:fixed;top:38px;', '.gnome-pop{position:fixed;top:44px;'),
    ('#cc-panel{display:none;position:fixed;top:38px;', '#cc-panel{display:none;position:fixed;top:44px;'),
    ('#desktop-icons{position:fixed;left:0;top:44px;', '#desktop-icons{position:fixed;left:0;top:50px;'),
    ('#conky{position:fixed;right:14px;top:44px;', '#conky{position:fixed;right:14px;top:50px;'),
    ('#toasts{position:fixed;top:38px;', '#toasts{position:fixed;top:44px;'),
    ('#snap-preview{position:fixed;top:30px;', '#snap-preview{position:fixed;top:36px;'),
    ('#whatsnew{position:fixed;left:130px;top:44px;', '#whatsnew{position:fixed;left:130px;top:50px;'),
    ('  #desktop-icons{top:40px}', '  #desktop-icons{top:46px}'),
    ('#cal-popover{width:560px;', '#cal-popover{width:640px;'),
    ('.cal-left{flex:1;border-right:', '.cal-left{flex:1.15;border-right:'),
    ('.cal-right{flex:1.25;', '.cal-right{flex:1;'),
]
for old, new in subs:
    assert old in s, old
    s = s.replace(old, new, 1)
add = '''
/* v21 — Conky redesign (blurry background kept) */
#conky .ck-head{display:flex;align-items:center;gap:8px;margin-bottom:8px}
#conky .ck-dot{width:8px;height:8px;border-radius:50%;background:#2ecc71;box-shadow:0 0 8px #2ecc71;animation:ckPulse 2s infinite}
@keyframes ckPulse{0%,100%{opacity:1}50%{opacity:.35}}
#conky .ck-head span:nth-child(2){font-size:11px;letter-spacing:.12em;font-weight:700;color:#fff}
#conky .ck-live{margin-left:auto;font-size:10px;font-weight:700;letter-spacing:.08em;color:#2ecc71;background:rgba(46,204,113,.14);border:1px solid rgba(46,204,113,.35);border-radius:999px;padding:2px 8px}
#conky .ck-div{height:1px;background:rgba(255,255,255,.1);margin:8px 0 6px}
#conky .ck-label{font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:#9a9996;margin-bottom:4px}
#conky .row{padding:2px 0}
#conky .row b{font-variant-numeric:tabular-nums}
'''
assert '.ck-head{' not in s
s = s.rstrip() + '\n' + add
p.write_text(s)
print("css/styles.css OK")
print("V21 PATCH DONE")
