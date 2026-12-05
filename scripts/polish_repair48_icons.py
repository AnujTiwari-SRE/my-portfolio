#!/usr/bin/env python3
"""Repair 48 (1/7): add 'database' + 'branch' glyphs to ICONS (js/app.js).
The DB Studio icon rail needs them; both are plain inline SVG, no emoji."""
import io

P = 'js/app.js'
s = io.open(P, encoding='utf-8').read()

anchor = """<path d="M7 9.5 10 12l-3 2.5"/><path d="M12.5 14.5H17"/></svg>',"""
assert anchor in s, 'terminal glyph anchor not found'
assert "'database':" not in s and "'branch':" not in s, 'glyphs already present'

add = anchor + """
 'database':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5v6c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8v-6"/><path d="M4.5 11.5v6c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8v-6"/></svg>',
 'branch':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="6" r="2.2"/><circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="7" r="2.2"/><path d="M6 8.2v7.6"/><path d="M18 9.2c0 4-5 3.2-7.5 5"/></svg>',"""
s = s.replace(anchor, add, 1)
io.open(P, 'w', encoding='utf-8').write(s)
print('icons: database + branch glyphs added')
