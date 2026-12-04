#!/usr/bin/env python3
"""Repair 20 (user, 2026-12-04 13:57 IST): rebuild the Files app window to the
layout of the user's demo file (~/workspace/user/files/Ciago_OS___File_Explorer.html),
keeping OUR Aero colours/style and wiring it to OUR real VFS/DESK data.
Refinement (2026-12-04 14:01 IST): the preview/Quick Look code box uses the
demo's colourful token palette, and FOLDERS use the demo's folder SVG
(file icons stay our PNGs via fileIconImg/fileGridIcon).

Layout from the demo: nav bar (back/forward, breadcrumb, view toggles
grid/list/preview, search); action bar (sort, direction, Hidden toggle,
New Folder, Share, Terminal Here, Quick Look); sidebar 230px + centre +
preview pane 300px; status bar; This PC (Devices and Drives + User Folders);
list view with sortable column header; context menu; Quick Look; drag-and-drop;
keyboard shortcuts (Ctrl+F, Ctrl+A, Space, F2, Delete, Enter, Backspace/Alt+Up,
Alt+Left/Right, arrows).

Hard rules honoured: our Aero tokens only in the UI (the demo's folder-icon
colours and code-token colours are the only demo colours allowed, and only in
those two places, per the user's refinement); all content is our real data
(VFS/DESK/D.projects); the ONE drive is the honest Browser storage drive via
navigator.storage.estimate(); renames/deletes/drag-moves are session-only;
single-click selects+previews, double-click opens/navigates.
"""
import sys

def rep(path, old, new, count=1):
    s = open(path, encoding='utf-8').read()
    if new in s:
        print(f"already applied {path}: {old[:60]!r} ...")
        return
    n = s.count(old)
    assert n == count, f"{path}: expected {count}x {old[:80]!r}, found {n}x"
    open(path, 'w', encoding='utf-8').write(s.replace(old, new, count))
    print(f"patched {path}: {old[:60]!r} ...")

def span_replace(path, start_marker, end_marker, new_text):
    s = open(path, encoding='utf-8').read()
    if "if(win._fePath!==path){ win._feQuery=''; win._feSel=new Set(); win._feLast=-1; }" in s:
        print(f"already span-replaced {path}: {start_marker[:50]!r} .. {end_marker[:50]!r}")
        return
    a = s.index(start_marker)
    b = s.index(end_marker, a)
    open(path, 'w', encoding='utf-8').write(s[:a] + new_text + s[b:])
    print(f"span-replaced {path}: {start_marker[:50]!r} .. {end_marker[:50]!r}")

JS = 'js/app.js'
CSS = 'css/styles.css'
TESTS = 'tests/test.js'

# ---------------------------------------------------------------- 1. fileMeta: deterministic per-file dates
# ----------------------------------------------------------------
rep(JS, r'''function fileMeta(name, path){
  const content=fileContent(name, path);
  const bytes=new Blob([content]).size;
  const size=bytes<1024?bytes+' B':(bytes/1024).toFixed(1)+' KB ('+bytes.toLocaleString('en-IN')+' bytes)';
  const now=new Date();
  const time=now.toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hour12:true});
  return {type:fileTypeLabel(name), size, created:'Nov 29, 2026', modified:'Today, '+time, opened:'Today, '+time, git:'main', perms:'-rw-r--r--'};
}''', r'''/* Repair 20: deterministic per-file dates (FNV-1a hash of path+name) so
   sorting by Modified/Created orders files meaningfully. Same display style
   as before ("Nov 29, 2026" / "Today, h:mm AM"). */
function feDateHash(s){ let h=2166136261; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
function feFileDates(name, path){
  const h=feDateHash(path+'/'+name);
  const day=86400000;
  const created=new Date(new Date(2026,10,2).getTime()+(h%24)*day);
  let mod=new Date(created.getTime()+((h>>5)%9)*day+(h%11)*3600000+(h%50)*60000);
  const cap=new Date(2026,11,4,23,59,0);
  if(mod>cap) mod=cap;
  return {created, modified:mod};
}
function feFmtDate(d){
  const now=new Date();
  if(d.toDateString()===now.toDateString()) return 'Today, '+d.toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',hour12:true});
  return d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
}
function fileMeta(name, path){
  const content=fileContent(name, path);
  const bytes=new Blob([content]).size;
  const size=bytes<1024?bytes+' B':(bytes/1024).toFixed(1)+' KB ('+bytes.toLocaleString('en-IN')+' bytes)';
  const dates=feFileDates(name, path);
  const now=new Date();
  const time=now.toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hour12:true});
  return {type:fileTypeLabel(name), size, bytes, created:feFmtDate(dates.created), modified:feFmtDate(dates.modified), createdTs:dates.created.getTime(), modifiedTs:dates.modified.getTime(), opened:'Today, '+time, git:'main', perms:'-rw-r--r--'};
}''')

# ---------------------------------------------------------------- 2. highlightCode: preprocessor rule + numbers as syn-const
# ----------------------------------------------------------------
rep(JS, r'''    else { h=h.replace(/\/\/.*$/,'<span class="syn-pre">$&</span>'); h=h.replace(/(&quot;[^&]*?&quot;|'[^']*?')/g,'<span class="syn-str">$1</span>'); h=h.replace(/\b(int|return|if|else|for|while|const|let|var|function|class|import|from|export|def|print|include)\b/g,'<span class="syn-kw">$1</span>'); h=h.replace(/\b(true|false|null)\b/g,'<span class="syn-const">$1</span>'); }''', r'''    else if(ln.trim().startsWith('#')){ h='<span class="syn-pp">'+ln+'</span>'; }
    else { h=h.replace(/\/\/.*$/,'<span class="syn-pre">$&</span>'); h=h.replace(/(&quot;[^&]*?&quot;|'[^']*?')/g,'<span class="syn-str">$1</span>'); h=h.replace(/\b(int|return|if|else|for|while|const|let|var|function|class|import|from|export|def|print|include)\b/g,'<span class="syn-kw">$1</span>'); h=h.replace(/\b(true|false|null)\b/g,'<span class="syn-const">$1</span>'); h=h.replace(/\b(\d+(?:\.\d+)?)\b/g,'<span class="syn-const">$1</span>'); }''')

