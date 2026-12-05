#!/usr/bin/env python3
"""Repair 47, part 6: CSS.
- The 8px dock sliver (Item 9): replaces the bump rules. Gradient strip,
  no glow (no drop-shadow), no grip, no animation. The hit area is 24px
  wide and full height (the sliver itself is pointer-events:none).
- Browser Aero layout (Item 8): .br-layout/.br-side/.br-main, the bookmarks
  bar, the start page (hero/greeting/search/feeds), the star/lock, the
  disabled back/forward state, the icon rail (tablet + collapsed desktop)
  and the phone overlay. The tab bar gets top padding now that it is the
  first row.
- DB Studio sidebar (Item 3): the sidebar becomes a flex column with a
  translucent dark-glass background (rgba(35,38,51,.72) - NO backdrop-filter,
  lag-free), the tree body scrolls, the footer/pill/icon buttons, the deeper
  indents (ind5 70px / ind6 84px) and the plan-SVG spacing.
- Project Hub terminal input (Item 1): .ph-term-line/.ph-term-prompt/.ph-term-in.
- NO backdrop-filter and NO @keyframes anywhere in the new section.
"""
P_CSS = '/home/hatch/workspace/ciago-os-portfolio/css/styles.css'
css = open(P_CSS, encoding='utf-8').read()
orig = css

def rep(old, new, msg):
    global css
    assert css.count(old) == 1, 'anchor not unique/found: ' + msg + ' (count=' + str(css.count(old)) + ')'
    css = css.replace(old, new, 1)

# --- the 8px sliver (replaces the bump rules) ---
rep(
    """#sd-edge{position:fixed;left:0;top:0;width:160px;height:100%;pointer-events:none;overflow:visible;z-index:39;filter:drop-shadow(0 0 8px rgba(34,211,238,.3));transition:opacity .3s}
#side-dock.open ~ #sd-edge{opacity:0}
#sd-edge-hit{position:fixed;left:0;top:0;width:46px;height:260px;z-index:41;cursor:grab;touch-action:none}
#sd-edge-hit:active{cursor:grabbing}
#side-dock.open ~ #sd-edge-hit{pointer-events:none}
#sd-edge-hit:focus-visible{outline:2px solid var(--green2);outline-offset:2px}""",
    """/* Repair 47: the dock opener is a thin 8px sliver peeking from the left edge
   (from the user's peeking-dock demo, in our gradient). No glow, no grip line,
   no animation - a static strip; hover opens the dock. */
#sd-edge{position:fixed;left:0;top:50%;transform:translateY(-50%);width:8px;height:calc(100vh - 32px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px));pointer-events:none;z-index:39;background:linear-gradient(180deg,#22d3ee,#8b5cf6);border-radius:0 4px 4px 0;transition:opacity .3s}
#side-dock.open ~ #sd-edge{opacity:0}
#sd-edge-hit{position:fixed;left:0;top:50%;transform:translateY(-50%);width:24px;height:calc(100vh - 32px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px));z-index:41;cursor:pointer}
#side-dock.open ~ #sd-edge-hit{pointer-events:none}
#sd-edge-hit:focus-visible{outline:2px solid var(--green2);outline-offset:2px}""",
    'sliver rules')

# --- the tab bar is now the first row, so it needs top padding ---
rep(
    """.br-tabs{display:flex;gap:4px;padding:0 12px 8px;flex-shrink:0;overflow-x:auto}""",
    """.br-tabs{display:flex;gap:4px;padding:10px 12px 8px;flex-shrink:0;overflow-x:auto}""",
    'br-tabs padding')

# --- the DB sidebar becomes a flex column with a translucent background ---
rep(
    """.db-side{width:200px;flex-shrink:0;overflow:auto;padding:12px;border-right:1px solid var(--border)}""",
    """.db-side{width:200px;flex-shrink:0;display:flex;flex-direction:column;overflow:hidden;padding:12px;border-right:1px solid var(--border);background:rgba(35,38,51,.72)}""",
    'db-side flex + translucent')
rep(
    """.db-tree .db-tbl{padding-left:42px}""",
    """.db-tree .db-tbl{padding-left:70px}""",
    'db-tbl indent')
rep(
    """.db-tree .db-col{padding-left:56px}""",
    """.db-tree .db-col{padding-left:84px}""",
    'db-col indent')

