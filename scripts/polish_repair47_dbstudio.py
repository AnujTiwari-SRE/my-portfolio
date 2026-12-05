#!/usr/bin/env python3
"""Repair 47, part 3: DB Studio sidebar like the image + the little graph
(Item 3).
- Sidebar LAYOUT from the image: search box at top, "Connections" section,
  tree local db -> Databases -> Schemas -> public -> Tables, with Views /
  Functions / Relational Views below, bottom icon buttons, and the pill at
  the bottom. Background is our translucent dark glass (CSS part) - NOT the
  image's opaque grey, and NO backdrop-filter blur.
- DATA is real: the tree nodes are our real tables (projects, experience,
  skills) under the real database name - NOT the image's fictional
  users/orders/transactions/products/logs.
- The pill text stays honest (in-memory, real portfolio data).
- The little graph: dbPlanSVG - a small inline SVG tree in the Query Plan &
  Stats panel, built from the REAL parsed query (root SELECT, child FROM
  <real table>, child WHERE <real condition> if present, child LIMIT if
  present). The existing cost text (row count + exec ms, no server cost
  model) is kept.
"""
P_JS = '/home/hatch/workspace/ciago-os-portfolio/js/app.js'
js = open(P_JS, encoding='utf-8').read()
orig = js

def rep(old, new, msg):
    global js
    assert js.count(old) == 1, 'anchor not unique/found: ' + msg + ' (count=' + str(js.count(old)) + ')'
    js = js.replace(old, new, 1)

# --- dbTreeHTML: Schemas -> public -> Tables, + Relational Views ---
rep(
    """    +'<div class="db-node db-ind2">portfolio</div>'
    +'<div class="db-node db-ind3">Tables</div>'
    +Object.entries(T).map(([t,def])=>'<button class="db-tbl" data-dbt="'+t+'" title="SELECT * FROM '+t+'">'+esc(t)+'<span class="db-count">'+def.rows.length+'</span></button>'+def.cols.map(c=>'<button class="db-col" data-dbc="'+t+'.'+c+'" title="Insert column '+c+'">'+esc(c)+'</button>').join('')).join('')
    +'<div class="db-node db-ind3">Views</div><div class="db-node db-ind4 muted">— none in this local demo</div>'
    +'<div class="db-node db-ind3">Functions</div><div class="db-node db-ind4 muted">— none in this local demo</div></div>';""",
    """    +'<div class="db-node db-ind2">portfolio</div>'
    +'<div class="db-node db-ind3">Schemas</div>'
    +'<div class="db-node db-ind4">public</div>'
    +'<div class="db-node db-ind5">Tables</div>'
    +Object.entries(T).map(([t,def])=>'<button class="db-tbl" data-dbt="'+t+'" title="SELECT * FROM '+t+'">'+esc(t)+'<span class="db-count">'+def.rows.length+'</span></button>'+def.cols.map(c=>'<button class="db-col" data-dbc="'+t+'.'+c+'" title="Insert column '+c+'">'+esc(c)+'</button>').join('')).join('')
    +'<div class="db-node db-ind5">Views</div><div class="db-node db-ind6 muted">— none in this local demo</div>'
    +'<div class="db-node db-ind5">Functions</div><div class="db-node db-ind6 muted">— none in this local demo</div>'
    +'<div class="db-node db-ind5">Relational Views</div><div class="db-node db-ind6 muted">— none in this local demo</div></div>';""",
    'dbTreeHTML structure')

