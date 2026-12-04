#!/usr/bin/env python3
"""Repair 32 (2026-12-04): Dynamic Island padding fix (user-named).

FIX 1 — Dynamic Island padding (user, 2026-12-04 16:31 IST, two phone
screenshots):
  (a) Collapsed pill: the subtitle wrapped to two lines ("Not playing · Rito
      Riba & Siddhant" / "Kaushal") because `#dyn-island .di-meta span` had
      no ellipsis rule while the title `b` did. Give the span the same
      one-line ellipsis treatment, and give the pill a touch more horizontal
      breathing room (padding 0 10px 0 16px -> 0 12px 0 18px).
  (b) Expanded pane: the content inside sat too close to the pill above it
      and to the bottom edge. Body padding 6px 20px 20px -> 10px 20px 22px
      (+6 total), so every ISL_ACT pane height grows by 6px (the Repair 28
      pattern: pane height = content height + body padding).
      music 196->202, timer 176->182, sys 176->182, chg 126->132,
      notif 156->162, search 306->312.
      Pill height, open width, border-radius, glass background and conic
      border are NOT changed. The dock opener is NOT touched (Repair 30).

NOTIFICATION SCROLLBAR — LEFT ALONE (user, 2026-12-04 16:34 IST):
  The user first asked (16:32 IST) for a thin custom scrollbar on the
  notification list, then refined it (16:34 IST): "Leave the notification
  panel scrollbar thing if its already scrollable cause i think its not."
  The list already scrolls — `.notif-list` has `overflow-y:auto` +
  `max-height:300px`, so it scrolls whenever there are more notifications
  than fit. With only two notifications the content fits, so there is
  nothing to scroll — that is why it felt stuck. Nothing is changed here;
  the Repair 32 tests assert the list is untouched.

Run: python3 scripts/polish_repair32_island_padding_notif_scrollbar.py
Then: node --check js/app.js && node --check scripts/kv-worker.js &&
      node --check tests/test.js && node --test tests/test.js
      (and the same with ~/workspace/tools/node20/bin/node)
"""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent


def replace(path, old, new, count=1):
    p = ROOT / path
    s = p.read_text()
    n = s.count(old)
    assert n == count, f"{path}: expected {count} occurrence(s) of {old!r}, found {n}"
    p.write_text(s.replace(old, new))


# ---------------------------------------------------------------- css
# FIX 1a — pill: a touch more horizontal breathing room
replace('css/styles.css',
    "#dyn-island .di-pill{position:absolute;left:0;right:0;top:0;height:40px;display:flex;align-items:center;gap:10px;padding:0 10px 0 16px}",
    "#dyn-island .di-pill{position:absolute;left:0;right:0;top:0;height:40px;display:flex;align-items:center;gap:10px;padding:0 12px 0 18px}")

# FIX 1a — pill subtitle: one line with ellipsis, like the title (was wrapping)
replace('css/styles.css',
    "#dyn-island .di-meta span{font-size:11px;color:rgba(255,255,255,.6)}",
    "#dyn-island .di-meta span{font-size:11px;color:rgba(255,255,255,.6);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}")

# FIX 1b — expanded pane body padding: 6px 20px 20px -> 10px 20px 22px
replace('css/styles.css',
    "#dyn-island .di-body{position:absolute;left:0;right:0;top:40px;padding:6px 20px 20px;",
    "#dyn-island .di-body{position:absolute;left:0;right:0;top:40px;padding:10px 20px 22px;")

# ---------------------------------------------------------------- js
# FIX 1b — ISL_ACT pane heights +6 each (music 196->202, timer/sys 176->182,
# chg 126->132, notif 156->162, search 306->312)
replace('js/app.js', 'h:196', 'h:202', count=1)
replace('js/app.js', 'h:176', 'h:182', count=2)
replace('js/app.js', 'h:126', 'h:132', count=1)
replace('js/app.js', 'h:156', 'h:162', count=1)
replace('js/app.js', 'h:306', 'h:312', count=1)

# ---------------------------------------------------------------- tests
# Repair 26 test asserts the music ISL_ACT entry with h:196 — update to 202.
replace('tests/test.js',
    r"""assert.ok(js.includes("music:{i:'\\u266a', t:()=>'Music', s:()=>'', r:()=>'', h:196},"), 'music has i/t/s/r/h like every other activity (Repair 28: pane heights grew 6px for the extra body padding)');""",
    r"""assert.ok(js.includes("music:{i:'\\u266a', t:()=>'Music', s:()=>'', r:()=>'', h:202},"), 'music has i/t/s/r/h like every other activity (Repair 32: pane heights grew 6px again for the extra body padding)');""")

