#!/usr/bin/env python3
"""Repair 11c: maximize still laggy + hidden Copilot label + drag not settling flat.

MAXIMIZE (user, 2026-12-04 00:29 IST): "maximizing the tab or window is
still laggy make it more smooth. Like in the video i provided."
Root cause: the maximize FLIP animates a transform on the window, and
the window carries backdrop-filter: blur(24px) saturate(1.4). While the
window scales, the browser must re-sample and re-blur the wallpaper
behind it every frame — on the phone, where the window is full-screen,
that blur covers the whole screen, and it is the lag. The genie already
proved the fix (Repair 9b/11): turn the blur off while animating, turn
it back on when done. toggleMaxSpring now does the same (saves and
restores the inline backdrop-filter, both the standard and -webkit
properties), and the duration goes 300ms -> 250ms so it feels snappier,
like the video.

HIDDEN COPILOT LABEL (browser check, Repair 11): the chat panel's
visible header says ChatGPT, but its role="dialog" aria-label was still
"Copilot". Renamed to ChatGPT.

DRAG NOT SETTLING FLAT (browser check, Repair 11): after release the
window stayed visibly tilted and only went flat after a click inside
it. Root cause: the settle decays the velocity by 0.82 PER FRAME, so
when frames are slow (throttled rAF in the cloud browser, or on the
phone) the settle takes much longer in wall-clock time. The decay and
the tilt lerp are now TIME-based (scaled by the real ms between
frames), so the window settles in the same ~0.3s no matter the frame
rate. Plus a guarded fallback: 600ms after release, if the same drag's
wobble is still active, it is forced flat — the guard (el._wob === w)
means a new drag started in between is never torn down.
"""
import sys

def patch(path, old, new, count=1):
    s = open(path).read()
    n = s.count(old)
    assert n == count, f"{path}: anchor not unique/found ({n}): {old[:100]!r}"
    open(path, "w").write(s.replace(old, new, 1))
    print(f"  patched: {old[:70]!r}...")

# ---------- 1. Maximize: blur off during the FLIP, 250ms ----------
patch("js/app.js",
  """  const dx=r0.left-r1.left, dy=r0.top-r1.top, sx=r0.width/r1.width, sy=r0.height/r1.height;
  el.style.transformOrigin='top left';
  el.style.willChange='transform';
  const from='translate('+dx.toFixed(1)+'px,'+dy.toFixed(1)+'px) scale('+sx.toFixed(3)+','+sy.toFixed(3)+')';
  const mid='translate('+(dx*0.55).toFixed(1)+'px,'+(dy*0.55).toFixed(1)+'px) scale('+((sx+(1-sx)*0.45)).toFixed(3)+','+((sy+(1-sy)*0.45)).toFixed(3)+')';
  const anim=el.animate([{transform:from,offset:0},{transform:mid,offset:0.45},{transform:'none',offset:1}],{duration:300,easing:'cubic-bezier(0.22,1,0.36,1)',fill:'backwards'});
  el._maxAnim=anim;
  const done=()=>{ el.style.transform=''; el.style.transformOrigin=''; el.style.willChange=''; el._maxAnim=null; };
  anim.onfinish=done; anim.oncancel=done;""",
  """  const dx=r0.left-r1.left, dy=r0.top-r1.top, sx=r0.width/r1.width, sy=r0.height/r1.height;
  el.style.transformOrigin='top left';
  el.style.willChange='transform';
  /* Repair 11c: the window's backdrop blur (24px) is the lag — while it
     scales, the browser re-blurs the whole wallpaper every frame. Turn
     the blur off for the 250ms, turn it back on when done (same trick
     as the genie). */
  const savedBlur=el.style.backdropFilter, savedBlurW=el.style.webkitBackdropFilter;
  el.style.backdropFilter='none'; el.style.webkitBackdropFilter='none';
  const from='translate('+dx.toFixed(1)+'px,'+dy.toFixed(1)+'px) scale('+sx.toFixed(3)+','+sy.toFixed(3)+')';
  const mid='translate('+(dx*0.55).toFixed(1)+'px,'+(dy*0.55).toFixed(1)+'px) scale('+((sx+(1-sx)*0.45)).toFixed(3)+','+((sy+(1-sy)*0.45)).toFixed(3)+')';
  const anim=el.animate([{transform:from,offset:0},{transform:mid,offset:0.45},{transform:'none',offset:1}],{duration:250,easing:'cubic-bezier(0.22,1,0.36,1)',fill:'backwards'});
  el._maxAnim=anim;
  const done=()=>{ el.style.transform=''; el.style.transformOrigin=''; el.style.willChange=''; el.style.backdropFilter=savedBlur||''; el.style.webkitBackdropFilter=savedBlurW||''; el._maxAnim=null; };
  anim.onfinish=done; anim.oncancel=done;""")

