#!/usr/bin/env python3
"""File Explorer layout rebuild (Image 4 structure, Image 3 dark-glass design):
toolbar (back/fwd/up/refresh/home) + address bar + search, command bar
(New Folder / Share / Terminal Here / Quick Look), grouped nav (Quick Access /
This PC / Places), This PC view (Devices and Drives with a real browser-storage
estimate + User Folders), status bar, session-only New Folder, Quick Look
fullscreen overlay (Space). Preview pane behaviour unchanged.
"""
import io

APP = 'js/app.js'
CSS = 'css/styles.css'
s = io.open(APP, encoding='utf-8').read()

# --- 1. session-only extra folders, declared just above renderFiles ---
anchor = 'function renderFiles(win, path){'
assert anchor in s
s = s.replace(anchor, 'const extraFolders={};\n' + anchor, 1)

# --- 2. replace the whole renderFiles with renderFiles + renderFilesBody ---
start = s.index('function renderFiles(win, path){')
end = s.index('/* ---------- Projects GUI ---------- */', start)

NEW = """function renderFiles(win, path){
  if(!win._feHist){ win._feHist=[path]; win._feIdx=0; }
  else if(win._feHist[win._feIdx]!==path){ win._feHist=win._feHist.slice(0, win._feIdx+1); win._feHist.push(path); win._feIdx=win._feIdx+1; }
  renderFilesBody(win, path);
}
function isDirItem(f, path){
  if(f==='.ssh') return true;
  if((extraFolders[path]||[]).includes(f)) return true;
  return Object.prototype.hasOwnProperty.call(VFS, path+'/'+f);
}
function renderFilesBody(win, path){
  const body = win.querySelector('.win-body');
  const isThisPC = path==='thispc';
  const items = isThisPC ? [] : fileList(path).concat(extraFolders[path]||[]);
  const rel = path.indexOf('/home/anuj')===0 ? path.slice('/home/anuj'.length) : null;
  const segs = rel===null ? path.split('/').filter(Boolean) : rel.split('/').filter(Boolean);
  let addr = isThisPC ? '<span>This PC</span>'
    : '<button data-addr="/home/anuj">Home</button>' + segs.map((sg,i)=>'<span class="fe-sep">›</span><button data-addr="'+esc((rel===null?'/':'/home/anuj/')+segs.slice(0,i+1).join('/'))+'">'+esc(sg)+'</button>').join('');
  if(rel===null && !isThisPC) addr = '<button data-addr="thispc">This PC</button><span class="fe-sep">›</span>' + addr;
  const gridItems = items.map(f=>{ const isDir=isDirItem(f, path); return '<button class="file-item" data-f="'+esc(f)+'"><span class="ico">'+(isDir?icon('folder'):(f.endsWith('.pdf')?icon('doc'):icon('file')))+'</span><span class="nm">'+esc(f)+(f.startsWith('.')?' (hidden)':'')+'</span></button>'; }).join('');
  const thispc = '<div class="fe-sec"><div class="fe-sec-h">Devices and Drives</div><div class="fe-drive"><span class="fe-drive-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="2" y="7" width="20" height="10" rx="2"/><circle cx="6" cy="12" r="1.4" fill="currentColor" stroke="none"/><line x1="10" y1="12" x2="19" y2="12"/></svg></span><span class="fe-drive-txt"><b>Browser storage</b><i class="fe-drive-bar"><i data-storage-bar style="width:0%"></i></i><em data-storage>Checking storage…</em></span></div></div>'
    +'<div class="fe-sec"><div class="fe-sec-h">User Folders</div><div class="file-grid">'
    +[['Home','/home/anuj'],['Projects','/home/anuj/projects'],['Desktop','/home/anuj/Desktop'],['Experience','/home/anuj/experience'],['Skills','/home/anuj/skills']].map(([l,p])=>'<button class="file-item" data-nav-p="'+esc(p)+'"><span class="ico">'+icon('folder')+'</span><span class="nm">'+l+'</span></button>').join('')
    +'<button class="file-item" data-nav-resume="1"><span class="ico">'+icon('doc')+'</span><span class="nm">Anuj_Resume.pdf</span></button></div></div>';
  body.innerHTML = '<div class="file-layout"><nav class="sidebar" aria-label="File locations"><div class="sb-h">Quick Access</div>'
    +'<button data-p="/home/anuj">'+icon('home')+' Home</button><button data-p="/home/anuj/Desktop">'+icon('folder')+' Desktop</button><button data-p="/home/anuj">'+icon('doc')+' Documents</button><button data-p="/home/anuj/projects">'+icon('folder')+' Projects</button>'
    +'<div class="sb-h">This PC</div><button data-thispc="1">'+icon('folder')+' This PC</button>'
    +'<div class="sb-h">Places</div><button data-p="/root">'+icon('folder')+' /root</button><button data-p="/etc">'+icon('folder')+' /etc</button><button data-p="/var">'+icon('folder')+' /var</button><button data-trash="1">'+icon('trash')+' Trash</button></nav>'
    +'<div class="file-main"><div class="fe-toolbar"><button class="fe-tbtn" data-nav="back" aria-label="Back">‹</button><button class="fe-tbtn" data-nav="fwd" aria-label="Forward">›</button><button class="fe-tbtn" data-nav="up" aria-label="Up">↑</button><button class="fe-tbtn" data-nav="refresh" aria-label="Refresh">⟳</button><button class="fe-tbtn" data-nav="home" aria-label="Home">⌂</button><div class="fe-addr">'+addr+'</div><input class="fe-search" id="fe-search" type="search" placeholder="Search" aria-label="Search this folder"></div>'
    +'<div class="fe-cmdbar"><button class="btn small" data-cmd="new">'+icon('folder')+' New Folder</button><button class="btn small" data-cmd="share">'+icon('code')+' Share</button><button class="btn small" data-cmd="term">'+icon('terminal')+' Terminal Here</button><button class="btn small" data-cmd="ql">'+icon('search')+' Quick Look (Space)</button></div>'
    +'<div class="fe-content">'+(isThisPC?thispc:'<div class="file-grid">'+(gridItems||'<p class="muted fe-empty">This folder is empty.</p>')+'</div>')+'</div>'
    +'<div class="fe-status"><span>'+(isThisPC?'This PC':items.length+' item'+(items.length===1?'':'s'))+'</span><span class="fe-sel"></span></div></div>'
    +'<aside id="file-preview" class="file-preview" hidden><p class="pv-empty">Select a file to preview it here.</p></aside></div>';
  win.querySelector('.win-title-text').textContent = 'Files — '+(isThisPC?'This PC':path);
  const backBtn=body.querySelector('[data-nav="back"]'), fwdBtn=body.querySelector('[data-nav="fwd"]');
  if(backBtn) backBtn.disabled=win._feIdx<=0;
  if(fwdBtn) fwdBtn.disabled=win._feIdx>=(win._feHist.length-1);
  if(backBtn) backBtn.onclick=()=>{ if(win._feIdx>0){ win._feIdx--; renderFilesBody(win, win._feHist[win._feIdx]); } };
  if(fwdBtn) fwdBtn.onclick=()=>{ if(win._feIdx<win._feHist.length-1){ win._feIdx++; renderFilesBody(win, win._feHist[win._feIdx]); } };
  const upBtn=body.querySelector('[data-nav="up"]');
  if(upBtn) upBtn.onclick=()=>{ if(isThisPC) return; if(path==='/home/anuj'){ renderFiles(win,'thispc'); return; } const i=path.lastIndexOf('/'); renderFiles(win, i>0?path.slice(0,i):'/home/anuj'); };
  const refBtn=body.querySelector('[data-nav="refresh"]');
  if(refBtn) refBtn.onclick=()=>renderFilesBody(win, path);
  const homeBtn=body.querySelector('[data-nav="home"]');
  if(homeBtn) homeBtn.onclick=()=>renderFiles(win,'/home/anuj');
  body.querySelectorAll('[data-addr]').forEach(b=>b.onclick=()=>renderFiles(win, b.dataset.addr));
  body.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>renderFiles(win, b.dataset.p));
  body.querySelectorAll('[data-thispc]').forEach(b=>b.onclick=()=>renderFiles(win,'thispc'));
  body.querySelectorAll('[data-trash]').forEach(b=>b.onclick=()=>openTrash());
  body.querySelectorAll('[data-nav-p]').forEach(b=>b.onclick=()=>renderFiles(win, b.dataset.navP));
  body.querySelectorAll('[data-nav-resume]').forEach(b=>b.onclick=()=>openResume());
  const search=body.querySelector('#fe-search');
  if(search) search.oninput=()=>{ const q=search.value.toLowerCase(); body.querySelectorAll('.file-grid .file-item').forEach(it=>{ it.style.display=it.textContent.toLowerCase().includes(q)?'':'none'; }); };
  const cmdNew=body.querySelector('[data-cmd="new"]');
  if(cmdNew) cmdNew.onclick=()=>{ if(isThisPC){ toast('Pick a folder first — New Folder works inside a folder.'); return; } const list=extraFolders[path]=extraFolders[path]||[]; let n='New Folder', i=2; while(fileList(path).includes(n)||list.includes(n)){ n='New Folder ('+(i++)+')'; } list.push(n); renderFiles(win, path); toast('Folder "'+n+'" created (this session).'); };
  const cmdShare=body.querySelector('[data-cmd="share"]');
  if(cmdShare) cmdShare.onclick=()=>{ const txt='Ciago OS — '+(isThisPC?'This PC':path); if(navigator.clipboard) navigator.clipboard.writeText(txt).then(()=>toast('Copied "'+txt+'" to the clipboard.')); else toast(txt); };
  const cmdTerm=body.querySelector('[data-cmd="term"]');
  if(cmdTerm) cmdTerm.onclick=()=>openTerminal();
  const cmdQl=body.querySelector('[data-cmd="ql"]');
  if(cmdQl) cmdQl.onclick=()=>{ const sel=body.querySelector('.file-item.selected'); if(!sel){ toast('Select a file first.'); return; } openQuickLook(sel.dataset.f, path); };
  if(isThisPC && navigator.storage && navigator.storage.estimate){
    navigator.storage.estimate().then(e=>{ const bar=body.querySelector('[data-storage-bar]'), lab=body.querySelector('[data-storage]'); if(!bar||!lab) return; const used=e.usage||0, quota=e.quota||0; const pct=quota?Math.min(100, Math.round(used/quota*100)):0; bar.style.width=pct+'%'; lab.textContent=(used/1048576).toFixed(1)+' MB of '+(quota/1073741824).toFixed(1)+' GB used — real browser storage estimate.'; }).catch(()=>{ const lab=body.querySelector('[data-storage]'); if(lab) lab.textContent='Storage estimate unavailable in this browser.'; });
  }
  const grid=body.querySelector('.file-grid');
  if(grid){
    grid.addEventListener('click', e=>{ if(e.target===grid){ body.querySelectorAll('.file-item').forEach(x=>x.classList.remove('selected')); const pane=win.querySelector('#file-preview'); if(pane) pane.hidden=true; const sel=body.querySelector('.fe-sel'); if(sel) sel.textContent=''; } });
    grid.addEventListener('keydown', e=>{ if(e.key===' '){ const sel=body.querySelector('.file-item.selected'); if(sel && !isDirItem(sel.dataset.f, path)){ e.preventDefault(); openQuickLook(sel.dataset.f, path); } } });
  }
  body.querySelectorAll('[data-f]').forEach(b=>{
    const f=b.dataset.f;
    b.onclick=()=>{
      body.querySelectorAll('.file-item').forEach(x=>x.classList.toggle('selected', x===b));
      if(isDirItem(f, path)){ renderFiles(win, path+'/'+f); return; }
      renderPreview(win, f, path);
      const sel=body.querySelector('.fe-sel'); if(sel){ const m=fileMeta(f, path); sel.textContent=f+' · '+m.size; }
    };
    b.ondblclick=()=>{
      if(f==='Anuj_Resume.pdf'){ openResume(); return; }
      if(f==='guestbook.log'){ openGuestbook(); return; }
      if(f.endsWith('.md')){ const pr=D.projects.find(x=>x.slug+'.md'===f); if(pr){ openProject(pr.slug); return; } }
    };
  });
}
function openQuickLook(name, path){
  closeQuickLook();
  const m=fileMeta(name, path);
  const ov=document.createElement('div'); ov.id='quicklook'; ov.className='ql-overlay'; ov.setAttribute('role','dialog'); ov.setAttribute('aria-label','Quick Look — '+name);
  ov.innerHTML='<div class="ql-box"><button class="ql-close" aria-label="Close Quick Look">✕</button><div class="ql-head"><span class="pv-ico">'+icon('file')+'</span><div><b>'+esc(name)+'</b><span>'+esc(m.type)+' — '+esc(m.size)+'</span></div></div><div class="ql-code"><pre>'+highlightCode(fileContent(name, path), name)+'</pre></div></div>';
  ov.addEventListener('click', e=>{ if(e.target===ov || e.target.closest('.ql-close')) closeQuickLook(); });
  document.body.appendChild(ov);
  const c=ov.querySelector('.ql-close'); if(c) c.focus();
}
function closeQuickLook(){ const ov=document.getElementById('quicklook'); if(ov) ov.remove(); }
"""

