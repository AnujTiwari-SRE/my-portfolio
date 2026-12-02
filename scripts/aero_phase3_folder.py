import re

# Desktop Projects folder is still flatter than the tiles (browser check
# 2026-12-02 20:56 IST: ~2/3 the height). The viewBox crop helped, but
# the folder SHAPE itself is 20 wide x 17 tall — in a square 48px box
# preserveAspectRatio caps it at ~37px tall. The reference design gives
# folders and files the SAME HEIGHT, so the folder must render 48px
# tall (56px wide, its natural ratio) instead of 48x48:
# 1) viewBox tight to the drawn shape (2 3 20 17) — the folder also
#    fills its box better in the Files grid / sidebar / preview pane.
# 2) desktop folder svg is 56x48, so its height matches the 48px tiles.
# 3) small profiles: tiles are 40px, folder is 47x40.

js_path = "js/app.js"
js = open(js_path, encoding="utf-8").read()
old = "viewBox=\"1 2 22 19\""
assert js.count(old) == 1, "cropped folder viewBox not found"
js = js.replace(old, "viewBox=\"2 3 20 17\"")
open(js_path, "w", encoding="utf-8").write(js)
print("folder viewBox tightened to the drawn shape")

css_path = "css/styles.css"
css = open(css_path, encoding="utf-8").read()
old = ".dicon-sym .ic{width:48px;height:48px;filter:drop-shadow(0 2px 4px rgba(0,0,0,.55))}"
assert css.count(old) == 1, "dicon-sym rule not found"
css = css.replace(old, ".dicon-sym .ic{width:56px;height:48px;filter:drop-shadow(0 2px 4px rgba(0,0,0,.55))}")
old2 = "  .dicon img{width:40px;height:40px}.dicon .aero-ico{width:40px;height:40px}"
assert css.count(old2) == 1, "small-profile dicon rule not found"
css = css.replace(old2, old2 + ".dicon-sym .ic{width:47px;height:40px}")
open(css_path, "w", encoding="utf-8").write(css)
print("desktop folder is 56x48 (47x40 on small profiles)")

t_path = "tests/test.js"
t = open(t_path, encoding="utf-8").read()
old = "    assert.ok(js.includes('viewBox=\"1 2 22 19\"'), 'the glossy folder viewBox is cropped to the drawn shape, so it renders the same size as the tiles');"
assert t.count(old) == 1, "viewBox test not found"
t = t.replace(old, "    assert.ok(js.includes('viewBox=\"2 3 20 17\"'), 'the glossy folder viewBox is tight to the drawn shape, so it fills its box');\n    assert.ok(css.includes('.dicon-sym .ic{width:56px;height:48px'), 'the desktop folder is 56 wide and 48 tall — same height as the 48px tiles, its natural folder ratio');")
open(t_path, "w", encoding="utf-8").write(t)
print("tests updated")
