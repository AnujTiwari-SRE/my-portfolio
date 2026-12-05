#!/usr/bin/env python3
"""Repair 48 (4/7): DB Studio — nested collapsible tree + icon rail (js/app.js).
- dbTreeHTML: nested .db-group blocks; every parent has a chevron
  ([data-dbtoggle]) and collapses/expands; collapse state in dbCollapsed so a
  Sync Schema re-render keeps it. Table-name / column clicks unchanged.
- openDBStudio aside: left icon rail (database/search/terminal/branch on top;
  info/gear/branch at the bottom) + .db-side-main wrapper. Rail buttons reuse
  the existing data-db-mtab / data-db-side mechanisms.
- Delegated click: [data-dbtoggle] toggles + re-renders all tree bodies;
  [data-db-mtab] now syncs the rail 'on' state too; [data-db-rail] focuses
  the search or toasts the honest in-memory note.
- Tree search filter: reworked for nested groups (a table group shows when
  the table or any of its columns matches; filtering forces groups open)."""
import io

P = 'js/app.js'
s = io.open(P, encoding='utf-8').read()

# ---------- (a) nested collapsible tree ----------
start = s.index('function dbTreeHTML(){')
assert start >= 0, 'dbTreeHTML not found'
end = s.index('\n}\n', start) + 3
old = s[start:end]
assert 'db-ind5' in old and 'db-ind6' in old, 'unexpected dbTreeHTML body'
new = """/* Repair 48: the connections tree is nested groups — every list that has
   a sub-list gets a chevron and collapses/expands (default expanded). The
   collapse state lives in dbCollapsed so a Sync Schema re-render keeps it. */
const dbCollapsed={};
function dbTreeHTML(){
  const T=dbTables();
  const chev=(id)=>'<button class="db-chev" data-dbtoggle="'+id+'" aria-label="Collapse or expand" aria-expanded="'+(dbCollapsed[id]?'false':'true')+'"><svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5 5 6.5 8 3.5" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';
  const grp=(id, head, kids)=>'<div class="db-group'+(dbCollapsed[id]?' collapsed':'')+'" data-dbg="'+id+'"><div class="db-node db-parent">'+chev(id)+head+'</div><div class="db-children">'+kids+'</div></div>';
  const tables=Object.entries(T).map(([t,def])=>grp('tbl:'+t,
    '<button class="db-tbl" data-dbt="'+t+'" title="SELECT * FROM '+t+'">'+esc(t)+'<span class="db-count">'+def.rows.length+'</span></button>',
    def.cols.map(c=>'<button class="db-col" data-dbc="'+t+'.'+c+'" title="Insert column '+c+'">'+esc(c)+'</button>').join(''))).join('');
  const none='<div class="db-node muted">— none in this local demo</div>';
  return '<div class="db-tree">'
    +grp('conn','<span class="db-conn">Connections</span>',
      grp('local','<span class="db-dot"></span> ciago_local (in-memory)',
        grp('dbs','Databases',
          grp('portfolio','portfolio',
            grp('schemas','Schemas',
              grp('public','public',
                grp('tables','Tables',tables)
                +grp('views','Views',none)
                +grp('funcs','Functions',none)
                +grp('relviews','Relational Views',none)
              )
            )
          )
        )
      )
    )
    +'</div>';
}
"""
s = s[:start] + new + s[end:]

# The old comment above dbTreeHTML mentions the flat tree — refresh it.
old = """/* Repair 46 revised: the connections tree — one honest local node
   (ciago_local, in-memory); Views / Functions have none in this demo. */"""
assert old in s, 'dbTreeHTML comment not found'
new = """/* Repair 46 revised: the connections tree — one honest local node
   (ciago_local, in-memory); Views / Functions have none in this demo.
   Repair 48: nested groups with collapse chevrons (see dbCollapsed). */"""
s = s.replace(old, new, 1)
print('js: nested collapsible dbTreeHTML')

