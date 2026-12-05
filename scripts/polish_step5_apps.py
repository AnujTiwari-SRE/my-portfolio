#!/usr/bin/env python3
"""Step 5: built-in browser + engineering sandboxes (Browser, DB Studio,
CoveStack, PDF viewer). All in js/app.js (+ a small CSS block) and tests.
Run: python3 scripts/polish_step5_apps.py
"""
import re

P_JS = '/home/hatch/workspace/ciago-os-portfolio/js/app.js'
P_CSS = '/home/hatch/workspace/ciago-os-portfolio/css/styles.css'
P_TEST = '/home/hatch/workspace/ciago-os-portfolio/tests/test.js'

js = open(P_JS, encoding='utf-8').read()
orig_js = js

# ---------------------------------------------------------------- 1. icons
# AERO_GRAD: new gradient colours for the four apps (colours only, no images).
old_grad = " doc:['#FFFFFF','#CBD5E1']\n};"
assert old_grad in js
js = js.replace(old_grad, " doc:['#FFFFFF','#CBD5E1'],\n browser:['#38BDF8','#0369A1'], dbstudio:['#A78BFA','#6D28D9'], covestack:['#22D3EE','#0E7490'], pdfviewer:['#F87171','#B91C1C']\n};", 1)
# AERO_GLYPH: point at EXISTING icon keys only (search/chart/droplet/doc).
old_glyph = "widgets:'grid'};"
assert old_glyph in js
js = js.replace(old_glyph, "widgets:'grid',browser:'search',dbstudio:'chart',covestack:'droplet',pdfviewer:'doc'};", 1)

# ---------------------------------------------------------------- 2. AG_APPS
old_apps = "['Contact','contact','avatar'],['Settings','settings','settings']];"
assert old_apps in js
js = js.replace(old_apps, "['Contact','contact','avatar'],['Settings','settings','settings'],['Ciago Browser','browser','browser'],['DB Studio','dbstudio','dbstudio'],['CoveStack','covestack','covestack'],['Anuj_Resume.pdf','pdfviewer','pdfviewer']];", 1)

# ---------------------------------------------------------------- 3. route()
old_route = "  if(id==='music') return openMusic();\n"
assert old_route in js
js = js.replace(old_route, old_route + "  if(id==='browser') return openBrowser();\n  if(id==='dbstudio') return openDBStudio();\n  if(id==='covestack') return openCoveStack();\n  if(id==='pdfviewer') return openPDFViewer();\n", 1)

