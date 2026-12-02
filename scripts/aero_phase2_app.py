#!/usr/bin/env python3
"""Aero Phase 2 JS patch: (1) windows honour their requested size, (2) toasts are
transient only + notify dedupes + demo notifications removed, (3) traffic lights
on the left of every window, (4) Files side preview pane.
Run from ~/workspace/ciago-os-portfolio."""
import re, sys

P = 'js/app.js'
s = open(P).read()
def rep(old, new, count=1, optional=False):
    global s
    n = s.count(old)
    if n == 0:
        if optional:
            print('SKIP (optional):', old[:70].replace('\n','\\n')); return
        print('FAIL: not found:', old[:90].replace('\n','\\n')); sys.exit(1)
    if n != count:
        print(f'FAIL: found {n}x, expected {count}x:', old[:90].replace('\n','\\n')); sys.exit(1)
    s = s.replace(old, new)
    print('ok:', old[:60].replace('\n','\\n'))

# ---------- Fix 2: toasts are transient; notify dedupes; no seeded demos ----------
# Remove the seeded demo notifications block entirely.
rep("""if(!localStorage.getItem('ciago_notifs_seeded')&&NOTIFS.length===0){
  NOTIFS=[
    {t:Date.now(), title:'File Operations', body:'All file operations have been completed', icon:'folder', category:'files'},
    {t:Date.now()-5*60*1000, title:'Software Updates Downloaded', body:'Software updates have been downloaded and are ready to install', icon:'refresh', category:'software'},
  ]; saveNotifs(); localStorage.setItem('ciago_notifs_seeded','1');
}""",
"""// No seeded demo notifications: the notification list holds only real events.
// One-time cleanup for browsers that already got the two seeded demos.
(function(){ const DEMO=new Set(['File Operations|All file operations have been completed','Software Updates Downloaded|Software updates have been downloaded and are ready to install']); const before=NOTIFS.length; NOTIFS=NOTIFS.filter(n=>!DEMO.has(n.title+'|'+n.body)); if(NOTIFS.length!==before) saveNotifs(); try{ localStorage.removeItem('ciago_notifs_seeded'); }catch(e){} })();""")

# notify(): dedupe by title+body so a repeated event (e.g. "Edge connected" on
# every login) is stored once, not once per visit.
rep("""function notify(o){
  const n={t:Date.now(), title:o.title||'', body:o.body||'', icon:o.icon||'bell', category:o.category||'system'};
  NOTIFS.unshift(n); NOTIFS=NOTIFS.slice(0,20); saveNotifs();""",
"""function notify(o){
  const n={t:Date.now(), title:o.title||'', body:o.body||'', icon:o.icon||'bell', category:o.category||'system'};
  if(NOTIFS.some(x=>x.title===n.title && x.body===n.body)) return showToastEl(n);
  NOTIFS.unshift(n); NOTIFS=NOTIFS.slice(0,20); saveNotifs();""")

# Split the toast element out so toast() can show one without saving a notification.
rep("""  if(dndOn()) return;
  const box=document.getElementById('toasts'); if(!box) return;
  const t=document.createElement('div'); t.className='toast';
  t.innerHTML='<span>'+icon(n.icon)+'</span><div><b>'+esc(n.title)+'</b>'+(n.body?'<span>'+esc(n.body)+'</span>':'')+'</div>';
  box.appendChild(t); setTimeout(()=>{ if(t.parentNode) t.remove(); }, 5000);
  t.onclick=()=>t.remove();
}
function toast(m){ notify({title:m, body:'', icon:'bell', category:'system'}); }""",
"""  showToastEl(n);
}
function showToastEl(n){
  if(dndOn()) return;
  const box=document.getElementById('toasts'); if(!box) return;
  const t=document.createElement('div'); t.className='toast';
  t.innerHTML='<span>'+icon(n.icon)+'</span><div><b>'+esc(n.title)+'</b>'+(n.body?'<span>'+esc(n.body)+'</span>':'')+'</div>';
  box.appendChild(t); setTimeout(()=>{ if(t.parentNode) t.remove(); }, 5000);
  t.onclick=()=>t.remove();
}
function toast(m){ showToastEl({title:m, body:'', icon:'bell', category:'system'}); }""")

