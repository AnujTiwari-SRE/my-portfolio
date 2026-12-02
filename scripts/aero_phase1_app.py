#!/usr/bin/env python3
"""Aero Phase 1 patch: rewire the shell (no top bar, Aero taskbar), make Aero the
default theme, add the aurora wallpaper (static + live canvas), update Settings.
Run from ~/workspace/ciago-os-portfolio. Idempotent-ish: fails loudly if a
pattern is not found exactly once (unless marked optional)."""
import re, sys

P = 'js/app.js'
s = open(P).read()
def rep(old, new, count=1, optional=False):
    global s
    n = s.count(old)
    if n == 0:
        if optional:
            print('SKIP (not found, optional):', old[:70].replace('\n','\\n'))
            return
        print('FAIL: pattern not found:', old[:90].replace('\n','\\n')); sys.exit(1)
    if n != count:
        print(f'FAIL: pattern found {n}x, expected {count}x:', old[:90].replace('\n','\\n')); sys.exit(1)
    s = s.replace(old, new)
    print('ok:', old[:60].replace('\n','\\n'))

# 1. clock(): drop the removed #task-date update
rep(" const d=$('#task-date'); if(d) d.textContent=now.toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',weekday:'short',day:'2-digit',month:'short',year:'numeric'});",
    "")

# 2. enterOS(): remove top-bar button wiring, add taskbar wiring
rep("  const bi=$('#brand-ico'); if(bi) bi.innerHTML='<img src=\"icons/ciago-os-logo.png\" alt=\"Ciago OS logo\">';\n  const sb=$('#search-btn'); if(sb) sb.innerHTML=icon('search')+'<span class=\"tb-label\"> Search (Ctrl+K)</span>';\n",
    "  const ts=$('#task-start'); if(ts) ts.onclick=()=>toggleAppGrid();\n  const tsearch=$('#task-search'); if(tsearch) tsearch.onclick=()=>{ $('#search-overlay').classList.add('on'); $('#search-input').focus(); };\n")
rep("  const bb=$('#brand-btn'); if(bb) bb.onclick=()=>route('about');\n", "")
rep("  buildMenus(); buildDock(); renderDesktopIcons(); updateTaskbar();",
    "  buildDock(); renderDesktopIcons(); updateTaskbar();")
rep("  const cp=$('#copilot-btn'); if(cp) cp.onclick=e=>{ e.stopPropagation(); hideCcPanel(); hideCalPopover(); toggleCopilot(); };",
    "  const cp=$('#task-copilot'); if(cp) cp.onclick=e=>{ e.stopPropagation(); hideCcPanel(); hideCalPopover(); toggleCopilot(); };")

# 3. Remove buildMenus() entirely
m = re.search(r"function buildMenus\(\)\{.*?\n\}\n", s, re.S)
if not m:
    print('FAIL: buildMenus function not found'); sys.exit(1)
s = s[:m.start()] + s[m.end():]
print('ok: removed buildMenus()')

# 4. Rewrite updateTaskbar() — no window list; app icons show running dots
old_ut = """function updateTaskbar(){ const t=$('#task-list'); t.innerHTML=''; Object.keys(windows).forEach(id=>{ const b=document.createElement('button'); b.className='task-btn'; b.dataset.win=id; b.textContent=windows[id].querySelector('.win-title span').textContent; b.onclick=()=>{ const el=windows[id]; const show=el.style.display==='none'; el.style.display = show ? 'flex':'none'; if(show){ el.classList.remove('genie'); el.style.animation='none'; void el.offsetWidth; el.style.animation=''; focusWin(id); } updateTaskbar(); }; t.appendChild(b); }); $('#task-status').textContent = (flags.flag&&flags.idor&&flags.root)?'★ root unlocked — offer-letter.txt available':'ready · mode: '+mode; syncDockDots(); }
$('#task-desktop').onclick=()=>{ Object.values(windows).forEach(w=>w.style.display='none'); updateTaskbar(); };"""
new_ut = """function updateTaskbar(){ const st=$('#task-status'); if(st) st.textContent = (flags.flag&&flags.idor&&flags.root)?'★ root unlocked — offer-letter.txt available':'ready · mode: '+mode; syncDockDots(); }"""
rep(old_ut, new_ut)

