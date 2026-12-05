#!/usr/bin/env python3
"""Repair 47, part 4b: rename renderBrowserSide -> browserSideRefresh.
The name 'renderBrowserSide' collides with the tests' slicing: several
Repair 40/44/45/46 tests do js.slice(js.indexOf('function browserFillPane'),
js.indexOf('function renderBrowser')) and 'function renderBrowser' is a
prefix of 'function renderBrowserSide', so indexOf found the helper (which
sits BEFORE browserFillPane) and the slice came back empty. The new name
shares no prefix with any function the tests slice on.
"""
P_JS = '/home/hatch/workspace/ciago-os-portfolio/js/app.js'
js = open(P_JS, encoding='utf-8').read()
orig = js
n = js.count('renderBrowserSide')
assert n == 3, 'expected 3 renderBrowserSide occurrences, got ' + str(n)
js = js.replace('renderBrowserSide', 'browserSideRefresh')
assert js != orig, 'no change made'
open(P_JS, 'w', encoding='utf-8').write(js)
print('renamed renderBrowserSide -> browserSideRefresh (' + str(n) + ' occurrences)')