# ---------- Fix 1: windows honour their requested size ----------
rep("  let W=smallWin?(w||Math.round(frameW*0.8)):Math.round(frameW*0.8), H=smallWin?(h||Math.round((innerHeight-36)*0.8)):Math.round((innerHeight-36)*0.8);",
    "  const availH=innerHeight-60; /* Aero: no top bar, only the 60px taskbar below */\n  let W=w?Math.max(320,Math.min(w,innerWidth-16)):Math.round(frameW*0.8), H=h?Math.max(200,Math.min(h,availH-16)):Math.round(availH*0.8);")
rep("  el.style.left=Math.max(0,Math.round((((dual&&!smallWin)?innerWidth/2:innerWidth)-W)/2))+'px'; el.style.top=Math.round(Math.max(0,(innerHeight-36-91-H)/2))+'px'; winCount++;",
    "  el.style.left=Math.max(0,Math.round((((dual&&!smallWin)?innerWidth/2:innerWidth)-W)/2))+'px'; el.style.top=Math.round(Math.max(0,(availH-H)/2))+'px'; winCount++;")

# ---------- Traffic lights on the left (close, min, max) ----------
rep("  el.innerHTML='<div class=\"win-title\"><span class=\"win-title-text\">'+esc(title)+'</span><span class=\"win-btns\"><button data-a=\"min\" title=\"Minimize\" class=\"min\" aria-label=\"Minimize\">'+icon('winMin')+'</button> <button data-a=\"max\" title=\"Maximize\" class=\"max\" aria-label=\"Maximize\">'+icon('winMax')+'</button> <button data-a=\"close\" title=\"Close\" class=\"close\" aria-label=\"Close\">'+icon('winClose')+'</button></span></div><div class=\"win-body\">'+html+'</div><div class=\"win-resize\" title=\"Drag to resize\"></div>';",
    "  el.innerHTML='<div class=\"win-title\"><span class=\"win-btns\"><button data-a=\"close\" title=\"Close\" class=\"close\" aria-label=\"Close\"></button><button data-a=\"min\" title=\"Minimize\" class=\"min\" aria-label=\"Minimize\"></button><button data-a=\"max\" title=\"Maximize\" class=\"max\" aria-label=\"Maximize\"></button></span><span class=\"win-title-text\">'+esc(title)+'</span></div><div class=\"win-body\">'+html+'</div><div class=\"win-resize\" title=\"Drag to resize\"></div>';")

