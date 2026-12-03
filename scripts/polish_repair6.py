#!/usr/bin/env python3
"""Repair round 6 (user, 2026-12-03 20:10 IST).

1. Tray looks like Windows 11: the power icon leaves the tray pill
   (power stays in the Action Center footer + Start power row);
   order becomes tray pill -> clock -> bell (bell at the far right);
   the whole pill highlights on hover instead of each icon; the
   clock shows time over date on two lines. The merged Action
   Center (notifications + all 11 Quick Settings tiles) is
   preserved exactly as the user asked.
2. No widgets on screen: the #widgets rail is removed entirely,
   centred windows use the full viewport again (widgetsRail 0),
   the Settings Desktop Widget toggle goes away, the 2-minute
   Conky refresh interval and the recovery-mode widget lines go
   away. The conky/tick helper functions stay as guarded no-ops
   (they return early when their elements are missing).
3. Hidden left RocketDock: the desktop icons move into a dock
   that sits collapsed at the left edge showing only a 5px line;
   hovering the line slides it out, icons magnify RocketDock-style
   near the cursor, single click opens, right-click opens the icon
   menu. Desktop icons are hidden (clean desktop).
4. Real icons: macOS app icons (Zabriskije/macOS-Icons, CC
   BY-NC-SA 4.0, see public/icons/ATTRIBUTION.md) for 10 apps via
   APP_ICON_IMG in aeroIcon(); Windows folder/file icons
   (sameerasw/folder-icons + icon11-community/Folder-Ico) for
   folders, file types, the drive card and This PC via
   fileIconImg(). Everything else keeps the Aero gradient glyphs.
"""
import io

def patch(path, old, new, n=1):
    s = io.open(path, encoding='utf-8').read()
    assert old in s, 'NOT FOUND in %s: %s' % (path, old[:90])
    assert s.count(old) >= 1
    s = s.replace(old, new, n)
    io.open(path, 'w', encoding='utf-8').write(s)
    print('patched', path, '::', old[:60].replace('\n', ' '))

# ---------------- index.html ----------------
patch('index.html',
      """    <div id="widgets" style="display:none" aria-label="Desktop widgets">
      <div id="conky" class="widget" aria-label="CPU widget"></div>
      <div id="wg-mem" class="widget" aria-label="Memory widget"></div>
      <div id="wg-net" class="widget" aria-label="Network widget"></div>
      <div id="wg-gpu" class="widget" aria-label="GPU widget"></div>
    </div>""",
      """    <div id="side-dock" aria-label="Applications dock"><div id="side-dock-items" role="list"></div></div>""")
patch('index.html',
      """<div id="tray" class="tb-pill tb-tray" role="button" tabindex="0" title="Action Center — click to open"><span id="tray-wifi" title="Wi-Fi"></span><span id="tray-batt" title="Battery"></span><button id="tray-vol" title="Sound on/off — click to toggle"></button><span id="tray-power" title="Power"></span></div>
      <button id="tray-bell" class="tb-pill tb-bell" title="Notifications"><span id="tray-bell-ico"></span><span id="tray-bell-badge" class="bell-badge" style="display:none">0</span></button>
      <button id="clock" class="tb-pill tb-clock" title="Calendar">—</button>""",
      """<div id="tray" class="tb-pill tb-tray" role="button" tabindex="0" title="Action Center — click to open"><span id="tray-wifi" title="Wi-Fi"></span><span id="tray-batt" title="Battery"></span><button id="tray-vol" title="Sound on/off — click to toggle"></button></div>
      <button id="clock" class="tb-pill tb-clock" title="Calendar"><span id="clock-time">—</span><span id="clock-date">—</span></button>
      <button id="tray-bell" class="tb-pill tb-bell" title="Notifications"><span id="tray-bell-ico"></span><span id="tray-bell-badge" class="bell-badge" style="display:none">0</span></button>""")

# ---------------- css/styles.css ----------------
patch('css/styles.css',
      "#tray.tb-pill:hover{background:transparent}",
      "#tray.tb-pill:hover{background:rgba(255,255,255,.15)}")
patch('css/styles.css',
      "#tray>span:hover,#tray>button:hover{background:rgba(255,255,255,.14)}",
      "")
patch('css/styles.css',
      ".tb-clock{position:static;transform:none;justify-self:center;font-weight:600}",
      ".tb-clock{position:static;transform:none;justify-self:center;font-weight:600;flex-direction:column;align-items:flex-end;line-height:1.2;gap:0;padding:3px 10px}\n#clock-date{font-size:11px;font-weight:400;opacity:.75}")