# Repair 28 test asserts the old pill/body padding and heights — update to the
# Repair 32 values.
replace('tests/test.js',
    "      assert.ok(css.includes('#dyn-island .di-pill{position:absolute;left:0;right:0;top:0;height:40px;display:flex;align-items:center;gap:10px;padding:0 10px 0 16px}'), 'the pill has a little more side padding');\n"
    "      assert.ok(css.includes('#dyn-island .di-body{position:absolute;left:0;right:0;top:40px;padding:6px 20px 20px;'), 'the body has a little more padding');\n"
    "      assert.ok(js.includes('h:196'), 'music pane grew 6px');\n"
    "      assert.ok(js.includes('h:176'), 'timer/sys panes grew 6px');\n"
    "      assert.ok(js.includes('h:126'), 'charging pane grew 6px');\n"
    "      assert.ok(js.includes('h:156'), 'notification pane grew 6px');\n"
    "      assert.ok(js.includes('h:306'), 'search pane grew 6px');",
    "      assert.ok(css.includes('#dyn-island .di-pill{position:absolute;left:0;right:0;top:0;height:40px;display:flex;align-items:center;gap:10px;padding:0 12px 0 18px}'), 'the pill has a little more side padding (Repair 32)');\n"
    "      assert.ok(css.includes('#dyn-island .di-body{position:absolute;left:0;right:0;top:40px;padding:10px 20px 22px;'), 'the body has a little more padding (Repair 32)');\n"
    "      assert.ok(js.includes('h:202'), 'music pane grew 6px (Repair 32)');\n"
    "      assert.ok(js.includes('h:182'), 'timer/sys panes grew 6px (Repair 32)');\n"
    "      assert.ok(js.includes('h:132'), 'charging pane grew 6px (Repair 32)');\n"
    "      assert.ok(js.includes('h:162'), 'notification pane grew 6px (Repair 32)');\n"
    "      assert.ok(js.includes('h:312'), 'search pane grew 6px (Repair 32)');")

# Append the new Repair 32 describe before the file's final "});".
NEW_DESCRIBE = """
  // ------------------------------------------------ Repair round 32 (2026-12-04)
  describe('Repair round 32: island padding fixed (notification scrollbar left alone)', ()=>{
    const js = read('js/app.js');
    const css = read('css/styles.css');
    test('the pill subtitle stays on one line with an ellipsis, like the title', ()=>{
      assert.ok(css.includes('#dyn-island .di-meta span{font-size:11px;color:rgba(255,255,255,.6);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'), 'the subtitle truncates with ... instead of wrapping to a second line');
      assert.ok(css.includes('#dyn-island .di-meta b{font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'), 'the title still has the same ellipsis rule');
      assert.ok(css.includes('#dyn-island .di-pill{position:absolute;left:0;right:0;top:0;height:40px;display:flex;align-items:center;gap:10px;padding:0 12px 0 18px}'), 'the pill has a touch more horizontal breathing room');
    });
    test('the expanded pane body has more padding (10px 20px 22px)', ()=>{
      assert.ok(css.includes('#dyn-island .di-body{position:absolute;left:0;right:0;top:40px;padding:10px 20px 22px;'), 'the body clears the pill above it and the bottom edge');
      assert.ok(!css.includes('#dyn-island .di-body{position:absolute;left:0;right:0;top:40px;padding:6px 20px 20px;'), 'the old tight body padding is gone');
      assert.ok(css.includes('#dyn-island{position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:9400;display:block;overflow:hidden;min-width:280px;max-width:92vw;height:40px;background:rgba(35,38,51,.72);'), 'the island itself is untouched — same size, same glass');
      assert.ok(css.includes('#dyn-island.open{width:430px;max-width:94vw;border-radius:32px;cursor:default}'), 'the open size and radius are untouched');
    });
    test('all six ISL_ACT pane heights grew by 6px for the extra body padding', ()=>{
      assert.ok(js.includes('h:202'), 'music 196 -> 202');
      assert.ok(js.includes('h:182'), 'timer/sys 176 -> 182');
      assert.ok(js.includes('h:132'), 'charging 126 -> 132');
      assert.ok(js.includes('h:162'), 'notification 156 -> 162');
      assert.ok(js.includes('h:312'), 'search 306 -> 312');
      assert.ok(!js.includes('h:196'), 'no old music height remains');
      assert.ok(!js.includes('h:306'), 'no old search height remains');
    });
    test('the notification list is left alone — it already scrolls (user, 2026-12-04 16:34 IST)', ()=>{
      const i = css.indexOf('.notif-list{');
      assert.ok(i >= 0, 'the .notif-list rule exists');
      const rule = css.slice(i, css.indexOf('}', i));
      assert.ok(rule.includes('overflow-y:auto'), 'the list still scrolls vertically');
      assert.ok(rule.includes('max-height:300px'), 'the list only scrolls when it overflows');
      assert.ok(rule.includes('scrollbar-width:none'), 'the scrollbar stays hidden, as it was');
      assert.ok(css.includes('.notif-list::-webkit-scrollbar{display:none;width:0;height:0}'), 'the hidden WebKit scrollbar is unchanged');
      assert.ok(!css.includes('.notif-list::-webkit-scrollbar{width:4px}'), 'no thin custom scrollbar was added');
    });
  });
"""

tail_anchor = """    });
  });

});
"""
p = ROOT / 'tests/test.js'
s = p.read_text()
assert s.count(tail_anchor) == 1, "test file tail anchor not found exactly once"
p.write_text(s.replace(tail_anchor, "    });\n  });\n" + NEW_DESCRIBE + "\n});\n"))

print("Repair 32 patch applied.")
