#!/usr/bin/env python3
"""Repair 11b: dock header overlap + dragging looks broken.

DOCK OVERLAP (user screenshot 2026-12-04 00:24 IST): the search box was
INSIDE .sd-head, which is a flex row — and the search input has
width:100%, so it squeezed the logo/title/count and painted over them
("Desktop" / "5 items" half-covered by the search pill). The search box
is now its own block BELOW the header, so the header has its full width
and the search has its full width.

DRAGGING (user, 2026-12-04 00:24 IST): "completely broken. Not smooth
looking odd while dragging." Three causes:
1. The skewX sheared the window into a parallelogram — a shear reads as
   broken, not wobbly. The skew is gone; only a gentle rotation remains.
2. The rotation was too strong (6 deg cap, vx*5 gain) and the velocity
   came straight from raw pointer events, so it jumped around. Now the
   cap is 3 deg, the gain is vx*2.5, and the velocity is smoothed with
   an exponential moving average.
3. On the phone the window is full-screen, so tilting it at all looks
   broken (the whole screen leans). A full-screen window now drags flat
   — just a translate, no tilt — and the tilt only applies to windows
   that actually have room to tilt.
"""
import sys

def patch(path, old, new, count=1):
    s = open(path).read()
    n = s.count(old)
    assert n == count, f"{path}: anchor not unique/found ({n}): {old[:100]!r}"
    open(path, "w").write(s.replace(old, new, 1))
    print(f"  patched: {old[:70]!r}...")

# ---------- 1. Dock: search out of the flex header, below it ----------
patch("index.html",
  """<div id="side-dock-panel"><div class="sd-head"><img class="sd-logo" src="icons/ciago-os-logo.png" alt=""><div class="sd-head-t"><b>Desktop</b><span id="sd-count"></span></div><input id="sd-search" type="search" placeholder="Search desktop…" aria-label="Search desktop items"></div><div id="side-dock-items" role="list"></div>""",
  """<div id="side-dock-panel"><div class="sd-head"><img class="sd-logo" src="icons/ciago-os-logo.png" alt=""><div class="sd-head-t"><b>Desktop</b><span id="sd-count"></span></div></div><input id="sd-search" type="search" placeholder="Search desktop…" aria-label="Search desktop items"><div id="side-dock-items" role="list"></div>""")

# ---------- 2. Wobble: no skew, gentler + smoother rotation, flat for full-screen ----------
patch("js/app.js",
  """const WOB_MAX_ROT = 6, WOB_MAX_SKEW = 3;
function wobbleStartDrag(el, sx, sy, ox, oy){
  const r = el.getBoundingClientRect();
  el._wob = {dragging: true, origin: {x: ox, y: oy}, lastX: sx, lastY: sy, last: performance.now(), vx: 0, vy: 0, rot: 0, sk: 0, totalDx: 0, totalDy: 0, raf: 0, onSettle: null};""",
  """const WOB_MAX_ROT = 3; /* Repair 11b: 6 deg looked broken; a gentle tilt reads as wobbly */
function wobbleStartDrag(el, sx, sy, ox, oy){
  const r = el.getBoundingClientRect();
  /* A full-screen window (the phone) has no room to tilt — tilting the
     whole screen looks broken. It drags flat, just a translate. */
  const flat = r.width >= innerWidth - 4 && r.height >= innerHeight - 100;
  el._wob = {dragging: true, origin: {x: ox, y: oy}, lastX: sx, lastY: sy, last: performance.now(), vx: 0, vy: 0, rot: 0, totalDx: 0, totalDy: 0, raf: 0, onSettle: null, flat: flat};""")
patch("js/app.js",
  """function wobbleFrame(el){
  const w = el._wob; if (!w) return;
  /* Velocity decays when the pointer stops, so the tilt eases back. */
  w.vx *= 0.82; w.vy *= 0.82;
  const targetRot = clampN(w.vx * 5, -WOB_MAX_ROT, WOB_MAX_ROT);
  const targetSk = clampN(w.vy * 2.5, -WOB_MAX_SKEW, WOB_MAX_SKEW);
  w.rot += (targetRot - w.rot) * 0.3;
  w.sk += (targetSk - w.sk) * 0.3;
  el.style.transform = 'translate3d(' + w.totalDx.toFixed(1) + 'px,' + w.totalDy.toFixed(1) + 'px,0) rotate(' + w.rot.toFixed(2) + 'deg) skewX(' + w.sk.toFixed(2) + 'deg)';
  if (!w.dragging){
    if (Math.abs(w.rot) < 0.05 && Math.abs(w.sk) < 0.05 && Math.abs(w.vx) < 0.01 && Math.abs(w.vy) < 0.01){""",
  """function wobbleFrame(el){
  const w = el._wob; if (!w) return;
  /* Velocity decays when the pointer stops, so the tilt eases back. */
  w.vx *= 0.82; w.vy *= 0.82;
  /* Repair 11b: no skew — a shear reads as broken, not wobbly. Only a
     gentle rotation, smoothed toward its target. */
  const targetRot = w.flat ? 0 : clampN(w.vx * 2.5, -WOB_MAX_ROT, WOB_MAX_ROT);
  w.rot += (targetRot - w.rot) * 0.2;
  el.style.transform = 'translate3d(' + w.totalDx.toFixed(1) + 'px,' + w.totalDy.toFixed(1) + 'px,0)' + (Math.abs(w.rot) < 0.01 ? '' : ' rotate(' + w.rot.toFixed(2) + 'deg)');
  if (!w.dragging){
    if (Math.abs(w.rot) < 0.05 && Math.abs(w.vx) < 0.01 && Math.abs(w.vy) < 0.01){""")

# 3. Smooth the velocity with an exponential moving average (raw pointer
#    events are noisy — a 1px move in 1ms spiked the tilt to its cap).
patch("js/app.js",
  "    else if(el._wob){ const w=el._wob; const now=performance.now(); const dt=Math.max(1, now - w.last); w.vx=(e.clientX - w.lastX)/dt; w.vy=(e.clientY - w.lastY)/dt; w.last=now; w.lastX=e.clientX; w.lastY=e.clientY; w.totalDx=dx; w.totalDy=dy; }",
  "    else if(el._wob){ const w=el._wob; const now=performance.now(); const dt=Math.max(1, now - w.last); const ivx=(e.clientX - w.lastX)/dt, ivy=(e.clientY - w.lastY)/dt; w.vx=w.vx*0.6+ivx*0.4; w.vy=w.vy*0.6+ivy*0.4; w.last=now; w.lastX=e.clientX; w.lastY=e.clientY; w.totalDx=dx; w.totalDy=dy; }")

print("polish_repair11b_dock_wobble: ok")
