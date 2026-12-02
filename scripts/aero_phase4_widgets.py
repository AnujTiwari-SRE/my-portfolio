import re

# Aero Phase 4, part 3 — glass widgets (user, 2026-11-30): the desktop
# gets an Aero glass widgets column on the right: the System Monitor
# card (the Conky edge panel, restyled Aero, plus live CPU/RAM bars),
# a calendar widget (real date, today highlighted, opens Calendar)
# and a music widget (current track + play/pause, wired to the real
# WebAudio player). All three hide with the existing Settings
# "Desktop Widget" toggle; hidden on small profiles like Conky was.

h_path = "index.html"
h = open(h_path, encoding="utf-8").read()
old = '    <div id="conky" style="display:none" aria-label="Live system status"></div>'
assert h.count(old) == 1, "conky element not found"
h = h.replace(old, """    <div id="widgets" style="display:none" aria-label="Desktop widgets">
      <div id="conky" aria-label="Live system status"></div>
      <div id="widget-cal" class="widget" role="button" tabindex="0" aria-label="Calendar widget — opens Calendar"></div>
      <div id="widget-music" class="widget" aria-label="Music widget"></div>
    </div>""")
open(h_path, "w", encoding="utf-8").write(h)
print("widgets column added")

js_path = "js/app.js"
js = open(js_path, encoding="utf-8").read()

# 1) renderConky toggles the whole column and gains CPU/RAM bars.
old = """  const el=document.getElementById('conky'); if(!el) return;
  if(!conkyOn()){ el.style.display='none'; return; }
  el.style.display='';"""
assert js.count(old) == 1, "renderConky head not found"
js = js.replace(old, """  const el=document.getElementById('conky'); if(!el) return;
  const wcol=document.getElementById('widgets'); if(wcol) wcol.style.display=conkyOn()?'':'none';
  if(!conkyOn()){ el.style.display='none'; return; }
  el.style.display='';""")

old = """    +'<div class="ck-div"></div><div class="ck-label">Services</div><div>'+dots+'</div>';"""
assert js.count(old) == 1, "conky services block not found"
js = js.replace(old, """    +'<div class="ck-div"></div><div class="ck-label">Services</div><div>'+dots+'</div>'
    +'<div class="ck-div"></div><div class="ck-label">System</div>'
    +'<div class="row"><span>CPU</span><b id="ck-cpu-v">…</b></div><div class="sys-bar"><i id="ck-cpu" style="width:0%"></i></div>'
    +'<div class="row"><span>Memory</span><b id="ck-ram-v">…</b></div><div class="sys-bar"><i id="ck-ram" style="width:0%"></i></div>'
    +'<p class="muted" style="font-size:10px;margin:4px 0 0">CPU simulated in-browser, like the System Monitor.</p>';""")

# 2) Widget renderers + the 2s tick, right after refreshConky.
old = """async function refreshConky(){
  const t0=performance.now();
  const sys=await fetchSysinfo(true);
  renderConky(sys, Math.round(performance.now()-t0));
}"""
assert js.count(old) == 1, "refreshConky not found"
js = js.replace(old, old + """
function musicPlaying(){ return !!musicTimer; }
function renderWidgetCal(){
  const el=document.getElementById('widget-cal'); if(!el) return;
  const t=istParts();
  const monthLong=new Date(t.year, t.month-1, 1).toLocaleString('en-IN',{month:'long'});
  const first=new Date(t.year, t.month-1, 1); const startDow=first.getDay();
  const days=new Date(t.year, t.month, 0).getDate();
  let cells=['S','M','T','W','T','F','S'].map(d=>'<span class="wd">'+d+'</span>').join('');
  for(let i=0;i<startDow;i++) cells+='<span class="oth">·</span>';
  for(let d=1;d<=days;d++) cells+='<span class="'+(d===t.day?'today':'')+'">'+d+'</span>';
  el.innerHTML='<div class="wg-head"><span>'+icon('calendar')+' '+monthLong+' '+t.year+'</span></div><div class="wg-cal">'+cells+'</div>';
}
function renderWidgetMusic(){
  const el=document.getElementById('widget-music'); if(!el) return;
  const tr=MUSIC_TRACKS[musicTrack];
  el.innerHTML='<div class="wg-head"><span>'+icon('music')+' Music</span></div><p class="wg-track">'+esc(tr.name)+' <span class="muted">· '+tr.wave+' · '+tr.bpm+' BPM</span></p><button class="btn small" id="wg-mu-play">'+(musicPlaying()?'Pause':'Play')+'</button> <button class="btn small ghost" id="wg-mu-open">Open Player</button>';
  el.querySelector('#wg-mu-play').onclick=()=>{ if(musicPlaying()){ musicStop(); } else { musicStart(); } renderWidgetMusic(); };
  el.querySelector('#wg-mu-open').onclick=()=>route('music');
}
let wgCpu=32;
function tickWidgets(){
  const col=document.getElementById('widgets'); if(!col || col.style.display==='none') return;
  wgCpu=Math.max(5,Math.min(92,wgCpu+(Math.random()-0.5)*18));
  let ram;
  if(performance.memory){ ram=Math.round(performance.memory.usedJSHeapSize/performance.memory.jsHeapSizeLimit*100); }
  else { ram=Math.max(20,Math.min(85,45+Math.round(Math.sin(Date.now()/9000)*15))); }
  const c=document.getElementById('ck-cpu'), cv=document.getElementById('ck-cpu-v');
  if(c) c.style.width=wgCpu+'%'; if(cv) cv.textContent=Math.round(wgCpu)+'%';
  const r=document.getElementById('ck-ram'), rv=document.getElementById('ck-ram-v');
  if(r) r.style.width=ram+'%'; if(rv) rv.textContent=ram+'%';
}
function renderWidgets(){ renderWidgetCal(); renderWidgetMusic(); refreshConky(); }""")

