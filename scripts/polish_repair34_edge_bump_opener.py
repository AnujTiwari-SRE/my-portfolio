#!/usr/bin/env python3
"""Repair 34 (2026-12-04): replace the side-dock opener with the demo's
"liquid edge bump", in OUR colours, hiding when the dock is open.

SOURCE: the user-supplied demo ~/workspace/user/files/Ciago_OS___Sidebar_Dock.html.
Only the opener is copied: the SVG #edge (translucent fill, gradient line,
chevron), the invisible hit area #hit, and the spring-physics JS
(draw/tick/kick, REST/HOVER/ARM, the bump following the pointer Y while
dragging, drag-to-open). Nothing else from the demo is copied (not the dock
panel, icons, toast, close button, or label).

OUR COLOURS (standing rule — layout from the demo, our style):
- Glass fill: rgba(35,38,51,.78) (our dark glass #232633), NOT the demo's
  rgba(12,9,26,.85).
- Gradient line: our cyan #22d3ee -> violet #8b5cf6 (two stops), NOT the
  demo's #00e5ff->#b46bff->#00e5ff.
- Chevron stroke: #22d3ee (our cyan), NOT #00e5ff.
- The demo's purple-pink page background is NEVER copied.

BEHAVIOUR:
- The bump sits on the LEFT edge of the screen, vertically centred, and
  follows the pointer Y while dragging (spring physics from the demo).
- Hover grows it (REST 28 -> HOVER 38) and opens the dock (the bump's hit
  area sits above the dock's hover strip, so hover-to-open is wired through
  the bump); dragging it right (or tapping/clicking) also opens the dock.
- When the side dock is OPEN, the bump HIDES (opacity 0) and its hit area
  is disabled (pointer-events none) — wired to our dock's open state
  (#side-dock.open), via the sibling selectors `#side-dock.open ~ #sd-edge`
  and `#side-dock.open ~ #sd-edge-hit`, and via edgeHide() in dockSetOpen
  (so the spring target is 0 while open, from every close path).
- The old opener (Repair 30's curved-bar handle button #side-dock-handle
  and its SVG, CSS, and JS) is REMOVED.
- PIN AFFORDANCE: the old handle's click toggled the pin. Since the bump
  hides when open, the pin toggle moved into the dock panel header (a small
  pin button next to the "Desktop" title in .sd-head), wired to the existing
  dockPinned logic. No other new UI is added.
- The dock's open/close logic is unchanged (hover to open, auto-close 450ms
  after pointer leaves unless pinned, Escape closes, click-outside closes).
- Coarse pointers: the bump stays visible and tappable (tap opens the dock);
  the hover-grow is a no-op on touch, and the dock's existing coarse-pointer
  handling (no magnification/spotlight) is unchanged.
- Reduced motion: the spring loop is skipped and the bump is drawn once at
  rest (edgeReduced).

Run: python3 scripts/polish_repair34_edge_bump_opener.py
Then: node --check js/app.js && node --check scripts/kv-worker.js &&
      node --check tests/test.js && node --test tests/test.js
      (and the same with ~/workspace/tools/node20/bin/node)
"""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
Q = chr(39)


def replace(path, old, new, count=1):
    p = ROOT / path
    s = p.read_text()
    n = s.count(old)
    assert n == count, f"{path}: expected {count} occurrence(s) of {old[:80]!r}..., found {n}"
    p.write_text(s.replace(old, new))


# ---------------------------------------------------------------- index.html
# (1) Pin button in the panel header (next to the "Desktop" title).
replace('index.html',
    '<div class="sd-head"><img class="sd-logo" src="icons/ciago-os-logo.png" alt=""><div class="sd-head-t"><b>Desktop</b><span id="sd-count"></span></div></div>',
    '<div class="sd-head"><img class="sd-logo" src="icons/ciago-os-logo.png" alt=""><div class="sd-head-t"><b>Desktop</b><span id="sd-count"></span></div><button id="sd-pin" class="sd-pin" aria-label="Keep sidebar open" aria-pressed="false" title="Keep sidebar open"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 9V4h1c.55 0 1-.45 1-1s-.45-1-1-1H7c-.55 0-1 .45-1 1s.45 1 1 1h1v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3z" fill="currentColor"/></svg></button></div>')