# --- the Repair 47 section, appended at the end of the file ---
css += """
/* ---------- Repair 47 - Browser Aero layout + DB Studio sidebar + Project Hub
   terminal input (no backdrop-filter, no @keyframes: lag-free) ---------- */
.br-layout{display:flex;flex:1;min-height:0;position:relative}
.br-side{width:220px;flex-shrink:0;overflow:auto;padding:12px;border-right:1px solid var(--border);background:rgba(255,255,255,.03)}
.br-main{flex:1;min-width:0;display:flex;flex-direction:column;overflow:hidden}
.br-side-sec{margin-bottom:18px}
.br-side-sec h3{display:flex;align-items:center;gap:8px;font-size:13px;margin:0 0 8px}
.br-side-sec h3 .ic{width:16px;height:16px;flex-shrink:0}
.br-side-sec p{font-size:12px;margin:0}
.br-side-it{display:flex;align-items:center;gap:8px;width:100%;text-align:left;background:none;border:0;color:var(--text);padding:5px 6px;border-radius:6px;cursor:pointer;font:inherit;font-size:12px}
.br-side-it:hover{background:rgba(34,211,238,.1);color:#22d3ee}
.br-side-it .br-ico{margin-right:0}
.br-side-it span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.br-secure-on{color:#4ade80;font-weight:700;font-size:13px;margin:0 0 4px}
.br-bmarks{display:flex;gap:6px;padding:0 12px 8px;overflow-x:auto;flex-shrink:0}
.br-bmark{display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,.05);border:1px solid var(--border);color:var(--text);border-radius:999px;padding:4px 10px 4px 4px;font-size:12px;cursor:pointer;white-space:nowrap;flex-shrink:0}
.br-bmark:hover{border-color:#22d3ee}
.br-bmark .br-ico{width:16px;height:16px;font-size:10px;margin:0}
.br-lock{display:inline-flex;align-items:center;color:var(--muted);flex-shrink:0}
.br-lock .ic{width:14px;height:14px}
.br-star svg{width:16px;height:16px}
.br-star.on{color:#fbbf24}
.br-star.on svg{fill:#fbbf24;stroke:#fbbf24}
.br-bar .btn:disabled{opacity:.45;cursor:default}
.br-home{padding:16px;overflow:auto}
.br-hero{margin-bottom:8px}
.br-greet{font-size:26px;font-weight:700}
.br-clock{color:var(--muted);margin:6px 0 12px;font-size:13px}
.br-search input{width:100%;max-width:560px;box-sizing:border-box;background:var(--panel);border:1px solid var(--border);color:var(--text);border-radius:999px;padding:11px 16px;font:inherit;font-size:14px;outline:none}
.br-search input:focus{border-color:#22d3ee}
.br-feeds{margin-top:20px}
.br-feeds h3{font-size:14px;margin:0 0 8px}
.br-feed{display:flex;flex-direction:column;gap:2px;background:rgba(255,255,255,.04);border:1px solid var(--border);border-radius:10px;padding:10px 12px;margin-bottom:8px}
.br-feed b{font-size:13px}
.br-feed span{color:var(--muted);font-size:12px}
.br-feed .btn{align-self:flex-start;margin-top:4px}
.br-tile .aero-ico{width:28px;height:28px;border-radius:8px}
/* icon rail: desktop when collapsed, tablet by default */
.br-side-collapsed .br-side{width:56px;padding:10px 6px}
.br-side-collapsed .br-side-lbl{display:none}
.br-side-collapsed .br-side-sec h3{justify-content:center}
.br-side-collapsed .br-side-it{justify-content:center;padding:6px}
.br-side-collapsed .br-side-it span:last-child{display:none}
.br-side-collapsed .br-side-sec p{display:none}
.br-side-collapsed .br-secure-on{display:none}
@media (max-width:1199px){
.br-side{width:56px;padding:10px 6px}
.br-side-lbl{display:none}
.br-side-sec h3{justify-content:center}
.br-side-it{justify-content:center;padding:6px}
.br-side-it span:last-child{display:none}
.br-side-sec p{display:none}
.br-secure-on{display:none}
.br-side-collapsed .br-side{display:none}
}
@media (max-width:479px){
.br-side{display:none;position:absolute;left:0;top:0;bottom:0;z-index:6;width:240px;padding:12px;background:rgba(35,38,51,.95);box-shadow:0 0 24px rgba(0,0,0,.5)}
.br-side-open .br-side{display:block}
.br-side-open .br-side .br-side-lbl{display:inline}
.br-side-open .br-side .br-side-sec h3{justify-content:flex-start}
.br-side-open .br-side .br-side-it{justify-content:flex-start;padding:5px 6px}
.br-side-open .br-side .br-side-it span:last-child{display:inline}
.br-side-open .br-side .br-side-sec p{display:block}
.br-side-open .br-side .br-secure-on{display:block}
.br-greet{font-size:22px}
}
/* DB Studio sidebar: the tree scrolls, the footer stays pinned at the bottom */
.db-side .db-tree-body{flex:1;min-height:0;overflow:auto}
.db-side #db-hist{flex-shrink:0;max-height:132px;overflow:auto}
.db-side h3{flex-shrink:0}
.db-ind5{padding-left:70px}
.db-ind6{padding-left:84px}
.db-side-foot{display:flex;flex-direction:column;gap:8px;margin-top:10px;padding-top:10px;border-top:1px solid var(--border);flex-shrink:0}
.db-side-icons{display:flex;gap:6px}
.db-side-ico{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;background:rgba(255,255,255,.06);border:1px solid var(--border);border-radius:8px;color:var(--text);cursor:pointer;padding:0}
.db-side-ico:hover{border-color:#22d3ee;color:#22d3ee}
.db-side-ico .ic{width:16px;height:16px}
.db-pill{font-size:11px;color:var(--muted);background:rgba(34,211,238,.1);border:1px solid rgba(34,211,238,.25);border-radius:999px;padding:5px 10px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.db-plan-svg{display:block;margin:4px 0 8px;max-width:100%;height:auto}
/* Project Hub live terminal input */
.ph-term-line{display:flex;align-items:center;gap:8px;background:#0f1117;border-radius:8px;padding:8px 12px;margin-top:8px}
.ph-term-prompt{color:#4ade80;font:12px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:nowrap;flex-shrink:0}
.ph-term-in{flex:1;min-width:0;background:transparent;border:0;outline:none;color:#e5e7eb;font:12px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.ph-term-in::placeholder{color:var(--muted)}
"""

assert css != orig, 'no change made'
open(P_CSS, 'w', encoding='utf-8').write(css)
print('Repair 47 part 6 (CSS) applied to css/styles.css')