# 5. syncDockDots: #dock -> #taskbar-apps
rep("document.querySelectorAll('#dock .dock-item[data-open]')",
    "document.querySelectorAll('#taskbar-apps .dock-item[data-open]')")

# 6. buildDock: render into #taskbar-apps (all #dock refs inside the function)
m = re.search(r"function buildDock\(\)\{.*?\n\}\n", s, re.S)
if not m:
    print('FAIL: buildDock function not found'); sys.exit(1)
body = m.group(0).replace("$('#dock')", "$('#taskbar-apps')").replace("'#dock '", "'#taskbar-apps '").replace('document.querySelectorAll(\'#dock [data-open]\')', 'document.querySelectorAll(\'#taskbar-apps [data-open]\')').replace('document.querySelector(\'#dock [data-apps]\')', 'document.querySelector(\'#taskbar-apps [data-apps]\')')
s = s[:m.start()] + body + s[m.end():]
print('ok: buildDock -> #taskbar-apps')

# 7. toggleAppGrid / hideAppGrid: #dock -> #taskbar, dock-on-top -> taskbar-on-top
rep("const dk=document.getElementById('dock'); if(dk) dk.classList.add('dock-on-top');",
    "const dk=document.getElementById('taskbar'); if(dk) dk.classList.add('taskbar-on-top');")
rep("const dk=document.getElementById('dock'); if(dk) dk.classList.remove('dock-on-top');",
    "const dk=document.getElementById('taskbar'); if(dk) dk.classList.remove('taskbar-on-top');")

# 8. Search button: #search-btn -> #task-search
rep("$('#search-btn').onclick=()=>{ $('#search-overlay').classList.add('on'); $('#search-input').focus(); };",
    "$('#task-search').onclick=()=>{ $('#search-overlay').classList.add('on'); $('#search-input').focus(); };")

# 9. Click-outside handler: #copilot-btn -> #task-copilot
rep("!e.target.closest('#copilot-btn')", "!e.target.closest('#task-copilot')")

# 10. Theme default: fedora -> aero
rep("if(savedTheme==='parrot' && !localStorage.getItem('ciago_theme_v9')){ savedTheme='fedora'; localStorage.setItem('ciago_theme','fedora'); localStorage.setItem('ciago_theme_v9','1'); }",
    "if(savedTheme==='parrot' && !localStorage.getItem('ciago_theme_v9')){ savedTheme='aero'; localStorage.setItem('ciago_theme','aero'); localStorage.setItem('ciago_theme_v9','1'); }")
rep("document.body.dataset.theme = savedTheme||'fedora';",
    "document.body.dataset.theme = savedTheme||'aero';")
rep("function accentRGB(){ const t=document.body.dataset.theme||'fedora'; return {fedora:'53,132,228',parrot:'0,230,138',matrix:'0,255,65',amber:'255,176,0'}[t]||'53,132,228'; }",
    "function accentRGB(){ const t=document.body.dataset.theme||'aero'; return {fedora:'53,132,228',aero:'34,211,238',parrot:'0,230,138',matrix:'0,255,65',amber:'255,176,0'}[t]||'34,211,238'; }")

# 11. Background defaults: aurora becomes the default wallpaper; add aurora + live aurora
rep("const BG_DEFAULTS={style:'assassin',emblem:'>_',rain:'medium',videoUrl:''};",
    "const BG_DEFAULTS={style:'aurora',emblem:'>_',rain:'medium',videoUrl:''};")
rep("const BG_LABELS={assassin:'Cyber Assassin',hacker:'Faceless Hacker',anime:'Pink-Haired Hacker',skull:'Red Data Skull',mystic:'Mystic Hacker',itachi:'Itachi Wallpaper','video-custom':'Custom Video URL','video-gojo':'Gojo — live wallpaper','video-breach':'Data Breach — live wallpaper','video-breach60':'Data Breach 60fps — live wallpaper'};",
    "const BG_LABELS={aurora:'Aurora — glass waves',assassin:'Cyber Assassin',hacker:'Faceless Hacker',anime:'Pink-Haired Hacker',skull:'Red Data Skull',mystic:'Mystic Hacker',itachi:'Itachi Wallpaper','video-aurora':'Aurora — live wallpaper','video-custom':'Custom Video URL','video-gojo':'Gojo — live wallpaper','video-breach':'Data Breach — live wallpaper','video-breach60':'Data Breach 60fps — live wallpaper'};")
