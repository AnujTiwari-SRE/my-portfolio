import re

# Aero Phase 4, part 5 — btop: a REAL interactive terminal monitor
# (user, 2026-11-30 20:48 IST). `btop` in the terminal opens a live
# monitor inside the terminal: CPU/MEM bars, real edge telemetry from
# /api/os/sysinfo, and the open windows as its process table. Arrow
# keys select a process, p pauses, q quits. CPU is simulated
# in-browser and labelled as such — same honest approach as the
# System Monitor app, which the monitor already labels.

js_path = "js/app.js"
js = open(js_path, encoding="utf-8").read()

# 1) Add 'btop' to the command list + help text.
old = "'session'];"
assert js.count(old) == 1, "COMMANDS tail not found"
js = js.replace(old, "'session','btop'];")
old = "matrix, hack, defend, clear, date, echo"
assert js.count(old) == 1, "help text not found"
js = js.replace(old, "matrix, hack, defend, btop, clear, date, echo")

# 2) The btop case, right after the monitor case.
old = "    case 'monitor': openMonitor(); print(out,'Opened System Monitor.\\n'); break;"
assert js.count(old) == 1, "monitor case not found"
js = js.replace(old, old + """
    case 'btop': openBtop(out); break;""")

# 3) openBtop, right before printFetch.
old = "async function printFetch(out){"
assert js.count(old) == 1, "printFetch not found"
js = js.replace(old, """let btopIv=null, btopSel=0, btopPaused=false;
async function openBtop(out){
  if(document.querySelector('.btop')){ print(out,'btop is already running — click its window and press q to quit.\\n'); return; }
  const box=document.createElement('div'); box.className='btop'; box.tabIndex=0;
  out.appendChild(box); box.focus();
  let cpu=32;
  const render=async()=>{
    const s=await fetchSysinfo();
    cpu=Math.max(5,Math.min(92,cpu+(Math.random()-0.5)*18));
    let ram; if(performance.memory){ ram=Math.round(performance.memory.usedJSHeapSize/performance.memory.jsHeapSizeLimit*100); }
    else { ram=Math.max(20,Math.min(85,45+Math.round(Math.sin(Date.now()/9000)*15))); }
    const procs=Object.keys(windows).map(id=>({id:id, title:((windows[id].querySelector('.win-title-text')||{}).textContent||id)}));
    if(btopSel>=procs.length) btopSel=Math.max(0, procs.length-1);
    const bar=(v)=>'['+'█'.repeat(Math.round(v/5))+'░'.repeat(20-Math.round(v/5))+']';
    box.innerHTML='<div class="btop-head">btop — live edge telemetry <span class="muted">(CPU simulated in-browser)</span></div>'
      +'<div>CPU '+bar(cpu)+' '+Math.round(cpu)+'%</div>'
      +'<div>MEM '+bar(ram)+' '+ram+'%</div>'
      +'<div class="muted">Edge '+(s.colo||'—')+' · '+(s.country||'—')+' · '+(s.asn?'AS'+s.asn:'—')+' · GitHub '+(s.github&&s.github.public_repos!=null?s.github.public_repos+' repos':'—')+'</div>'
      +'<div class="btop-procs">'+(procs.map((p,i)=>'<div class="'+(i===btopSel?'sel':'')+'">▸ '+esc(p.title)+' <span class="muted">['+esc(p.id)+']</span></div>').join('')||'<div class="muted">No windows open.</div>')+'</div>'
      +'<div class="btop-foot muted">↑↓ select · p pause · q quit</div>';
  };
  await render();
  btopIv=setInterval(()=>{ if(!document.contains(box)){ clearInterval(btopIv); btopIv=null; return; } if(!btopPaused) render(); },2000);
  box.addEventListener('keydown', e=>{
    if(e.key==='q'||e.key==='Escape'){ e.preventDefault(); clearInterval(btopIv); btopIv=null; box.remove(); print(out,'btop closed.\\n'); }
    else if(e.key==='ArrowDown'){ e.preventDefault(); btopSel++; render(); }
    else if(e.key==='ArrowUp'){ e.preventDefault(); btopSel=Math.max(0,btopSel-1); render(); }
    else if(e.key==='p'){ e.preventDefault(); btopPaused=!btopPaused; render(); }
  });
  box.addEventListener('click', ()=>box.focus());
}
""" + old)
open(js_path, "w", encoding="utf-8").write(js)
print("btop built")

css_path = "css/styles.css"
css = open(css_path, encoding="utf-8").read()
anchor = "#term.term-kali{background:rgba(19,21,26,.55)}"
assert css.count(anchor) == 1, "term-kali rule not found"
css = css.replace(anchor, anchor + """
.btop{border:1px solid rgba(255,255,255,.2);border-radius:8px;padding:10px 12px;margin:6px 0;background:rgba(0,0,0,.35);font-size:12.5px;line-height:1.6;outline:none}
.btop:focus{border-color:#22d3ee}
.btop-head{font-weight:700;margin-bottom:4px}
.btop-procs{margin-top:6px}
.btop-procs .sel{background:rgba(34,211,238,.18);border-radius:4px}
.btop-foot{margin-top:6px}""")
open(css_path, "w", encoding="utf-8").write(css)
print("btop CSS added")

t_path = "tests/test.js"
t = open(t_path, encoding="utf-8").read()
anchor = "  test('Phase 4 Ctrl+K Spotlight: grouped results, arrow-key navigation, Enter to open', () => {"
assert t.count(anchor) == 1, "btop test anchor not found"
t = t.replace(anchor, """  test('Phase 4 btop: a real interactive terminal monitor', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    assert.ok(js.includes("'btop'"), 'btop is a terminal command');
    assert.ok(js.includes("case 'btop': openBtop(out);"), 'the terminal runs btop');
    assert.ok(js.includes('async function openBtop(out)'), 'btop opens inside the terminal');
    assert.ok(js.includes('fetchSysinfo()'), 'btop reads real edge telemetry');
    assert.ok(js.includes("setInterval(()=>{ if(!document.contains(box))"), 'btop refreshes live and stops when closed');
    assert.ok(js.includes("e.key==='q'"), 'q quits btop');
    assert.ok(js.includes("e.key==='p'"), 'p pauses btop');
    assert.ok(js.includes("CPU simulated in-browser"), 'btop labels its simulated CPU honestly');
    assert.ok(js.includes("Object.keys(windows).map(id=>"), 'btop lists the real open windows as processes');
    assert.ok(css.includes('.btop{'), 'btop has its own terminal styling');
    assert.ok(css.includes('.btop-procs .sel{'), 'the selected process is highlighted');
  });
""" + anchor)
open(t_path, "w", encoding="utf-8").write(t)
print("btop tests added")