# ---------------------------------------------------------------- 4. Step 5 code
step5 = r"""
/* ---------- Step 5 — Ciago Browser (local demo browser) ---------- */
const BROWSER_BOOKMARKS=[
  ['Ciago Technologies','https://ciagotech.com'],
  ['GitHub — AnujTiwari-SRE','https://github.com/AnujTiwari-SRE'],
  ['LinkedIn','https://www.linkedin.com/in/anuj-kumar-tiwari-770a84238/'],
  ['Ciago OS (live)','https://ciago-os.anuj-7af.workers.dev/'],
  ['DuckDuckGo','https://duckduckgo.com/']
];
function browserFrameBlocked(h){
  /* h: response headers (lowercase keys) from the edge HEAD check.
     X-Frame-Options DENY/SAMEORIGIN blocks embedding (we are never
     same-origin with an external site); a CSP frame-ancestors that lists
     neither * nor our origin does too. */
  if(!h) return {blocked:false, reason:''};
  const xfo=String(h['x-frame-options']||'').toLowerCase().trim();
  if(xfo==='deny'||xfo==='sameorigin') return {blocked:true, reason:'X-Frame-Options: '+xfo};
  const csp=String(h['content-security-policy']||'');
  const m=csp.match(/frame-ancestors([^;]*)/i);
  if(m){
    const srcs=m[1].trim().split(/\s+/).filter(Boolean);
    const ok=srcs.some(s=>s==='*'||s==='https:'||s==='https://ciago-os.anuj-7af.workers.dev'||s==='https://*.anuj-7af.workers.dev');
    if(!ok) return {blocked:true, reason:'Content-Security-Policy frame-ancestors'};
  }
  return {blocked:false, reason:''};
}
function browserNavURL(raw){
  const q=(raw||'').trim();
  if(!q) return 'home';
  if(/^https?:\/\//i.test(q)) return q;
  if(/^[^\s]+\.[^\s]{2,}(\/\S*)?$/.test(q)) return 'https://'+q;
  return 'https://duckduckgo.com/?q='+encodeURIComponent(q);
}
function browserTabTitle(t){
  if(!t||t.url==='home') return 'Home';
  try{ return new URL(t.url).hostname; }catch(e){ return t.url; }
}
let BR={tabs:[], active:0, next:1};
function browserHomeHTML(){
  return '<div class="br-home"><h2>Ciago Browser</h2><p class="muted">Local demo browser — pages open in a sandboxed frame. Sites that block embedding show a preview card instead of a blank frame.</p><div class="br-marks">'+BROWSER_BOOKMARKS.map(b=>'<button class="btn small" data-bm="'+esc(b[1])+'">'+esc(b[0])+'</button>').join('')+'</div><p class="muted">Type a URL or a search in the address bar — searches go to DuckDuckGo.</p></div>';
}
function browserBlockedHTML(url, reason){
  let host=url; try{ host=new URL(url).hostname; }catch(e){}
  return '<div class="br-blocked"><h3>'+esc(host)+'</h3><p>'+esc(url)+'</p><p class="muted">This site blocks embedding ('+esc(reason||'X-Frame-Options / CSP frame-ancestors')+'), so it cannot render inside Ciago Browser. Nothing is broken — the site refuses to be framed.</p><a class="btn" href="'+esc(url)+'" target="_blank" rel="noopener">Open Externally</a> <button class="btn ghost" data-br-retry="1">Try again</button></div>';
}
function bindBrowserPane(win, pane){
  pane.querySelectorAll('[data-bm]').forEach(x=>x.onclick=()=>browserNav(win, x.dataset.bm));
  pane.querySelectorAll('[data-br-retry]').forEach(x=>x.onclick=()=>{ const t=BR.tabs[BR.active]; if(t) browserNav(win, t.url, true); });
}
function browserFillPane(win, tab){
  const pane=win.querySelector('#br-pane-'+tab.id); if(!pane) return;
  if(tab.url==='home'){ pane.innerHTML=browserHomeHTML(); bindBrowserPane(win,pane); return; }
  const url=tab.url;
  pane.innerHTML='<p class="muted">Loading '+esc(url)+'…</p><iframe sandbox="allow-scripts allow-forms" src="'+esc(url)+'" style="width:100%;height:100%;border:0" title="Browser tab"></iframe>';
  const fr=pane.querySelector('iframe');
  let done=false;
  const finish=()=>{ if(done) return; done=true; const ld=pane.querySelector('.muted'); if(ld) ld.remove(); };
  fr.addEventListener('load',()=>{ setTimeout(finish, 400); });
  setTimeout(()=>{ if(!done){ done=true; pane.innerHTML=browserBlockedHTML(url,'no response within 6s — the site may block embedding or be unreachable'); bindBrowserPane(win,pane); } }, 6000);
  /* Real framing check via the edge HEAD (returns x-frame-options / CSP). */
  fetch('/api/os/net',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tool:'curl',target:url})}).then(r=>r.json()).then(d=>{
    if(done) return;
    if(d && d.headers){ const chk=browserFrameBlocked(d.headers); if(chk.blocked){ done=true; pane.innerHTML=browserBlockedHTML(url, chk.reason); bindBrowserPane(win,pane); } }
  }).catch(()=>{});
}
function renderBrowser(win){
  const b=win.querySelector('.win-body'); if(!b) return;
  const tabsEl=b.querySelector('#br-tabs'), bodyEl=b.querySelector('#br-body'), urlInp=b.querySelector('#br-url');
  if(!tabsEl||!bodyEl) return;
  tabsEl.innerHTML=BR.tabs.map(t=>'<button class="br-tab'+(t.id===BR.active?' on':'')+'" data-tab="'+t.id+'">'+esc(t.title)+(BR.tabs.length>1?' <span data-close="'+t.id+'" title="Close tab">×</span>':'')+'</button>').join('');
  tabsEl.querySelectorAll('[data-tab]').forEach(el=>el.onclick=e=>{
    const cl=e.target.closest('[data-close]');
    if(cl){ e.stopPropagation(); const id=+cl.dataset.close; const i=BR.tabs.findIndex(t=>t.id===id); if(i<0) return; const pane=bodyEl.querySelector('#br-pane-'+id); if(pane) pane.remove(); BR.tabs.splice(i,1); if(!BR.tabs.length){ BR.tabs=[{id:BR.next++,url:'home',title:'Home',hist:['home'],hi:0}]; } if(!BR.tabs.some(t=>t.id===BR.active)) BR.active=BR.tabs[BR.tabs.length-1].id; renderBrowser(win); return; }
    BR.active=+el.dataset.tab; renderBrowser(win);
  });
  const t=BR.tabs.find(x=>x.id===BR.active);
  if(urlInp) urlInp.value=(t&&t.url!=='home')?t.url:'';
  bodyEl.querySelectorAll('.br-pane').forEach(p=>p.style.display='none');
  if(!t) return;
  let pane=bodyEl.querySelector('#br-pane-'+t.id);
  if(!pane){ pane=document.createElement('div'); pane.className='br-pane'; pane.id='br-pane-'+t.id; bodyEl.appendChild(pane); }
  pane.style.display='block';
  if(!pane.dataset.filled){ pane.dataset.filled='1'; browserFillPane(win, t); }
}
function browserNavTab(win, tabId, url, force){
  const t=BR.tabs.find(x=>x.id===tabId); if(!t) return;
  BR.active=tabId;
  if(!force && t.url===url){ renderBrowser(win); return; }
  t.url=url; t.title=browserTabTitle(t);
  t.hist=t.hist.slice(0,t.hi+1); t.hist.push(url); t.hi=t.hist.length-1;
  const pane=win.querySelector('#br-pane-'+t.id);
  if(pane){ delete pane.dataset.filled; }
  renderBrowser(win);
}
function browserNav(win, url, force){ const t=BR.tabs.find(x=>x.id===BR.active); if(t) browserNavTab(win, t.id, url, force); }
function browserHist(win, dir){
  const t=BR.tabs.find(x=>x.id===BR.active); if(!t) return;
  const ni=t.hi+dir; if(ni<0||ni>=t.hist.length) return;
  t.hi=ni; t.url=t.hist[ni]; t.title=browserTabTitle(t);
  const pane=win.querySelector('#br-pane-'+t.id);
  if(pane){ delete pane.dataset.filled; }
  renderBrowser(win);
}
function openBrowser(){
  const win=openWindow('browser','Ciago Browser','');
  if(win._browserBuilt){ focusWin('browser'); return; }
  win._browserBuilt=true;
  const b=win.querySelector('.win-body');
  b.classList.add('br-body-wrap');
  b.innerHTML='<div class="br-bar">'
    +'<button class="btn small" data-br="back" title="Back">\u2190</button>'
    +'<button class="btn small" data-br="fwd" title="Forward">\u2192</button>'
    +'<button class="btn small" data-br="reload" title="Reload">\u21bb</button>'
    +'<button class="btn small" data-br="home" title="Home">\u2302</button>'
    +'<input id="br-url" placeholder="Search or type a URL…" aria-label="Address bar">'
    +'<button class="btn small" data-br="go">Go</button>'
    +'<button class="btn small" data-br="newtab" title="New tab">+</button>'
    +'</div>'
    +'<div class="br-tabs" id="br-tabs"></div>'
    +'<div class="br-body" id="br-body"></div>'
    +'<p class="muted br-note">Local demo browser — not a full browser. Pages render in a sandboxed frame; sites that block embedding show a preview card.</p>';
  if(!BR.tabs.length){ BR.tabs=[{id:BR.next++,url:'home',title:'Home',hist:['home'],hi:0}]; BR.active=BR.tabs[0].id; }
  const urlInp=b.querySelector('#br-url');
  const go=()=>{ const u=browserNavURL(urlInp.value); browserNav(win,u); };
  urlInp.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); go(); } });
  b.querySelector('[data-br="go"]').onclick=go;
  b.querySelector('[data-br="back"]').onclick=()=>browserHist(win,-1);
  b.querySelector('[data-br="fwd"]').onclick=()=>browserHist(win,1);
  b.querySelector('[data-br="reload"]').onclick=()=>{ const t=BR.tabs.find(x=>x.id===BR.active); if(t) browserNav(win,t.url,true); };
  b.querySelector('[data-br="home"]').onclick=()=>browserNav(win,'home');
  b.querySelector('[data-br="newtab"]').onclick=()=>{ BR.tabs.push({id:BR.next++,url:'home',title:'Home',hist:['home'],hi:0}); BR.active=BR.tabs[BR.tabs.length-1].id; renderBrowser(win); };
  renderBrowser(win);
}

/* ---------- Step 5 — DB Studio (EliteQL/SQL over real portfolio data) ---------- */
function dbTables(){
  return {
    projects: {cols:['slug','name','stack','url'], rows: (D.projects||[]).map(p=>({slug:p.slug, name:p.name, stack:(p.stack||[]).join(', '), url:p.liveUrl||p.githubUrl||'—'}))},
    experience: {cols:['period','role','company'], rows: (D.experience||[]).map(e=>({period:e.period, role:e.role, company:e.company}))},
    skills: {cols:['name','category'], rows: Object.entries(D.skills||{}).flatMap(([cat,names])=>(names||[]).map(n=>({name:n, category:cat})))}
  };
}
function dbQuery(sql){
  const q=(sql||'').trim();
  const m=q.match(/^select\s+(.+?)\s+from\s+([a-z_]+)(?:\s+where\s+(.+?))?(?:\s+limit\s+(\d+))?\s*;?$/i);
  if(!m) return {ok:false, error:'could not parse — use: SELECT <cols|*> FROM <table> [WHERE <col> LIKE \'%x%\' | = \'x\' | > n] [LIMIT n]'};
  const colsRaw=m[1].trim(), table=m[2].toLowerCase(), whereRaw=m[3], limitRaw=m[4];
  const T=dbTables();
  if(!T[table]) return {ok:false, error:'unknown table "'+table+'" — tables: projects, experience, skills'};
  const cols=colsRaw==='*'?T[table].cols:colsRaw.split(',').map(c=>c.trim().toLowerCase());
  for(const c of cols){ if(!T[table].cols.includes(c)) return {ok:false, error:'unknown column "'+c+'" in '+table+' — columns: '+T[table].cols.join(', ')}; }
  let rows=T[table].rows.slice();
  if(whereRaw){
    const wm=whereRaw.trim().match(/^([a-z_]+)\s+(like|=|>|<|>=|<=)\s+(.+)$/i);
    if(!wm) return {ok:false, error:'unsupported WHERE — use: <col> LIKE \'%x%\' | = \'x\' | > n'};
    const wcol=wm[1].toLowerCase(), wop=wm[2].toLowerCase(), wvalRaw=wm[3].trim();
    if(!T[table].cols.includes(wcol)) return {ok:false, error:'unknown column "'+wcol+'" in '+table+' — columns: '+T[table].cols.join(', ')};
    let wval=wvalRaw, isNum=false;
    const sq=wvalRaw.match(/^'(.*)'$/);
    if(sq) wval=sq[1]; else if(/^-?\d+(\.\d+)?$/.test(wvalRaw)){ wval=parseFloat(wvalRaw); isNum=true; } else return {ok:false, error:'WHERE value must be a quoted string or a number'};
    rows=rows.filter(r=>{
      const v=r[wcol];
      if(wop==='like'){
        const pat=String(wval), startsPct=pat.startsWith('%'), endsPct=pat.endsWith('%');
        const core=pat.replace(/^%|%$/g,'').toLowerCase(), hv=String(v).toLowerCase();
        if(startsPct&&endsPct) return hv.includes(core);
        if(endsPct) return hv.startsWith(core);
        if(startsPct) return hv.endsWith(core);
        return hv===core;
      }
      if(isNum){ const n=parseFloat(v); if(isNaN(n)) return false; if(wop==='=') return n===wval; if(wop==='>') return n>wval; if(wop==='<') return n<wval; if(wop==='>=') return n>=wval; if(wop==='<=') return n<=wval; return false; }
      if(wop==='=') return String(v).toLowerCase()===String(wval).toLowerCase();
      return false;
    });
  }
  if(limitRaw) rows=rows.slice(0, parseInt(limitRaw,10));
  return {ok:true, cols:cols, rows:rows.map(r=>{ const o={}; cols.forEach(c=>o[c]=r[c]); return o; })};
}
function dbBench(sql, n){
  const runs=Math.max(1, Math.min(1000, n||200));
  const times=[];
  for(let i=0;i<runs;i++){ const t0=performance.now(); dbQuery(sql); times.push(performance.now()-t0); }
  times.sort((a,b)=>a-b);
  const q=p=>times[Math.min(times.length-1, Math.floor(p*times.length))];
  const total=times.reduce((a,b)=>a+b,0);
  const ops=total>0 ? Math.round(runs/(total/1000)) : 0;
  return {runs:runs, ops:ops, p50:q(0.5), p95:q(0.95), p99:q(0.99), min:times[0], max:times[times.length-1], times:times};
}
function openDBStudio(){
  const win=openWindow('dbstudio','DB Studio','');
  const b=win.querySelector('.win-body');
  b.innerHTML='<h2>DB Studio</h2><p class="muted">EliteQL/SQL over your real portfolio data — in-memory, in this tab. Tables: <b>projects</b> (slug, name, stack, url), <b>experience</b> (period, role, company), <b>skills</b> (name, category).</p>'
    +'<label>Query</label><textarea id="db-q" rows="3" style="width:100%">SELECT * FROM projects LIMIT 5</textarea>'
    +'<p><button class="btn" id="db-run">Run query</button> <button class="btn ghost" id="db-bench">Benchmark (200 runs)</button></p>'
    +'<p class="muted">Examples: '
    +['SELECT * FROM projects LIMIT 5','SELECT slug, stack FROM projects WHERE stack LIKE \'%Go%\'','SELECT * FROM experience','SELECT name FROM skills WHERE category = \'Backend\' LIMIT 10'].map(q=>'<button class="btn small ghost" data-dbq="'+esc(q)+'">'+esc(q)+'</button>').join(' ')+'</p>'
    +'<div id="db-out"></div><div id="db-bench-out"></div>';
  const run=()=>{ const sql=b.querySelector('#db-q').value; const r=dbQuery(sql); const out=b.querySelector('#db-out');
    if(!r.ok){ out.innerHTML='<p><span class="err">'+esc(r.error)+'</span></p>'; return; }
    out.innerHTML='<p>'+r.rows.length+' row(s)</p><table><thead><tr>'+r.cols.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+r.rows.map(row=>'<tr>'+r.cols.map(c=>'<td>'+esc(String(row[c]==null?'':row[c]))+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  };
  b.querySelector('#db-run').onclick=run;
  b.querySelector('#db-bench').onclick=()=>{
    const sql=b.querySelector('#db-q').value;
    const r=dbBench(sql, 200);
    const out=b.querySelector('#db-bench-out');
    const bins=new Array(8).fill(0);
    const span=(r.max-r.min)||1;
    r.times.forEach(t=>{ const i=Math.min(7, Math.floor((t-r.min)/span*8)); bins[i]++; });
    const mx=Math.max.apply(null,bins);
    out.innerHTML='<h3>Benchmark — local in-browser (200 runs of this query)</h3><p><b>'+r.ops.toLocaleString()+' ops/sec</b> · p50 '+r.p50.toFixed(3)+' ms · p95 '+r.p95.toFixed(3)+' ms · p99 '+r.p99.toFixed(3)+' ms · min '+r.min.toFixed(3)+' ms · max '+r.max.toFixed(3)+' ms</p><div class="db-hist">'+bins.map(n=>'<i style="height:'+Math.max(4,Math.round(n/mx*100))+'%" title="'+n+' runs"></i>').join('')+'</div><p class="muted">Measures this tab\u2019s JavaScript engine, not a server. Histogram: 8 bins from fastest to slowest run.</p>';
  };
  b.querySelectorAll('[data-dbq]').forEach(x=>x.onclick=()=>{ b.querySelector('#db-q').value=x.dataset.dbq; run(); });
  run();
}

"""
anchor = "/* ---------- Open Source / Company / Resume / Contact / Settings ---------- */"
assert anchor in js
js = js.replace(anchor, step5 + anchor, 1)
assert js != orig_js
open(P_JS, 'w', encoding='utf-8').write(js)
print('Step 5 part 1 (Browser + DB Studio) applied')

