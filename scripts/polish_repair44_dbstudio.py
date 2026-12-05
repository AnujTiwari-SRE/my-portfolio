#!/usr/bin/env python3
"""Repair 44, part 2: DB Studio UI polish (visible items only, real data kept).
- Results table gets class db-res: zebra striping, row hover, sticky header,
  monospace slug cells, url values as links that open in the Ciago Browser
  app (dbOpenUrlInBrowser -> openBrowser + browserNav, no new tab).
- Schema sidebar: a row-count badge next to each table name (real in-memory
  counts from dbTables).
- Status line becomes a styled pill (.db-status) instead of a plain <p>.
- Example chips move into a flex container (.db-examples) that wraps cleanly.
- Query textarea gets a cyan focus border (.db-q, #22d3ee).
CSS is scoped to .db-* selectors; no backdrop-filter, no animation.
"""
P_JS = '/home/hatch/workspace/ciago-os-portfolio/js/app.js'
P_CSS = '/home/hatch/workspace/ciago-os-portfolio/css/styles.css'
js = open(P_JS, encoding='utf-8').read()
css = open(P_CSS, encoding='utf-8').read()
orig_js, orig_css = js, css

# ---- 1. Helper: open a result URL inside the Ciago Browser app ----
old = "function openDBStudio(){"
new = """/* Repair 44: open a DB Studio result URL inside the Ciago Browser app (same
   OS, no new tab) — openBrowser() opens/focuses the app, browserNav() then
   navigates its active tab to the URL. */
function dbOpenUrlInBrowser(url){
  openBrowser();
  const w=windows['browser'];
  if(w) browserNav(w, url);
}
function openDBStudio(){"""
assert old in js, 'openDBStudio anchor not found'
js = js.replace(old, new, 1)

# ---- 2. Schema sidebar: row-count badge next to each table name ----
old = """    +Object.entries(T).map(([t,def])=>'<button class="db-tbl" data-dbt="'+t+'" title="SELECT * FROM '+t+'">'+esc(t)+'</button>'+def.cols.map(c=>'<button class="db-col" data-dbc="'+t+'.'+c+'" title="Insert column '+c+'">'+esc(c)+'</button>').join('')).join('')"""
new = """    +Object.entries(T).map(([t,def])=>'<button class="db-tbl" data-dbt="'+t+'" title="SELECT * FROM '+t+'">'+esc(t)+'<span class="db-count">'+def.rows.length+'</span></button>'+def.cols.map(c=>'<button class="db-col" data-dbc="'+t+'.'+c+'" title="Insert column '+c+'">'+esc(c)+'</button>').join('')).join('')"""
assert old in js, 'schema sidebar anchor not found'
js = js.replace(old, new, 1)

# ---- 3. Query textarea gets the db-q class (cyan focus border) ----
old = """'<label>Query</label><textarea id="db-q" rows="3" style="width:100%">SELECT * FROM projects LIMIT 5</textarea>'"""
new = """'<label>Query</label><textarea id="db-q" class="db-q" rows="3" style="width:100%">SELECT * FROM projects LIMIT 5</textarea>'"""
assert old in js, 'query textarea anchor not found'
js = js.replace(old, new, 1)

# ---- 4. Example chips move into a flex container that wraps cleanly ----
old = r"""    +'<p class="muted">Examples: '
    +['SELECT * FROM projects LIMIT 5','SELECT slug, stack FROM projects WHERE stack LIKE \'%Go%\'','SELECT * FROM experience','SELECT name FROM skills WHERE category = \'Backend\' LIMIT 10'].map(q=>'<button class="btn small ghost" data-dbq="'+esc(q)+'">'+esc(q)+'</button>').join(' ')+'</p>'"""
