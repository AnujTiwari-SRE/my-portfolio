#!/usr/bin/env python3
"""Repair 33 (2026-12-04): wire the YouTube Data API key into the player.

The user created a free YouTube Data API key in Google Cloud Console
(2026-12-04 16:28 IST) and pasted it (16:42 IST). The key was verified
live: a search for "Dilruba Dilnasheen Rito Riba" with the site as the
Referer returns real results, so the API is enabled and the key is valid.
(The earlier 403 from the connector was the referrer restriction blocking
a call with no Referer header — not a disabled API.)

Change: js/app.js `const YT_API_KEY='';` -> the real key. The key is a
public browser key, restricted by HTTP referrer to this site, so it is
safe to embed. The `if(!YT_API_KEY)` fallback message stays in the code
as a safety net.

Tests: the Repair 31 assertions that the key is EMPTY are updated to
assert it is SET (checked by the "AIza" prefix, the standard Google API
key prefix, so the full key is not repeated in the tests). The fallback
message test is retitled — the message code still exists, it just no
longer triggers while the key is set.

Run: python3 scripts/polish_repair33_youtube_api_key.py
Then: node --check js/app.js && node --check scripts/kv-worker.js &&
      node --check tests/test.js && node --test tests/test.js
      (and the same with ~/workspace/tools/node20/bin/node)
"""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
KEY = 'AIzaSyA3eCUYCDUt6tBpDuml89W9jz-t2hoOq1A'


def replace(path, old, new, count=1):
    p = ROOT / path
    s = p.read_text()
    n = s.count(old)
    assert n == count, f"{path}: expected {count} occurrence(s) of {old!r}, found {n}"
    p.write_text(s.replace(old, new))


# ---------------------------------------------------------------- js
# The key + comment were already applied by the first (partial) run of this
# script, so they are NOT repeated here. For a clean checkout, apply:
#   js/app.js: const YT_API_KEY=''; -> const YT_API_KEY='<the key>';
#   and update the comment above it to say the key is set (2026-12-04).
# (The full key is in the docstring's KEY constant below the imports.)

# ---------------------------------------------------------------- tests
# NOTE: the js/app.js replacements above already ran (the key is in place).
# The test replacements below use chr(39) for single quotes to avoid any
# escaping ambiguity, and unique anchors so each matches exactly once.
Q = chr(39)  # single quote

# (1) Music Player test needle list — already applied by the first (partial)
# run of this script, so it is NOT repeated here. For a clean checkout,
# replace the needle "const YT_API_KEY=''" with "const YT_API_KEY='AIza"
# in the needle list (it is preceded by 'id="sp-bar-play"').

# (2) Search test: the empty-key assertion -> the key is set.
# (The same assertion text appears twice — lines 3288 and 3810 — but at
# different indentation, so the leading spaces make each one unique.
# NOTE: the searched string is const YT_API_KEY='' with NO semicolon —
# the semicolon is the statement terminator, outside js.includes().)
replace('tests/test.js',
    '    assert.ok(js.includes("const YT_API_KEY=' + Q + Q + '"), ' + Q + 'the key starts empty' + Q + ');',
    '    assert.ok(js.includes("const YT_API_KEY=' + Q + 'AIza"), ' + Q + 'the key is set (Repair 33)' + Q + ');\n'
    '    assert.ok(!js.includes("const YT_API_KEY=' + Q + Q + '"), ' + Q + 'the key is no longer empty' + Q + ');',
    count=1)

# (3) Repair 31 "YouTube player is wired" test: retitle + empty-key assertion.
replace('tests/test.js',
    "test('the YouTube player is wired (iframe_api, YT.Player, default video, empty key)', ()=>{",
    "test('the YouTube player is wired (iframe_api, YT.Player, default video, key set)', ()=>{",
    count=1)
replace('tests/test.js',
    '      assert.ok(js.includes("const YT_API_KEY=' + Q + Q + '"), ' + Q + 'the key starts empty' + Q + ');',
    '      assert.ok(js.includes("const YT_API_KEY=' + Q + 'AIza"), ' + Q + 'the key is set (Repair 33)' + Q + ');',
    count=1)

# (4) Fallback message test: retitle (the message code still exists as a
# safety net, it just no longer triggers while the key is set).
replace('tests/test.js',
    "test('search shows the clear add-your-key message while YT_API_KEY is empty', ()=>{",
    "test('search still has the clear add-your-key fallback if YT_API_KEY is ever empty', ()=>{",
    count=1)

print("Repair 33 patch applied.")
