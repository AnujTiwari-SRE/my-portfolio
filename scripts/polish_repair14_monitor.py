#!/usr/bin/env python3
"""Repair 14, part 2: rewrite openMonitor — real per-window facts, real
main-thread load + JS heap, real Device block, no simulated numbers.
Patches scripts/new_monitor.js AND the spliced copy in js/app.js identically
(the two copies are identical except for new_monitor.js's header comment).
All replacements assert their anchor occurs exactly once (or the stated count).
"""
import io

MON = '/home/hatch/workspace/ciago-os-portfolio/scripts/new_monitor.js'
APP = '/home/hatch/workspace/ciago-os-portfolio/js/app.js'

def load(p):
    return io.open(p, encoding='utf-8').read()

def rep(s, old, new, count=1):
    n = s.count(old)
    assert n == count, 'anchor count %d (want %d) for: %r' % (n, count, old[:90])
    return s.replace(old, new)

# ---------- new renderProcs / tick bodies (JS source) ----------
NEW_PROCS = '''  const renderProcs=()=>{
    const q=(b.querySelector('#tm-q').value||'').toLowerCase();
    let rows=Object.keys(windows).map(id=>{
      const el=windows[id];
      return {id:id, name:(el.querySelector('.win-title-text')||{}).textContent||id, status:winStatus(id), openedAt:el._openedAt||null, size:winSize(id), sizeN:(el.offsetWidth||0)*(el.offsetHeight||0)};
    });
    if(q) rows=rows.filter(r=>r.name.toLowerCase().includes(q));
    rows.sort((a,c)=>{ let k; if(sortKey==='name') k=a.name.localeCompare(c.name); else if(sortKey==='status') k=a.status.localeCompare(c.status); else if(sortKey==='opened') k=(a.openedAt||0)-(c.openedAt||0); else k=a.sizeN-c.sizeN; return k*sortDir; });
    const rowsEl=b.querySelector('#tm-rows');
    let rowsHtml=rows.map(r=>'<tr data-id="'+esc(r.id)+'" class="'+(selId===r.id?'sel':'')+'"><td>'+esc(r.name)+'</td><td>'+esc(r.status)+'</td><td>'+(r.openedAt?fmtAgo(Date.now()-r.openedAt):'\\u2014')+'</td><td>'+esc(r.size)+'</td></tr>').join('');
    if(rows.length<3) rowsHtml+='<tr class="tm-hint"><td colspan="4" class="muted">Open an app or a window and it will show up here as a process.</td></tr>';
    rowsEl.innerHTML=rowsHtml||'<tr><td colspan="4" class="muted">No windows open.</td></tr>';
    rowsEl.querySelectorAll('tr[data-id]').forEach(tr=>{
      tr.onclick=()=>{ selId=tr.dataset.id; renderProcs(); };
      tr.ondblclick=()=>{ focusWin(tr.dataset.id); };
    });
    syncEnd();
  };
'''

NEW_DEVICE = '''  const renderDevice=async()=>{
    const d=b.querySelector('#tm-device'); if(!d) return;
    const cores=(typeof navigator!=='undefined' && navigator.hardwareConcurrency)||null;
    const bat=await getBatteryInfo();
    const st=await getStorageInfo();
    const lat=await measureLatency();
    const conn=netConnInfo();
    const batTxt=bat?(Math.round(bat.level*100)+'%'+(bat.charging?' (charging)':' (on battery)')):'\\u2014';
    const stTxt=st?(fmtBytes(st.used)+' / '+fmtBytes(st.quota)):'\\u2014';
    const latTxt=lat!=null?(lat+' ms'):'\\u2014';
    const connTxt=(conn&&conn.type)?(conn.type+(conn.downlink!=null?' \\u00b7 '+conn.downlink+' Mbps':'')):'';
    d.innerHTML='<span>Cores <b>'+(cores||'\\u2014')+'</b></span><span>Battery <b>'+batTxt+'</b></span><span>Storage <b>'+stTxt+'</b></span><span>Network <b>'+latTxt+'</b>'+(connTxt?' \\u00b7 '+connTxt:'')+'</span>';
  };
'''

