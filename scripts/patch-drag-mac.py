#!/usr/bin/env python3
"""Window drag: make it feel like macOS (user, 2026-11-30).

The user dragged a window and said it is "not little bit compared to
mac animations". Two things were un-mac:

1. The window tilted and scaled while dragging
   (`scale(1.012) rotate(tilt)`). macOS windows never tilt or scale —
   they stay perfectly level and move exactly 1:1 with the pointer.
   Removed entirely.
2. The drag moved the window by setting `left`/`top` on every mousemove.
   Those are layout properties: each move forces a reflow + repaint of
   the window and of the blurred layers beneath it (video wallpaper,
   backdrop-filter top bar / dock), which is why the drag felt heavy and
   laggy instead of smooth. Now the drag moves with a compositor-only
   `translate3d(dx, dy, 0)` (GPU-accelerated, no layout), coalesced into
   one requestAnimationFrame per frame, and the final offset is committed
   to `left`/`top` once on mouseup. The `.dragging` shadow lift stays —
   macOS deepens the shadow while dragging — and the window is promoted
   to its own compositor layer with will-change:transform.

Snap preview, the 3px arming threshold, the close-button guard and the
mouseup snap handling are unchanged.
"""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent

def patch(path, old, new, count=1):
    p = ROOT / path
    s = p.read_text()
    n = s.count(old)
    assert n == count, f"{path}: expected {count} occurrence(s) of {old[:70]!r}, found {n}"
    p.write_text(s.replace(old, new))
    print(f"patched {path}: {old[:55]!r} -> {new[:55]!r}")

# --- drag state: dx/dy/rafId replace lastX (tilt is gone) ---
patch('js/app.js',
      "const bar=el.querySelector('.win-title'); let sx,sy,ox,oy,drag=false,dragArmed=false,snapSide=null,lastX=0;",
      "const bar=el.querySelector('.win-title'); let sx,sy,ox,oy,drag=false,dragArmed=false,snapSide=null,dx=0,dy=0,rafId=0;")

# --- mousedown: reset the drag offset (no more lastX) ---
patch('js/app.js',
      "bar.addEventListener('mousedown',e=>{ if(e.target.closest('button'))return; dragArmed=true; sx=e.clientX; sy=e.clientY; ox=el.offsetLeft; oy=el.offsetTop; lastX=e.clientX; });",
      "bar.addEventListener('mousedown',e=>{ if(e.target.closest('button'))return; dragArmed=true; sx=e.clientX; sy=e.clientY; ox=el.offsetLeft; oy=el.offsetTop; dx=0; dy=0; });")

# --- mousemove: translate3d via rAF, no left/top, no tilt, no scale ---
patch('js/app.js',
      "document.addEventListener('mousemove',e=>{ if(dragArmed && !drag && Math.hypot(e.clientX-sx,e.clientY-sy)>3){ drag=true; el.classList.add('dragging'); } if(!drag)return; el.classList.remove('max'); el.style.left=Math.max(0,ox+e.clientX-sx)+'px'; el.style.top=Math.max(0,oy+e.clientY-sy)+'px'; const vx=e.clientX-lastX; lastX=e.clientX; const tilt=Math.max(-2,Math.min(2,vx*0.12)); el.style.transform='scale(1.012) rotate('+tilt.toFixed(2)+'deg)'; if(e.clientX<=4) showSnap('left'); else if(e.clientX>=innerWidth-4) showSnap('right'); else if(innerWidth>=1920 && e.clientY<=4) showSnap('center'); else showSnap(null); });",
      "document.addEventListener('mousemove',e=>{ if(dragArmed && !drag && Math.hypot(e.clientX-sx,e.clientY-sy)>3){ drag=true; el.classList.add('dragging'); el.classList.remove('max'); } if(!drag)return; dx=Math.max(-ox,e.clientX-sx); dy=Math.max(-oy,e.clientY-sy); if(!rafId) rafId=requestAnimationFrame(()=>{ rafId=0; el.style.transform='translate3d('+dx+'px,'+dy+'px,0)'; }); if(e.clientX<=4) showSnap('left'); else if(e.clientX>=innerWidth-4) showSnap('right'); else if(innerWidth>=1920 && e.clientY<=4) showSnap('center'); else showSnap(null); });")

# --- mouseup: cancel any pending frame, commit the offset to left/top ---
patch('js/app.js',
      "document.addEventListener('mouseup',()=>{ if(!dragArmed && !drag) return; dragArmed=false; if(!drag) return; drag=false; el.classList.remove('dragging'); el.style.transform=''; if(snapSide){",
      "document.addEventListener('mouseup',()=>{ if(!dragArmed && !drag) return; dragArmed=false; if(!drag) return; drag=false; if(rafId){ cancelAnimationFrame(rafId); rafId=0; } el.classList.remove('dragging'); el.style.left=Math.max(0,ox+dx)+'px'; el.style.top=Math.max(0,oy+dy)+'px'; el.style.transform=''; if(snapSide){")

# --- CSS: promote the dragging window to its own compositor layer ---
patch('css/styles.css',
      ".window.dragging{box-shadow:0 28px 60px rgba(0,0,0,0.65);transition:box-shadow .18s ease;cursor:grabbing}",
      ".window.dragging{box-shadow:0 28px 60px rgba(0,0,0,0.65);transition:box-shadow .18s ease;cursor:grabbing;will-change:transform}")

print('OK — mac-like drag applied')
