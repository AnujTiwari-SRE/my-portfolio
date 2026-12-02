#!/usr/bin/env python3
"""Aero Phase 1 CSS patch: Aero taskbar (full-width bottom bar), bottom-anchored
popovers, live-aurora background rule, drop dead top-bar/dock rules.
Run from ~/workspace/ciago-os-portfolio."""
import sys

P = 'css/styles.css'
s = open(P).read()
def rep(old, new, count=1, optional=False):
    global s
    n = s.count(old)
    if n == 0:
        if optional:
            print('SKIP (optional):', old[:70].replace('\n','\\n')); return
        print('FAIL: not found:', old[:90].replace('\n','\\n')); sys.exit(1)
    if n != count:
        print(f'FAIL: found {n}x, expected {count}x:', old[:90].replace('\n','\\n')); sys.exit(1)
    s = s.replace(old, new)
    print('ok:', old[:60].replace('\n','\\n'))

# 1. The Aero taskbar replaces the hidden footer taskbar.
rep("#taskbar{display:none;height:40px;background:var(--panel);border-top:1px solid var(--border);align-items:center;gap:8px;padding:0 10px;z-index:50}",
"""#taskbar{display:flex;height:60px;background:var(--aero-taskbar,#1a2430);background:color-mix(in srgb,var(--aero-taskbar,#1a2430) 88%,transparent);border-top:1px solid rgba(255,255,255,.12);align-items:center;gap:10px;padding:0 12px;z-index:60;backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);box-shadow:0 -8px 32px rgba(0,0,0,.35)}
#taskbar-apps{display:flex;gap:4px;align-items:center;justify-content:center;flex:1;min-width:0;overflow-x:auto;scrollbar-width:none}
#taskbar-apps::-webkit-scrollbar{display:none}
#task-start{background:transparent;border:0;padding:6px;border-radius:12px;cursor:pointer;flex-shrink:0}
#task-start img{width:34px;height:34px;display:block;border-radius:10px}
#task-start:hover{background:rgba(255,255,255,.1)}
#task-search{display:flex;align-items:center;gap:8px;background:rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.12);border-radius:999px;color:var(--text-secondary,#9aa0aa);padding:8px 16px;font-size:13.5px;cursor:pointer;min-width:0;max-width:340px;flex-shrink:1}
#task-search:hover{background:rgba(0,0,0,.5);border-color:rgba(255,255,255,.2)}
#task-search .task-search-txt{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#task-copilot{display:flex;align-items:center;gap:6px;background:rgba(34,211,238,.12);border:1px solid rgba(34,211,238,.3);border-radius:999px;color:#a5f3fc;padding:8px 14px;font-size:13.5px;cursor:pointer;flex-shrink:0}
#task-copilot:hover{background:rgba(34,211,238,.2)}
#taskbar-right{display:flex;align-items:center;gap:10px;margin-left:auto;flex-shrink:0}
#taskbar-right #task-status{font-size:12px;white-space:nowrap}
#taskbar.taskbar-on-top{z-index:8001}
#taskbar .dock-item{width:48px;padding:2px 0 4px}
#taskbar .dock-item .ico svg,#taskbar .dock-item .ico img{width:38px;height:38px}""")

# 2. The floating dock is gone; its container rule becomes dead. Remove it.
rep("#dock{position:fixed;left:50%;bottom:10px;transform:translateX(-50%);width:auto;max-width:calc(100vw - 16px);padding:10px;display:flex;flex-direction:row;gap:6px;align-items:center;z-index:60;background:color-mix(in srgb,#222226 85%,transparent);border:1px solid rgba(255,255,255,.1);border-radius:20px;box-shadow:0 12px 32px rgba(0,0,0,.55);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);overflow-x:auto}\n",
    "")

# 3. Popovers open from the bottom taskbar now, not the top bar.
rep(".gnome-pop{position:fixed;top:44px;left:50%;transform:translateX(-50%);",
    ".gnome-pop{position:fixed;top:auto;bottom:68px;left:50%;transform:translateX(-50%);")
rep("#cc-panel{display:none;position:fixed;top:44px;right:8px;",
    "#cc-panel{display:none;position:fixed;top:auto;bottom:68px;right:8px;")
rep("#dock.dock-on-top{z-index:8001}", "#taskbar.taskbar-on-top{z-index:8001}")

# 4. Snap preview starts at the very top now (no top bar).
rep("#snap-preview{position:fixed;top:36px;bottom:0;", "#snap-preview{position:fixed;top:0;bottom:0;")

# 5. Keyboard-open hides the taskbar (was the dock).
rep("body.kb-open #dock{display:none}", "body.kb-open #taskbar{display:none}")

# 6. Live-aurora background rule (canvas waves over the aurora image).
rep('body[data-bg="aurora"]{background:#0d1526 url(/assets/bg-aurora.jpg) center/cover no-repeat fixed}',
    'body[data-bg="aurora"]{background:#0d1526 url(/assets/bg-aurora.jpg) center/cover no-repeat fixed}\nbody[data-bg="video-aurora"]{background:#0d1526 url(/assets/bg-aurora.jpg) center/cover no-repeat fixed}')

# 7. Safe-area + videobg rules: topbar/dock -> taskbar.
rep("#topbar{padding-left:max(8px,env(safe-area-inset-left));padding-right:max(8px,env(safe-area-inset-right))}\n#dock{bottom:max(10px,env(safe-area-inset-bottom))}\n#dock{scrollbar-width:none}",
    "#taskbar{padding-left:max(12px,env(safe-area-inset-left));padding-right:max(12px,env(safe-area-inset-right));padding-bottom:max(0px,env(safe-area-inset-bottom))}\n#taskbar-apps{scrollbar-width:none}")
rep("body[data-videobg=\"1\"] #topbar{backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}",
    "body[data-videobg=\"1\"] #taskbar{backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}")
rep("body[data-videobg=\"1\"] #dock{backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}",
    "", optional=True)
rep("body[data-videobg=\"1\"][data-theme=\"macos\"] #dock{backdrop-filter:blur(8px) saturate(1.4);-webkit-backdrop-filter:blur(8px) saturate(1.4)}",
    "", optional=True)

# 8. Small-screen media query: drop dead topbar/dock refs, keep the taskbar compact.
rep("@media (max-width:700px){#main{flex-direction:column}#dock{bottom:6px;padding:6px 8px;gap:6px}.dock-item{width:44px}.dock-item .ico svg,.dock-item .ico img{width:34px;height:34px}.window{left:0!important;top:0!important;width:100%!important;height:100%!important;min-width:0}#bg-emblem{font-size:48vw}#topbar{gap:2px;padding:0 4px}.tb-pill{padding:3px 6px}.menu>button{padding:3px 6px}#tray{gap:7px;padding:3px 8px}.menu[data-menu=\"places\"],.menu[data-menu=\"system\"]{display:none}.tb-label{display:none}}",
    "@media (max-width:700px){#main{flex-direction:column}#taskbar{height:54px;gap:6px;padding:0 8px}#task-search .task-search-txt{display:none}#task-copilot .task-search-txt{display:none}#taskbar-right #task-status{display:none}.dock-item{width:44px}.dock-item .ico svg,.dock-item .ico img{width:34px;height:34px}.window{left:0!important;top:0!important;width:100%!important;height:100%!important;min-width:0}#bg-emblem{font-size:48vw}.tb-pill{padding:3px 6px}#tray{gap:7px;padding:3px 8px}.tb-label{display:none}}")

open(P, 'w').write(s)
print('PATCH OK — styles.css updated')