# 3) Wire renderWidgets into startup + the 2s tick into the loops block.
old = "  refreshConky();"
assert js.count(old) == 1, "startup refreshConky not found"
js = js.replace(old, "  renderWidgets();")
old = "  if(!window.__osLoops){ window.__osLoops=1; setInterval(()=>{ refreshConky(); }, 120000); /* Conky/edge status refresh every 2 min */ setInterval(()=>{ wallPoll(); }, 15000); }"
assert js.count(old) == 1, "loops block not found"
js = js.replace(old, "  if(!window.__osLoops){ window.__osLoops=1; setInterval(()=>{ refreshConky(); }, 120000); /* Conky/edge status refresh every 2 min */ setInterval(()=>{ wallPoll(); }, 15000); setInterval(()=>{ tickWidgets(); }, 2000); }")
old = "    const hd=el.querySelector('.ck-head'); if(hd){ hd.style.cursor='pointer'; hd.title='Tap to expand / collapse'; hd.onclick=()=>{ if(['cover','phone'].includes(viewportProfile())) el.classList.toggle('collapsed'); }; } }"
assert js.count(old) == 1, "conky collapse wiring not found"
js = js.replace(old, old + """
  const cal=document.getElementById('widget-cal'); if(cal){ cal.onclick=()=>route('calendar'); cal.onkeydown=e=>{ if(e.key==='Enter') route('calendar'); }; }""")
open(js_path, "w", encoding="utf-8").write(js)
print("widget renderers + tick wired")

css_path = "css/styles.css"
css = open(css_path, encoding="utf-8").read()
old = "#conky{position:fixed;right:14px;top:50px;width:236px;z-index:5;background:rgba(0,0,0,.45);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid rgba(255,255,255,.1);border-radius:16px;padding:12px 14px;color:#e8e8e8;font-size:12.5px;line-height:1.5;box-shadow:0 8px 24px rgba(0,0,0,.35)}"
assert css.count(old) == 1, "conky rule not found"
css = css.replace(old, """#widgets{position:fixed;right:14px;top:50px;width:236px;z-index:5;display:flex;flex-direction:column;gap:12px}
#conky{background:rgba(35,38,51,.78);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);border:1px solid rgba(255,255,255,.16);border-radius:14px;padding:12px 14px;color:#e8e8e8;font-size:12.5px;line-height:1.5;box-shadow:0 8px 24px rgba(0,0,0,.35)}
.widget{background:rgba(35,38,51,.78);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);border:1px solid rgba(255,255,255,.16);border-radius:14px;padding:12px 14px;color:#e8e8e8;font-size:12.5px;box-shadow:0 8px 24px rgba(0,0,0,.35)}
.wg-head{display:flex;align-items:center;font-size:11px;letter-spacing:.1em;text-transform:uppercase;font-weight:700;color:#fff;margin-bottom:8px}
.wg-head svg{width:13px;height:13px;margin-right:6px}
.wg-cal{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;text-align:center;font-size:11px}
.wg-cal .wd{color:#9a9996;font-weight:700}
.wg-cal .today{background:#22d3ee;color:#0d1526;border-radius:50%;font-weight:700}
.wg-cal .oth{color:#666}
.wg-track{margin:0 0 8px;font-size:12.5px}
#widget-cal{cursor:pointer}""")
# Hide the whole column on small profiles, like Conky was.
old = "  #conky{display:none}"
assert css.count(old) == 1, "small-profile conky rule not found"
css = css.replace(old, "  #conky{display:none}\n  #widgets{display:none}")
open(css_path, "w", encoding="utf-8").write(css)
print("widget CSS added")

t_path = "tests/test.js"
t = open(t_path, encoding="utf-8").read()
anchor = "  test('Phase 4 side notification bar: bell in the taskbar, calendar popover is calendar-only', () => {"
assert t.count(anchor) == 1, "widget test anchor not found"
t = t.replace(anchor, """  test('Phase 4 glass widgets: monitor card + calendar + music on the desktop', () => {
    const js = read('js/app.js');
    const html = read('index.html');
    const css = read('css/styles.css');
    assert.ok(html.includes('id="widgets"'), 'a widgets column sits on the desktop');
    assert.ok(html.includes('id="widget-cal"'), 'a calendar widget exists');
    assert.ok(html.includes('id="widget-music"'), 'a music widget exists');
    assert.ok(js.includes('function renderWidgetCal()'), 'the calendar widget renders the real date');
    assert.ok(js.includes('function renderWidgetMusic()'), 'the music widget renders the real track');
    assert.ok(js.includes('function tickWidgets()'), 'the monitor card ticks live every 2s');
    assert.ok(js.includes("musicStart()"), 'the music widget plays through the real player');
    assert.ok(js.includes("musicStop()"), 'the music widget pauses through the real player');
    assert.ok(js.includes("cal.onclick=()=>route('calendar')"), 'clicking the calendar widget opens Calendar');
    assert.ok(js.includes('CPU simulated in-browser, like the System Monitor'), 'the widget labels its simulated CPU honestly');
    assert.ok(css.includes('#widgets{position:fixed;right:14px;top:50px'), 'the widgets column lives top-right');
    assert.ok(css.includes('.widget{background:rgba(35,38,51,.78)'), 'widgets are Aero glass');
    assert.ok(css.includes('#widgets{display:none}'), 'widgets hide on small profiles');
  });
""" + anchor)
open(t_path, "w", encoding="utf-8").write(t)
print("widget tests added")