# ---------------------------------------------------------------- 5. CoveStack + PDF viewer (appended to the same patch run)
js = open(P_JS, encoding='utf-8').read()
orig_js = js

step5b = r"""
/* ---------- Step 5 — CoveStack (mini cloud control plane, local demo) ---------- */
const COVESTACK_VPC_POOL=['10.0.0.0/24','10.0.1.0/24','10.0.2.0/24','10.0.3.0/24','10.0.4.0/24','10.0.5.0/24','10.0.6.0/24','10.0.7.0/24'];
const COVESTACK_SIZES={small:'1 vCPU · 1 GB RAM', medium:'2 vCPU · 4 GB RAM', large:'4 vCPU · 8 GB RAM'};
function covestackLoad(){
  try{ const s=JSON.parse(localStorage.getItem('ciago_covestack')||'null'); if(s&&Array.isArray(s.droplets)) return {droplets:s.droplets, next:s.next||1, vpcNext:s.vpcNext||0}; }catch(e){}
  return {droplets:[], next:1, vpcNext:0};
}
function covestackSave(s){ try{ localStorage.setItem('ciago_covestack', JSON.stringify(s)); }catch(e){} }
function covestackCreate(s, slug, size){
  const p=(D.projects||[]).find(x=>x.slug===slug);
  if(!p) return {ok:false, error:'unknown project "'+slug+'" — pick one of: '+(D.projects||[]).map(x=>x.slug).join(', ')};
  if(!COVESTACK_SIZES[size]) return {ok:false, error:'unknown size "'+size+'" — sizes: small, medium, large'};
  const cidr=COVESTACK_VPC_POOL[s.vpcNext%COVESTACK_VPC_POOL.length];
  const d={id:'d'+s.next, name:p.slug+'-'+s.next, project:p.slug, image:p.slug+':latest', size:size, cidr:cidr, status:'provisioning', created:Date.now()};
  s.droplets.push(d); s.next++; s.vpcNext++;
  covestackSave(s);
  return {ok:true, droplet:d};
}
function covestackSetStatus(s, id, status){ const d=s.droplets.find(x=>x.id===id||x.name===id); if(!d) return false; d.status=status; covestackSave(s); return true; }
function covestackDelete(s, id){ const i=s.droplets.findIndex(x=>x.id===id||x.name===id); if(i<0) return false; s.droplets.splice(i,1); covestackSave(s); return true; }
function covestackNodes(){
  /* SYNC WITH KIRI: the local cluster + containers come from kiri's own
     state (ciago_kiri). If kiri never ran, the cluster is down. */
  try{ const k=JSON.parse(localStorage.getItem('ciago_kiri')||'null'); if(!k) return {up:false, containers:[]}; return {up:!!k.cluster, containers:(k.containers||[])}; }catch(e){ return {up:false, containers:[]}; }
}
function openCoveStack(){
  const win=openWindow('covestack','CoveStack','');
  const b=win.querySelector('.win-body');
  const render=()=>{
    const s=covestackLoad();
    const nodes=covestackNodes();
    let html='<h2>CoveStack — local control plane</h2><p class="muted">Local demo control plane — no real infrastructure is provisioned here. Droplets and nodes live in this browser only.</p>';
    html+='<h3>Droplets (VM instances)</h3>';
    html+='<p><label>Project <select id="cs-proj">'+(D.projects||[]).map(p=>'<option value="'+esc(p.slug)+'">'+esc(p.slug)+'</option>').join('')+'</select></label> <label>Size <select id="cs-size"><option value="small">small — 1 vCPU · 1 GB RAM</option><option value="medium">medium — 2 vCPU · 4 GB RAM</option><option value="large">large — 4 vCPU · 8 GB RAM</option></select></label> <button class="btn" id="cs-create">Create Droplet</button></p>';
    html+= s.droplets.length ? '<table><thead><tr><th>ID</th><th>Name</th><th>Project</th><th>Size</th><th>VPC</th><th>Status</th><th></th></tr></thead><tbody>'+s.droplets.map(d=>'<tr><td>'+esc(d.id)+'</td><td>'+esc(d.name)+'</td><td>'+esc(d.project)+'</td><td>'+esc(d.size)+'</td><td>'+esc(d.cidr)+'</td><td>'+esc(d.status)+'</td><td>'+(d.status==='running'?'<button class="btn small ghost" data-cs-stop="'+esc(d.id)+'">Stop</button>':d.status==='stopped'?'<button class="btn small ghost" data-cs-start="'+esc(d.id)+'">Start</button>':'<span class="muted">starting…</span>')+' <button class="btn small ghost" data-cs-del="'+esc(d.id)+'">Delete</button></td></tr>').join('')+'</tbody></table>' : '<p class="muted">No droplets yet — create one above.</p>';
    html+='<h3>k3d Nodes</h3>';
    if(nodes.up){
      const run=nodes.containers.filter(c=>c.status==='running');
      html+='<p>Cluster: <b>UP</b> (control plane: covestack-cloud) · Nodes: 1 (local, this tab) · Pods: '+run.length+' running'+(run.length?' — '+run.map(c=>esc(c.name)).join(', '):'')+'</p>';
      if(nodes.containers.length) html+='<table><thead><tr><th>Container</th><th>Image</th><th>Status</th></tr></thead><tbody>'+nodes.containers.map(c=>'<tr><td>'+esc(c.name)+'</td><td>'+esc(c.image)+'</td><td>'+esc(c.status)+'</td></tr>').join('')+'</tbody></table>';
    } else {
      html+='<p>Cluster: <b>DOWN</b> — run <code>kiri k8s up</code> in the Terminal to start it.</p>';
    }
    html+='<h3>VPC</h3><p class="muted">CIDR pool: '+COVESTACK_VPC_POOL.join(', ')+'</p>';
    if(s.droplets.length) html+='<p>In use: '+s.droplets.map(d=>esc(d.cidr)+' ('+esc(d.name)+')').join(', ')+'</p>';
    html+='<h3>Health</h3><p id="cs-health" class="muted">Loading edge health…</p>';
    b.innerHTML=html;
    b.querySelector('#cs-create').onclick=()=>{
      const slug=b.querySelector('#cs-proj').value, size=b.querySelector('#cs-size').value;
      const r=covestackCreate(covestackLoad(), slug, size);
      if(!r.ok){ toast(r.error); return; }
      render();
      setTimeout(()=>{ const s2=covestackLoad(); if(covestackSetStatus(s2, r.droplet.id, 'running')){ const w2=windows['covestack']; if(w2 && w2.querySelector('#cs-create')) render(); } }, 1500);
    };
    b.querySelectorAll('[data-cs-stop]').forEach(x=>x.onclick=()=>{ covestackSetStatus(covestackLoad(), x.dataset.csStop, 'stopped'); render(); });
    b.querySelectorAll('[data-cs-start]').forEach(x=>x.onclick=()=>{ const s2=covestackLoad(); covestackSetStatus(s2, x.dataset.csStart, 'provisioning'); render(); setTimeout(()=>{ const s3=covestackLoad(); if(covestackSetStatus(s3, x.dataset.csStart, 'running')){ const w2=windows['covestack']; if(w2 && w2.querySelector('#cs-create')) render(); } }, 1500); });
    b.querySelectorAll('[data-cs-del]').forEach(x=>x.onclick=()=>{ covestackDelete(covestackLoad(), x.dataset.csDel); render(); });
    fetchSysinfo().then(s=>{
      const el=b.querySelector('#cs-health'); if(!el) return;
      const h=(s&&s.health)||[];
      el.innerHTML=h.length? h.map(x=>esc(x.name)+': '+esc(x.status)+(x.status==='up'&&x.ms!=null?' ('+x.ms+' ms)':'')).join(' · ') : '—';
      if(s&&s.colo) el.innerHTML+=' · Edge: '+esc(s.colo)+' '+(esc(s.country)||'');
    }).catch(()=>{ const el=b.querySelector('#cs-health'); if(el) el.textContent='—'; });
  };
  render();
}

/* ---------- Step 5 — PDF viewer (Evince-style, built-in viewer) ---------- */
const PDF_SECTIONS=[['Summary',1],['Experience',1],['Education',1],['Skills',2],['Projects',2]];
let pdfZoom=100;
function pdfViewerURL(zoom, page){
  let u='public/Anuj_Resume.pdf#zoom='+(zoom||100);
  if(page) u+='&page='+page;
  return u;
}
function openPDFViewer(){
  const win=openWindow('pdfviewer','Anuj_Resume.pdf','');
  const b=win.querySelector('.win-body');
  b.classList.add('pdf-body-wrap');
  b.innerHTML='<div class="pdf-bar">'
    +'<button class="btn small" data-pdf="out" title="Zoom out">\u2212</button>'
    +'<span id="pdf-zoom-lbl">'+(pdfZoom==='fit'?'Fit':pdfZoom+'%')+'</span>'
    +'<button class="btn small" data-pdf="in" title="Zoom in">+</button>'
    +'<button class="btn small" data-pdf="fit">Fit</button>'
    +'<a class="btn small" href="public/Anuj_Resume.pdf" download="Anuj_Resume.pdf">Download</a>'
    +'</div>'
    +'<div class="pdf-main"><nav class="pdf-side" aria-label="Resume sections">'
    +'<h3>'+esc(D.profile.name||'Anuj Kumar Tiwari')+'</h3><p class="muted">'+esc(D.profile.summary||'')+'</p>'
    +PDF_SECTIONS.map(s=>'<button class="btn small ghost" data-page="'+s[1]+'">'+esc(s[0])+' — p'+s[1]+'</button>').join('')
    +'<p class="muted">Page jumps are approximate (best-effort mapping of the 2-page PDF).</p></nav>'
    +'<div class="pdf-frame"><iframe id="pdf-frame" src="'+pdfViewerURL(pdfZoom)+'" title="Anuj_Resume.pdf"></iframe></div></div>';
  const frame=b.querySelector('#pdf-frame');
  const lbl=b.querySelector('#pdf-zoom-lbl');
  const apply=()=>{ lbl.textContent=(pdfZoom==='fit'?'Fit':pdfZoom+'%'); frame.src=pdfViewerURL(pdfZoom); };
  b.querySelector('[data-pdf="out"]').onclick=()=>{ if(pdfZoom==='fit') pdfZoom=100; pdfZoom=Math.max(50, pdfZoom-25); apply(); };
  b.querySelector('[data-pdf="in"]').onclick=()=>{ if(pdfZoom==='fit') pdfZoom=100; pdfZoom=Math.min(200, pdfZoom+25); apply(); };
  b.querySelector('[data-pdf="fit"]').onclick=()=>{ pdfZoom='fit'; apply(); };
  b.querySelectorAll('[data-page]').forEach(x=>x.onclick=()=>{ frame.src=pdfViewerURL(pdfZoom, +x.dataset.page); });
}

"""
anchor = "/* ---------- Open Source / Company / Resume / Contact / Settings ---------- */"
assert anchor in js
js = js.replace(anchor, step5b + anchor, 1)