# ---------- Files preview pane ----------
# Add the metadata + highlighter + preview renderer right before openFiles.
rep("""function openFiles(path){
  path = path||'/home/anuj';
  const win = openWindow('files','File Manager — '+path, '', 720, 460);
  renderFiles(win, path);
}""",
"""/* ---------- Files preview pane (Aero) ---------- */
function fileTypeLabel(name){
  if(name==='projects') return 'Folder';
  const ext=(name.split('.').pop()||'').toLowerCase();
  return {cpp:'C++ Source File',h:'C++ Header',c:'C Source File',py:'Python Source File',js:'JavaScript Source File',json:'JSON Document',md:'Markdown Document',txt:'Text Document',log:'Log File',pdf:'PDF Document',html:'HTML Document',css:'CSS Stylesheet',sh:'Shell Script'}[ext]||'Document';
}
function fileMeta(name, path){
  const content=fileContent(name, path);
  const bytes=new Blob([content]).size;
  const size=bytes<1024?bytes+' B':(bytes/1024).toFixed(1)+' KB ('+bytes.toLocaleString('en-IN')+' bytes)';
  const now=new Date();
  const time=now.toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hour12:true});
  return {type:fileTypeLabel(name), size, created:'Nov 29, 2026', modified:'Today, '+time, opened:'Today, '+time, git:'main', perms:'-rw-r--r--'};
}
function highlightCode(code, name){
  const ext=(name.split('.').pop()||'').toLowerCase();
  const lines=esc(code).split('\\n');
  const hi=lines.map((ln,i)=>{
    let h=ln;
    if(ext==='json'){ h=h.replace(/(&quot;[^&]*?&quot;)(\\s*:)?/g,(m,q,c)=>c?'<span class="syn-kw">'+q+'</span>'+c:'<span class="syn-str">'+q+'</span>'); h=h.replace(/\\b(true|false|null)\\b/g,'<span class="syn-const">$1</span>'); h=h.replace(/\\b(-?\\d+(\\.\\d+)?)\\b/g,'<span class="syn-const">$1</span>'); }
    else if(ext==='md'){ h=h.replace(/^(#{1,6}\\s.*)$/,'<span class="syn-fn">$1</span>'); h=h.replace(/\\*\\*([^*]+)\\*\\*/g,'<span class="syn-fn">$1</span>'); }
    else { h=h.replace(/\\/\\/.*$/,'<span class="syn-pre">$&</span>'); h=h.replace(/(&quot;[^&]*?&quot;|'[^']*?')/g,'<span class="syn-str">$1</span>'); h=h.replace(/\\b(int|return|if|else|for|while|const|let|var|function|class|import|from|export|def|print|include)\\b/g,'<span class="syn-kw">$1</span>'); h=h.replace(/\\b(true|false|null)\\b/g,'<span class="syn-const">$1</span>'); }
    return '<span class="pv-ln">'+(i+1)+'</span><span class="pv-code">'+h+'</span>';
  }).join('\\n');
  return hi;
}
function renderPreview(win, name, path){
  const pane=win.querySelector('#file-preview'); if(!pane) return;
  const meta=fileMeta(name, path);
  const content=fileContent(name, path);
  const isDir=name==='projects';
  const rows=[['Type',meta.type],['Size',meta.size],['Created',meta.created],['Modified',meta.modified],['Last Opened',meta.opened],['Git Status','<span class="pv-gitdot"></span> '+esc(meta.git)],['Permissions',meta.perms]];
  pane.innerHTML='<div class="pv-codebox"><pre>'+highlightCode(content, name)+'</pre></div>'
    +'<div class="pv-head"><span class="pv-ico">'+(isDir?icon('folder'):icon('file'))+'</span><div><b>'+esc(name)+'</b><span>'+esc(meta.type)+' — '+esc(meta.size)+'</span></div></div>'
    +'<h3>Information</h3><div class="pv-info">'+rows.map(([k,v])=>'<div class="pv-row"><span>'+k+'</span><span>'+v+'</span></div>').join('')+'</div>'
    +'<h3>Quick Actions</h3><div class="pv-actions"><button class="btn small" data-act="vscode">Open in VS Code</button><button class="btn small" data-act="term">Run in Terminal</button><button class="btn small" data-act="share">Share</button><button class="btn small" data-act="more">More</button></div>'
    +'<p class="pv-hint">Press Space to Quick Look fullscreen</p>';
  pane.querySelector('[data-act="vscode"]').onclick=()=>{ const blob=new Blob([content],{type:'text/plain'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href), 5000); toast('Downloaded '+name+' — open it in VS Code.'); };
  pane.querySelector('[data-act="term"]').onclick=()=>{ openTerminal(); const out=document.querySelector('#term-out'); if(out){ print(out, '\\n$ cat '+name+'\\n'+content+'\\n'); out.scrollTop=out.scrollHeight; } };
  pane.querySelector('[data-act="share"]').onclick=()=>{ if(navigator.clipboard) navigator.clipboard.writeText(content).then(()=>toast('Copied '+name+' to the clipboard.')); else toast('Clipboard unavailable in this browser.'); };
  pane.querySelector('[data-act="more"]').onclick=()=>{ const blob=new Blob([content],{type:'text/plain'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href), 5000); toast('Downloaded '+name+'.'); };
}
function openFiles(path){
  path = path||'/home/anuj';
  const win = openWindow('files','File Manager — '+path, '', 860, 520);
  renderFiles(win, path);
}""")

