#!/usr/bin/env python3
"""Quick Settings -> Windows 11-style flyout (last image): sliders on top,
2x2 toggle tiles, music card on the real player, extra toggles behind
"More toggles", footer actions (screenshot / settings / lock / power).
All toggle behaviour and ids preserved.
"""
import io

APP = 'js/app.js'
CSS = 'css/styles.css'
s = io.open(APP, encoding='utf-8').read()

start = s.index('function renderCcPanel(){')
end = s.index('/* ---------- On-screen keyboard', start)

NEW = """function renderCcPanel(){
  const b=ccPanelEl(); if(!b) return;
  const tile=(id,ico,label,sub,on)=>'<button class="qs-tile'+(on?' on':'')+'" data-cc="'+id+'"><span class="qs-tile-ico">'+ico+'</span><span class="qs-tile-txt"><b>'+label+'</b><i>'+esc(sub)+'</i></span></button>';
  const row=(id,ico,label,sub,on)=>'<button class="qs-more-row'+(on?' on':'')+'" data-cc="'+id+'"><span class="qs-tile-ico">'+ico+'</span><span class="qs-tile-txt"><b>'+label+'</b><i>'+esc(sub)+'</i></span><span class="qs-state">'+(on?'On':'Off')+'</span></button>';
  const tr=MUSIC_TRACKS[musicTrack];
  b.innerHTML='<div class="cc-slider-row"><span>'+icon('volume')+'</span><input type="range" id="cc-vol" min="0" max="100" value="'+cc.volume+'" aria-label="Volume"><span>'+icon('volume')+'</span></div>'
    +'<div class="cc-slider-row"><span>'+icon('sun')+'</span><input type="range" id="cc-bright" min="40" max="100" value="'+cc.brightness+'" aria-label="Display brightness"><span>'+icon('sun')+'</span></div>'
    +'<div class="qs-grid">'
    +tile('wifi',icon('wifi'),'Wi-Fi',cc.airplane?'Off \\u2014 Airplane Mode':(cc.wifi?"Anuj's S24":'Off'),cc.wifi&&!cc.airplane)
    +tile('bt',icon('bluetooth'),'Bluetooth',cc.bt?'On':'Off',cc.bt)
    +tile('dark',icon('contrast'),'Dark Mode',cc.dark?'On':'Off',cc.dark)
    +tile('power',icon('gauge'),'Performance',cc.power,cc.power==='Performance')
    +'</div>'
    +'<div class="qs-music"><span class="qs-mu-ico">'+icon('music')+'</span><span class="qs-mu-txt"><b>'+esc(tr.name)+'</b><i>'+tr.wave+' \\u00b7 '+tr.bpm+' BPM</i></span><span class="qs-mu-btns"><button id="qs-mu-prev" aria-label="Previous track">\\u23ee</button><button id="qs-mu-play" aria-label="Play or pause">'+(musicPlaying()?'\\u23f8':'\\u25b6')+'</button><button id="qs-mu-next" aria-label="Next track">\\u23ed</button></span></div>'
    +'<div class="qs-more"><button class="qs-more-btn" id="qs-more-btn" aria-expanded="false">More toggles \\u203a</button><div id="qs-more" hidden>'
    +row('night',icon('moon'),'Night Light',cc.night?'On':'Off',cc.night)
    +row('dnd',icon('bellOff'),'Do Not Disturb',cc.dnd?'On':'Off',cc.dnd)
    +row('airplane',icon('airplane'),'Airplane Mode',cc.airplane?'On':'Off',cc.airplane)
    +row('wallpaper',icon('image'),'Wallpaper',BG_LABELS[bgSettings.style]||bgSettings.style,false)
    +row('whatsnew',icon('note'),'What\\'s New',whatsnewOn()?'On':'Off',whatsnewOn())
    +row('share',icon('code'),'Share Workspace','Copy link',false)
    +row('mode',icon('shield'),'Mode',mode==='hacker'?'Hacker':'Recruiter',mode==='hacker')
    +'</div></div>'
    +'<div class="qs-foot"><span class="cc-batt" id="cc-batt">'+(battText||icon('plug'))+'</span>'
    +'<span class="cc-top-btns"><button class="cc-round" id="cc-shot" title="Take screenshot">'+icon('camera')+'</button><button class="cc-round" id="cc-gear" title="Open Settings">'+icon('gear')+'</button>'
    +'<button class="cc-round" id="cc-lock" title="Lock screen">'+icon('lock')+'</button>'
    +'<button class="cc-round" id="cc-power" title="Power options">'+icon('power')+'</button></span></div>'
    +'<div class="cc-power-menu" id="cc-power-menu" style="display:none"><button class="btn small" id="cc-restart">\\u21bb Restart</button> <button class="btn small ghost" id="cc-shutdown">\\u23fb Shut down</button></div>';
  b.querySelector('#cc-shot').onclick=async()=>{ if(!navigator.mediaDevices||!navigator.mediaDevices.getDisplayMedia){ toast('Screenshots are not supported in this browser.'); return; } try{ const stream=await navigator.mediaDevices.getDisplayMedia({video:true}); const v=document.createElement('video'); v.srcObject=stream; await v.play(); const c=document.createElement('canvas'); c.width=v.videoWidth||1280; c.height=v.videoHeight||720; c.getContext('2d').drawImage(v,0,0); stream.getTracks().forEach(t=>t.stop()); c.toBlob(bl=>{ if(!bl){ toast('Screenshot failed.'); return; } const a=document.createElement('a'); a.href=URL.createObjectURL(bl); a.download='ciago-os-screenshot.png'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),5000); toast('Screenshot saved.'); }); }catch(e){ toast('Screenshot needs screen-share permission.'); } };
  b.querySelector('#cc-gear').onclick=()=>{ hideCcPanel(); route('settings'); };
  b.querySelector('#cc-lock').onclick=()=>lockOS();
  b.querySelector('#cc-power').onclick=()=>{ const m=b.querySelector('#cc-power-menu'); m.style.display=m.style.display==='none'?'flex':'none'; };
  b.querySelector('#cc-restart').onclick=()=>location.reload();
  b.querySelector('#cc-shutdown').onclick=()=>{ hideCcPanel(); route('shutdown'); };
  const vol=b.querySelector('#cc-vol');
  vol.oninput=()=>{ cc.volume=+vol.value; saveCc(); applyVolume(); updateTray(); };
  const br=b.querySelector('#cc-bright');
  br.oninput=()=>{ cc.brightness=+br.value; saveCc(); applyCc(); };
  const moreBtn=b.querySelector('#qs-more-btn');
  if(moreBtn) moreBtn.onclick=()=>{ const m=b.querySelector('#qs-more'); const open=m.hidden; m.hidden=!open; moreBtn.setAttribute('aria-expanded', String(open)); moreBtn.textContent=open?'\\u2039 Fewer toggles':'More toggles \\u203a'; };
  const muPlay=b.querySelector('#qs-mu-play');
  if(muPlay) muPlay.onclick=()=>{ if(musicPlaying()){ musicStop(); } else { musicStart(); } renderCcPanel(); renderWidgetMusic(); };
  const muPrev=b.querySelector('#qs-mu-prev');
  if(muPrev) muPrev.onclick=()=>{ musicStop(); musicIdx=0; musicElapsed=0; musicTrack=(musicTrack+MUSIC_TRACKS.length-1)%MUSIC_TRACKS.length; musicStart(); renderCcPanel(); renderWidgetMusic(); };
  const muNext=b.querySelector('#qs-mu-next');
  if(muNext) muNext.onclick=()=>{ musicStop(); musicIdx=0; musicElapsed=0; musicTrack=(musicTrack+1)%MUSIC_TRACKS.length; musicStart(); renderCcPanel(); renderWidgetMusic(); };
  b.querySelectorAll('[data-cc]').forEach(t=>t.onclick=(e)=>{ e.stopPropagation();
    const k=t.dataset.cc;
    if(k==='wifi'){ if(cc.airplane){ toast('Turn off Airplane Mode first.'); return; } cc.wifi=!cc.wifi; }
    else if(k==='bt'){ if(cc.airplane){ toast('Turn off Airplane Mode first.'); return; } cc.bt=!cc.bt; }
    else if(k==='power'){ cc.power=CC_POWERS[(CC_POWERS.indexOf(cc.power)+1)%CC_POWERS.length]; toast('Power Mode: '+cc.power); }
    else if(k==='night'){ cc.night=!cc.night; }
    else if(k==='dark'){ cc.dark=!cc.dark; applyDarkStyle(); }
    else if(k==='dnd'){ cc.dnd=!cc.dnd; }
    else if(k==='airplane'){ cc.airplane=!cc.airplane; if(cc.airplane){ cc.wifiPrev=cc.wifi; cc.wifi=false; cc.bt=false; } else { cc.wifi=cc.wifiPrev; } }
    else if(k==='wallpaper'){ cycleWallpaper(); }
    else if(k==='whatsnew'){ setWhatsnew(!whatsnewOn()); }
    else if(k==='share'){ hideCcPanel(); shareWorkspace(); }
    else if(k==='mode'){ hideCcPanel(); setMode(mode==='hacker'?'recruiter':'hacker'); }
    saveCc(); applyCc(); renderCcPanel();
  });
}

"""

