#!/usr/bin/env python3
"""Repair 30 (2026-12-04): dock opener redesign from the user's sketch.

The user sent the sketch (image-b2820cdc.png) and confirmed it is still
pending. The opener becomes a slim curved vertical bar (like a tall
parenthesis ")") with a chevron (>) in the centre. The user corrected
(2026-12-04 16:15 IST): NO circles (the two blue circles in the sketch are
not there) and the arrow is a chevron (>), not a line arrow. So: curved bar
+ chevron only, no text, no circles. This replaces the Repair 28 gradient
capsule opener.

Design (our colours preserved — Ciago Aero cyan #22d3ee / violet #8b5cf6):
- The handle button becomes transparent (no capsule background, no gradient
  border, no blur rectangle). Its box stays 36px x 132px so the hit area
  and position do not change.
- One SVG (viewBox 0 0 36 132) draws both parts:
  * the curved bar: a quadratic path M24 8 Q34 66 24 124 (a ")" shape,
    peaking at x~29, y=66), stroked with a vertical cyan->violet gradient
    (sdHandleGrad), width 4.5, round caps.
  * the chevron: M7 59 L15 66 L7 73 (a ">" shape), stroked with
    currentColor (cyan, white on hover, accent when pinned), width 2.5.
- Behaviour kept intact: click still toggles the pin (aria-label
  "Keep sidebar open" / "Unpin sidebar" is the pin affordance for screen
  readers now that the text label is gone), the chevron still flips 180deg
  when the dock is open, the breathe glow still pulses while collapsed
  (now a drop-shadow glow around the bar, since there is no capsule to
  box-shadow), the nudge still runs, the handle still hides while the icon
  menu is open, and reduced-motion still disables both animations.
- The .sd-tab-lbl spans (Desktop / Pin open) are removed from the markup
  and their CSS rules are removed. The JS label textContent update is
  removed (the aria-label update stays).
- The handle is removed from the two backdrop-filter blur rules (a
  transparent button must not leave a blurred rectangle on the wallpaper).

Run: python3 scripts/polish_repair30_dock_opener_curved_bar.py
Then: node --check js/app.js && node --check scripts/kv-worker.js &&
      node --check tests/test.js && node --test tests/test.js
      (and the same with ~/workspace/tools/node20/bin/node)
"""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent


def replace(path, old, new, count=1):
    p = ROOT / path
    s = p.read_text()
    n = s.count(old)
    assert n == count, f"{path}: expected {count} occurrence(s) of {old[:80]!r}..., found {n}"
    p.write_text(s.replace(old, new))


Q = chr(39)

# ---------------------------------------------------------------- index.html
# Replace the capsule handle (chevron svg + two text labels) with the
# curved-bar + chevron SVG.
old_handle = (
    '<button id="side-dock-handle" aria-label="Keep sidebar open" aria-expanded="false">'
    '<svg viewBox="0 0 10 14" fill="none" stroke="currentColor" stroke-width="2" '
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    '<path d="M2 2l5 5-5 5"/></svg>'
    '<span class="sd-tab-lbl c">Desktop</span>'
    '<span class="sd-tab-lbl o">Pin open</span></button>'
)
new_handle = (
    '<button id="side-dock-handle" aria-label="Keep sidebar open" aria-expanded="false">'
    '<svg viewBox="0 0 36 132" aria-hidden="true">'
    '<defs><linearGradient id="sdHandleGrad" x1="0" y1="0" x2="0" y2="1">'
    '<stop offset="0" stop-color="#22d3ee"/><stop offset="1" stop-color="#8b5cf6"/>'
    '</linearGradient></defs>'
    '<path d="M24 8 Q34 66 24 124" fill="none" stroke="url(#sdHandleGrad)" '
    'stroke-width="4.5" stroke-linecap="round"/>'
    '<path d="M7 59 L15 66 L7 73" fill="none" stroke="currentColor" '
    'stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button>'
)
replace('index.html', old_handle, new_handle)

# ---------------------------------------------------------------- css
# (1) The handle button: transparent, no capsule, no border, no blur.
replace('css/styles.css',
    '#side-dock-handle{position:absolute;left:calc(100% + 8px);top:50%;transform:translateY(-50%);width:36px;height:132px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;border:0;cursor:pointer;color:#22d3ee;background:rgba(35,38,51,.55);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);border-radius:16px;box-shadow:0 10px 24px -8px rgba(0,0,0,.7),0 0 18px rgba(34,211,238,.22);font:inherit;transition:background .2s,color .2s,box-shadow .4s;z-index:2}',
    '#side-dock-handle{position:absolute;left:calc(100% + 8px);top:50%;transform:translateY(-50%);width:36px;height:132px;display:flex;align-items:center;justify-content:center;border:0;padding:0;cursor:pointer;color:#22d3ee;background:transparent;box-shadow:none;font:inherit;transition:color .2s;z-index:2}')

