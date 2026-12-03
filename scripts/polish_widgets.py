#!/usr/bin/env python3
"""Widgets -> macOS-style 3x2 grid of compact cards (last image): CPU, Memory,
Network (live ping sparkline + edge), Ciago Edge (services up), Calendar,
Music. The old single Conky card is split into four cards; the calendar and
music widgets keep their renderers and get the same card styling.
"""
import io

APP = 'js/app.js'
CSS = 'css/styles.css'
HTML = 'index.html'
s = io.open(APP, encoding='utf-8').read()

# --- 1. index.html: six cards in the widgets column ---
h = io.open(HTML, encoding='utf-8').read()
old = """    <div id="widgets" style="display:none" aria-label="Desktop widgets">
      <div id="conky" aria-label="Live system status"></div>
      <div id="widget-cal" class="widget" role="button" tabindex="0" aria-label="Calendar widget — opens Calendar"></div>
      <div id="widget-music" class="widget" aria-label="Music widget"></div>
    </div>"""
new = """    <div id="widgets" style="display:none" aria-label="Desktop widgets">
      <div id="conky" class="widget" aria-label="CPU widget"></div>
      <div id="wg-mem" class="widget" aria-label="Memory widget"></div>
      <div id="wg-net" class="widget" aria-label="Network widget"></div>
      <div id="wg-edge" class="widget" aria-label="Edge status widget"></div>
      <div id="widget-cal" class="widget" role="button" tabindex="0" aria-label="Calendar widget — opens Calendar"></div>
      <div id="widget-music" class="widget" aria-label="Music widget"></div>
    </div>"""
assert old in h; h = h.replace(old, new, 1)
io.open(HTML, 'w', encoding='utf-8').write(h)

# --- 2. ping history store ---
old = "let wgCpu=32;"
assert old in s; s = s.replace(old, "let wgCpu=32;\nlet pingHist=[];", 1)

# --- 3. renderConky renders the four system cards ---
start = s.index('function renderConky(sys, ping){')
end = s.index('async function refreshConky(){', start)
NEW = """function renderConky(sys, ping){
  const el=document.getElementById('conky'); if(!el) return;
  const wcol=document.getElementById('widgets'); if(wcol) wcol.style.display=conkyOn()?'':'none';
  if(!conkyOn()){ el.style.display='none'; return; }
  el.style.display='';
  if(ping!=null){ pingHist.push(ping); if(pingHist.length>30) pingHist.shift(); }
  const health=(sys&&sys.health)||[];
  const upCount=health.filter(h=>h.status==='up').length;
  const spark=pingHist.length>1?'<svg class="wg-spark" viewBox="0 0 120 36" preserveAspectRatio="none" aria-hidden="true"><polyline points="'+pingHist.map((p,i)=>{ const x=i/(pingHist.length-1)*120; const y=34-Math.min(32, p/10); return x.toFixed(1)+','+y.toFixed(1); }).join(' ')+'" fill="none" stroke="#60CDFF" stroke-width="2"/></svg>':'<span class="muted">collecting ping…</span>';
  el.innerHTML='<div class="wg-head"><span>'+icon('gauge')+' CPU</span></div><div class="wg-big"><b id="ck-cpu-v">…</b></div><div class="sys-bar"><i id="ck-cpu" style="width:0%"></i></div><p class="wg-note">Simulated in-browser</p>';
  const mem=document.getElementById('wg-mem'); if(mem) mem.innerHTML='<div class="wg-head"><span>'+icon('gauge')+' Memory</span></div><div class="wg-big"><b id="ck-ram-v">…</b></div><div class="sys-bar"><i id="ck-ram" style="width:0%"></i></div><p class="wg-note">'+(performance.memory?'JS heap — real':'Simulated')+'</p>';
  const net=document.getElementById('wg-net'); if(net) net.innerHTML='<div class="wg-head"><span>'+icon('activity')+' Network</span></div>'+spark+'<p class="wg-note">Edge '+esc(sys&&sys.colo?sys.colo:'—')+' · '+esc(sys&&sys.country?sys.country:'—')+' · '+(ping==null?'…':ping+' ms')+'</p>';
  const edge=document.getElementById('wg-edge'); if(edge) edge.innerHTML='<div class="ck-head"><span class="ck-dot"></span><span>Ciago Edge</span><span class="ck-live">LIVE</span></div><div class="wg-big"><b>'+esc(sys&&sys.colo?sys.colo:'—')+'</b></div><p class="wg-note">'+upCount+'/'+health.length+' services up</p>';
  const cal=document.getElementById('widget-cal'); if(cal){ cal.onclick=()=>route('calendar'); cal.onkeydown=e=>{ if(e.key==='Enter') route('calendar'); }; }
}
"""
s = s[:start] + NEW + s[end:]
io.open(APP, 'w', encoding='utf-8').write(s)

# --- 4. CSS: grid column + mac card details ---
css = io.open(CSS, encoding='utf-8').read()
old = "#widgets{position:fixed;right:14px;top:50px;width:236px;z-index:5;display:flex;flex-direction:column;gap:12px}"
new = "#widgets{position:fixed;right:14px;top:50px;width:320px;z-index:5;display:grid;grid-template-columns:1fr 1fr;gap:12px}"
assert old in css; css = css.replace(old, new, 1)
old = ".widget{background:rgba(35,38,51,.78);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);border:1px solid rgba(255,255,255,.16);border-radius:14px;padding:12px 14px;color:#e8e8e8;font-size:12.5px;box-shadow:0 8px 24px rgba(0,0,0,.35)}"
new = ".widget{background:rgba(35,38,51,.78);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:12px 14px;color:#e8e8e8;font-size:12.5px;box-shadow:0 8px 24px rgba(0,0,0,.35)}"
assert old in css; css = css.replace(old, new, 1)
assert '.wg-big{' not in css
css += """
/* macOS-style widget cards (last image) */
.wg-big{font-size:20px;font-weight:700;line-height:1.1}
.wg-big b{font-variant-numeric:tabular-nums}
.wg-note{font-size:10.5px;color:var(--muted);margin:6px 0 0}
.wg-spark{width:100%;height:36px;display:block}
#conky .wg-head{margin-bottom:6px}
#wg-mem .sys-bar,#conky .sys-bar{margin:6px 0 0}
"""
io.open(CSS, 'w', encoding='utf-8').write(css)
print('widgets done')