# (2) Remove the Repair 30 curved-bar handle button; add the bump SVG +
# hit area as siblings right after #side-dock (so the sibling selectors
# `#side-dock.open ~ #sd-edge` / `~ #sd-edge-hit` can hide them).
old_handle = (
    '<button id="side-dock-handle" aria-label="Keep sidebar open" aria-expanded="false">'
    '<svg viewBox="0 0 36 132" aria-hidden="true">'
    '<defs><linearGradient id="sdHandleGrad" x1="0" y1="0" x2="0" y2="1">'
    '<stop offset="0" stop-color="#22d3ee"/><stop offset="1" stop-color="#8b5cf6"/>'
    '</linearGradient></defs>'
    '<path d="M24 8 Q34 66 24 124" fill="none" stroke="url(#sdHandleGrad)" '
    'stroke-width="4.5" stroke-linecap="round"/>'
    '<path d="M7 59 L15 66 L7 73" fill="none" stroke="currentColor" '
    'stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>\n'
    '    <aside id="widgets-panel"'
)
new_bump = (
    '</div>\n'
    '    <svg id="sd-edge" aria-hidden="true">'
    '<defs><linearGradient id="sdEdgeGrad" x1="0" y1="0" x2="0" y2="1">'
    '<stop offset="0" stop-color="#22d3ee"/><stop offset="1" stop-color="#8b5cf6"/>'
    '</linearGradient></defs>'
    '<path id="sd-edge-fill" fill="rgba(35,38,51,.78)"/>'
    '<path id="sd-edge-line" fill="none" stroke="url(#sdEdgeGrad)" stroke-width="2" stroke-linecap="round"/>'
    '<path id="sd-edge-cv" fill="none" stroke="#22d3ee" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" d="M-3.5 -8L4.5 0L-3.5 8"/>'
    '</svg>\n'
    '    <div id="sd-edge-hit" role="button" tabindex="0" aria-label="Open dock"></div>\n'
    '    <aside id="widgets-panel"'
)
replace('index.html', old_handle, new_bump)

