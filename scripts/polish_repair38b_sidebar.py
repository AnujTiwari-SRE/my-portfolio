#!/usr/bin/env python3
"""Repair 38b: sidebar correction — restore the 'This PC' heading + the sub-list
under Browser storage (Repair 38 removed too much).
User: remove ONLY the 'This PC' button row; Browser storage becomes the main list
WITH the sub-list; the 'This PC' heading stays.
"""
P = '/home/hatch/workspace/ciago-os-portfolio/js/app.js'
s = open(P, encoding='utf-8').read()
orig = s

# 1. Restore the _fePcOpen default (Repair 38 removed it).
anchor = "  const trashCount=feState.trash.length;"
assert anchor in s
s = s.replace(anchor, "  if(win._fePcOpen===undefined) win._fePcOpen=true;\n" + anchor, 1)

# 2. Insert the pcKids sub-list (sub-folders only; the Browser storage button
#    itself is the main row, not inside pcKids).
assert 'const pcKids' not in s, 'pcKids already present — unexpected'
side_anchor = '  const side=\'<nav class="sidebar" aria-label="File locations"><div class="sb-h">Quick Access</div>\''
assert side_anchor in s
pc_block = '''  const pcKids=win._fePcOpen
    ? [['Home','/home/anuj'],['Projects','/home/anuj/projects'],['Desktop','/home/anuj/Desktop'],['Experience','/home/anuj/experience'],['Skills','/home/anuj/skills']].map(([l,p])=>'<button data-p="'+esc(p)+'" class="sb-sub'+(path===p?' on':'')+'"><span class="sb-ico">'+feFolderSVG(l)+'</span><span>'+esc(l)+'</span></button>').join('')
    : '';
'''
s = s.replace(side_anchor, pc_block + side_anchor, 1)

# 3. Restore the 'This PC' heading + make Browser storage the expandable main
#    row (chevron toggles the sub-list), followed by pcKids.
old_row = '''    +'<button data-thispc="1" class="'+(isThisPC?'on':'')+'"><span class="sb-ico"><img src="icons/win/drive.png" alt="" draggable="false"></span><span>Browser storage</span></button>' '''
old_row = old_row.rstrip()
assert old_row in s, 'Browser storage row not found'
new_row = '''    +'<div class="sb-h">This PC</div>'
    +'<button data-thispc="1" class="'+(isThisPC?'on':'')+'"><span class="sb-chev" data-pc-x="1">'+(win._fePcOpen?'\\u2304':'\\u203a')+'</span><span class="sb-ico"><img src="icons/win/drive.png" alt="" draggable="false"></span><span>Browser storage</span></button>'
    +pcKids'''
s = s.replace(old_row, new_row, 1)

# 4. Restore the chevron toggle handler (before the data-thispc navigation, so
#    clicking the chevron expands/collapses instead of navigating).
nav_anchor = "    const tp=e.target.closest('[data-thispc]');"
assert nav_anchor in s
assert '[data-pc-x]' not in s, 'pc-x handler already present — unexpected'
handler = """    const x=e.target.closest('[data-pc-x]');
    if(x){ win._fePcOpen=!win._fePcOpen; renderFilesBody(win, path); return; }
"""
s = s.replace(nav_anchor, handler + nav_anchor, 1)

assert s != orig
open(P, 'w', encoding='utf-8').write(s)
print('Repair 38b sidebar patch applied')