# drop every widget/conky CSS rule (selector part contains a widget token)
s = io.open('css/styles.css', encoding='utf-8').read()
kept, dropped = [], 0
for ln in s.split('\n'):
    sel = ln.split('{', 1)[0]
    if any(t in sel for t in ['#widgets', '#conky', '#wg-mem', '#wg-net', '#wg-gpu', '.widget', '.wg-']):
        dropped += 1
        continue
    kept.append(ln)
s = '\n'.join(kept)
s += """
/* Repair 6 (user, 2026-12-03): Windows tray, no desktop widgets, hidden left RocketDock, real mac/Windows icons */
#desktop-icons{display:none}
.aero-ico.aero-img{background:none;box-shadow:none;padding:0}
.aero-ico.aero-img img{width:100%;height:100%;object-fit:cover;border-radius:12px;display:block}
.dicon-sym img{width:48px;height:48px;object-fit:contain;filter:drop-shadow(0 2px 4px rgba(0,0,0,.55))}
.file-item .ico img{width:40px;height:40px;object-fit:contain;display:block;margin:0 auto}
.pv-ico img{width:28px;height:28px;object-fit:contain}
.fe-drive-ico img{width:40px;height:40px;object-fit:contain}
#side-dock{position:fixed;left:0;top:50%;transform:translate(calc(-100% + 5px),-50%);z-index:40;transition:transform .28s cubic-bezier(.2,.8,.25,1)}
#side-dock.open{transform:translate(0,-50%)}
#side-dock-items{display:flex;flex-direction:column;gap:4px;align-items:center;background:rgba(35,38,51,.78);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);border:1px solid rgba(255,255,255,.16);border-left:0;border-radius:0 18px 18px 0;padding:10px 8px;box-shadow:0 8px 24px rgba(0,0,0,.35)}
.sd-item{background:transparent;border:0;padding:2px 0;cursor:pointer;display:flex;flex-direction:column;align-items:center;width:64px;color:#fff;font:inherit}
.sd-ico{display:block;transition:transform .12s ease-out;will-change:transform}
.sd-ico img{width:48px;height:48px;object-fit:contain;display:block;filter:drop-shadow(0 2px 4px rgba(0,0,0,.55))}
.sd-item .aero-ico{width:48px;height:48px;border-radius:12px}
.sd-label{display:block;font-size:11px;line-height:1.25;text-shadow:0 1px 3px rgba(0,0,0,.85);word-break:break-word;margin-top:3px;text-align:center}
.sd-item.sel{background:rgba(53,132,228,.35);border-radius:10px}
.sd-item:focus-visible{outline:2px solid #3584e4}
"""
io.open('css/styles.css', 'w', encoding='utf-8').write(s)
print('css: dropped', dropped, 'widget rules; appended Repair 6 block')

# ---------------- js/app.js ----------------
# 1. macOS app icons in aeroIcon
patch('js/app.js',
      "function aeroIcon(id){ const g=AERO_GRAD[id]||AERO_GRAD.doc;",
      "const APP_ICON_IMG={files:'icons/mac/finder.png',terminal:'icons/mac/terminal.png',projects:'icons/mac/vscode.png',monitor:'icons/mac/stats.png',music:'icons/mac/spotify.png',opensource:'icons/mac/github.png',calendar:'icons/mac/calendar.png',notes:'icons/mac/obsidian.png',copilot:'icons/mac/chatgpt.png',search:'icons/mac/raycast.png'};\nfunction aeroIcon(id){ const img=APP_ICON_IMG[id]; if(img) return '<span class=\"aero-ico aero-img\"><img src=\"'+img+'\" alt=\"\" draggable=\"false\"></span>'; const g=AERO_GRAD[id]||AERO_GRAD.doc;")