# ---------------------------------------------------------------- css
# Remove the whole Repair 30 handle rule block (lines ~909-921) and replace
# it with the bump styles + the pin button styles.
old_handle_css = (
    '#side-dock-handle{position:absolute;left:calc(100% + 8px);top:50%;transform:translateY(-50%);width:36px;height:132px;display:flex;align-items:center;justify-content:center;border:0;padding:0;cursor:pointer;color:#22d3ee;background:transparent;box-shadow:none;font:inherit;transition:color .2s;z-index:2}\n'
    '#side-dock-handle:hover{color:#fff}\n'
    '#side-dock-handle:hover svg{filter:drop-shadow(0 0 6px rgba(34,211,238,.9))}\n'
    '#side-dock-handle svg{width:36px;height:132px;transition:transform .5s cubic-bezier(.22,1,.36,1)}\n'
    '#side-dock.open #side-dock-handle svg{transform:rotate(180deg)}\n'
    '#side-dock-handle:focus-visible{outline:2px solid var(--green2);outline-offset:2px}\n'
    '#side-dock.pinned #side-dock-handle{color:var(--accent)}\n'
    '@keyframes sd-breathe{50%{filter:drop-shadow(0 0 8px rgba(34,211,238,.75)) drop-shadow(0 0 20px rgba(139,92,246,.4))}}\n'
    '@keyframes sd-nudge{50%{translate:4px 0}}\n'
    '#side-dock:not(.open) #side-dock-handle{animation:sd-breathe 2.8s ease-in-out infinite;color:#22d3ee}\n'
    '#side-dock:not(.open) #side-dock-handle svg{animation:sd-nudge 1.8s cubic-bezier(.22,1,.36,1) infinite}\n'
    '#side-dock.menu-open #side-dock-handle{opacity:0;pointer-events:none} /* Repair 11g: hide only the handle (the arrow + its pill) while the icon menu is open — the dock panel and its search box stay visible so the user can type while the menu is open; hideIconMenu removes the class */\n'
    '@media (prefers-reduced-motion:reduce){#side-dock:not(.open) #side-dock-handle,#side-dock:not(.open) #side-dock-handle svg{animation:none!important}}\n'
)
new_bump_css = (
    '/* Repair 34 — liquid edge bump opener (from the user' + Q + 's Sidebar Dock demo, in our colours). The bump is a spring-physics shape on the left edge; it hides when the dock is open. */\n'
    '#sd-edge{position:fixed;left:0;top:0;width:160px;height:100%;pointer-events:none;overflow:visible;z-index:39;filter:drop-shadow(0 0 8px rgba(34,211,238,.3));transition:opacity .3s}\n'
    '#side-dock.open ~ #sd-edge{opacity:0}\n'
    '#sd-edge-hit{position:fixed;left:0;top:0;width:46px;height:210px;z-index:41;cursor:grab;touch-action:none}\n'
    '#sd-edge-hit:active{cursor:grabbing}\n'
    '#side-dock.open ~ #sd-edge-hit{pointer-events:none}\n'
    '#sd-edge-hit:focus-visible{outline:2px solid var(--green2);outline-offset:2px}\n'
    '/* Repair 34 — pin toggle in the panel header (the old handle' + Q + 's pin moved here, so it is reachable while the dock is open). */\n'
    '.sd-pin{flex:none;width:28px;height:28px;display:grid;place-items:center;border:0;border-radius:8px;background:transparent;color:rgba(255,255,255,.55);cursor:pointer;transition:.2s}\n'
    '.sd-pin:hover{color:#22d3ee;background:rgba(34,211,238,.14)}\n'
    '.sd-pin:focus-visible{outline:2px solid var(--green2);outline-offset:2px}\n'
    '.sd-pin svg{width:15px;height:15px}\n'
    '#side-dock.pinned .sd-pin{color:#22d3ee;background:rgba(34,211,238,.18)}\n'
)
replace('css/styles.css', old_handle_css, new_bump_css)