# ---------- (b) aside: icon rail + .db-side-main ----------
old = """  b.innerHTML='<div class="db-wrap" data-mtab="editor"><aside class="db-side">'"""
assert old in s, 'db aside open not found'
new = """  b.innerHTML='<div class="db-wrap" data-mtab="editor"><aside class="db-side">'
    +'<nav class="db-rail" aria-label="DB Studio sections">'
    +'<button class="db-rail-ico on" data-db-mtab="editor" title="Query Editor" aria-label="Query Editor">'+icon('database')+'</button>'
    +'<button class="db-rail-ico" data-db-rail="search" title="Search schemas, tables, queries" aria-label="Search">'+icon('search')+'</button>'
    +'<button class="db-rail-ico" data-db-mtab="logs" title="Console Logs" aria-label="Console Logs">'+icon('terminal')+'</button>'
    +'<button class="db-rail-ico" data-db-mtab="schema" title="Schema Config" aria-label="Schema Config">'+icon('branch')+'</button>'
    +'<span class="db-rail-sp"></span>'
    +'<button class="db-rail-ico" data-db-rail="info" title="About this demo" aria-label="About this demo">'+icon('info')+'</button>'
    +'<button class="db-rail-ico" data-db-side="sync" title="Sync Schema" aria-label="Sync Schema">'+icon('gear')+'</button>'
    +'<button class="db-rail-ico" data-db-mtab="tree" title="Tables &amp; Views" aria-label="Tables and Views">'+icon('branch')+'</button>'
    +'</nav><div class="db-side-main">'"""
s = s.replace(old, new, 1)

old = "In-memory · Real portfolio data</div></div></aside>'"
assert old in s, 'db aside close not found'
new = "In-memory · Real portfolio data</div></div></div></aside>'"
s = s.replace(old, new, 1)
print('js: icon rail + db-side-main in the aside')

# ---------- (c) delegated clicks: toggle, rail, mtab sync ----------
old = """    const mt=e.target.closest('[data-db-mtab]');
    if(mt){ wrap.dataset.mtab=mt.dataset.dbMtab; b.querySelectorAll('.db-mtab').forEach(x=>x.classList.toggle('on', x===mt)); return; }"""
assert old in s, 'mtab branch not found'
new = """    const mt=e.target.closest('[data-db-mtab]');
    if(mt){ wrap.dataset.mtab=mt.dataset.dbMtab; b.querySelectorAll('.db-mtab').forEach(x=>x.classList.toggle('on', x.dataset.dbMtab===mt.dataset.dbMtab)); b.querySelectorAll('.db-rail-ico[data-db-mtab]').forEach(x=>x.classList.toggle('on', x.dataset.dbMtab===mt.dataset.dbMtab)); return; }
    const xr=e.target.closest('[data-db-rail]');
    if(xr){ const a=xr.dataset.dbRail; if(a==='search'){ const inp=b.querySelector('.db-side .db-tree-search'); if(inp) inp.focus(); } else if(a==='info'){ toast('DB Studio is an in-memory demo — projects, experience and skills are queried locally in your browser.'); } return; }
    const xg=e.target.closest('[data-dbtoggle]');
    if(xg){ const id=xg.dataset.dbtoggle; dbCollapsed[id]=!dbCollapsed[id]; b.querySelectorAll('.db-tree-body').forEach(el=>{ el.innerHTML=dbTreeHTML(); }); return; }"""
s = s.replace(old, new, 1)
print('js: toggle + rail + mtab-sync handlers')

# ---------- (d) tree search filter, reworked for nested groups ----------
old = """  b._dbInput=(e)=>{
    if(!e.target.matches('.db-tree-search')) return;
    const q=e.target.value.toLowerCase();
    b.querySelectorAll('.db-tbl,.db-col').forEach(el=>{ el.style.display=(!q||el.textContent.toLowerCase().includes(q))?'':'none'; });
  };"""
assert old in s, 'db input filter not found'
new = """  b._dbInput=(e)=>{
    if(!e.target.matches('.db-tree-search')) return;
    const q=e.target.value.toLowerCase();
    /* Repair 48: nested groups — a table group shows when the table or any
       of its columns matches; while filtering, collapsed groups are forced
       open (CSS .db-filtering) so matches stay visible. */
    b.querySelectorAll('.db-tree').forEach(tree=>{
      tree.classList.toggle('db-filtering', !!q);
      tree.querySelectorAll('.db-group[data-dbg^="tbl:"]').forEach(g=>{
        const tbl=g.querySelector('.db-tbl');
        const cols=Array.prototype.slice.call(g.querySelectorAll('.db-col'));
        let anyCol=false;
        cols.forEach(c=>{ const m=!q||c.textContent.toLowerCase().includes(q); c.style.display=m?'':'none'; if(m) anyCol=true; });
        const tblMatch=!q||(tbl&&tbl.textContent.toLowerCase().includes(q));
        g.style.display=(tblMatch||anyCol)?'':'none';
        if(tbl) tbl.style.display='';
      });
    });
  };"""
s = s.replace(old, new, 1)
print('js: filter reworked for nested groups')

io.open(P, 'w', encoding='utf-8').write(s)
print('dbstudio js done')
