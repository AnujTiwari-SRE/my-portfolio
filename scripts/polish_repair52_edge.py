"""Repair 52 patch 2/6: dock opener — curved bump back (js/app.js + css/styles.css).
Replaces the Repair 47/48 short strip + edgeSize with the Repair 34 static
curved bump (edgeDraw), translucent-black fill, no gradient, no glow, no loop."""
import io

def patch(path, pairs):
    with io.open(path, encoding='utf-8') as f:
        s = f.read()
    for old, new, count in pairs:
        n = s.count(old)
        assert n == count, '%s: expected %d x %r, found %d' % (path, count, old[:70], n)
        s = s.replace(old, new)
    with io.open(path, 'w', encoding='utf-8') as f:
        f.write(s)
    print('patched', path)

# ---------------- js/app.js ----------------
patch('js/app.js', [
    # The curve does not depend on the dock panel at all — drop the re-size
    # hook from renderSideDock (edgeSize is gone entirely).
    (r"""  if(window._edgeSize) window._edgeSize(); /* Repair 48: the dock panel's height may have changed with its items — re-size the short opener strip */
""",
     r"""""", 1),
    # The opener comment: sliver -> curved bump.
    (r"""    /* Repair 47: the dock opener is a thin 8px sliver peeking from the left
       edge (from the user's peeking-dock demo) - the old liquid edge bump
       (spring physics, 44-segment cosine polyline) is gone. No glow, no
       grip line, no drag. Hover (or tap / Enter / Space) opens the dock,
       exactly like before. It hides when the dock is open or when a window
       overlaps its strip.
       Repair 48: the sliver is SHORT now — about the opened dock panel's
       height minus 24px (edgeSize, fallback 60vh), black translucent like
       the File Explorer window, with a cyan chevron in its centre. */""",
     r"""    /* Repair 52: the dock opener is the CURVED bump again (Repair 34 shape,
       from the user's Sidebar Dock demo) — a static cubic-bezier protrusion
       on the left edge, 28px deep, ~228px tall, centred vertically, filled
       translucent black like the File Explorer window, with a cyan chevron
       at its tip. No gradient, no glow, no spring physics, no drag, no
       per-frame work: the path is drawn once at wiring and again only on
       viewport resize. Hover (or tap / Enter / Space) opens the dock,
       exactly like before. It hides when the dock is open or when a window
       overlaps its strip. */""", 1),
    # Bump depth constant + element refs.
    (r"""    const edgeEl=document.getElementById('sd-edge'),
          edgeHit=document.getElementById('sd-edge-hit');""",
     r"""    const EDGE_D=28; /* Repair 52: the curved bump's depth in px (Repair 34 EDGE_REST) */
    const edgeEl=document.getElementById('sd-edge'),
          edgeHit=document.getElementById('sd-edge-hit');""", 1),
    # edgeSize -> edgeDraw (static path, drawn on demand only).
    (r"""    /* Repair 48: size the SHORT opener strip from the opened dock panel's
       rendered height minus 24px (fallback 60vh when the panel has no
       height yet). The strip stays vertically centred (CSS top:50% +
       translateY(-50%)); the hit area follows the same short height.
       Only writes when the value changes, so resize drags cost nothing. */
    function edgeSize(){
      const panel=document.getElementById('side-dock-panel');
      let h=panel?panel.offsetHeight:0;
      if(!h||h<120) h=Math.round(innerHeight*0.6); else h=Math.max(120, h-24);
      const px=h+'px';
      if(edgeEl&&edgeEl.style.height!==px) edgeEl.style.height=px;
      if(edgeHit&&edgeHit.style.height!==px) edgeHit.style.height=px;
    }""",
     r"""    /* Repair 52: draw the static curved bump. Same cubic-bezier geometry as
       Repair 34 (edgeDraw at rest depth): the bump spans edgeCy±H where
       H=100+D*.5, so at D=28 it is 228px tall, centred on the viewport.
       Runs once at wiring and again only on viewport resize — no loop. */
    function edgeDraw(){
      const cy=Math.round(innerHeight/2), H=100+EDGE_D*.5, t=cy-H, b=cy+H;
      const p='M0 '+t+' C0 '+(t+H*.6)+','+EDGE_D+' '+(cy-H*.5)+','+EDGE_D+' '+cy+' C'+EDGE_D+' '+(cy+H*.5)+',0 '+(b-H*.6)+',0 '+b;
      const fill=document.getElementById('sd-edge-fill');
      if(fill) fill.setAttribute('d',p+'Z');
      const cv=document.getElementById('sd-edge-cv');
      if(cv) cv.setAttribute('transform','translate('+(EDGE_D*.5+1)+' '+cy+') scale('+(0.9+EDGE_D/110).toFixed(3)+')');
    }""", 1),
    # Overlap comment + geometry: the curve's extent (x 0-28, y centre ±114).
    (r"""    /* Repair 41+48: the sliver is only visible on the homescreen and when
       no app overlaps it. A maximized window covers the whole desktop, so
       it always overlaps; a floating window only hides the sliver when it
       actually covers the sliver's left-edge strip (x 0-8, the SHORT
       strip's vertical extent — read from the sized element, fallback
       60vh; edgeSize sizes it at wiring + on resize). */
    function edgeOverlapSync(){
      let hit=false;
      const bx1=8;
      const sh=(typeof edgeEl!=='undefined'&&edgeEl)?edgeEl.offsetHeight:Math.round(innerHeight*0.6);
      const by0=Math.max(0,(innerHeight-sh)/2), by1=by0+sh;""",
     r"""    /* Repair 41+52: the bump is only visible on the homescreen and when no
       app overlaps it. A maximized window covers the whole desktop, so it
       always overlaps; a floating window only hides the bump when it
       actually covers the bump's curved strip (x 0-28, y centred on the
       viewport ±114px — the static curve's extent; edgeDraw re-draws it
       at wiring + on resize). */
    function edgeOverlapSync(){
      let hit=false;
      const bx1=EDGE_D;
      const by0=Math.max(0,(innerHeight/2)-(100+EDGE_D*.5)), by1=(innerHeight/2)+(100+EDGE_D*.5);""", 1),
    # No more window._edgeSize exposure (nothing to size any more).
    (r"""    window._edgeOverlapSync=edgeOverlapSync;
    window._edgeSize=edgeSize;
""",
     r"""    window._edgeOverlapSync=edgeOverlapSync;
""", 1),
    # dockSetOpen comment: sliver -> bump.
    (r"""edgeDockOpen=open; edgeSync(); /* Repair 34+41+47: the sliver hides when the dock is open OR an app overlaps it */""",
     r"""edgeDockOpen=open; edgeSync(); /* Repair 34+41+52: the bump hides when the dock is open OR an app overlaps it */""", 1),
    # Hit-area wiring comment: sliver -> bump.
    (r"""    if(edgeHit){ /* Repair 47: the sliver is the opener - hover opens the dock
       (its hit area sits above the dock's hover strip), a click or
       Enter/Space opens it too. No drag, no glow. */""",
     r"""    if(edgeHit){ /* Repair 52: the bump is the opener - hover opens the dock
       (its hit area sits over the bump), a click or
       Enter/Space opens it too. No drag, no glow. */""", 1),
    # Resize listener + initial calls: draw the curve, then check overlap.
    (r"""    addEventListener('resize',()=>{ edgeSize(); edgeOverlapSync(); });
    edgeSize();
    edgeOverlapSync();""",
     r"""    addEventListener('resize',()=>{ edgeDraw(); edgeOverlapSync(); });
    edgeDraw();
    edgeOverlapSync();""", 1),
])