# ---------------------------------------------------------------- js
# (a) Insert the bump spring-physics state + functions right after the
# dockPinned declaration, so dockSetOpen (below) can call edgeHide.
replace('js/app.js',
    '    let dockPinned=false, dockCloseT=null;\n',
    '    let dockPinned=false, dockCloseT=null;\n'
    '    /* Repair 34: liquid edge bump opener (from the user' + Q + 's Sidebar Dock demo, in our colours). The bump is a spring-physics shape on the left edge that follows the pointer Y while dragging; hover grows it, drag or tap opens the dock. It hides when the dock is open. */\n'
    '    const edgeEl=document.getElementById(' + Q + 'sd-edge' + Q + '),\n'
    '          edgeHit=document.getElementById(' + Q + 'sd-edge-hit' + Q + '),\n'
    '          edgeFill=document.getElementById(' + Q + 'sd-edge-fill' + Q + '),\n'
    '          edgeLine=document.getElementById(' + Q + 'sd-edge-line' + Q + '),\n'
    '          edgeCv=document.getElementById(' + Q + 'sd-edge-cv' + Q + ');\n'
    '    const EDGE_REST=28, EDGE_HOVER=38, EDGE_ARM=55;\n'
    '    let edgeD=EDGE_REST, edgeV=0, edgeCy=innerHeight/2, edgeCyt=edgeCy, edgeVy=0,\n'
    '        edgeDragD=EDGE_REST, edgeDrag=false, edgeHov=false, edgeHidden=false,\n'
    '        edgeRun=false, edgeLastT=0, edgeSx=0, edgeMoved=0;\n'
    '    const edgeReduced=window.matchMedia(' + Q + '(prefers-reduced-motion: reduce)' + Q + ').matches;\n'
    '    function edgeDraw(){ const d=Math.max(edgeD,0), H=100+d*.5, t=edgeCy-H, b=edgeCy+H;\n'
    '      const p=' + Q + 'M0 ' + Q + '+t+' + Q + ' C0 ' + Q + '+(t+H*.6)+' + Q + ',' + Q + '+d+' + Q + ' ' + Q + '+(edgeCy-H*.5)+' + Q + ',' + Q + '+d+' + Q + ' ' + Q + '+edgeCy+' + Q + ' C' + Q + '+d+' + Q + ' ' + Q + '+(edgeCy+H*.5)+' + Q + ',0 ' + Q + '+(b-H*.6)+' + Q + ',0 ' + Q + '+b;\n'
    '      if(edgeLine) edgeLine.setAttribute(' + Q + 'd' + Q + ',p);\n'
    '      if(edgeFill) edgeFill.setAttribute(' + Q + 'd' + Q + ',p+' + Q + 'Z' + Q + ');\n'
    '      const armed=edgeDrag&&edgeD>=EDGE_REST+30, s=.9+d/110+(armed?.15:0);\n'
    '      if(edgeCv){ edgeCv.setAttribute(' + Q + 'transform' + Q + ',' + Q + 'translate(' + Q + '+(d*.5+1)+' + Q + ' ' + Q + '+edgeCy+' + Q + ') scale(' + Q + '+s+' + Q + ')' + Q + '); edgeCv.style.stroke=armed?' + Q + '#fff' + Q + ':' + Q + Q + '; }\n'
    '      if(edgeHit) edgeHit.style.transform=' + Q + 'translateY(' + Q + '+(edgeCy-105)+' + Q + 'px)' + Q + '; }\n'
    '    function edgeTick(t){ const dt=Math.min((t-edgeLastT)/1000||.016,.032); edgeLastT=t;\n'
    '      const tg=edgeHidden?0:edgeDrag?edgeDragD:edgeHov?EDGE_HOVER:EDGE_REST,\n'
    '            k=edgeDrag?420:190, c=edgeDrag?34:15;\n'
    '      edgeV+=(-k*(edgeD-tg)-c*edgeV)*dt; edgeD+=edgeV*dt;\n'
    '      edgeVy+=(-120*(edgeCy-edgeCyt)-22*edgeVy)*dt; edgeCy+=edgeVy*dt;\n'
    '      edgeDraw();\n'
    '      if(edgeDrag||Math.abs(edgeD-tg)>.05||Math.abs(edgeV)>.5||Math.abs(edgeCy-edgeCyt)>.05||Math.abs(edgeVy)>.5) requestAnimationFrame(edgeTick);\n'
    '      else edgeRun=false; }\n'
    '    function edgeKick(){ if(edgeReduced){ edgeDraw(); return; } if(!edgeRun){ edgeRun=true; edgeLastT=performance.now(); requestAnimationFrame(edgeTick); } }\n'
    '    function edgeHide(v){ edgeHidden=v; if(edgeHit) edgeHit.setAttribute(' + Q + 'aria-expanded' + Q + ', v?' + Q + 'true' + Q + ':' + Q + 'false' + Q + '); edgeKick(); }\n'
    '    const edgeMid=()=>innerHeight/2;\n')

# (b) dockSetOpen hides/shows the bump (from every open/close path).
replace('js/app.js',
    '      const tab=document.getElementById(' + Q + 'side-dock-handle' + Q + '); if(tab) tab.setAttribute(' + Q + 'aria-expanded' + Q + ', open?' + Q + 'true' + Q + ':' + Q + 'false' + Q + ');',
    '      edgeHide(open); /* Repair 34: the bump hides when the dock is open */')

# (c) The dock click toggle no longer references the (removed) handle.
# The pin button sits inside .sd-head, which is already excluded.
replace('js/app.js',
    "if(!e.target.closest('.sd-item')&&!e.target.closest('#sd-search')&&!e.target.closest('.sd-head')&&!e.target.closest('#side-dock-handle')) dockSetOpen(!sd.classList.contains('open'));",
    "if(!e.target.closest('.sd-item')&&!e.target.closest('#sd-search')&&!e.target.closest('.sd-head')) dockSetOpen(!sd.classList.contains('open'));")

