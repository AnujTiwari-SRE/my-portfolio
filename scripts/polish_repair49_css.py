#!/usr/bin/env python3
"""Repair 49 (4/5): .db-ic tree-row icon styles (css/styles.css).

The icon span is a fixed 16px flex-none box so the 1.2em .ic svg inside
never wraps or clips; the colour classes carry the reference image's
colours in our palette (blue #60a5fa for tables, purple #b46bff — the
File Explorer syntax-highlight keyword colour — for schemas). No
backdrop-filter, no animation.
"""
import io

P = 'css/styles.css'
s = io.open(P, encoding='utf-8').read()

old = ".db-group.collapsed .db-chev svg{transform:rotate(-90deg)}"
assert old in s, 'db-chev rotate rule not found'
new = old + """
.db-ic{flex:none;width:16px;height:16px;display:inline-flex;align-items:center;justify-content:center;color:var(--muted)}
.db-ic-blue{color:#60a5fa}
.db-ic-purple{color:#b46bff}"""
s = s.replace(old, new, 1)
io.open(P, 'w', encoding='utf-8').write(s)
print('css/styles.css: .db-ic / .db-ic-blue / .db-ic-purple added')
