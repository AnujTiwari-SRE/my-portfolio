#!/usr/bin/env python3
"""Repair 49 (2/5): add the missing tree-row icons to ICONS (js/app.js).

The reference image shows an icon on every DB Studio tree row. The rail
already reuses database / branch / folder / grid; the tree still needs:
- dbtable: blue table with grid lines (one per table row).
- viewPlus: circle with a plus (Views).
- fx: "Fx" text mark (Functions).
- copy: overlapping squares (Relational Views).
All inline SVG, no emoji, currentColor so the .db-ic colour classes drive
the blue/purple of the reference image.
"""
import io

P = 'js/app.js'
s = io.open(P, encoding='utf-8').read()

old = "M14 14l3.3 3.3\"/></svg>',"
assert old in s, 'hub icon anchor not found'
new = old + """
 'dbtable':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M3.5 10h17M3.5 14.5h17M9.5 10v9"/></svg>',
 'viewPlus':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 8.5v7M8.5 12h7"/></svg>',
 'fx':'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><text x="12" y="16.5" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Fx</text></svg>',
 'copy':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8.5" y="8.5" width="12" height="12" rx="2"/><path d="M15.5 8.5v-3a2 2 0 0 0-2-2h-9a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg>',"""
s = s.replace(old, new, 1)
io.open(P, 'w', encoding='utf-8').write(s)
print('js/app.js: dbtable / viewPlus / fx / copy icons added to ICONS')
