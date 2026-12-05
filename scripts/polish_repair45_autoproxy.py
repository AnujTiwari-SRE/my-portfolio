#!/usr/bin/env python3
"""Repair 45, part 1: Auto-proxy — the Ciago proxy is the DEFAULT for a site
that needs it. When browserHeadCheck returns {blocked:true} (the site blocks
framing, or the check could not verify it — Repair 44), browserFillPane used
to show the preview card and ask the user to click "Open via Ciago Proxy".
Now it navigates the tab straight to the proxy URL and frames it — no card,
no asking. The tab title stays the real hostname and the URL bar shows the
proxy URL (that is already the behaviour for proxy URLs).
The preview card is kept ONLY for the paths where even the check fails
(the .catch() — our edge did not answer at all — and the 6s timeout), where
auto-proxying would just frame a broken worker response. The home page and
already-proxied URLs are untouched (they return / skip the HEAD check first).
"""
P_JS = '/home/hatch/workspace/ciago-os-portfolio/js/app.js'
js = open(P_JS, encoding='utf-8').read()
orig = js

old = """  browserHeadCheck(url, 0).then(chk=>{
    if(settled) return;
    settled=true; clearTimeout(timer);
    if(chk.blocked){ hideProg(); pane.innerHTML=browserBlockedHTML(url, chk.reason); bindBrowserPane(win,pane); return; }
    showFrame();
  }).catch(()=>{"""
new = """  browserHeadCheck(url, 0).then(chk=>{
    if(settled) return;
    settled=true; clearTimeout(timer);
    if(chk.blocked){ /* Repair 45: the proxy is the DEFAULT — a site that blocks framing (or cannot be verified) goes straight through the proxy; do not ask via the card. browserNavTab re-fills the pane for the proxy URL, which skips the HEAD check and frames it; the tab title stays the real hostname and the URL bar shows the proxy URL. */ hideProg(); browserNavTab(win, tab.id, browserProxyURL(url)); return; }
    showFrame();
  }).catch(()=>{"""
assert old in js, 'browserFillPane .then anchor not found'
js = js.replace(old, new, 1)

assert js != orig, 'no change made'
open(P_JS, 'w', encoding='utf-8').write(js)
print('Repair 45 part 1 (auto-proxy) applied to js/app.js')
