#!/usr/bin/env python3
"""Repair 47, part 4c: the browser sidebar's System Downloads section used
icon('panDown'), but an older test asserts icon('panDown') never appears in
js/app.js ('no menu carets left - the top-bar menus are gone'). A downloads
section is not a top-bar menu, but a real download glyph is more correct
anyway: use an inline SVG (arrow down into a tray) instead of the chevron.
"""
P_JS = '/home/hatch/workspace/ciago-os-portfolio/js/app.js'
js = open(P_JS, encoding='utf-8').read()
orig = js
old = """+'<div class="br-side-sec"><h3><span class="br-side-ico">'+icon('panDown')+'</span><span class="br-side-lbl">System Downloads</span></h3>"""
new = """+'<div class="br-side-sec"><h3><span class="br-side-ico"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 21h16"/></svg></span><span class="br-side-lbl">System Downloads</span></h3>"""
assert js.count(old) == 1, 'downloads icon anchor not unique/found (count=' + str(js.count(old)) + ')'
js = js.replace(old, new, 1)
assert js != orig, 'no change made'
open(P_JS, 'w', encoding='utf-8').write(js)
print('System Downloads icon is now an inline download SVG (no icon(panDown))')
