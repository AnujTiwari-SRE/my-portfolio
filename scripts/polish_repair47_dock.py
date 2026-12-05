#!/usr/bin/env python3
"""Repair 47, part 5: Side dock opener - replace the liquid edge bump with
a thin 8px sliver (Item 9).
- The 44-segment cosine polyline + spring physics (EDGE_REST/HOVER/ARM,
  edgeDraw/edgeTick/edgeKick, drag) is DELETED. The opener is now a plain
  <div id="sd-edge"> (HTML part 7) styled by CSS (part 6) as an 8px-wide,
  full-height gradient strip; the JS only toggles its opacity.
- edgeHide(v) now sets the sliver's opacity and disables the hit area
  (the old code left the hit area active while the bump was hidden, which
  contradicts "only on the homescreen").
- edgeOverlapSync KEEPS its exact shape (Repair 41) with the new strip
  geometry: x 0-8, y 16..innerHeight-16 (the sliver's full panel height).
- Hover (pointerenter), click and Enter/Space open the dock, exactly like
  before. No drag handlers, no requestAnimationFrame loop, no glow.
- Everything else in renderSideDock is untouched: dockSetOpen/dockOpenNow/
  dockScheduleClose, the pin button, the document pointerdown/Escape
  closers, the first-load peek, the cursor spotlight + magnification.
"""
P_JS = '/home/hatch/workspace/ciago-os-portfolio/js/app.js'
js = open(P_JS, encoding='utf-8').read()
orig = js

def rep(old, new, msg):
    global js
    assert js.count(old) == 1, 'anchor not unique/found: ' + msg + ' (count=' + str(js.count(old)) + ')'
    js = js.replace(old, new, 1)

# --- the whole spring/drag/overlap block -> the sliver block (slice replace) ---
i0 = js.index("    /* Repair 34: liquid edge bump opener")
i1 = js.index("    const dockBusy=", i0)
new_block = """    /* Repair 47: the dock opener is a thin 8px sliver peeking from the left
       edge (from the user's peeking-dock demo, in our gradient) - the old
       liquid edge bump (spring physics, 44-segment cosine polyline) is
       gone. No glow, no grip line, no drag. Hover (or tap / Enter / Space)
       opens the dock, exactly like before. It hides when the dock is open
       or when a window overlaps its strip. */
    const edgeEl=document.getElementById('sd-edge'),
          edgeHit=document.getElementById('sd-edge-hit');
    let edgeDockOpen=false, edgeOverlap=false;
    function edgeHide(v){ if(edgeEl) edgeEl.style.opacity=v?'0':'1'; if(edgeHit){ edgeHit.style.pointerEvents=v?'none':''; edgeHit.setAttribute('aria-expanded', v?'true':'false'); } }
    /* Repair 41: the sliver is only visible on the homescreen and when no
       app overlaps it. A maximized window covers the whole desktop, so it
       always overlaps; a floating window only hides the sliver when it
       actually covers the sliver's left-edge strip (x 0-8, the sliver's
       full height). */
    function edgeOverlapSync(){
      let hit=false;
      const bx1=8, by0=16, by1=innerHeight-16;
      for(const id in windows){
        const w=windows[id];
        if(!w || w.style.display==='none' || w.classList.contains('closing')) continue;
        const r=w.getBoundingClientRect();
        if(r.left<bx1 && r.right>0 && r.top<by1 && r.bottom>by0){ hit=true; break; }
      }
      if(hit!==edgeOverlap){ edgeOverlap=hit; edgeSync(); }
    }
    function edgeSync(){ edgeHide(edgeDockOpen || edgeOverlap); }
    window._edgeOverlapSync=edgeOverlapSync;
"""
assert i0 >= 0 and i1 > i0, 'sliver block slice anchors not found'
js = js[:i0] + new_block + js[i1:]

# --- the hit-area handlers: hover/click/keydown only, no drag ---
i0 = js.index("    if(edgeHit){ /* Repair 34: the bump is the opener")
i1 = js.index("    /* Repair 37: on touch", i0)
new_handlers = """    if(edgeHit){ /* Repair 47: the sliver is the opener - hover opens the dock
       (its hit area sits above the dock's hover strip), a click or
       Enter/Space opens it too. No drag, no glow. */
      edgeHit.addEventListener('pointerenter',()=>{ dockOpenNow(); });
      edgeHit.addEventListener('click',()=>{ dockOpenNow(); });
      edgeHit.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); dockSetOpen(true); } });
    }
"""
assert i0 >= 0 and i1 > i0, 'hit-area handlers slice anchors not found'
js = js[:i0] + new_handlers + js[i1:]

# --- resize handler + startup call ---
rep(
    """    addEventListener('resize',()=>{ edgeCyt=edgeMid(); edgeKick(); edgeOverlapSync(); });""",
    """    addEventListener('resize',()=>{ edgeOverlapSync(); });""",
    'resize handler')
rep(
    """    edgeDraw(); edgeKick(); edgeOverlapSync();""",
    """    edgeOverlapSync();""",
    'startup call')

# --- comments that still say "bump" in this function ---
rep(
    """      edgeDockOpen=open; edgeSync(); /* Repair 34+41: the bump hides when the dock is open OR an app overlaps it */""",
    """      edgeDockOpen=open; edgeSync(); /* Repair 34+41+47: the sliver hides when the dock is open OR an app overlaps it */""",
    'dockSetOpen comment')
rep(
    """    const pinBtn=document.getElementById('sd-pin'); /* Repair 34: the pin moved from the old handle into the panel header, so it is reachable while the dock is open (the bump hides when open). */""",
    """    const pinBtn=document.getElementById('sd-pin'); /* Repair 34: the pin moved from the old handle into the panel header, so it is reachable while the dock is open (the sliver hides when open). */""",
    'pin comment')

assert js != orig, 'no change made'
open(P_JS, 'w', encoding='utf-8').write(js)
print('Repair 47 part 5 (dock sliver JS) applied to js/app.js')
