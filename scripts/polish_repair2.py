#!/usr/bin/env python3
"""Repair round 2 (browser verification 2026-12-03 14:47-14:50 IST).

1. Network widget sparkline: it drew a flat line because the scale was
   absolute (y = 34 - min(32, ping/10)), so any ping above 320 ms plotted
   at the same top edge — and pingHist only grew once per 2 min (the
   health refresh). Fix: min-max scale over the values actually in the
   history, and feed it a real round-trip measurement every 10 s from
   tickWidgets (tiny GET to /api/os/ip, no KV write) so the line takes
   shape within half a minute.
2. Terminal `open` command: `open monitor` (and settings/calc/notes/...)
   fell through to the usage text even though help lists them as apps.
   Route any known app id through route().
"""
import io

def patch(path, old, new, n=1):
    s = io.open(path, encoding='utf-8').read()
    assert old in s, 'NOT FOUND in %s: %s' % (path, old[:90])
    s = s.replace(old, new, n)
    io.open(path, 'w', encoding='utf-8').write(s)
    print('patched', path, '::', old[:60].replace('\n', ' '))

# --- 1a. renderConky: use the shared spark builder, remember last sysinfo ---
old_spark = """  const spark=pingHist.length>1?'<svg class="wg-spark" viewBox="0 0 120 36" preserveAspectRatio="none" aria-hidden="true"><polyline points="'+pingHist.map((p,i)=>{ const x=i/(pingHist.length-1)*120; const y=34-Math.min(32, p/10); return x.toFixed(1)+','+y.toFixed(1); }).join(' ')+'" fill="none" stroke="#60CDFF" stroke-width="2"/></svg>':'<span class="muted">collecting ping…</span>';"""
new_spark = """  lastSys=sys;
  const spark=netSparkSVG();"""
patch('js/app.js', old_spark, new_spark)

# --- 1b. spark builder (min-max scale) + live feed state, next to pingHist ---
old_hist = "let pingHist=[];"
new_hist = """let pingHist=[];
let lastSys=null, wgTickN=0;
function netSparkSVG(){
  if(pingHist.length<2) return '<span class="muted">collecting ping…</span>';
  const lo=Math.min.apply(null,pingHist), hi=Math.max.apply(null,pingHist), span=Math.max(5,hi-lo);
  const pts=pingHist.map((p,i)=>{ const x=(i/(pingHist.length-1)*120).toFixed(1); const y=(30-((p-lo)/span)*26).toFixed(1); return x+','+y; }).join(' ');
  return '<svg class="wg-spark" viewBox="0 0 120 36" preserveAspectRatio="none" aria-hidden="true"><polyline points="'+pts+'" fill="none" stroke="#60CDFF" stroke-width="2"/></svg>';
}"""
patch('js/app.js', old_hist, new_hist)

# --- 1c. tickWidgets: real ping every 10 s, redraw only the Network card ---
old_tick = "  if(r) r.style.width=ram+'%'; if(rv) rv.textContent=ram+'%';\n}"
new_tick = """  if(r) r.style.width=ram+'%'; if(rv) rv.textContent=ram+'%';
  if(++wgTickN%5===0){ const t0=performance.now(); fetch('/api/os/ip',{cache:'no-store'}).then(()=>{ const p=Math.round(performance.now()-t0); pingHist.push(p); if(pingHist.length>30) pingHist.shift(); const net=document.getElementById('wg-net'); if(net){ const sv=net.querySelector('.wg-spark'); if(sv) sv.outerHTML=netSparkSVG(); const nt=net.querySelector('.wg-note'); if(nt&&lastSys) nt.textContent='Edge '+(lastSys.colo||'—')+' · '+(lastSys.country||'—')+' · '+p+' ms'; } }).catch(()=>{}); }
}"""
patch('js/app.js', old_tick, new_tick)

# --- 2. `open` command: route known app ids ---
old_open = " else { print(out,'usage: open"
new_open = " else if(['terminal','projects','scheduler','opensource','settings','calc','calculator','notes','calendar','monitor','search','music','control','readme'].includes(q)){ route(q==='calculator'?'calc':q); print(out,'Opened '+q+'.\\n'); } else { print(out,'usage: open"
patch('js/app.js', old_open, new_open)

print('repair 2 done')
