import re

# 1) Fix the tooltip test I broke: 'title="'+l+'"' evaluates l at runtime
#    (ReferenceError). The literal needle must be double-quoted/escaped.
# 2) Icon alignment (user, 2026-12-02 20:35 IST: "the icon are not
#    accurate alinged"):
#    (a) the glossy folder glyph spans only x2-22/y3-20 of its 24 box, so
#        on the desktop it renders ~17% smaller and slightly high next to
#        the full-bleed tiles — crop its viewBox to the drawn shape.
#    (b) taskbar icons sat on the text baseline with asymmetric button
#        padding (2px top / 4px bottom) — centre them with flex + symmetric
#        padding; the avatar img and the 9-dot svg get the same treatment.
#    (c) glyphs inside the tiles were not the same visual size: 16x16
#        glyphs span ~87% of their box, 24x24 stroke glyphs only ~65%,
#        so at one size the stroke glyphs looked smaller — aeroIcon now
#        tags 24px glyphs aero-g24 and they render larger (72% vs 56%).
#    (d) desktop + app-grid icons sat on the baseline (descender gap below
#        the img/svg) — make them block-level flex, centred.

js_path = "js/app.js"
js = open(js_path, encoding="utf-8").read()

def rep(old, new, label):
    global js
    assert js.count(old) == 1, label + ": expected 1 occurrence, got %d" % js.count(old)
    js = js.replace(old, new)

# (a) folder viewBox crop — only the 'folder' entry, not folderW.
old_folder = """ 'folder':'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path fill="#3E8FD0\""""
new_folder = """ 'folder':'<svg class="ic" viewBox="1 2 22 19" aria-hidden="true"><path fill="#3E8FD0\""""
rep(old_folder, new_folder, "folder viewBox")

# (c) aeroIcon tags 24px glyphs so they render at the same visual size.
old_fn = "function aeroIcon(id){ const g=AERO_GRAD[id]||AERO_GRAD.doc; const ink=(id==='doc'||id==='resume')?'#2563EB':'#fff'; return '<span class=\"aero-ico\" style=\"--g1:'+g[0]+';--g2:'+g[1]+';color:'+ink+'\">'+icon(AERO_GLYPH[id]||'grid')+'</span>'; }"
new_fn = "function aeroIcon(id){ const g=AERO_GRAD[id]||AERO_GRAD.doc; const ink=(id==='doc'||id==='resume')?'#2563EB':'#fff'; const gl=icon(AERO_GLYPH[id]||'grid'); const g24=gl.includes('viewBox=\"0 0 24 24\"'); return '<span class=\"aero-ico'+(g24?' aero-g24':'')+'\" style=\"--g1:'+g[0]+';--g2:'+g[1]+';color:'+ink+'\">'+gl+'</span>'; }"
rep(old_fn, new_fn, "aeroIcon g24")
open(js_path, "w", encoding="utf-8").write(js)
print("js patched")

css_path = "css/styles.css"
css = open(css_path, encoding="utf-8").read()

def crep(old, new, label):
    global css
    assert css.count(old) == 1, label + ": expected 1 occurrence, got %d" % css.count(old)
    css = css.replace(old, new)

# (b) taskbar: flex-centred icon slot + symmetric button padding.
crep(".dock-item .ico{display:block}",
     ".dock-item .ico{display:flex;align-items:center;justify-content:center}",
     "dock ico flex")
crep("#taskbar .dock-item{width:48px;padding:2px 0 4px}",
     "#taskbar .dock-item{width:48px;padding:3px 0}",
     "dock padding")
# (c) 24px glyphs render larger inside the tile.
crep(".aero-ico .ic{width:56%;height:56%}",
     ".aero-ico .ic{width:56%;height:56%}\n.aero-ico.aero-g24 .ic{width:72%;height:72%}",
     "g24 size")
# (d) desktop + app-grid icons: block-level flex, no baseline gap.
crep(".ag-tile .aero-ico{width:56px;height:56px;border-radius:14px}",
     ".ag-tile .aero-ico{display:flex;margin:0 auto;width:56px;height:56px;border-radius:14px}",
     "ag tile flex")
crep(".ag-avatar{width:56px;height:56px;border-radius:14px;object-fit:cover;filter:drop-shadow(0 4px 8px rgba(0,0,0,.5))}",
     ".ag-avatar{display:block;margin:0 auto;width:56px;height:56px;border-radius:14px;object-fit:cover;filter:drop-shadow(0 4px 8px rgba(0,0,0,.5))}",
     "ag avatar block")
crep(".dicon .aero-ico{width:48px;height:48px;border-radius:12px}",
     ".dicon .aero-ico{display:flex;margin:0 auto;width:48px;height:48px;border-radius:12px}\n.dicon-sym{display:flex;justify-content:center}",
     "dicon flex")
open(css_path, "w", encoding="utf-8").write(css)
print("css patched")

# 1) the broken tooltip test line.
t_path = "tests/test.js"
t = open(t_path, encoding="utf-8").read()
old_test = "    assert.ok(!js.includes('title=\"'+l+'\"'), 'dock items carry no native title attribute');"
assert t.count(old_test) == 1, "broken tooltip test line not found"
t = t.replace(old_test, "    assert.ok(!js.includes(\"title=\\\"'+l+'\\\"\"), 'dock items carry no native title attribute');")
open(t_path, "w", encoding="utf-8").write(t)
print("tooltip test fixed")
