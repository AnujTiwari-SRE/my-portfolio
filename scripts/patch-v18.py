#!/usr/bin/env python3
"""v18 patch: fix the two v17 verification failures.
1. GDM lock: #lock-screen was nested inside #desktop, so lockOS() hiding
   #desktop (display:none) hid the lock screen too -> blank wallpaper.
   Move #lock-screen out of #desktop (after it, before #search-overlay).
2. Bluetooth default: CC_DEFAULTS bt:false made a fresh profile show "Off";
   real Fedora shows Bluetooth on. Default bt:true + one-time migration.
3. Boot: finishBoot() only revealed the Enter button and waited forever;
   spec says fast (<1.5s). Now it auto-advances to the lock screen.
4. Bump ?v=17 -> ?v=18.
"""
import re

js = open('js/app.js').read()
html = open('index.html').read()

# --- 1. move #lock-screen out of #desktop ---
m = re.search(r"    <div id=\"lock-screen\" role=\"dialog\" aria-label=\"Lock screen\">\n(?:.*\n)*?    </div>\n", html)
assert m, 'lock-screen block not found'
block = m.group(0)
html = html.replace(block, '', 1)
anchor = '<div id="search-overlay">'
assert anchor in html, 'search-overlay anchor not found'
html = html.replace(anchor, block + '\n' + anchor, 1)
print('lock-screen moved out of #desktop')

# --- 2. Bluetooth default + migration ---
old_def = "const CC_DEFAULTS={wifi:true,wifiPrev:true,bt:false,"
assert old_def in js, 'CC_DEFAULTS not found'
js = js.replace(old_def, "const CC_DEFAULTS={wifi:true,wifiPrev:true,bt:true,", 1)
old_load = "try{ const saved=JSON.parse(localStorage.getItem('ciago_cc')||'null'); if(saved) cc={...CC_DEFAULTS,...saved}; }catch(e){}"
assert old_load in js, 'cc load not found'
js = js.replace(old_load, old_load + "\nif(!localStorage.getItem('ciago_bt_v18')){ cc.bt=true; localStorage.setItem('ciago_bt_v18','1'); saveCc(); }", 1)
print('bluetooth default on + migration')

# --- 3. boot auto-advances ---
old_boot = "function finishBoot(){ if(bootDone) return; bootDone=true; clearInterval(bootTimer); $('#boot-enter').style.display='inline-block'; }"
assert old_boot in js, 'finishBoot not found'
js = js.replace(old_boot, "function finishBoot(){ if(bootDone) return; bootDone=true; clearInterval(bootTimer); showLock(); }", 1)
print('boot auto-advances to lock screen')

# --- 4. version bump ---
html = html.replace('styles.css?v=17', 'styles.css?v=18').replace('app.js?v=17', 'app.js?v=18')
assert 'v=18' in html, 'version bump failed'
print('version -> v18')

open('js/app.js', 'w').write(js)
open('index.html', 'w').write(html)
print('V18 PATCH DONE')