# ---------------------------------------------------------------- 6. openResume -> viewer
old_resume = "function openResume(){ pushRecent('file','Anuj_Resume.pdf','resume'); const win=openWindow('resume','Anuj_Resume.pdf', '<h2>Anuj Kumar Tiwari — Resume</h2><p>'+esc(D.profile.summary||'')+'</p><p>Experience: Jio (Mar–Jul 2026), Microtex (Sep 2025–Feb 2026), Synapsesphere (Sep 2024–Dec 2024). Full details in the PDF.</p><a class=\"btn\" href=\"public/Anuj_Resume.pdf\" target=\"_blank\" rel=\"noopener\">View / Download PDF ↗</a>'); }"
assert old_resume in js, 'openResume not found'
js = js.replace(old_resume, "function openResume(){ pushRecent('file','Anuj_Resume.pdf','resume'); openPDFViewer(); }", 1)

# ---------------------------------------------------------------- 7. terminal
old_cmds = "const COMMANDS=['help','whoami','neofetch','fastfetch','ls','cd','pwd','cat','tree','open','projects','experience','skills','education','contact','resume','clear','date','echo','sudo','su','exit','nmap','dig','nslookup','curl','systemctl','sendmail','mail','wall','touch','mkdir','rm','matrix','hack','defend','scheduler','git','kiri','idor','ls -a','ls -la','calc','notes','calendar','monitor','search','music','control','dnf','ask','explain','secaudit','ssh-keygen','jwt','sha256sum','journalctl','dmesg','session','btop'];"
assert old_cmds in js, 'COMMANDS not found'
js = js.replace(old_cmds, old_cmds.replace("'control',", "'control','browser','dbstudio','covestack','pdf',"), 1)
old_apps_line = "Apps: calc, notes, calendar, monitor, search &lt;text&gt;, music, control\\n"
assert old_apps_line in js, 'help Apps line not found'
js = js.replace(old_apps_line, "Apps: calc, notes, calendar, monitor, search &lt;text&gt;, music, control, browser, dbstudio, covestack, pdf\\n", 1)
old_music_case = "    case 'music': openMusic(); print(out,'Opened Music Player.\\n'); break;\n"
assert old_music_case in js, 'music case not found'
js = js.replace(old_music_case, old_music_case
  + "    case 'browser': openBrowser(); print(out,'Opened Ciago Browser.\\n'); break;\n"
  + "    case 'dbstudio': openDBStudio(); print(out,'Opened DB Studio.\\n'); break;\n"
  + "    case 'covestack': openCoveStack(); print(out,'Opened CoveStack.\\n'); break;\n"
  + "    case 'pdf': openPDFViewer(); print(out,'Opened Anuj_Resume.pdf.\\n'); break;\n", 1)

