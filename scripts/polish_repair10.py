#!/usr/bin/env python3
"""Repair 10: tearing + maximize lag + Copilot as a taskbar app + centered icons
(user 2026-12-03 23:36 IST, with a taskbar screenshot).

1. TEARING: the genie strips / wobble tiles are separate compositor layers,
   and their transforms are rounded (toFixed(1)/toFixed(3)), so adjacent
   layers can sit a fraction of a pixel apart — a hairline seam where the
   wallpaper shows through, i.e. visible tearing, worst on the phone.
   Fix: each strip/tile is 2px larger than its logical slice (1px overhang
   on every side), with the inner clip shifted back so the content stays
   aligned. Adjacent layers now overlap instead of gapping. The transform
   math is unchanged (it still uses the logical slice size).
2. MAXIMIZE LAG: toggleMaxSpring rotated the window (-0.5deg -> 0.3deg)
   during the FLIP. A rotated layer is no longer axis-aligned, so the
   browser re-rasterizes the whole (large, blurred) window every frame —
   on the phone, where the window is full-screen, that is the lag.
   Fix: no rotation, will-change:transform so the layer is promoted once
   and the animation is compositor-only, 300ms instead of 380ms, and a
   non-overshooting ease (the 1.35 overshoot forced rasterizing larger
   than the final size).
3. TASKBAR: the Copilot pill button is removed; Copilot becomes a normal
   app (ChatGPT icon) in the taskbar dock, in the app grid and in Start's
   Pinned Apps, opened via route('copilot'). The app icons are truly
   centered: the taskbar becomes a 3-column grid (1fr / auto / 1fr), so
   the center column sits on the taskbar's real center instead of the
   middle of whatever space the wide left cluster (logo + search +
   Copilot pill) left over.
"""
import sys

def patch(path, old, new, count=1):
    s = open(path).read()
    assert s.count(old) == count, f"{path}: anchor not unique/found ({s.count(old)}): {old[:90]!r}"
    open(path, "w").write(s.replace(old, new, 1))
    print(f"  patched {path}: {old[:60]!r}...")

# ---------- 1. tearing: genie strips overlap by 2px ----------
patch("js/app.js",
  "    s.style.height = stripH + 'px';\n    s.style.left = r.left + 'px';\n    s.style.top = (r.top + i * stripH) + 'px';",
  "    s.style.height = (stripH + 2) + 'px'; /* Repair 10: 1px overhang each side — adjacent strips overlap instead of gapping (tearing) */\n    s.style.left = r.left + 'px';\n    s.style.top = (r.top + i * stripH - 1) + 'px';")
patch("js/app.js",
  "    clip.style.marginTop = (-i * stripH) + 'px';",
  "    clip.style.marginTop = (-i * stripH + 1) + 'px';")

# ---------- 1b. tearing: wobble tiles overlap by 2px ----------
patch("js/app.js",
  "    t.style.width = tw + 'px';\n    t.style.height = th + 'px';\n    t.style.left = (r.left + gx * tw) + 'px';\n    t.style.top = (r.top + gy * th) + 'px';",
  "    t.style.width = (tw + 2) + 'px'; /* Repair 10: 1px overhang each side, same tearing fix as the genie strips */\n    t.style.height = (th + 2) + 'px';\n    t.style.left = (r.left + gx * tw - 1) + 'px';\n    t.style.top = (r.top + gy * th - 1) + 'px';")
patch("js/app.js",
  "    clip.style.marginLeft = (-gx * tw) + 'px';\n    clip.style.marginTop = (-gy * th) + 'px';",
  "    clip.style.marginLeft = (-gx * tw + 1) + 'px';\n    clip.style.marginTop = (-gy * th + 1) + 'px';")

# ---------- 2. maximize: no rotation, will-change, 300ms, no overshoot ----------
patch("js/app.js",
  "/* Maximize / unmaximize: FLIP with a spring ease + a slight wobble. */",
  "/* Maximize / unmaximize: FLIP. Repair 10: no rotation (a rotated layer\n   is re-rasterized every frame — the maximize lag on the phone), the\n   window is promoted to its own layer once, 300ms, no overshoot. */")