# (2) Remove the ::before gradient border (the capsule is gone).
replace('css/styles.css',
    "#side-dock-handle::before{content:'';position:absolute;inset:0;border-radius:inherit;padding:1px;pointer-events:none;background:linear-gradient(160deg,rgba(34,211,238,.9),rgba(255,255,255,.12) 40%,rgba(139,92,246,.9));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)}\n",
    '')

# (3) Hover: the chevron brightens and the bar glows (no background to tint).
replace('css/styles.css',
    '#side-dock-handle:hover{color:#fff;background:rgba(34,211,238,.28)}',
    '#side-dock-handle:hover{color:#fff}\n#side-dock-handle:hover svg{filter:drop-shadow(0 0 6px rgba(34,211,238,.9))}')

# (4) The svg now fills the whole handle box (it draws the bar + chevron).
replace('css/styles.css',
    '#side-dock-handle svg{width:12px;height:16px;transition:transform .5s cubic-bezier(.22,1,.36,1)}',
    '#side-dock-handle svg{width:36px;height:132px;transition:transform .5s cubic-bezier(.22,1,.36,1)}')

# (5) Remove the .sd-tab-lbl rules (the text labels are gone).
replace('css/styles.css',
    ".sd-tab-lbl{writing-mode:vertical-rl;font-size:12px;font-weight:600;letter-spacing:.16em;white-space:nowrap}\n"
    ".sd-tab-lbl.o{display:none}\n"
    "#side-dock.open .sd-tab-lbl.c{display:none}\n"
    "#side-dock.open .sd-tab-lbl.o{display:block}\n",
    '')

# (6) Breathe becomes a drop-shadow glow around the bar (no capsule to
# box-shadow any more). The nudge is unchanged.
replace('css/styles.css',
    "@keyframes sd-breathe{50%{box-shadow:0 0 0 1px rgba(34,211,238,.75),0 0 30px 2px rgba(34,211,238,.6),0 0 44px 4px rgba(139,92,246,.35)}}",
    "@keyframes sd-breathe{50%{filter:drop-shadow(0 0 8px rgba(34,211,238,.75)) drop-shadow(0 0 20px rgba(139,92,246,.4))}}")

# (7) The handle no longer gets a backdrop-filter blur (transparent buttons
# must not leave a blurred rectangle on the wallpaper).
replace('css/styles.css',
    '  .window,.ag-panel,#action-center,#search-box,#copilot-popover,#side-dock-panel,#side-dock-handle{backdrop-filter:blur(12px) saturate(1.2);-webkit-backdrop-filter:blur(12px) saturate(1.2)}',
    '  .window,.ag-panel,#action-center,#search-box,#copilot-popover,#side-dock-panel{backdrop-filter:blur(12px) saturate(1.2);-webkit-backdrop-filter:blur(12px) saturate(1.2)}')
replace('css/styles.css',
    '  #side-dock-panel,#side-dock-handle{backdrop-filter:blur(8px) saturate(1.2);-webkit-backdrop-filter:blur(8px) saturate(1.2)}',
    '  #side-dock-panel{backdrop-filter:blur(8px) saturate(1.2);-webkit-backdrop-filter:blur(8px) saturate(1.2)}')

# ---------------------------------------------------------------- js
# Remove the label textContent update (no label any more). The aria-label
# update stays — it is the pin affordance now.
replace('js/app.js',
    " tab.setAttribute('aria-label', dockPinned?'Unpin sidebar':'Keep sidebar open'); const lbl=tab.querySelector('.sd-tab-lbl.o'); if(lbl) lbl.textContent=dockPinned?'Unpin':'Pin open';",
    " tab.setAttribute('aria-label', dockPinned?'Unpin sidebar':'Keep sidebar open');")