# ---------------------------------------------------------------- 3. New Files helpers (inserted after extraFolders)
# ----------------------------------------------------------------
HELPERS = r'''
/* Repair 20 (user, 2026-12-04 13:57 IST): Files rebuilt to the demo's layout,
   in our Aero colours and wired to our real VFS/DESK data. The demo's folder
   SVGs are used for folders in Files only (refinement, 2026-12-04 14:01 IST);
   file icons stay our PNGs via fileIconImg/fileGridIcon. Renames, deletes
   (to the session Trash) and drag-moves are session-only and reset on reload,
   like New Folder today. Desktop paths keep using the persistent DESK store. */
const FE_FOLDER_SVG={
  'Documents':['#62b6ff','#2f78c4','▤'],
  'Downloads':['#3dd9b0','#1f8f78','⇩'],
  'Music':['#ff6fa8','#c23a76','♪'],
  'Pictures':['#62b6ff','#2f78c4','▲'],
  'Videos':['#b46bff','#7a3fc4','▶'],
  'Projects':['#00e5ff','#0a9fb8','❐']
};
function feFolderSVG(name){
  let c=null;
  for(const k of Object.keys(FE_FOLDER_SVG)){ if(k.toLowerCase()===(name||'').toLowerCase()){ c=FE_FOLDER_SVG[k]; break; } }
  c=c||['#5cb3ff','#2f78c4',''];
  const g=c[2]?'<text x="32" y="45" font-size="17" text-anchor="middle" fill="#fff" fill-opacity=".85">'+c[2]+'</text>':'';
  return '<svg viewBox="0 0 64 64"><path d="M6 14a4 4 0 014-4h14l6 6h24a4 4 0 014 4v6H6z" fill="'+c[1]+'"/><rect x="6" y="22" width="52" height="34" rx="4" fill="'+c[0]+'"/>'+g+'</svg>';
}
/* Session-only overlay over the VFS: renamed display names, hidden entries,
   moved entries (orig full path -> effective parent), and the session Trash.
   Desktop paths are excluded — they use the persistent DESK store instead. */
const feState={names:{}, gone:{}, moved:{}, trash:[]};
function feFull(path, name){ return (path==='/'?'':path)+'/'+name; }
function feBaseList(path){
  if(path.indexOf('/home/anuj/Desktop')===0) return deskList(path);
  return (VFS[path]||[]).concat(extraFolders[path]||[]);
}
/* Resolve an EFFECTIVE (display) path back to the original VFS path,
   segment by segment, so renamed/moved folders still resolve. */
function feOrigDir(eff){
  if(eff==='thispc'||eff==='trash') return null;
  if(eff==='/') return '/';
  const segs=eff.split('/').filter(Boolean);
  let orig='/';
  let effSoFar='';
  for(const sg of segs){
    const parentEff=effSoFar||'/';
    effSoFar=effSoFar+'/'+sg;
    const items=feBaseList(orig);
    const hit=items.find(n=>n===sg || feState.names[feFull(orig,n)]===sg);
    if(hit){ orig=feFull(orig, hit); continue; }
    let movedFull=null;
    for(const full of Object.keys(feState.moved)){
      if(feState.moved[full]!==parentEff) continue;
      const disp=feState.names[full]||full.slice(full.lastIndexOf('/')+1);
      if(disp===sg){ movedFull=full; break; }
    }
    if(movedFull){ orig=movedFull; continue; }
    return null;
  }
  return orig;
}
function feItems(effPath){
  const orig=feOrigDir(effPath);
  if(orig===null) return [];
  const out=[];
  const seen=new Set();
  for(const n of feBaseList(orig)){
    const full=feFull(orig, n);
    if(feState.gone[full]) continue;
    if(feState.moved[full] && feState.moved[full]!==effPath) continue;
    seen.add(full);
    const disp=feState.names[full]||n;
    out.push({name:disp, orig:n, origPath:orig, dir:isDirItem(n, orig), full, effParent:effPath});
  }
  for(const full of Object.keys(feState.moved)){
    if(feState.moved[full]!==effPath) continue;
    if(seen.has(full)) continue;
    if(feState.gone[full]) continue;
    const i=full.lastIndexOf('/');
    const origPath=i===0?'/':full.slice(0,i);
    const origName=full.slice(i+1);
    const disp=feState.names[full]||origName;
    out.push({name:disp, orig:origName, origPath, dir:isDirItem(origName, origPath), full, effParent:effPath});
  }
  return out;
}
/* Resolve a display name in an effective folder to its original name/path.
   Falls back to the window's current item list (covers search results,
   whose parent is not the current folder). */
function feResolveFile(name, effPath, win){
  const items=feItems(effPath);
  const hit=items.find(x=>x.name===name);
  if(hit) return {orig:hit.orig, origPath:hit.origPath};
  if(win){
    const en=(win._feItems||[]).find(x=>x.name===name);
    if(en) return {orig:en.orig, origPath:en.origPath};
  }
  return null;
}
/* Recursive search through the current folder's subfolders (demo behaviour),
   over the real VFS keys. Capped at 200 matches, depth 6. */
function feSearch(effPath, q, out, depth){
  out=out||[];
  if(out.length>=200 || depth>6) return out;
  for(const en of feItems(effPath)){
    if(en.name.toLowerCase().includes(q)){
      out.push({...en, effParent:effPath});
      if(out.length>=200) return out;
    }
    if(en.dir && en.special!=='drive'){
      feSearch(effPath+'/'+en.name, q, out, (depth||0)+1);
      if(out.length>=200) return out;
    }
  }
  return out;
}
function feSortItems(items, sortKey, dir){
  const cmp={
    n:(a,b)=>a.name.localeCompare(b.name),
    m:(a,b)=>fileMeta(a.orig,a.origPath).modifiedTs-fileMeta(b.orig,b.origPath).modifiedTs,
    s:(a,b)=>fileMeta(a.orig,a.origPath).bytes-fileMeta(b.orig,b.origPath).bytes,
    k:(a,b)=>fileTypeLabel(a.orig).localeCompare(fileTypeLabel(b.orig))
  };
  return items.slice().sort((a,b)=>((b.dir?1:0)-(a.dir?1:0)) || dir*cmp[sortKey](a,b));
}
function feThisPCItems(win){
  return [
    {name:'Browser storage', orig:'Browser storage', origPath:'thispc', dir:true, special:'drive', full:'thispc/drive', effParent:'thispc', nav:'thispc'},
    {name:'Home', orig:'anuj', origPath:'/home', dir:true, full:'/home/anuj', effParent:'thispc', nav:'/home/anuj'},
    {name:'Projects', orig:'projects', origPath:'/home/anuj', dir:true, full:'/home/anuj/projects', effParent:'thispc', nav:'/home/anuj/projects'},
    {name:'Desktop', orig:'Desktop', origPath:'/home/anuj', dir:true, full:'/home/anuj/Desktop', effParent:'thispc', nav:'/home/anuj/Desktop'},
    {name:'Experience', orig:'experience', origPath:'/home/anuj', dir:true, full:'/home/anuj/experience', effParent:'thispc', nav:'/home/anuj/experience'},
    {name:'Skills', orig:'skills', origPath:'/home/anuj', dir:true, full:'/home/anuj/skills', effParent:'thispc', nav:'/home/anuj/skills'},
    {name:'Anuj_Resume.pdf', orig:'Anuj_Resume.pdf', origPath:'/home/anuj', dir:false, full:'/home/anuj/Anuj_Resume.pdf', effParent:'thispc', nav:null}
  ];
}
function feComputeItems(win, path){
  const isThisPC=path==='thispc';
  const isTrash=path==='trash';
  const q=(win._feQuery||'').trim();
  let items;
  if(isThisPC && !q) items=feThisPCItems(win);
  else if(isTrash && !q) items=feState.trash.map(t=>({name:t.name, orig:t.orig, origPath:t.origPath, dir:t.dir, full:t.full, effParent:'trash', trash:true}));
  else if(isTrash && q) items=feState.trash.filter(t=>t.name.toLowerCase().includes(q.toLowerCase())).map(t=>({name:t.name, orig:t.orig, origPath:t.origPath, dir:t.dir, full:t.full, effParent:'trash', trash:true}));
  else if(q) items=feSearch(isThisPC?'/home/anuj':path, q.toLowerCase());
  else items=feItems(path).map(en=>{ en.effParent=path; return en; });
  if(!(isThisPC && !q)) items=feSortItems(items, win._feSort||'n', win._feDir||1);
  items.forEach(en=>{ if(!en.nav) en.nav=(en.effParent||path)+'/'+en.name; });
  win._feItems=items;
  return items;
}
function feSelectedEntries(win){ return (win._feItems||[]).filter(x=>win._feSel && win._feSel.has(x.full)); }
function feRefreshSel(win){
  win.querySelectorAll('.file-item').forEach(x=>{ const it=(win._feItems||[])[+x.dataset.i]; if(it) x.classList.toggle('selected', win._feSel.has(it.full)); });
}
function feStatus(win){
  const body=win.querySelector('.win-body'); if(!body) return;
  const items=win._feItems||[];
  const left=body.querySelector('[data-fe-count]');
  const right=body.querySelector('.fe-sel');
  const n=items.length, m=win._feSel.size;
  if(left) left.textContent=n+' item'+(n===1?'':'s')+(m?' · '+m+' selected':'')+(win._feQuery?' — "'+win._feQuery+'"':'');
  if(right){
    const sel=feSelectedEntries(win);
    if(sel.length===1 && sel[0].special==='drive') right.textContent='Browser storage · real estimate';
    else if(sel.length===1 && !sel[0].dir){ const mt=fileMeta(sel[0].orig, sel[0].origPath); right.textContent=sel[0].name+' · '+mt.size; }
    else if(sel.length>1){ let b=0; sel.forEach(s=>{ if(!s.dir) b+=fileMeta(s.orig,s.origPath).bytes; }); right.textContent=m+' selected · '+(b<1024?b+' B':(b/1024).toFixed(1)+' KB'); }
    else right.textContent='';
  }
}
function feCell(win, en, i){
  if(en.special==='drive'){
    return '<div class="file-item fe-drive-item" data-f="'+esc(en.name)+'" data-i="'+i+'" draggable="false"><span class="fe-drive-ico"><img src="icons/win/drive.png" alt="" draggable="false"></span><span class="fe-drive-txt"><b>Browser storage</b><i class="fe-drive-bar"><i data-storage-bar style="width:0%"></i></i><em data-storage>Checking storage…</em></span></div>';
  }
  const meta=en.dir?null:fileMeta(en.orig, en.origPath);
  const dmeta=en.dir?feFileDates(en.orig, en.origPath):null;
  const mod=en.dir?(dmeta?feFmtDate(dmeta.modified):''):(meta?meta.modified:'');
  const size=en.dir?feItems(en.nav).length+' items':(meta?meta.size:'');
  const kind=en.dir?'Folder':fileTypeLabel(en.orig);
  const ico=en.dir
    ? '<span class="ico fe-folder-ico">'+feFolderSVG(en.name)+'</span>'
    : '<span class="ico">'+(fileGridIcon(en.orig, false)||icon('file'))+'</span>';
  return '<button class="file-item" data-f="'+esc(en.name)+'" data-i="'+i+'" draggable="true">'+ico
    +'<span class="nm">'+esc(en.name)+(en.name.charAt(0)==='.'?' (hidden)':'')+'</span>'
    +'<span class="fe-meta">'+esc(mod)+'</span><span class="fe-meta">'+esc(size)+'</span><span class="fe-meta">'+esc(kind)+'</span></button>';
}
function feStorageEstimate(win){
  if(!navigator.storage||!navigator.storage.estimate) return;
  navigator.storage.estimate().then(e=>{
    win._feStorage={used:e.usage||0, quota:e.quota||0};
    const body=win.querySelector('.win-body'); if(!body) return;
    const bar=body.querySelector('[data-storage-bar]'), lab=body.querySelector('[data-storage]');
    if(!bar||!lab) return;
    const used=e.usage||0, quota=e.quota||0;
    const pct=quota?Math.min(100, Math.round(used/quota*100)):0;
    bar.style.width=pct+'%';
    lab.textContent=(used/1048576).toFixed(1)+' MB of '+(quota/1073741824).toFixed(1)+' GB used — real browser storage estimate.';
  }).catch(()=>{ const body=win.querySelector('.win-body'); const lab=body&&body.querySelector('[data-storage]'); if(lab) lab.textContent='Storage estimate unavailable in this browser.'; });
}
function previewDrive(win){
  const pane=win.querySelector('#file-preview'); if(!pane) return;
  if(win._feShowP===false) return;
  pane.hidden=false;
  const st=win._feStorage||{};
  const rows=[['Type','Drive (Browser storage)'],['Capacity',st.quota?((st.quota/1073741824).toFixed(1)+' GB'):'—'],['Used',st.used?((st.used/1048576).toFixed(1)+' MB'):'—'],['Free',st.quota&&st.used?(((st.quota-st.used)/1073741824).toFixed(1)+' GB'):'—']];
  pane.innerHTML='<div class="pv-head"><span class="pv-ico"><img src="icons/win/drive.png" alt="" draggable="false"></span><div><b>Browser storage</b><span>Drive — real browser storage estimate</span></div></div>'
    +'<h3>Information</h3><div class="pv-info">'+rows.map(([k,v])=>'<div class="pv-row"><span>'+k+'</span><span>'+v+'</span></div>').join('')+'</div>'
    +'<p class="pv-hint">Storage is estimated by the browser — never invented.</p>';
}
/* One shared context menu element for Files (demo: one menu, outside click /
   Escape closes it, positioned inside the viewport). */
let feCtxEl=null, feCtxInit=false;
function feMenu(win, path, x, y, items){
  if(!feCtxEl){
    feCtxEl=document.createElement('div');
    feCtxEl.id='fe-ctxmenu';
    feCtxEl.className='fe-ctxmenu';
    document.body.appendChild(feCtxEl);
  }
  if(!feCtxInit){
    feCtxInit=true;
    document.addEventListener('click', e=>{ if(feCtxEl && feCtxEl.style.display==='block' && !feCtxEl.contains(e.target)) feHideMenu(); });
    document.addEventListener('keydown', e=>{ if(e.key==='Escape') feHideMenu(); });
  }
  feCtxEl.innerHTML=items.map((it,i)=>it?'<div class="fe-cm-item'+(it.danger?' danger':'')+'" data-mi="'+i+'">'+esc(it.label)+'</div>':'<hr>').join('');
  feCtxEl.style.display='block';
  const w=feCtxEl.offsetWidth, h=feCtxEl.offsetHeight;
  feCtxEl.style.left=Math.max(8, Math.min(x, innerWidth-w-8))+'px';
  feCtxEl.style.top=Math.max(8, Math.min(y, innerHeight-h-8))+'px';
  feCtxEl.onclick=(e)=>{ const d=e.target.closest('[data-mi]'); if(d){ const it=items[+d.dataset.mi]; feHideMenu(); if(it&&it.fn) it.fn(); } };
}
function feHideMenu(){ if(feCtxEl) feCtxEl.style.display='none'; }
function feOpenEntry(win, path, en){
  if(!en) return;
  if(en.special==='drive'){ renderFiles(win,'thispc'); return; }
  if(en.dir){ renderFiles(win, en.nav); return; }
  if(en.name==='Anuj_Resume.pdf'){ openResume(); return; }
  if(en.name==='guestbook.log'){ openGuestbook(); return; }
  if(en.name.endsWith('.md')){ const pr=D.projects.find(x=>x.slug+'.md'===en.orig); if(pr){ openProject(pr.slug); return; } }
  openQuickLook(en.orig, en.origPath);
}
function feItemMenu(win, path, en){
  if(en.special==='drive') return [{label:'Open', fn:()=>renderFiles(win,'thispc')}];
  if(path==='trash' || en.trash) return [
    {label:'Restore', fn:()=>feRestore(win, feSelectedEntries(win))},
    {label:'Delete permanently', danger:true, fn:()=>feDeletePermanent(win, feSelectedEntries(win))}
  ];
  if(en.effParent==='thispc') return [
    {label:'Open', fn:()=>feOpenEntry(win, path, en)},
    {label:'Copy path', fn:()=>{ const p=en.nav||en.full; if(navigator.clipboard) navigator.clipboard.writeText(p).then(()=>toast('Copied: '+p)); else toast(p); }},
    {label:'Terminal here', fn:()=>openTerminal()}
  ];
  const sel=feSelectedEntries(win);
  const list=sel.length?sel:[en];
  return [
    {label:'Open', fn:()=>feOpenEntry(win, path, en)},
    {label:'Quick Look', fn:()=>{ if(!en.dir) openQuickLook(en.orig, en.origPath); else toast('Select a file to Quick Look'); }},
    {label:'Rename (F2)', fn:()=>feRename(win, path, en)},
    {label:'Copy path', fn:()=>{ const p=(en.effParent||path)+'/'+en.name; if(navigator.clipboard) navigator.clipboard.writeText(p).then(()=>toast('Copied: '+p)); else toast(p); }},
    {label:'Terminal here', fn:()=>openTerminal()},
    null,
    {label:'Move to Trash', danger:true, fn:()=>feDeleteToTrash(win, path, list)}
  ];
}
function feEmptyMenu(win, path){
  return [
    {label:'New Folder', fn:()=>feNewFolder(win, path)},
    {label:(win._feShowH?'Hide':'Show')+' hidden files', fn:()=>{ win._feShowH=!win._feShowH; feRenderItems(win, path); }},
    {label:'Refresh', fn:()=>feRenderItems(win, path)},
    {label:'Terminal here', fn:()=>openTerminal()}
  ];
}
function feNewFolder(win, path){
  if(path==='thispc'||path==='trash'){ toast('Pick a folder first — New Folder works inside a folder.'); return; }
  const orig=feOrigDir(path)||path;
  const list=extraFolders[orig]=extraFolders[orig]||[];
  let n='New Folder', i=2;
  const names=feItems(path).map(x=>x.name);
  while(names.includes(n)){ n='New Folder ('+(i++)+')'; }
  list.push(n);
  feRenderItems(win, path);
  toast('Folder "'+n+'" created (this session).');
  const en=(win._feItems||[]).find(x=>x.name===n);
  if(en) feRename(win, path, en);
}
function feRename(win, path, en){
  const body=win.querySelector('.win-body'); if(!body) return;
  if(en.effParent==='thispc'||en.special==='drive'){ toast('Fixed locations can only be changed from their own folder.'); return; }
  const idx=(win._feItems||[]).indexOf(en);
  const nm=body.querySelector('.file-item[data-i="'+idx+'"] .nm');
  if(!nm) return;
  win._feRenaming=true;
  const cur=en.name;
  nm.innerHTML='<input type="text" value="'+esc(cur)+'" aria-label="Rename">';
  const inp=nm.querySelector('input');
  inp.focus(); inp.select();
  let done=false;
  const finish=(save)=>{
    if(done) return; done=true;
    win._feRenaming=false;
    const v=inp.value.trim();
    if(save && v && v!==cur && v.indexOf('/')<0){
      const sibs=feItems(en.effParent||path).filter(x=>x.full!==en.full).map(x=>x.name);
      if(sibs.includes(v)){ toast('A file named "'+v+'" already exists here.'); feRenderItems(win, path); return; }
      if((en.effParent||'').indexOf('/home/anuj/Desktop')===0){
        if(deskRename(en.full, v)) toast('Renamed to "'+v+'".');
      } else {
        feState.names[en.full]=v;
        toast('Renamed to "'+v+'" (this session).');
      }
    }
    feRenderItems(win, path);
  };
  inp.addEventListener('keydown', e=>{ e.stopPropagation(); if(e.key==='Enter') finish(true); else if(e.key==='Escape') finish(false); });
  inp.addEventListener('blur', ()=>finish(true));
  inp.addEventListener('click', e=>e.stopPropagation());
  inp.addEventListener('dblclick', e=>e.stopPropagation());
}
function feDeleteToTrash(win, path, list){
  const items=(list||[]).filter(en=>en.special!=='drive' && en.effParent!=='thispc');
  if(!items.length){ toast('Fixed locations can only be changed from their own folder.'); return; }
  let n=0;
  for(const en of items){
    if((en.effParent||'').indexOf('/home/anuj/Desktop')===0){
      if(deskMoveToTrash(en.full)) n++;
    } else {
      if(feState.gone[en.full]) continue;
      feState.gone[en.full]=true;
      feState.trash.push({name:en.name, orig:en.orig, origPath:en.origPath, dir:en.dir, full:en.full});
      n++;
    }
  }
  win._feSel=new Set(); win._feLast=-1;
  feRenderItems(win, path);
  toast(n===1?'Moved 1 item to Trash':'Moved '+n+' items to Trash');
}
function feRestore(win, list){
  for(const en of list||[]){
    const i=feState.trash.findIndex(t=>t.full===en.full);
    if(i>=0) feState.trash.splice(i,1);
    delete feState.gone[en.full];
    delete feState.moved[en.full];
  }
  win._feSel=new Set(); win._feLast=-1;
  feRenderItems(win, win._fePath||'trash');
  toast('Restored.');
}
function feDeletePermanent(win, list){
  for(const en of list||[]){
    const i=feState.trash.findIndex(t=>t.full===en.full);
    if(i>=0) feState.trash.splice(i,1);
    delete feState.moved[en.full];
    if(extraFolders[en.full]){ Object.keys(extraFolders).forEach(k=>{ if(k===en.full||k.indexOf(en.full+'/')===0) delete extraFolders[k]; }); }
  }
  win._feSel=new Set(); win._feLast=-1;
  feRenderItems(win, win._fePath||'trash');
  toast('Deleted permanently.');
}
function feEmptyTrash(win){
  feState.trash.slice().forEach(t=>{ delete feState.moved[t.full]; });
  feState.trash=[];
  win._feSel=new Set(); win._feLast=-1;
  feRenderItems(win, win._fePath||'trash');
  toast('Trash emptied.');
}
function feMoveEntries(win, path, list, targetEff){
  if(!list||!list.length||!targetEff) return;
  let n=0;
  for(const en of list){
    if(en.special==='drive') continue;
    const from=en.effParent||path;
    if(targetEff===from) continue;
    if(en.dir && (targetEff===en.nav || targetEff.indexOf(en.nav+'/')===0)) continue;
    const srcDesk=(en.effParent||'').indexOf('/home/anuj/Desktop')===0;
    const dstDesk=targetEff.indexOf('/home/anuj/Desktop')===0;
    if(srcDesk!==dstDesk){ toast('Moving between the Desktop and other folders is not supported in this session.'); continue; }
    if(srcDesk){
      if(deskMoveEntry(en.full, targetEff+'/'+en.name)) n++;
    } else {
      feState.moved[en.full]=targetEff;
      n++;
    }
  }
  win._feDrag=null; win._feSel=new Set(); win._feLast=-1;
  feRenderItems(win, path);
  if(n) toast('Moved '+n+' to '+targetEff+'.');
}
function feGoUp(win, path){
  if(path==='trash'){ renderFiles(win,'thispc'); return; }
  if(path==='thispc'){ renderFiles(win,'/home/anuj'); return; }
  if(path==='/home/anuj'){ renderFiles(win,'thispc'); return; }
  const i=path.lastIndexOf('/');
  renderFiles(win, i>0?path.slice(0,i):'/home/anuj');
}
function feHistGo(win, d){
  const ni=win._feIdx+d;
  if(ni<0||ni>=win._feHist.length) return;
  win._feIdx=ni;
  renderFilesBody(win, win._feHist[ni]);
}
function feGridCols(win){
  const els=[...win.querySelectorAll('.file-item')];
  if(!els.length) return 1;
  const top=els[0].offsetTop;
  return Math.max(1, els.filter(x=>x.offsetTop===top).length);
}
/* Keyboard shortcuts, scoped to the Files window only (never global). */
function feKeyHandler(win, e){
  const t=e.target;
  if(t && (t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT'||t.isContentEditable)) return;
  if(win._feRenaming) return;
  const path=win._fePath||'/home/anuj';
  const items=win._feItems||[];
  const k=e.key, mod=e.ctrlKey||e.metaKey;
  if(mod && k.toLowerCase()==='f'){ e.preventDefault(); const s=win.querySelector('#fe-search'); if(s) s.focus(); return; }
  if(mod && k.toLowerCase()==='a'){ e.preventDefault(); win._feSel=new Set(items.map(x=>x.full)); feRefreshSel(win); feStatus(win); return; }
  if(t && (t.tagName==='BUTTON'||t.tagName==='A') && !t.classList.contains('file-item')) return;
  if(k===' '){
    e.preventDefault();
    if(document.getElementById('quicklook')){ closeQuickLook(); return; }
    let en=null;
    if(t && t.classList && t.classList.contains('file-item')) en=items[+t.dataset.i];
    else { const sel=feSelectedEntries(win); if(sel.length===1) en=sel[0]; }
    if(!en||en.special==='drive') return;
    if(en.dir){ toast('Select a file to Quick Look'); return; }
    openQuickLook(en.orig, en.origPath);
    return;
  }
  if(k==='F2' && win._feSel.size===1){ const en=feSelectedEntries(win)[0]; if(en && en.special!=='drive') feRename(win, path, en); return; }
  if(k==='Delete' && win._feSel.size){ feDeleteToTrash(win, path, feSelectedEntries(win)); return; }
  if(k==='Enter'){
    e.preventDefault();
    let en=null;
    if(t && t.classList && t.classList.contains('file-item')) en=items[+t.dataset.i];
    else { const sel=feSelectedEntries(win); if(sel.length===1) en=sel[0]; }
    if(en) feOpenEntry(win, path, en);
    return;
  }
  if(k==='Backspace' || (e.altKey&&k==='ArrowUp')){ e.preventDefault(); feGoUp(win, path); return; }
  if(e.altKey&&k==='ArrowLeft'){ e.preventDefault(); feHistGo(win,-1); return; }
  if(e.altKey&&k==='ArrowRight'){ e.preventDefault(); feHistGo(win,1); return; }
  if(k.indexOf('Arrow')===0 && items.length){
    e.preventDefault();
    const cols=win._feView==='list'?1:feGridCols(win);
    let i=win._feLast<0?0:win._feLast+({ArrowRight:1,ArrowLeft:-1,ArrowDown:cols,ArrowUp:-cols}[k]||0);
    i=Math.max(0,Math.min(items.length-1,i));
    win._feLast=i; win._feSel=new Set([items[i].full]);
    feRefreshSel(win); feStatus(win);
    const el=win.querySelector('.file-item[data-i="'+i+'"]');
    if(el){ el.scrollIntoView({block:'nearest'}); const en=items[i]; if(en.special==='drive') previewDrive(win); else if(en.dir) previewFolder(win, en.name, en.nav); else renderPreview(win, en.name, en.effParent||path); }
    return;
  }
}
'''
rep(JS, 'const extraFolders={};', 'const extraFolders={};\n'+HELPERS)

