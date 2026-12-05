#!/usr/bin/env python3
"""Step 5 polish: make the four apps feel real and polished.
- PDF viewer: corrected page mapping (pdftotext truth), Prev/Next + Page X/2,
  zoom keeps the current page, visible active-section highlight.
- Browser: loading progress bar, hostname tabs with a coloured initial,
  Ctrl+L / Ctrl+T, bookmark tiles, Blocked badge + prominent reason.
- DB Studio: schema sidebar (click to build a query), query history (last 8),
  exec time + row count, Export CSV.
- CoveStack: summary strip (droplets/running/vCPUs/estimated cost from real
  demo rates), droplet detail view, status pills.
All helpers are pure/testable; no emoji, no backdrop-filter, no per-frame JS.
"""
import re

P_JS = '/home/hatch/workspace/ciago-os-portfolio/js/app.js'
P_CSS = '/home/hatch/workspace/ciago-os-portfolio/css/styles.css'

def rep(text, old, new, label):
    assert old in text, 'NOT FOUND: ' + label
    return text.replace(old, new, 1)

js = open(P_JS, encoding='utf-8').read()
orig_js = js

# ================= PDF viewer =================
js = rep(js, r"""const PDF_SECTIONS=[['Summary',1],['Experience',1],['Education',1],['Skills',2],['Projects',2]];
let pdfZoom=100;""",
r"""/* PDF_SECTIONS in PDF order (verified with pdftotext): p1 = Summary, Skills,
   Experience, Projects; p2 = Leadership, Education. #page= jumps to a page,
   not to a section within it — a jump lands on the correct page. */
const PDF_SECTIONS=[['Summary',1],['Skills',1],['Experience',1],['Projects',1],['Leadership',2],['Education',2]];
const PDF_PAGES=2;
let pdfZoom=100, pdfPage=1;
function pdfPageClamp(p){ p=parseInt(p,10); if(isNaN(p)) p=1; return Math.max(1, Math.min(PDF_PAGES, p)); }""",
'PDF_SECTIONS corrected mapping')

js = rep(js, r"""    +'<button class="btn small" data-pdf="fit">Fit</button>'
    +'<a class="btn small" href="public/Anuj_Resume.pdf" download="Anuj_Resume.pdf">Download</a>'""",
r"""    +'<button class="btn small" data-pdf="fit">Fit</button>'
    +'<span class="pdf-sep"></span>'
    +'<button class="btn small" data-pdf="prev" title="Previous page">\u2039</button>'
    +'<span id="pdf-page-lbl">Page 1 / 2</span>'
    +'<button class="btn small" data-pdf="next" title="Next page">\u203a</button>'
    +'<a class="btn small" href="public/Anuj_Resume.pdf" download="Anuj_Resume.pdf">Download</a>'""",
'PDF toolbar prev/next + page label')

js = rep(js, r"""    +'<p class="muted">Page jumps are approximate (best-effort mapping of the 2-page PDF).</p></nav>'""",
r"""    +'<p class="muted">Jumps land on the section\u2019s page — the viewer cannot scroll to a section within a page.</p></nav>'""",
'PDF sidebar note (honest about #page=)')

js = rep(js, r"""  const frame=b.querySelector('#pdf-frame');
  const lbl=b.querySelector('#pdf-zoom-lbl');
  /* Repair 40: Chrome's PDF viewer ignores fragment-only iframe src changes,
     so a jump/zoom must force a REAL reload (blank, then the target URL) for
     #page= / #zoom= to be honoured. */
  const pdfLoad=(url)=>{ frame.src='about:blank'; setTimeout(()=>{ frame.src=url; }, 60); };
  const apply=()=>{ lbl.textContent=(pdfZoom==='fit'?'Fit':pdfZoom+'%'); pdfLoad(pdfViewerURL(pdfZoom)); };
  b.querySelector('[data-pdf="out"]').onclick=()=>{ if(pdfZoom==='fit') pdfZoom=100; pdfZoom=Math.max(50, pdfZoom-25); apply(); };
  b.querySelector('[data-pdf="in"]').onclick=()=>{ if(pdfZoom==='fit') pdfZoom=100; pdfZoom=Math.min(200, pdfZoom+25); apply(); };
  b.querySelector('[data-pdf="fit"]').onclick=()=>{ pdfZoom='fit'; apply(); };
  const jumpBtns=b.querySelectorAll('[data-page]');
  jumpBtns.forEach(x=>x.onclick=()=>{ jumpBtns.forEach(y=>y.classList.remove('on')); x.classList.add('on'); pdfLoad(pdfViewerURL(pdfZoom, +x.dataset.page)); });""",
r"""  const frame=b.querySelector('#pdf-frame');
  const lbl=b.querySelector('#pdf-zoom-lbl');
  const pageLbl=b.querySelector('#pdf-page-lbl');
  pdfPage=1; /* a fresh open always starts on page 1 */
  /* Repair 40: Chrome's PDF viewer ignores fragment-only iframe src changes,
     so a jump/zoom must force a REAL reload (blank, then the target URL) for
     #page= / #zoom= to be honoured. */
  const pdfLoad=(url)=>{ frame.src='about:blank'; setTimeout(()=>{ frame.src=url; }, 60); };
  const pdfPageLbl=()=>{ pageLbl.textContent='Page '+pdfPage+' / '+PDF_PAGES; };
  const jumpBtns=b.querySelectorAll('[data-page]');
  /* Highlight the first section on the current page (Prev/Next move by page,
     not by section, so the highlight follows the page). */
  const pdfMarkPage=()=>{ let first=true; jumpBtns.forEach(y=>{ const on=+y.dataset.page===pdfPage && first; y.classList.toggle('on', on); if(on) first=false; }); };
  const pdfGoPage=(p)=>{ pdfPage=pdfPageClamp(p); pdfPageLbl(); pdfMarkPage(); pdfLoad(pdfViewerURL(pdfZoom, pdfPage)); };
  const apply=()=>{ lbl.textContent=(pdfZoom==='fit'?'Fit':pdfZoom+'%'); pdfLoad(pdfViewerURL(pdfZoom, pdfPage)); };
  b.querySelector('[data-pdf="out"]').onclick=()=>{ if(pdfZoom==='fit') pdfZoom=100; pdfZoom=Math.max(50, pdfZoom-25); apply(); };
  b.querySelector('[data-pdf="in"]').onclick=()=>{ if(pdfZoom==='fit') pdfZoom=100; pdfZoom=Math.min(200, pdfZoom+25); apply(); };
  b.querySelector('[data-pdf="fit"]').onclick=()=>{ pdfZoom='fit'; apply(); };
  b.querySelector('[data-pdf="prev"]').onclick=()=>pdfGoPage(pdfPage-1);
  b.querySelector('[data-pdf="next"]').onclick=()=>pdfGoPage(pdfPage+1);
  jumpBtns.forEach(x=>x.onclick=()=>{ jumpBtns.forEach(y=>y.classList.remove('on')); x.classList.add('on'); pdfPage=+x.dataset.page; pdfPageLbl(); pdfLoad(pdfViewerURL(pdfZoom, +x.dataset.page)); });
  pdfMarkPage();""",
'PDF pager handlers (prev/next, page label, zoom keeps page)')