# 2. Windows folder/file icons + deskIconHTML helper
patch('js/app.js',
      "const DESK_ICONS={'README.md':'doc','Projects':'folder','Resume.pdf':'doc','guestbook.log':'notes','Trash':'trash'};",
      """const FILE_ICON_IMG={folder:'icons/win/folder.png',pdf:'icons/win/pdf.png',md:'icons/win/markdown.png',json:'icons/win/json.png',txt:'icons/win/notepad.png',trash:'icons/win/trash.png',drive:'icons/win/drive.png',desktop:'icons/win/desktop.png',folderProjects:'icons/win/folder-projects.png'};
function fileIconImg(name, isDir){ const n=(name||''); if(isDir){ if(n==='Projects') return FILE_ICON_IMG.folderProjects; if(n==='Desktop') return FILE_ICON_IMG.desktop; return FILE_ICON_IMG.folder; } const l=n.toLowerCase(); if(l==='trash') return FILE_ICON_IMG.trash; if(l.endsWith('.pdf')) return FILE_ICON_IMG.pdf; if(l.endsWith('.md')) return FILE_ICON_IMG.md; if(l.endsWith('.json')) return FILE_ICON_IMG.json; if(l.endsWith('.txt')||l.endsWith('.log')) return FILE_ICON_IMG.txt; return null; }
function fileGridIcon(name, isDir){ const img=fileIconImg(name, isDir); return img?'<img class="file-ico-img" src="'+img+'" alt="" draggable="false">':null; }
function deskIconHTML(name, isDir){ const img=fileIconImg(name, isDir); if(img) return '<span class="dicon-sym"><img src="'+img+'" alt="" draggable="false"></span>'; const spec=DESK_ICONS[name]||(isDir?'folder':'doc'); return spec==='folder'?'<span class="dicon-sym">'+icon('folder')+'</span>':aeroIcon(spec); }
const DESK_ICONS={'README.md':'doc','Projects':'folder','Resume.pdf':'doc','guestbook.log':'notes','Trash':'trash'};""")
# 3. renderDesktopIcons uses deskIconHTML + renders the side dock too
patch('js/app.js',
      """    const spec=DESK_ICONS[name]||(isDir?'folder':'doc');
    const ico=spec==='folder'?'<span class="dicon-sym">'+icon('folder')+'</span>':aeroIcon(spec);""",
      """    const ico=deskIconHTML(name, isDir);""")
patch('js/app.js',
      """    });
  });
}
function iconMenuEl(){ return document.getElementById('icon-menu'); }""",
      """    });
  });
  renderSideDock();
}
function renderSideDock(){
  const dock=document.getElementById('side-dock-items'); if(!dock) return;
  const items=deskList('/home/anuj/Desktop');
  dock.innerHTML=items.map(name=>{
    const p='/home/anuj/Desktop/'+name; const isDir=!!DESK.dirs[p];
    return '<button class="sd-item" data-path="'+esc(p)+'" role="listitem" aria-label="'+esc(name)+'"><span class="sd-ico">'+deskIconHTML(name, isDir)+'</span><span class="sd-label">'+esc(name)+'</span></button>';
  }).join('');
  dock.querySelectorAll('.sd-item').forEach(b=>{
    const path=b.dataset.path;
    b.addEventListener('click',()=>{ openDesktopItem(path); });
    b.addEventListener('contextmenu',e=>{ e.preventDefault(); e.stopPropagation(); openIconMenu(path, e.clientX, e.clientY); });
  });
  const sd=document.getElementById('side-dock');
  if(sd && !sd._wired){
    sd._wired=true;
    sd.addEventListener('mouseenter',()=>sd.classList.add('open'));
    sd.addEventListener('mouseleave',()=>{ sd.classList.remove('open'); dock.querySelectorAll('.sd-ico').forEach(x=>x.style.transform=''); });
    sd.addEventListener('click',e=>{ if(!e.target.closest('.sd-item')) sd.classList.toggle('open'); });
    dock.addEventListener('mousemove',e=>{
      dock.querySelectorAll('.sd-ico').forEach(x=>{ const r=x.getBoundingClientRect(); const d=Math.abs((r.top+r.height/2)-e.clientY); const sc=1+0.55*Math.max(0,1-d/110); x.style.transform='scale('+sc.toFixed(2)+')'; });
    });
  }
}
function iconMenuEl(){ return document.getElementById('icon-menu'); }""")
# 4. clock: two lines (time over date)
patch('js/app.js',
      "c.textContent=parts.month+' '+parts.day+'  '+parts.hour+':'+parts.minute; }",
      "const t=$('#clock-time'), d=$('#clock-date'); if(t) t.textContent=parts.hour+':'+parts.minute; if(d) d.textContent=parts.month+' '+parts.day; if(c&&!t) c.textContent=parts.month+' '+parts.day+'  '+parts.hour+':'+parts.minute; }")
