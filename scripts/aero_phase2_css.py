#!/usr/bin/env python3
"""Aero Phase 2 CSS patch: glass windows + traffic lights (left), toasts to the
bottom-right, small-profile sheet rules lose the old top-bar offset, and the
Files side preview pane. Run from ~/workspace/ciago-os-portfolio."""
import sys

P = 'css/styles.css'
s = open(P).read()
def rep(old, new, count=1):
    global s
    n = s.count(old)
    if n == 0:
        print('FAIL: not found:', old[:90].replace('\n','\\n')); sys.exit(1)
    if n != count:
        print(f'FAIL: found {n}x, expected {count}x:', old[:90].replace('\n','\\n')); sys.exit(1)
    s = s.replace(old, new)
    print('ok:', old[:60].replace('\n','\\n'))

# ---------- Aero glass windows ----------
rep(".window{position:absolute;background:#1e1e22;border:1px solid #38383f;border-radius:14px;box-shadow:0 20px 50px rgba(0,0,0,.65);display:flex;flex-direction:column;min-width:320px;min-height:200px;max-width:calc(100vw - 16px);max-height:calc(100vh - 96px);overflow:hidden;transition:box-shadow .2s ease}",
    ".window{position:absolute;background:rgba(35,38,51,.88);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);border:1px solid rgba(255,255,255,.16);border-radius:10px;box-shadow:0 20px 50px rgba(0,0,0,.65);display:flex;flex-direction:column;min-width:320px;min-height:200px;max-width:calc(100vw - 16px);max-height:calc(100vh - 96px);overflow:hidden;transition:box-shadow .2s ease}")
rep(".win-title{height:40px;background:#2a2a2f;display:flex;align-items:stretch;gap:0;padding:0;cursor:grab;flex-shrink:0;user-select:none;border-bottom:1px solid rgba(0,0,0,.35);position:relative}",
    ".win-title{height:42px;background:rgba(38,45,55,.7);display:flex;align-items:stretch;gap:0;padding:0;cursor:grab;flex-shrink:0;user-select:none;border-bottom:1px solid rgba(255,255,255,.08);position:relative}")
rep(".win-title-text{position:absolute;left:56px;right:84px;top:0;bottom:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:700;display:flex;align-items:center;justify-content:center}",
    ".win-title-text{position:absolute;left:64px;right:12px;top:0;bottom:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:700;display:flex;align-items:center;justify-content:center}")

# ---------- Traffic lights on the left (Aero colours, 14px) ----------
rep(".win-btns{display:flex;gap:6px;align-items:center;flex-shrink:0;margin-left:auto;padding-right:10px}",
    ".win-btns{display:flex;gap:8px;align-items:center;flex-shrink:0;position:absolute;left:12px;top:0;bottom:0;margin-left:0;padding-right:0}")
rep(""".win-btns button{background:rgba(255,255,255,.08);color:var(--text);border:0;width:24px;height:24px;font-size:12px;line-height:1;display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer;border-radius:50%}
.win-btns button svg{width:14px;height:14px}
.win-btns button.min:hover,.win-btns button.max:hover{background:rgba(255,255,255,.18)}
.win-btns button.close:hover{background:#e81123;color:#fff}
.win-btns button:active{opacity:.75}""",
""".win-btns button{background:rgba(255,255,255,.08);color:var(--text);border:0;width:14px;height:14px;font-size:10px;line-height:1;display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer;border-radius:50%;font-weight:700}
.win-btns button svg{display:none}
.win-btns button.close{background:#FC665A}
.win-btns button.min{background:#F8C235}
.win-btns button.max{background:#34C542}
.win-btns button::after{content:'';color:rgba(0,0,0,.55);opacity:0}
.win-title:hover .win-btns button::after{opacity:1}
.win-btns button.close::after{content:'×'}
.win-btns button.min::after{content:'−'}
.win-btns button.max::after{content:'+'}
.win-btns button:active{opacity:.75}
.win-btns .close{order:1}.win-btns .min{order:2}.win-btns .max{order:3}""")

# ---------- Toasts: bottom-right, above the taskbar ----------
rep("#toasts{position:fixed;top:44px;left:50%;transform:translateX(-50%);z-index:9500;display:flex;flex-direction:column;gap:8px;align-items:center;pointer-events:none;width:min(480px,92vw)}",
    "#toasts{position:fixed;bottom:68px;right:12px;left:auto;transform:none;z-index:9500;display:flex;flex-direction:column;gap:8px;align-items:flex-end;pointer-events:none;width:min(480px,92vw)}")

