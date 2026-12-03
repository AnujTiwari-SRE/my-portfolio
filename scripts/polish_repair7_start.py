#!/usr/bin/env python3
"""Repair 7 (user, 2026-12-03 20:54 IST) — Start menu: full-width search,
Pinned Apps below it, smaller equal tiles, more icons per row.

The user's screenshot 2: the search bar only spans the left column, the
pinned tiles are big and uneven (System Monitor wraps to two lines, so
its tile is taller), and only 4 fit per row.

New layout: search spans the full width on top; Pinned Apps sits below
it with vertical margin; tiles shrink to 44px icons in 6 columns with a
fixed 88px tile height and single-line truncated labels, so every tile
is exactly the same size; the A-Z list and Recent Apps move below the
pinned row in two columns. The search still filters the A-Z list only
(the input keeps its id, so the existing handler is untouched).
"""
import io

def patch(path, old, new):
    s = io.open(path, encoding='utf-8').read()
    assert old in s, 'NOT FOUND in %s :: %s' % (path, old[:80])
    assert s.count(old) == 1, 'NOT UNIQUE in %s :: %s (x%d)' % (path, old[:80], s.count(old))
    io.open(path, 'w', encoding='utf-8').write(s.replace(old, new, 1))
    print('patched %s :: %s' % (path, old[:70].replace('\n', ' ')))

JS = 'js/app.js'
CSS = 'css/styles.css'

# --- restructure the panel: search full width, pinned below, A-Z + Recent under it
patch(JS,
      "  g.innerHTML='<div class=\"ag-panel ag-launch-panel\">'\n"
      "    +'<div class=\"ag-launch\">'\n"
      "    +'<div class=\"ag-az\"><div class=\"ag-search\"><input id=\"ag-input\" placeholder=\"Search\" aria-label=\"Search applications\"></div><div class=\"ag-az-list\" id=\"ag-az-list\">'+azHtml+'</div></div>'\n"
      "    +'<div class=\"ag-right\"><h3 class=\"ag-h\">Pinned Apps</h3><div class=\"ag-grid\" id=\"ag-pinned\">'+pinnedTiles+'</div>'\n"
      "    +'<h3 class=\"ag-h\">Recent Apps</h3>'+(recentRows?'<div class=\"ag-recent-apps\">'+recentRows+'</div>':'<p class=\"muted\">Open an app and it will show up here.</p>')\n"
      "    +'</div></div>'",
      "  g.innerHTML='<div class=\"ag-panel ag-launch-panel\">'\n"
      "    +'<div class=\"ag-search\"><input id=\"ag-input\" placeholder=\"Search\" aria-label=\"Search applications\"></div>'\n"
      "    +'<h3 class=\"ag-h\">Pinned Apps</h3><div class=\"ag-grid\" id=\"ag-pinned\">'+pinnedTiles+'</div>'\n"
      "    +'<div class=\"ag-launch\">'\n"
      "    +'<div class=\"ag-az\"><div class=\"ag-az-list\" id=\"ag-az-list\">'+azHtml+'</div></div>'\n"
      "    +'<div class=\"ag-right\"><h3 class=\"ag-h\">Recent Apps</h3>'+(recentRows?'<div class=\"ag-recent-apps\">'+recentRows+'</div>':'<p class=\"muted\">Open an app and it will show up here.</p>')\n"
      "    +'</div></div>'")

# --- pinned tiles get a full-name tooltip (labels are single-line now) -----
patch(JS,
      "return '<button class=\"ag-tile\" data-open=\"'+id+'\">'+ico+'<span>'+a[0]+'</span></button>';",
      "return '<button class=\"ag-tile\" data-open=\"'+id+'\" title=\"'+a[0]+'\">'+ico+'<span>'+a[0]+'</span></button>';")

# --- CSS: 6 across, smaller equal tiles, vertical margin --------------------
patch(CSS,
      "#ag-pinned{grid-template-columns:repeat(4,1fr)}",
      "#ag-pinned{grid-template-columns:repeat(6,1fr)}\n"
      ".ag-panel.ag-launch-panel>.ag-search{margin:0 0 2px}\n"
      ".ag-panel.ag-launch-panel>.ag-h{margin:18px 0 10px}\n"
      ".ag-panel.ag-launch-panel .ag-launch{margin-top:18px}\n"
      ".ag-panel.ag-launch-panel .ag-tile{height:88px;padding:10px 4px;display:flex;flex-direction:column;align-items:center;justify-content:flex-start}\n"
      ".ag-panel.ag-launch-panel .ag-tile .aero-ico{width:44px;height:44px;border-radius:11px}\n"
      ".ag-panel.ag-launch-panel .ag-tile img{width:44px;height:44px}\n"
      ".ag-panel.ag-launch-panel .ag-tile span{font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}") 

print('repair 7 start menu done')
