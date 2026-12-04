#!/usr/bin/env python3
"""Repair 13 part 1: wallpapers — mountains becomes the default, valley added.
Run from ~/workspace/ciago-os-portfolio.
"""
import sys

def rep(path, old, new, count=1):
    s = open(path).read()
    n = s.count(old)
    assert n == count, f"{path}: expected {count}x {old[:70]!r}, found {n}x"
    open(path, 'w').write(s.replace(old, new))
    print(f"OK {path}: {old[:60]!r} -> {new[:60]!r}")

JS = 'js/app.js'
CSS = 'css/styles.css'
HTML = 'index.html'

# (a) default style is mountains now
rep(JS, "const BG_DEFAULTS={style:'aurora',emblem:'>_',rain:'medium',videoUrl:''};",
        "const BG_DEFAULTS={style:'mountains',emblem:'>_',rain:'medium',videoUrl:''};")
# (b) labels for the two new wallpapers
rep(JS, "const BG_LABELS={aurora:'Aurora — glass waves'",
        "const BG_LABELS={mountains:'Mountains — lake sunset',valley:'Valley — sunset road',aurora:'Aurora — glass waves'")
# (c) order: mountains first, then valley
rep(JS, "const BG_ORDER=['aurora','assassin','hacker','anime','skull','mystic','itachi','video-aurora','video-gojo','video-breach','video-breach60'];",
        "const BG_ORDER=['mountains','valley','aurora','assassin','hacker','anime','skull','mystic','itachi','video-aurora','video-gojo','video-breach','video-breach60'];")
# (d) one-time migration v24: a saved 'aurora' (the old default) moves to mountains once
rep(JS, "try{ const s28=JSON.parse(localStorage.getItem('ciago_bg')||'null');",
        "try{ const s24=JSON.parse(localStorage.getItem('ciago_bg')||'null'); if(s24 && s24.style==='aurora' && !localStorage.getItem('ciago_bg_v24')){ bgSettings.style='mountains'; localStorage.setItem('ciago_bg_v24','1'); saveBgSettings(); } }catch(e){}\ntry{ const s28=JSON.parse(localStorage.getItem('ciago_bg')||'null');")
# (e) both new styles resolve to their assets/ files
rep(JS, "return s==='itachi' ? 'assets/itachi.jpg' : (['aurora','assassin','hacker','anime','skull','mystic'].includes(s) ? 'assets/bg-'+s+'.jpg' : ''); }",
        "return s==='itachi' ? 'assets/itachi.jpg' : (['mountains','valley','aurora','assassin','hacker','anime','skull','mystic'].includes(s) ? 'assets/bg-'+s+'.jpg' : ''); }")
# (f) Settings Background select: mountains first (marked default), aurora loses the (default) tag
rep(JS, "<select id=\"set-bg-style\"><option value=\"aurora\">Aurora — glass waves (default)</option>",
        "<select id=\"set-bg-style\"><option value=\"mountains\">Mountains — lake sunset (default)</option><option value=\"valley\">Valley — sunset road</option><option value=\"aurora\">Aurora — glass waves</option>")
# (g) widgets taskbar icon: cyan gradient tile + the existing grid glyph (no new icon pack)
rep(JS, " search:['#94A3B8','#475569'], music:['#FB7185','#BE123C'], resume:['#60A5FA','#1D4ED8'],",
        " search:['#94A3B8','#475569'], music:['#FB7185','#BE123C'], resume:['#60A5FA','#1D4ED8'], widgets:['#22D3EE','#0284C7'],")
rep(JS, "settings:'gear',trash:'trash',doc:'doc'};",
        "settings:'gear',trash:'trash',doc:'doc',widgets:'grid'};")

# (h) CSS: body background rules for the two new styles
rep(CSS, 'body[data-bg="aurora"]{background:#0d1526 url(/assets/bg-aurora.jpg) center/cover no-repeat fixed}',
        'body[data-bg="mountains"]{background:#0d1526 url(/assets/bg-mountains.jpg) center/cover no-repeat fixed}\nbody[data-bg="valley"]{background:#0d1526 url(/assets/bg-valley.jpg) center/cover no-repeat fixed}\nbody[data-bg="aurora"]{background:#0d1526 url(/assets/bg-aurora.jpg) center/cover no-repeat fixed}')
# (i) the Aero theme base background follows the new default
rep(CSS, 'body[data-theme="aero"]{background:#0d1526 url(/assets/bg-aurora.jpg) center/cover no-repeat fixed}',
        'body[data-theme="aero"]{background:#0d1526 url(/assets/bg-mountains.jpg) center/cover no-repeat fixed}')

# (j) preload the default wallpaper, not the old one
rep(HTML, '<link rel="preload" as="image" href="assets/bg-aurora.jpg">',
          '<link rel="preload" as="image" href="assets/bg-mountains.jpg">')

print("wallpapers patch done")
