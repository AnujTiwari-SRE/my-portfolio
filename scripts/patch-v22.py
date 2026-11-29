#!/usr/bin/env python3
"""v22 (v21 feedback round + additions):
- Photo avatar: crop MyPic.jpeg to a square, swap login/lock/Contact avatars.
- Real boot every load: power-on splash -> GRUB -> log -> login (no session skip).
- Fix GRUB countdown-stop display (grubPaint overwrote the paused state).
- Verification fixes: icon menu closes on Esc/outside click; all windows open
  at 80% except calc/keyboard/shutdown; dnf prints Fetching first; local AI
  filters projects by tech; desktop icons clamp to the viewport on render;
  top-bar labels hide at narrow widths so pills stop overlapping the clock.
"""
import pathlib
from PIL import Image

ROOT = pathlib.Path("/home/hatch/workspace/ciago-os-portfolio")
SRC = pathlib.Path("/home/hatch/workspace/user/media_library/image/MyPic.jpeg")

# ---------- 0. avatar image: centre-square crop, 512px ----------
im = Image.open(SRC).convert("RGB")
w, h = im.size
side = min(w, h)
im = im.crop(((w - side) // 2, (h - side) // 2, (w - side) // 2 + side, (h - side) // 2 + side))
im = im.resize((512, 512), Image.LANCZOS)
out = ROOT / "public/icons/adwaita/avatar-anuj.jpg"
im.save(out, "JPEG", quality=85)
print("avatar:", out, out.stat().st_size, "bytes")

# ---------- index.html ----------
p = ROOT / "index.html"
s = p.read_text()
s = s.replace('src="icons/adwaita/avatar-default.svg" alt="Anuj Tiwari"',
              'src="icons/adwaita/avatar-anuj.jpg" alt="Anuj Tiwari"', 1)
s = s.replace('src="icons/adwaita/avatar-default.svg" alt=""',
              'src="icons/adwaita/avatar-anuj.jpg" alt=""', 1)
power = ('<div id="power" role="dialog" aria-label="Power on">\n'
         '  <div class="power-logo">CIAGO</div>\n'
         '  <div class="power-sub">CIAGO TECHNOLOGIES</div>\n'
         '  <div class="power-spin"></div>\n'
         '</div>\n\n')
anchor = '<div id="grub" role="dialog" aria-label="Boot menu" style="display:none">'
assert anchor in s and 'id="power"' not in s
s = s.replace(anchor, power + anchor, 1)
s = s.replace('css/styles.css?v=20', 'css/styles.css?v=22')
s = s.replace('js/app.js?v=21', 'js/app.js?v=22')
p.write_text(s)
print("index.html OK")

# ---------- js/app.js ----------
p = ROOT / "js/app.js"
s = p.read_text()

# 1. power splash + boot every load (no ciago_boot session skip)
old = ("if(sessionStorage.getItem('ciago_boot')==='1'){ bootLines=makeBootLines(bootKernel, bootMode); bi=bootLines.length; $('#boot-log').textContent=bootLines.join('\\n')+'\\n'; finishBoot(); }\n"
       "else { sessionStorage.setItem('ciago_boot','1'); showGrub(); }")
assert old in s
new = ("/* power-on splash, then GRUB -> boot log -> login, on every visit */\n"
       "let powerDone=false;\n"
       "function bootFromPower(){ if(powerDone) return; powerDone=true; const pw=$('#power'); if(pw) pw.style.display='none'; showGrub(); }\n"
       "setTimeout(bootFromPower, 1000);\n"
       "document.addEventListener('click', bootFromPower, {once:true});\n"
       "document.addEventListener('keydown', bootFromPower, {once:true});")
s = s.replace(old, new, 1)

# 2. boot-skip keys must not fire while the power splash is up
old = "document.addEventListener('keydown', function bootSkip(e){ if(!bootDone && $('#grub').style.display==='none' && (e.key==='Enter'||e.key===' '||e.key==='Escape')){ finishBoot(); } }, {once:false});"
assert old in s
s = s.replace(old, "document.addEventListener('keydown', function bootSkip(e){ if(!bootDone && !powerDone) return; if(!bootDone && $('#grub').style.display==='none' && (e.key==='Enter'||e.key===' '||e.key==='Escape')){ finishBoot(); } }, {once:false});", 1)

# 3. GRUB countdown-stop: grubPaint must not repaint the number after a stop,
#    and the footer must say the countdown is paused
old = "  const c=$('#grub-count'); if(c) c.textContent=grubCount;\n}"
assert old in s
s = s.replace(old, "  const c=$('#grub-count'); if(c && grubTimer) c.textContent=grubCount;\n}", 1)
old = "function grubStopCountdown(){ if(grubTimer){ clearInterval(grubTimer); grubTimer=null; } const c=$('#grub-count'); if(c) c.textContent='—'; }"
assert old in s
s = s.replace(old, "function grubStopCountdown(){ if(grubTimer){ clearInterval(grubTimer); grubTimer=null; } const f=document.querySelector('.grub-foot'); if(f) f.innerHTML='Use the \\u2191 and \\u2193 keys to select which entry is highlighted.<br>Countdown paused — press Enter to boot the selected OS.'; }", 1)

# 4. windows: 80% for everything except genuinely small tools
old = "  const W=w||Math.round(innerWidth*0.8), H=h||Math.round((innerHeight-36)*0.8);"
assert old in s
s = s.replace(old, "  const smallWin=['calc','keyboard','shutdown'].includes(id);\n  const W=smallWin?(w||Math.round(innerWidth*0.8)):Math.round(innerWidth*0.8), H=smallWin?(h||Math.round((innerHeight-36)*0.8)):Math.round((innerHeight-36)*0.8);", 1)

# 5. desktop icons: clamp stored positions to the current viewport on render
old = "    const pos=(DESK.pos&&DESK.pos[p])||{x:14,y:8+i*104};"
assert old in s
s = s.replace(old, "    const pos0=(DESK.pos&&DESK.pos[p])||{x:14,y:8+i*104};\n    const ch=el.getBoundingClientRect().height>200?el.getBoundingClientRect().height:innerHeight-170;\n    const pos={x:Math.max(0,Math.min(innerWidth-110,pos0.x)), y:Math.max(0,Math.min(ch-110,pos0.y))};", 1)

# 6. icon menu: close on outside click and on Escape
old = "document.addEventListener('click', e=>{ const m=ctxMenuEl(); if(m&&m.classList.contains('open')&&!m.contains(e.target)) hideCtxMenu(); });"
assert old in s
s = s.replace(old, "document.addEventListener('click', e=>{ const m=ctxMenuEl(); if(m&&m.classList.contains('open')&&!m.contains(e.target)) hideCtxMenu(); const im=iconMenuEl(); if(im&&im.classList.contains('open')&&!im.contains(e.target)) hideIconMenu(); });\ndocument.addEventListener('keydown', e=>{ if(e.key==='Escape'){ hideIconMenu(); hideCtxMenu(); } });", 1)

# 7. dnf: show activity immediately instead of a silent async gap
old = "    if(sub==='list'||sub==='search'){\n      const d=await pkgFetch(sub==='search'?(args[1]||''):'');"
assert old in s
s = s.replace(old, "    if(sub==='list'||sub==='search'){\n      print(out,'Fetching packages\\u2026\\n');\n      const d=await pkgFetch(sub==='search'?(args[1]||''):'');", 1)

# 8. Contact app icon uses the photo (dock + App Grid)
s = s.replace("contact:['icons/adwaita/avatar-default.svg','mail']",
              "contact:['icons/adwaita/avatar-anuj.jpg','mail']", 1)
s = s.replace("['Contact','contact','icons/adwaita/avatar-default.svg']",
              "['Contact','contact','icons/adwaita/avatar-anuj.jpg']", 1)
assert 'avatar-anuj.jpg' in s
p.write_text(s)
print("js/app.js OK")

# ---------- scripts/kv-worker.js: local AI filters projects by tech ----------
p = ROOT / "scripts/kv-worker.js"
s = p.read_text()
old = '  if (/project|built|work.*(made|done)|portfolio/.test(q)) return "Anuj\'s projects:\\n" + AI_KB.projects.map(p => "• " + p[0] + " — " + p[1]).join("\\n") + "\\nOpen one with: open <name> — or dnf install <name> to add it to the Desktop.";'
assert old in s
new = ('  const techs = ["rust", "go", "react", "python", "typescript", "javascript", "node", "postgresql", "mongo", "redis", "kubernetes", "linux"];\n'
       '  const tech = techs.find(t => new RegExp("\\\\b" + t + "\\\\b").test(q));\n'
       '  if (tech && /project|use|built|made/.test(q)) {\n'
       '    const hits = AI_KB.projects.filter(p => (p[0] + " " + p[1]).toLowerCase().includes(tech));\n'
       '    if (hits.length) return "Projects using " + tech + ":\\n" + hits.map(p => "• " + p[0] + " — " + p[1]).join("\\n") + "\\nOpen one with: open <name> — or dnf install <name> to add it to the Desktop.";\n'
       '    return "No project here mentions " + tech + ". All projects:\\n" + AI_KB.projects.map(p => "• " + p[0] + " — " + p[1]).join("\\n");\n'
       '  }\n'
       '  if (/project|built|work.*(made|done)|portfolio/.test(q)) return "Anuj\'s projects:\\n" + AI_KB.projects.map(p => "• " + p[0] + " — " + p[1]).join("\\n") + "\\nOpen one with: open <name> — or dnf install <name> to add it to the Desktop.";')
s = s.replace(old, new, 1)
p.write_text(s)
print("kv-worker.js OK")

# ---------- css/styles.css ----------
p = ROOT / "css/styles.css"
s = p.read_text()
add = '''
/* v22 — power-on splash (real boot feel) */
#power{position:fixed;inset:0;z-index:12000;background:#000;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;cursor:pointer}
#power .power-logo{font-size:64px;font-weight:800;letter-spacing:.35em;text-indent:.35em}
#power .power-sub{margin-top:10px;font-size:13px;color:#9a9996;letter-spacing:.25em}
#power .power-spin{margin-top:30px;width:28px;height:28px;border:3px solid rgba(255,255,255,.2);border-top-color:#fff;border-radius:50%;animation:powerSpin 1s linear infinite}
@keyframes powerSpin{to{transform:rotate(360deg)}}
/* v22 — narrow windows: hide top-bar labels so pills stop overlapping the clock */
@media (max-width:1250px){ .tb-left .tb-label{display:none} }
'''
assert '#power{' not in s
s = s.rstrip() + '\n' + add
p.write_text(s)
print("css/styles.css OK")
print("V22 PATCH DONE")