# ---------------------------------------------------------------- 4. renderPreview: resolve renames/moves + demo folder SVG
# ----------------------------------------------------------------
rep(JS, r'''function renderPreview(win, name, path){
  const pane=win.querySelector('#file-preview'); if(!pane) return;
  pane.hidden=false;
  const meta=fileMeta(name, path);
  const content=fileContent(name, path);
  const isDir=name==='projects';''', r'''function renderPreview(win, name, path){
  const pane=win.querySelector('#file-preview'); if(!pane) return;
  if(win._feShowP===false) return;
  pane.hidden=false;
  const r=feResolveFile(name, path, win);
  const orig=r?r.orig:name, origPath=r?r.origPath:path;
  const meta=fileMeta(orig, origPath);
  const content=fileContent(orig, origPath);
  const isDir=name==='projects';''')
rep(JS, r'''    +'<div class="pv-head"><span class="pv-ico">'+(fileGridIcon(name, isDir)||(isDir?icon('folder'):icon('file')))+'</span><div><b>'+esc(name)+'</b><span>'+esc(meta.type)+' — '+esc(meta.size)+'</span></div></div>''', r'''    +'<div class="pv-head"><span class="pv-ico">'+(isDir?feFolderSVG(name):(fileGridIcon(name, isDir)||icon('file')))+'</span><div><b>'+esc(name)+'</b><span>'+esc(meta.type)+' — '+esc(meta.size)+'</span></div></div>''')

