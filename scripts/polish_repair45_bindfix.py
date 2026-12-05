#!/usr/bin/env python3
"""Repair 45, part 1b: the "Open via Ciago Proxy" (and "Try again") buttons
were DEAD NO-OPs — a browser reproduction proved clicking them three times
did nothing, while typing the same proxy URL manually renders GitHub fine.
Root cause: bindBrowserPane resolved the active tab with BR.tabs[BR.active]
— indexing the tabs ARRAY by the tab ID. But BR is declared as
let BR={tabs:[], active:0, next:1}; — tab IDs start at 1 (BR.next++), so the
first tab has id 1 but sits at index 0. BR.tabs[1] is undefined with a single
tab, so `if(t)` fails and the handler silently does nothing. Everywhere else
(browserNav, renderBrowser) uses the correct BR.tabs.find(x=>x.id===BR.active).
Fix BOTH handlers (retry has the identical bug) to find-by-id. This is the
primary GitHub fix — the proxy endpoint and the iframe both work; only the
button was broken. (The auto-proxy in part 1 bypasses the button, and the
storage/cookie shim in part 2 stays, because the browser also saw a
truncated "Something went wrong, please refresh..." line when the proxied
GitHub page rendered — GitHub's JS failing in the sandboxed frame.)
"""
P_JS = '/home/hatch/workspace/ciago-os-portfolio/js/app.js'
js = open(P_JS, encoding='utf-8').read()
orig = js

old = """  pane.querySelectorAll('[data-br-retry]').forEach(x=>x.onclick=()=>{ const t=BR.tabs[BR.active]; if(t) browserNav(win, t.url, true); });
  pane.querySelectorAll('[data-br-proxy]').forEach(x=>x.onclick=()=>{ const t=BR.tabs[BR.active]; if(t) browserNav(win, browserProxyURL(t.url)); });"""
new = """  pane.querySelectorAll('[data-br-retry]').forEach(x=>x.onclick=()=>{ const t=BR.tabs.find(x=>x.id===BR.active); if(t) browserNav(win, t.url, true); });
  pane.querySelectorAll('[data-br-proxy]').forEach(x=>x.onclick=()=>{ const t=BR.tabs.find(x=>x.id===BR.active); if(t) browserNav(win, browserProxyURL(t.url)); });"""
assert old in js, 'bindBrowserPane anchor not found'
js = js.replace(old, new, 1)

# The array-index form must be gone entirely from the file.
assert 'BR.tabs[BR.active]' not in js, 'BR.tabs[BR.active] still present somewhere'
assert js != orig, 'no change made'
open(P_JS, 'w', encoding='utf-8').write(js)
print('Repair 45 part 1b (bindBrowserPane find-by-id) applied to js/app.js')
