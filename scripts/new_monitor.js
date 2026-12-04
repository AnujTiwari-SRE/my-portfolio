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
    +'<div class="tm-table-wrap"><table class="tm-table"><thead><tr><th data-sort="name">Name</th><th data-sort="status">Status</th><th data-sort="opened">Opened</th><th data-sort="size">Size</th></tr></thead><tbody id="tm-rows"></tbody></table></div>'
    +'<p class="muted tm-foot">Processes are your open windows. A browser cannot measure per-window CPU or memory, so this table shows real window facts instead \u2014 status, open time and size. Click a row to select it, double-click to bring its window forward. End task closes the selected window \u2014 it cannot end the System Monitor itself.</p>'
    +'</div>'
    +'<div class="tm-view" id="tm-performance" hidden>'
    +'<div class="tm-perf"><div class="tm-res">'
    +'<button class="tm-res-btn on" data-res="main">Main thread</button>'
    +'<button class="tm-res-btn" data-res="heap">JS heap</button>'
    +'</div><div class="tm-graph">'
    +'<div class="tm-graph-head"><b id="tm-res-name">Main thread</b><span id="tm-res-val"></span></div>'
    +'<div class="tm-canvas-wrap"><canvas id="tm-canvas"></canvas><div class="tm-tip" id="tm-tip" hidden></div><div class="tm-graph-msg" id="tm-graph-msg" hidden></div></div>'
    +'<div class="tm-stats" id="tm-stats"></div><div class="tm-device" id="tm-device"></div>'
    +'</div></div>'
    +'<div class="tm-edge" id="tm-edge"><p class="muted">Loading edge telemetry…</p></div>'
    +'</div>'
    +'<div class="tm-view" id="tm-services" hidden>'
    +'<div class="tm-table-wrap"><table class="tm-table"><thead><tr><th>Name</th><th>Status</th><th>Response</th></tr></thead><tbody id="tm-svc"></tbody></table></div>'
    +'<p class="muted tm-foot">Live service health from /api/os/sysinfo — real checks, not simulated.</p>'
    +'</div>'
    +'<div class="tm-status" id="tm-status"></div>'
    +'</div></div>';
  let mainHist=[], heapHist=[], selId=null, sortKey='name', sortDir=1, res='main', hoverIdx=-1;
  const bootAt=Date.now();
  const syncEnd=()=>{ const e=b.querySelector('#tm-end'); e.disabled=!selId || selId==='monitor'; };
  const renderProcs=()=>{
    const q=(b.querySelector('#tm-q').value||'').toLowerCase();
    let rows=Object.keys(windows).map(id=>{
      const el=windows[id];
      return {id:id, name:windows[id].querySelector('.win-title-text').textContent, status:winStatus(id), openedAt:el._openedAt||null, size:winSize(id), sizeN:(el.offsetWidth||0)*(el.offsetHeight||0)};
    });
    if(q) rows=rows.filter(r=>r.name.toLowerCase().includes(q));
    rows.sort((a,c)=>{ let k; if(sortKey==='name') k=a.name.localeCompare(c.name); else if(sortKey==='status') k=a.status.localeCompare(c.status); else if(sortKey==='opened') k=(a.openedAt||0)-(c.openedAt||0); else k=a.sizeN-c.sizeN; return k*sortDir; });
    const rowsEl=b.querySelector('#tm-rows');
    let rowsHtml=rows.map(r=>'<tr data-id="'+esc(r.id)+'" class="'+(selId===r.id?'sel':'')+'"><td>'+esc(r.name)+'</td><td>'+esc(r.status)+'</td><td>'+(r.openedAt?fmtAgo(Date.now()-r.openedAt):'\u2014')+'</td><td>'+esc(r.size)+'</td></tr>').join('');
    if(rows.length<3) rowsHtml+='<tr class="tm-hint"><td colspan="4" class="muted">Open an app or a window and it will show up here as a process.</td></tr>';
    rowsEl.innerHTML=rowsHtml||'<tr><td colspan="4" class="muted">No windows open.</td></tr>';
    rowsEl.querySelectorAll('tr[data-id]').forEach(tr=>{
      tr.onclick=()=>{ selId=tr.dataset.id; renderProcs(); };
      tr.ondblclick=()=>{ focusWin(tr.dataset.id); };
    });
    syncEnd();
  };
  b.querySelector('#tm-end').onclick=()=>{ if(!selId||selId==='monitor') return; const id=selId; selId=null; closeWin(id); renderProcs(); };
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
    res=x.dataset.res; b.querySelector('#tm-res-name').textContent=res==='main'?'Main thread':'JS heap';
    drawGraph();
  });
  const cv=b.querySelector('#tm-canvas');
  const drawGraph=()=>{
    if(!document.contains(b)) return;
    const hist=res==='main'?mainHist:heapHist;
    const dpr=window.devicePixelRatio||1;
    const w=cv.clientWidth, h=cv.clientHeight;
    if(!w||!h) return;
    if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){ cv.width=Math.round(w*dpr); cv.height=Math.round(h*dpr); }
    const ctx=cv.getContext('2d'); ctx.setTransform(dpr,0,0,dpr,0,0); ctx.clearRect(0,0,w,h);
    const msg=b.querySelector('#tm-graph-msg');
    if(res==='heap' && !jsHeapInfo()){ if(msg){ msg.hidden=false; msg.textContent='JS heap is not available in this browser \u2014 performance.memory only exists in Chrome/Edge. No number is shown instead.'; } return; }
    if(msg) msg.hidden=true;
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
    const hist=res==='main'?mainHist:heapHist;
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
  const renderDevice=async()=>{
    const d=b.querySelector('#tm-device'); if(!d) return;
    const cores=(typeof navigator!=='undefined' && navigator.hardwareConcurrency)||null;
    const bat=await getBatteryInfo();
    const st=await getStorageInfo();
    const lat=await measureLatency();
    const conn=netConnInfo();
    const batTxt=bat?(Math.round(bat.level*100)+'%'+(bat.charging?' (charging)':' (on battery)')):'\u2014';
    const stTxt=st?(fmtBytes(st.used)+' / '+fmtBytes(st.quota)):'\u2014';
    const latTxt=lat!=null?(lat+' ms'):'\u2014';
    const connTxt=(conn&&conn.type)?(conn.type+(conn.downlink!=null?' \u00b7 '+conn.downlink+' Mbps':'')):'';
    d.innerHTML='<span>Cores <b>'+(cores||'\u2014')+'</b></span><span>Battery <b>'+batTxt+'</b></span><span>Storage <b>'+stTxt+'</b></span><span>Network <b>'+latTxt+'</b>'+(connTxt?' \u00b7 '+connTxt:'')+'</span>';
  };
  const tick=()=>{
    if(!document.contains(b)) return;
    const main=mainThreadLoad();
    const heap=jsHeapInfo();
    mainHist.push(main); if(mainHist.length>60) mainHist.shift();
    if(heap){ heapHist.push(heap.pct); if(heapHist.length>60) heapHist.shift(); }
    renderProcs();
    const valEl=b.querySelector('#tm-res-val');
    if(valEl) valEl.textContent=(res==='main'?main+'%':(heap?heap.pct+'%':'\u2014'));
    const up=Math.floor((Date.now()-bootAt)/1000); const upStr=Math.floor(up/60)+'m '+String(up%60).padStart(2,'0')+'s';
    const sb=b.querySelector('#tm-status');
    if(sb) sb.innerHTML='<span>Processes <b>'+Object.keys(windows).length+'</b></span><span>Main thread <b>'+main+'%</b></span><span>JS heap <b>'+(heap?heap.pct+'%':'\u2014')+'</b></span><span>Session uptime <b>'+upStr+'</b></span>';
    const st=b.querySelector('#tm-stats');
    if(st){
      st.innerHTML=res==='main'
        ?'<span>Main-thread load <b>'+main+'%</b></span><span>Cores <b>'+((typeof navigator!=='undefined' && navigator.hardwareConcurrency)||'\u2014')+'</b></span><span>Processes <b>'+Object.keys(windows).length+'</b></span><span>Session uptime <b>'+upStr+'</b></span>'
        :'<span>In use <b>'+(heap?heap.pct+'%':'\u2014')+'</b></span><span>JS heap <b>'+(heap?heap.usedMB+' MB of '+heap.limitMB+' MB':'\u2014')+'</b></span><span>Session uptime <b>'+upStr+'</b></span>';
    }
    if(!b.querySelector('#tm-performance').hidden) drawGraph();
  };
  renderEdge(); renderProcs(); renderDevice(); tick();
  const iv=setInterval(()=>{ if(!document.contains(b)){ clearInterval(iv); return; } tick(); },1000);
  const iv2=setInterval(()=>{ if(!document.contains(b)){ clearInterval(iv2); return; } renderEdge(); renderDevice(); },10000);
}