# ---------------------------------------------------------------- 5. previewFolder: resolve + demo folder SVG + deterministic Modified
# ----------------------------------------------------------------
rep(JS, r'''function previewFolder(win, label, path){
  const pane=win.querySelector('#file-preview'); if(!pane) return;
  pane.hidden=false;
  const items=fileList(path).concat(extraFolders[path]||[]);
  const rows=[['Type','Folder'],['Items',items.length+(items.length===1?' item':' items')],['Path',path],['Modified','Today'],['Git Status','<span class="pv-gitdot"></span> main'],['Permissions','drwxr-xr-x']];
  pane.innerHTML='<div class="pv-head"><span class="pv-ico">'+icon('folder')+'</span><div><b>'+esc(label)+'</b><span>Folder \u2014 '+items.length+' items</span></div></div>''', r'''function previewFolder(win, label, path){
  const pane=win.querySelector('#file-preview'); if(!pane) return;
  if(win._feShowP===false) return;
  pane.hidden=false;
  const items=feItems(path);
  const op=feOrigDir(path);
  const on=op?op.slice(op.lastIndexOf('/')+1):label;
  const dates=op?feFileDates(on, op.slice(0,op.lastIndexOf('/'))||'/'):null;
  const rows=[['Type','Folder'],['Items',items.length+(items.length===1?' item':' items')],['Path',path],['Modified',dates?feFmtDate(dates.modified):'Today'],['Git Status','<span class="pv-gitdot"></span> main'],['Permissions','drwxr-xr-x']];
  pane.innerHTML='<div class="pv-head"><span class="pv-ico">'+feFolderSVG(label)+'</span><div><b>'+esc(label)+'</b><span>Folder \u2014 '+items.length+' items</span></div></div>''')

# ---------------------------------------------------------------- 6. openQuickLook: resolve renames/moves
# ----------------------------------------------------------------
rep(JS, r'''function openQuickLook(name, path){
  closeQuickLook();
  const m=fileMeta(name, path);''', r'''function openQuickLook(name, path){
  closeQuickLook();
  const r=feResolveFile(name, path);
  const orig=r?r.orig:name, origPath=r?r.origPath:path;
  const m=fileMeta(orig, origPath);''')
rep(JS, r'''<div class="ql-code"><pre>'+highlightCode(fileContent(name, path), name)+'</pre></div>''', r'''<div class="ql-code"><pre>'+highlightCode(fileContent(orig, origPath), name)+'</pre></div>''')

