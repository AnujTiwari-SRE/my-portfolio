#!/usr/bin/env python3
"""Repair 8 (part 2): dock redesign + overview button + overview overlay.

The user (2026-12-03 21:53 IST, screenshot) said the left dock looks odd:
the old handle was a loud saturated blue->purple gradient block stuck on
a dark pill. New design: the handle is frosted glass, the same material
as the dock panel, with only a thin 2px gradient accent line and a crisp
SVG chevron (flips direction when the dock is open). The panel gets a
caption + divider + icon hover glow. Also adds the Overview button to
the taskbar and the #overview overlay the animations need.
"""
import sys

def patch(path, old, new, count=1):
    s = open(path).read()
    assert s.count(old) == count, f"{path}: anchor not unique/found ({s.count(old)}): {old[:70]!r}"
    open(path, "w").write(s.replace(old, new, 1))
    print(f"  patched {path}: {old[:50]!r}...")

# ---------- css/styles.css ----------
OLD_DOCK = """#side-dock{position:fixed;left:0;top:50%;transform:translate(calc(-100% + 12px),-50%);z-index:40;transition:transform .28s cubic-bezier(.2,.8,.25,1)}
#side-dock-handle{position:absolute;right:0;top:50%;transform:translateY(-50%);width:12px;height:64px;display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:700;color:#fff;background:linear-gradient(180deg,#3584e4,#7c5cff);border-radius:0 8px 8px 0;box-shadow:0 0 14px rgba(53,132,228,.8);z-index:2;pointer-events:none}
#side-dock::after{content:'';position:absolute;left:100%;top:-12px;bottom:-12px;width:18px}
#side-dock.open{transform:translate(0,-50%)}
#side-dock-items{display:flex;flex-direction:column;gap:10px;align-items:center;background:rgba(35,38,51,.78);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);border:1px solid rgba(255,255,255,.16);border-left:0;border-radius:0 20px 20px 0;padding:12px 10px;box-shadow:0 8px 24px rgba(0,0,0,.35)}"""
NEW_DOCK = """#side-dock{position:fixed;left:0;top:50%;transform:translate(calc(-100% + 16px),-50%);z-index:40;transition:transform .38s cubic-bezier(.34,1.25,.64,1)}
#side-dock-handle{position:absolute;right:0;top:50%;transform:translateY(-50%);width:16px;height:76px;display:flex;align-items:center;justify-content:center;background:rgba(35,38,51,.72);backdrop-filter:blur(16px) saturate(1.4);-webkit-backdrop-filter:blur(16px) saturate(1.4);border:1px solid rgba(255,255,255,.14);border-left:0;border-radius:0 12px 12px 0;box-shadow:0 4px 18px rgba(0,0,0,.45),0 0 16px rgba(53,132,228,.22);z-index:2;pointer-events:none}
#side-dock-handle::before{content:'';position:absolute;right:0;top:12px;bottom:12px;width:2px;border-radius:2px;background:linear-gradient(180deg,#3584e4,#7c5cff);opacity:.85}
#side-dock-handle svg{width:10px;height:14px;color:rgba(255,255,255,.85);transition:transform .3s ease}
#side-dock.open #side-dock-handle svg{transform:rotate(180deg)}
#side-dock:hover #side-dock-handle{box-shadow:0 4px 18px rgba(0,0,0,.45),0 0 24px rgba(53,132,228,.45)}
#side-dock::after{content:'';position:absolute;left:100%;top:-12px;bottom:-12px;width:18px}
#side-dock.open{transform:translate(0,-50%)}
#side-dock-items{display:flex;flex-direction:column;gap:10px;align-items:center;background:rgba(35,38,51,.78);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);border:1px solid rgba(255,255,255,.16);border-left:0;border-radius:0 20px 20px 0;padding:14px 10px 12px;box-shadow:0 12px 32px rgba(0,0,0,.45)}
.sd-cap{font-size:10px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:rgba(255,255,255,.45);margin:0 0 2px}
.sd-cap-sep{width:56px;height:1px;background:rgba(255,255,255,.12);margin-bottom:2px}
.sd-item:hover .sd-ico img,.sd-item:hover .sd-ico .aero-ico{filter:drop-shadow(0 0 10px rgba(53,132,228,.55))}"""
patch("css/styles.css", OLD_DOCK, NEW_DOCK)

