#!/usr/bin/env python3
"""Fix the broken Quick Actions button concatenation from the preview-pane
patch, and make the Files window open at 80% again (user, 2026-12-02).
Run from ~/workspace/ciago-os-portfolio."""
import sys

s = open('js/app.js').read()
q = chr(39)  # single quote

# --- 1. Button concatenation: the closing quote landed before the '>',
# which ends the JS string early and leaves a stray '>'. The '>' must stay
# inside the string, then the string closes, then openLabel concatenates.
bad = 'data-act="vscode"' + q + '>' + q + '+openLabel+' + q + '</button>'
good = 'data-act="vscode"' + '>' + q + '+openLabel+' + q + '</button>'
n = s.count(bad)
if n != 1:
    print('FAIL: broken button found', n, 'x')
    sys.exit(1)
s = s.replace(bad, good)
print('ok: button concatenation fixed')

# --- 2. Files window opens at 80% again (user: "initially is again reduced,
# earlier it was good. 80%"). Phase 2 pinned Files to 860x520; drop the
# fixed size so openWindow falls back to its 80% default.
old = "openWindow('files','File Manager — '+path, '', 860, 520)"
new = "openWindow('files','File Manager — '+path, '')"
n = s.count(old)
if n != 1:
    print('FAIL: openFiles size found', n, 'x')
    sys.exit(1)
s = s.replace(old, new)
print('ok: Files window back to the 80% default size')
open('js/app.js', 'w').write(s)
print('PATCH OK')
