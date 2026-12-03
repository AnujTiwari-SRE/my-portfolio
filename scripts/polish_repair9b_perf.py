#!/usr/bin/env python3
"""Repair 9b: smoothness pass (user 2026-12-03 22:53 IST — 'need more
smoothness and when doing it everything feels bit laggy').

Root cause: every genie strip / wobble tile is a clone of the window, and each
clone carries the window's backdrop-filter blur. 15 strips / 9 tiles x a live
backdrop blur, all moving every frame, saturates the compositor — worst on
the user's phone, where the window is full-screen. The blur is also the
reason the whole OS stutters during an animation (the GPU is busy).

Fix:
- Clones get NO backdrop-filter (a solid glass-like background instead).
  During a fast animation the eye cannot tell the difference, and the
  compositor no longer re-blurs the wallpaper for every layer, every frame.
- Fewer genie strips: 16 rows -> 11 rows (10 strips). The sigmoid funnel
  sampled at 10 points is still smooth, and there are a third fewer layers.
- contain:paint on the strips/tiles so the browser can skip work outside
  each layer's clip.
"""
import sys

def patch(path, old, new, count=1):
    s = open(path).read()
    assert s.count(old) == count, f"{path}: anchor not unique/found ({s.count(old)}): {old[:80]!r}"
    open(path, "w").write(s.replace(old, new, 1))
    print(f"  patched {path}: {old[:60]!r}...")

# 1. Fewer strips.
patch("js/app.js",
  "const GENIE_ROWS = 16; /* Compiz default grid res is 100; 16 rows is smooth in a browser */",
  "const GENIE_ROWS = 11; /* Compiz default grid res is 100; 10 strips is smooth in a browser and a third fewer layers (Repair 9b) */")

# 2. No backdrop blur inside the animation clones + contain:paint.
OLD_CSS = """.genie-layer{position:fixed;inset:0;pointer-events:none;z-index:6000}
.genie-strip{position:absolute;overflow:hidden;will-change:transform;transform-origin:top left}
.genie-clip{flex:none}
.wob-layer{position:fixed;inset:0;pointer-events:none;z-index:6000}
.wob-tile{position:absolute;overflow:hidden;will-change:transform;transform-origin:top left}
.wob-clip{flex:none}"""
NEW_CSS = """.genie-layer{position:fixed;inset:0;pointer-events:none;z-index:6000}
.genie-strip{position:absolute;overflow:hidden;will-change:transform;transform-origin:top left;contain:paint}
.genie-clip{flex:none}
.wob-layer{position:fixed;inset:0;pointer-events:none;z-index:6000}
.wob-tile{position:absolute;overflow:hidden;will-change:transform;transform-origin:top left;contain:paint}
.wob-clip{flex:none}
/* Repair 9b: the animation clones must NOT carry the window's live backdrop
   blur — one blur per strip/tile, re-rendered every frame, is what made the
   whole OS stutter during an animation. A solid glass background reads the
   same at animation speed. */
.genie-strip .window,.wob-tile .window{backdrop-filter:none !important;-webkit-backdrop-filter:none !important;background:rgba(35,38,51,.94) !important}"""
patch("css/styles.css", OLD_CSS, NEW_CSS)

print("polish_repair9b_perf: ok")
