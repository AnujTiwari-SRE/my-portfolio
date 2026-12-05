#!/usr/bin/env python3
"""Repair 45, part 3c: add the bindBrowserPane find-by-id test to the Repair 45
describe block in tests/test.js (inserted before the describe's closing brace).
"""
P_T = '/home/hatch/workspace/ciago-os-portfolio/tests/test.js'
t = open(P_T, encoding='utf-8').read()
orig = t

assert "the card buttons resolve the active tab by id" not in t, 'test already present'
# The file ends with the Repair 45 describe block: its last line is "});"
# (closing the describe). Insert the new test just before it.
assert t.rstrip().endswith('});'), 'unexpected file ending'
new_test = """  test('the card buttons resolve the active tab by id — the old array index was a dead button', () => {
    assert.ok(js.includes("let BR={tabs:[], active:0, next:1};"), 'tab ids start at 1 (BR.next), so an id is not an array index');
    assert.ok(!js.includes('BR.tabs[BR.active]'), 'no handler indexes the tabs array by the tab id anywhere');
    const bind = js.slice(js.indexOf('function bindBrowserPane'), js.indexOf('/* Repair 40:'));
    assert.ok(bind.includes("pane.querySelectorAll('[data-br-retry]').forEach(x=>x.onclick=()=>{ const t=BR.tabs.find(x=>x.id===BR.active); if(t) browserNav(win, t.url, true); });"), 'Try again resolves the active tab by id');
    assert.ok(bind.includes("pane.querySelectorAll('[data-br-proxy]').forEach(x=>x.onclick=()=>{ const t=BR.tabs.find(x=>x.id===BR.active); if(t) browserNav(win, browserProxyURL(t.url)); });"), 'Open via Ciago Proxy resolves the active tab by id');
  });
"""
t = t.rstrip()
assert t.endswith('});'), 'describe close not found'
t = t[:-3] + new_test + '});\n'
assert t != orig, 'no change made'
open(P_T, 'w', encoding='utf-8').write(t)
print('Repair 45 part 3c (bind fix test) added to tests/test.js')