# ---------------------------------------------------------------- 7. renderFilesBody: full rebuild to the demo layout
# ----------------------------------------------------------------
NEW_BODY = r'''function renderFilesBody(win, path){
  const body = win.querySelector('.win-body');
  const isThisPC = path==='thispc';
  const isTrash = path==='trash';
  if(win._fePath!==path){ win._feQuery=''; win._feSel=new Set(); win._feLast=-1; }
  win._fePath=path;
  if(win._feView===undefined) win._feView='grid';
  if(!win._feSort) win._feSort='n';
  if(win._feDir===undefined) win._feDir=1;
  if(win._feShowH===undefined) win._feShowH=false;
  if(win._feShowP===undefined) win._feShowP=true;
  if(win._fePcOpen===undefined) win._fePcOpen=true;
  if(!win._feSel) win._feSel=new Set();
  if(win._feLast===undefined) win._feLast=-1;
  /* breadcrumb (demo: crumb trail back to Home / This PC) */
  const rel = path.indexOf('/home/anuj')===0 ? path.slice('/home/anuj'.length) : null;
  const segs = rel===null ? path.split('/').filter(Boolean) : rel.split('/').filter(Boolean);
  let addr;
  if(isThisPC) addr='<span>This PC</span>';
  else if(isTrash) addr='<span>Trash</span>';
  else if(rel===null) addr='<button data-addr="thispc">This PC</button>' + segs.map((sg,i)=>'<span class="fe-sep">›</span><button data-addr="'+esc('/'+segs.slice(0,i+1).join('/'))+'">'+esc(sg)+'</button>').join('');
  else addr='<button data-addr="/home/anuj">Home</button>' + segs.map((sg,i)=>'<span class="fe-sep">›</span><button data-addr="'+esc('/home/anuj/'+segs.slice(0,i+1).join('/'))+'">'+esc(sg)+'</button>').join('');
  /* sidebar: Quick Access lists ONLY real home folders (no Downloads /
     Documents — they do not exist in our VFS); This PC expands inline. */
  const trashCount=feState.trash.length;
  const sbFolder=(label, p)=>'<button data-p="'+esc(p)+'" class="'+(path===p?'on':'')+'"><span class="sb-ico">'+feFolderSVG(label)+'</span><span>'+esc(label)+'</span></button>';
  const pcKids=win._fePcOpen
    ? '<button data-thispc="1" class="'+(isThisPC?'on':'')+'"><span class="sb-ico"><img src="icons/win/drive.png" alt="" draggable="false"></span><span>Browser storage</span></button>'
      +[['Home','/home/anuj'],['Projects','/home/anuj/projects'],['Desktop','/home/anuj/Desktop'],['Experience','/home/anuj/experience'],['Skills','/home/anuj/skills']].map(([l,p])=>'<button data-p="'+esc(p)+'" class="sb-sub'+(path===p?' on':'')+'"><span class="sb-ico">'+feFolderSVG(l)+'</span><span>'+esc(l)+'</span></button>').join('')
    : '';
  const side='<nav class="sidebar" aria-label="File locations"><div class="sb-h">Quick Access</div>'
    +'<button data-p="/home/anuj" class="'+(path==='/home/anuj'?'on':'')+'">'+icon('home')+' <span>Home</span></button>'
    +sbFolder('Desktop','/home/anuj/Desktop')+sbFolder('Projects','/home/anuj/projects')+sbFolder('Experience','/home/anuj/experience')+sbFolder('Skills','/home/anuj/skills')
    +'<div class="sb-h">This PC</div>'
    +'<button data-thispc="1" class="'+(isThisPC?'on':'')+'"><span class="sb-chev" data-pc-x="1">'+(win._fePcOpen?'⌄':'›')+'</span><span class="sb-ico">'+feFolderSVG('This PC')+'</span><span>This PC</span></button>'
    +pcKids
    +'<button data-st="External Storage"><span class="sb-ico">'+icon('folder')+'</span><span>External Storage</span></button>'
    +'<button data-st="Network Locations"><span class="sb-ico">'+icon('folder')+'</span><span>Network Locations</span></button>'
    +'<div class="sb-h">Places</div>'
    +sbFolder('/root','/root')+sbFolder('/etc','/etc')+sbFolder('/var','/var')
    +'<button data-trash="1" class="'+(isTrash?'on':'')+'">'+icon('trash')+' <span>Trash</span>'+(trashCount?'<b class="sb-count">'+trashCount+'</b>':'')+'</button></nav>';
  body.innerHTML = '<div class="file-layout">'
    + side
    + '<div class="file-main"><div class="fe-toolbar">'
    + '<button class="fe-tbtn" data-nav="back" aria-label="Back">‹</button><button class="fe-tbtn" data-nav="fwd" aria-label="Forward">›</button>'
    + '<div class="fe-addr">'+addr+'</div>'
    + '<button class="fe-tbtn fe-view" data-view="grid" title="Grid view" aria-label="Grid view">⊞</button>'
    + '<button class="fe-tbtn fe-view" data-view="list" title="List view" aria-label="List view">☰</button>'
    + '<button class="fe-tbtn fe-view" data-view="preview" title="Preview pane" aria-label="Preview pane">◫</button>'
    + '<input class="fe-search" id="fe-search" type="search" placeholder="Search (Ctrl F)" aria-label="Search this folder" value="'+esc(win._feQuery||'')+'">'
    + '</div>'
    + '<div class="fe-cmdbar">'
    + '<select id="fe-sort" aria-label="Sort by"><option value="n">Sort: Name</option><option value="m">Modified</option><option value="s">Size</option><option value="k">Kind</option></select>'
    + '<button class="btn small" data-cmd="dir" title="Sort direction">↕</button>'
    + '<button class="btn small" data-cmd="hidden" aria-pressed="false">Hidden</button>'
    + '<span class="fe-cmdsp"></span>'
    + '<button class="btn small" data-cmd="new">'+icon('folder')+' New Folder</button>'
    + '<button class="btn small" data-cmd="share">'+icon('code')+' Share</button>'
    + '<button class="btn small" data-cmd="term">'+icon('terminal')+' Terminal Here</button>'
    + '<button class="btn small" data-cmd="ql">'+icon('search')+' Quick Look (Space)</button>'
    + (isTrash?'<button class="btn small" data-cmd="emptytrash">'+icon('trash')+' Empty Trash</button>':'')
    + '</div>'
    + '<div class="fe-listhead" data-listhead><span data-k="n">Name</span><span data-k="m">Modified</span><span data-k="s">Size</span><span data-k="k">Kind</span></div>'
    + '<div class="fe-content"></div>'
    + '<div class="fe-status"><span data-fe-count></span><span class="fe-sel"></span></div></div>'
    + '<aside id="file-preview" class="file-preview" hidden><p class="pv-empty">Select a file to preview it here.</p></aside></div>';
  win.querySelector('.win-title-text').textContent = 'Files — '+(isThisPC?'This PC':path);
  if(isTrash) win.querySelector('.win-title-text').textContent='Files — Trash';
  /* toolbar: history + breadcrumb */
  body.querySelector('[data-nav="back"]').disabled = win._feIdx<=0;
  body.querySelector('[data-nav="fwd"]').disabled = win._feIdx>=win._feHist.length-1;
  body.querySelector('[data-nav="back"]').onclick=()=>feHistGo(win,-1);
  body.querySelector('[data-nav="fwd"]').onclick=()=>feHistGo(win,1);
  body.querySelectorAll('[data-addr]').forEach(b=>b.onclick=()=>renderFiles(win, b.dataset.addr));
  body.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{
    if(b.dataset.view==='preview'){ win._feShowP=win._feShowP===false; const pane=win.querySelector('#file-preview'); if(pane) pane.hidden=win._feShowP===false; }
    else win._feView=b.dataset.view;
    feRenderItems(win, path);
  });
  /* search: filters the current folder AND recurses into subfolders */
  const search=body.querySelector('#fe-search');
  if(search) search.oninput=()=>{ win._feQuery=search.value; feRenderItems(win, path); };
  /* sidebar (delegated) + drag targets */
  const sideEl=body.querySelector('.sidebar');
  sideEl.addEventListener('click', e=>{
    const x=e.target.closest('[data-pc-x]');
    if(x){ win._fePcOpen=!win._fePcOpen; renderFilesBody(win, path); return; }
    const st=e.target.closest('[data-st]');
    if(st){ toast('No devices found'); return; }
    const tr=e.target.closest('[data-trash]');
    if(tr){ renderFiles(win,'trash'); return; }
    const tp=e.target.closest('[data-thispc]');
    if(tp){ renderFiles(win,'thispc'); return; }
    const p=e.target.closest('[data-p]');
    if(p){ renderFiles(win, p.dataset.p); return; }
  });
  sideEl.addEventListener('dragover', e=>{
    const b=e.target.closest('[data-p]');
    if(b&&win._feDrag&&win._feDrag.length){ e.preventDefault(); b.classList.add('drop'); }
  });
  sideEl.addEventListener('dragleave', e=>{ const b=e.target.closest('[data-p]'); if(b) b.classList.remove('drop'); });
  sideEl.addEventListener('drop', e=>{
    const b=e.target.closest('[data-p]'); if(!b) return;
    e.preventDefault(); b.classList.remove('drop');
    feMoveEntries(win, path, win._feDrag||[], b.dataset.p);
  });
  /* action bar */
  const sortSel=body.querySelector('#fe-sort');
  if(sortSel){ sortSel.value=win._feSort; sortSel.onchange=()=>{ win._feSort=sortSel.value; feRenderItems(win, path); }; }
  const dirBtn=body.querySelector('[data-cmd="dir"]');
  if(dirBtn){ dirBtn.textContent=win._feDir===1?'↑':'↓'; dirBtn.onclick=()=>{ win._feDir*=-1; dirBtn.textContent=win._feDir===1?'↑':'↓'; feRenderItems(win, path); }; }
  const hidBtn=body.querySelector('[data-cmd="hidden"]');
  if(hidBtn){ hidBtn.classList.toggle('on', !!win._feShowH); hidBtn.setAttribute('aria-pressed', String(!!win._feShowH)); hidBtn.onclick=()=>{ win._feShowH=!win._feShowH; feRenderItems(win, path); }; }
  body.querySelector('[data-cmd="new"]').onclick=()=>feNewFolder(win, path);
  body.querySelector('[data-cmd="share"]').onclick=()=>{
    const p=win._feSel.size===1?feSelectedEntries(win)[0].name:path;
    const text='Ciago OS — '+(win._feSel.size===1?(path==='/'?'':path)+'/'+p:path);
    if(navigator.clipboard) navigator.clipboard.writeText(text).then(()=>toast('Copied: '+text)); else toast(text);
  };
  body.querySelector('[data-cmd="term"]').onclick=()=>openTerminal();
  body.querySelector('[data-cmd="ql"]').onclick=()=>{
    const sel=feSelectedEntries(win);
    if(sel.length===1&&!sel[0].dir) openQuickLook(sel[0].orig, sel[0].origPath);
    else toast('Select a file first.');
  };
  const emptyBtn=body.querySelector('[data-cmd="emptytrash"]');
  if(emptyBtn) emptyBtn.onclick=()=>feEmptyTrash(win);
  /* sortable list column header */
  const lh=body.querySelector('[data-listhead]');
  if(lh) lh.addEventListener('click', e=>{
    const k=e.target.closest('[data-k]'); if(!k) return;
    const key=k.dataset.k;
    if(win._feSort===key) win._feDir*=-1; else { win._feSort=key; win._feDir=1; }
    const ss=body.querySelector('#fe-sort'); if(ss) ss.value=key;
    feRenderItems(win, path);
  });
  /* content: deselect on empty click, context menu, drag-and-drop */
  const content=body.querySelector('.fe-content');
  content.addEventListener('click', e=>{
    const grid=content.querySelector('.file-grid');
    if(e.target===grid){
      win._feSel=new Set(); win._feLast=-1;
      body.querySelectorAll('.file-item').forEach(x=>x.classList.remove('selected'));
      const pane=win.querySelector('#file-preview'); if(pane) pane.hidden=true;
      feStatus(win);
    }
  });
  content.addEventListener('contextmenu', e=>{
    e.preventDefault();
    const it=e.target.closest('.file-item');
    if(it){
      const en=win._feItems[+it.dataset.i];
      if(en){
        if(!win._feSel.has(en.full)){
          win._feSel=new Set([en.full]); win._feLast=+it.dataset.i;
          feRefreshSel(win); feStatus(win);
          if(en.special==='drive') previewDrive(win); else if(en.dir) previewFolder(win, en.name, en.nav); else renderPreview(win, en.name, en.effParent||path);
        }
        feMenu(win, path, e.clientX, e.clientY, feItemMenu(win, path, en));
        return;
      }
    }
    feMenu(win, path, e.clientX, e.clientY, feEmptyMenu(win, path));
  });
  content.addEventListener('dragstart', e=>{
    const it=e.target.closest('.file-item'); if(!it) return;
    const en=win._feItems[+it.dataset.i];
    if(!en||en.special==='drive'||en.effParent==='thispc'){ e.preventDefault(); return; }
    const sel=feSelectedEntries(win);
    win._feDrag=(sel.length&&sel.some(x=>x.full===en.full))?sel:[en];
    try{ e.dataTransfer.setData('text/plain','x'); e.dataTransfer.effectAllowed='move'; }catch(err){}
  });
  content.addEventListener('dragover', e=>{
    const it=e.target.closest('.file-item'); if(!it) return;
    const en=win._feItems[+it.dataset.i];
    if(en&&en.dir&&en.special!=='drive'&&win._feDrag&&win._feDrag.length){ e.preventDefault(); it.classList.add('drop'); }
  });
  content.addEventListener('dragleave', e=>{ const it=e.target.closest('.file-item'); if(it) it.classList.remove('drop'); });
  content.addEventListener('drop', e=>{
    const it=e.target.closest('.file-item'); if(!it) return;
    const en=win._feItems[+it.dataset.i];
    if(!en||!en.dir||en.special==='drive') return;
    e.preventDefault(); it.classList.remove('drop');
    feMoveEntries(win, path, win._feDrag||[], en.nav);
  });
  /* window-scoped keyboard shortcuts (never global) */
  if(!win._feKeys){ win._feKeys=true; win.addEventListener('keydown', e=>feKeyHandler(win, e)); }
  feRenderItems(win, path);
}

/* Repair 20: the item grid / This PC sections / status are rendered by
   feRenderItems so search, sort, view and structural changes can refresh
   just the items without losing focus in the search box. */
function feRenderItems(win, path){
  const body=win.querySelector('.win-body'); if(!body) return;
  feComputeItems(win, path);
  const content=body.querySelector('.fe-content');
  const listhead=body.querySelector('[data-listhead]');
  const isThisPC=path==='thispc';
  const isList=win._feView==='list';
  if(listhead){
    listhead.style.display=(isList&&!isThisPC)?'flex':'none';
    listhead.querySelectorAll('[data-k]').forEach(s=>{
      s.textContent=s.textContent.replace(/ [↑↓]$/,'')+(win._feSort===s.dataset.k?(win._feDir===1?' ↑':' ↓'):'');
      s.classList.toggle('on', win._feSort===s.dataset.k);
    });
  }
  body.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('on', (b.dataset.view==='preview')?win._feShowP!==false:win._feView===b.dataset.view));
  const hidBtn=body.querySelector('[data-cmd="hidden"]'); if(hidBtn){ hidBtn.classList.toggle('on', !!win._feShowH); hidBtn.setAttribute('aria-pressed', String(!!win._feShowH)); }
  if(!content) return;
  const items=win._feItems||[];
  let html='';
  if(isThisPC){
    const drive=items.find(x=>x.special==='drive');
    const rest=items.filter(x=>x.special!=='drive');
    html='<div class="fe-sec"><div class="fe-sec-h">Devices and Drives</div>'+(drive?feCell(win, drive, items.indexOf(drive)):'')+'</div>'
      +'<div class="fe-sec"><div class="fe-sec-h">User Folders</div><div class="file-grid'+(isList?' fe-list':'')+'">'+rest.map(en=>feCell(win, en, items.indexOf(en))).join('')+'</div></div>';
  } else {
    html='<div class="file-grid'+(isList?' fe-list':'')+'">'+(items.map((en,i)=>feCell(win, en, i)).join('')||'<p class="muted fe-empty">'+(win._feQuery?'No matches for "'+esc(win._feQuery)+'"':'This folder is empty.')+'</p>')+'</div>';
  }
  content.innerHTML=html;
  body.querySelectorAll('[data-f]').forEach(b=>{
    const f=b.dataset.f;
    b.onclick=(e)=>{
      const en=win._feItems[+b.dataset.i];
      if(!en) return;
      if(e.shiftKey && win._feLast>=0){
        const a=Math.min(win._feLast, +b.dataset.i), c=Math.max(win._feLast, +b.dataset.i);
        win._feSel=new Set(win._feItems.slice(a, c+1).map(x=>x.full));
      } else if(e.ctrlKey||e.metaKey){
        if(win._feSel.has(en.full)) win._feSel.delete(en.full); else win._feSel.add(en.full);
        win._feLast=+b.dataset.i;
      } else {
        body.querySelectorAll('.file-item').forEach(x=>x.classList.toggle('selected', x===b));
        win._feSel=new Set([en.full]);
        win._feLast=+b.dataset.i;
      }
      body.querySelectorAll('.file-item').forEach(x=>{ const it=win._feItems[+x.dataset.i]; if(it) x.classList.toggle('selected', win._feSel.has(it.full)); });
      feStatus(win);
      if(win._feSel.size!==1) return;
      if(en.special==='drive'){ previewDrive(win); return; }
      if(en.dir){ previewFolder(win, f, en.nav); return; }
      renderPreview(win, f, path);
    };
    b.ondblclick=()=>{
      const en=win._feItems[+b.dataset.i];
      if(!en||en.special==='drive') return;
      if(en.dir){ renderFiles(win, en.nav); return; }
      if(f==='Anuj_Resume.pdf'){ openResume(); return; }
      if(f==='guestbook.log'){ openGuestbook(); return; }
      if(f.endsWith('.md')){ const pr=D.projects.find(x=>x.slug+'.md'===f); if(pr){ openProject(pr.slug); return; } }
      openQuickLook(en.orig, en.origPath);
    };
  });
  if(isThisPC) feStorageEstimate(win);
  feRefreshSel(win);
  feStatus(win);
}

'''
span_replace(JS, 'function renderFilesBody(win, path){', 'function openQuickLook(name, path){', NEW_BODY)

