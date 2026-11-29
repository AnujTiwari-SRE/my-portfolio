#!/usr/bin/env python3
"""v23 patch (2026-11-28): user feedback round 3.
1. Wallpapers: 5 user photos + Itachi are the ONLY backgrounds; the 5th
   (cyber arcane assassin, blue katana) is the new default. Matrix / network /
   grid / minimal styles are removed from the options, cycler and Settings.
2. Windows: centre on the FULL viewport vertically (was centred in the area
   below the top bar, so windows sat ~18px low).
3. Copilot popover: input and Ask button aligned (the .btn margin-top:16px
   pushed the button down; heights now match).
4. Conky: polish only — gradient accent line on top, roomier rows; the
   blurry background is untouched.
5. Trash: double-clicking Trash now opens a real Trash window (it opened the
   VFS Files window for a path that does not exist, so it looked empty and
   nothing could be deleted). Per-item Restore + Delete permanently, and an
   Empty Trash button that refreshes the window.
"""
import pathlib

ROOT = pathlib.Path("/home/hatch/workspace/ciago-os-portfolio")


def rep(path, old, new, n=1):
    s = path.read_text()
    assert old in s, f"NOT FOUND in {path.name}: {old[:90]}"
    path.write_text(s.replace(old, new, n))
    print("patched:", old[:60].replace("\n", " "))


JS = ROOT / "js/app.js"
CSS = ROOT / "css/styles.css"
HTML = ROOT / "index.html"

# ---- 1a. background defaults + labels -------------------------------------
rep(JS, "const BG_DEFAULTS={style:'itachi',emblem:'>_',rain:'medium'};",
        "const BG_DEFAULTS={style:'assassin',emblem:'>_',rain:'medium'};")
rep(JS, "const BG_LABELS={itachi:'Itachi Wallpaper',matrix:'Matrix Rain',network:'Network Only',grid:'Hex Grid Only',minimal:'Minimal Dark'};",
        "const BG_LABELS={assassin:'Cyber Assassin',hacker:'Faceless Hacker',anime:'Pink-Haired Hacker',skull:'Red Data Skull',mystic:'Mystic Hacker',itachi:'Itachi Wallpaper'};")

# ---- 1b. migration: any style that is no longer offered becomes the default
rep(JS, "if(saved && saved.style && saved.style!=='itachi' && !localStorage.getItem('ciago_bg_v15')){ bgSettings.style='itachi'; localStorage.setItem('ciago_bg_v15','1'); saveBgSettings(); }",
        "if(saved && saved.style && !['assassin','hacker','anime','skull','mystic','itachi'].includes(saved.style) && !localStorage.getItem('ciago_bg_v23')){ bgSettings.style='assassin'; localStorage.setItem('ciago_bg_v23','1'); saveBgSettings(); }")

# ---- 1c. emblem: all backgrounds are photos now, so it is always hidden --
rep(JS, "  if(em){ if(bgSettings.emblem==='none'||bgSettings.style==='itachi'){ em.style.display='none'; } else { em.style.display=''; em.textContent=bgSettings.emblem; em.style.fontSize=bgSettings.emblem==='CIAGO'?'13vw':bgSettings.emblem==='</>'?'24vw':'28vw'; } }",
        "  if(em){ em.style.display='none'; }")

# ---- 1d. wallpaper cycler (Quick Settings pill + cycleWallpaper) ----------
rep(JS, "function cycleWallpaper(){ const order=['itachi','matrix','network','grid','minimal'];",
        "function cycleWallpaper(){ const order=['assassin','hacker','anime','skull','mystic','itachi'];")
rep(JS, "else if(k==='wallpaper'){ const styles=['itachi','matrix','network','grid','minimal'];",
        "else if(k==='wallpaper'){ const styles=['assassin','hacker','anime','skull','mystic','itachi'];")

# ---- 1e. Settings: new background options; drop Emblem + Rain controls ----
rep(JS, '<select id="set-bg-style"><option value="itachi">Itachi Wallpaper (default)</option><option value="matrix">Matrix Rain</option><option value="network">Network Only</option><option value="grid">Hex Grid Only</option><option value="minimal">Minimal Dark</option></select><label>'+icon('code')+' Emblem</label><select id="set-bg-emblem"><option value=">_"&gt;_ (default)</option><option value="CIAGO">CIAGO</option><option value="</>">&lt;/&gt;</option><option value="none">None</option></select><label>'+icon('droplet')+' Rain intensity (Matrix Rain only)</label><select id="set-bg-rain"><option value="low">Low</option><option value="medium">Medium (default)</option><option value="high">High</option></select>',
        '<select id="set-bg-style"><option value="assassin">Cyber Assassin (default)</option><option value="hacker">Faceless Hacker</option><option value="anime">Pink-Haired Hacker</option><option value="skull">Red Data Skull</option><option value="mystic">Mystic Hacker</option><option value="itachi">Itachi Wallpaper</option></select>')

# ---- 1e2. Settings wiring: drop the removed Emblem + Rain handlers --------
rep(JS, """  const bgStyle=win.querySelector('#set-bg-style'), bgEmblem=win.querySelector('#set-bg-emblem'), bgRain=win.querySelector('#set-bg-rain');
  bgStyle.value=bgSettings.style; bgEmblem.value=bgSettings.emblem; bgRain.value=bgSettings.rain;
  const syncRain=()=>{ bgRain.disabled = bgStyle.value!=='matrix'; };
  syncRain();
  bgStyle.onchange=()=>{ bgSettings.style=bgStyle.value; saveBgSettings(); applyBackground(); syncRain(); };
  bgEmblem.onchange=()=>{ bgSettings.emblem=bgEmblem.value; saveBgSettings(); applyBackground(); };
  bgRain.onchange=()=>{ bgSettings.rain=bgRain.value; saveBgSettings(); applyBackground(); };""",
        """  const bgStyle=win.querySelector('#set-bg-style');
  bgStyle.value=bgSettings.style;
  bgStyle.onchange=()=>{ bgSettings.style=bgStyle.value; saveBgSettings(); applyBackground(); };""")