# renderFiles: add the preview pane column and wire file clicks to it.
rep("  body.innerHTML = '<div class=\"file-layout\"><div class=\"sidebar\"><button data-p=\"/home/anuj\">'+icon('home')+' Home</button><button data-p=\"/home/anuj/projects\">'+icon('folder')+' projects</button><button data-resume=\"1\">'+icon('doc')+' Anuj_Resume.pdf</button></div><div class=\"file-main\"><div class=\"crumbs\">'+esc(path)+' &nbsp; <button class=\"btn small ghost\" data-up=\"1\">↑ Up</button></div><div class=\"file-grid\">'+ items.map(f=>{ const isDir = f==='projects'; const isHidden=f.startsWith('.'); return '<button class=\"file-item\" data-f=\"'+esc(f)+'\"><span class=\"ico\">'+(isDir?icon('folder'):(f.endsWith('.pdf')?icon('doc'):icon('file')))+'</span><span class=\"nm\">'+esc(f)+(isHidden?' (hidden)':'')+'</span></button>'; }).join('') +'</div><div id=\"file-view\" style=\"margin-top:12px\"></div></div></div>';",
    "  body.innerHTML = '<div class=\"file-layout\"><div class=\"sidebar\"><button data-p=\"/home/anuj\">'+icon('home')+' Home</button><button data-p=\"/home/anuj/projects\">'+icon('folder')+' projects</button><button data-resume=\"1\">'+icon('doc')+' Anuj_Resume.pdf</button></div><div class=\"file-main\"><div class=\"crumbs\">'+esc(path)+' &nbsp; <button class=\"btn small ghost\" data-up=\"1\">↑ Up</button></div><div class=\"file-grid\">'+ items.map(f=>{ const isDir = f==='projects'; const isHidden=f.startsWith('.'); return '<button class=\"file-item\" data-f=\"'+esc(f)+'\"><span class=\"ico\">'+(isDir?icon('folder'):(f.endsWith('.pdf')?icon('doc'):icon('file')))+'</span><span class=\"nm\">'+esc(f)+(isHidden?' (hidden)':'')+'</span></button>'; }).join('') +'</div></div><aside id=\"file-preview\" class=\"file-preview\"><p class=\"pv-empty\">Select a file to preview it here.</p></aside></div>';")
rep("""  body.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{
    const f=b.dataset.f; const view=body.querySelector('#file-view');
    if(f==='projects'){ renderFiles(win,'/home/anuj/projects'); return; }
    if(f==='Anuj_Resume.pdf'){ view.innerHTML='<h3>Anuj_Resume.pdf</h3><p>Resume (PDF, in public/Anuj_Resume.pdf).</p><a class="btn" href="public/Anuj_Resume.pdf" target="_blank" rel="noopener">View / Download PDF</a>'; return; }
    if(f==='guestbook.log'){ openGuestbook(); return; }
    if(f.endsWith('.md')){ const pr=D.projects.find(x=>x.slug+'.md'===f); if(pr){ openProject(pr.slug); return; } }
    view.innerHTML='<h3>'+esc(f)+'</h3><pre style="white-space:pre-wrap;line-height:1.5">'+esc(fileContent(f,path))+'</pre>';
  });""",
"""  body.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{
    const f=b.dataset.f;
    body.querySelectorAll('.file-item').forEach(x=>x.classList.toggle('selected', x===b));
    if(f==='projects'){ renderFiles(win,'/home/anuj/projects'); return; }
    if(f==='Anuj_Resume.pdf'){ openResume(); return; }
    if(f==='guestbook.log'){ openGuestbook(); return; }
    if(f.endsWith('.md')){ const pr=D.projects.find(x=>x.slug+'.md'===f); if(pr){ openProject(pr.slug); return; } }
    renderPreview(win, f, path);
  });""")

open(P, 'w').write(s)
print('PATCH OK — app.js updated')
