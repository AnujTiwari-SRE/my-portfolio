#!/usr/bin/env python3
"""Repair 13 part 2: dock redesign — the new code's layout/styling, Ciago OS colours
and the existing PNG icons. Auto-hide (450ms), pin tab, first-load peek, spotlight,
46px tiles, chevron rows, accent selected bar. Repairs 11d-11h behaviours preserved.
Run from ~/workspace/ciago-os-portfolio.
"""
import sys

def rep(path, old, new, count=1):
    s = open(path).read()
    n = s.count(old)
    assert n == count, f"{path}: expected {count}x {old[:80]!r}, found {n}x"
    open(path, 'w').write(s.replace(old, new))
    print(f"OK {path}: {old[:60]!r}")

def rep_block(path, start_marker, end_marker, new_block):
    s = open(path).read()
    a = s.index(start_marker)
    b = s.index(end_marker) + len(end_marker)
    open(path, 'w').write(s[:a] + new_block + s[b:])
    print(f"OK {path}: replaced block {start_marker[:40]!r}..{end_marker[:40]!r}")

JS = 'js/app.js'
CSS = 'css/styles.css'
HTML = 'index.html'

# ---------- index.html: search wrapper (magnifier + / kbd), footer wording, tab button ----------
rep(HTML,
    '<div id="side-dock" aria-label="Desktop dock"><div id="side-dock-panel"><div class="sd-head"><img class="sd-logo" src="icons/ciago-os-logo.png" alt=""><div class="sd-head-t"><b>Desktop</b><span id="sd-count"></span></div></div><input id="sd-search" type="search" placeholder="Search desktop…" aria-label="Search desktop items"><div id="side-dock-items" role="list"></div><div class="sd-foot"><span>Single-click to open</span><span>Right-click for options</span></div></div><div id="side-dock-handle" aria-hidden="true"><svg viewBox="0 0 10 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 2l5 5-5 5"/></svg></div></div>',
    '<div id="side-dock" aria-label="Desktop dock"><div id="side-dock-panel"><div class="sd-head"><img class="sd-logo" src="icons/ciago-os-logo.png" alt=""><div class="sd-head-t"><b>Desktop</b><span id="sd-count"></span></div></div><div class="sd-search-wrap"><span class="sd-search-ico"><svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M6.5 0C2.921875 0 0 2.921875 0 6.5s2.921875 6.496094 6.5 6.496094c1.429688 0 2.753906-.464844 3.828125-1.253906l2.945313 2.945312c.957031.9375 2.363281-.5 1.40625-1.4375L11.75 10.320312C12.535156 9.246094 13 7.925781 13 6.5 13 2.921875 10.078125 0 6.5 0m0 2C8.996094 2 11 4.003906 11 6.5s-2.003906 4.496094-4.5 4.496094S2 8.996094 2 6.5 4.003906 2 6.5 2m0 0"/></svg></span><input id="sd-search" type="search" placeholder="Search desktop…" aria-label="Search desktop items"><kbd>/</kbd></div><div id="side-dock-items" role="list"></div><div class="sd-foot"><span>Click to open</span><span>Right-click for options</span></div></div><button id="side-dock-handle" aria-label="Keep sidebar open" aria-expanded="false"><svg viewBox="0 0 10 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 2l5 5-5 5"/></svg><span class="sd-tab-lbl c">Desktop</span><span class="sd-tab-lbl o">Pin open</span></button></div>')

# ---------- js/app.js: rows gain a chevron + stagger index + selected state ----------
rep(JS, "  dock.innerHTML=items.map(name=>{",
         "  dock.innerHTML=items.map((name,i)=>{")
