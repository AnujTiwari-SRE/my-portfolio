#!/usr/bin/env python3
"""Settings two-pane rebuild (Image 3): nav pane + content sections.
Keeps every control id so the existing wiring still works; adds nav switching.
"""
import io

APP = 'js/app.js'
CSS = 'css/styles.css'
s = io.open(APP, encoding='utf-8').read()

start = s.index("function openSettings(){ const win=openWindow('settings','Settings', '")
end_marker = "toast('Progress reset.'); updateTaskbar(); }; }"
end = s.index(end_marker, start) + len(end_marker)

NEW = """function openSettings(){ const win=openWindow('settings','Settings',
  '<div class="set-layout">'
  +'<nav class="set-nav" aria-label="Settings sections"><div class="set-nav-user"><img src="icons/adwaita/avatar-anuj.jpg" alt=""><div><b>'+esc(D.profile.name||'Anuj Kumar Tiwari')+'</b><span>'+esc(D.profile.title||'Software Engineer')+'</span></div></div>'
  +'<button data-sec="personal" class="on">'+icon('contrast')+' Personalization</button>'
  +'<button data-sec="system">'+icon('gauge')+' System</button>'
  +'<button data-sec="apps">'+icon('grid')+' Applications</button>'
  +'<button data-sec="about">'+icon('info')+' About</button></nav>'
  +'<div class="set-content">'
  +'<section data-sec="personal"><h2>Personalization</h2><p class="muted">Theme and background. Saved in this browser, applied on your next visit.</p>'
  +'<label>'+icon('contrast')+' Theme</label><select id="set-theme"><option value="aero">Aero Glass (default)</option><option value="fedora">Fedora Dark</option><option value="parrot">Parrot Green</option><option value="matrix">Matrix</option><option value="amber">Amber Terminal</option><option value="macos">macOS (optional)</option></select>'
  +'<h3>Background</h3>'
  +'<label>'+icon('image')+' Background style</label><select id="set-bg-style"><option value="aurora">Aurora — glass waves (default)</option><option value="assassin">Cyber Assassin</option><option value="hacker">Faceless Hacker</option><option value="anime">Pink-Haired Hacker</option><option value="skull">Red Data Skull</option><option value="mystic">Mystic Hacker</option><option value="itachi">Itachi Wallpaper</option><option value="video-aurora">Aurora — live wallpaper</option><option value="video-gojo">Gojo — live wallpaper</option><option value="video-breach">Data Breach — live wallpaper</option><option value="video-breach60">Data Breach 60fps — live wallpaper</option><option value="video-custom">Custom video URL…</option></select>'
  +'<label id="set-bg-url-row" style="display:none">Video URL <input id="set-bg-url" type="url" placeholder="https://…/loop.mp4 or .webm" style="width:100%"></label>'
  +'<label>'+icon('grid')+' <input type="checkbox" id="set-scan" style="width:auto"> Scanlines + glow</label></section>'
  +'<section data-sec="system" hidden><h2>System</h2><p class="muted">Desktop behaviour.</p>'
  +'<button class="btn" id="set-keyboard">'+icon('keyboard')+' On-screen Keyboard: Off</button> <button class="btn" id="set-widget">'+icon('gauge')+' Desktop Widget: On</button> <button class="btn" id="set-layout">'+icon('refresh')+' Reset Layout — minimize all windows</button></section>'
  +'<section data-sec="apps" hidden><h2>Applications</h2><p class="muted">Per-app preferences live here now (they used to be in the top-bar app menus).</p>'
  +'<label>'+icon('terminal')+' Terminal theme</label><select id="set-term-theme"><option value="kali">Kali Dark</option><option value="adwaita">Adwaita Dark</option></select>'
  +'<label>'+icon('music')+' Music volume</label><input id="set-volume" type="range" min="0" max="100" value="80" style="width:100%"></section>'
  +'<section data-sec="about" hidden><h2>About</h2><p>Ciago OS — Aero build. Plain HTML/CSS/JS on Cloudflare Workers + KV, resume data driven by JSON.</p><p class="muted">Theme, background and Hacker Mode progress are saved in this browser (localStorage).</p><button class="btn" id="set-reset">'+icon('refresh')+' Reset progress / theme</button></section>'
  +'</div></div>');
  win.querySelector('#set-theme').value=document.body.dataset.theme||'fedora';
  win.querySelector('#set-theme').onchange=e=>{ document.body.dataset.theme=e.target.value; localStorage.setItem('ciago_theme', e.target.value); };
  const bgStyle=win.querySelector('#set-bg-style');
  bgStyle.value=bgSettings.style;
  const bgUrlRow=win.querySelector('#set-bg-url-row'), bgUrl=win.querySelector('#set-bg-url');
  const syncBgUrlRow=()=>{ if(bgUrlRow) bgUrlRow.style.display=bgStyle.value==='video-custom'?'block':'none'; };
  if(bgUrl){ bgUrl.value=bgSettings.videoUrl||''; bgUrl.onchange=()=>{ bgSettings.videoUrl=bgUrl.value.trim(); saveBgSettings(); if(bgStyle.value==='video-custom') applyBackground(); }; }
  syncBgUrlRow();
  bgStyle.onchange=()=>{ setWallpaper(bgStyle.value); syncBgUrlRow(); };
  win.querySelector('#set-scan').onchange=e=>document.body.classList.toggle('scanlines', e.target.checked);
  const kbBtn=win.querySelector('#set-keyboard'), wgBtn=win.querySelector('#set-widget');
  const syncSetBtns=()=>{ kbBtn.innerHTML=icon('keyboard')+' On-screen Keyboard: '+(kbIsOpen()?'On':'Off'); wgBtn.innerHTML=icon('gauge')+' Desktop Widget: '+(conkyOn()?'On':'Off'); };
  syncSetBtns();
  const ttSel=win.querySelector('#set-term-theme'); if(ttSel){ ttSel.value=termTheme; ttSel.onchange=()=>{ termTheme=ttSel.value; localStorage.setItem('ciago_term_theme',termTheme); applyTermTheme(); }; }
  const vol=win.querySelector('#set-volume'); if(vol){ vol.value=cc.volume; vol.oninput=()=>{ cc.volume=+vol.value; saveCc(); applyVolume(); }; }
  win.querySelector('#set-layout').onclick=()=>{ Object.values(windows).forEach(w=>w.style.display='none'); updateTaskbar(); toast('Window layout reset — all windows minimized.'); };
  win.querySelector('#set-reset').onclick=()=>{ localStorage.removeItem('ciago_flags'); localStorage.removeItem('ciago_theme'); localStorage.removeItem('ciago_bg'); localStorage.removeItem('ciago_cc'); flags={flag:false,idor:false,root:false}; bgSettings={...BG_DEFAULTS}; cc={...CC_DEFAULTS}; applyBackground(); applyCc(); toast('Progress reset.'); updateTaskbar(); };
  win.querySelectorAll('.set-nav button[data-sec]').forEach(b=>b.onclick=()=>{ win.querySelectorAll('.set-nav button[data-sec]').forEach(x=>x.classList.toggle('on',x===b)); win.querySelectorAll('.set-content section').forEach(sc=>{ sc.hidden=sc.dataset.sec!==b.dataset.sec; }); });
}"""

