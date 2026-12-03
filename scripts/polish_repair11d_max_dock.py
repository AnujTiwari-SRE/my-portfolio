#!/usr/bin/env python3
"""Repair 11d: maximize skip + side dock UI refactor.

MAXIMIZE: on the phone the window is already full-screen, so toggling
.max changes nothing — but the FLIP animation still ran (300ms of a
transform that goes nowhere, plus a layout + layer promotion), which is
the hitch the user feels as lag. If the before/after rects are nearly
identical, skip the animation entirely and just toggle the class.

DOCK: complete UI refactor, same idea (hidden left dock, slides out on
hover, icons magnify near the cursor) but a modern look:
- The panel is a floating glass card (fully rounded, off the edge) with
  a header (Ciago logo, "Desktop", item count) and a search box that
  filters the items as you type.
- Items are rows (icon + name + file type) instead of a column of bare
  icons with tiny labels — it reads like a modern launcher, and the
  names are actually readable.
- The handle is a minimal floating tab (no loud gradient border, no
  breathing glow): a slim glass pill with a single chevron that flips
  when the dock opens.
"""
import sys

def patch(path, old, new, count=1):
    s = open(path).read()
    assert s.count(old) == count, f"{path}: anchor not unique/found ({s.count(old)}): {old[:90]!r}"
    open(path, "w").write(s.replace(old, new, 1))
    print(f"  patched {path}: {old[:60]!r}...")

# ---------- 1. maximize: skip the animation when nothing changes ----------
patch("js/app.js",
  """  const r0=el.getBoundingClientRect();
  el.classList.toggle('max');
  const r1=el.getBoundingClientRect();
  const dx=r0.left-r1.left, dy=r0.top-r1.top, sx=r0.width/r1.width, sy=r0.height/r1.height;""",
  """  const r0=el.getBoundingClientRect();
  el.classList.toggle('max');
  const r1=el.getBoundingClientRect();
  /* Repair 11: on the phone the window is already full-screen, so .max
     changes nothing — but the FLIP still ran (a layout + layer promotion
     for a transform that goes nowhere), which is the hitch felt as lag.
     If the rect barely moved, just toggle the class and stop. */
  if(Math.abs(r0.width-r1.width)<2 && Math.abs(r0.height-r1.height)<2 && Math.abs(r0.left-r1.left)<2 && Math.abs(r0.top-r1.top)<2) return;
  const dx=r0.left-r1.left, dy=r0.top-r1.top, sx=r0.width/r1.width, sy=r0.height/r1.height;""")

# ---------- 2. dock HTML: panel with header + search + footer ----------
patch("index.html",
  """    <div id="side-dock" aria-label="Applications dock"><div id="side-dock-items" role="list"></div><div id="side-dock-handle" aria-hidden="true"><svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 2l4 5-4 5"/><path d="M8 2l4 5-4 5"/></svg></div></div>""",
  """    <div id="side-dock" aria-label="Desktop dock"><div id="side-dock-panel"><div class="sd-head"><img class="sd-logo" src="icons/ciago-os-logo.png" alt=""><div class="sd-head-t"><b>Desktop</b><span id="sd-count"></span></div><input id="sd-search" type="search" placeholder="Search desktop…" aria-label="Search desktop items"></div><div id="side-dock-items" role="list"></div><div class="sd-foot"><span>Single-click to open</span><span>Right-click for options</span></div></div><div id="side-dock-handle" aria-hidden="true"><svg viewBox="0 0 10 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 2l5 5-5 5"/></svg></div></div>""")

