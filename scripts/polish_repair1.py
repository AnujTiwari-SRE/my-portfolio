#!/usr/bin/env python3
"""Repair round 1 for the polish round (user screenshots 2026-12-03 14:27-14:33
+ browser verification the same day).

1. System Monitor: my `.tm-view{display:flex}` overrode the `hidden`
   attribute the tab buttons toggle, so Processes + Performance + Services
   all rendered stacked and overlapping. Scope the flex rule to visible
   views only.
2. Start Menu: anchor bottom-LEFT (user: "menu bar should be at side not
   center"), and fix the Pinned grid: `#app-grid .ag-grid` (8 cols) beat
   `#ag-pinned` (4 cols) on specificity, so 8 tiles sat in one row and the
   8th was clipped. Scope the 8-col rule to All apps only, 4 cols.
3. Files: the Search input had no height/background styling, so it sat
   misaligned against the 30px address pill and toolbar buttons; the
   command bar was left-aligned with bright-blue buttons (reference has it
   right-aligned, plain buttons).
4. Network widget: seed the ping sparkline on first render so it draws
   immediately instead of "collecting ping…" on a cold start.
"""
import io

def patch(path, old, new, n=1):
    s = io.open(path, encoding='utf-8').read()
    assert old in s, 'NOT FOUND in %s: %s' % (path, old[:80])
    s = s.replace(old, new, n)
    io.open(path, 'w', encoding='utf-8').write(s)
    print('patched', path, '::', old[:60].replace('\n', ' '))

# --- 1. Monitor views: respect [hidden] ---
old_tm = '.tm-view{flex:1;display:flex;flex-direction:column;min-height:0}'
new_tm = '.tm-view:not([hidden]){flex:1;display:flex;flex-direction:column;min-height:0}'
patch('css/styles.css', old_tm, new_tm)
patch('scripts/new_taskman_calendar.css', old_tm, new_tm)

# --- 2. Start Menu: bottom-left + 4-col grids ---
patch('css/styles.css',
      '#app-grid{position:fixed;inset:0;z-index:8000;background:transparent;display:none;flex-direction:column;align-items:center;justify-content:flex-end;padding:0 20px 68px;overflow-y:auto}',
      '#app-grid{position:fixed;inset:0;z-index:8000;background:transparent;display:none;flex-direction:column;align-items:flex-start;justify-content:flex-end;padding:0 0 68px 12px;overflow-y:auto}')
patch('css/styles.css',
      '#app-grid .ag-grid{grid-template-columns:repeat(8,1fr)}',
      '#app-grid #ag-apps.ag-grid{grid-template-columns:repeat(4,1fr)}')

# --- 3. Files: search input aligned to the 30px toolbar row; command bar right ---
patch('css/styles.css',
      '.fe-search{width:170px;flex:none}',
      '.fe-search{width:170px;flex:none;height:30px;background:rgba(255,255,255,.06);border:1px solid var(--border);border-radius:8px;padding:5px 10px;font-size:13px;color:var(--text)}')
patch('css/styles.css',
      '.fe-addr{flex:1;min-width:0;display:flex;align-items:center;gap:2px;background:rgba(255,255,255,.06);border:1px solid var(--border);border-radius:8px;padding:5px 10px;font-size:13px;overflow:hidden;white-space:nowrap}',
      '.fe-addr{flex:1;min-width:0;display:flex;align-items:center;gap:2px;background:rgba(255,255,255,.06);border:1px solid var(--border);border-radius:8px;padding:5px 10px;font-size:13px;overflow:hidden;white-space:nowrap;height:30px;box-sizing:border-box}')
patch('css/styles.css',
      '.fe-cmdbar{display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap}',
      '.fe-cmdbar{display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap;justify-content:flex-end}\n.fe-cmdbar .btn{background:rgba(255,255,255,.06);border:1px solid var(--border);color:var(--text)}\n.fe-cmdbar .btn:hover{background:rgba(255,255,255,.12)}')

# --- 4. Network widget: seed the sparkline on first render ---
patch('js/app.js',
      "  if(ping!=null){ pingHist.push(ping); if(pingHist.length>30) pingHist.shift(); }",
      "  if(ping!=null){ if(pingHist.length===0) pingHist.push(ping); pingHist.push(ping); if(pingHist.length>30) pingHist.shift(); }")

print('repair 1 done')