s = s[:start] + NEW + s[end:]
io.open(APP, 'w', encoding='utf-8').write(s)

css = io.open(CSS, encoding='utf-8').read()
assert '.set-layout{' not in css
css += """
/* Settings two-pane (Image 3) */
.set-layout{display:flex;height:100%;min-height:0}
.set-nav{width:210px;flex:none;padding:14px 10px;border-right:1px solid var(--divider);display:flex;flex-direction:column;gap:4px;overflow:auto}
.set-nav-user{display:flex;align-items:center;gap:10px;padding:6px 8px 14px}
.set-nav-user img{width:40px;height:40px;border-radius:50%;object-fit:cover;border:2px solid rgba(255,255,255,.25)}
.set-nav-user b{display:block;font-size:13px;color:var(--text)}
.set-nav-user span{display:block;font-size:11px;color:var(--muted)}
.set-nav button{display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:8px;background:transparent;border:0;color:var(--text);cursor:pointer;font-size:14px;text-align:left}
.set-nav button:hover{background:rgba(255,255,255,.08)}
.set-nav button:focus-visible{outline:2px solid var(--green);outline-offset:1px}
.set-nav button.on{background:rgba(255,255,255,.14)}
.set-nav button svg{width:16px;height:16px;flex:none}
.set-content{flex:1;min-width:0;overflow:auto;padding:18px 22px}
.set-content h2{margin:0 0 4px;font-size:20px}
.set-content h3{margin:18px 0 8px;font-size:14px}
.set-content .btn{margin:4px 6px 4px 0}
"""
io.open(CSS, 'w', encoding='utf-8').write(css)
print('settings two-pane done')