# 5. updateTray: no power icon in the tray any more
patch('js/app.js',
      "  const pw=$('#tray-power'); if(pw) pw.innerHTML=icon('power');\n",
      "")
# 6. openWindow: no widgets rail any more
patch('js/app.js',
      "  const widgetsRail=(typeof conkyOn==='function' && innerWidth>700 && conkyOn())?270:0; /* keep centred windows clear of the desktop widgets rail */",
      "  const widgetsRail=0; /* Repair 6 (user, 2026-12-03): desktop widgets removed — centred windows use the full viewport */")
# 7. Settings: drop the Desktop Widget toggle + wiring
patch('js/app.js',
      " <button class=\"btn\" id=\"set-widget\">'+icon('gauge')+' Desktop Widget: On</button>",
      "")
patch('js/app.js',
      "  const kbBtn=win.querySelector('#set-keyboard'), wgBtn=win.querySelector('#set-widget');\n  const syncSetBtns=()=>{ kbBtn.innerHTML=icon('keyboard')+' On-screen Keyboard: '+(kbIsOpen()?'On':'Off'); wgBtn.innerHTML=icon('gauge')+' Desktop Widget: '+(conkyOn()?'On':'Off'); };",
      "  const kbBtn=win.querySelector('#set-keyboard');\n  const syncSetBtns=()=>{ kbBtn.innerHTML=icon('keyboard')+' On-screen Keyboard: '+(kbIsOpen()?'On':'Off'); };")
patch('js/app.js',
      "  wgBtn.onclick=()=>{ try{ localStorage.setItem('ciago_conky_user','1'); }catch(e){} setConky(!conkyOn()); syncSetBtns(); };\n",
      "")
# 8. enterOS: drop the 2-minute Conky refresh; recovery no longer touches widgets
patch('js/app.js',
      " setInterval(()=>{ refreshConky(); }, 120000); /* Conky/edge status refresh every 2 min */",
      "")
patch('js/app.js',
      "  if(bootMode==='recovery'){ conkySessionOff=true; refreshConky(); toast('Recovery mode — minimal services (Conky off for this session)'); }",
      "  if(bootMode==='recovery'){ toast('Recovery mode — minimal services'); }")
# 9. Files grid + preview pane + This PC + drive card use the Windows icons
patch('js/app.js',
      "  const gridItems = items.map(f=>{ const isDir=isDirItem(f, path); return '<button class=\"file-item\" data-f=\"'+esc(f)+'\"><span class=\"ico\">'+(isDir?icon('folder'):(f.endsWith('.pdf')?icon('doc'):icon('file')))+'</span>",
      "  const gridItems = items.map(f=>{ const isDir=isDirItem(f, path); const gi=fileGridIcon(f, isDir); return '<button class=\"file-item\" data-f=\"'+esc(f)+'\"><span class=\"ico\">'+(gi||(isDir?icon('folder'):(f.endsWith('.pdf')?icon('doc'):icon('file'))))+'</span>")
patch('js/app.js',
      "'<div class=\"pv-head\"><span class=\"pv-ico\">'+(isDir?icon('folder'):icon('file'))+'</span>",
      "'<div class=\"pv-head\"><span class=\"pv-ico\">'+(fileGridIcon(name, isDir)||(isDir?icon('folder'):icon('file')))+'</span>")
patch('js/app.js',
      ".map(([l,p])=>'<button class=\"file-item\" data-nav-p=\"'+esc(p)+'\"><span class=\"ico\">'+icon('folder')+'</span><span class=\"nm\">'+l+'</span></button>').join('')",
      ".map(([l,p])=>'<button class=\"file-item\" data-nav-p=\"'+esc(p)+'\"><span class=\"ico\">'+(fileGridIcon(l, true)||icon('folder'))+'</span><span class=\"nm\">'+l+'</span></button>').join('')")
patch('js/app.js',
      "<span class=\"fe-drive-ico\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" aria-hidden=\"true\"><rect x=\"2\" y=\"7\" width=\"20\" height=\"10\" rx=\"2\"/><circle cx=\"6\" cy=\"12\" r=\"1.4\" fill=\"currentColor\" stroke=\"none\"/><line x1=\"10\" y1=\"12\" x2=\"19\" y2=\"12\"/></svg></span>",
      "<span class=\"fe-drive-ico\"><img src=\"icons/win/drive.png\" alt=\"\" draggable=\"false\"></span>")
print('repair 6 done')