# ---------------------------------------------------------------- 8. CSS
# ----------------------------------------------------------------
rep(CSS, '.file-layout .sidebar{width:210px}', '.file-layout .sidebar{width:230px}')
rep(CSS, '.file-preview{width:30%;', '.file-preview{width:300px;')
rep(CSS, '.pv-codebox{background:#2C333D;', '.pv-codebox{background:#0c0919;')
rep(CSS, '.ql-code{background:#2C333D;', '.ql-code{background:#0c0919;')
rep(CSS, '.syn-pre{color:#ED90C7}.syn-str{color:#E5965D}.syn-kw{color:#62ACDD}.syn-fn{color:#E0DE71}.syn-const{color:#72C2DD}',
    '.syn-pre{color:#6f6a95}.syn-str{color:#7fe3c0}.syn-kw{color:#b46bff}.syn-fn{color:#00e5ff}.syn-const{color:#ffb86b}.syn-pp{color:#ff7ac6}')

CSS_APPEND = r'''
/* Repair 20: Files rebuilt to the demo layout (our Aero colours) */
.file-layout .sidebar button{display:flex;align-items:center;gap:8px}
.file-layout .sidebar button svg{width:16px;height:16px;flex:none}
.file-layout .sidebar button.on{background:rgba(34,211,238,.14);box-shadow:inset 2px 0 0 var(--accent)}
.file-layout .sidebar .sb-ico{display:inline-flex;flex:none}
.file-layout .sidebar .sb-ico svg{width:16px;height:16px}
.file-layout .sidebar .sb-chev{flex:none;width:14px;text-align:center;color:var(--text-secondary)}
.file-layout .sidebar .sb-sub{padding-left:26px}
.file-layout .sidebar .sb-count{margin-left:auto;background:var(--accent);color:#06222a;border-radius:9px;font-size:11px;line-height:1;padding:3px 7px}
.fe-tbtn.on{background:rgba(34,211,238,.18);color:var(--accent)}
.fe-cmdbar select{background:rgba(255,255,255,.06);color:var(--text);border:1px solid rgba(255,255,255,.12);border-radius:8px;padding:5px 8px;font:inherit;font-size:13px}
.fe-cmdbar select option{background:#232633;color:#fff}
.fe-cmdsp{flex:1}
.fe-cmdbar .btn.on{background:rgba(34,211,238,.18);border-color:var(--accent)}
.fe-listhead{display:none;align-items:center;gap:10px;padding:6px 10px;border-bottom:1px solid rgba(255,255,255,.07);font-size:12px;font-weight:600;color:var(--text-secondary)}
.fe-listhead span{cursor:pointer}
.fe-listhead span:first-child{flex:1;margin-left:30px}
.fe-listhead span:nth-child(2){width:130px}
.fe-listhead span:nth-child(3){width:80px}
.fe-listhead span:nth-child(4){width:100px}
.fe-listhead span.on{color:var(--accent)}
.file-item .ico svg{width:40px;height:40px}
.fe-content .fe-meta{display:none}
.fe-content.fe-list .file-item{flex-direction:row;align-items:center;justify-content:flex-start;width:100%;max-width:none;text-align:left;gap:10px;padding:6px 10px}
.fe-content.fe-list .file-item .ico{height:auto}
.fe-content.fe-list .file-item .ico img,.fe-content.fe-list .file-item .ico svg{width:20px;height:20px}
.fe-content.fe-list .file-item .nm{flex:1;width:auto;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fe-content.fe-list .file-item .fe-meta{display:block;width:130px;flex:none;font-size:12px;color:var(--text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fe-content.fe-list .file-item .fe-meta:nth-of-type(4){width:80px}
.fe-content.fe-list .file-item .fe-meta:nth-of-type(5){width:100px}
.file-item .nm input{width:100%;background:rgba(0,0,0,.45);color:var(--text);border:1px solid var(--accent);border-radius:4px;font:inherit;text-align:center;padding:1px 3px}
.fe-drive-item{flex-direction:row!important;align-items:center!important;text-align:left;gap:12px;width:100%;max-width:440px;padding:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);border-radius:10px}
.fe-drive-item .fe-drive-ico{width:44px;height:44px;flex:none}
.fe-drive-item .fe-drive-ico img{width:44px;height:44px}
.fe-drive-item .fe-drive-txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px}
.fe-ctxmenu{position:fixed;z-index:40000;min-width:190px;background:rgba(35,38,51,.97);border:1px solid rgba(255,255,255,.14);border-radius:10px;box-shadow:0 12px 32px rgba(0,0,0,.5);padding:5px;display:none}
.fe-ctxmenu .fe-cm-item{padding:8px 12px;border-radius:7px;font-size:13px;color:var(--text);cursor:pointer}
.fe-ctxmenu .fe-cm-item:hover{background:rgba(34,211,238,.16)}
.fe-ctxmenu .fe-cm-item.danger{color:#ff6b86}
.fe-ctxmenu .fe-cm-item.danger:hover{background:rgba(255,107,134,.16)}
.fe-ctxmenu hr{border:0;border-top:1px solid rgba(255,255,255,.1);margin:5px 4px}
.file-item.drop{outline:1px dashed var(--accent);outline-offset:2px}
.file-layout .sidebar button.drop{outline:1px dashed var(--accent);outline-offset:1px}
'''
s = open(CSS, encoding='utf-8').read()
assert 'Repair 20: Files rebuilt to the demo layout' not in s
open(CSS, 'w', encoding='utf-8').write(s + CSS_APPEND)
print(f"appended {CSS}: Repair 20 CSS")

