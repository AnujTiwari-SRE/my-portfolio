#!/usr/bin/env python3
"""Repair 7 (user, 2026-12-03 20:54 IST) — dock polish + Files grid alignment.

Dock (from the user's screenshot 1):
- the RocketDock magnification blew up to 1.55x and the magnified icon
  covered its neighbours and its own label -> cap it at 1.28x with a
  tighter falloff, and give the items more room (gap 10px, wider items).
- the collapsed sliver was barely visible (5px of plain panel edge) ->
  a 9px sliver with a bright gradient chevron tab so the handle can
  actually be seen, plus an 18px invisible hover catcher so the thin
  edge is easy to hit.
- labels wrapped mid-word ("README.m / d") -> wider items (72px) and a
  slightly smaller label so README.md fits on one line.

Files grid (from the user's screenshot 3):
- project files with 2-line names sat at different heights -> the icon
  box is now a fixed 48px and the label is clamped to 2 lines with a
  fixed 2-line height, so every tile is the same height and every icon
  sits on the same baseline, whatever the name length.
"""
import io

def patch(path, old, new):
    s = io.open(path, encoding='utf-8').read()
    assert old in s, 'NOT FOUND in %s :: %s' % (path, old[:80])
    assert s.count(old) == 1, 'NOT UNIQUE in %s :: %s (x%d)' % (path, old[:80], s.count(old))
    io.open(path, 'w', encoding='utf-8').write(s.replace(old, new, 1))
    print('patched %s :: %s' % (path, old[:70].replace('\n', ' ')))

CSS = 'css/styles.css'
JS = 'js/app.js'

# --- dock: visible handle + hover catcher ---------------------------------
patch(CSS,
      "#side-dock{position:fixed;left:0;top:50%;transform:translate(calc(-100% + 5px),-50%);z-index:40;transition:transform .28s cubic-bezier(.2,.8,.25,1)}",
      "#side-dock{position:fixed;left:0;top:50%;transform:translate(calc(-100% + 9px),-50%);z-index:40;transition:transform .28s cubic-bezier(.2,.8,.25,1)}\n"
      "#side-dock::before{content:'\›';position:absolute;right:0;top:50%;transform:translateY(-50%);width:9px;height:56px;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:700;color:#fff;background:linear-gradient(180deg,#3584e4,#7c5cff);border-radius:0 6px 6px 0;box-shadow:0 0 12px rgba(53,132,228,.65);pointer-events:none}\n"
      "#side-dock::after{content:'';position:absolute;left:100%;top:-12px;bottom:-12px;width:18px}")

# --- dock: roomier items, wider labels ------------------------------------
patch(CSS,
      "#side-dock-items{display:flex;flex-direction:column;gap:4px;align-items:center;background:rgba(35,38,51,.78);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);border:1px solid rgba(255,255,255,.16);border-left:0;border-radius:0 18px 18px 0;padding:10px 8px;box-shadow:0 8px 24px rgba(0,0,0,.35)}",
      "#side-dock-items{display:flex;flex-direction:column;gap:10px;align-items:center;background:rgba(35,38,51,.78);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);border:1px solid rgba(255,255,255,.16);border-left:0;border-radius:0 20px 20px 0;padding:12px 10px;box-shadow:0 8px 24px rgba(0,0,0,.35)}")
patch(CSS,
      ".sd-item{background:transparent;border:0;padding:2px 0;cursor:pointer;display:flex;flex-direction:column;align-items:center;width:64px;color:#fff;font:inherit}",
      ".sd-item{background:transparent;border:0;padding:4px 0;cursor:pointer;display:flex;flex-direction:column;align-items:center;width:72px;color:#fff;font:inherit}\n.sd-item:hover{background:rgba(255,255,255,.08);border-radius:12px}")
patch(CSS,
      ".sd-label{display:block;font-size:11px;line-height:1.25;text-shadow:0 1px 3px rgba(0,0,0,.85);word-break:break-word;margin-top:3px;text-align:center}",
      ".sd-label{display:block;font-size:10.5px;line-height:1.25;text-shadow:0 1px 3px rgba(0,0,0,.85);word-break:break-word;margin-top:3px;text-align:center;max-width:68px}")

# --- dock: magnification capped so a hovered icon never covers its neighbours
patch(JS,
      "const sc=1+0.55*Math.max(0,1-d/110);",
      "const sc=1+0.28*Math.max(0,1-d/90); /* Repair 7: 1.55x covered the neighbours and the label — 1.28x max fits the item pitch */")

# --- Files grid: every tile the same height, every icon on one baseline ---
patch(CSS,
      ".file-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:10px}",
      ".file-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:10px;align-items:start}")
patch(CSS,
      ".file-item{background:transparent;border:0;color:var(--text);padding:10px;border-radius:6px;text-align:center;transition:background .15s ease,transform .15s ease;overflow-wrap:break-word}",
      ".file-item{background:transparent;border:0;color:var(--text);padding:10px;border-radius:6px;text-align:center;transition:background .15s ease,transform .15s ease;overflow-wrap:break-word;display:flex;flex-direction:column;align-items:center;justify-content:flex-start}")
patch(CSS,
      ".file-item .ico{font-size:28px;display:block}",
      ".file-item .ico{font-size:28px;display:flex;align-items:center;justify-content:center;height:48px;flex:none}")
patch(CSS,
      ".file-item .nm{font-size:11px;word-break:break-all}",
      ".file-item .nm{font-size:11px;line-height:1.25;word-break:break-word;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:2.5em}")

print('repair 7 dock + files grid done')
