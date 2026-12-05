#!/usr/bin/env python3
"""Repair 46 revised, Part 3 — DB Studio redesign.

Keeps dbTables/dbQuery/dbBench/dbToCSV/dbDownloadCSV/dbHistory/dbPushHistory/
dbInsertColumn/dbOpenUrlInBrowser untouched; rewrites ONLY openDBStudio() and
adds the pure helpers dbHighlightSQL/dbExplainInfo/dbResultsHTML/dbTreeHTML
(used by the Node runtime check). Does NOT commit/push.
Run: python3 scripts/polish_repair46r_dbstudio.py
"""
import io

P = 'js/app.js'
s = io.open(P, encoding='utf-8').read()

NEW = r'''/* Repair 46 revised: SQL syntax highlighting reuses the File Explorer
   preview token colours (.syn-kw pink, .syn-str green, .syn-const orange). */
function dbHighlightSQL(sql){
  const KW=/\b(SELECT|FROM|WHERE|JOIN|INNER|LEFT|RIGHT|FULL|OUTER|CROSS|ON|AND|OR|NOT|IN|IS|NULL|LIKE|BETWEEN|ORDER|BY|GROUP|HAVING|LIMIT|OFFSET|ASC|DESC|AS|DISTINCT|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|DROP|UNION|ALL|CASE|WHEN|THEN|ELSE|END|EXISTS)\b/gi;
  const hiLine=(line)=>{
    const t=esc(line);
    let out='', last=0, m;
    const re=/'(?:[^']|'')*'/g;
    const plain=x=>x.replace(KW,'<span class="syn-kw">$1</span>').replace(/\b(\d+(?:\.\d+)?)\b/g,'<span class="syn-const">$1</span>');
    while((m=re.exec(t))){ out+=plain(t.slice(last,m.index)); out+='<span class="syn-str">'+m[0]+'</span>'; last=m.index+m[0].length; }
    return out+plain(t.slice(last));
  };
  return (sql||'').split('\n').map(ln=>ln.trim().startsWith('--')?'<span class="syn-pre">'+esc(ln)+'</span>':hiLine(ln)).join('\n');
}
/* Repair 46 revised: real parse info for Explain Plan / the Query Plan &
   Stats panel — table, columns, WHERE, row count. No invented cost. */
function dbExplainInfo(sql){
  const q=(sql||'').trim();
  const m=q.match(/^select\s+(.+?)\s+from\s+([a-z_]+)(?:\s+where\s+(.+?))?(?:\s+limit\s+(\d+))?\s*;?$/i);
  if(!m) return {ok:false, error:'could not parse — use: SELECT <cols|*> FROM <table> [WHERE <col> LIKE \'%x%\' | = \'x\' | > n] [LIMIT n]'};
  const T=dbTables(); const table=m[2].toLowerCase();
  if(!T[table]) return {ok:false, error:'unknown table "'+table+'" — tables: projects, experience, skills'};
  return {ok:true, table:table, cols:m[1].trim(), where:(m[3]||'—'), limit:(m[4]||'—'), rows:T[table].rows.length};
}
/* Repair 46 revised: results table (15 rows/page) with a TEXT type under
   every header — all in-memory values are strings, so TEXT is honest. */
function dbResultsHTML(r, ms, page){
  const per=15, total=r.rows.length, pages=Math.max(1, Math.ceil(total/per));
  const p=Math.max(0, Math.min(pages-1, page||0));
  const a=total? p*per+1 : 0, z=Math.min(total,(p+1)*per);
  const slice=r.rows.slice(p*per,(p+1)*per);
  const cell=(c,v)=>{ const s=String(v==null?'':v); if(c==='url' && /^https?:\/\//.test(s)) return '<td><a class="db-link" href="'+esc(s)+'" data-dblink="'+esc(s)+'" title="Open in Ciago Browser">'+esc(s)+'</a></td>'; if(c==='slug') return '<td class="db-slug">'+esc(s)+'</td>'; return '<td>'+esc(s)+'</td>'; };
  return '<div class="db-status"><b>'+r.rows.length+' row(s)</b> · '+ms.toFixed(2)+' ms</div>'
    +'<table class="db-res"><thead><tr>'+r.cols.map(c=>'<th>'+esc(c)+'<span class="db-type">TEXT</span></th>').join('')+'</tr></thead><tbody>'
    +slice.map(row=>'<tr>'+r.cols.map(c=>cell(c,row[c])).join('')+'</tr>').join('')+'</tbody></table>'
    +'<div class="db-pager"><button class="btn small ghost" data-db-page="prev"'+(p===0?' disabled':'')+'>Prev</button><span>Page '+(p+1)+' of '+pages+' (Show '+a+'-'+z+')</span><button class="btn small ghost" data-db-page="next"'+(p>=pages-1?' disabled':'')+'>Next</button></div>';
}
/* Repair 46 revised: the connections tree — one honest local node
   (ciago_local, in-memory); Views / Functions have none in this demo. */
function dbTreeHTML(){
  const T=dbTables();
  return '<div class="db-tree"><div class="db-conn">Connections</div>'
    +'<div class="db-node"><span class="db-dot"></span> ciago_local (in-memory)</div>'
    +'<div class="db-node db-ind1">Databases</div>'
    +'<div class="db-node db-ind2">portfolio</div>'
    +'<div class="db-node db-ind3">Tables</div>'
    +Object.entries(T).map(([t,def])=>'<button class="db-tbl" data-dbt="'+t+'" title="SELECT * FROM '+t+'">'+esc(t)+'<span class="db-count">'+def.rows.length+'</span></button>'+def.cols.map(c=>'<button class="db-col" data-dbc="'+t+'.'+c+'" title="Insert column '+c+'">'+esc(c)+'</button>').join('')).join('')
    +'<div class="db-node db-ind3">Views</div><div class="db-node db-ind4 muted">— none in this local demo</div>'
    +'<div class="db-node db-ind3">Functions</div><div class="db-node db-ind4 muted">— none in this local demo</div></div>';
}
let dbPage=0, dbTermLines=[], dbCurrentTable='projects';
function dbTermPush(line){
  dbTermLines.push(line); if(dbTermLines.length>50) dbTermLines=dbTermLines.slice(-50);
  if(typeof document!=='undefined') document.querySelectorAll('.db-term-log').forEach(el=>{ el.innerHTML=dbTermLines.map(l=>'<div>'+esc(l)+'</div>').join(''); el.scrollTop=el.scrollHeight; });
}
function openDBStudio(){
  const win=openWindow('dbstudio','DB Studio','');
  const b=win.querySelector('.win-body');
  b.classList.add('db-body-wrap');
  b.innerHTML='<div class="db-wrap" data-mtab="editor"><aside class="db-side"><h3>Schema</h3>'
    +'<input class="db-tree-search" placeholder="Search schemas, tables, queries...">'
    +'<div id="db-schema" class="db-tree-body">'+dbTreeHTML()+'</div>'
    +'<h3>History</h3><div id="db-hist" class="db-hist-list"></div></aside>'
    +'<div class="db-main">'
    +'<div class="db-mtabs"><button class="db-mtab on" data-db-mtab="editor">Query Editor</button><button class="db-mtab" data-db-mtab="tree">Tables &amp; Views</button><button class="db-mtab" data-db-mtab="schema">Schema Config</button><button class="db-mtab" data-db-mtab="logs">Console Logs</button></div>'
    +'<div class="db-tabs"><span class="db-qtab on">query.sql</span></div>'
    +'<div class="db-toolbar"><button class="btn" id="db-run">Run Selected (Ctrl+Enter)</button><button class="btn ghost" id="db-explain">Explain Plan</button><button class="btn ghost" id="db-import">Import/Export</button><button class="btn ghost" id="db-csv">Export CSV</button><button class="btn ghost" id="db-bench">Benchmark (200 runs)</button><button class="btn ghost" id="db-sync">Sync Schema</button><button class="btn ghost" id="db-migrate">Database Migrate</button><button class="btn ghost" id="db-tx">Transactions</button></div>'
    +'<div class="db-crumb"><span id="db-crumb">ciago_local &gt; portfolio &gt; projects</span><span class="db-crumb-status">Ready • in-memory</span></div>'
    +'<div class="db-mpanel db-panel-editor" data-db-panel="editor"><div class="db-ed-col">'
    +'<div class="db-editor"><div class="db-gutter" id="db-gutter">1</div><div class="db-ed-wrap"><pre class="db-hl" id="db-hl" aria-hidden="true"></pre><textarea id="db-q" class="db-q" rows="3" spellcheck="false" wrap="off">SELECT * FROM projects LIMIT 5</textarea></div></div>'
    +'<div class="db-examples"><span class="muted">Examples:</span> '
    +['SELECT * FROM projects LIMIT 5','SELECT slug, stack FROM projects WHERE stack LIKE \'%Go%\'','SELECT * FROM experience','SELECT name FROM skills WHERE category = \'Backend\' LIMIT 10'].map(q=>'<button class="btn small ghost" data-dbq="'+esc(q)+'">'+esc(q)+'</button>').join(' ')+'</div>'
    +'<div id="db-out"></div><div id="db-bench-out"></div></div>'
    +'<aside class="db-plan" id="db-plan"></aside></div>'
    +'<div class="db-mpanel db-panel-tree" data-db-panel="tree"><input class="db-tree-search" placeholder="Search schemas, tables, queries..."><div class="db-tree-body">'+dbTreeHTML()+'</div><h3>History</h3><div class="db-hist-list"></div></div>'
    +'<div class="db-mpanel db-panel-schema" data-db-panel="schema"><h3>Schema Config</h3><p class="muted">The schema is read from the in-memory tables (dbTables) — projects, experience, skills. Sync Schema rebuilds this list from the same source.</p><div class="db-tree-body">'+dbTreeHTML()+'</div></div>'
    +'<div class="db-mpanel db-panel-logs" data-db-panel="logs"><h3>Console Logs</h3><div class="db-term-log"></div></div>'
    +'<div class="db-term"><div class="db-term-head">Terminal log</div><div class="db-term-log" id="db-term"></div></div>'
    +'</div></div>';
  let lastRes=null, lastMs=0;
  const qBox=b.querySelector('#db-q');
  const wrap=b.querySelector('.db-wrap');
  const syncEditor=()=>{
    const hl=b.querySelector('#db-hl'), g=b.querySelector('#db-gutter');
    if(!hl||!g) return;
    hl.innerHTML=dbHighlightSQL(qBox.value)+'\n';
    const n=qBox.value.split('\n').length;
    g.textContent=Array.from({length:n},(_,i)=>i+1).join('\n');
  };
  const renderPlan=(info, returned, ms)=>{
    const el=b.querySelector('#db-plan'); if(!el) return;
    if(!info.ok){ el.innerHTML='<h3>Query Plan &amp; Stats</h3><p><span class="err">'+esc(info.error)+'</span></p>'; return; }
    el.innerHTML='<h3>Query Plan &amp; Stats</h3><table><tbody>'
      +'<tr><th>Table</th><td>'+esc(info.table)+'</td></tr>'
      +'<tr><th>Columns</th><td>'+esc(info.cols)+'</td></tr>'
      +'<tr><th>WHERE</th><td>'+esc(info.where)+'</td></tr>'
      +'<tr><th>Rows in table</th><td>'+info.rows+'</td></tr>'
      +'<tr><th>Rows returned</th><td>'+(returned==null?'—':returned)+'</td></tr>'
      +'<tr><th>Exec time</th><td>'+(ms==null?'—':ms.toFixed(2)+' ms')+'</td></tr>'
      +'</tbody></table><p class="muted">In-memory scan of the '+esc(info.table)+' table — no server cost model.</p>';
  };
  const dbRenderHistory=()=>{
    b.querySelectorAll('.db-hist-list').forEach(h=>{
      h.innerHTML=dbHistory.length? dbHistory.map(q=>'<button class="db-hist-it" data-dbh="'+esc(q)+'" title="'+esc(q)+'">'+esc(q)+'</button>').join('') : '<p class="muted">No queries yet.</p>';
    });
  };
  const renderOut=()=>{ const out=b.querySelector('#db-out'); if(!out||!lastRes) return; out.innerHTML=dbResultsHTML(lastRes, lastMs, dbPage); };
  const run=()=>{ const sql=qBox.value; const t0=performance.now(); const r=dbQuery(sql); const ms=performance.now()-t0; dbPushHistory(sql);
    const info=dbExplainInfo(sql);
    dbCurrentTable=info.ok?info.table:dbCurrentTable;
    const crumb=b.querySelector('#db-crumb'); if(crumb) crumb.textContent='ciago_local > portfolio > '+dbCurrentTable;
    const out=b.querySelector('#db-out');
    if(!r.ok){ lastRes=null; out.innerHTML='<p><span class="err">'+esc(r.error)+'</span></p>'; dbTermPush('[ciago_local] query failed: '+r.error); renderPlan(info, null, null); dbRenderHistory(); return; }
    lastRes={cols:r.cols, rows:r.rows}; lastMs=ms; dbPage=0;
    renderOut();
    dbTermPush('[ciago_local] query executed successfully. '+r.rows.length+' rows returned. ('+ms.toFixed(2)+'ms)');
    renderPlan(info, r.rows.length, ms);
    dbRenderHistory();
  };
  qBox.addEventListener('input', syncEditor);
  qBox.addEventListener('scroll', ()=>{ const hl=b.querySelector('#db-hl'), g=b.querySelector('#db-gutter'); if(hl){ hl.scrollTop=qBox.scrollTop; hl.scrollLeft=qBox.scrollLeft; } if(g) g.scrollTop=qBox.scrollTop; });
  qBox.addEventListener('keydown', e=>{ if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){ e.preventDefault(); run(); } });
  b.querySelector('#db-run').onclick=run;
  b.querySelector('#db-explain').onclick=()=>{ renderPlan(dbExplainInfo(qBox.value), null, null); };
  b.querySelector('#db-import').onclick=()=>{ toast('Import is not available in this in-memory demo — use Export CSV for the current results. The data comes from data/*.json.'); };
  b.querySelector('#db-migrate').onclick=()=>{ toast('Database Migrate is not available in this in-memory demo.'); };
  b.querySelector('#db-tx').onclick=()=>{ toast('Transactions are not available in this in-memory demo.'); };
  b.querySelector('#db-sync').onclick=()=>{ b.querySelectorAll('.db-tree-body').forEach(el=>{ el.innerHTML=dbTreeHTML(); }); toast('Schema synced from the in-memory tables.'); };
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
  b.querySelector('#db-csv').onclick=()=>{ if(!lastRes||!lastRes.rows.length){ toast('No rows to export — run a query first.'); return; } dbDownloadCSV(lastRes); toast('Exported '+lastRes.rows.length+' row(s) as dbstudio-result.csv.'); };
  /* Delegated clicks: the body is re-rendered on every open, so drop the
     previous handler before binding the fresh one (same pattern as the
     tree/search handlers below). */
  if(b._dbClick) b.removeEventListener('click', b._dbClick);
  b._dbClick=(e)=>{
    const mt=e.target.closest('[data-db-mtab]');
    if(mt){ wrap.dataset.mtab=mt.dataset.dbMtab; b.querySelectorAll('.db-mtab').forEach(x=>x.classList.toggle('on', x===mt)); return; }
    const x=e.target.closest('[data-dbt]');
    if(x){ qBox.value='SELECT * FROM '+x.dataset.dbt; syncEditor(); run(); return; }
    const xc=e.target.closest('[data-dbc]');
    if(xc){ const parts=xc.dataset.dbc.split('.'); dbInsertColumn(qBox, parts[0], parts[1]); syncEditor(); return; }
    const xh=e.target.closest('[data-dbh]');
    if(xh){ qBox.value=xh.dataset.dbh; syncEditor(); run(); return; }
    const xq=e.target.closest('[data-dbq]');
    if(xq){ qBox.value=xq.dataset.dbq; syncEditor(); run(); return; }
    const xl=e.target.closest('[data-dblink]');
    if(xl){ e.preventDefault(); dbOpenUrlInBrowser(xl.dataset.dblink); return; }
    const xp=e.target.closest('[data-db-page]');
    if(xp&&lastRes){ const total=lastRes.rows.length, pages=Math.max(1, Math.ceil(total/15)); dbPage=Math.max(0, Math.min(pages-1, dbPage+(xp.dataset.dbPage==='next'?1:-1))); renderOut(); return; }
  };
  b.addEventListener('click', b._dbClick);
  if(b._dbInput) b.removeEventListener('input', b._dbInput);
  b._dbInput=(e)=>{
    if(!e.target.matches('.db-tree-search')) return;
    const q=e.target.value.toLowerCase();
    b.querySelectorAll('.db-tbl,.db-col').forEach(el=>{ el.style.display=(!q||el.textContent.toLowerCase().includes(q))?'':'none'; });
  };
  b.addEventListener('input', b._dbInput);
  b.querySelectorAll('.db-term-log').forEach(el=>{ el.innerHTML=dbTermLines.map(l=>'<div>'+esc(l)+'</div>').join(''); });
  syncEditor();
  renderPlan(dbExplainInfo(qBox.value), null, null);
  dbRenderHistory();
  run();
}

'''

start = s.index('function openDBStudio(){')
end = s.index('/* ---------- Repair 46 revised — Project Hub')
assert start < end, 'anchors out of order'
s = s[:start] + NEW + s[end:]
io.open(P, 'w', encoding='utf-8').write(s)
print('dbstudio: patched js/app.js')