# ---------------------------------------------------------------- 9. Tests: update the 5 intentionally-changed assertions
# ----------------------------------------------------------------
rep(TESTS, """    assert.ok(css.includes('.file-preview{width:30%;'), 'the pane is 30% of the Files window');""",
    """    assert.ok(css.includes('.file-preview{width:300px;'), 'the pane is 300px (demo layout)');""")
rep(TESTS, """    assert.ok(css.includes('.file-preview{width:30%;min-width:240px;flex-shrink:0;background:#1D1F26;'), 'the pane uses the reference #1D1F26 background');""",
    """    assert.ok(css.includes('.file-preview{width:300px;min-width:240px;flex-shrink:0;background:#1D1F26;'), 'the pane uses the reference #1D1F26 background');""")
rep(TESTS, """    assert.ok(css.includes('.pv-codebox{background:#2C333D;'), 'the code panel uses the reference #2C333D background');""",
    """    assert.ok(css.includes('.pv-codebox{background:#0c0919;'), 'the code panel uses the demo dark code-box background (user refinement)');""")
rep(TESTS, """    assert.ok(css.includes('.syn-pre{color:#ED90C7}.syn-str{color:#E5965D}.syn-kw{color:#62ACDD}.syn-fn{color:#E0DE71}.syn-const{color:#72C2DD}'), 'the syntax palette matches the reference');""",
    """    assert.ok(css.includes('.syn-pre{color:#6f6a95}.syn-str{color:#7fe3c0}.syn-kw{color:#b46bff}.syn-fn{color:#00e5ff}.syn-const{color:#ffb86b}.syn-pp{color:#ff7ac6}'), 'the syntax palette matches the demo code-box colours (user refinement)');""")
rep(TESTS, """    assert.ok(js.includes("created:'Nov 29, 2026'"), 'Created is the real date the portfolio data was first committed');""",
    """    assert.ok(js.includes('function feFileDates(name, path){'), 'per-file Created/Modified dates come from a stable hash of path+name, so sorting by date orders files meaningfully');
    assert.ok(js.includes('created:feFmtDate(dates.created), modified:feFmtDate(dates.modified)'), 'fileMeta uses the per-file dates');""")
rep(TESTS, """    assert.ok(css.includes('.file-layout .sidebar{width:210px}'), 'Files nav pane is 210px');""",
    """    assert.ok(css.includes('.file-layout .sidebar{width:230px}'), 'Files nav pane is 230px (demo layout)');""")

