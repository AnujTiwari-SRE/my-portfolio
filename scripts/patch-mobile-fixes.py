#!/usr/bin/env python3
"""Mobile + iPad fixes (user, 2026-11-30, 7 screenshots).

1. Calendar "today" blue circle off-centre (image 1): the today span inherited
   `padding:5px 0` from `.cal-grid span`; with border-box that shrank the
   26px circle's content box to 16px while line-height stayed 26px, so the
   number sat low. Fix: padding:0 + flex centring.
2. Mobile window title overlaps min/max/close (image 2): `.win-title-text`
   reserved only `right:84px`, but the 44px mobile buttons need ~154px.
   Fix: right:158px on cover/phone so the title truncates with ellipsis.
3. Mobile home screen shows desktop icons (image 3): user wants only the
   dock on mobile. Fix: hide #desktop-icons on cover/phone.
4+6. Terminal input invisible on mobile + iPad (images 4, 6): the typed line
   sits at the window bottom, covered by the dock and the on-screen
   keyboard. Fix: detect the software keyboard via visualViewport and set
   body.kb-open — the dock hides, and windows extend to just above the
   keyboard (sheets on cover/phone; full sheet on fold/tablet too).
   Plus the terminal scrolls its output to the bottom on input focus.
5. CIAGO EDGE / Conky bar on mobile (image 5): user wants it gone on
   mobile. Fix: the Step 1 bottom-sheet rule becomes display:none.
7. Top bar overlap on wide screens (image 7): the clock was absolutely
   centred, so the left pills could run into it. Fix: make the top bar a
   3-column grid (1fr / auto / 1fr) with the clock a real centred grid
   item, and hide the left text labels up to 1399px so the left section
   always fits its track.

All replacements are asserted; the script exits non-zero if any needle
is missing, so a stale file fails loudly instead of half-patching.
"""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent

def patch(path, old, new, count=1):
    p = ROOT / path
    s = p.read_text()
    n = s.count(old)
    assert n == count, f"{path}: expected {count} occurrence(s) of {old[:60]!r}, found {n}"
    p.write_text(s.replace(old, new))
    print(f"patched {path}: {old[:50]!r} -> {new[:50]!r}")

# --- 1. calendar today circle: padding:0 + flex centring ---
patch('css/styles.css',
      '.cal-right .cal-grid .today{background:#3584e4;color:#fff;border-radius:50%;width:26px;height:26px;line-height:26px;margin:0 auto}',
      '.cal-right .cal-grid .today{background:#3584e4;color:#fff;border-radius:50%;width:26px;height:26px;line-height:26px;margin:0 auto;padding:0;display:flex;align-items:center;justify-content:center}')

# --- 7a. top bar: flex -> 3-column grid (clock becomes a real centred item) ---
patch('css/styles.css',
      '#topbar{height:36px;background:rgba(10,10,10,.62);border-bottom:1px solid rgba(255,255,255,.09);display:flex;align-items:center;gap:4px;padding:0 8px;position:relative;z-index:50;backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px)}',
      '#topbar{height:36px;background:rgba(10,10,10,.62);border-bottom:1px solid rgba(255,255,255,.09);display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:4px;padding:0 8px;position:relative;z-index:50;backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px)}')
patch('css/styles.css',
      '.tb-clock{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font-weight:600}',
      '.tb-clock{position:static;transform:none;justify-self:center;font-weight:600}')
patch('css/styles.css',
      '.tb-right{display:flex;align-items:center;margin-left:auto}',
      '.tb-right{display:flex;align-items:center;justify-self:end}')

# --- 7b. hide the left text labels up to 1399px (they ran into the clock) ---
patch('css/styles.css',
      '@media (max-width:1199px){ .tb-left .tb-label{display:none} }',
      '@media (max-width:1399px){ .tb-left .tb-label{display:none} }')

# --- 5. Conky bottom sheet on mobile -> hidden entirely ---
patch('css/styles.css',
      'body[data-vp="cover"] #conky,body[data-vp="phone"] #conky{display:block;left:12px;right:12px;top:auto;bottom:calc(96px + env(safe-area-inset-bottom));width:auto}',
      'body[data-vp="cover"] #conky,body[data-vp="phone"] #conky{display:none}')

# --- appended mobile rules: title offset, no desktop icons, keyboard-open ---
css = ROOT / 'css/styles.css'
s = css.read_text()
block = '''
/* ---- Mobile + iPad fixes (user, 2026-11-30) ---- */
/* 2. window title must clear the 44px mobile buttons (~154px on the right) */
body[data-vp="cover"] .win-title-text,body[data-vp="phone"] .win-title-text{right:158px}
/* 3. mobile home screen: no desktop icons, dock only */
body[data-vp="cover"] #desktop-icons,body[data-vp="phone"] #desktop-icons{display:none}
/* 4+6. software keyboard open: hide the dock so the terminal input is visible */
body.kb-open #dock{display:none}
body.kb-open[data-vp="cover"] .window{height:calc(100dvh - 30px - 12px)!important}
body.kb-open[data-vp="phone"] .window{height:calc(100dvh - 32px - 12px)!important}
body.kb-open[data-vp="fold"] .window,body.kb-open[data-vp="tablet"] .window{top:36px!important;left:0!important;width:100%!important;height:calc(100dvh - 36px - 12px)!important;max-width:100vw}
'''
assert 'Mobile + iPad fixes (user, 2026-11-30)' not in s
css.write_text(s.rstrip() + '\n' + block)
print('appended mobile-fixes CSS block')

# --- 4+6a. keyboard detection in applyViewportProfile ---
patch('js/app.js',
      "function applyViewportProfile(){\n  document.body.dataset.vp = viewportProfile();\n  document.body.dataset.dual = viewportIsDual() ? '1' : '';\n  clampWindows();\n}",
      "function applyViewportProfile(){\n  document.body.dataset.vp = viewportProfile();\n  document.body.dataset.dual = viewportIsDual() ? '1' : '';\n  // Software keyboard open (mobile/tablet): the visual viewport shrinks\n  // well below the layout viewport. Set kb-open so the dock hides and\n  // windows extend to just above the keys — the terminal input stays visible.\n  const vv = window.visualViewport;\n  document.body.classList.toggle('kb-open', !!vv && vv.height < window.innerHeight - 100);\n  clampWindows();\n}")

# --- 4+6b. terminal: scroll output to bottom when the input is focused ---
patch('js/app.js',
      "  inp.focus();\n  inp.oninput=()=>renderTermHL();",
      "  inp.addEventListener('focus',()=>{ const o=win.querySelector('#term-out'); if(o) o.scrollTop=o.scrollHeight; });\n  inp.focus();\n  inp.oninput=()=>renderTermHL();")

print('OK — all mobile fixes applied')
