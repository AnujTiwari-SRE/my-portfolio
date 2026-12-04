#!/usr/bin/env python3
"""Repair 14, part 3: btop — real main-thread load + real JS heap + real
device rows; no simulated CPU. Patches js/app.js only (marker splice of the
render function inside openBtop)."""
import io

P = '/home/hatch/workspace/ciago-os-portfolio/js/app.js'
s = io.open(P, encoding='utf-8').read()

NEW_RENDER = '''  const render=async()=>{
    const s=await fetchSysinfo();
    const main=mainThreadLoad();
    const heap=jsHeapInfo();
    const bat=await getBatteryInfo();
    const st=await getStorageInfo();
    const lat=await measureLatency();
    const conn=netConnInfo();
    const procs=Object.keys(windows).map(id=>({id:id, title:((windows[id].querySelector('.win-title-text')||{}).textContent||id)}));
    if(btopSel>=procs.length) btopSel=Math.max(0, procs.length-1);
    const bar=(v)=>'['+'\\u2588'.repeat(Math.round(v/5))+'\\u2591'.repeat(20-Math.round(v/5))+']';
    const batTxt=bat?(Math.round(bat.level*100)+'%'+(bat.charging?' charging':' on battery')):'\\u2014';
    const stTxt=st?(fmtBytes(st.used)+' / '+fmtBytes(st.quota)):'\\u2014';
    const netTxt=(lat!=null?lat+' ms':'\\u2014')+((conn&&conn.type)?' \\u00b7 '+conn.type+(conn.downlink!=null?' \\u00b7 '+conn.downlink+' Mbps':''):'');
    box.innerHTML='<div class="btop-head">btop \\u2014 live edge telemetry <span class="muted">(MAIN is this tab\\u2019s main-thread load \\u2014 a browser cannot see system CPU)</span></div>'
      +'<div>MAIN '+bar(main)+' '+main+'%</div>'
      +'<div>MEM '+(heap?bar(heap.pct)+' '+heap.pct+'%':'\\u2014 (JS heap not available in this browser)')+'</div>'
      +'<div>Cores '+((typeof navigator!=='undefined' && navigator.hardwareConcurrency)||'\\u2014')+' \\u00b7 Battery '+batTxt+' \\u00b7 Storage '+stTxt+'</div>'
      +'<div>Net '+netTxt+'</div>'
      +'<div class="muted">Edge '+(s.colo||'\\u2014')+' \\u00b7 '+(s.country||'\\u2014')+' \\u00b7 '+(s.asn?'AS'+s.asn:'\\u2014')+' \\u00b7 GitHub '+(s.github&&s.github.public_repos!=null?s.github.public_repos+' repos':'\\u2014')+'</div>'
      +'<div class="btop-procs">'+(procs.map((p,i)=>'<div class="'+(i===btopSel?'sel':'')+'">\\u25b8 '+esc(p.title)+' <span class="muted">['+esc(p.id)+']</span></div>').join('')||'<div class="muted">No windows open.</div>')+'</div>'
      +'<div class="btop-foot muted">\\u2191\\u2193 select \\u00b7 p pause \\u00b7 q quit</div>';
  };
'''

a = s.index("  let cpu=32;\n  const render=async()=>{")
b = s.index("  await render();\n  btopIv=setInterval", a)
assert a > 0 and b > a, 'btop render markers not found'
old = s[a:b]
assert 'Math.random' in old and 'Math.sin' in old, 'btop render did not contain the fake values'
s = s[:a] + NEW_RENDER + s[b:]
io.open(P, 'w', encoding='utf-8').write(s)
print('btop patched')