s = s[:start] + NEW + s[end:]
io.open(APP, 'w', encoding='utf-8').write(s)

css = io.open(CSS, encoding='utf-8').read()
assert '.qs-grid{' not in css
css += """
/* Quick Settings — Windows 11 flyout (last image) */
.qs-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:2px 0 12px}
.qs-tile{display:flex;align-items:center;gap:10px;background:var(--panel2);border:1px solid var(--border);border-radius:12px;padding:12px;color:var(--text);cursor:pointer;text-align:left;min-width:0}
.qs-tile:hover{border-color:var(--green)}
.qs-tile:focus-visible{outline:2px solid var(--green);outline-offset:1px}
.qs-tile.on{background:var(--green);border-color:var(--green);color:var(--btn-text)}
.qs-tile.on .qs-tile-txt i{color:inherit;opacity:.75}
.qs-tile-ico{flex:none}
.qs-tile-ico svg{width:20px;height:20px;display:block}
.qs-tile-txt{flex:1;min-width:0;display:flex;flex-direction:column}
.qs-tile-txt b{font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.qs-tile-txt i{font-style:normal;font-size:11px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.qs-music{display:flex;align-items:center;gap:10px;background:var(--panel2);border:1px solid var(--border);border-radius:12px;padding:10px 12px;margin-bottom:12px}
.qs-mu-ico{flex:none}
.qs-mu-ico svg{width:20px;height:20px}
.qs-mu-txt{flex:1;min-width:0;display:flex;flex-direction:column}
.qs-mu-txt b{font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.qs-mu-txt i{font-style:normal;font-size:11px;color:var(--muted)}
.qs-mu-btns{display:flex;gap:2px;flex:none}
.qs-mu-btns button{width:30px;height:30px;border-radius:50%;border:0;background:transparent;color:var(--text);cursor:pointer;font-size:13px}
.qs-mu-btns button:hover{background:rgba(255,255,255,.12)}
.qs-more{margin-bottom:12px}
.qs-more-btn{background:none;border:0;color:var(--muted);cursor:pointer;font-size:12px;padding:4px 0}
.qs-more-btn:hover{color:var(--text)}
.qs-more-row{display:flex;align-items:center;gap:10px;width:100%;background:transparent;border:0;border-bottom:1px solid rgba(255,255,255,.06);color:var(--text);cursor:pointer;text-align:left;padding:9px 2px}
.qs-more-row:hover{background:rgba(255,255,255,.05)}
.qs-more-row .qs-state{margin-left:auto;font-size:12px;color:var(--muted)}
.qs-more-row.on .qs-state{color:var(--green)}
.qs-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;border-top:1px solid var(--divider);padding-top:12px}
"""
io.open(CSS, 'w', encoding='utf-8').write(css)
print('quick settings done')