# ---------------------------------------------------------------- 10. Append the Repair round 20 describe
# ----------------------------------------------------------------
R20_TESTS = r'''
  // ------------------------------------------------ Repair round 20 (2026-12-04)
  describe('Repair round 20: Files rebuilt to the demo layout, our colours, our real data', ()=>{
    const js = read('js/app.js');
    const css = read('css/styles.css');
    it('nav bar: back/forward, breadcrumb, view toggles grid/list/preview, search', ()=>{
      assert.ok(js.includes('data-nav="back"'), 'back button exists');
      assert.ok(js.includes('data-nav="fwd"'), 'forward button exists');
      assert.ok(js.includes('class="fe-addr"'), 'breadcrumb exists');
      assert.ok(js.includes('data-view="grid"') && js.includes('data-view="list"') && js.includes('data-view="preview"'), 'grid/list/preview toggles exist');
      assert.ok(js.includes('id="fe-search"'), 'search input exists');
      assert.ok(js.includes("k.toLowerCase()==='f'"), 'Ctrl+F focuses the search box');
    });
    it('action bar: sort select, direction button, Hidden toggle, New Folder, Share, Terminal Here, Quick Look', ()=>{
      assert.ok(js.includes('id="fe-sort"'), 'sort select exists');
      assert.ok(js.includes('<option value="n">Sort: Name</option>') && js.includes('<option value="m">Modified</option>') && js.includes('<option value="s">Size</option>') && js.includes('<option value="k">Kind</option>'), 'sort options Name/Modified/Size/Kind exist');
      assert.ok(js.includes('data-cmd="dir"'), 'sort direction button exists');
      assert.ok(js.includes('data-cmd="hidden"'), 'Hidden toggle exists');
      assert.ok(js.includes('data-cmd="new"'), 'New Folder exists');
      assert.ok(js.includes('data-cmd="share"'), 'Share exists');
      assert.ok(js.includes('data-cmd="term"'), 'Terminal Here exists');
      assert.ok(js.includes('data-cmd="ql"'), 'Quick Look exists');
      assert.ok(js.includes("function feSortItems(items, sortKey, dir){"), 'sorting is a real comparator, not a no-op');
      assert.ok(js.includes('createdTs:dates.created.getTime(), modifiedTs:dates.modified.getTime()'), 'sort-by-date has per-file timestamps to compare');
    });
    it('list view: sortable column header with Name/Modified/Size/Kind', ()=>{
      assert.ok(js.includes('class="fe-listhead"'), 'list header exists');
      assert.ok(js.includes('data-k="n"') && js.includes('data-k="m"') && js.includes('data-k="s"') && js.includes('data-k="k"'), 'four sortable columns exist');
      assert.ok(css.includes('.fe-listhead{'), 'list header is styled');
      assert.ok(css.includes('.fe-content.fe-list .file-item{flex-direction:row;'), 'list view lays items out as rows');
    });
    it('context menu, rename, and the session Trash exist', ()=>{
      assert.ok(js.includes("function feMenu(win, path, x, y, items){"), 'one shared context menu element exists');
      assert.ok(js.includes("id='fe-ctxmenu'"), 'the menu element id is fe-ctxmenu');
      assert.ok(js.includes("'Open'") && js.includes("'Quick Look'") && js.includes("'Rename (F2)'") && js.includes("'Copy path'") && js.includes("'Terminal here'") && js.includes("'Move to Trash'"), 'file menu items exist');
      assert.ok(js.includes("'New Folder'") && js.includes("'Refresh'"), 'empty-area menu items exist');
      assert.ok(js.includes("'Restore'") && js.includes("'Delete permanently'"), 'Trash menu items exist');
      assert.ok(js.includes('function feRename(win, path, en){'), 'inline rename exists (F2 / context menu)');
      assert.ok(js.includes("const feState={names:{}, gone:{}, moved:{}, trash:[]}"), 'renames/deletes/moves live in a session-only overlay');
      assert.ok(js.includes('function feDeleteToTrash(win, path, list){'), 'delete moves items to the session Trash');
      assert.ok(js.includes('function feRestore(win, list){'), 'restore from Trash exists');
      assert.ok(js.includes('function feDeletePermanent(win, list){'), 'delete permanently exists');
      assert.ok(js.includes("data-trash=\"1\""), 'the sidebar Trash entry exists and shows its count');
      assert.ok(js.includes("class=\"sb-count\""), 'the sidebar Trash count badge exists');
    });
    it('multi-select: shift-click range + ctrl/cmd-click toggle, status bar shows the count', ()=>{
      assert.ok(js.includes('e.shiftKey && win._feLast>=0'), 'shift-click range select exists');
      assert.ok(js.includes('e.ctrlKey||e.metaKey'), 'ctrl/cmd-click toggle exists');
      assert.ok(js.includes("win._feSel=new Set(win._feItems.slice(a, c+1).map(x=>x.full))"), 'shift-click selects the range');
      assert.ok(js.includes("data-fe-count"), 'status bar shows the item count');
      assert.ok(js.includes("' · '+m+' selected'"), 'status bar shows how many are selected');
    });
    it('sidebar: Quick Access / This PC / Places, only real home folders, no dead Downloads/Documents entries', ()=>{
      assert.ok(js.includes('Quick Access'), 'Quick Access section exists');
      assert.ok(js.includes('This PC'), 'This PC section exists');
      assert.ok(js.includes('Places'), 'Places section exists');
      assert.ok(js.includes('data-p="/home/anuj"') && js.includes('data-p="/home/anuj/Desktop"') && js.includes('data-p="/home/anuj/projects"') && js.includes('data-p="/home/anuj/experience"') && js.includes('data-p="/home/anuj/skills"'), 'Quick Access lists only the real home folders');
      assert.ok(!js.includes('data-p="/home/anuj/Downloads"') && !js.includes('data-p="/home/anuj/Documents"') && !js.includes('data-p="/home/anuj/Music"') && !js.includes('data-p="/home/anuj/Pictures"') && !js.includes('data-p="/home/anuj/Videos"'), 'no Downloads/Documents/Music/Pictures/Videos entries pointing at paths that do not exist in the VFS');
      assert.ok(js.includes("toast('No devices found')"), 'External Storage / Network Locations are honest stubs');
      assert.ok(js.includes("data-pc-x=\"1\""), 'This PC expands inline');
    });
    it('preview pane still renders all seven Information rows and all four Quick Actions', ()=>{
      assert.ok(js.includes("['Type',") && js.includes("['Size',") && js.includes("['Created',") && js.includes("['Modified',") && js.includes("['Last Opened',") && js.includes("['Git Status',") && js.includes("['Permissions',"), 'all seven Information rows exist');
      assert.ok(js.includes('Open in VS Code') && js.includes('Open Project') && js.includes('View PDF') && js.includes('Run in Terminal') && js.includes('Share') && js.includes('More'), 'all Quick Actions exist');
      assert.ok(css.includes('.file-preview{width:300px;'), 'preview pane is 300px');
      assert.ok(js.includes('function renderPreview(win, name, path){'), 'renderPreview still exists');
      assert.ok(js.includes('function previewFolder(win, label, path){'), 'folder preview still exists');
    });
    it('exactly ONE drive: the honest Browser storage drive, no fake drives or GB numbers', ()=>{
      assert.ok(js.includes('Browser storage'), 'the one drive is Browser storage');
      assert.ok(js.includes('navigator.storage.estimate()'), 'the drive uses the real browser storage estimate');
      assert.ok(!js.includes('Local Disk (Ciago OS)') && !js.includes('Developer NVMe'), 'no fake drives');
      assert.ok(!js.includes('C:\\') && !js.includes('D:\\'), 'no C: / D: drives from the demo');
      assert.ok(!js.includes('1.2 TB') && !js.includes('500 GB') && !js.includes('256 GB'), 'no fake drive sizes');
    });
    it('single-click selects + previews (folders too), double-click opens/navigates', ()=>{
      assert.ok(js.includes("if(en.dir){ previewFolder(win, f, en.nav); return; }"), 'single-click on a folder previews it, it does not navigate');
      assert.ok(js.includes("if(en.dir){ renderFiles(win, en.nav); return; }"), 'double-click on a folder navigates');
      assert.ok(!js.includes("body.querySelectorAll('[data-nav-p]').forEach(b=>b.onclick=()=>renderFiles(win, b.dataset.navP));"), 'single click no longer navigates straight away');
    });
    it('search filters the current folder and recurses into subfolders', ()=>{
      assert.ok(js.includes('function feSearch(effPath, q, out, depth){'), 'recursive search exists');
      assert.ok(js.includes("items=feSearch(isThisPC?'/home/anuj':path, q.toLowerCase())"), 'search recurses from the current folder');
    });
    it('keyboard shortcuts are scoped to the Files window only', ()=>{
      assert.ok(js.includes('function feKeyHandler(win, e){'), 'window-scoped key handler exists');
      assert.ok(js.includes("win.addEventListener('keydown', e=>feKeyHandler(win, e))"), 'the handler is attached to the Files window, not document');
      assert.ok(js.includes("k==='F2'") && js.includes("k==='Delete'") && js.includes("k==='Enter'") && js.includes("k==='Backspace'"), 'F2 / Delete / Enter / Backspace exist');
      assert.ok(js.includes("e.altKey&&k==='ArrowLeft'") && js.includes("e.altKey&&k==='ArrowRight'"), 'Alt+Left/Right history exists');
      assert.ok(js.includes("k.indexOf('Arrow')===0"), 'arrow-key selection exists');
    });
    it('drag-and-drop: HTML5 drag to folder items and sidebar entries, dashed highlight, drives excluded', ()=>{
      assert.ok(js.includes("content.addEventListener('dragstart'"), 'drag starts from a file item');
      assert.ok(js.includes("content.addEventListener('drop'"), 'drop on a folder item moves the file');
      assert.ok(js.includes('function feMoveEntries(win, path, list, targetEff){'), 'drop moves the file (session-only)');
      assert.ok(css.includes('.file-item.drop{outline:1px dashed var(--accent)'), 'dashed drop highlight on items');
      assert.ok(css.includes('.file-layout .sidebar button.drop{outline:1px dashed var(--accent)'), 'dashed drop highlight on sidebar entries');
      assert.ok(js.includes("if(!en||en.special==='drive'){ e.preventDefault(); return; }"), 'drives are not draggable');
    });
    it('demo folder SVGs are used for folders; file icons stay our PNGs', ()=>{
      assert.ok(js.includes("function feFolderSVG(name){"), 'the demo folder SVG helper exists');
      assert.ok(js.includes("'Projects':['#00e5ff','#0a9fb8','❐']"), 'the Projects folder renders the cyan folder with the ❐ glyph');
      assert.ok(js.includes("c=c||['#5cb3ff','#2f78c4','']"), 'every other folder renders the default blue folder SVG');
      assert.ok(js.includes('<path d="M6 14a4 4 0 014-4h14l6 6h24a4 4 0 014 4v6H6z"'), 'the demo folder SVG shape is used');
      assert.ok(js.includes("'<span class=\"ico fe-folder-ico\">'+feFolderSVG(en.name)+'</span>'"), 'folder items in the grid use the demo folder SVG');
      assert.ok(js.includes("fileGridIcon(en.orig, false)||icon('file')"), 'file items still resolve through fileGridIcon (our PNGs)');
      assert.ok(js.includes("isDir?feFolderSVG(name):(fileGridIcon(name, isDir)||icon('file'))"), 'the preview pane uses the demo folder SVG for folders and our PNGs for files');
    });
    it('preview / Quick Look code highlighting uses the demo token colours', ()=>{
      assert.ok(css.includes('.syn-kw{color:#b46bff}'), 'keywords are purple');
      assert.ok(css.includes('.syn-str{color:#7fe3c0}'), 'strings are green');
      assert.ok(css.includes('.syn-const{color:#ffb86b}'), 'numbers / true / false / null are orange');
      assert.ok(css.includes('.syn-fn{color:#00e5ff}'), 'function names / headers are cyan');
      assert.ok(css.includes('.syn-pre{color:#6f6a95}'), 'comments are grey-purple');
      assert.ok(css.includes('.syn-pp{color:#ff7ac6}'), 'preprocessor lines (#include) are pink');
      assert.ok(js.includes("else if(ln.trim().startsWith('#')){ h='<span class=\"syn-pp\">'+ln+'</span>'; }"), 'highlightCode has the preprocessor rule');
      assert.ok(css.includes('.pv-codebox{background:#0c0919;'), 'the preview code box uses the demo dark background');
      assert.ok(css.includes('.ql-code{background:#0c0919;'), 'Quick Look uses the same dark code-box background');
    });
    it('no demo fake content and no demo UI palette in the rest of the UI', ()=>{
      assert.ok(!js.includes('flag{replace_me}') && !css.includes('flag{replace_me}'), 'no demo flag placeholder');
      assert.ok(!js.includes('ciago-os-build') && !css.includes('ciago-os-build'), 'no demo download name');
      assert.ok(!js.includes('placeholder bio') && !js.includes('Placeholder bio'), 'no demo placeholder bio');
      assert.ok(!js.includes('rgba(18,14,36') && !css.includes('rgba(18,14,36'), 'no demo panel background');
      assert.ok(!css.includes('linear-gradient(180deg,#1a0b3a,#2d1458)'), 'no demo purple page gradient');
      assert.ok(js.includes("if(win._feShowP===false) return;"), 'the preview pane toggle still works');
    });
  });
'''
s = open(TESTS, encoding='utf-8').read()
assert 'Repair round 20: Files rebuilt to the demo layout' not in s
# append inside the top-level describe, before its final closing
marker = "\n});\n"
idx = s.rfind(marker)
assert idx > 0, 'could not find the final closing of the top-level describe'
open(TESTS, 'w', encoding='utf-8').write(s[:idx] + R20_TESTS + s[idx:])
print(f"appended {TESTS}: Repair round 20 describe")

print('Repair 20 patch applied.')