rep("const BG_ORDER=['assassin','hacker','anime','skull','mystic','itachi','video-gojo','video-breach','video-breach60'];",
    "const BG_ORDER=['aurora','assassin','hacker','anime','skull','mystic','itachi','video-aurora','video-gojo','video-breach','video-breach60'];")
rep("function bgImageUrlFor(s){ return s==='itachi' ? 'assets/itachi.jpg' : (['assassin','hacker','anime','skull','mystic'].includes(s) ? 'assets/bg-'+s+'.jpg' : ''); }",
    "function bgImageUrlFor(s){ return s==='itachi' ? 'assets/itachi.jpg' : (['aurora','assassin','hacker','anime','skull','mystic'].includes(s) ? 'assets/bg-'+s+'.jpg' : ''); }")
# bgImageUrlFor is also used by setWallpaper for the live aurora base image
rep("function setWallpaper(style){ const url=isVideoBg(style) ? videoPosterFor(style) : bgImageUrlFor(style);",
    "function setWallpaper(style){ const url=(style==='video-aurora') ? 'assets/bg-aurora.jpg' : (isVideoBg(style) ? videoPosterFor(style) : bgImageUrlFor(style));")

# 12. Live aurora: canvas animation. Add the predicate + keep the canvas alive + draw it.
rep("function bgRainOn(){ return bgSettings.style==='matrix'; }",
    "function bgRainOn(){ return bgSettings.style==='matrix'; }\nfunction bgAuroraOn(){ return bgSettings.style==='video-aurora'; }")
rep("  if(cv && !bgRainOn() && !bgNodesOn()){ const cx=cv.getContext('2d'); if(cx) cx.clearRect(0,0,cv.width,cv.height); }",
    "  if(cv && !bgRainOn() && !bgNodesOn() && !bgAuroraOn()){ const cx=cv.getContext('2d'); if(cx) cx.clearRect(0,0,cv.width,cv.height); }")
# extend the canvas draw loop: run for aurora too, and draw flowing waves
rep("(function draw(){ if(!bgRainOn() && !bgNodesOn()){ requestAnimationFrame(draw); return; } x.clearRect(0,0,c.width,c.height);",
    "(function draw(){ if(!bgRainOn() && !bgNodesOn() && !bgAuroraOn()){ requestAnimationFrame(draw); return; } x.clearRect(0,0,c.width,c.height);\n    if(bgAuroraOn()){ const t=Date.now()/1000; const waves=[['rgba(91,111,174,0.55)',0.0009,0.9,0],['rgba(139,114,185,0.5)',0.0007,1.3,2.1],['rgba(135,80,99,0.45)',0.0011,0.7,4.2],['rgba(224,120,60,0.28)',0.0008,1.1,5.6]]; for(const [col,f,amp,ph] of waves){ x.beginPath(); x.moveTo(0,c.height); for(let px=0;px<=c.width;px+=8){ const y=c.height*(0.42+0.22*Math.sin(px*f*6+t*0.35+ph)*amp+0.08*Math.sin(px*f*13-t*0.22+ph)); x.lineTo(px,y); } x.lineTo(c.width,c.height); x.closePath(); x.fillStyle=col; x.fill(); } requestAnimationFrame(draw); return; }")

# 13. Settings dropdowns: Aero theme (default) + aurora backgrounds
rep('<option value="fedora">Fedora Dark (default)</option>',
    '<option value="aero">Aero Glass (default)</option><option value="fedora">Fedora Dark</option>')
rep('<option value="assassin">Cyber Assassin (default)</option>',
    '<option value="aurora">Aurora — glass waves (default)</option><option value="assassin">Cyber Assassin</option>')
rep('<option value="video-gojo">Gojo — live wallpaper</option>',
    '<option value="video-aurora">Aurora — live wallpaper</option><option value="video-gojo">Gojo — live wallpaper</option>')

open(P, 'w').write(s)
print('PATCH OK — app.js updated')