s = s[:start] + NEW + s[end:]

# --- 3. Escape closes Quick Look too ---
old_esc = "if(e.key==='Escape'){ $('#search-overlay').classList.remove('on'); hideCcPanel(); hideCalPopover(); hideAppGrid(); hideNotifBar(); }"
assert old_esc in s
s = s.replace(old_esc, "if(e.key==='Escape'){ $('#search-overlay').classList.remove('on'); hideCcPanel(); hideCalPopover(); hideAppGrid(); hideNotifBar(); closeQuickLook(); }", 1)

io.open(APP, 'w', encoding='utf-8').write(s)

css = io.open(CSS, encoding='utf-8').read()
assert '.fe-toolbar{' not in css
css += """
/* File Explorer layout (Image 4 structure, Image 3 dark-glass design) */
.file-layout .sidebar{width:210px}
.sb-h{font-size:11px;font-weight:700;color:var(--text-secondary);text-transform:uppercase;letter-spacing:.5px;margin:12px 8px 4px}
.sb-h:first-child{margin-top:2px}
.file-main{display:flex;flex-direction:column;overflow:hidden}
.fe-toolbar{display:flex;align-items:center;gap:6px;margin-bottom:10px}
.fe-tbtn{width:30px;height:30px;flex:none;border-radius:8px;background:transparent;border:1px solid transparent;color:var(--text);cursor:pointer;font-size:15px;line-height:1}
.fe-tbtn:hover{background:rgba(255,255,255,.08)}
.fe-tbtn:focus-visible{outline:2px solid var(--green);outline-offset:1px}
.fe-tbtn:disabled{opacity:.35;cursor:default}
.fe-addr{flex:1;min-width:0;display:flex;align-items:center;gap:2px;background:rgba(255,255,255,.06);border:1px solid var(--border);border-radius:8px;padding:5px 10px;font-size:13px;overflow:hidden;white-space:nowrap}
.fe-addr button{background:none;border:0;color:var(--text);cursor:pointer;font-size:13px;padding:2px 4px;border-radius:4px}
.fe-addr button:hover{background:rgba(255,255,255,.12)}
.fe-addr .fe-sep{color:var(--muted)}
.fe-search{width:170px;flex:none}
.fe-cmdbar{display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap}
.fe-content{flex:1;min-height:0;overflow:auto}
.fe-status{display:flex;justify-content:space-between;gap:12px;padding:8px 4px 0;border-top:1px solid var(--divider);margin-top:10px;font-size:12px;color:var(--muted)}
.fe-sec-h{font-size:13px;font-weight:700;color:var(--text);margin:14px 0 8px}
.fe-sec-h:first-child{margin-top:0}
.fe-drive{display:flex;gap:12px;align-items:center;background:rgba(255,255,255,.05);border:1px solid var(--border);border-radius:12px;padding:12px 14px;max-width:420px}
.fe-drive-ico svg{width:40px;height:40px;color:var(--text-secondary)}
.fe-drive-txt{flex:1;min-width:0}
.fe-drive-txt b{display:block;font-size:14px}
.fe-drive-bar{display:block;height:6px;background:rgba(255,255,255,.12);border-radius:999px;margin:6px 0;overflow:hidden}
.fe-drive-bar i{display:block;height:100%;background:var(--green)}
.fe-drive-txt em{font-style:normal;font-size:12px;color:var(--muted)}
.fe-empty{color:var(--muted)}
.ql-overlay{position:fixed;inset:0;z-index:9000;background:rgba(10,10,10,.85);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);display:flex;align-items:center;justify-content:center;padding:24px}
.ql-box{width:min(860px,94vw);max-height:calc(100vh - 48px);background:#1D1F26;border:1px solid rgba(255,255,255,.16);border-radius:14px;padding:16px;overflow:auto;position:relative}
.ql-close{position:absolute;top:10px;right:10px;width:30px;height:30px;border-radius:50%;border:0;background:rgba(255,255,255,.12);color:var(--text);cursor:pointer;font-size:14px}
.ql-close:hover{background:rgba(255,255,255,.22)}
.ql-head{display:flex;align-items:center;gap:10px;margin-bottom:12px}
.ql-head b{display:block;font-size:15px}
.ql-head span{font-size:12px;color:var(--muted)}
.ql-code{background:#2C333D;border-radius:8px;padding:12px;overflow:auto}
.ql-code pre{margin:0;font-size:12.5px;line-height:1.5;white-space:pre-wrap}
"""
io.open(CSS, 'w', encoding='utf-8').write(css)
print('file explorer done')