# ---- 1f. snapshot fallback default -----------------------------------------
rep(JS, "bg:(bgSettings&&bgSettings.style)||'itachi'",
        "bg:(bgSettings&&bgSettings.style)||'assassin'")

# ---- 2. window vertical centring: full viewport ---------------------------
rep(JS, "el.style.top=Math.round(36+Math.max(0,(innerHeight-36-H)/2))+'px';",
        "el.style.top=Math.round(Math.max(0,(innerHeight-H)/2))+'px';")

# ---- 5a. Trash opens a real Trash window -----------------------------------
rep(JS, "  if(name==='Trash') return openFiles('/home/anuj/Desktop/Trash');",
        "  if(name==='Trash') return openTrash();")

# ---- 5b. Trash window + restore, after emptyTrash() ------------------------
old = "function emptyTrash(){ const t='/home/anuj/Desktop/Trash'; (DESK.dirs[t]||[]).slice().forEach(c=>deskRm(t+'/'+c)); toast('Trash emptied.'); }"
new = """function emptyTrash(){ const t='/home/anuj/Desktop/Trash'; (DESK.dirs[t]||[]).slice().forEach(c=>deskRm(t+'/'+c)); toast('Trash emptied.'); if(windows.trash) renderTrash(windows.trash); }
function deskRestore(path){
  const name=deskName(path); let dest='/home/anuj/Desktop/'+name, n=1;
  while(DESK.dirs[dest]||DESK.files[dest]){ n++; dest='/home/anuj/Desktop/'+name.replace(/(\\.[^.]+)?$/, ' ('+n+')$1'); }
  return deskMoveEntry(path, dest);
}
function openTrash(){
  const win=openWindow('trash','Trash', '', 640, 420);
  renderTrash(win);
}
function renderTrash(win){
  const t='/home/anuj/Desktop/Trash';
  const items=(DESK.dirs[t]||[]).slice();
  const body=win.querySelector('.win-body');
  body.innerHTML='<div style="padding:4px 2px"><p class="muted">Items in Trash stay here until you delete them for good. Restore puts one back on the Desktop.</p>'
    + (items.length? '<div class="file-grid">'+items.map(n=>'<div class="file-item"><span class="ico">'+icon('trash')+'</span><span class="nm">'+esc(n)+'</span><span style="display:flex;gap:6px;margin-top:8px"><button class="btn small" data-restore="'+esc(n)+'">Restore</button><button class="btn small ghost" data-del="'+esc(n)+'">Delete</button></span></div>').join('')+'</div>' : '<p class="muted">Trash is empty.</p>')
    + '<div style="margin-top:14px;display:flex;gap:8px"><button class="btn" id="trash-empty">'+icon('trash')+' Empty Trash</button></div></div>';
  body.querySelectorAll('[data-restore]').forEach(b=>b.onclick=()=>{ if(deskRestore(t+'/'+b.dataset.restore)){ toast('Restored '+b.dataset.restore+' to the Desktop.'); } renderTrash(win); });
  body.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{ deskRm(t+'/'+b.dataset.del); toast('Deleted permanently.'); renderTrash(win); });
  const eb=body.querySelector('#trash-empty'); if(eb) eb.onclick=()=>{ emptyTrash(); renderTrash(win); };
}"""
rep(JS, old, new)

# ---- CSS: new wallpaper rules ---------------------------------------------
rep(CSS, 'body[data-bg="itachi"]{background:url(/assets/itachi.jpg) center/cover no-repeat fixed}',
        'body[data-bg="itachi"]{background:url(/assets/itachi.jpg) center/cover no-repeat fixed}\nbody[data-bg="assassin"]{background:url(/assets/bg-assassin.jpg) center/cover no-repeat fixed}\nbody[data-bg="hacker"]{background:url(/assets/bg-hacker.jpg) center/cover no-repeat fixed}\nbody[data-bg="anime"]{background:url(/assets/bg-anime.jpg) center/cover no-repeat fixed}\nbody[data-bg="skull"]{background:url(/assets/bg-skull.jpg) center/cover no-repeat fixed}\nbody[data-bg="mystic"]{background:url(/assets/bg-mystic.jpg) center/cover no-repeat fixed}')

# ---- CSS: Copilot alignment + Conky polish (appended, blur untouched) -----
CSS.write_text(CSS.read_text().rstrip() + """

/* v23: Copilot popover — input and Ask button share one line, same height */
#copilot-popover .co-row{align-items:center}
#copilot-popover .co-row .btn{margin-top:0;padding:9px 16px;font-size:13.5px}

/* v23: Conky polish — gradient accent + roomier rows; blur kept as-is */
#conky::before{content:'';position:absolute;top:0;left:16px;right:16px;height:2px;border-radius:2px;background:linear-gradient(90deg,#2ecc71,#3584e4)}
#conky .ck-head{margin-bottom:10px}
#conky .row{padding:3px 0}
#conky .ck-label{margin:10px 0 6px}
""")
print("css appended")

# ---- version bump -----------------------------------------------------------
rep(HTML, "css/styles.css?v=22", "css/styles.css?v=23")
rep(HTML, "js/app.js?v=22", "js/app.js?v=23")
print("v23 patch applied")
