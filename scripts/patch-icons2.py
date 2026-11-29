#!/usr/bin/env python3
"""v17 icon refresh: replace the remaining hand-drawn ICONS entries with real
Adwaita 51.0 symbolic path data (currentColor), and give the Resume tile the
real x-office-document.svg. The 9 full-colour app icons were verified
byte-identical to current upstream main/master on 2026-11-28, so they stay.
Usage: python3 scripts/patch-icons2.py"""
import re, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = pathlib.Path('/tmp/adwaita-extract/adwaita-icon-theme-51.0/Adwaita')
DST = ROOT / 'public/icons/adwaita'

# ICONS key -> upstream symbolic file (relative to Adwaita/symbolic)
MAP = {
    'gear': 'categories/preferences-system-symbolic.svg',
    'camera': 'devices/camera-photo-symbolic.svg',
    'lock': 'status/changes-prevent-symbolic.svg',
    'refresh': 'actions/view-refresh-symbolic.svg',
    'grid': 'actions/view-grid-symbolic.svg',
    'activity': 'actions/system-run-symbolic.svg',
    'doc': 'mimetypes/text-x-generic-symbolic.svg',
    'folder': 'places/folder-symbolic.svg',
    'home': 'actions/go-home-symbolic.svg',
    'file': 'actions/document-open-symbolic.svg',
    'mail': 'status/avatar-default-symbolic.svg',
    'battery': 'legacy/battery-good-symbolic.svg',
    'battGood': 'legacy/battery-good-symbolic.svg',
    'battLow': 'status/battery-low-symbolic.svg',
    'battEmpty': 'legacy/battery-empty-symbolic.svg',
}

DARK_FILLS = re.compile(r'(fill|stroke)="#(?:000000|000|2e3436|2e3434|2e2e2e|222|242424|3a3a3a)"')

def svg_inner(path):
    s = path.read_text().strip()
    vb = re.search(r'viewBox="([^"]+)"', s)
    view = vb.group(1) if vb else '0 0 16 16'
    inner = re.sub(r'^<svg[^>]*>', '', s)
    inner = re.sub(r'</svg>\s*$', '', inner)
    # currentColor so the icon inherits the theme colour (upstream uses #2e3436 etc.)
    inner = DARK_FILLS.sub(r'\1="currentColor"', inner)
    return view, inner

entries = {}
for key, rel in MAP.items():
    src = SRC / 'symbolic' / rel
    assert src.exists(), f'missing {rel}'
    # also copy the source file into public/icons/adwaita for reference
    out = DST / src.name
    if not out.exists():
        out.write_text(DARK_FILLS.sub(r'\1="currentColor"', src.read_text()))
    view, inner = svg_inner(src)
    entries[key] = f'<svg class="ic" viewBox="{view}" aria-hidden="true">{inner}</svg>'

p = ROOT / 'js/app.js'
js = p.read_text()
q = chr(39)  # single quote, avoids escaping pain in raw patterns
for key, svg in entries.items():
    pat = re.compile(r"^ " + q + re.escape(key) + q + r":" + q + r"<svg.*$", re.M)
    if pat.search(js):
        js = pat.sub(" " + q + key + q + ":" + q + svg + q + ",", js)
        print('replaced', key)
    else:
        # new key: insert after the 'battery' entry line
        anchor = " " + q + "battery" + q + ":" + q + "<svg"
        idx = js.index(anchor)
        end = js.index('\n', idx)
        js = js[:end] + "\n " + q + key + q + ":" + q + svg + q + "," + js[end:]
        print('inserted', key)

# Resume tile: real document icon instead of the drawn 'doc' (idempotent)
old = "['Resume','resume',null]"
if old in js:
    js = js.replace(old, "['Resume','resume','icons/adwaita/x-office-document.svg']")

# Battery level-aware icon in the tray (charging -> battFull, else by level; idempotent)
old_show = "const show=()=>{ battText=(b.charging?icon('battFull'):icon('battery'))+' '+Math.round(b.level*100)+'%';"
if old_show in js:
    js = js.replace(old_show,
        "const show=()=>{ const lv=b.level; battText=(b.charging||lv>0.8?icon('battFull'):lv>0.5?icon('battGood'):lv>0.2?icon('battLow'):icon('battEmpty'))+' '+Math.round(lv*100)+'%';")

p.write_text(js)
print('ICONS2 done')
