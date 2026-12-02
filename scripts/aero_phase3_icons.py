import re

# Aero Phase 3 — Icons (user: "Continue UI refactoring", 2026-12-02 20:09 IST).
# Squircle glass app tiles + glossy blue folders, replacing Adwaita imgs
# in the taskbar, desktop, Files and the app grid. Pure inline SVG/CSS:
# no new asset files, no new network requests.
#
# ORDER MATTERS: the APP_ICONS block is removed FIRST, because it contains
# a second identical copy of the folder line — after its removal the folder
# line below is unique.

js_path = "js/app.js"
js = open(js_path, encoding="utf-8").read()

def sub_once(pattern, repl, text, label, flags=0):
    out, n = re.subn(pattern, lambda m: repl, text, count=1, flags=flags)
    assert n == 1, label + ": expected 1 replacement, got %d" % n
    return out

# 1. Remove the dead APP_ICONS block + appIcon (only used by the dock img
#    error handler, which goes away with the Adwaita imgs), and put the
#    Aero tile system in its place.
old_block_start = "/* ---------- Dock app icons: full-colour GNOME-style app icons (the dock is the Fedora dash) ---------- */"
old_block_end = "function appIcon(n){ return APP_ICONS[n]||icon(n); }"
i = js.index(old_block_start)
j = js.index(old_block_end) + len(old_block_end)
aero = """/* ---------- Aero icons (Phase 3): squircle glass tiles + white glyph ---------- */
const AERO_GRAD={
 terminal:['#43484D','#17191C'], files:['#7CCBF5','#2E8FD0'], projects:['#A78BFA','#6366F1'],
 scheduler:['#22D3EE','#0284C7'], opensource:['#4B5563','#111827'], calc:['#FBBF24','#EA580C'],
 notes:['#FDE047','#CA8A04'], calendar:['#F87171','#DC2626'], monitor:['#2DD4BF','#0F766E'],
 search:['#94A3B8','#475569'], music:['#FB7185','#BE123C'], resume:['#60A5FA','#1D4ED8'],
 about:['#22D3EE','#2563EB'], settings:['#9CA3AF','#4B5563'], trash:['#9CA3AF','#4B5563'],
 doc:['#FFFFFF','#CBD5E1']
};
const AERO_GLYPH={terminal:'terminal',files:'folderW',projects:'code',scheduler:'gauge',opensource:'code',calc:'calculator',notes:'note',calendar:'calendar',monitor:'chart',search:'search',music:'music',resume:'doc',about:'info',settings:'gear',trash:'trash',doc:'doc'};
function aeroIcon(id){ const g=AERO_GRAD[id]||AERO_GRAD.doc; const ink=(id==='doc'||id==='resume')?'#2563EB':'#fff'; return '<span class="aero-ico" style="--g1:'+g[0]+';--g2:'+g[1]+';color:'+ink+'">'+icon(AERO_GLYPH[id]||'grid')+'</span>'; }"""
js = js[:i] + aero + js[j:]
print("APP_ICONS removed, aeroIcon added")

# 2. Glossy blue folder: replace the monochrome ICONS folder (16px, currentColor)
#    with a 24px folder in folder-blue #67C2F0 + darker tab + gloss strip,
#    plus a white folder-outline glyph (folderW) for use inside blue tiles.
old_folder = """ 'folder':'<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M2.96875 1.003906c-1.644531 0-3 1.355469-3 3v8c0 1.644532 1.355469 3 3 3h10c1.644531 0 3-1.355468 3-3v-6c0-1.644531-1.355469-3-3-3H9.382812L7.675781 1.296875c-.1875-.1875-.441406-.292969-.707031-.292969zm0 2h3.585938l1 1H1.96875c0-.5625.4375-1 1-1m-1 2h11c.5625 0 1 .4375 1 1v6c0 .5625-.4375 1-1 1h-10c-.5625 0-1-.4375-1-1zm0 0"/></svg>',"""
new_folder = """ 'folder':'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path fill="#3E8FD0" d="M2 6.5V5a2 2 0 0 1 2-2h5.2l1.8 2.5h9a2 2 0 0 1 2 2v1H2z"/><path fill="#67C2F0" d="M2 8.5h20V18a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z"/><path fill="#fff" opacity=".32" d="M3.2 9.7h17.6v1.8H3.2z"/></svg>',
 'folderW':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 7.5A2.5 2.5 0 0 1 6 5h3.5l2 2.5H18a2.5 2.5 0 0 1 2.5 2.5v6A2.5 2.5 0 0 1 18 18.5H6A2.5 2.5 0 0 1 3.5 16Z"/></svg>',"""