assert js != orig_js
open(P_JS, 'w', encoding='utf-8').write(js)
print('Step 5 part 2 (CoveStack + PDF viewer + terminal) applied')

# ---------------------------------------------------------------- 8. CSS
css = open(P_CSS, encoding='utf-8').read()
orig_css = css
css_block = """
/* ---------- Step 5 — Browser, DB Studio, CoveStack, PDF viewer (no blur, no animation) ---------- */
.win-body.br-body-wrap,.win-body.pdf-body-wrap{padding:0;display:flex;flex-direction:column;overflow:hidden}
.br-bar{display:flex;gap:6px;padding:10px 12px;align-items:center;flex-shrink:0}
.br-bar input{flex:1;min-width:0}
.br-tabs{display:flex;gap:4px;padding:0 12px 8px;flex-shrink:0;overflow-x:auto}
.br-tab{flex-shrink:0;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);color:var(--text);border-radius:6px;padding:5px 10px;font-size:12px;cursor:pointer;max-width:180px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.br-tab.on{background:rgba(34,211,238,.18);border-color:rgba(34,211,238,.5)}
.br-tab span{color:var(--muted);margin-left:6px}
.br-body{flex:1;min-height:0;position:relative}
.br-pane{position:absolute;inset:0;display:none;overflow:auto;padding:12px}
.br-pane iframe{width:100%;height:100%;border:0;display:block}
.br-note{padding:8px 12px;flex-shrink:0;margin:0}
.br-marks{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}
.br-blocked{max-width:520px;margin:40px auto;text-align:center}
.br-blocked h3{margin-bottom:4px}
.db-hist{display:flex;align-items:flex-end;gap:2px;height:48px;margin-top:8px}
.db-hist i{flex:1;background:var(--green);min-height:2px}
.pdf-bar{display:flex;gap:8px;align-items:center;padding:10px 12px;flex-shrink:0}
.pdf-main{flex:1;min-height:0;display:flex}
.pdf-side{width:220px;flex-shrink:0;overflow:auto;padding:12px;border-right:1px solid var(--border)}
.pdf-side .btn{display:block;width:100%;text-align:left;margin-top:6px}
.pdf-frame{flex:1;min-width:0}
.pdf-frame iframe{width:100%;height:100%;border:0;display:block}
"""
assert 'Step 5 — Browser' not in css
css = css.rstrip() + '\n' + css_block
assert css != orig_css
open(P_CSS, 'w', encoding='utf-8').write(css)
print('Step 5 CSS applied')

