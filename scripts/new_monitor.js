/* --- System Monitor — Windows Task Manager style (user, 2026-12-03 IST) --- */
function openMonitor(){
  const win=openWindow('monitor','System Monitor','');
  const b=win.querySelector('.win-body');
  b.innerHTML='<div class="tm">'
    +'<nav class="tm-nav">'
    +'<button class="tm-nav-btn on" data-tab="processes">'+icon('chart')+' Processes</button>'
    +'<button class="tm-nav-btn" data-tab="performance">'+icon('gauge')+' Performance</button>'
    +'<button class="tm-nav-btn" data-tab="services">'+icon('gear')+' Services</button>'
    +'</nav>'
    +'<div class="tm-main">'
    +'<div class="tm-view" id="tm-processes">'
    +'<div class="tm-toolbar"><input id="tm-q" placeholder="Search processes" aria-label="Search processes"><button class="btn tm-end" id="tm-end" disabled>End task</button></div>'
    +'<div class="tm-table-wrap"><table class="tm-table"><thead><tr><th data-sort="name">Name</th><th data-sort="cpu">CPU</th><th data-sort="mem">Memory</th><th data-sort="disk">Disk</th><th data-sort="net">Network</th><th>Status</th></tr></thead><tbody id="tm-rows"></tbody></table></div>'
    +'<p class="muted tm-foot">Processes are your open windows. CPU, Memory, Disk and Network are simulated in your browser (labelled). Click a row to select it, double-click to bring its window forward. End task closes the selected window — it cannot end the System Monitor itself.</p>'
    +'</div>'
    +'<div class="tm-view" id="tm-performance" hidden>'
    +'<div class="tm-perf"><div class="tm-res">'
    +'<button class="tm-res-btn on" data-res="cpu">CPU</button>'
    +'<button class="tm-res-btn" data-res="mem">Memory</button>'
    +'</div><div class="tm-graph">'
    +'<div class="tm-graph-head"><b id="tm-res-name">CPU</b><span id="tm-res-val"></span></div>'
    +'<div class="tm-canvas-wrap"><canvas id="tm-canvas"></canvas><div class="tm-tip" id="tm-tip" hidden></div></div>'
    +'<div class="tm-stats" id="tm-stats"></div>'
    +'</div></div>'
    +'<div class="tm-edge" id="tm-edge"><p class="muted">Loading edge telemetry…</p></div>'
    +'</div>'
    +'<div class="tm-view" id="tm-services" hidden>'
    +'<div class="tm-table-wrap"><table class="tm-table"><thead><tr><th>Name</th><th>Status</th><th>Response</th></tr></thead><tbody id="tm-svc"></tbody></table></div>'
    +'<p class="muted tm-foot">Live service health from /api/os/sysinfo — real checks, not simulated.</p>'
    +'</div>'
    +'<div class="tm-status" id="tm-status"></div>'
    +'</div></div>';
  let cpu=32, ram=45, cpuHist=[], memHist=[], selId=null, sortKey='cpu', sortDir=-1, res='cpu', hoverIdx=-1;
  const procVals={};
  const bootAt=Date.now();
  const syncEnd=()=>{ const e=b.querySelector('#tm-end'); e.disabled=!selId || selId==='monitor'; };
  const renderProcs=()=>{
    const q=(b.querySelector('#tm-q').value||'').toLowerCase();
    let rows=Object.keys(windows).map(id=>{
      const v=procVals[id]||(procVals[id]={cpu:5+Math.random()*40, mem:2+Math.random()*20, disk:0.1+Math.random()*1.5, net:0.1+Math.random()*4});
      return {id:id, name:windows[id].querySelector('.win-title-text').textContent, cpu:v.cpu, mem:v.mem, disk:v.disk, net:v.net};
    });
    if(q) rows=rows.filter(r=>r.name.toLowerCase().includes(q));
    rows.sort((a,c)=>{ const k=sortKey==='name'?a.name.localeCompare(c.name):a[sortKey]-c[sortKey]; return k*sortDir; });
    const rowsEl=b.querySelector('#tm-rows');
    let rowsHtml=rows.map(r=>'<tr data-id="'+esc(r.id)+'" class="'+(selId===r.id?'sel':'')+'"><td>'+esc(r.name)+'</td><td>'+r.cpu.toFixed(1)+'%</td><td>'+r.mem.toFixed(1)+'%</td><td>'+r.disk.toFixed(1)+'%</td><td>'+r.net.toFixed(1)+' Mbps</td><td>Running</td></tr>').join('');
    if(rows.length<3) rowsHtml+='<tr class="tm-hint"><td colspan="6" class="muted">Open an app or a window and it will show up here as a process.</td></tr>';
    rowsEl.innerHTML=rowsHtml||'<tr><td colspan="6" class="muted">No windows open.</td></tr>';
    rowsEl.querySelectorAll('tr[data-id]').forEach(tr=>{
      tr.onclick=()=>{ selId=tr.dataset.id; renderProcs(); };
      tr.ondblclick=()=>{ focusWin(tr.dataset.id); };
    });
    syncEnd();
  };
  b.querySelector('#tm-end').onclick=()=>{ if(!selId||selId==='monitor') return; const id=selId; selId=null; delete procVals[id]; closeWin(id); renderProcs(); };
  b.querySelector('#tm-q').oninput=renderProcs;
  b.querySelectorAll('th[data-sort]').forEach(th=>th.onclick=()=>{ const k=th.dataset.sort; if(sortKey===k) sortDir*=-1; else { sortKey=k; sortDir=k==='name'?1:-1; } renderProcs(); });
  b.querySelectorAll('.tm-nav-btn').forEach(x=>x.onclick=()=>{
    b.querySelectorAll('.tm-nav-btn').forEach(y=>y.classList.toggle('on', y===x));
    const tab=x.dataset.tab;
    b.querySelector('#tm-processes').hidden=tab!=='processes';
    b.querySelector('#tm-performance').hidden=tab!=='performance';
    b.querySelector('#tm-services').hidden=tab!=='services';
    if(tab==='performance') drawGraph();
  });
  b.querySelectorAll('.tm-res-btn').forEach(x=>x.onclick=()=>{
    b.querySelectorAll('.tm-res-btn').forEach(y=>y.classList.toggle('on', y===x));
    res=x.dataset.res; b.querySelector('#tm-res-name').textContent=res==='cpu'?'CPU':'Memory';
    drawGraph();
  });
  const cv=b.querySelector('#tm-canvas');
  const drawGraph=()=>{
    if(!document.contains(b)) return;
    const hist=res==='cpu'?cpuHist:memHist;
    const dpr=window.devicePixelRatio||1;
    const w=cv.clientWidth, h=cv.clientHeight;
    if(!w||!h) return;
    if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){ cv.width=Math.round(w*dpr); cv.height=Math.round(h*dpr); }
    const ctx=cv.getContext('2d'); ctx.setTransform(dpr,0,0,dpr,0,0); ctx.clearRect(0,0,w,h);
    ctx.strokeStyle='rgba(255,255,255,.08)'; ctx.lineWidth=1;
    [0.25,0.5,0.75].forEach(f=>{ ctx.beginPath(); ctx.moveTo(0,h*f); ctx.lineTo(w,h*f); ctx.stroke(); });
    ctx.fillStyle='rgba(255,255,255,.45)'; ctx.font='11px system-ui, sans-serif';
    ctx.fillText('100%',4,12); ctx.fillText('50%',4,h*0.5+4); ctx.fillText('0%',4,h-4);
    if(hist.length<2) return;
    const step=w/59;
    const pts=hist.map((v,i)=>[i*step, h-(v/100)*(h-8)-4]);
    const grad=ctx.createLinearGradient(0,0,0,h);
    grad.addColorStop(0,'rgba(96,205,255,.35)'); grad.addColorStop(1,'rgba(96,205,255,0)');
    ctx.beginPath(); ctx.moveTo(pts[0][0],h); pts.forEach(p=>ctx.lineTo(p[0],p[1])); ctx.lineTo(pts[pts.length-1][0],h); ctx.closePath(); ctx.fillStyle=grad; ctx.fill();
    ctx.beginPath(); pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])); ctx.strokeStyle='#60CDFF'; ctx.lineWidth=2; ctx.stroke();
    if(hoverIdx>=0 && hoverIdx<hist.length){
      const x=hoverIdx*step, y=h-(hist[hoverIdx]/100)*(h-8)-4;
      ctx.strokeStyle='rgba(255,255,255,.35)'; ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,h); ctx.stroke();
      ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(x,y,4,0,Math.PI*2); ctx.fill();
    }
  };
  cv.addEventListener('mousemove',e=>{
    const r=cv.getBoundingClientRect(); const w=cv.clientWidth;
    hoverIdx=Math.max(0,Math.min(59,Math.round((e.clientX-r.left)/w*59)));
    const hist=res==='cpu'?cpuHist:memHist;
    const tip=b.querySelector('#tm-tip');
    if(hist[hoverIdx]!=null){ tip.hidden=false; tip.textContent=hist[hoverIdx]+'% · '+(59-hoverIdx)+'s ago'; tip.style.left=Math.min(w-90, Math.max(0, e.clientX-r.left-45))+'px'; tip.style.top='8px'; }
    drawGraph();
  });
  cv.addEventListener('mouseleave',()=>{ hoverIdx=-1; b.querySelector('#tm-tip').hidden=true; drawGraph(); });
  const renderEdge=async()=>{
    const s=await fetchSysinfo();
    const e=b.querySelector('#tm-edge'); if(!e) return;
    e.innerHTML='<p>Edge colo <b>'+esc(s.colo||'—')+'</b> · Country <b>'+esc(s.country||'—')+'</b> · ASN <b>'+(s.asn?'AS'+s.asn:'—')+'</b> · TLS <b>'+esc(s.tls||'—')+'</b> · Protocol <b>'+esc(s.protocol||'—')+'</b> · GitHub <b>'+(s.github&&s.github.public_repos!=null?s.github.public_repos+' repos · '+s.github.stars+' stars':'—')+'</b></p>';
    const sv=b.querySelector('#tm-svc'); if(sv) sv.innerHTML=(s.health||[]).map(x=>'<tr><td>'+esc(x.name)+'</td><td><span class="dot" style="background:'+(x.status==='up'?'#2ecc71':'#ef4444')+'"></span> '+x.status+'</td><td class="muted">'+(x.status==='up'?x.ms+' ms':'code '+x.code)+'</td></tr>').join('')||'<tr><td colspan="3" class="muted">No health data.</td></tr>';
  };
  const tick=()=>{
    if(!document.contains(b)) return;
    cpu=Math.max(5,Math.min(92,cpu+(Math.random()-0.5)*18));
    if(performance.memory){ ram=Math.round(performance.memory.usedJSHeapSize/performance.memory.jsHeapSizeLimit*100); }
    else { ram=Math.max(20,Math.min(85,45+Math.round(Math.sin(Date.now()/9000)*15))); }
    cpuHist.push(Math.round(cpu)); if(cpuHist.length>60) cpuHist.shift();
    memHist.push(Math.round(ram)); if(memHist.length>60) memHist.shift();
    Object.keys(procVals).forEach(id=>{ if(!windows[id]){ delete procVals[id]; return; } const v=procVals[id]; v.cpu=Math.max(0.5,Math.min(60,v.cpu+(Math.random()-0.5)*6)); v.mem=Math.max(0.5,Math.min(45,v.mem+(Math.random()-0.5)*1.5)); v.disk=Math.max(0,Math.min(30,v.disk+(Math.random()-0.5)*0.8)); v.net=Math.max(0,Math.min(50,v.net+(Math.random()-0.5)*2)); });
    renderProcs();
    const valEl=b.querySelector('#tm-res-val');
    if(valEl) valEl.textContent=(res==='cpu'?Math.round(cpu):Math.round(ram))+'%';
    const up=Math.floor((Date.now()-bootAt)/1000); const upStr=Math.floor(up/60)+'m '+String(up%60).padStart(2,'0')+'s';
    const sb=b.querySelector('#tm-status');
    if(sb) sb.innerHTML='<span>Processes <b>'+Object.keys(windows).length+'</b></span><span>CPU <b>'+Math.round(cpu)+'%</b> (simulated)</span><span>Memory <b>'+Math.round(ram)+'%</b> (simulated)</span><span>Session uptime <b>'+upStr+'</b></span>';
    const st=b.querySelector('#tm-stats');
    if(st){
      st.innerHTML=res==='cpu'
        ?'<span>Utilisation <b>'+Math.round(cpu)+'%</b> (simulated)</span><span>Processes <b>'+Object.keys(windows).length+'</b></span><span>Session uptime <b>'+upStr+'</b></span>'
        :'<span>In use <b>'+Math.round(ram)+'%</b> (simulated)</span><span>JS heap <b>'+(performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576)+' MB':'—')+'</b></span><span>Session uptime <b>'+upStr+'</b></span>';
    }
    if(!b.querySelector('#tm-performance').hidden) drawGraph();
  };
  renderEdge(); renderProcs(); tick();
  const iv=setInterval(()=>{ if(!document.contains(b)){ clearInterval(iv); return; } tick(); },1000);
  const iv2=setInterval(()=>{ if(!document.contains(b)){ clearInterval(iv2); return; } renderEdge(); },10000);
}
