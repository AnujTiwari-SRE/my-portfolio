#!/usr/bin/env python3
"""Repair 49 (3/5): give every DB Studio tree row its icon (js/app.js).

The reference image shows an icon on every tree row; the live rows were
just text + chevrons. dbTreeHTML is shared by the desktop sidebar, the
tablet "Tables & Views" panel and the Schema Config panel, so one change
covers all three. Columns keep plain text (no icon in the image) and the
green dot on the connection stays. Icons use the .db-ic colour classes
(blue #60a5fa for tables, purple #b46bff for schemas) — see the CSS patch.
"""
import io

P = 'js/app.js'
s = io.open(P, encoding='utf-8').read()

old = """  const grp=(id, head, kids)=>'<div class="db-group'+(dbCollapsed[id]?' collapsed':'')+'" data-dbg="'+id+'"><div class="db-node db-parent">'+chev(id)+head+'</div><div class="db-children">'+kids+'</div></div>';
  const tables=Object.entries(T).map(([t,def])=>grp('tbl:'+t,
    '<button class="db-tbl" data-dbt="'+t+'" title="SELECT * FROM '+t+'">'+esc(t)+'<span class="db-count">'+def.rows.length+'</span></button>',
    def.cols.map(c=>'<button class="db-col" data-dbc="'+t+'.'+c+'" title="Insert column '+c+'">'+esc(c)+'</button>').join(''))).join('');"""
assert old in s, 'dbTreeHTML tables block not found'
new = """  const grp=(id, head, kids)=>'<div class="db-group'+(dbCollapsed[id]?' collapsed':'')+'" data-dbg="'+id+'"><div class="db-node db-parent">'+chev(id)+head+'</div><div class="db-children">'+kids+'</div></div>';
  /* Repair 49: every tree row carries the icon from the reference image —
     database for Databases / portfolio, purple branch for Schemas, purple
     grid for public, blue folder for Tables, blue table for each table,
     circle-plus for Views, blue Fx for Functions, copy for Relational
     Views. Columns keep plain text (no icon in the image); the green dot
     on the connection stays. */
  const ic=(n,cls)=>'<span class="db-ic'+(cls?' '+cls:'')+'">'+icon(n)+'</span>';
  const tables=Object.entries(T).map(([t,def])=>grp('tbl:'+t,
    '<button class="db-tbl" data-dbt="'+t+'" title="SELECT * FROM '+t+'">'+ic('dbtable','db-ic-blue')+esc(t)+'<span class="db-count">'+def.rows.length+'</span></button>',
    def.cols.map(c=>'<button class="db-col" data-dbc="'+t+'.'+c+'" title="Insert column '+c+'">'+esc(c)+'</button>').join(''))).join('');"""
s = s.replace(old, new, 1)

old = """        grp('dbs','Databases',
          grp('portfolio','portfolio',
            grp('schemas','Schemas',
              grp('public','public',
                grp('tables','Tables',tables)
                +grp('views','Views',none)
                +grp('funcs','Functions',none)
                +grp('relviews','Relational Views',none)"""
assert old in s, 'dbTreeHTML group heads not found'
new = """        grp('dbs',ic('database')+'Databases',
          grp('portfolio',ic('database')+'portfolio',
            grp('schemas',ic('branch','db-ic-purple')+'Schemas',
              grp('public',ic('grid','db-ic-purple')+'public',
                grp('tables',ic('folder')+'Tables',tables)
                +grp('views',ic('viewPlus')+'Views',none)
                +grp('funcs',ic('fx','db-ic-blue')+'Functions',none)
                +grp('relviews',ic('copy')+'Relational Views',none)"""
s = s.replace(old, new, 1)
io.open(P, 'w', encoding='utf-8').write(s)
print('js/app.js: dbTreeHTML rows now carry the reference icons')
