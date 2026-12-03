#!/usr/bin/env python3
"""Repair round 5a (user screenshots 2026-12-03 15:55 IST).

1. Start menu Contact overflow: `.ag-avatar` carries `margin:0 auto`,
   which in a flex A-Z row shoves the avatar to the middle and the
   label to the far right. Kill the auto margin on the row avatar only.
2. Start menu not translucent like other windows: `.ag-panel` was
   rgba(35,38,51,.92); windows are .78. Match the windows.
3. Monitor search input vs End task button: `.btn` carries
   margin-top:16px and its own padding, the bare input has neither —
   different heights, misaligned. Same 38px height, centred row.
4. This PC User Folders centred in 3 wide columns: drop the fixed
   3-column override so the folders use the normal auto-fill grid and
   pack from the left, fitting the window width.
5. Remove the Calendar and Music widgets from the desktop widgets
   column (the Calendar app and the Quick Settings music card stay).
"""
import io

def patch(path, old, new, n=1):
    s = io.open(path, encoding='utf-8').read()
    assert old in s, 'NOT FOUND in %s: %s' % (path, old[:90])
    s = s.replace(old, new, n)
    io.open(path, 'w', encoding='utf-8').write(s)
    print('patched', path, '::', old[:60].replace('\n', ' '))

# --- 1. Contact avatar in A-Z / Recent rows ---
patch('css/styles.css',
      ".ag-az-row .ag-az-av{width:28px;height:28px;border-radius:50%}",
      ".ag-az-row .ag-az-av{width:28px;height:28px;border-radius:50%;margin:0;flex:none}")

# --- 2. Start menu glass matches the windows ---
patch('css/styles.css',
      ".ag-panel{width:min(640px,94vw);max-height:calc(100vh - 140px);overflow-y:auto;background:rgba(35,38,51,.92);",
      ".ag-panel{width:min(640px,94vw);max-height:calc(100vh - 140px);overflow-y:auto;background:rgba(35,38,51,.78);")

# --- 3. Monitor toolbar: one height, centred ---
for f in ('css/styles.css', 'scripts/new_taskman_calendar.css'):
    patch(f,
          ".tm-toolbar{display:flex;gap:8px;margin-bottom:10px}\n.tm-toolbar input{flex:1}",
          ".tm-toolbar{display:flex;gap:8px;margin-bottom:10px;align-items:center}\n.tm-toolbar input{flex:1;height:38px;box-sizing:border-box}\n.tm-toolbar .tm-end{height:38px;margin-top:0;padding:0 18px;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;flex:none}")

# --- 4. This PC folders: auto-fill grid, pack from the left ---
patch('css/styles.css',
      ".fe-userfolders{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}",
      ".fe-userfolders{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:10px}")

# --- 5. Remove the Calendar + Music widget cards ---
patch('index.html',
      '      <div id="widget-cal" class="widget" role="button" tabindex="0" aria-label="Calendar widget — opens Calendar"></div>\n      <div id="widget-music" class="widget" aria-label="Music widget"></div>\n',
      '')
print('repair 5a done')