# ================= Browser =================
js = rep(js, r"""function browserTabTitle(t){
  if(!t||t.url==='home') return 'Home';
  try{ return new URL(t.url).hostname; }catch(e){ return t.url; }
}""",
r"""function browserTabTitle(t){
  if(!t||t.url==='home') return 'Home';
  try{ return new URL(t.url).hostname; }catch(e){ return t.url; }
}
/* Polish: a tab / home tile shows the hostname's first letter on a colour
   derived from the hostname (deterministic, so a site keeps its colour). */
function browserHostInfo(url){
  let host=''; try{ host=new URL(url).hostname; }catch(e){ host=String(url||''); }
  const bare=host.replace(/^www\./,'');
  const letter=(bare[0]||'?').toUpperCase();
  let hue=0; for(let i=0;i<host.length;i++){ hue=(hue*31+host.charCodeAt(i))%360; }
  return {host:host, letter:letter, hue:hue};
}""",
'browserHostInfo helper')

js = rep(js, r"""function browserHomeHTML(){
  return '<div class="br-home"><h2>Ciago Browser</h2><p class="muted">Local demo browser — pages open in a sandboxed frame. Sites that block embedding show a preview card instead of a blank frame.</p><div class="br-marks">'+BROWSER_BOOKMARKS.map(b=>'<button class="btn small" data-bm="'+esc(b[1])+'">'+esc(b[0])+'</button>').join('')+'</div><p class="muted">Type a URL or a search in the address bar — searches go to DuckDuckGo.</p></div>';
}""",
r"""function browserHomeHTML(){
  return '<div class="br-home"><h2>Ciago Browser</h2><p class="muted">Local demo browser — pages open in a sandboxed frame. Sites that block embedding show a preview card instead of a blank frame.</p><div class="br-tiles">'+BROWSER_BOOKMARKS.map(b=>{
    const info=browserHostInfo(b[1]);
    return '<button class="br-tile" data-bm="'+esc(b[1])+'"><span class="br-ico" style="background:hsl('+info.hue+',70%,45%)">'+esc(info.letter)+'</span><span class="br-tile-t"><b>'+esc(b[0])+'</b><i>'+esc(info.host)+'</i></span></button>';
  }).join('')+'</div><p class="muted">Type a URL or a search in the address bar — searches go to DuckDuckGo.</p></div>';
}""",
'browser home tiles')

js = rep(js, r"""function browserBlockedHTML(url, reason){
  let host=url; try{ host=new URL(url).hostname; }catch(e){}
  return '<div class="br-blocked"><h3>'+esc(host)+'</h3><p>'+esc(url)+'</p><p class="muted">This site blocks embedding ('+esc(reason||'X-Frame-Options / CSP frame-ancestors')+'), so it cannot render inside Ciago Browser. Nothing is broken — the site refuses to be framed.</p><a class="btn" href="'+esc(url)+'" target="_blank" rel="noopener">Open Externally</a> <button class="btn ghost" data-br-retry="1">Try again</button></div>';
}""",
r"""function browserBlockedHTML(url, reason){
  let host=url; try{ host=new URL(url).hostname; }catch(e){}
  const r=reason||'X-Frame-Options / CSP frame-ancestors';
  return '<div class="br-blocked"><span class="br-badge">Blocked</span><h3>'+esc(host)+'</h3><p>'+esc(url)+'</p><p class="br-reason">'+esc(r)+'</p><p class="muted">This site blocks embedding, so it cannot render inside Ciago Browser. Nothing is broken — the site refuses to be framed.</p><a class="btn" href="'+esc(url)+'" target="_blank" rel="noopener">Open Externally</a> <button class="btn ghost" data-br-retry="1">Try again</button></div>';
}""",
'browser blocked badge + reason')

