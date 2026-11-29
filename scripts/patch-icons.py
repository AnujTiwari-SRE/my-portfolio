import re, pathlib

src = pathlib.Path('public/icons/adwaita')
names = {'system-search-symbolic':'search','pan-down-symbolic':'panDown','network-wireless-signal-excellent-symbolic':'wifi','audio-volume-high-symbolic':'volume','battery-full-charged-symbolic':'battFull','system-shutdown-symbolic':'power','window-close-symbolic':'winClose','window-maximize-symbolic':'winMax','window-minimize-symbolic':'winMin','emblem-system-symbolic':'emblemSys','view-app-grid-symbolic':'appGrid'}
entries = {}
for fn, key in names.items():
    s = (src/(fn+'.svg')).read_text().strip()
    inner = re.sub(r'^<svg[^>]*>', '', s)
    inner = re.sub(r'</svg>\s*$', '', inner)
    entries[key] = "'" + key + "':'<svg class=\"ic\" viewBox=\"0 0 16 16\" aria-hidden=\"true\">" + inner + "</svg>',"

p = pathlib.Path('js/app.js')
lines = p.read_text().split('\n')
out = []
for line in lines:
    replaced = False
    for key in ('search','wifi','volume','power'):
        if line.startswith(" '" + key + "':'<svg"):
            out.append(' ' + entries[key])
            replaced = True
            break
    if not replaced:
        out.append(line)
js = '\n'.join(out)
# insert the seven new entries after the shield line
anchor = " 'shield':'<svg"
idx = js.index(anchor)
end = js.index('\n', idx)
new_block = ''.join('\n ' + entries[k] for k in ('panDown','battFull','winClose','winMax','winMin','emblemSys','appGrid'))
js = js[:end] + new_block + js[end:]
p.write_text(js)
print('ICONS updated: real Adwaita search/wifi/volume/power + 7 new entries')