assert js.count(old_folder) == 1, "ICONS folder line not found exactly once"
js = js.replace(old_folder, new_folder)
print("folder glyph: glossy blue + folderW added")

# 3. Taskbar: DOCK_ICONS becomes aero keys (contact keeps the real photo).
js = sub_once(r"^const DOCK_ICONS=\{[^}]*\};$", "const DOCK_ICONS={home:'files',terminal:'terminal',projects:'projects',calc:'calc',notes:'notes',calendar:'calendar',monitor:'monitor',music:'music',readme:'doc',contact:'avatar'};", js, "DOCK_ICONS", re.M)
js = sub_once(r"^  \$\('#taskbar-apps'\)\.innerHTML = items\.map.*$", """  $('#taskbar-apps').innerHTML = items.map(([l,id])=>{ const k=DOCK_ICONS[id]; const ico=k==='avatar'?'<img class="dock-avatar" src="icons/adwaita/avatar-anuj.jpg" alt="'+l+'" draggable="false">':aeroIcon(k); return '<button class="dock-item" data-open="'+id+'" title="'+l+'"><span class="ico">'+ico+'</span></button>'; }).join('')""", js, "buildDock render", re.M)
# Drop the img error handler (no fallback imgs left in the taskbar).
err_line = "  if(dock && !dock.dataset.errBound){ dock.dataset.errBound='1'; dock.addEventListener('error', e=>{ const t=e.target; if(t && t.tagName==='IMG' && t.dataset.fallback){ t.outerHTML=appIcon(t.dataset.fallback); } }, true); }\n"
assert js.count(err_line) == 1, "dock error handler line not found"
js = js.replace(err_line, "")
print("taskbar: aero tiles + avatar")

# 4. App grid: AG_APPS third element becomes the aero key; drop AG_ICONS.
js = sub_once(r"^const AG_APPS=\[.*\];$", "const AG_APPS=[['Terminal','terminal','terminal'],['Files','files','files'],['Projects','projects','projects'],['Scheduler Playground','scheduler','scheduler'],['Open Source','opensource','opensource'],['Calculator','calc','calc'],['Notes','notes','notes'],['Calendar','calendar','calendar'],['System Monitor','monitor','monitor'],['File Search','search','search'],['Music Player','music','music'],['Resume','resume','doc'],['About','about','about'],['Contact','contact','avatar'],['Settings','settings','settings']];", js, "AG_APPS", re.M)
ag_icons = "const AG_ICONS={scheduler:'clock',opensource:'code',search:'search',resume:'doc',about:'info'};\n"
assert js.count(ag_icons) == 1, "AG_ICONS line not found"
js = js.replace(ag_icons, "")
js = sub_once(r"^  const appTiles=AG_APPS\.map.*$", """  const appTiles=AG_APPS.map(([l,id,key])=>{ const ico=key==='avatar'?'<img class="ag-avatar" src="icons/adwaita/avatar-anuj.jpg" alt="">':aeroIcon(key); return '<button class="ag-tile" data-open="'+id+'">'+ico+'<span>'+l+'</span></button>'; }).join('');""", js, "appTiles", re.M)
print("app grid: aero tiles + avatar")

# 5. Desktop: DESK_ICONS becomes aero keys; folders show the glossy glyph.
js = sub_once(r"^const DESK_ICONS=\{[^}]*\};$", "const DESK_ICONS={'README.md':'doc','Projects':'folder','Resume.pdf':'doc','guestbook.log':'note','Trash':'trash'};", js, "DESK_ICONS", re.M)
js = sub_once(r"^    const spec=DESK_ICONS\[name\].*$", "    const spec=DESK_ICONS[name]||(isDir?'folder':'doc');", js, "desk spec", re.M)
js = sub_once(r"^    const ico=spec\[0\].*$", "    const ico=spec==='folder'?'<span class=\"dicon-sym\">'+icon('folder')+'</span>':aeroIcon(spec);", js, "desk ico", re.M)
print("desktop: aero tiles + glossy folder")

open(js_path, "w", encoding="utf-8").write(js)
print("app.js patched")