# ---------------------------------------------------------------- 9. tests
test_js = open(P_TEST, encoding='utf-8').read()
orig_test = test_js
step5_tests = """
describe('Step 5 — Browser, DB Studio, CoveStack, PDF viewer', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  test('the four apps are registered in AG_APPS + route + icons', () => {
    for (const [label, id] of [['Ciago Browser', 'browser'], ['DB Studio', 'dbstudio'], ['CoveStack', 'covestack'], ['Anuj_Resume.pdf', 'pdfviewer']]) {
      assert.ok(js.includes(`['${label}','${id}'`), `AG_APPS missing ${label}`);
      assert.ok(js.includes(`if(id==='${id}') return open`), `route missing ${id}`);
    }
    assert.ok(js.includes("browser:'search',dbstudio:'chart',covestack:'droplet',pdfviewer:'doc'"), 'the four apps use existing icon glyphs (search/chart/droplet/doc)');
    assert.ok(js.includes("browser:['#38BDF8','#0369A1']"), 'browser gradient exists');
    assert.ok(js.includes('function openBrowser(') && js.includes('function openDBStudio(') && js.includes('function openCoveStack(') && js.includes('function openPDFViewer('), 'all four open functions exist');
  });
  test('Browser: sandboxed iframe, blocked-framing card, real header check, DuckDuckGo search', () => {
    assert.ok(js.includes('<iframe sandbox="allow-scripts allow-forms"'), 'pages render in a sandboxed iframe (no allow-same-origin)');
    assert.ok(js.includes('function browserFrameBlocked('), 'the framing-block detector exists');
    assert.ok(js.includes("h['x-frame-options']") && js.includes('frame-ancestors'), 'the detector reads X-Frame-Options and CSP frame-ancestors');
    assert.ok(js.includes('browserBlockedHTML'), 'the blocked-framing preview card exists');
    assert.ok(js.includes('Open Externally'), 'the card has an Open Externally button');
    assert.ok(js.includes('target="_blank" rel="noopener"'), 'external links use target _blank + noopener');
    assert.ok(js.includes('https://duckduckgo.com/?q='), 'bare words search via DuckDuckGo');
    assert.ok(js.includes('function browserNavURL('), 'the URL normaliser exists');
    assert.ok(js.includes('Ciago Technologies') && js.includes('https://ciagotech.com'), 'bookmarks use the real links');
    assert.ok(js.includes('https://github.com/AnujTiwari-SRE'), 'GitHub bookmark is the real SRE account');
    assert.ok(js.includes('Local demo browser'), 'the browser is labelled as a local demo');
    assert.ok(js.includes('data-br="back"') && js.includes('data-br="fwd"') && js.includes('data-br="reload"') && js.includes('data-br="home"'), 'back/forward/reload/home buttons exist');
    assert.ok(js.includes('function browserHist('), 'per-tab history exists');
  });
  test('DB Studio: real SQL parser over the real data + real benchmark', () => {
    assert.ok(js.includes('function dbTables(') && js.includes('function dbQuery(') && js.includes('function dbBench('), 'the SQL layer exists');
    assert.ok(js.includes("cols:['slug','name','stack','url']") && js.includes("cols:['period','role','company']") && js.includes("cols:['name','category']"), 'the three tables use the real columns');
    assert.ok(js.includes('SELECT <cols|*> FROM <table>'), 'the parser usage names the grammar');
    assert.ok(js.includes('unknown table') && js.includes('unknown column'), 'unknown table/column print real errors naming the valid ones');
    assert.ok(js.includes('performance.now()'), 'the benchmark measures with performance.now()');
    assert.ok(js.includes('p50') && js.includes('p95') && js.includes('p99') && js.includes('ops/sec'), 'the benchmark shows ops/sec + p50/p95/p99');
    assert.ok(js.includes('db-hist'), 'the benchmark has a bar histogram');
    assert.ok(js.includes('Local in-browser benchmark') || js.includes('local in-browser'), 'the benchmark is labelled as local');
    assert.ok(js.includes("SELECT slug, stack FROM projects WHERE stack LIKE"), 'an example query exercises WHERE + LIKE');
  });
  test('CoveStack: persisted state, real VPC pool, kiri sync, honest labels', () => {
    assert.ok(js.includes("localStorage.getItem('ciago_covestack')"), 'CoveStack state persists under ciago_covestack');
    assert.ok(js.includes('function covestackCreate(') && js.includes('function covestackSetStatus(') && js.includes('function covestackDelete(') && js.includes('function covestackNodes('), 'the CoveStack state helpers exist');
    assert.ok(js.includes('10.0.0.0/24') && js.includes('10.0.1.0/24'), 'droplets get a real VPC CIDR from a fixed pool');
    assert.ok(js.includes("localStorage.getItem('ciago_kiri')"), 'the k3d nodes read kiri state (sync with kiri)');
    assert.ok(js.includes('kiri k8s up'), 'a down cluster points at kiri k8s up');
    assert.ok(js.includes('covestack-cloud'), 'the k8s status names the real CoveStack control plane');
    assert.ok(js.includes('no real infrastructure is provisioned here'), 'CoveStack is labelled as a local demo');
    assert.ok(js.includes('provisioning') && js.includes("setTimeout"), 'a new droplet provisions, then flips to running');
    assert.ok(js.includes('fetchSysinfo()'), 'Health reuses the edge health data');
  });
  test('PDF viewer: built-in viewer with #zoom/#page, jump links, download; openResume rewired', () => {
    assert.ok(js.includes('function pdfViewerURL('), 'the PDF fragment builder exists');
    assert.ok(js.includes("public/Anuj_Resume.pdf#zoom="), 'zoom uses the #zoom= fragment');
    assert.ok(js.includes("'&page='"), 'jump links use the #page= fragment');
    assert.ok(js.includes('PDF_SECTIONS'), 'the section jump list exists');
    assert.ok(js.includes("['Summary',1]") && js.includes("['Experience',1]") && js.includes("['Education',1]") && js.includes("['Skills',2]") && js.includes("['Projects',2]"), 'the jump links are the real resume sections');
    assert.ok(js.includes('download="Anuj_Resume.pdf"'), 'a Download button links the PDF');
    assert.ok(js.includes('<iframe id="pdf-frame"'), 'the PDF renders in the built-in viewer iframe');
    assert.ok(js.includes("function openResume(){ pushRecent('file','Anuj_Resume.pdf','resume'); openPDFViewer(); }"), 'openResume opens the viewer (and keeps its pushRecent call)');
    assert.ok(css.includes('.pdf-side') && css.includes('.pdf-frame'), 'the viewer has sidebar + frame CSS');
  });
  test('terminal: browser, dbstudio, covestack, pdf commands registered', () => {
    for (const cmd of ['browser', 'dbstudio', 'covestack', 'pdf']) {
      assert.ok(js.includes(`case '${cmd}':`), `terminal has no case '${cmd}'`);
      assert.ok(js.includes(`'${cmd}'`), `COMMANDS missing ${cmd}`);
    }
    assert.ok(js.includes('browser, dbstudio, covestack, pdf'), 'help lists the four new app commands');
    assert.ok(js.includes("Opened Ciago Browser.") && js.includes("Opened DB Studio.") && js.includes("Opened CoveStack.") && js.includes("Opened Anuj_Resume.pdf."), 'each command prints that it opened its app');
  });
});
"""
assert "describe('Step 5" not in test_js
test_js = test_js.rstrip() + '\n' + step5_tests
assert test_js != orig_test
open(P_TEST, 'w', encoding='utf-8').write(test_js)
print('Step 5 tests appended')
print('ALL Step 5 patches applied')
