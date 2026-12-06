#!/usr/bin/env python3
"""Follow-up to polish_browser_fix8.py (which stopped at the tests/test.js
label glob: the new Browser fix 8 describe itself contains the old run
number in its 'old run is gone' assertion, so a blind global replace would
have corrupted it). Finishes the label bump + the harness mode edits."""
import sys

def patch(path, subs):
    s = open(path, encoding='utf-8').read()
    for old, new in subs:
        n = s.count(old)
        assert n == 1, f'{path}: expected 1, found {n}: {old[:90]!r}'
        s = s.replace(old, new)
    open(path, 'w', encoding='utf-8').write(s)
    print(f'patched {path}')

def glob(path, pairs):
    s = open(path, encoding='utf-8').read()
    for old, new, want in pairs:
        n = s.count(old)
        assert n == want, f'{path}: {old!r} occurs {n}, want {want}'
        s = s.replace(old, new)
    open(path, 'w', encoding='utf-8').write(s)
    print(f'labels bumped in {path}')

# ---------------- tests/test.js: targeted label bump ----------------
s = open('tests/test.js', encoding='utf-8').read()
assert s.count('Browser fix 6') == 13, s.count('Browser fix 6')
s = s.replace('Browser fix 6', 'Browser fix 7')
lines = s.split('\n')
fixed = 0
for i, ln in enumerate(lines):
    if '47668482822' in ln and 'old run number is gone' not in ln:
        lines[i] = ln.replace('47668482822', '47670665963')
        fixed += 1
assert fixed == 4, fixed
s = '\n'.join(lines)
assert s.count('47668482822') == 1, s.count('47668482822')  # only the new 'gone' assertion
open('tests/test.js', 'w', encoding='utf-8').write(s)
print('labels bumped in tests/test.js (4 replaced, 1 kept in the gone-assertion)')

# ---------------- runtime harnesses: mode handling ----------------
patch('scripts/check_repair45_runtime.js', [
    ("""const win = {
  _brProgTok: 0,""",
     """const win = {
  _brProgTok: 0,
  _brProxyMode: 'on',"""),
    ("""  // 7. A blocked site auto-proxies: the tab URL becomes the proxy URL.
  canned = { 'https://github.com/AnujTiwari-SRE': { status: 200, headers: { 'x-frame-options': 'deny' } } };""",
     """  // 7. A blocked site auto-proxies (Proxy ON: the HEAD check is skipped entirely).
  win._brProxyMode = 'on';
  canned = { 'https://github.com/AnujTiwari-SRE': { status: 200, headers: { 'x-frame-options': 'deny' } } };"""),
    ("""  // 8. A framable site still frames directly (no proxy).
  canned = { 'https://example.com/': { status: 200, headers: {} } };""",
     """  // 8. A framable site still frames directly in Direct mode (no proxy).
  win._brProxyMode = 'direct';
  canned = { 'https://example.com/': { status: 200, headers: {} } };"""),
    ("""  // 9. A failed check still shows the preview card (and does not proxy).
  global.fetch = async () => { throw new Error('edge unreachable'); };""",
     """  // 9. A failed check still shows the preview card in Direct mode (and does not proxy).
  win._brProxyMode = 'direct';
  global.fetch = async () => { throw new Error('edge unreachable'); };"""),
    ("""  ok(tab.url === 'https://github.com/AnujTiwari-SRE', 'a failed check does not navigate away');

  /* ---------- Client checks: the card buttons resolve the tab by id ---------- */""",
     """  ok(tab.url === 'https://github.com/AnujTiwari-SRE', 'a failed check does not navigate away');
  win._brProxyMode = 'on'; // restore the default for the button tests

  /* ---------- Client checks: the card buttons resolve the tab by id ---------- */"""),
])
patch('scripts/check_repair46_runtime.js', [
    ("""const win = {
  _brProgTok: 0,""",
     """const win = {
  _brProgTok: 0,
  _brProxyMode: 'on',"""),
    ("""  // 4. External blocked URL: still auto-proxies.
  headCalls = 0;""",
     """  // 4. External blocked URL: still auto-proxies in Direct mode (one HEAD check).
  win._brProxyMode = 'direct';
  headCalls = 0;"""),
    ("""  // 5. External framable URL: frames directly, no proxy.
  headCalls = 0;""",
     """  // 5. External framable URL: frames directly, no proxy (Direct mode).
  win._brProxyMode = 'direct';
  headCalls = 0;"""),
    ("""  ok(headCalls === 1, 'one HEAD check ran for the framable site');""",
     """  ok(headCalls === 1, 'one HEAD check ran for the framable site');
  win._brProxyMode = 'on'; // restore the default"""),
])

# ---------------- runtime harnesses: label bumps ----------------
glob('scripts/check_build2_runtime.js', [
    ('Browser fix 6', 'Browser fix 7', 3),
    ('47668482822', '47670665963', 1),
])
glob('scripts/check_repair51_runtime.js', [
    ('Browser fix 6', 'Browser fix 7', 3),
    ('47668482822', '47670665963', 2),
])
glob('scripts/check_repair52_runtime.js', [
    ('Browser fix 6', 'Browser fix 7', 4),
    ('47668482822', '47670665963', 1),
])
glob('scripts/check_repair46r_runtime.js', [
    ('Browser fix 6', 'Browser fix 7', 1),
    ('47668482822', '47670665963', 1),
])

print('ALL FOLLOW-UP PATCHES APPLIED')
