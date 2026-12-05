#!/usr/bin/env python3
"""Repair 49 (1/5): fix the column-click insert in dbInsertColumn (js/app.js).

Root cause (user's screenshot): the old star case only matched when the
query ENDED after the table name, so "SELECT * FROM projects LIMIT 5" fell
through to the raw cursor insert and glued the column onto "LIMIT 5"
("LIMIT 5namecategoryperiodrolecompany").

Fix:
- The star case now keeps any trailing clause (WHERE / LIMIT / ;) after the
  table name, so the first column click replaces the * and keeps the rest.
- The plain-list case is unchanged (appends ", col" before FROM).
- The fallback now inserts at the cursor with a space separator when the
  preceding character is not whitespace, a comma or "(", and a space after
  when the following character is a word character — words can never glue.
"""
import io

P = 'js/app.js'
s = io.open(P, encoding='utf-8').read()

old = """function dbInsertColumn(box, table, col){
  const q=box.value;
  const m=q.match(/^select\\s+\\*\\s+from\\s+([a-z_]+)\\s*;?\\s*$/i);
  if(m && m[1].toLowerCase()===table){ box.value='SELECT '+col+' FROM '+table; box.focus(); return; }
  const m2=q.match(/^select\\s+(.+?)\\s+from\\s+([a-z_]+)([\\s\\S]*)$/i);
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
}"""
assert old in s, 'dbInsertColumn not found in current form'
new = """function dbInsertColumn(box, table, col){
  const q=box.value;
  /* Repair 49: the old star case only matched when the query ENDED after
     the table name, so "SELECT * FROM projects LIMIT 5" fell through to the
     raw cursor insert and glued the column onto "LIMIT 5". The star case
     now keeps any trailing clause (WHERE / LIMIT / ;) after the table. */
  const m=q.match(/^select\\s+\\*\\s+from\\s+([a-z_]+)([\\s\\S]*)$/i);
  if(m && m[1].toLowerCase()===table){ box.value='SELECT '+col+' FROM '+table+(m[2]||''); box.focus(); return; }
  const m2=q.match(/^select\\s+(.+?)\\s+from\\s+([a-z_]+)([\\s\\S]*)$/i);
  if(m2 && m2[2].toLowerCase()===table){
    const list=m2[1].split(',').map(s=>s.trim().toLowerCase());
    if(list.length && list.every(s=>/^[a-z_]+$/.test(s))){
      if(list.includes(col.toLowerCase())){ box.focus(); return; }
      box.value='SELECT '+m2[1].trim()+', '+col+' FROM '+table+(m2[3]||'');
      box.focus(); return;
    }
  }
  /* Repair 49 fallback: insert at the cursor with a space separator when
     the preceding character is not whitespace, a comma or "(", and a space
     after when the following character is a word character — words can
     never glue together, at the end of the query or in the middle. */
  const s=box.selectionStart||0, e=box.selectionEnd||0;
  const before=q.slice(0,s), after=q.slice(e);
  const sepB=(s>0 && !/[\\s,(]/.test(before[s-1])) ? ' ' : '';
  const sepA=(after && /[A-Za-z0-9_]/.test(after[0])) ? ' ' : '';
  box.value=before+sepB+col+sepA+after;
  box.focus();
  try{ box.setSelectionRange(s+sepB.length+col.length+sepA.length, s+sepB.length+col.length+sepA.length); }catch(err){}
}"""
s = s.replace(old, new, 1)
io.open(P, 'w', encoding='utf-8').write(s)
print('js/app.js: dbInsertColumn fixed (star keeps trailing clause, fallback never glues)')
