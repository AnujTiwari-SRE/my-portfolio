#!/usr/bin/env python3
"""Repair 37 Part F (island View) + Part D correction (hideNotifBar removes .open).
Verifies every replacement count. Run: python3 scripts/polish_repair37_partF.py
"""
import io, sys

def rep(path, old, new, expect=1):
    s = io.open(path, encoding='utf-8').read()
    n = s.count(old)
    if n != expect:
        print('FAIL %s: expected %d of %r, found %d' % (path, expect, old[:70], n))
        sys.exit(1)
    io.open(path, 'w', encoding='utf-8').write(s.replace(old, new))
    print('ok %s: %r' % (path, old[:60].replace('\n', ' ')))

JS = 'js/app.js'

# Part F: an island action click must not reach the document click closer,
# or the Action Center that nt-view just opened is closed again in the same click.
rep(JS,
"    const act=e.target.closest('[data-di-act]');\n    if(act){ islDoAction(act.dataset.diAct); return; }",
"    const act=e.target.closest('[data-di-act]');\n    if(act){ e.stopPropagation(); islDoAction(act.dataset.diAct); return; }")

# Part D correction: hideNotifBar also removes the .open class (like hideCcPanel).
rep(JS,
"function hideNotifBar(){ const b=notifBarEl(); if(b) b.style.display='none'; }",
"function hideNotifBar(){ const b=notifBarEl(); if(b){ b.style.display='none'; b.classList.remove('open'); } }")

print('Repair 37 Part F + Part D correction applied.')