rep(JS,
    "    return '<button class=\"sd-item\" data-path=\"'+esc(p)+'\" data-name=\"'+esc(name.toLowerCase())+'\" role=\"listitem\" aria-label=\"'+esc(name)+'\"><span class=\"sd-ico\">'+deskIconHTML(name, isDir)+'</span><span class=\"sd-meta\"><span class=\"sd-name\">'+esc(name)+'</span><span class=\"sd-sub\">'+esc(sdTypeLabel(name, isDir))+'</span></span></button>';",
    "    return '<button class=\"sd-item\" data-path=\"'+esc(p)+'\" data-name=\"'+esc(name.toLowerCase())+'\" role=\"listitem\" aria-label=\"'+esc(name)+'\" style=\"--i:'+i+'\"><span class=\"sd-ico\">'+deskIconHTML(name, isDir)+'</span><span class=\"sd-meta\"><span class=\"sd-name\">'+esc(name)+'</span><span class=\"sd-sub\">'+esc(sdTypeLabel(name, isDir))+'</span></span><svg class=\"sd-go\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"m9 5 7 7-7 7\"/></svg></button>';")
rep(JS,
    "    b.addEventListener('click',()=>{ openDesktopItem(path); });",
    "    b.addEventListener('click',()=>{ dock.querySelectorAll('.sd-item').forEach(x=>x.classList.remove('sel')); b.classList.add('sel'); openDesktopItem(path); });")

# ---------- js/app.js: replace the dock wiring with the auto-hide / pin / peek version ----------
OLD_WIRING = """  const sd=document.getElementById('side-dock');
  if(sd && !sd._wired){
    sd._wired=true;
    sd.addEventListener('mouseenter',()=>sd.classList.add('open'));
    sd.addEventListener('mouseleave',()=>{ sd.classList.remove('open'); dock.querySelectorAll('.sd-ico').forEach(x=>x.style.transform=''); });
    sd.addEventListener('click',e=>{ if(!e.target.closest('.sd-item')&&!e.target.closest('#sd-search')&&!e.target.closest('.sd-head')) sd.classList.toggle('open'); }); /* Repair 11h: clicking the search box (or header) must not toggle the dock shut — the user clicks the search to type, and the menu stays open while they do */
    dock.addEventListener('mousemove',e=>{
      dock.querySelectorAll('.sd-ico').forEach(x=>{ const r=x.getBoundingClientRect(); const d=Math.abs((r.top+r.height/2)-e.clientY); const sc=1+0.28*Math.max(0,1-d/90); /* Repair 7: 1.55x covered the neighbours and the label — 1.28x max fits the item pitch */ x.style.transform='scale('+sc.toFixed(2)+')'; });
    });
    const sq=document.getElementById('sd-search');
    if(sq) sq.addEventListener('input',()=>{
      const q=sq.value.trim().toLowerCase();
      dock.querySelectorAll('.sd-item').forEach(b=>{ b.style.display=(!q || b.dataset.name.includes(q))?'':'none'; });
    });
  }"""
