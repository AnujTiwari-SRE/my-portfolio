#!/usr/bin/env python3
"""Repair 45, part 3b: update TWO existing assertions for the deliberate
Repair 45 behaviour changes (not weakenings — the old behaviour is gone):
- Repair 40: a blocked site no longer gets the preview card; it is
  auto-proxied (the proxy is the default). Update the assertion to the
  auto-proxy navigation.
- Repair 42: a non-HTML upstream no longer returns a JSON 415; it returns
  the readable HTML error page (still a 415 naming the type).
"""
P_T = '/home/hatch/workspace/ciago-os-portfolio/tests/test.js'
t = open(P_T, encoding='utf-8').read()
orig = t

old1 = """    assert.ok(js.includes("pane.innerHTML=browserBlockedHTML(url, chk.reason); bindBrowserPane(win,pane);"), 'a blocked site gets the preview card');"""
new1 = """    assert.ok(js.includes("browserNavTab(win, tab.id, browserProxyURL(url))"), 'a blocked site is auto-proxied (Repair 45: the proxy is the default, no card, no asking)');"""
assert old1 in t, 'Repair 40 assertion anchor not found'
t = t.replace(old1, new1, 1)

old2 = """    assert.ok(wk.includes('if (!ct.toLowerCase().includes("text/html")) return jres({ error: "proxy: only text/html is proxied (got "'), 'non-HTML responses return a 415 naming the type');"""
new2 = """    assert.ok(wk.includes('if (!ct.toLowerCase().includes("text/html")) return proxyErrPage("proxy: only text/html is proxied (got "'), 'non-HTML responses return a 415 naming the type (Repair 45: as a readable HTML error page)');"""
assert old2 in t, 'Repair 42 assertion anchor not found'
t = t.replace(old2, new2, 1)

assert t != orig, 'no change made'
open(P_T, 'w', encoding='utf-8').write(t)
print('Repair 45 part 3b (existing-assertion updates) applied to tests/test.js')
