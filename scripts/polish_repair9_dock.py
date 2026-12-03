#!/usr/bin/env python3
"""Repair 9 (part 3): dock refinement (user 2026-12-03 22:17 IST — the Repair 8
glass handle still reads as a small odd pill). The handle becomes a proper
designed element: a gradient border (glass fill + blue->purple rim), a double
chevron (a clearer 'slide out' signal that fills the tab), a soft glow that
breathes gently, and a slightly larger, easier-to-hit capsule. The open panel
gets a soft top highlight for depth."""
import sys

def patch(path, old, new, count=1):
    s = open(path).read()
    assert s.count(old) == count, f"{path}: anchor not unique/found ({s.count(old)}): {old[:80]!r}"
    open(path, "w").write(s.replace(old, new, 1))
    print(f"  patched {path}: {old[:60]!r}...")

# Collapsed sliver 16px -> 18px.
patch("css/styles.css",
  "#side-dock{position:fixed;left:0;top:50%;transform:translate(calc(-100% + 16px),-50%);z-index:40;transition:transform .38s cubic-bezier(.34,1.25,.64,1)}",
  "#side-dock{position:fixed;left:0;top:50%;transform:translate(calc(-100% + 18px),-50%);z-index:40;transition:transform .38s cubic-bezier(.34,1.25,.64,1)}")

# Handle: gradient border, bigger capsule, breathing glow.
OLD_HANDLE = "#side-dock-handle{position:absolute;right:0;top:50%;transform:translateY(-50%);width:16px;height:76px;display:flex;align-items:center;justify-content:center;background:rgba(35,38,51,.72);backdrop-filter:blur(16px) saturate(1.4);-webkit-backdrop-filter:blur(16px) saturate(1.4);border:1px solid rgba(255,255,255,.14);border-left:0;border-radius:0 12px 12px 0;box-shadow:0 4px 18px rgba(0,0,0,.45),0 0 16px rgba(53,132,228,.22);z-index:2;pointer-events:none}"
NEW_HANDLE = "#side-dock-handle{position:absolute;right:0;top:50%;transform:translateY(-50%);width:18px;height:88px;display:flex;align-items:center;justify-content:center;border:1px solid transparent;border-left:0;border-radius:0 14px 14px 0;background:linear-gradient(rgba(35,38,51,.78),rgba(35,38,51,.78)) padding-box,linear-gradient(180deg,#3584e4,#7c5cff) border-box;backdrop-filter:blur(16px) saturate(1.4);-webkit-backdrop-filter:blur(16px) saturate(1.4);box-shadow:0 4px 18px rgba(0,0,0,.45),0 0 16px rgba(53,132,228,.28);z-index:2;pointer-events:none;animation:dockGlow 3.2s ease-in-out infinite}"
patch("css/styles.css", OLD_HANDLE, NEW_HANDLE)

# The 2px accent line is gone (the gradient border replaces it); the chevron
# becomes a double chevron and nudges right on hover.
OLD_CHEV = """#side-dock-handle::before{content:'';position:absolute;right:0;top:12px;bottom:12px;width:2px;border-radius:2px;background:linear-gradient(180deg,#3584e4,#7c5cff);opacity:.85}
#side-dock-handle svg{width:10px;height:14px;color:rgba(255,255,255,.85);transition:transform .3s ease}
#side-dock.open #side-dock-handle svg{transform:rotate(180deg)}
#side-dock:hover #side-dock-handle{box-shadow:0 4px 18px rgba(0,0,0,.45),0 0 24px rgba(53,132,228,.45)}"""
NEW_CHEV = """#side-dock-handle svg{width:12px;height:14px;color:rgba(255,255,255,.92);transition:transform .3s ease}
#side-dock.open #side-dock-handle svg{transform:rotate(180deg)}
#side-dock:hover #side-dock-handle{box-shadow:0 4px 18px rgba(0,0,0,.45),0 0 26px rgba(53,132,228,.5)}
#side-dock:hover #side-dock-handle svg{transform:translateX(1px)}
#side-dock.open:hover #side-dock-handle svg{transform:rotate(180deg) translateX(1px)}
@keyframes dockGlow{0%,100%{box-shadow:0 4px 18px rgba(0,0,0,.45),0 0 14px rgba(53,132,228,.22)}50%{box-shadow:0 4px 18px rgba(0,0,0,.45),0 0 24px rgba(124,92,255,.38)}}"""
patch("css/styles.css", OLD_CHEV, NEW_CHEV)

# Panel: a soft top highlight for depth.
patch("css/styles.css",
  "#side-dock-items{display:flex;flex-direction:column;gap:10px;align-items:center;background:rgba(35,38,51,.78);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);border:1px solid rgba(255,255,255,.16);border-left:0;border-radius:0 20px 20px 0;padding:14px 10px 12px;box-shadow:0 12px 32px rgba(0,0,0,.45)}",
  "#side-dock-items{display:flex;flex-direction:column;gap:10px;align-items:center;background:rgba(35,38,51,.78);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);border:1px solid rgba(255,255,255,.16);border-left:0;border-radius:0 20px 20px 0;padding:14px 10px 12px;box-shadow:0 12px 32px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.1)}")

# HTML: single chevron -> double chevron.
patch("index.html",
  '<svg viewBox="0 0 10 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 2l5 5-5 5"/></svg>',
  '<svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 2l4 5-4 5"/><path d="M8 2l4 5-4 5"/></svg>')

print("polish_repair9_dock: ok")