js = rep(js, r"""function browserFillPane(win, tab){
  const pane=win.querySelector('#br-pane-'+tab.id); if(!pane) return;
  if(tab.url==='home'){ pane.innerHTML=browserHomeHTML(); bindBrowserPane(win,pane); return; }
  const url=tab.url;
  pane.innerHTML='<p class="muted">Loading '+esc(url)+'…</p>';
  let settled=false;
  const timer=setTimeout(()=>{ if(!settled){ settled=true; pane.innerHTML=browserBlockedHTML(url,'no response within 6s — the site may block embedding or be unreachable'); bindBrowserPane(win,pane); } }, 6000);
  browserHeadCheck(url, 0).then(chk=>{
    if(settled) return;
    settled=true; clearTimeout(timer);
    if(chk.blocked){ pane.innerHTML=browserBlockedHTML(url, chk.reason); bindBrowserPane(win,pane); return; }
    pane.innerHTML='<iframe sandbox="allow-scripts allow-forms" src="'+esc(url)+'" style="width:100%;height:100%;border:0" title="Browser tab"></iframe>';
  }).catch(()=>{
    if(settled) return;
    settled=true; clearTimeout(timer);
    pane.innerHTML='<iframe sandbox="allow-scripts allow-forms" src="'+esc(url)+'" style="width:100%;height:100%;border:0" title="Browser tab"></iframe>';
  });
}""",
r"""function brProgress(win, on){ const p=win.querySelector('#br-progress'); if(p) p.style.display=on?'block':'none'; }
function browserFillPane(win, tab){
  const pane=win.querySelector('#br-pane-'+tab.id); if(!pane) return;
  if(tab.url==='home'){ brProgress(win,false); pane.innerHTML=browserHomeHTML(); bindBrowserPane(win,pane); return; }
  const url=tab.url;
  /* A per-navigation token: a stale HEAD/iframe callback must not hide the
     progress bar of a newer navigation in the same window. */
  win._brProgTok=(win._brProgTok||0)+1; const tok=win._brProgTok;
  const hideProg=()=>{ if(win._brProgTok===tok) brProgress(win,false); };
  pane.innerHTML='<p class="muted">Loading '+esc(url)+'…</p>';
  brProgress(win,true);
  let settled=false;
  const showFrame=()=>{ pane.innerHTML='<iframe sandbox="allow-scripts allow-forms" src="'+esc(url)+'" style="width:100%;height:100%;border:0" title="Browser tab"></iframe>'; const fr=pane.querySelector('iframe'); if(fr) fr.addEventListener('load',()=>{ setTimeout(hideProg, 300); }); setTimeout(hideProg, 10000); };
  const timer=setTimeout(()=>{ if(!settled){ settled=true; hideProg(); pane.innerHTML=browserBlockedHTML(url,'no response within 6s — the site may block embedding or be unreachable'); bindBrowserPane(win,pane); } }, 6000);
  browserHeadCheck(url, 0).then(chk=>{
    if(settled) return;
    settled=true; clearTimeout(timer);
    if(chk.blocked){ hideProg(); pane.innerHTML=browserBlockedHTML(url, chk.reason); bindBrowserPane(win,pane); return; }
    showFrame();
  }).catch(()=>{
    if(settled) return;
    settled=true; clearTimeout(timer);
    showFrame();
  });
}""",
'browser progress bar in browserFillPane')

js = rep(js, r"""  tabsEl.innerHTML=BR.tabs.map(t=>'<button class="br-tab'+(t.id===BR.active?' on':'')+'" data-tab="'+t.id+'">'+esc(t.title)+(BR.tabs.length>1?' <span data-close="'+t.id+'" title="Close tab">×</span>':'')+'</button>').join('');""",
r"""  tabsEl.innerHTML=BR.tabs.map(t=>{
    const isHome=t.url==='home';
    const info=isHome?null:browserHostInfo(t.url);
    const ico=info?'<span class="br-ico" style="background:hsl('+info.hue+',70%,45%)">'+esc(info.letter)+'</span>':'';
    return '<button class="br-tab'+(t.id===BR.active?' on':'')+'" data-tab="'+t.id+'">'+ico+'<span class="br-tab-t">'+esc(browserTabTitle(t))+'</span>'+(BR.tabs.length>1?' <span data-close="'+t.id+'" title="Close tab">×</span>':'')+'</button>';
  }).join('');""",
'browser tabs: hostname + coloured initial')

js = rep(js, r"""  if(!pane.dataset.filled){ pane.dataset.filled='1'; browserFillPane(win, t); }
}""",
r"""  if(!pane.dataset.filled){ pane.dataset.filled='1'; browserFillPane(win, t); }
  else brProgress(win,false);
}""",
'renderBrowser hides progress for an already-loaded tab')

