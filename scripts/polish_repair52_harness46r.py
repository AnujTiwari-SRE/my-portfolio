"""Repair 52 patch 6/6: scripts/check_repair46r_runtime.js — the deploy string
in the CI/CD assertion names Repair 50 / run 47607503952; bump it to
Repair 51 / run 47622979263 (the strings were bumped in js/app.js)."""
import io

with io.open('scripts/check_repair46r_runtime.js', encoding='utf-8') as f:
    s = f.read()
old = "ok(hub.indexOf('47607503952') !== -1, 'CI/CD names the real last deploy run (Repair 50)');"
assert s.count(old) == 1, 'expected 1 occurrence, found %d' % s.count(old)
s = s.replace(old, "ok(hub.indexOf('47622979263') !== -1, 'CI/CD names the real last deploy run (Repair 51)');")
with io.open('scripts/check_repair46r_runtime.js', 'w', encoding='utf-8') as f:
    f.write(s)
print('Repair 52 patch 6 done')