NEW_TICK = '''  const tick=()=>{
    if(!document.contains(b)) return;
    const main=mainThreadLoad();
    const heap=jsHeapInfo();
    mainHist.push(main); if(mainHist.length>60) mainHist.shift();
    if(heap){ heapHist.push(heap.pct); if(heapHist.length>60) heapHist.shift(); }
    renderProcs();
    const valEl=b.querySelector('#tm-res-val');
    if(valEl) valEl.textContent=(res==='main'?main+'%':(heap?heap.pct+'%':'\\u2014'));
    const up=Math.floor((Date.now()-bootAt)/1000); const upStr=Math.floor(up/60)+'m '+String(up%60).padStart(2,'0')+'s';
    const sb=b.querySelector('#tm-status');
    if(sb) sb.innerHTML='<span>Processes <b>'+Object.keys(windows).length+'</b></span><span>Main thread <b>'+main+'%</b></span><span>JS heap <b>'+(heap?heap.pct+'%':'\\u2014')+'</b></span><span>Session uptime <b>'+upStr+'</b></span>';
    const st=b.querySelector('#tm-stats');
    if(st){
      st.innerHTML=res==='main'
        ?'<span>Main-thread load <b>'+main+'%</b></span><span>Cores <b>'+((typeof navigator!=='undefined' && navigator.hardwareConcurrency)||'\\u2014')+'</b></span><span>Processes <b>'+Object.keys(windows).length+'</b></span><span>Session uptime <b>'+upStr+'</b></span>'
        :'<span>In use <b>'+(heap?heap.pct+'%':'\\u2014')+'</b></span><span>JS heap <b>'+(heap?heap.usedMB+' MB of '+heap.limitMB+' MB':'\\u2014')+'</b></span><span>Session uptime <b>'+upStr+'</b></span>';
    }
    if(!b.querySelector('#tm-performance').hidden) drawGraph();
  };
'''