js = rep(js, r"""function browserHist(win, dir){
  const t=BR.tabs.find(x=>x.id===BR.active); if(!t) return;
  const ni=t.hi+dir; if(ni<0||ni>=t.hist.length) return;
  t.hi=ni; t.url=t.hist[ni]; t.title=browserTabTitle(t);
  const pane=win.querySelector('#br-pane-'+t.id);
  if(pane){ delete pane.dataset.filled; }
  renderBrowser(win);
}""",
r"""function browserHist(win, dir){
  const t=BR.tabs.find(x=>x.id===BR.active); if(!t) return;
  const ni=t.hi+dir; if(ni<0||ni>=t.hist.length) return;
  t.hi=ni; t.url=t.hist[ni]; t.title=browserTabTitle(t);
  const pane=win.querySelector('#br-pane-'+t.id);
  if(pane){ delete pane.dataset.filled; }
  renderBrowser(win);
}
function browserNewTab(win){ BR.tabs.push({id:BR.next++,url:'home',title:'Home',hist:['home'],hi:0}); BR.active=BR.tabs[BR.tabs.length-1].id; renderBrowser(win); }""",
'browserNewTab helper')

js = rep(js, r"""    +'<button class="btn small" data-br="newtab" title="New tab">+</button>'
    +'</div>'
    +'<div class="br-tabs" id="br-tabs"></div>'""",
r"""    +'<button class="btn small" data-br="newtab" title="New tab">+</button>'
    +'</div>'
    +'<div class="br-progress" id="br-progress" style="display:none"><i></i></div>'
    +'<div class="br-tabs" id="br-tabs"></div>'""",
'browser progress bar element')

js = rep(js, r"""  b.querySelector('[data-br="newtab"]').onclick=()=>{ BR.tabs.push({id:BR.next++,url:'home',title:'Home',hist:['home'],hi:0}); BR.active=BR.tabs[BR.tabs.length-1].id; renderBrowser(win); };
  renderBrowser(win);
}""",
r"""  b.querySelector('[data-br="newtab"]').onclick=()=>browserNewTab(win);
  /* Polish: Ctrl+L focuses the address bar, Ctrl+T opens a new tab — only
     while the Browser window is focused (focusedWin is the open window). */
  win.addEventListener('keydown',e=>{
    if(focusedWin!=='browser') return;
    if(e.ctrlKey && (e.key==='l'||e.key==='L')){ e.preventDefault(); urlInp.focus(); urlInp.select(); }
    else if(e.ctrlKey && (e.key==='t'||e.key==='T')){ e.preventDefault(); browserNewTab(win); }
  });
  renderBrowser(win);
}""",
'browser Ctrl+L / Ctrl+T')

# ================= DB Studio =================
js = rep(js, r"""  return {runs:runs, ops:ops, p50:q(0.5), p95:q(0.95), p99:q(0.99), min:times[0], max:times[times.length-1], times:times};
}
function openDBStudio(){""",
r"""  return {runs:runs, ops:ops, p50:q(0.5), p95:q(0.95), p99:q(0.99), min:times[0], max:times[times.length-1], times:times};
}
/* Polish: CSV export, query history, and schema-click helpers. */
function dbToCSV(cols, rows){
  const q=v=>{ const s=String(v==null?'':v); return /[",\n\r]/.test(s)? '"'+s.replace(/"/g,'""')+'"' : s; };
  return [cols.map(q).join(',')].concat(rows.map(r=>cols.map(c=>q(r[c])).join(','))).join('\n');
}
function dbDownloadCSV(res){
  const csv=dbToCSV(res.cols, res.rows);
  const blob=new Blob([csv], {type:'text/csv'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob); a.download='dbstudio-result.csv';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href), 1000);
}
let dbHistory=[];
function dbPushHistory(sql){
  const q=(sql||'').trim(); if(!q) return;
  dbHistory=[q].concat(dbHistory.filter(x=>x!==q)).slice(0,8);
}
function dbInsertColumn(box, table, col){
  const q=box.value;
  const m=q.match(/^select\s+\*\s+from\s+([a-z_]+)\s*;?\s*$/i);
  if(m && m[1].toLowerCase()===table){ box.value='SELECT '+col+' FROM '+table; box.focus(); return; }
  const m2=q.match(/^select\s+(.+?)\s+from\s+([a-z_]+)([\s\S]*)$/i);
  if(m2 && m2[2].toLowerCase()===table){
    const list=m2[1].split(',').map(s=>s.trim().toLowerCase());
    if(list.length && list.every(s=>/^[a-z_]+$/.test(s))){
      if(list.includes(col.toLowerCase())){ box.focus(); return; }
      box.value='SELECT '+m2[1].trim()+', '+col+' FROM '+table+(m2[3]||'');
      box.focus(); return;
    }
  }
  const s=box.selectionStart||0, e=box.selectionEnd||0;
  box.value=q.slice(0,s)+col+q.slice(e);
  box.focus();
  try{ box.setSelectionRange(s+col.length, s+col.length); }catch(err){}
}
function openDBStudio(){""",
'DB Studio helpers (CSV, history, schema insert)')

