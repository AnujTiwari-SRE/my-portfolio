#!/usr/bin/env python3
"""Repair 47, part 7: index.html - the dock opener becomes a plain 8px
sliver <div> (Item 9). The SVG bump (sdEdgeGrad, sd-edge-fill, sd-edge-line,
sd-edge-cv chevron) is gone. The #sd-edge-hit element is kept (same id, the
JS + CSS still use it)."""
P_HTML = '/home/hatch/workspace/ciago-os-portfolio/index.html'
html = open(P_HTML, encoding='utf-8').read()
orig = html
old = """    <svg id="sd-edge" aria-hidden="true"><defs><linearGradient id="sdEdgeGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset="1" stop-color="#8b5cf6"/></linearGradient></defs><path id="sd-edge-fill" fill="rgba(35,38,51,.78)"/><path id="sd-edge-line" fill="none" stroke="url(#sdEdgeGrad)" stroke-width="2" stroke-linecap="round"/><path id="sd-edge-cv" fill="none" stroke="#22d3ee" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" d="M-3.5 -8L4.5 0L-3.5 8"/></svg>"""
new = """    <div id="sd-edge" aria-hidden="true"></div>"""
assert html.count(old) == 1, 'svg bump anchor not unique/found (count=' + str(html.count(old)) + ')'
html = html.replace(old, new, 1)
assert html != orig, 'no change made'
open(P_HTML, 'w', encoding='utf-8').write(html)
print('Repair 47 part 7 (index.html sliver) applied')