def patch_monitor(s):
    # --- Processes table: real columns + honest footer ---
    s = rep(s, '<th data-sort="name">Name</th><th data-sort="cpu">CPU</th><th data-sort="mem">Memory</th><th data-sort="disk">Disk</th><th data-sort="net">Network</th><th>Status</th>',
            '<th data-sort="name">Name</th><th data-sort="status">Status</th><th data-sort="opened">Opened</th><th data-sort="size">Size</th>')
    s = rep(s, "Processes are your open windows. CPU, Memory, Disk and Network are simulated in your browser (labelled). Click a row to select it, double-click to bring its window forward. End task closes the selected window — it cannot end the System Monitor itself.",
            "Processes are your open windows. A browser cannot measure per-window CPU or memory, so this table shows real window facts instead \\u2014 status, open time and size. Click a row to select it, double-click to bring its window forward. End task closes the selected window \\u2014 it cannot end the System Monitor itself.")
    # --- Performance tab: real resources + device block ---
    s = rep(s, '<button class="tm-res-btn on" data-res="cpu">CPU</button>',
            '<button class="tm-res-btn on" data-res="main">Main thread</button>')
    s = rep(s, '<button class="tm-res-btn" data-res="mem">Memory</button>',
            '<button class="tm-res-btn" data-res="heap">JS heap</button>')
    s = rep(s, '<b id="tm-res-name">CPU</b>', '<b id="tm-res-name">Main thread</b>')
    s = rep(s, "<div class=\"tm-canvas-wrap\"><canvas id=\"tm-canvas\"></canvas><div class=\"tm-tip\" id=\"tm-tip\" hidden></div></div>",
            "<div class=\"tm-canvas-wrap\"><canvas id=\"tm-canvas\"></canvas><div class=\"tm-tip\" id=\"tm-tip\" hidden></div><div class=\"tm-graph-msg\" id=\"tm-graph-msg\" hidden></div></div>")
    s = rep(s, "<div class=\"tm-stats\" id=\"tm-stats\"></div>",
            "<div class=\"tm-stats\" id=\"tm-stats\"></div><div class=\"tm-device\" id=\"tm-device\"></div>")
    # --- state: no more fake cpu/ram/procVals ---
    s = rep(s, "let cpu=32, ram=45, cpuHist=[], memHist=[], selId=null, sortKey='cpu', sortDir=-1, res='cpu', hoverIdx=-1;",
            "let mainHist=[], heapHist=[], selId=null, sortKey='name', sortDir=1, res='main', hoverIdx=-1;")
    s = rep(s, "  const procVals={};\n", "")
    # --- renderProcs: replace the whole function (marker splice) ---
    a = s.index("  const renderProcs=()=>{")
    b = s.index("  b.querySelector('#tm-end').onclick", a)
    assert a > 0 and b > a, 'renderProcs markers not found'
    s = s[:a] + NEW_PROCS + s[b:]
    # --- End task: no procVals to delete ---
    s = rep(s, "const id=selId; selId=null; delete procVals[id]; closeWin(id);",
            "const id=selId; selId=null; closeWin(id);")
    # --- res buttons: Main thread / JS heap ---
    s = rep(s, "res=x.dataset.res; b.querySelector('#tm-res-name').textContent=res==='cpu'?'CPU':'Memory';",
            "res=x.dataset.res; b.querySelector('#tm-res-name').textContent=res==='main'?'Main thread':'JS heap';")
    # --- graph histories (drawGraph + hover handler) ---
    s = rep(s, "const hist=res==='cpu'?cpuHist:memHist;", "const hist=res==='main'?mainHist:heapHist;", count=2)
    # --- drawGraph: honest message when the JS heap API is absent ---
    s = rep(s, "    const ctx=cv.getContext('2d'); ctx.setTransform(dpr,0,0,dpr,0,0); ctx.clearRect(0,0,w,h);",
            "    const ctx=cv.getContext('2d'); ctx.setTransform(dpr,0,0,dpr,0,0); ctx.clearRect(0,0,w,h);\n    const msg=b.querySelector('#tm-graph-msg');\n    if(res==='heap' && !jsHeapInfo()){ if(msg){ msg.hidden=false; msg.textContent='JS heap is not available in this browser \\u2014 performance.memory only exists in Chrome/Edge. No number is shown instead.'; } return; }\n    if(msg) msg.hidden=true;")
    # --- renderDevice before tick ---
    s = rep(s, "  const tick=()=>{", NEW_DEVICE + "  const tick=()=>{")
    # --- tick: replace the whole function (marker splice) ---
    a = s.index("  const tick=()=>{")
    b = s.index("  renderEdge(); renderProcs(); tick();", a)
    assert a > 0 and b > a, 'tick markers not found'
    s = s[:a] + NEW_TICK + s[b:]
    # --- boot + 10s interval also refresh the Device block ---
    s = rep(s, "  renderEdge(); renderProcs(); tick();",
            "  renderEdge(); renderProcs(); renderDevice(); tick();")
    s = rep(s, "const iv2=setInterval(()=>{ if(!document.contains(b)){ clearInterval(iv2); return; } renderEdge(); },10000);",
            "const iv2=setInterval(()=>{ if(!document.contains(b)){ clearInterval(iv2); return; } renderEdge(); renderDevice(); },10000);")
    return s

# new_monitor.js: keep its header comment, patch the function
mon = load(MON)
head, _, body = mon.partition('\n')
assert head.startswith('/* --- System Monitor'), 'unexpected new_monitor.js header'
body2 = patch_monitor(body)
assert 'Math.random' not in body2 and 'Math.sin' not in body2 and '(simulated)' not in body2 and 'procVals' not in body2 and 'cpuHist' not in body2, 'leftover fake values in new_monitor.js'
io.open(MON, 'w', encoding='utf-8').write(head + '\n' + body2)
print('new_monitor.js patched')

# js/app.js: patch only the spliced openMonitor copy
app = load(APP)
a = app.index('function openMonitor(){')
b = app.index('function searchItems(){', a)
assert a > 0 and b > a, 'openMonitor markers not found in js/app.js'
seg = patch_monitor(app[a:b])
assert 'Math.random' not in seg and 'Math.sin' not in seg and '(simulated)' not in seg and 'procVals' not in seg and 'cpuHist' not in seg, 'leftover fake values in spliced openMonitor'
app = app[:a] + seg + app[b:]
io.open(APP, 'w', encoding='utf-8').write(app)
print('js/app.js openMonitor patched')