# ---------- Small-profile sheets: no top bar any more ----------
rep("body[data-vp=\"cover\"] .window{left:0!important;top:30px!important;width:100%!important;max-width:100vw;height:calc(100dvh - 30px - 60px)!important;max-height:none;min-width:0;border-radius:16px 16px 0 0}",
    "body[data-vp=\"cover\"] .window{left:0!important;top:0!important;width:100%!important;max-width:100vw;height:calc(100dvh - 60px)!important;max-height:none;min-width:0;border-radius:16px 16px 0 0}")
rep("body[data-vp=\"phone\"] .window{left:0!important;top:32px!important;width:100%!important;max-width:100vw;height:calc(100dvh - 32px - 66px)!important;max-height:none;min-width:0;border-radius:16px 16px 0 0}",
    "body[data-vp=\"phone\"] .window{left:0!important;top:0!important;width:100%!important;max-width:100vw;height:calc(100dvh - 66px)!important;max-height:none;min-width:0;border-radius:16px 16px 0 0}")
rep("body.kb-open[data-vp=\"cover\"] .window{height:calc(100dvh - 30px - 12px)!important}",
    "body.kb-open[data-vp=\"cover\"] .window{height:calc(100dvh - 12px)!important}")
rep("body.kb-open[data-vp=\"phone\"] .window{height:calc(100dvh - 32px - 12px)!important}",
    "body.kb-open[data-vp=\"phone\"] .window{height:calc(100dvh - 12px)!important}")
rep("body.kb-open[data-vp=\"fold\"] .window,body.kb-open[data-vp=\"tablet\"] .window{top:36px!important;left:0!important;width:100%!important;height:calc(100dvh - 36px - 12px)!important;max-width:100vw}",
    "body.kb-open[data-vp=\"fold\"] .window,body.kb-open[data-vp=\"tablet\"] .window{top:0!important;left:0!important;width:100%!important;height:calc(100dvh - 12px)!important;max-width:100vw}")

# ---------- Files preview pane ----------
s += """
/* ---------- Files preview pane (Aero Phase 2) ---------- */
.file-preview{width:35%;min-width:260px;flex-shrink:0;background:#1D1F26;border-left:1px solid rgba(255,255,255,.08);padding:12px;overflow:auto;display:flex;flex-direction:column;gap:12px}
.file-item.selected{background:#383F49}
.pv-empty{color:var(--muted);text-align:center;padding:32px 8px;line-height:1.5}
.pv-codebox{background:#2C333D;border-radius:12px;padding:10px 12px;max-height:220px;overflow:auto;flex-shrink:0}
.pv-codebox pre{margin:0;font-family:var(--mono,monospace);font-size:12px;line-height:1.55;white-space:pre-wrap;word-break:break-word;color:#E6E6E6}
.pv-ln{display:inline-block;width:28px;margin-right:8px;text-align:right;color:#6B7280;user-select:none}
.pv-code{white-space:pre-wrap}
.syn-pre{color:#ED90C7}.syn-str{color:#E5965D}.syn-kw{color:#62ACDD}.syn-fn{color:#E0DE71}.syn-const{color:#72C2DD}
.pv-head{display:flex;gap:10px;align-items:center}
.pv-head .pv-ico svg{width:28px;height:28px}
.pv-head b{display:block;font-size:16px}
.pv-head span{display:block;color:var(--muted);font-size:12px;margin-top:2px}
.file-preview h3{margin:0;font-size:13px;color:var(--text)}
.pv-info{display:flex;flex-direction:column}
.pv-row{display:flex;justify-content:space-between;gap:12px;padding:5px 0;border-bottom:1px solid rgba(255,255,255,.06);font-size:13px}
.pv-row>span:first-child{color:var(--muted)}
.pv-row>span:last-child{color:#fff;text-align:right;word-break:break-word}
.pv-gitdot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#34C542;margin-right:6px}
.pv-actions{display:flex;gap:8px;flex-wrap:wrap}
.pv-hint{color:var(--muted);font-size:12px;text-align:center;margin:0}
body[data-vp="phone"] .file-preview{width:100%;min-width:0;border-left:0;border-top:1px solid rgba(255,255,255,.08)}
"""

open(P, 'w').write(s)
print('PATCH OK — styles.css updated')
