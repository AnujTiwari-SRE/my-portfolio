#!/usr/bin/env python3
"""Repair 14, part 4: CSS for the monitor Device block + the honest
JS-heap-unavailable graph message. Patches css/styles.css AND
scripts/new_taskman_calendar.css (the monitor CSS lives in both)."""
import io

RULES = """.tm-device{display:flex;gap:18px;flex-wrap:wrap;margin-top:10px;padding-top:10px;border-top:1px solid var(--divider);font-size:13px;color:var(--text-secondary)}
.tm-device b{color:var(--text)}
.tm-graph-msg{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:20px;color:var(--text-secondary);font-size:13px}
.tm-graph-msg[hidden]{display:none}
"""

for p in ['/home/hatch/workspace/ciago-os-portfolio/css/styles.css',
          '/home/hatch/workspace/ciago-os-portfolio/scripts/new_taskman_calendar.css']:
    s = io.open(p, encoding='utf-8').read()
    anchor = ".tm-edge{margin-top:12px;padding-top:10px;border-top:1px solid var(--divider);font-size:13px}\n"
    assert s.count(anchor) == 1, 'tm-edge anchor count %d in %s' % (s.count(anchor), p)
    assert '.tm-device{' not in s, 'tm-device already present in %s' % p
    s = s.replace(anchor, anchor + RULES)
    io.open(p, 'w', encoding='utf-8').write(s)
    print('patched', p)
