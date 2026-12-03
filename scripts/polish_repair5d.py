#!/usr/bin/env python3
"""Repair round 5d (user, 2026-12-03 16:15 IST).

1. Quick Settings -> full Windows 11 replication. The old panel hid
   7 of 11 toggles behind "More toggles" and put the sliders first.
   Windows shows everything in a 3-column tile grid first, then the
   brightness slider, then the volume slider, then the media card,
   then the footer. All 11 toggles are tiles now (Wi-Fi, Bluetooth,
   Airplane Mode, Night Light, Do Not Disturb, Dark Mode,
   Performance, Wallpaper, What's New, Share Workspace, Mode), in
   the vertical Windows tile layout (icon on top, label + state
   below). "More toggles" is gone.
2. This PC User Folders: fixed 120px tiles packed from the left
   (the auto-fill 1fr cells still centred each folder in a wide
   cell), plus a 16px margin above the User Folders section (the
   heading had margin-top:0, so it sat tight under the drive card).
"""
import io

JS = 'js/app.js'
CSS = 'css/styles.css'

def patch(path, old, new, n=1):
    s = io.open(path, encoding='utf-8').read()
    assert old in s, 'NOT FOUND in %s: %s' % (path, old[:90])
    s = s.replace(old, new, n)
    io.open(path, 'w', encoding='utf-8').write(s)
    print('patched', path, '::', old[:60].replace('\n', ' '))

def splice(path, start_marker, end_marker, new_text):
    s = io.open(path, encoding='utf-8').read()
    a = s.index(start_marker)
    b = s.index(end_marker, a)
    s = s[:a] + new_text + s[b:]
    io.open(path, 'w', encoding='utf-8').write(s)
    print('spliced', path, '::', start_marker[:50])

# --- 1a. drop the row() builder (tiles cover everything now) ---
patch(JS,
      "  const row=(id,ico,label,sub,on)=>'<button class=\"qs-more-row'+(on?' on':'')+'\" data-cc=\"'+id+'\"><span class=\"qs-tile-ico\">'+ico+'</span><span class=\"qs-tile-txt\"><b>'+label+'</b><i>'+esc(sub)+'</i></span><span class=\"qs-state\">'+(on?'On':'Off')+'</span></button>';\n",
      "")

# --- 1b. rebuild the panel body: tiles grid first, then brightness, volume, media, footer ---
NEW_BODY = r"""  b.innerHTML='<div class="ac-sec">'+notifsHTML()+'</div><div class="ac-sec"><div class="ac-sec-h">Quick settings</div>'
    +'<div class="qs-grid">'
    +tile('wifi',icon('wifi'),'Wi-Fi',cc.airplane?'Off \u2014 Airplane Mode':(cc.wifi?"Anuj's S24":'Off'),cc.wifi&&!cc.airplane)
    +tile('bt',icon('bluetooth'),'Bluetooth',cc.bt?'On':'Off',cc.bt)
    +tile('airplane',icon('airplane'),'Airplane Mode',cc.airplane?'On':'Off',cc.airplane)
    +tile('night',icon('moon'),'Night Light',cc.night?'On':'Off',cc.night)
    +tile('dnd',icon('bellOff'),'Do Not Disturb',cc.dnd?'On':'Off',cc.dnd)
    +tile('dark',icon('contrast'),'Dark Mode',cc.dark?'On':'Off',cc.dark)
    +tile('power',icon('gauge'),'Performance',cc.power,cc.power==='Performance')
    +tile('wallpaper',icon('image'),'Wallpaper',BG_LABELS[bgSettings.style]||bgSettings.style,false)
    +tile('whatsnew',icon('note'),'What\'s New',whatsnewOn()?'On':'Off',whatsnewOn())
    +tile('share',icon('code'),'Share Workspace','Copy link',false)
    +tile('mode',icon('shield'),'Mode',mode==='hacker'?'Hacker':'Recruiter',mode==='hacker')
    +'</div>'
    +'<div class="cc-slider-row"><span>'+icon('sun')+'</span><input type="range" id="cc-bright" min="40" max="100" value="'+cc.brightness+'" aria-label="Display brightness"><span>'+icon('sun')+'</span></div>'
    +'<div class="cc-slider-row"><span>'+icon('volume')+'</span><input type="range" id="cc-vol" min="0" max="100" value="'+cc.volume+'" aria-label="Volume"><span>'+icon('volume')+'</span></div>'
    +'<div class="qs-music"><span class="qs-mu-ico">'+icon('music')+'</span><span class="qs-mu-txt"><b>'+esc(tr.name)+'</b><i>'+tr.wave+' \u00b7 '+tr.bpm+' BPM</i></span><span class="qs-mu-btns"><button id="qs-mu-prev" aria-label="Previous track">\u23ee</button><button id="qs-mu-play" aria-label="Play or pause">'+(musicPlaying()?'\u23f8':'\u25b6')+'</button><button id="qs-mu-next" aria-label="Next track">\u23ed</button></span></div>'
    +'<div class="qs-foot"><span class="cc-batt" id="cc-batt">'+(battText||icon('plug'))+'</span>'
    +'<span class="cc-top-btns"><button class="cc-round" id="cc-shot" title="Take screenshot">'+icon('camera')+'</button><button class="cc-round" id="cc-gear" title="Open Settings">'+icon('gear')+'</button>'
    +'<button class="cc-round" id="cc-lock" title="Lock screen">'+icon('lock')+'</button>'
    +'<button class="cc-round" id="cc-power" title="Power options">'+icon('power')+'</button></span></div>'
    +'<div class="cc-power-menu" id="cc-power-menu" style="display:none"><button class="btn small" id="cc-restart">\u21bb Restart</button> <button class="btn small ghost" id="cc-shutdown">\u23fb Shut down</button></div></div>';
"""
splice(JS, "  b.innerHTML='<div class=\"ac-sec\">'+notifsHTML()", "  b.querySelector('#cc-shot')", NEW_BODY)

# --- 1c. drop the More-toggles wiring ---
patch(JS,
      "  const moreBtn=b.querySelector('#qs-more-btn');\n  if(moreBtn) moreBtn.onclick=()=>{ const m=b.querySelector('#qs-more'); const open=m.hidden; m.hidden=!open; moreBtn.setAttribute('aria-expanded', String(open)); moreBtn.textContent=open?'\\u2039 Fewer toggles':'More toggles \\u203a'; };\n",
      "")

# --- 1d. Windows tile layout: 3 columns, icon on top ---
patch(CSS,
      ".qs-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:2px 0 12px}",
      ".qs-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:2px 0 12px}\n.qs-grid .qs-tile{flex-direction:column;align-items:flex-start;gap:6px;padding:12px}\n.qs-grid .qs-tile-txt{flex:none;width:100%}\n.qs-grid .qs-tile-txt b{font-size:12px}")

# --- 2. This PC: fixed tiles from the left + margin above the section ---
patch(CSS,
      ".fe-userfolders{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:10px}",
      ".fe-userfolders{display:grid;grid-template-columns:repeat(auto-fill,120px);justify-content:start;gap:10px}\n.fe-sec + .fe-sec{margin-top:16px}")
print('repair 5d done')