# ---------- 3. dock CSS: floating card, minimal handle, row items ----------
OLD_DOCK_CSS = """#side-dock{position:fixed;left:0;top:50%;transform:translate(calc(-100% + 18px),-50%);z-index:40;transition:transform .38s cubic-bezier(.34,1.25,.64,1)}
#side-dock-handle{position:absolute;right:0;top:50%;transform:translateY(-50%);width:18px;height:88px;display:flex;align-items:center;justify-content:center;border:1px solid transparent;border-left:0;border-radius:0 14px 14px 0;background:linear-gradient(rgba(35,38,51,.78),rgba(35,38,51,.78)) padding-box,linear-gradient(180deg,#3584e4,#7c5cff) border-box;backdrop-filter:blur(16px) saturate(1.4);-webkit-backdrop-filter:blur(16px) saturate(1.4);box-shadow:0 4px 18px rgba(0,0,0,.45),0 0 16px rgba(53,132,228,.28);z-index:2;pointer-events:none;animation:dockGlow 3.2s ease-in-out infinite}
#side-dock-handle svg{width:12px;height:14px;color:rgba(255,255,255,.92);transition:transform .3s ease}
#side-dock.open #side-dock-handle svg{transform:rotate(180deg)}
#side-dock:hover #side-dock-handle{box-shadow:0 4px 18px rgba(0,0,0,.45),0 0 26px rgba(53,132,228,.5)}
#side-dock:hover #side-dock-handle svg{transform:translateX(1px)}
#side-dock.open:hover #side-dock-handle svg{transform:rotate(180deg) translateX(1px)}
@keyframes dockGlow{0%,100%{box-shadow:0 4px 18px rgba(0,0,0,.45),0 0 14px rgba(53,132,228,.22)}50%{box-shadow:0 4px 18px rgba(0,0,0,.45),0 0 24px rgba(124,92,255,.38)}}
#side-dock::after{content:'';position:absolute;left:100%;top:-12px;bottom:-12px;width:18px}
#side-dock.open{transform:translate(0,-50%)}
#side-dock-items{display:flex;flex-direction:column;gap:10px;align-items:center;background:rgba(35,38,51,.78);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);border:1px solid rgba(255,255,255,.16);border-left:0;border-radius:0 20px 20px 0;padding:14px 10px 12px;box-shadow:0 12px 32px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.1)}
.sd-cap{font-size:10px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:rgba(255,255,255,.45);margin:0 0 2px}
.sd-cap-sep{width:56px;height:1px;background:rgba(255,255,255,.12);margin-bottom:2px}
.sd-item:hover .sd-ico img,.sd-item:hover .sd-ico .aero-ico{filter:drop-shadow(0 0 10px rgba(53,132,228,.55))}
.sd-item{background:transparent;border:0;padding:4px 0;cursor:pointer;display:flex;flex-direction:column;align-items:center;width:72px;color:#fff;font:inherit}
.sd-item:hover{background:rgba(255,255,255,.08);border-radius:12px}
.sd-ico{display:block;transition:transform .12s ease-out;will-change:transform}
.sd-ico img{width:48px;height:48px;object-fit:contain;display:block;filter:drop-shadow(0 2px 4px rgba(0,0,0,.55))}
.sd-item .aero-ico{width:48px;height:48px;border-radius:12px}
.sd-label{display:block;font-size:10.5px;line-height:1.25;text-shadow:0 1px 3px rgba(0,0,0,.85);word-break:break-word;margin-top:3px;text-align:center;max-width:68px}
.sd-item.sel{background:rgba(53,132,228,.35);border-radius:10px}
.sd-item:focus-visible{outline:2px solid #3584e4}"""
NEW_DOCK_CSS = """/* Repair 11: side dock, modern floating-card look (same idea — hidden on
   the left, slides out on hover, icons magnify near the cursor). */
#side-dock{position:fixed;left:0;top:50%;transform:translate(calc(-100% + 24px),-50%);z-index:40;transition:transform .38s cubic-bezier(.34,1.25,.64,1)}
#side-dock-handle{position:absolute;right:0;top:50%;transform:translateY(-50%);width:24px;height:72px;display:flex;align-items:center;justify-content:center;background:rgba(35,38,51,.72);backdrop-filter:blur(16px) saturate(1.4);-webkit-backdrop-filter:blur(16px) saturate(1.4);border:1px solid rgba(255,255,255,.14);border-left:0;border-radius:0 12px 12px 0;box-shadow:0 4px 18px rgba(0,0,0,.45);z-index:2;pointer-events:none}
#side-dock-handle svg{width:10px;height:14px;color:rgba(255,255,255,.85);transition:transform .3s ease}
#side-dock.open #side-dock-handle svg{transform:rotate(180deg)}
#side-dock:hover #side-dock-handle{background:rgba(53,58,74,.85)}
#side-dock:hover #side-dock-handle svg{transform:translateX(1px)}
#side-dock.open:hover #side-dock-handle svg{transform:rotate(180deg) translateX(1px)}
#side-dock::after{content:'';position:absolute;left:100%;top:-12px;bottom:-12px;width:24px}
#side-dock.open{transform:translate(0,-50%)}
#side-dock-panel{width:284px;max-width:82vw;background:rgba(30,33,45,.82);backdrop-filter:blur(28px) saturate(1.4);-webkit-backdrop-filter:blur(28px) saturate(1.4);border:1px solid rgba(255,255,255,.14);border-radius:22px;padding:14px;box-shadow:0 24px 64px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.1);margin-left:8px}
.sd-head{display:flex;align-items:center;gap:10px;margin-bottom:10px}
.sd-logo{width:30px;height:30px;object-fit:contain;flex:none}
.sd-head-t{flex:1;min-width:0;line-height:1.25}
.sd-head-t b{display:block;font-size:15px}
.sd-head-t span{display:block;font-size:11.5px;color:var(--muted)}
#sd-search{width:100%;padding:9px 12px;border-radius:999px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.07);color:var(--text);font:inherit;font-size:13px;outline:none;margin-bottom:6px}
#sd-search:focus{border-color:rgba(53,132,228,.7);box-shadow:0 0 0 3px rgba(53,132,228,.22)}
#sd-search::placeholder{color:rgba(255,255,255,.4)}
#side-dock-items{display:flex;flex-direction:column;gap:2px}
.sd-item{background:transparent;border:0;padding:7px 8px;cursor:pointer;display:flex;align-items:center;gap:11px;width:100%;color:#fff;font:inherit;text-align:left;border-radius:12px}
.sd-item:hover{background:rgba(255,255,255,.08)}
.sd-item:hover .sd-ico img,.sd-item:hover .sd-ico .aero-ico{filter:drop-shadow(0 0 10px rgba(53,132,228,.55))}
.sd-ico{display:block;flex:none;transition:transform .12s ease-out;will-change:transform}
.sd-ico img{width:40px;height:40px;object-fit:contain;display:block;filter:drop-shadow(0 2px 4px rgba(0,0,0,.55))}
.sd-item .aero-ico{width:40px;height:40px;border-radius:10px}
.sd-meta{flex:1;min-width:0;line-height:1.3}
.sd-name{display:block;font-size:13.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sd-sub{display:block;font-size:11.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sd-item.sel{background:rgba(53,132,228,.35)}
.sd-item:focus-visible{outline:2px solid #3584e4}
.sd-foot{display:flex;justify-content:space-between;gap:8px;padding:10px 4px 2px;font-size:11px;color:rgba(255,255,255,.4)}"""
patch("css/styles.css", OLD_DOCK_CSS, NEW_DOCK_CSS)