js = rep(js, r"""  const win=openWindow('dbstudio','DB Studio','');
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
  };""",
r"""  const win=openWindow('dbstudio','DB Studio','');
  const b=win.querySelector('.win-body');
  b.classList.add('db-body-wrap');
  const T=dbTables();
  b.innerHTML='<div class="db-wrap"><aside class="db-side"><h3>Schema</h3><div id="db-schema">'
    +Object.entries(T).map(([t,def])=>'<button class="db-tbl" data-dbt="'+t+'" title="SELECT * FROM '+t+'">'+esc(t)+'</button>'+def.cols.map(c=>'<button class="db-col" data-dbc="'+t+'.'+c+'" title="Insert column '+c+'">'+esc(c)+'</button>').join('')).join('')
    +'</div><h3>History</h3><div id="db-hist"></div></aside>'
    +'<div class="db-main"><h2>DB Studio</h2><p class="muted">EliteQL/SQL over your real portfolio data — in-memory, in this tab. Click a table or column on the left to build a query.</p>'
    +'<label>Query</label><textarea id="db-q" rows="3" style="width:100%">SELECT * FROM projects LIMIT 5</textarea>'
    +'<p><button class="btn" id="db-run">Run query</button> <button class="btn ghost" id="db-bench">Benchmark (200 runs)</button> <button class="btn ghost" id="db-csv">Export CSV</button></p>'
    +'<p class="muted">Examples: '
    +['SELECT * FROM projects LIMIT 5','SELECT slug, stack FROM projects WHERE stack LIKE \'%Go%\'','SELECT * FROM experience','SELECT name FROM skills WHERE category = \'Backend\' LIMIT 10'].map(q=>'<button class="btn small ghost" data-dbq="'+esc(q)+'">'+esc(q)+'</button>').join(' ')+'</p>'
    +'<div id="db-out"></div><div id="db-bench-out"></div></div></div>';
  let lastRes=null;
  const qBox=b.querySelector('#db-q');
  const dbRenderHistory=()=>{
    const h=b.querySelector('#db-hist');
    h.innerHTML=dbHistory.length? dbHistory.map(q=>'<button class="db-hist-it" data-dbh="'+esc(q)+'" title="'+esc(q)+'">'+esc(q)+'</button>').join('') : '<p class="muted">No queries yet.</p>';
    h.querySelectorAll('[data-dbh]').forEach(x=>x.onclick=()=>{ qBox.value=x.dataset.dbh; run(); });
  };
  const run=()=>{ const sql=qBox.value; const t0=performance.now(); const r=dbQuery(sql); const ms=performance.now()-t0; dbPushHistory(sql); const out=b.querySelector('#db-out');
    if(!r.ok){ lastRes=null; out.innerHTML='<p><span class="err">'+esc(r.error)+'</span></p>'; dbRenderHistory(); return; }
    lastRes={cols:r.cols, rows:r.rows};
    out.innerHTML='<p><b>'+r.rows.length+' row(s)</b> · '+ms.toFixed(2)+' ms</p><table><thead><tr>'+r.cols.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+r.rows.map(row=>'<tr>'+r.cols.map(c=>'<td>'+esc(String(row[c]==null?'':row[c]))+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
    dbRenderHistory();
  };""",
'DB Studio sidebar + history + exec time')

js = rep(js, r"""  b.querySelectorAll('[data-dbq]').forEach(x=>x.onclick=()=>{ b.querySelector('#db-q').value=x.dataset.dbq; run(); });
  run();
}""",
r"""  b.querySelectorAll('[data-dbq]').forEach(x=>x.onclick=()=>{ qBox.value=x.dataset.dbq; run(); });
  b.querySelector('#db-csv').onclick=()=>{ if(!lastRes||!lastRes.rows.length){ toast('No rows to export — run a query first.'); return; } dbDownloadCSV(lastRes); toast('Exported '+lastRes.rows.length+' row(s) as dbstudio-result.csv.'); };
  b.querySelectorAll('[data-dbt]').forEach(x=>x.onclick=()=>{ qBox.value='SELECT * FROM '+x.dataset.dbt; run(); });
  b.querySelectorAll('[data-dbc]').forEach(x=>x.onclick=()=>{ const parts=x.dataset.dbc.split('.'); dbInsertColumn(qBox, parts[0], parts[1]); });
  run();
}""",
'DB Studio CSV + schema click bindings')

# ================= CoveStack =================
js = rep(js, r"""const COVESTACK_SIZES={small:'1 vCPU · 1 GB RAM', medium:'2 vCPU · 4 GB RAM', large:'4 vCPU · 8 GB RAM'};""",
r"""const COVESTACK_SIZES={small:'1 vCPU · 1 GB RAM', medium:'2 vCPU · 4 GB RAM', large:'4 vCPU · 8 GB RAM'};
/* Polish: demo rates + cost / IP / uptime / status helpers. The rates are
   fixed demo rates (labelled as such in the UI) — no real billing. */
const COVESTACK_RATES={small:{vcpu:1,ram:1,rate:0.02},medium:{vcpu:2,ram:4,rate:0.05},large:{vcpu:4,ram:8,rate:0.10}};
function covestackCost(droplets){
  let vcpu=0, hourly=0, running=0;
  (droplets||[]).forEach(d=>{ const r=COVESTACK_RATES[d.size]; if(!r) return; vcpu+=r.vcpu; hourly+=r.rate; if(d.status==='running') running++; });
  return {droplets:(droplets||[]).length, running:running, vcpu:vcpu, hourly:+hourly.toFixed(2), monthly:+(hourly*730).toFixed(2)};
}
function covestackIp(cidr, num){
  const m=String(cidr||'').match(/^10\.0\.(\d+)\.0\//);
  const n=parseInt(num,10)||1;
  return m? '10.0.'+m[1]+'.'+(10+(n%200)) : '—';
}
function covestackUptime(created){
  const s=Math.max(0, Math.floor((Date.now()-created)/1000));
  if(s<60) return s+'s';
  const m=Math.floor(s/60); if(m<60) return m+'m '+(s%60)+'s';
  const h=Math.floor(m/60); if(h<24) return h+'h '+(m%60)+'m';
  const d=Math.floor(h/24); return d+'d '+(h%24)+'h';
}
function covestackStatusPill(st){
  const label=String(st||'—');
  const cap=label.charAt(0).toUpperCase()+label.slice(1);
  if(st==='running') return '<span class="cs-pill cs-run">'+esc(cap)+'</span>';
  if(st==='provisioning') return '<span class="cs-pill cs-prov"><span class="cs-spin"></span>'+esc(cap)+'</span>';
  return '<span class="cs-pill cs-stop">'+esc(cap)+'</span>';
}""",
'CoveStack cost/IP/uptime/pill helpers')