# ---------- 2. Hidden Copilot label ----------
patch("index.html",
  '<div id="copilot-popover" class="gnome-pop" role="dialog" aria-label="Copilot" style="display:none"></div>',
  '<div id="copilot-popover" class="gnome-pop" role="dialog" aria-label="ChatGPT" style="display:none"></div>')

# ---------- 3. Wobble settle: time-based, plus a guarded fallback ----------
patch("js/app.js",
  """  el._wob = {dragging: true, origin: {x: ox, y: oy}, lastX: sx, lastY: sy, last: performance.now(), vx: 0, vy: 0, rot: 0, totalDx: 0, totalDy: 0, raf: 0, onSettle: null, flat: flat};""",
  """  el._wob = {dragging: true, origin: {x: ox, y: oy}, lastX: sx, lastY: sy, last: performance.now(), lastFrame: performance.now(), vx: 0, vy: 0, rot: 0, totalDx: 0, totalDy: 0, raf: 0, onSettle: null, flat: flat};""")
patch("js/app.js",
  """function wobbleFrame(el){
  const w = el._wob; if (!w) return;
  /* Velocity decays when the pointer stops, so the tilt eases back. */
  w.vx *= 0.82; w.vy *= 0.82;
  /* Repair 11b: no skew — a shear reads as broken, not wobbly. Only a
     gentle rotation, smoothed toward its target. */
  const targetRot = w.flat ? 0 : clampN(w.vx * 2.5, -WOB_MAX_ROT, WOB_MAX_ROT);
  w.rot += (targetRot - w.rot) * 0.2;""",
  """function wobbleFrame(el){
  const w = el._wob; if (!w) return;
  /* Repair 11c: TIME-based decay and lerp. Decaying by 0.82 per frame
     meant the settle took much longer in wall-clock time when frames
     were slow (throttled rAF) — the window stayed tilted for seconds.
     Scaling by the real ms between frames settles it in ~0.3s at any
     frame rate. */
  const now = performance.now();
  const dt = Math.min(100, Math.max(1, now - (w.lastFrame || now)));
  w.lastFrame = now;
  const decay = Math.pow(0.82, dt / 16.7);
  w.vx *= decay; w.vy *= decay;
  /* Repair 11b: no skew — a shear reads as broken, not wobbly. Only a
     gentle rotation, smoothed toward its target. */
  const targetRot = w.flat ? 0 : clampN(w.vx * 2.5, -WOB_MAX_ROT, WOB_MAX_ROT);
  w.rot += (targetRot - w.rot) * (1 - Math.pow(0.8, dt / 16.7));""")
patch("js/app.js",
  """    if(REDUCED_MOTION){ el.style.left=Math.max(0,ox+dx)+'px'; el.style.top=Math.max(0,oy+dy)+'px'; el.style.transform=''; return; }
    if(el._wob){ el._wob.dragging=false; } });""",
  """    if(REDUCED_MOTION){ el.style.left=Math.max(0,ox+dx)+'px'; el.style.top=Math.max(0,oy+dy)+'px'; el.style.transform=''; return; }
    if(el._wob){ el._wob.dragging=false;
      /* Repair 11c: fallback — if the frame loop is stalled (throttled
         rAF), force the window flat 600ms after release. The identity
         guard means a new drag started in between is never torn down. */
      const w=el._wob; setTimeout(()=>{ if(el._wob===w) wobbleTeardown(el,true); },600); } });""")

print("polish_repair11c_max_aria_settle: ok")