patch("js/app.js",
  "  const dx=r0.left-r1.left, dy=r0.top-r1.top, sx=r0.width/r1.width, sy=r0.height/r1.height;\n  el.style.transformOrigin='top left';\n  const from='translate('+dx.toFixed(1)+'px,'+dy.toFixed(1)+'px) scale('+sx.toFixed(3)+','+sy.toFixed(3)+') rotate(-0.5deg)';\n  const mid='translate('+(dx*0.55).toFixed(1)+'px,'+(dy*0.55).toFixed(1)+'px) scale('+((sx+(1-sx)*0.45)).toFixed(3)+','+((sy+(1-sy)*0.45)).toFixed(3)+') rotate(0.3deg)';\n  const anim=el.animate([{transform:from,offset:0},{transform:mid,offset:0.45},{transform:'none',offset:1}],{duration:380,easing:'cubic-bezier(0.34,1.35,0.64,1)',fill:'backwards'});\n  el._maxAnim=anim;\n  const done=()=>{ el.style.transform=''; el.style.transformOrigin=''; el._maxAnim=null; };",
  "  const dx=r0.left-r1.left, dy=r0.top-r1.top, sx=r0.width/r1.width, sy=r0.height/r1.height;\n  el.style.transformOrigin='top left';\n  el.style.willChange='transform';\n  const from='translate('+dx.toFixed(1)+'px,'+dy.toFixed(1)+'px) scale('+sx.toFixed(3)+','+sy.toFixed(3)+')';\n  const mid='translate('+(dx*0.55).toFixed(1)+'px,'+(dy*0.55).toFixed(1)+'px) scale('+((sx+(1-sx)*0.45)).toFixed(3)+','+((sy+(1-sy)*0.45)).toFixed(3)+')';\n  const anim=el.animate([{transform:from,offset:0},{transform:mid,offset:0.45},{transform:'none',offset:1}],{duration:300,easing:'cubic-bezier(0.22,1,0.36,1)',fill:'backwards'});\n  el._maxAnim=anim;\n  const done=()=>{ el.style.transform=''; el.style.transformOrigin=''; el.style.willChange=''; el._maxAnim=null; };")

# ---------- 3a. taskbar HTML: left cluster, no Copilot button ----------
patch("index.html",
  """  <footer id="taskbar">
    <button id="task-start" title="Start — applications"><img src="icons/ciago-os-logo.png" alt="Ciago OS"></button>
    <button id="task-search" title="Search (Ctrl+K)"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" style="width:15px;height:15px;flex-shrink:0"><circle cx="11" cy="11" r="7"/><line x1="16.5" y1="16.5" x2="21" y2="21"/></svg><span class="task-search-txt">Search apps, files, commands…</span></button>
    <button id="task-overview" class="task-ov-btn" title="Overview — switch windows"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/></svg></button>
    <button id="task-copilot" title="Copilot — AI help about this portfolio"><svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style="width:14px;height:14px;flex-shrink:0"><path d="M12 2l1.9 6.1L20 10l-6.1 1.9L12 18l-1.9-6.1L4 10l6.1-1.9z"/></svg><span class="task-search-txt">Copilot</span></button>
    <span id="taskbar-apps" aria-label="Applications"></span>""",
  """  <footer id="taskbar">
    <span id="taskbar-left">
      <button id="task-start" title="Start — applications"><img src="icons/ciago-os-logo.png" alt="Ciago OS"></button>
      <button id="task-search" title="Search (Ctrl+K)"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" style="width:15px;height:15px;flex-shrink:0"><circle cx="11" cy="11" r="7"/><line x1="16.5" y1="16.5" x2="21" y2="21"/></svg><span class="task-search-txt">Search apps, files, commands…</span></button>
      <button id="task-overview" class="task-ov-btn" title="Overview — switch windows"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/></svg></button>
    </span>
    <span id="taskbar-apps" aria-label="Applications"></span>""")

# ---------- 3b. taskbar CSS: 3-column grid, truly centered apps ----------
patch("css/styles.css",
  "#taskbar{display:flex;height:60px;background:var(--aero-taskbar,#1a2430);background:color-mix(in srgb,var(--aero-taskbar,#1a2430) 88%,transparent);border-top:1px solid rgba(255,255,255,.12);align-items:center;gap:10px;padding:0 12px;z-index:60;backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);box-shadow:0 -8px 32px rgba(0,0,0,.35)}",
  "#taskbar{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,auto) minmax(0,1fr);height:60px;background:var(--aero-taskbar,#1a2430);background:color-mix(in srgb,var(--aero-taskbar,#1a2430) 88%,transparent);border-top:1px solid rgba(255,255,255,.12);align-items:center;padding:0 12px;z-index:60;backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);box-shadow:0 -8px 32px rgba(0,0,0,.35)}\n#taskbar-left{display:flex;align-items:center;gap:10px;justify-self:start;min-width:0}")
patch("css/styles.css",
  "#taskbar-apps{display:flex;gap:4px;align-items:center;justify-content:center;flex:1;min-width:0;overflow-x:auto;scrollbar-width:none}",
  "#taskbar-apps{display:flex;gap:4px;align-items:center;justify-content:center;justify-self:center;min-width:0;max-width:100%;overflow-x:auto;scrollbar-width:none}")