# Remove the old CSS-driven open/close/genie animations (JS drives them now).
OLD_ANIM = """.window{animation:winIn .38s cubic-bezier(0.22,1,0.36,1)}
@keyframes winIn{from{opacity:0;transform:scale(.96) translateY(10px)}to{opacity:1;transform:scale(1) translateY(0)}}
.window.closing{animation:winOut .18s cubic-bezier(0.22,1,0.36,1) forwards}
@keyframes winOut{to{opacity:0;transform:scale(.96) translateY(8px)}}
.window.genie{transition:transform .45s cubic-bezier(0.22,1,0.36,1),opacity .45s;transform:translateY(38vh) scale(.06);opacity:0;transform-origin:50% 100%}"""
NEW_ANIM = """/* Repair 8: open/close/minimize are driven by JS (WAAPI + rAF) so they stay
   interruptible — no CSS winIn/winOut/genie animations any more. */"""
patch("css/styles.css", OLD_ANIM, NEW_ANIM)

# Overview + taskbar overview button styles (append near the dock rules).
ANCHOR = ".sd-item:focus-visible{outline:2px solid #3584e4}"
ADD = """.sd-item:focus-visible{outline:2px solid #3584e4}
.task-ov-btn{display:flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:999px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);color:var(--text);cursor:pointer;flex-shrink:0}
.task-ov-btn:hover{background:rgba(255,255,255,.12)}
.task-ov-btn.active{background:rgba(53,132,228,.25);border-color:rgba(53,132,228,.55)}
.task-ov-btn svg{width:16px;height:16px}
#overview{position:fixed;left:0;right:0;top:0;bottom:60px;z-index:4999;background:rgba(8,10,16,.55);backdrop-filter:blur(8px) saturate(1.2);-webkit-backdrop-filter:blur(8px) saturate(1.2)}
.ov-top{position:absolute;top:18px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:8px;z-index:2}
#ov-search{width:min(420px,80vw);padding:10px 18px;border-radius:999px;border:1px solid rgba(255,255,255,.18);background:rgba(35,38,51,.85);color:var(--text);font-size:14px;text-align:center;outline:none}
#ov-search:focus{border-color:rgba(53,132,228,.7);box-shadow:0 0 0 3px rgba(53,132,228,.25)}
.ov-hint{font-size:12px;color:rgba(255,255,255,.55)}
#ov-labels{position:absolute;inset:0;pointer-events:none}
.ov-label{position:absolute;transform:translate(-50%,0);display:flex;flex-direction:column;align-items:center;gap:4px;pointer-events:auto;cursor:pointer;background:transparent;border:0;color:var(--text);font:inherit;padding:0}
.ov-label .ov-ico{width:28px;height:28px;border-radius:8px;display:flex;align-items:center;justify-content:center}
.ov-label .ov-ico .aero-ico{width:28px;height:28px;border-radius:8px}
.ov-label .ov-ico img{width:28px;height:28px;object-fit:contain}
.ov-label span{font-size:12px;font-weight:600;text-shadow:0 1px 4px rgba(0,0,0,.8);max-width:180px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.window.ov{will-change:transform;cursor:pointer}
.window.ov .win-title{cursor:pointer}"""
patch("css/styles.css", ANCHOR, ADD)

# ---------- index.html ----------
OLD_HANDLE = """<div id="side-dock-handle" aria-hidden="true">›</div>"""
NEW_HANDLE = """<div id="side-dock-handle" aria-hidden="true"><svg viewBox="0 0 10 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 2l5 5-5 5"/></svg></div>"""
patch("index.html", OLD_HANDLE, NEW_HANDLE)

OLD_COPILOT = """    <button id="task-copilot" title="Copilot — AI help about this portfolio">"""
NEW_COPILOT = """    <button id="task-overview" class="task-ov-btn" title="Overview — switch windows"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/></svg></button>
    <button id="task-copilot" title="Copilot — AI help about this portfolio">"""
patch("index.html", OLD_COPILOT, NEW_COPILOT)

OLD_FOOTER = """  </div>
  <footer id="taskbar">"""
NEW_FOOTER = """  </div>
  <div id="overview" style="display:none" role="dialog" aria-label="Overview — all windows">
    <div class="ov-top"><input id="ov-search" placeholder="Type to search windows…" aria-label="Search windows"><span class="ov-hint">Click a window to switch · Esc to close</span></div>
    <div id="ov-labels"></div>
  </div>
  <footer id="taskbar">"""
patch("index.html", OLD_FOOTER, NEW_FOOTER)

print("polish_repair8_dock: ok")