js = rep(js, r"""  const d={id:'d'+s.next, name:p.slug+'-'+s.next, project:p.slug, image:p.slug+':latest', size:size, cidr:cidr, status:'provisioning', created:Date.now()};""",
r"""  const d={id:'d'+s.next, name:p.slug+'-'+s.next, project:p.slug, image:p.slug+':latest', size:size, cidr:cidr, ip:covestackIp(cidr, s.next), status:'provisioning', created:Date.now()};""",
'covestackCreate assigns an IP')

js = rep(js, r"""function openCoveStack(){
  const win=openWindow('covestack','CoveStack','');
  const b=win.querySelector('.win-body');
  const render=()=>{
    const s=covestackLoad();
    const nodes=covestackNodes();
    let html='<h2>CoveStack — local control plane</h2><p class="muted">Local demo control plane — no real infrastructure is provisioned here. Droplets and nodes live in this browser only.</p>';""",
r"""function openCoveStack(){
  const win=openWindow('covestack','CoveStack','');
  const b=win.querySelector('.win-body');
  let detailId=null;
  const render=()=>{
    const s=covestackLoad();
    const nodes=covestackNodes();
    const cost=covestackCost(s.droplets);
    let html='<h2>CoveStack — local control plane</h2><p class="muted">Local demo control plane — no real infrastructure is provisioned here. Droplets and nodes live in this browser only.</p>';
    html+='<div class="cs-strip"><span><b>'+cost.droplets+'</b> droplet'+(cost.droplets===1?'':'s')+'</span><span><b>'+cost.running+'</b> running</span><span><b>'+cost.vcpu+'</b> vCPUs</span><span>~<b>$'+cost.monthly.toFixed(2)+'/mo</b> <span class="muted">estimated, demo rates</span></span></div>';""",
'CoveStack summary strip')

js = rep(js, r"""    html+='<h3>Droplets (VM instances)</h3>';
    html+='<p><label>Project <select id="cs-proj">'+(D.projects||[]).map(p=>'<option value="'+esc(p.slug)+'">'+esc(p.slug)+'</option>').join('')+'</select></label> <label>Size <select id="cs-size"><option value="small">small — 1 vCPU · 1 GB RAM</option><option value="medium">medium — 2 vCPU · 4 GB RAM</option><option value="large">large — 4 vCPU · 8 GB RAM</option></select></label> <button class="btn" id="cs-create">Create Droplet</button></p>';
    html+= s.droplets.length ? '<table><thead><tr><th>ID</th><th>Name</th><th>Project</th><th>Size</th><th>VPC</th><th>Status</th><th></th></tr></thead><tbody>'+s.droplets.map(d=>'<tr><td>'+esc(d.id)+'</td><td>'+esc(d.name)+'</td><td>'+esc(d.project)+'</td><td>'+esc(d.size)+'</td><td>'+esc(d.cidr)+'</td><td>'+esc(d.status)+'</td><td>'+(d.status==='running'?'<button class="btn small ghost" data-cs-stop="'+esc(d.id)+'">Stop</button>':d.status==='stopped'?'<button class="btn small ghost" data-cs-start="'+esc(d.id)+'">Start</button>':'<span class="muted">starting…</span>')+' <button class="btn small ghost" data-cs-del="'+esc(d.id)+'">Delete</button></td></tr>').join('')+'</tbody></table>' : '<p class="muted">No droplets yet — create one above.</p>';""",
r"""    const det=detailId? s.droplets.find(d=>d.id===detailId):null;
    if(det){
      const ip=det.ip||covestackIp(det.cidr, (det.id||'').replace(/\D/g,''));
      html+='<p><button class="btn small ghost" id="cs-back">\u2190 Back to droplets</button></p>';
      html+='<h3>'+esc(det.name)+' '+covestackStatusPill(det.status)+'</h3>';
      html+='<table><tbody>'
        +'<tr><th>Project</th><td>'+esc(det.project)+'</td></tr>'
        +'<tr><th>Image</th><td>'+esc(det.image)+'</td></tr>'
        +'<tr><th>Size</th><td>'+esc(det.size)+' — '+esc(COVESTACK_SIZES[det.size]||'')+'</td></tr>'
        +'<tr><th>VPC CIDR</th><td>'+esc(det.cidr)+'</td></tr>'
        +'<tr><th>IP address</th><td>'+esc(ip)+'</td></tr>'
        +'<tr><th>Status</th><td>'+covestackStatusPill(det.status)+'</td></tr>'
        +'<tr><th>Uptime</th><td>'+esc(covestackUptime(det.created))+' (created '+new Date(det.created).toLocaleString()+')</td></tr>'
        +'</tbody></table>';
      html+='<p>'+(det.status==='running'?'<button class="btn small ghost" data-cs-stop="'+esc(det.id)+'">Stop</button>':det.status==='stopped'?'<button class="btn small ghost" data-cs-start="'+esc(det.id)+'">Start</button>':'<span class="muted">starting…</span>')+' <button class="btn small ghost" data-cs-del="'+esc(det.id)+'">Delete</button></p>';
    } else {
      html+='<h3>Droplets (VM instances)</h3>';
      html+='<p><label>Project <select id="cs-proj">'+(D.projects||[]).map(p=>'<option value="'+esc(p.slug)+'">'+esc(p.slug)+'</option>').join('')+'</select></label> <label>Size <select id="cs-size"><option value="small">small — 1 vCPU · 1 GB RAM</option><option value="medium">medium — 2 vCPU · 4 GB RAM</option><option value="large">large — 4 vCPU · 8 GB RAM</option></select></label> <button class="btn" id="cs-create">Create Droplet</button></p>';
      html+= s.droplets.length ? '<table><thead><tr><th>ID</th><th>Name</th><th>Project</th><th>Size</th><th>VPC</th><th>Status</th><th></th></tr></thead><tbody>'+s.droplets.map(d=>'<tr><td>'+esc(d.id)+'</td><td><button class="cs-name" data-cs-view="'+esc(d.id)+'">'+esc(d.name)+'</button></td><td>'+esc(d.project)+'</td><td>'+esc(d.size)+'</td><td>'+esc(d.cidr)+'</td><td>'+covestackStatusPill(d.status)+'</td><td>'+(d.status==='running'?'<button class="btn small ghost" data-cs-stop="'+esc(d.id)+'">Stop</button>':d.status==='stopped'?'<button class="btn small ghost" data-cs-start="'+esc(d.id)+'">Start</button>':'<span class="muted">starting…</span>')+' <button class="btn small ghost" data-cs-del="'+esc(d.id)+'">Delete</button></td></tr>').join('')+'</tbody></table>' : '<p class="muted">No droplets yet — create one above.</p>';
    }""",
'CoveStack droplet detail view + status pills')