patch("css/styles.css",
  "#task-copilot{display:flex;align-items:center;gap:6px;background:rgba(34,211,238,.12);border:1px solid rgba(34,211,238,.3);border-radius:999px;color:#a5f3fc;padding:8px 14px;font-size:13.5px;cursor:pointer;flex-shrink:0}\n#task-copilot:hover{background:rgba(34,211,238,.2)}\n",
  "")
patch("css/styles.css",
  "#taskbar-right{display:flex;align-items:center;gap:10px;margin-left:auto;flex-shrink:0}",
  "#taskbar-right{display:flex;align-items:center;gap:10px;justify-self:end;flex-shrink:0}")
patch("css/styles.css",
  "#task-search .task-search-txt{display:none}#task-copilot .task-search-txt{display:none}",
  "#task-search .task-search-txt{display:none}")

# ---------- 3c. Copilot as a real app ----------
patch("js/app.js",
  "const DOCK_ICONS={home:'files',terminal:'terminal',calc:'calc',notes:'notes',calendar:'calendar',monitor:'monitor',music:'music',contact:'avatar'};",
  "const DOCK_ICONS={home:'files',terminal:'terminal',calc:'calc',notes:'notes',calendar:'calendar',monitor:'monitor',music:'music',contact:'avatar',copilot:'copilot'};")
patch("js/app.js",
  "  const items=[['Home','home'],['Terminal','terminal'],['Calculator','calc'],['Notes','notes'],['Calendar','calendar'],['Monitor','monitor'],['Music','music'],['Contact','contact']];",
  "  const items=[['Home','home'],['Terminal','terminal'],['Calculator','calc'],['Notes','notes'],['Calendar','calendar'],['Monitor','monitor'],['Music','music'],['Contact','contact'],['Copilot','copilot']];")
patch("js/app.js",
  "const AG_APPS=[['Terminal','terminal','terminal'],['Files','files','files'],['Projects','projects','projects'],['Scheduler Playground','scheduler','scheduler'],['Open Source','opensource','opensource'],['Calculator','calc','calc'],['Notes','notes','notes'],['Calendar','calendar','calendar'],['System Monitor','monitor','monitor'],['File Search','search','search'],['Music Player','music','music'],['Resume','resume','doc'],['About','about','about'],['Contact','contact','avatar'],['Settings','settings','settings']];",
  "const AG_APPS=[['Terminal','terminal','terminal'],['Files','files','files'],['Projects','projects','projects'],['Scheduler Playground','scheduler','scheduler'],['Open Source','opensource','opensource'],['Calculator','calc','calc'],['Notes','notes','notes'],['Calendar','calendar','calendar'],['System Monitor','monitor','monitor'],['File Search','search','search'],['Music Player','music','music'],['Resume','resume','doc'],['About','about','about'],['Contact','contact','avatar'],['Settings','settings','settings'],['Copilot','copilot','copilot']];")
patch("js/app.js",
  "const AG_PINNED=['terminal','files','projects','calc','notes','calendar','monitor','music'];",
  "const AG_PINNED=['terminal','files','projects','calc','notes','calendar','monitor','music','copilot'];")
patch("js/app.js",
  "  if(id==='music') return openMusic();",
  "  if(id==='music') return openMusic();\n  if(id==='copilot'){ hideCcPanel(); return toggleCopilot(); }")
patch("js/app.js",
  "  [['Calculator','calc'],['Notes','notes'],['Calendar','calendar'],['System Monitor','monitor'],['File Search','search'],['Music Player','music'],['Action Center','control'],['Overview','overview'],['Settings','settings'],['Scheduler Playground','scheduler']]",
  "  [['Calculator','calc'],['Notes','notes'],['Calendar','calendar'],['System Monitor','monitor'],['File Search','search'],['Music Player','music'],['Copilot','copilot'],['Action Center','control'],['Overview','overview'],['Settings','settings'],['Scheduler Playground','scheduler']]")

# ---------- 3d. remove the old Copilot button wiring; the dock item now opens it ----------
patch("js/app.js",
  "  const cp=$('#task-copilot'); if(cp) cp.onclick=e=>{ e.stopPropagation(); hideCcPanel(); toggleCopilot(); };\n",
  "")
patch("js/app.js",
  "document.addEventListener('click', e=>{ const cp=document.getElementById('copilot-popover'); if(cp && cp.style.display==='flex' && !cp.contains(e.target) && !e.target.closest('#task-copilot')) cp.style.display='none'; });",
  "document.addEventListener('click', e=>{ const cp=document.getElementById('copilot-popover'); if(cp && cp.style.display==='flex' && !cp.contains(e.target) && !e.target.closest('[data-open=\"copilot\"]')) cp.style.display='none'; });")

print("polish_repair10: ok")