# ---------------- css/styles.css ----------------
patch('css/styles.css', [
    # The opener is a full-height svg container again (Repair 34 geometry):
    # the curve is drawn by JS into #sd-edge-fill, so the container needs no
    # background, no flex centring, no border-radius — and NO drop-shadow
    # glow. The hit area is the old 46x210, vertically centred. The
    # .sd-edge-chev flex rule is gone too: the chevron is a path inside the
    # svg now (stroke from its attributes, not CSS width/height).
    (r"""#sd-edge{position:fixed;left:0;top:50%;transform:translateY(-50%);width:8px;height:60vh;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:39;background:rgba(35,38,51,.78);border-radius:0 4px 4px 0;transition:opacity .3s}
#side-dock.open ~ #sd-edge{opacity:0}
#sd-edge-hit{position:fixed;left:0;top:50%;transform:translateY(-50%);width:24px;height:60vh;z-index:41;cursor:pointer}
#side-dock.open ~ #sd-edge-hit{pointer-events:none}
#sd-edge-hit:focus-visible{outline:2px solid var(--green2);outline-offset:2px}
.sd-edge-chev{flex:none;width:6px;height:10px}""",
     r"""#sd-edge{position:fixed;left:0;top:0;width:160px;height:100%;pointer-events:none;overflow:visible;z-index:39;transition:opacity .3s}
#side-dock.open ~ #sd-edge{opacity:0}
#sd-edge-hit{position:fixed;left:0;top:50%;transform:translateY(-50%);width:46px;height:210px;z-index:41;cursor:pointer}
#side-dock.open ~ #sd-edge-hit{pointer-events:none}
#sd-edge-hit:focus-visible{outline:2px solid var(--green2);outline-offset:2px}""", 1),
])

print('Repair 52 patch 2 done')