js = rep(js, r"""      if(nodes.containers.length) html+='<table><thead><tr><th>Container</th><th>Image</th><th>Status</th></tr></thead><tbody>'+nodes.containers.map(c=>'<tr><td>'+esc(c.name)+'</td><td>'+esc(c.image)+'</td><td>'+esc(c.status)+'</td></tr>').join('')+'</tbody></table>';""",
r"""      if(nodes.containers.length) html+='<table><thead><tr><th>Container</th><th>Image</th><th>Status</th></tr></thead><tbody>'+nodes.containers.map(c=>'<tr><td>'+esc(c.name)+'</td><td>'+esc(c.image)+'</td><td>'+covestackStatusPill(c.status)+'</td></tr>').join('')+'</tbody></table>';""",
'k3d container status pills')

js = rep(js, r"""    b.querySelector('#cs-create').onclick=()=>{
      const slug=b.querySelector('#cs-proj').value, size=b.querySelector('#cs-size').value;
      const r=covestackCreate(covestackLoad(), slug, size);
      if(!r.ok){ toast(r.error); return; }
      render();
      setTimeout(()=>{ const s2=covestackLoad(); if(covestackSetStatus(s2, r.droplet.id, 'running')){ const w2=windows['covestack']; if(w2 && w2.querySelector('#cs-create')) render(); } }, 1500);
    };""",
r"""    const backBtn=b.querySelector('#cs-back');
    if(backBtn) backBtn.onclick=()=>{ detailId=null; render(); };
    const createBtn=b.querySelector('#cs-create');
    if(createBtn) createBtn.onclick=()=>{
      const slug=b.querySelector('#cs-proj').value, size=b.querySelector('#cs-size').value;
      const r=covestackCreate(covestackLoad(), slug, size);
      if(!r.ok){ toast(r.error); return; }
      render();
      setTimeout(()=>{ const s2=covestackLoad(); if(covestackSetStatus(s2, r.droplet.id, 'running')){ if(b.isConnected) render(); } }, 1500);
    };
    b.querySelectorAll('[data-cs-view]').forEach(x=>x.onclick=()=>{ detailId=x.dataset.csView; render(); });""",
'CoveStack back/view bindings + isConnected guard (create)')

js = rep(js, r"""    b.querySelectorAll('[data-cs-start]').forEach(x=>x.onclick=()=>{ const s2=covestackLoad(); covestackSetStatus(s2, x.dataset.csStart, 'provisioning'); render(); setTimeout(()=>{ const s3=covestackLoad(); if(covestackSetStatus(s3, x.dataset.csStart, 'running')){ const w2=windows['covestack']; if(w2 && w2.querySelector('#cs-create')) render(); } }, 1500); });""",
r"""    b.querySelectorAll('[data-cs-start]').forEach(x=>x.onclick=()=>{ const s2=covestackLoad(); covestackSetStatus(s2, x.dataset.csStart, 'provisioning'); render(); setTimeout(()=>{ const s3=covestackLoad(); if(covestackSetStatus(s3, x.dataset.csStart, 'running')){ if(b.isConnected) render(); } }, 1500); });""",
'CoveStack isConnected guard (start)')