# ---------------------------------------------------------------- tests
# (a) The Repair 28 gradient-border test is replaced: the opener is now a
# curved bar + chevron, no capsule border.
replace('tests/test.js',
    '    assert.ok(css.includes("#side-dock-handle::before{content:' + Q + Q + ';position:absolute;inset:0;border-radius:inherit;padding:1px;pointer-events:none;background:linear-gradient(160deg,rgba(34,211,238,.9),rgba(255,255,255,.12) 40%,rgba(139,92,246,.9));"), ' + Q + 'the opener has a 1px gradient border in our cyan->violet (Repair 28: full UI refactoring of the dock opener)' + Q + ');',
    '    assert.ok(!css.includes("#side-dock-handle::before"), ' + Q + 'the capsule gradient border is gone (Repair 30: curved bar opener)' + Q + ');\n'
    '    assert.ok(html.includes("id=" + Q + "sdHandleGrad" + Q + "") && html.includes("M24 8 Q34 66 24 124") && html.includes("url(#sdHandleGrad)"), ' + Q + 'the opener is a slim curved bar (a tall parenthesis) in our cyan->violet gradient (Repair 30)' + Q + ');\n'
    '    assert.ok(html.includes("M7 59 L15 66 L7 73"), ' + Q + 'the opener has a chevron (>) in the centre, no circles, no line arrow (Repair 30)' + Q + ');',
    count=1)

# (b) The labels test is replaced: no text labels any more.
replace('tests/test.js',
    '    assert.ok(html.includes(' + Q + 'id="side-dock-handle"' + Q + ') && html.includes(' + Q + 'class="sd-tab-lbl c"' + Q + ') && html.includes(' + Q + 'class="sd-tab-lbl o"' + Q + '), ' + Q + 'the collapse tab carries the vertical Desktop / Pin open labels' + Q + ');',
    '    assert.ok(html.includes(' + Q + 'id="side-dock-handle"' + Q + ') && !html.includes(' + Q + 'sd-tab-lbl' + Q + ') && !css.includes(' + Q + '.sd-tab-lbl{' + Q + '), ' + Q + 'the opener has no text labels and no circles (Repair 30: curved bar + chevron only)' + Q + ');',
    count=1)

# (c) The coarse-pointer blur test: the handle no longer gets the blur.
replace('tests/test.js',
    '    assert.ok(mq.includes(' + Q + '#side-dock-panel,#side-dock-handle{backdrop-filter:blur(8px)' + Q + '), ' + Q + 'the dock panel and handle drop to blur(8px) on touch' + Q + ');',
    '    assert.ok(mq.includes(' + Q + '#side-dock-panel{backdrop-filter:blur(8px)' + Q + ') && !mq.includes(' + Q + '#side-dock-panel,#side-dock-handle{backdrop-filter:blur(8px)' + Q + '), ' + Q + 'the dock panel drops to blur(8px) on touch; the transparent handle gets no blur rectangle (Repair 30)' + Q + ');',
    count=1)

# (d) The 36px-wide test: the opener is still 36px wide, but the reason is
# the bar + chevron, not a label.
replace('tests/test.js',
    '      assert.ok(css.includes(' + Q + '#side-dock-handle{position:absolute;left:calc(100% + 8px);top:50%;transform:translateY(-50%);width:36px;height:132px;' + Q + '), ' + Q + 'the opener is 36px wide now, so the label and chevron have proper padding' + Q + ');',
    '      assert.ok(css.includes(' + Q + '#side-dock-handle{position:absolute;left:calc(100% + 8px);top:50%;transform:translateY(-50%);width:36px;height:132px;' + Q + ') && css.includes(' + Q + '#side-dock-handle svg{width:36px;height:132px;' + Q + '), ' + Q + 'the opener is still 36px wide and its svg fills the box, so the curved bar + chevron have room (Repair 30)' + Q + ');',
    count=1)

# (e) The sd-breathe box-shadow test: breathe is now a drop-shadow glow.
replace('tests/test.js',
    '      assert.ok(css.includes(' + Q + '@keyframes sd-breathe{50%{box-shadow:0 0 0 1px rgba(34,211,238,.75),0 0 30px 2px rgba(34,211,238,.6),0 0 44px 4px rgba(139,92,246,.35)}}' + Q + '), ' + Q + 'the collapsed glow is our gradient, cyan + violet' + Q + ');',
    '      assert.ok(css.includes(' + Q + '@keyframes sd-breathe{50%{filter:drop-shadow(0 0 8px rgba(34,211,238,.75)) drop-shadow(0 0 20px rgba(139,92,246,.4))}}' + Q + '), ' + Q + 'the collapsed glow is a drop-shadow around the curved bar, cyan + violet (Repair 30)' + Q + ');',
    count=1)

print("Repair 30 patch applied.")