NEW_WIRING = """  const sd=document.getElementById('side-dock');
  if(sd && !sd._wired){
    sd._wired=true;
    /* Repair 13: the new dock auto-hides — it opens on hover/focus, closes 450ms
       after the pointer leaves, and the tab pins it open. The pin, the search
       focus, an open icon menu and an active rename all count as "busy", so the
       dock never closes under the user's hands (Repairs 11f-11h). */
    let dockPinned=false, dockCloseT=null;
    const dockBusy=()=>dockPinned || document.activeElement===document.getElementById('sd-search') || (iconMenuEl() && iconMenuEl().classList.contains('open')) || !!document.querySelector('.dicon-rename');
    const dockSetOpen=open=>{
      const was=sd.classList.contains('open');
      sd.classList.toggle('open', open);
      const tab=document.getElementById('side-dock-handle'); if(tab) tab.setAttribute('aria-expanded', open?'true':'false');
      if(!open) dock.querySelectorAll('.sd-ico').forEach(x=>x.style.transform='');
      if(open && !was){ const list=document.getElementById('side-dock-items'); if(list){ list.classList.add('enter'); setTimeout(()=>list.classList.remove('enter'), 900); } }
    };
    const dockOpenNow=()=>{ clearTimeout(dockCloseT); dockSetOpen(true); };
    const dockScheduleClose=()=>{ clearTimeout(dockCloseT); dockCloseT=setTimeout(()=>{ if(!dockBusy() && !sd.matches(':hover')) dockSetOpen(false); }, 450); };
    sd._dockOpenNow=dockOpenNow; sd._dockScheduleClose=dockScheduleClose;
    sd.addEventListener('pointerenter', dockOpenNow);
    sd.addEventListener('pointerleave', dockScheduleClose);
    sd.addEventListener('focusin', dockOpenNow);
    sd.addEventListener('focusout', ()=>{ if(!sd.matches(':hover')) dockScheduleClose(); });
    sd.addEventListener('click',e=>{ if(!e.target.closest('.sd-item')&&!e.target.closest('#sd-search')&&!e.target.closest('.sd-head')&&!e.target.closest('#side-dock-handle')) dockSetOpen(!sd.classList.contains('open')); }); /* Repair 11h: clicking the search box (or header) must not toggle the dock shut — the user clicks the search to type, and the menu stays open while they do; the tab has its own pin action (Repair 13) */
    const tab=document.getElementById('side-dock-handle');
    if(tab) tab.addEventListener('click',e=>{ e.stopPropagation(); dockPinned=!dockPinned; sd.classList.toggle('pinned', dockPinned); tab.setAttribute('aria-label', dockPinned?'Unpin sidebar':'Keep sidebar open'); const lbl=tab.querySelector('.sd-tab-lbl.o'); if(lbl) lbl.textContent=dockPinned?'Unpin':'Pin open'; if(dockPinned) dockOpenNow(); else if(!sd.matches(':hover')) dockScheduleClose(); });
    const panel=document.getElementById('side-dock-panel');
    if(panel) panel.addEventListener('pointermove',e=>{ const r=panel.getBoundingClientRect(); panel.style.setProperty('--mx',(e.clientX-r.left)+'px'); panel.style.setProperty('--my',(e.clientY-r.top)+'px'); }); /* cursor spotlight (Repair 13) */
    dock.addEventListener('mousemove',e=>{
      dock.querySelectorAll('.sd-ico').forEach(x=>{ const r=x.getBoundingClientRect(); const d=Math.abs((r.top+r.height/2)-e.clientY); const sc=1+0.28*Math.max(0,1-d/90); /* Repair 7: 1.55x covered the neighbours and the label — 1.28x max fits the item pitch */ x.style.transform='scale('+sc.toFixed(2)+')'; });
    });
    const sq=document.getElementById('sd-search');
    if(sq){ sq.addEventListener('input',()=>{
      const q=sq.value.trim().toLowerCase();
      dock.querySelectorAll('.sd-item').forEach(b=>{ b.style.display=(!q || b.dataset.name.includes(q))?'':'none'; });
    }); sq.addEventListener('blur',()=>{ if(!sd.matches(':hover')) dockScheduleClose(); }); }
    /* first-load peek: show the dock briefly so the user sees it exists */
    setTimeout(()=>{ if(!sd.matches(':hover')){ dockOpenNow(); setTimeout(dockScheduleClose, 2200); } }, 700);
  }"""
rep(JS, OLD_WIRING, NEW_WIRING)

# ---------- js/app.js: '/' focuses the dock search, Escape in the search clears it ----------
rep(JS,
    "document.addEventListener('keydown', e=>{ if(e.key==='Escape'){ hideIconMenu(); hideCtxMenu(); } });",
    """document.addEventListener('keydown', e=>{ if(e.key==='Escape'){ hideIconMenu(); hideCtxMenu(); } });
/* Repair 13: '/' opens the dock and focuses its search (the kbd hint next to it);
   Escape while the search is focused clears it instead of closing anything. */
document.addEventListener('keydown', e=>{
  const sq=document.getElementById('sd-search');
  if(e.key==='Escape' && sq && document.activeElement===sq){ sq.value=''; sq.dispatchEvent(new Event('input')); sq.blur(); return; }
  if(e.target && (e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA')) return;
  if(e.key==='/'){ e.preventDefault(); const sd=document.getElementById('side-dock'); if(sd){ if(sd._dockOpenNow) sd._dockOpenNow(); else sd.classList.add('open'); } if(sq) sq.focus(); }
});""")

