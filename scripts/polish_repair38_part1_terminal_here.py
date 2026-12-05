#!/usr/bin/env python3
"""Repair 38 Part 1 — Terminal 'pwd' bug: 'Terminal here' now sets cwd.

The three 'Terminal here' context-menu actions just called openTerminal(),
so the global cwd stayed /home/anuj and `pwd` printed that. Now each sets
cwd to the folder first (following the Desktop pattern at line ~963:
openTerminal(); cwd='<folder>'; setTermTitle();).
Guards: a file entry opens the terminal in its parent folder (not the file
itself); 'thispc'/'trash' (not real paths) fall back to /home/anuj.
"""
import sys

P = 'js/app.js'
s = open(P, encoding='utf-8').read()

# 1) This PC branch (en.effParent==='thispc'): dirs have nav = real path;
#    a file (Anuj_Resume.pdf, nav null) uses its parent folder (origPath).
old1 = """    {label:'Copy path', fn:()=>{ const p=en.nav||en.full; if(navigator.clipboard) navigator.clipboard.writeText(p).then(()=>toast('Copied: '+p)); else toast(p); }},
    {label:'Terminal here', fn:()=>openTerminal()}
  ];"""
new1 = """    {label:'Copy path', fn:()=>{ const p=en.nav||en.full; if(navigator.clipboard) navigator.clipboard.writeText(p).then(()=>toast('Copied: '+p)); else toast(p); }},
    {label:'Terminal here', fn:()=>{ openTerminal(); cwd=en.dir?(en.nav||en.full):(en.origPath||'/home/anuj'); setTermTitle(); }}
  ];"""
assert s.count(old1) == 1, 'thispc branch anchor not unique/found'
s = s.replace(old1, new1)

# 2) Main entry branch: dir -> its full path, file -> current folder.
old2 = """    {label:'Copy path', fn:()=>{ const p=(en.effParent||path)+'/'+en.name; if(navigator.clipboard) navigator.clipboard.writeText(p).then(()=>toast('Copied: '+p)); else toast(p); }},
    {label:'Terminal here', fn:()=>openTerminal()},
    null,"""
new2 = """    {label:'Copy path', fn:()=>{ const p=(en.effParent||path)+'/'+en.name; if(navigator.clipboard) navigator.clipboard.writeText(p).then(()=>toast('Copied: '+p)); else toast(p); }},
    {label:'Terminal here', fn:()=>{ openTerminal(); cwd=en.dir?((en.effParent||path)+'/'+en.name):path; setTermTitle(); }},
    null,"""
assert s.count(old2) == 1, 'main branch anchor not unique/found'
s = s.replace(old2, new2)

# 3) Empty-space menu: cwd = the current folder (thispc/trash are not
#    real paths, so they fall back to /home/anuj).
old3 = """    {label:'Refresh', fn:()=>feRenderItems(win, path)},
    {label:'Terminal here', fn:()=>openTerminal()}
  ];"""
new3 = """    {label:'Refresh', fn:()=>feRenderItems(win, path)},
    {label:'Terminal here', fn:()=>{ openTerminal(); cwd=(path==='thispc'||path==='trash')?'/home/anuj':path; setTermTitle(); }}
  ];"""
assert s.count(old3) == 1, 'empty menu anchor not unique/found'
s = s.replace(old3, new3)

open(P, 'w', encoding='utf-8').write(s)
print('Part 1 applied: 3 Terminal-here actions now set cwd + setTermTitle()')