new = r"""    +'<div class="db-examples"><span class="muted">Examples:</span> '
    +['SELECT * FROM projects LIMIT 5','SELECT slug, stack FROM projects WHERE stack LIKE \'%Go%\'','SELECT * FROM experience','SELECT name FROM skills WHERE category = \'Backend\' LIMIT 10'].map(q=>'<button class="btn small ghost" data-dbq="'+esc(q)+'">'+esc(q)+'</button>').join(' ')+'</div>'"""
assert old in js, 'examples paragraph anchor not found'
js = js.replace(old, new, 1)

# ---- 5. Results: styled .db-res table, link url cells, monospace slugs,
#         styled status pill, and the link click handler ----
old = """    out.innerHTML='<p><b>'+r.rows.length+' row(s)</b> · '+ms.toFixed(2)+' ms</p><table><thead><tr>'+r.cols.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+r.rows.map(row=>'<tr>'+r.cols.map(c=>'<td>'+esc(String(row[c]==null?'':row[c]))+'</td>').join('')+'</tr>').join('')+'</tbody></table>';"""
new = r"""    /* Repair 44: url cells are links that open in the Ciago Browser app;
       slug cells are monospace; the table is a styled .db-res. */
    const cell=(c,v)=>{ const s=String(v==null?'':v); if(c==='url' && /^https?:\/\//.test(s)) return '<td><a class="db-link" href="'+esc(s)+'" data-dblink="'+esc(s)+'" title="Open in Ciago Browser">'+esc(s)+'</a></td>'; if(c==='slug') return '<td class="db-slug">'+esc(s)+'</td>'; return '<td>'+esc(s)+'</td>'; };
    out.innerHTML='<div class="db-status"><b>'+r.rows.length+' row(s)</b> · '+ms.toFixed(2)+' ms</div><table class="db-res"><thead><tr>'+r.cols.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+r.rows.map(row=>'<tr>'+r.cols.map(c=>cell(c,row[c])).join('')+'</tr>').join('')+'</tbody></table>';
    out.querySelectorAll('[data-dblink]').forEach(x=>x.onclick=(e)=>{ e.preventDefault(); dbOpenUrlInBrowser(x.dataset.dblink); });"""
assert old in js, 'results render anchor not found'
js = js.replace(old, new, 1)

# ---- 6. CSS: scoped to .db-*, no backdrop-filter, no animation ----
add = """
/* ---------- Repair 44 — DB Studio polish (scoped to .db-*, no blur, no animation) ---------- */
.db-tbl{display:flex;align-items:center;gap:6px}
.db-count{margin-left:auto;font-size:11px;font-weight:400;color:var(--muted);background:rgba(255,255,255,.07);border:1px solid var(--border);border-radius:999px;padding:1px 8px;flex-shrink:0}
.db-q:focus{border-color:#22d3ee;outline:none;box-shadow:0 0 0 1px #22d3ee}
.db-examples{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:10px 0}
.db-status{display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,.06);border:1px solid var(--border);border-radius:999px;padding:4px 12px;font-size:12px;margin:10px 0 4px}
.db-res{width:100%;border-collapse:collapse;margin-top:6px;font-size:13px}
.db-res th{position:sticky;top:0;background:var(--panel);text-align:left;padding:8px 10px;border-bottom:1px solid var(--border);z-index:1}
.db-res td{padding:7px 10px;border-bottom:1px solid rgba(255,255,255,.06);vertical-align:top}
.db-res tbody tr:nth-child(even){background:rgba(255,255,255,.03)}
.db-res tbody tr:hover{background:rgba(34,211,238,.08)}
.db-res td.db-slug{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px}
.db-res a.db-link{color:#22d3ee;text-decoration:none;word-break:break-all}
.db-res a.db-link:hover{text-decoration:underline}
"""
assert '.db-res{' not in css, 'Repair 44 CSS already applied'
css = css.rstrip('\n') + '\n' + add

assert js != orig_js and css != orig_css
open(P_JS, 'w', encoding='utf-8').write(js)
open(P_CSS, 'w', encoding='utf-8').write(css)
print('Repair 44 DB Studio patch applied')