# ---------- css/styles.css: replace the whole dock block (lines ~859-890) ----------
NEW_CSS = """#side-dock{position:fixed;left:0;top:50%;transform:translate(calc(-100% - 8px),-50%);z-index:40;transition:transform .55s cubic-bezier(.22,1,.36,1)}
#side-dock.open{transform:translate(0,-50%)}
#side-dock::after{content:'';position:absolute;left:100%;top:-12px;bottom:-12px;width:24px}
#side-dock-panel{position:relative;width:332px;max-width:82vw;max-height:calc(100vh - 32px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px));background:rgba(35,38,51,.78);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);border:1px solid rgba(255,255,255,.14);border-radius:30px;padding:18px 14px 14px;box-shadow:0 30px 70px -20px rgba(0,0,0,.7),0 0 0 1px rgba(255,255,255,.09),inset 0 1px 0 rgba(255,255,255,.1);margin-left:8px;display:flex;flex-direction:column;gap:14px;overflow:hidden}
#side-dock-panel::before{content:'';position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:radial-gradient(260px circle at var(--mx,50%) var(--my,0%),rgba(34,211,238,.15),transparent 70%),radial-gradient(120% 40% at 0% 0%,rgba(34,211,238,.14),transparent 60%),radial-gradient(90% 35% at 100% 100%,rgba(103,194,240,.12),transparent 60%)}
#side-dock-panel::after{content:'';position:absolute;inset:0;border-radius:inherit;padding:1px;pointer-events:none;background:linear-gradient(150deg,rgba(255,255,255,.38),rgba(255,255,255,.04) 38%,rgba(34,211,238,0) 60%,rgba(34,211,238,.45));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)}
.sd-head{display:flex;align-items:center;gap:12px;padding:0 6px}
.sd-logo{width:38px;height:38px;object-fit:contain;flex:none}
.sd-head-t{flex:1;min-width:0;line-height:1.25}
.sd-head-t b{display:block;font-size:16px;font-weight:600}
.sd-head-t span{display:block;font-size:12px;color:var(--muted);margin-top:2px}
.sd-search-wrap{position:relative}
.sd-search-ico{position:absolute;left:14px;top:50%;width:16px;height:16px;transform:translateY(-50%);color:rgba(255,255,255,.4);pointer-events:none;display:flex}
.sd-search-ico svg{width:16px;height:16px}
#sd-search{width:100%;height:42px;border:0;border-radius:14px;padding:0 44px 0 40px;color:var(--text);font:inherit;font-size:13.5px;background:rgba(255,255,255,.055);box-shadow:inset 0 0 0 1px rgba(255,255,255,.09);outline:none;transition:box-shadow .2s,background .2s}
#sd-search:focus{background:rgba(255,255,255,.08);box-shadow:inset 0 0 0 1px rgba(34,211,238,.65),0 0 0 4px rgba(34,211,238,.14)}
#sd-search::placeholder{color:rgba(255,255,255,.4)}
.sd-search-wrap kbd{position:absolute;right:12px;top:50%;transform:translateY(-50%);font-size:11px;font-weight:500;color:rgba(255,255,255,.4);padding:2px 7px;border-radius:7px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.09);font-family:inherit}
.sd-search-wrap input:focus~kbd{opacity:0}
#side-dock-items{display:flex;flex-direction:column;gap:4px;overflow-y:auto;min-height:0;position:relative;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.18) transparent}
.sd-item{position:relative;background:transparent;border:0;padding:9px 12px 9px 10px;cursor:pointer;display:flex;align-items:center;gap:14px;width:100%;color:#fff;font:inherit;text-align:left;border-radius:16px;outline:none;transition:background .18s,transform .18s cubic-bezier(.22,1,.36,1)}
.sd-item:hover{background:rgba(255,255,255,.06)}
.sd-item:active{transform:scale(.985)}
.sd-item.sel{background:linear-gradient(90deg,rgba(34,211,238,.16),rgba(34,211,238,.02));box-shadow:inset 0 0 0 1px rgba(34,211,238,.22)}
.sd-item.sel::before{content:'';position:absolute;left:-14px;top:22%;bottom:22%;width:4px;border-radius:0 4px 4px 0;background:var(--accent);box-shadow:0 0 14px 2px rgba(34,211,238,.8)}
.sd-item:focus-visible{box-shadow:inset 0 0 0 2px var(--green2)}
.sd-ico{display:block;flex:none;transition:transform .12s ease-out;will-change:transform}
.sd-ico img{width:46px;height:46px;object-fit:contain;display:block;filter:drop-shadow(0 2px 4px rgba(0,0,0,.55))}
.sd-item .aero-ico{width:46px;height:46px;border-radius:12px}
.sd-item:hover .sd-ico img,.sd-item:hover .sd-ico .aero-ico{filter:drop-shadow(0 0 10px rgba(34,211,238,.55))}
.sd-meta{flex:1;min-width:0;line-height:1.3}
.sd-name{display:block;font-size:14.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sd-sub{display:block;font-size:12px;color:var(--muted);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sd-go{flex:none;width:18px;height:18px;color:rgba(255,255,255,.4);opacity:0;transform:translateX(-6px);transition:.2s cubic-bezier(.22,1,.36,1)}
.sd-item:hover .sd-go,.sd-item.sel .sd-go{opacity:1;transform:none}
#side-dock-items.enter .sd-item{animation:sd-in .55s cubic-bezier(.22,1,.36,1) both;animation-delay:calc(var(--i,0)*50ms + 90ms)}
@keyframes sd-in{from{opacity:0;transform:translateX(-18px)}}
.sd-foot{display:flex;justify-content:space-between;gap:8px;padding:10px 6px 0;border-top:1px solid rgba(255,255,255,.09);font-size:11.5px;color:rgba(255,255,255,.4)}
#side-dock-handle{position:absolute;left:calc(100% + 8px);top:50%;transform:translateY(-50%);width:32px;height:132px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;border:0;cursor:pointer;color:rgba(255,255,255,.75);background:rgba(35,38,51,.78);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);border:1px solid rgba(255,255,255,.14);border-radius:14px;box-shadow:0 10px 24px -8px rgba(0,0,0,.7);font:inherit;transition:background .2s,color .2s,box-shadow .4s;z-index:2}
#side-dock-handle:hover{color:#fff;background:rgba(34,211,238,.24)}
#side-dock-handle svg{width:10px;height:14px;transition:transform .5s cubic-bezier(.22,1,.36,1)}
#side-dock.open #side-dock-handle svg{transform:rotate(180deg)}
#side-dock-handle:focus-visible{outline:2px solid var(--green2);outline-offset:2px}
.sd-tab-lbl{writing-mode:vertical-rl;font-size:11.5px;font-weight:500;letter-spacing:.14em;white-space:nowrap}
.sd-tab-lbl.o{display:none}
#side-dock.open .sd-tab-lbl.c{display:none}
#side-dock.open .sd-tab-lbl.o{display:block}
#side-dock.pinned #side-dock-handle{color:var(--accent)}
@keyframes sd-breathe{50%{box-shadow:0 0 0 1px rgba(34,211,238,.75),0 0 30px 2px rgba(34,211,238,.75)}}
@keyframes sd-nudge{50%{translate:4px 0}}
#side-dock:not(.open) #side-dock-handle{animation:sd-breathe 2.8s ease-in-out infinite;color:#fff}
#side-dock:not(.open) #side-dock-handle svg{animation:sd-nudge 1.8s cubic-bezier(.22,1,.36,1) infinite}
#side-dock.menu-open #side-dock-handle{opacity:0;pointer-events:none} /* Repair 11g: hide only the handle (the arrow + its pill) while the icon menu is open — the dock panel and its search box stay visible so the user can type while the menu is open; hideIconMenu removes the class */
@media (prefers-reduced-motion:reduce){#side-dock:not(.open) #side-dock-handle,#side-dock:not(.open) #side-dock-handle svg{animation:none!important}}"""
rep_block(CSS,
    "#side-dock{position:fixed;left:0;top:50%;transform:translate(calc(-100% + 24px),-50%);z-index:40;transition:transform .38s cubic-bezier(.34,1.25,.64,1)}",
    ".sd-foot{display:flex;justify-content:space-between;gap:8px;padding:10px 4px 2px;font-size:11px;color:rgba(255,255,255,.4)}",
    NEW_CSS)

print("dock patch done")