js = rep(js, r"""    b.querySelectorAll('[data-cs-del]').forEach(x=>x.onclick=()=>{ covestackDelete(covestackLoad(), x.dataset.csDel); render(); });""",
r"""    b.querySelectorAll('[data-cs-del]').forEach(x=>x.onclick=()=>{ covestackDelete(covestackLoad(), x.dataset.csDel); if(detailId===x.dataset.csDel) detailId=null; render(); });""",
'CoveStack delete clears the detail view')

assert js != orig_js
open(P_JS, 'w', encoding='utf-8').write(js)

# ================= CSS =================
css = open(P_CSS, encoding='utf-8').read()
orig_css = css

css = rep(css, '.win-body.br-body-wrap,.win-body.pdf-body-wrap{padding:0;display:flex;flex-direction:column;overflow:hidden}',
'.win-body.br-body-wrap,.win-body.pdf-body-wrap,.win-body.db-body-wrap{padding:0;display:flex;flex-direction:column;overflow:hidden}',
'db-body-wrap in the no-padding flex rule')

css = rep(css, '.br-tab span{color:var(--muted);margin-left:6px}',
'.br-tab span[data-close]{color:var(--muted);margin-left:6px}',
'close span only (the icon span must not be muted)')

css = rep(css, '.br-marks{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}',
'''.br-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px;margin:12px 0}
.br-tile{display:flex;align-items:center;gap:10px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);color:var(--text);border-radius:10px;padding:12px;cursor:pointer;text-align:left}
.br-tile:hover{border-color:rgba(34,211,238,.5)}
.br-tile .br-ico{width:28px;height:28px;font-size:14px}
.br-tile-t{display:flex;flex-direction:column;min-width:0}
.br-tile-t b{font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.br-tile-t i{font-style:normal;color:var(--muted);font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}''',
'bookmark tiles replace the pills')

css = rep(css, '.pdf-frame iframe{width:100%;height:100%;border:0;display:block}',
'''.pdf-frame iframe{width:100%;height:100%;border:0;display:block}
/* ---------- Step 5 polish — Browser progress/tabs/tiles, DB Studio sidebar, CoveStack pills, PDF pager (transform-only keyframes; no blur) ---------- */
.br-progress{height:3px;overflow:hidden;flex-shrink:0;background:rgba(255,255,255,.08)}
.br-progress i{display:block;height:100%;width:40%;background:#22d3ee;animation:br-prog 1.1s linear infinite}
@keyframes br-prog{from{transform:translateX(-110%)}to{transform:translateX(260%)}}
.br-tab{display:inline-flex;align-items:center}
.br-ico{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:50%;color:#fff;font-size:11px;font-weight:700;margin-right:6px;flex-shrink:0}
.br-tab-t{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.br-badge{display:inline-block;background:#b91c1c;color:#fff;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;border-radius:999px;padding:3px 10px;margin-bottom:8px}
.br-reason{font-weight:700;color:var(--text)}
.db-wrap{flex:1;min-height:0;display:flex}
.db-side{width:200px;flex-shrink:0;overflow:auto;padding:12px;border-right:1px solid var(--border)}
.db-side h3{margin:4px 0 6px}
.db-main{flex:1;min-width:0;overflow:auto;padding:12px}
.db-tbl{display:block;width:100%;text-align:left;background:none;border:0;color:var(--text);font-weight:700;padding:4px 0;cursor:pointer}
.db-col{display:block;width:100%;text-align:left;background:none;border:0;color:var(--muted);padding:2px 0 2px 14px;cursor:pointer;font-size:12px}
.db-col:hover,.db-tbl:hover{color:#22d3ee}
.db-hist-it{display:block;width:100%;text-align:left;background:none;border:0;color:var(--text);padding:3px 0;cursor:pointer;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.db-hist-it:hover{color:#22d3ee}
.cs-strip{display:flex;flex-wrap:wrap;gap:18px;background:rgba(255,255,255,.05);border:1px solid var(--border);border-radius:10px;padding:10px 14px;margin:10px 0}
.cs-pill{display:inline-flex;align-items:center;gap:6px;border-radius:999px;padding:2px 10px;font-size:11px;font-weight:700;white-space:nowrap}
.cs-run{background:rgba(34,197,94,.18);color:#4ade80}
.cs-stop{background:rgba(148,163,184,.18);color:#94a3b8}
.cs-prov{background:rgba(245,158,11,.18);color:#fbbf24}
.cs-spin{width:10px;height:10px;border-radius:50%;border:2px solid rgba(251,191,36,.35);border-top-color:#fbbf24;animation:cs-spin .8s linear infinite}
@keyframes cs-spin{to{transform:rotate(360deg)}}
.cs-name{background:none;border:0;color:#22d3ee;cursor:pointer;padding:0;font:inherit;text-align:left}
.cs-name:hover{text-decoration:underline}
.pdf-sep{width:1px;height:20px;background:var(--border);margin:0 2px;flex-shrink:0}
.pdf-side .btn.on{background:rgba(34,211,238,.18);border-color:rgba(34,211,238,.5)}
@media (prefers-reduced-motion: reduce){.br-progress i{animation:none;width:100%}.cs-spin{animation:none}}''',
'Step 5 polish CSS block')

assert css != orig_css
open(P_CSS, 'w', encoding='utf-8').write(css)
print('Step 5 polish patch applied')