# --- dbPlanSVG: the little query-plan tree (inserted before dbTreeHTML) ---
rep(
    """/* Repair 46 revised: the connections tree — one honest local node
   (ciago_local, in-memory); Views / Functions have none in this demo. */""",
    """/* Repair 47: the little query-plan tree diagram (top-right in the
   reference) - a small inline SVG built from the REAL parsed query: root =
   SELECT, child = FROM <real table>, child = WHERE <real condition> if
   present, child = LIMIT if present. Real labels only, no fictional node
   names. */
function dbPlanSVG(info){
  if(!info||!info.ok) return '';
  const kids=['FROM '+info.table];
  if(info.where&&info.where!=='—') kids.push('WHERE '+info.where);
  if(info.limit&&info.limit!=='—') kids.push('LIMIT '+info.limit);
  const trunc=s=>s.length>32? s.slice(0,31)+'…' : s;
  const rows=['SELECT'].concat(kids.map(trunc));
  const W=230, rh=22, gap=12, top=6;
  const H=top+rows.length*rh+(rows.length-1)*gap+6;
  let out='<svg class="db-plan-svg" viewBox="0 0 '+W+' '+H+'" width="100%" role="img" aria-label="Query plan tree">';
  rows.forEach((label,i)=>{
    const y=top+i*(rh+gap), w=Math.min(210, label.length*6.2+18), x=(W-w)/2;
    if(i>0){ const py=top+(i-1)*(rh+gap)+rh; out+='<line x1="115" y1="'+py+'" x2="115" y2="'+y+'" stroke="rgba(34,211,238,.55)" stroke-width="1.2"/>'; }
    out+='<rect x="'+x.toFixed(1)+'" y="'+y+'" width="'+w.toFixed(1)+'" height="'+rh+'" rx="6" fill="rgba(34,211,238,'+(i===0?'.18':'.12')+')" stroke="#22d3ee"/>';
    out+='<text x="115" y="'+(y+15)+'" text-anchor="middle" font-size="11"'+(i===0?' font-weight="700"':'')+' fill="#e5e7eb">'+esc(label)+'</text>';
  });
  return out+'</svg>';
}
/* Repair 46 revised: the connections tree — one honest local node
   (ciago_local, in-memory); Views / Functions have none in this demo. */""",
    'dbPlanSVG helper')

# --- renderPlan: the graph goes above the plan table ---
rep(
    """    el.innerHTML='<h3>Query Plan &amp; Stats</h3><table><tbody>'""",
    """    el.innerHTML='<h3>Query Plan &amp; Stats</h3>'+dbPlanSVG(info)+'<table><tbody>'""",
    'renderPlan graph')

# --- sidebar HTML: search first (no "Schema" heading), footer with icons + pill ---
rep(
    """  b.innerHTML='<div class="db-wrap" data-mtab="editor"><aside class="db-side"><h3>Schema</h3>'
    +'<input class="db-tree-search" placeholder="Search schemas, tables, queries...">'
    +'<div id="db-schema" class="db-tree-body">'+dbTreeHTML()+'</div>'
    +'<h3>History</h3><div id="db-hist" class="db-hist-list"></div></aside>'""",
    """  b.innerHTML='<div class="db-wrap" data-mtab="editor"><aside class="db-side">'
    +'<input class="db-tree-search" placeholder="Search schemas, tables, queries...">'
    +'<div id="db-schema" class="db-tree-body">'+dbTreeHTML()+'</div>'
    +'<h3>History</h3><div id="db-hist" class="db-hist-list"></div>'
    +'<div class="db-side-foot"><div class="db-side-icons"><button class="db-side-ico" data-db-side="sync" title="Sync Schema" aria-label="Sync Schema">'+icon('refresh')+'</button><button class="db-side-ico" data-db-side="new" title="New query" aria-label="New query">'+icon('file')+'</button><button class="db-side-ico" data-db-side="csv" title="Export CSV" aria-label="Export CSV">'+icon('grid')+'</button></div><div class="db-pill">In-memory · Real portfolio data</div></div></aside>'""",
    'sidebar HTML')

# --- sidebar icon buttons: Sync Schema / New query / Export CSV (real actions) ---
rep(
    """  b.querySelector('#db-csv').onclick=()=>{ if(!lastRes||!lastRes.rows.length){ toast('No rows to export — run a query first.'); return; } dbDownloadCSV(lastRes); toast('Exported '+lastRes.rows.length+' row(s) as dbstudio-result.csv.'); };""",
    """  b.querySelector('#db-csv').onclick=()=>{ if(!lastRes||!lastRes.rows.length){ toast('No rows to export — run a query first.'); return; } dbDownloadCSV(lastRes); toast('Exported '+lastRes.rows.length+' row(s) as dbstudio-result.csv.'); };
  b.querySelectorAll('[data-db-side]').forEach(x=>x.onclick=()=>{
    const a=x.dataset.dbSide;
    if(a==='sync'){ b.querySelectorAll('.db-tree-body').forEach(el=>{ el.innerHTML=dbTreeHTML(); }); toast('Schema synced from the in-memory tables.'); }
    else if(a==='new'){ qBox.value=''; syncEditor(); qBox.focus(); }
    else if(a==='csv'){ if(!lastRes||!lastRes.rows.length){ toast('No rows to export — run a query first.'); return; } dbDownloadCSV(lastRes); toast('Exported '+lastRes.rows.length+' row(s) as dbstudio-result.csv.'); }
  });""",
    'sidebar button wiring')

assert js != orig, 'no change made'
open(P_JS, 'w', encoding='utf-8').write(js)
print('Repair 47 part 3 (DB Studio sidebar + plan graph) applied to js/app.js')
