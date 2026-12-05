#!/usr/bin/env python3
"""Repair 48 (2/7): side dock opener — short strip, black translucent, chevron.
- index.html: a small cyan chevron SVG inside #sd-edge (centred by flex CSS).
- js/app.js: edgeSize() sizes the strip from the opened dock panel's height
  minus 24px (fallback 60vh), called at wiring + on resize + when the dock
  items re-render; edgeOverlapSync reads the sized element's height so the
  overlap test follows the SHORT strip (fallback 60vh when the element is
  absent, e.g. in the node harnesses). edgeSync's one-liner is untouched
  (Repair 41 harness pins it exactly)."""
import io

# ---------- index.html ----------
P = 'index.html'
s = io.open(P, encoding='utf-8').read()
old = '<div id="sd-edge" aria-hidden="true"></div>'
new = ('<div id="sd-edge" aria-hidden="true"><svg class="sd-edge-chev" viewBox="0 0 6 10" width="6" height="10" '
       'aria-hidden="true"><path d="M1 1.5 4.5 5 1 8.5" stroke="#22d3ee" stroke-width="1.6" fill="none" '
       'stroke-linecap="round" stroke-linejoin="round"/></svg></div>')
if old in s:
    s = s.replace(old, new, 1)
    io.open(P, 'w', encoding='utf-8').write(s)
    print('index.html: chevron added inside #sd-edge')
else:
    assert new in s, 'sd-edge div not found in either form'
    print('index.html: chevron already present')

# ---------- js/app.js ----------
P = 'js/app.js'
s = io.open(P, encoding='utf-8').read()

# (a) Repair 47 comment: the gradient is gone now.
old = """/* Repair 47: the dock opener is a thin 8px sliver peeking from the left
       edge (from the user's peeking-dock demo, in our gradient) - the old
       liquid edge bump (spring physics, 44-segment cosine polyline) is
       gone. No glow, no grip line, no drag. Hover (or tap / Enter / Space)
       opens the dock, exactly like before. It hides when the dock is open
       or when a window overlaps its strip. */"""
assert old in s, 'Repair 47 opener comment not found'
new = """/* Repair 47: the dock opener is a thin 8px sliver peeking from the left
       edge (from the user's peeking-dock demo) - the old liquid edge bump
       (spring physics, 44-segment cosine polyline) is gone. No glow, no
       grip line, no drag. Hover (or tap / Enter / Space) opens the dock,
       exactly like before. It hides when the dock is open or when a window
       overlaps its strip.
       Repair 48: the sliver is SHORT now — about the opened dock panel's
       height minus 24px (edgeSize, fallback 60vh), black translucent like
       the File Explorer window, with a cyan chevron in its centre. */"""
s = s.replace(old, new, 1)

# (b) edgeSize() right after edgeHide().
old = """    function edgeHide(v){ if(edgeEl) edgeEl.style.opacity=v?'0':'1'; if(edgeHit){ edgeHit.style.pointerEvents=v?'none':''; edgeHit.setAttribute('aria-expanded', v?'true':'false'); } }"""
assert old in s, 'edgeHide not found'
new = old + """
    /* Repair 48: size the SHORT opener strip from the opened dock panel's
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
    }"""
s = s.replace(old, new, 1)

# (c) edgeOverlapSync: short-strip geometry read from the sized element.
old = """    /* Repair 41: the sliver is only visible on the homescreen and when no
       app overlaps it. A maximized window covers the whole desktop, so it
       always overlaps; a floating window only hides the sliver when it
       actually covers the sliver's left-edge strip (x 0-8, the sliver's
       full height). */
    function edgeOverlapSync(){
      let hit=false;
      const bx1=8, by0=16, by1=innerHeight-16;"""
assert old in s, 'edgeOverlapSync head not found'
new = """    /* Repair 41+48: the sliver is only visible on the homescreen and when
       no app overlaps it. A maximized window covers the whole desktop, so
       it always overlaps; a floating window only hides the sliver when it
       actually covers the sliver's left-edge strip (x 0-8, the SHORT
       strip's vertical extent — read from the sized element, fallback
       60vh; edgeSize sizes it at wiring + on resize). */
    function edgeOverlapSync(){
      let hit=false;
      const bx1=8;
      const sh=(typeof edgeEl!=='undefined'&&edgeEl)?edgeEl.offsetHeight:Math.round(innerHeight*0.6);
      const by0=Math.max(0,(innerHeight-sh)/2), by1=by0+sh;"""
s = s.replace(old, new, 1)

# (d) expose edgeSize + re-size when the dock items re-render.
old = "    window._edgeOverlapSync=edgeOverlapSync;"
assert old in s, '_edgeOverlapSync expose not found'
s = s.replace(old, old + "\n    window._edgeSize=edgeSize;", 1)

old = """  });
  const sd=document.getElementById('side-dock');"""
assert old in s, 'renderSideDock items loop tail not found'
new = """  });
  if(window._edgeSize) window._edgeSize(); /* Repair 48: the dock panel's height may have changed with its items — re-size the short opener strip */
  const sd=document.getElementById('side-dock');"""
s = s.replace(old, new, 1)

# (e) resize listener re-sizes, then re-checks overlap; size once at wiring.
old = """    addEventListener('resize',()=>{ edgeOverlapSync(); });
    edgeOverlapSync();"""
assert old in s, 'resize listener + wiring sync not found'
new = """    addEventListener('resize',()=>{ edgeSize(); edgeOverlapSync(); });
    edgeSize();
    edgeOverlapSync();"""
s = s.replace(old, new, 1)

io.open(P, 'w', encoding='utf-8').write(s)
print('js/app.js: edgeSize + short-strip geometry wired')
