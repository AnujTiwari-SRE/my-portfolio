#!/usr/bin/env python3
"""Repair 38 Part 2 — Files sidebar: remove 'This PC' row, Browser storage
is the main (top-level, always-visible) storage entry.

Removes: the 'This PC' heading, the expandable 'This PC' button (chevron
toggle), and pcKids (the duplicate Home/Projects/Desktop/Experience/Skills
sub-folders). 'Browser storage' moves out of pcKids to a top-level button
(drive icon, data-thispc="1", navigates to 'thispc') in place of the
removed section. External Storage / Network Locations / Places unchanged.
The 'thispc' VIEW itself (path, breadcrumb, drive item) is untouched.
win._fePcOpen (init + toggle handler) becomes dead and is removed.
"""
import sys

P = 'js/app.js'
s = open(P, encoding='utf-8').read()

# 1) Drop the _fePcOpen init.
old_init = "  if(win._fePcOpen===undefined) win._fePcOpen=true;\n"
assert s.count(old_init) == 1, 'fePcOpen init not found/unique'
s = s.replace(old_init, '')

# 2) Drop the pcKids block and the This PC heading + button; put the
#    Browser storage button top-level in their place.
old_side = """  const pcKids=win._fePcOpen
    ? '<button data-thispc="1" class="'+(isThisPC?'on':'')+'"><span class="sb-ico"><img src="icons/win/drive.png" alt="" draggable="false"></span><span>Browser storage</span></button>'
      +[['Home','/home/anuj'],['Projects','/home/anuj/projects'],['Desktop','/home/anuj/Desktop'],['Experience','/home/anuj/experience'],['Skills','/home/anuj/skills']].map(([l,p])=>'<button data-p="'+esc(p)+'" class="sb-sub'+(path===p?' on':'')+'"><span class="sb-ico">'+feFolderSVG(l)+'</span><span>'+esc(l)+'</span></button>').join('')
    : '';
  const side='<nav class="sidebar" aria-label="File locations"><div class="sb-h">Quick Access</div>'
    +'<button data-p="/home/anuj" class="'+(path==='/home/anuj'?'on':'')+'">'+icon('home')+' <span>Home</span></button>'
    +sbFolder('Desktop','/home/anuj/Desktop')+sbFolder('Projects','/home/anuj/projects')+sbFolder('Experience','/home/anuj/experience')+sbFolder('Skills','/home/anuj/skills')
    +'<div class="sb-h">This PC</div>'
    +'<button data-thispc="1" class="'+(isThisPC?'on':'')+'"><span class="sb-chev" data-pc-x="1">'+(win._fePcOpen?'⌄':'›')+'</span><span class="sb-ico">'+feFolderSVG('This PC')+'</span><span>This PC</span></button>'
    +pcKids
    +'<button data-st="External Storage">"""
new_side = """  /* Repair 38: no 'This PC' row/heading and no duplicate sub-folders —
     Browser storage is the main storage entry, always visible. */
  const side='<nav class="sidebar" aria-label="File locations"><div class="sb-h">Quick Access</div>'
    +'<button data-p="/home/anuj" class="'+(path==='/home/anuj'?'on':'')+'">'+icon('home')+' <span>Home</span></button>'
    +sbFolder('Desktop','/home/anuj/Desktop')+sbFolder('Projects','/home/anuj/projects')+sbFolder('Experience','/home/anuj/experience')+sbFolder('Skills','/home/anuj/skills')
    +'<button data-thispc="1" class="'+(isThisPC?'on':'')+'"><span class="sb-ico"><img src="icons/win/drive.png" alt="" draggable="false"></span><span>Browser storage</span></button>'
    +'<button data-st="External Storage">"""
assert s.count(old_side) == 1, 'sidebar block not found/unique'
s = s.replace(old_side, new_side)

# 3) Drop the data-pc-x toggle handler in the sidebar click delegate.
old_toggle = """    const x=e.target.closest('[data-pc-x]');
    if(x){ win._fePcOpen=!win._fePcOpen; renderFilesBody(win, path); return; }
    const st=e.target.closest('[data-st]');"""
new_toggle = """    const st=e.target.closest('[data-st]');"""
assert s.count(old_toggle) == 1, 'pc-x toggle handler not found/unique'
s = s.replace(old_toggle, new_toggle)

open(P, 'w', encoding='utf-8').write(s)
print('Part 2 applied: This PC row gone, Browser storage top-level; _fePcOpen removed')