# ---------- 4. renderSideDock: rows with name + type, count, search filter ----------
OLD_DOCK_JS = """function renderSideDock(){
  const dock=document.getElementById('side-dock-items'); if(!dock) return;
  const items=deskList('/home/anuj/Desktop');
  dock.innerHTML='<div class="sd-cap">Applications</div><div class="sd-cap-sep"></div>'+items.map(name=>{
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
      dock.querySelectorAll('.sd-ico').forEach(x=>{ const r=x.getBoundingClientRect(); const d=Math.abs((r.top+r.height/2)-e.clientY); const sc=1+0.28*Math.max(0,1-d/90); /* Repair 7: 1.55x covered the neighbours and the label — 1.28x max fits the item pitch */ x.style.transform='scale('+sc.toFixed(2)+')'; });
    });
  }
}"""
NEW_DOCK_JS = """function sdTypeLabel(name, isDir){
  if(isDir) return name==='Trash' ? 'Trash' : 'Folder';
  const ext=name.includes('.')?name.slice(name.lastIndexOf('.')).toLowerCase():'';
  return {'.pdf':'PDF document','.md':'Markdown','.txt':'Text file','.log':'Log file','.json':'JSON file'}[ext]||'File';
}
function renderSideDock(){
  const dock=document.getElementById('side-dock-items'); if(!dock) return;
  const items=deskList('/home/anuj/Desktop');
  const cnt=document.getElementById('sd-count'); if(cnt) cnt.textContent=items.length+' item'+(items.length===1?'':'s');
  dock.innerHTML=items.map(name=>{
    const p='/home/anuj/Desktop/'+name; const isDir=!!DESK.dirs[p];
    return '<button class="sd-item" data-path="'+esc(p)+'" data-name="'+esc(name.toLowerCase())+'" role="listitem" aria-label="'+esc(name)+'"><span class="sd-ico">'+deskIconHTML(name, isDir)+'</span><span class="sd-meta"><span class="sd-name">'+esc(name)+'</span><span class="sd-sub">'+esc(sdTypeLabel(name, isDir))+'</span></span></button>';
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
      dock.querySelectorAll('.sd-ico').forEach(x=>{ const r=x.getBoundingClientRect(); const d=Math.abs((r.top+r.height/2)-e.clientY); const sc=1+0.28*Math.max(0,1-d/90); /* Repair 7: 1.55x covered the neighbours and the label — 1.28x max fits the item pitch */ x.style.transform='scale('+sc.toFixed(2)+')'; });
    });
    const sq=document.getElementById('sd-search');
    if(sq) sq.addEventListener('input',()=>{
      const q=sq.value.trim().toLowerCase();
      dock.querySelectorAll('.sd-item').forEach(b=>{ b.style.display=(!q || b.dataset.name.includes(q))?'':'none'; });
    });
  }
}"""
patch("js/app.js", OLD_DOCK_JS, NEW_DOCK_JS)

print("polish_repair11d_max_dock: ok")