# (d) Replace the old handle click handler (pin toggle) with the pin button
# handler + the bump hit-area listeners.
replace('js/app.js',
    '    const tab=document.getElementById(' + Q + 'side-dock-handle' + Q + ');\n'
    '    if(tab) tab.addEventListener(' + Q + 'click' + Q + ',e=>{ e.stopPropagation(); dockPinned=!dockPinned; sd.classList.toggle(' + Q + 'pinned' + Q + ', dockPinned); tab.setAttribute(' + Q + 'aria-label' + Q + ', dockPinned?' + Q + 'Unpin sidebar' + Q + ':' + Q + 'Keep sidebar open' + Q + '); if(dockPinned) dockOpenNow(); else if(!sd.matches(' + Q + ':hover' + Q + ')) dockScheduleClose(); });',
    '    const pinBtn=document.getElementById(' + Q + 'sd-pin' + Q + '); /* Repair 34: the pin moved from the old handle into the panel header, so it is reachable while the dock is open (the bump hides when open). */\n'
    '    if(pinBtn) pinBtn.addEventListener(' + Q + 'click' + Q + ',e=>{ e.stopPropagation(); dockPinned=!dockPinned; sd.classList.toggle(' + Q + 'pinned' + Q + ', dockPinned); pinBtn.setAttribute(' + Q + 'aria-label' + Q + ', dockPinned?' + Q + 'Unpin sidebar' + Q + ':' + Q + 'Keep sidebar open' + Q + '); pinBtn.setAttribute(' + Q + 'aria-pressed' + Q + ', dockPinned?' + Q + 'true' + Q + ':' + Q + 'false' + Q + '); if(dockPinned) dockOpenNow(); else if(!sd.matches(' + Q + ':hover' + Q + ')) dockScheduleClose(); });\n'
    '    if(edgeHit){ /* Repair 34: the bump is the opener — hover grows it and opens the dock (its hit area sits above the dock' + Q + 's hover strip), drag follows the pointer Y, tap or a long drag opens it. */\n'
    '      edgeHit.addEventListener(' + Q + 'pointerenter' + Q + ',()=>{ edgeHov=true; dockOpenNow(); edgeKick(); });\n'
    '      edgeHit.addEventListener(' + Q + 'pointerleave' + Q + ',()=>{ edgeHov=false; edgeKick(); });\n'
    '      edgeHit.addEventListener(' + Q + 'pointerdown' + Q + ',e=>{ edgeDrag=true; edgeSx=e.clientX; edgeMoved=0; edgeDragD=EDGE_REST; edgeCyt=e.clientY; edgeHit.setPointerCapture(e.pointerId); edgeKick(); });\n'
    '      edgeHit.addEventListener(' + Q + 'pointermove' + Q + ',e=>{ if(!edgeDrag) return; const dx=Math.max(0,e.clientX-edgeSx); edgeMoved=Math.max(edgeMoved,dx,Math.abs(e.clientY-edgeCyt)); edgeDragD=EDGE_REST+62*(1-Math.exp(-dx/70)); edgeCyt=Math.min(Math.max(e.clientY,130),innerHeight-130); });\n'
    '      const edgeRelease=e=>{ if(!edgeDrag) return; edgeDrag=false; const dx=e.clientX-edgeSx; edgeCyt=edgeMid(); if(edgeMoved<5||dx>=EDGE_ARM){ dockSetOpen(true); } edgeKick(); };\n'
    '      edgeHit.addEventListener(' + Q + 'pointerup' + Q + ',edgeRelease);\n'
    '      edgeHit.addEventListener(' + Q + 'pointercancel' + Q + ',()=>{ edgeDrag=false; edgeCyt=edgeMid(); edgeKick(); });\n'
    '      edgeHit.addEventListener(' + Q + 'keydown' + Q + ',e=>{ if(e.key===' + Q + 'Enter' + Q + '||e.key===' + Q + ' ' + Q + '){ e.preventDefault(); dockSetOpen(true); } });\n'
    '    }\n'
    '    addEventListener(' + Q + 'resize' + Q + ',()=>{ edgeCyt=edgeMid(); edgeKick(); });\n'
    '    edgeDraw(); edgeKick();')

print("Repair 34 patch applied.")
