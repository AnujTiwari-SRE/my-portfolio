const CODE_LANGS={js:'JavaScript',jsx:'JavaScript',ts:'TypeScript',tsx:'TypeScript',py:'Python',go:'Go',rs:'Rust',json:'JSON',yaml:'YAML',yml:'YAML',html:'HTML',css:'CSS',md:'Markdown'};
function codeLangOf(file){ const ext=(file||'').split('.').pop().toLowerCase(); return CODE_LANGS[ext]||'Text'; }
/* CodeMirror language key for a file (null when CodeMirror has no
   language for it — the editor then uses plain text). */
function codeLangKeyOf(file){
  const ext=(file||'').split('.').pop().toLowerCase();
  if(typeof window==='undefined'||!window.CM6||!window.CM6.langs) return (ext in {js:1,jsx:1,ts:1,tsx:1,py:1,go:1,rs:1,json:1,html:1,css:1,md:1,yaml:1,yml:1})?ext:null;
  return window.CM6.langs[ext]?ext:null;
}

/* --- Editor state (pure — no DOM, so the runtime check can eval it) --- */
const CODE_STORE_KEY='ciago_code_files';
const CODE_TABS_KEY='ciago_code_tabs';
const CODE_ACTIVE_KEY='ciago_code_active';
const CODE_DELETED_KEY='ciago_code_deleted';
const CODE_SETTINGS_KEY='ciago_code_settings';
const CODE_LOCAL_SLUG='local';
function codeSampleContent(slug, file){ const p=CODE_SAMPLES[slug]; return p&&p[file]!=null?p[file]:''; }
function codeStoreRead(){
  try{ const s=JSON.parse(localStorage.getItem(CODE_STORE_KEY)||'{}'); return (s&&typeof s==='object')?s:{}; }catch(e){ return {}; }
}
function codeStoreWrite(store){ try{ localStorage.setItem(CODE_STORE_KEY, JSON.stringify(store)); }catch(e){} }
function codeDeletedRead(){
  try{ const s=JSON.parse(localStorage.getItem(CODE_DELETED_KEY)||'[]'); return Array.isArray(s)?s:[]; }catch(e){ return []; }
}
function codeDeletedWrite(list){ try{ localStorage.setItem(CODE_DELETED_KEY, JSON.stringify(list)); }catch(e){} }
function codeGetContent(slug, file){
  const store=codeStoreRead();
  const key=slug+'/'+file;
  return store[key]!=null?store[key]:codeSampleContent(slug, file);
}
function codeSaveContent(slug, file, text){
  const store=codeStoreRead();
  store[slug+'/'+file]=text;
  codeStoreWrite(store);
}
/* Deleting a sample file only hides it (Reset Workspace restores it);
   deleting a local file removes its stored content. */
function codeDeleteFile(slug, file){
  const key=slug+'/'+file;
  const del=codeDeletedRead(); if(!del.includes(key)){ del.push(key); codeDeletedWrite(del); }
  const store=codeStoreRead(); if(store[key]!=null){ delete store[key]; codeStoreWrite(store); }
}
function codeRestoreFile(slug, file){ const key=slug+'/'+file; codeDeletedWrite(codeDeletedRead().filter(k=>k!==key)); }
function codeCreateFile(slug, file, content){
  const key=slug+'/'+file;
  codeRestoreFile(slug, file);
  const store=codeStoreRead(); store[key]=(content==null?'':content); codeStoreWrite(store);
  return key;
}
function codeRenameFile(slug, oldFile, newFile){
  const oldKey=slug+'/'+oldFile, newKey=slug+'/'+newFile;
  if(oldKey===newKey) return newKey;
  const content=codeGetContent(slug, oldFile);
  codeCreateFile(slug, newFile, content);
  codeDeleteFile(slug, oldFile);
  return newKey;
}
/* Workspace file list: Local Files first, then the 10 real projects.
   Sample files minus deleted, plus created/edited files stored under
   that slug. Files are sorted, as in VS Code. */
function codeWorkspaceList(){
  const store=codeStoreRead(), deleted=codeDeletedRead();
  const out=[];
  const localFiles=Object.keys(store).filter(k=>k.indexOf(CODE_LOCAL_SLUG+'/')===0 && !deleted.includes(k)).map(k=>k.slice(CODE_LOCAL_SLUG.length+1));
  out.push({slug:CODE_LOCAL_SLUG, name:'Local Files', files:localFiles.sort()});
  (D.projects||[]).forEach(p=>{
    const samples=CODE_SAMPLES[p.slug]?Object.keys(CODE_SAMPLES[p.slug]):[];
    const extra=Object.keys(store).filter(k=>k.indexOf(p.slug+'/')===0 && !deleted.includes(k)).map(k=>k.slice(p.slug.length+1)).filter(f=>!samples.includes(f));
    const files=samples.filter(f=>!deleted.includes(p.slug+'/'+f)).concat(extra).sort();
    out.push({slug:p.slug, name:p.name, files:files});
  });
  return out;
}
function codeWorkspaceFiles(){ const out=[]; codeWorkspaceList().forEach(g=>g.files.forEach(f=>out.push({slug:g.slug, file:f}))); return out; }
function codeResetWorkspace(){
  try{ localStorage.removeItem(CODE_STORE_KEY); localStorage.removeItem(CODE_DELETED_KEY); localStorage.removeItem(CODE_TABS_KEY); localStorage.removeItem(CODE_ACTIVE_KEY); }catch(e){}
  return codeNewState();
}
function codeNewState(){ return {tabs:[], active:-1, panel:'explorer', panelOpen:null, sidebar:true}; }
function codeTabKey(slug, file){ return slug+'/'+file; }
function codeOpenFile(st, slug, file){
  const key=codeTabKey(slug, file);
  const at=st.tabs.findIndex(t=>t.key===key);
  if(at>=0){ st.active=at; return st.tabs[at]; }
  const tab={key:key, slug:slug, file:file, lang:codeLangOf(file), content:codeGetContent(slug, file), dirty:false};
  st.tabs.push(tab);
  st.active=st.tabs.length-1;
  try{ localStorage.setItem(CODE_TABS_KEY, JSON.stringify(st.tabs.map(t=>t.key))); localStorage.setItem(CODE_ACTIVE_KEY, String(st.active)); }catch(e){}
  return tab;
}
function codeSwitchTab(st, i){
  if(i<0||i>=st.tabs.length) return null;
  st.active=i;
  try{ localStorage.setItem(CODE_ACTIVE_KEY, String(i)); }catch(e){}
  return st.tabs[i];
}
function codeEditTab(st, text){
  const t=st.tabs[st.active]; if(!t) return null;
  t.content=text; t.dirty=true;
  codeSaveContent(t.slug, t.file, text);
  return t;
}
function codeSaveTab(st){
  const t=st.tabs[st.active]; if(!t) return null;
  t.dirty=false;
  return t;
}
function codeCloseTab(st, i){
  if(i<0||i>=st.tabs.length) return null;
  st.tabs.splice(i,1);
  if(st.active>=st.tabs.length) st.active=st.tabs.length-1;
  try{ localStorage.setItem(CODE_TABS_KEY, JSON.stringify(st.tabs.map(t=>t.key))); localStorage.setItem(CODE_ACTIVE_KEY, String(st.active)); }catch(e){}
  return st.tabs[st.active]||null;
}
function codeRenameTab(st, oldKey, slug, newFile){
  const t=st.tabs.find(x=>x.key===oldKey); if(!t) return null;
  t.key=slug+'/'+newFile; t.slug=slug; t.file=newFile; t.lang=codeLangOf(newFile);
  try{ localStorage.setItem(CODE_TABS_KEY, JSON.stringify(st.tabs.map(x=>x.key))); }catch(e){}
  return t;
}
function codeRestoreTabs(st){
  try{
    const keys=JSON.parse(localStorage.getItem(CODE_TABS_KEY)||'null');
    if(Array.isArray(keys) && keys.length){
      keys.forEach(k=>{ const s=k.indexOf('/'); if(s>0) codeOpenFile(st, k.slice(0,s), k.slice(s+1)); });
      const ai=parseInt(localStorage.getItem(CODE_ACTIVE_KEY)||'0',10);
      if(!isNaN(ai)) st.active=Math.max(0, Math.min(st.tabs.length-1, ai));
      return true;
    }
  }catch(e){}
  return false;
}
function codeCursorPos(text, sel){
  const before=(text||'').slice(0, Math.max(0, Math.min(sel||0, (text||'').length)));
  const line=before.split('\n').length;
  const col=before.length-(before.lastIndexOf('\n')+1)+1;
  return {line:line, col:col};
}
/* Search across the workspace files' contents (current edits included). */
function codeSearchSamples(q){
  const needle=String(q||'').toLowerCase();
  if(!needle) return [];
  const out=[];
  codeWorkspaceFiles().forEach(({slug, file})=>{
    const text=codeGetContent(slug, file);
    text.split('\n').forEach((ln,i)=>{
      if(ln.toLowerCase().indexOf(needle)!==-1) out.push({slug:slug, file:file, line:i+1, text:ln.trim()});
    });
  });
  return out.slice(0, 40);
}
/* Source Control panel: honest git state from the OS git demo. */
function codeScmState(){
  try{
    const clones=JSON.parse(localStorage.getItem('ciago_git_clones')||'null');
    if(Array.isArray(clones) && clones.length) return {clones:clones};
  }catch(e){}
  return {clones:[]};
}
/* --- Editor settings (persisted, applied live via CodeMirror compartments) --- */
const CODE_SETTINGS_DEFAULT={fontSize:13, tabSize:2, wordWrap:false, minimap:true, vim:false, theme:'dark'};
function codeSettingsRead(){
  try{ const s=JSON.parse(localStorage.getItem(CODE_SETTINGS_KEY)||'null'); if(s&&typeof s==='object') return Object.assign({}, CODE_SETTINGS_DEFAULT, s); }catch(e){}
  return Object.assign({}, CODE_SETTINGS_DEFAULT);
}
function codeSettingsWrite(s){ try{ localStorage.setItem(CODE_SETTINGS_KEY, JSON.stringify(s)); }catch(e){} }
/* --- Code execution (pure shapes — the DOM layer does the async work) --- */
/* JavaScript runs in an isolated Web Worker (Blob URL) with captured
   console and a 5s kill switch. The source is built as a string so the
   runtime check can prove its shape without a browser. */
function codeRunJSSource(code){
  return 'var __out=[];\n'
    + 'var console={log:function(){__out.push(Array.prototype.map.call(arguments,String).join(" "));},warn:function(){__out.push("warn: "+Array.prototype.map.call(arguments,String).join(" "));},error:function(){__out.push("error: "+Array.prototype.map.call(arguments,String).join(" "));}};\n'
    + 'try{\n' + String(code||'') + '\n}catch(e){__out.push("error: "+(e&&e.message?e.message:String(e)));}\n'
    + 'postMessage({type:"done",out:__out.join("\\n")});';
}
function codeRunJSWorker(code, WorkerCtor, URLCtor, timeoutMs){
  return new Promise((resolve)=>{
    let done=false, w=null;
    const finish=(r)=>{ if(done) return; done=true; try{ if(w) w.terminate(); }catch(e){} resolve(r); };
    let url;
    try{
      url=URLCtor.createObjectURL(new Blob([codeRunJSSource(code)], {type:'text/javascript'}));
      w=new WorkerCtor(url);
    }catch(e){ resolve({ok:false, out:'could not start the run worker: '+((e&&e.message)||e)}); return; }
    const to=setTimeout(()=>finish({ok:false, out:'timed out after 5s — possible infinite loop'}), timeoutMs||5000);
    w.onmessage=(e)=>{ clearTimeout(to); const d=(e&&e.data)||{}; finish({ok:true, out:d.out||''}); };
    w.onerror=(e)=>{ clearTimeout(to); finish({ok:false, out:'worker error: '+((e&&e.message)||e)}); };
  });
}
/* Go / Rust / Python / TypeScript run on the public Piston API
   (https://emkc.org). Versions pinned to the runtimes list fetched
   2026-12-06 — re-check them if Piston ever rejects one. */
const PISTON_VERSIONS={typescript:'5.0.3', go:'1.16.2', python:'3.10.0', rust:'1.68.2'};
const PISTON_LANG_OF={TypeScript:'typescript', Go:'go', Python:'python', Rust:'rust'};
function codePistonPayload(lang, code){
  const pl=PISTON_LANG_OF[lang]; if(!pl) return null;
  const ext={typescript:'main.ts', go:'main.go', python:'main.py', rust:'main.rs'}[pl];
  return {language:pl, version:PISTON_VERSIONS[pl], files:[{name:ext, content:String(code||'')} ]};
}
async function codeRunPiston(lang, code, fetchFn){
  const payload=codePistonPayload(lang, code);
  if(!payload) return {ok:false, out:lang+' cannot run here.'};
  const f=fetchFn||fetch;
  const now=()=>((typeof performance!=='undefined'&&performance.now)?performance.now():Date.now());
  const t0=now();
  let res;
  try{ res=await f('https://emkc.org/api/v2/piston/execute', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(payload)}); }
  catch(e){ return {ok:false, out:'Piston is unreachable ('+((e&&e.message)||e)+') — check your connection and try again.'}; }
  const ms=Math.round(now()-t0);
  let d=null;
  try{ d=await res.json(); }catch(e){ return {ok:false, out:'Piston answered, but the response could not be read.'}; }
  if(!res.ok) return {ok:false, out:'Piston error ('+res.status+'): '+((d&&d.message)||'run failed')};
  const run=(d&&d.run)||{};
  const out=[run.stdout||'', run.stderr||''].filter(Boolean).join('\n');
  return {ok:(run.code===0), out:out||'(no output)', ms:ms, code:run.code};
}
/* Routing only — the DOM layer runs the worker / Piston call. */
function codeRunFile(tab){
  if(!tab) return {ok:false, out:'Open a file first.'};
  if(tab.lang==='JavaScript') return {ok:true, worker:true};
  if(PISTON_LANG_OF[tab.lang]) return {ok:true, piston:true, lang:tab.lang};
  return {ok:false, out:tab.lang+' cannot run in this editor — JavaScript runs locally, TypeScript, Go, Rust and Python run on Piston.'};
}
/* Terminal panel execution: the SAME terminal engine as the OS
   Terminal app (runCmd). One guard: `exit` would close the main
   terminal's tab (closeTermTab), so the panel answers it honestly
   instead of running it. */
function codeTermExec(out, raw){
  const cmd=String(raw||'').trim();
  if(!cmd) return;
  if(cmd==='exit'){ print(out, 'exit — this panel shares the OS terminal; close tabs in the Terminal app.\\n'); return; }
  runCmd(out, cmd);
}

/* --- DOM layer --- */
let CODE=codeNewState();
let codeSettings=codeSettingsRead();
const codeMenuPop=document.createElement('div'); codeMenuPop.className='code-menu-pop';
function codeTreeHTML(){
  const ws=codeWorkspaceList();
  return ws.map(g=>{
    const rows=g.files.map(f=>{
      const key=g.slug+'/'+f;
      return '<div class="code-file" data-code-file="'+esc(key)+'" title="'+esc(f)+'">'+icon('file')+'<span class="code-file-nm">'+esc(f)+'</span><button class="code-file-act" data-code-rename="'+esc(key)+'" title="Rename">✎</button><button class="code-file-act" data-code-del="'+esc(key)+'" title="Delete">×</button></div>';
    }).join('');
    return '<div class="code-proj"><button class="code-proj-h" data-code-proj="'+esc(g.slug)+'"><span class="code-chev">▸</span>'+icon('folderW')+'<span>'+esc(g.name)+'</span></button><div class="code-proj-files" data-code-files="'+esc(g.slug)+'">'+(rows||'<div class="code-empty">'+(g.slug===CODE_LOCAL_SLUG?'No local files yet — use + New File.':'No sample files yet.')+'</div>')+'</div></div>';
  }).join('');
}
function codeSideHTML(){
  if(CODE.panel==='search') return '<div class="code-side-h">Search</div><input class="code-search-in" id="code-search-in" placeholder="Search workspace files..." value="'+esc(CODE.searchQ||'')+'"><div class="code-search-out" id="code-search-out"></div>';
  if(CODE.panel==='scm'){
    const s=codeScmState();
    return '<div class="code-side-h">Source Control</div><div class="code-panel-body">'
      +(s.clones.length
        ? s.clones.map(c=>'<div class="code-scm-row">'+icon('branch')+'<span>'+esc(c)+'</span><span class="muted">cloned</span></div>').join('')+'<p class="muted">Cloned repos live in ~/projects — use git in the Terminal to pull, branch or diff.</p>'
        : '<p class="muted">No repositories cloned yet — run <b>git clone &lt;slug&gt;</b> in the Terminal.</p>')
      +'</div>';
  }
  if(CODE.panel==='run') return '<div class="code-side-h">Run and Debug</div><div class="code-panel-body"><button class="btn" id="code-run-btn">Run Current File</button><p class="muted">JavaScript runs locally in an isolated worker (5s limit). TypeScript, Go, Rust and Python run on the public Piston API.</p><p class="muted">Debugging is not available in this demo editor.</p></div>';
  if(CODE.panel==='ext') return '<div class="code-side-h">Extensions</div><div class="code-panel-body"><p class="muted">No extensions in this demo editor.</p></div>';
  if(CODE.panel==='settings'){
    const s=codeSettings;
    return '<div class="code-side-h">Settings</div><div class="code-panel-body code-settings">'
      +'<label>Font size <select id="code-set-font">'+[12,13,14,15,16,17,18].map(n=>'<option value="'+n+'"'+(s.fontSize===n?' selected':'')+'>'+n+'px</option>').join('')+'</select></label>'
      +'<label>Tab size <select id="code-set-tab">'+[2,4,8].map(n=>'<option value="'+n+'"'+(s.tabSize===n?' selected':'')+'>'+n+' spaces</option>').join('')+'</select></label>'
      +'<label class="code-set-chk"><input type="checkbox" id="code-set-wrap"'+(s.wordWrap?' checked':'')+'> Word wrap</label>'
      +'<label class="code-set-chk"><input type="checkbox" id="code-set-mm"'+(s.minimap?' checked':'')+'> Minimap</label>'
      +'<label class="code-set-chk"><input type="checkbox" id="code-set-vim"'+(s.vim?' checked':'')+'> Vim mode</label>'
      +'<label>Theme <select id="code-set-theme"><option value="dark"'+(s.theme==='dark'?' selected':'')+'>Dark+</option><option value="light"'+(s.theme==='light'?' selected':'')+'>Light</option></select></label>'
      +'<p class="muted">Editor settings only — the OS Settings app is unchanged. Saved in this browser.</p></div>';
  }
  return '<div class="code-side-h">Explorer</div><div class="code-side-tools"><button class="btn small" id="code-new-file">+ New File</button><button class="btn small ghost" id="code-reset-ws" title="Restore the 21 sample files">Reset Workspace</button></div><div class="code-tree" id="code-tree">'+codeTreeHTML()+'</div>';
}
function codeEditorHTML(){
  return '<div class="code-wrap" id="code-wrap">'
  +'<div class="code-menu" id="code-menu">'
  +['File','Edit','Selection','View','Go','Run','Terminal','Help'].map(m=>'<button data-code-menu="'+m.toLowerCase()+'">'+m+'</button>').join('')
  +'</div>'
  +'<div class="code-body">'
  +'<nav class="code-activity" aria-label="Activity Bar">'
  +'<button class="code-act on" data-code-panel="explorer" title="Explorer">'+icon('folderW')+'</button>'
  +'<button class="code-act" data-code-panel="search" title="Search">'+icon('search')+'</button>'
  +'<button class="code-act" data-code-panel="scm" title="Source Control">'+icon('branch')+'</button>'
  +'<button class="code-act" data-code-panel="run" title="Run and Debug">'+icon('codePlay')+'</button>'
  +'<button class="code-act" data-code-panel="ext" title="Extensions">'+icon('grid')+'</button>'
  +'<span class="code-act-sp"></span>'
  +'<button class="code-act" data-code-act="settings" title="Manage — Editor Settings">'+icon('gear')+'</button>'
  +'</nav>'
  +'<aside class="code-side" id="code-side"></aside>'
  +'<div class="code-main">'
  +'<div class="code-tabs" id="code-tabs"></div>'
  +'<div class="code-crumb" id="code-crumb"></div>'
  +'<div class="code-toolbar" id="code-toolbar">'
  +'<button class="code-tb" data-code-tb="vim" title="Vim mode">Vim</button>'
  +'<button class="code-tb" data-code-tb="mm" title="Minimap">Minimap</button>'
  +'<button class="code-tb" data-code-tb="wrap" title="Word wrap">Wrap</button>'
  +'<span class="code-tb-sep"></span>'
  +'<button class="code-tb" data-code-tb="fontminus" title="Smaller font">A−</button>'
  +'<span class="code-tb-font" id="code-tb-font">13px</span>'
  +'<button class="code-tb" data-code-tb="fontplus" title="Larger font">A+</button>'
  +'<span class="code-tb-sep"></span>'
  +'<button class="code-tb code-tb-run" data-code-tb="run" title="Run current file (Ctrl+Enter)">▶ Run</button>'
  +'</div>'
  +'<div class="code-edrow"><div class="code-cm" id="code-cm"></div></div>'
  +'<div class="code-panel" id="code-panel">'
  +'<div class="code-panel-head"><button class="code-panel-tab on" data-code-ptab="term">TERMINAL</button><button class="code-panel-tab" data-code-ptab="out">OUTPUT</button><span class="code-term-hint">terminal: same session as the Terminal app — type help</span><button id="code-panel-x" title="Close panel">×</button></div>'
  +'<div class="code-panel-pane" id="code-panel-term"><div class="code-term-out" id="code-term-out"></div><div class="code-term-line"><span class="code-term-prompt" id="code-term-prompt"></span><input id="code-term-in" spellcheck="false" autocomplete="off" aria-label="Terminal input"></div></div>'
  +'<div class="code-panel-pane" id="code-panel-out" style="display:none"><div class="code-out-bar"><button class="btn small" id="code-out-run">Run</button><button class="btn small ghost" id="code-out-clear">Clear</button><span class="muted" id="code-out-hint">Run the active file (Ctrl+Enter) — output appears here.</span></div><pre class="code-out" id="code-out"></pre></div>'
  +'</div>'
  +'<div class="code-status" id="code-status"></div>'
  +'</div></div></div>'
  +'<input type="file" id="code-file-pick" multiple style="display:none" aria-hidden="true">'
  +'<input type="file" id="code-folder-pick" style="display:none" webkitdirectory aria-hidden="true">';
}
function codeMenuItems(menu){
  switch(menu){
    case 'file': return [{label:'New Untitled File',act:'new'},{label:'Open File...',act:'open'},{label:'Open Folder...',act:'openfolder'},{label:'Save  (Ctrl+S)',act:'save'},{label:'Download File',act:'download'},{label:'Reset Workspace',act:'resetws'},{label:'Close Tab',act:'closetab'}];
    case 'edit': return [{label:'Undo  (Ctrl+Z)',act:'undo'},{label:'Redo  (Ctrl+Y)',act:'redo'},{label:'Select All',act:'selectall'}];
    case 'selection': return [{label:'Select All',act:'selectall'},{label:'Copy Line Up',act:'copylineup'},{label:'Move Line Down',act:'movelinedown'}];
    case 'view': return [{label:'Toggle Terminal Panel  (Ctrl+`)',act:'toggletterm'},{label:'Toggle Output Panel',act:'toggleout'},{label:'Toggle Minimap',act:'togglemm'},{label:'Toggle Sidebar',act:'toggleside'},{label:'Toggle Vim Mode',act:'togglevim'}];
    case 'go': return [{label:'Next Tab',act:'nexttab'},{label:'Previous Tab',act:'prevtab'},{label:'Go to File...',act:'gotofile'}];
    case 'run': return [{label:'Run Current File  (Ctrl+Enter)',act:'run'},{label:'Start Debugging',act:'debug',disabled:true}];
    case 'terminal': return [{label:'New Terminal',act:'newterm'},{label:'Toggle Panel  (Ctrl+`)',act:'toggletterm'},{label:'Clear Panel',act:'clearterm'}];
    case 'help': return [{label:'About This Editor',act:'about'},{label:'Keyboard Shortcuts',act:'shortcuts'}];
    default: return [];
  }
}
function openCodeEditor(){
  if(codeMenuPop.parentNode) codeMenuPop.parentNode.removeChild(codeMenuPop);
  const win=openWindow('code','Code','');
  const b=win.querySelector('.win-body');
  b.classList.add('code-body-wrap');
  b.innerHTML=codeEditorHTML();
  const wrap=b.querySelector('#code-wrap');
  const cmHost=b.querySelector('#code-cm');
  const termOut=b.querySelector('#code-term-out');
  const termIn=b.querySelector('#code-term-in');
  const outEl=b.querySelector('#code-out');
  /* CodeMirror is vendored (public/vendor/codemirror-6.bundle.js). If it
     did not load, say so honestly instead of a broken editor. */
  if(typeof window==='undefined'||!window.CM6){
    cmHost.innerHTML='<p class="muted" style="padding:20px">The editor bundle did not load (vendor/codemirror-6.bundle.js) — check your connection and reopen Code.</p>';
    return;
  }
  const CM6=window.CM6;
  /* --- CodeMirror compartments (live-reconfigurable settings) --- */
  const langComp=new CM6.Compartment(), vimComp=new CM6.Compartment(), wrapComp=new CM6.Compartment(), fontComp=new CM6.Compartment(), themeComp=new CM6.Compartment(), mmComp=new CM6.Compartment(), tabComp=new CM6.Compartment();
  const mmExt=()=>CM6.showMinimap.compute(['doc'], ()=>({
    create: (v)=>{ const dom=document.createElement('div'); return {dom:dom}; },
    displayText: 'characters', showOverlay: 'always',
    eventHandlers: {click: (e, v)=>{ const r=e.currentTarget.getBoundingClientRect(); const f=Math.max(0, Math.min(1, (e.clientY-r.top)/r.height)); const sc=v.scrollDOM; sc.scrollTop=f*Math.max(0, sc.scrollHeight-sc.clientHeight); }},
  }));
  const themeExt=()=>codeSettings.theme==='light' ? [CM6.lightHighlight, CM6.lightTheme] : [CM6.darkPlusHighlight, CM6.darkPlusTheme];
  let view=null;
  const langExtFor=(tab)=>{ const k=codeLangKeyOf(tab.file); return (k&&CM6.langs[k])?CM6.langs[k]() : []; };
  const buildState=(tab)=>CM6.EditorState.create({
    doc: tab.content,
    extensions: [
      CM6.lineNumbers(),
      CM6.highlightActiveLineGutter(),
      CM6.highlightActiveLine(),
      CM6.foldGutter(),
      CM6.bracketMatching(),
      CM6.closeBrackets(),
      CM6.indentOnInput(),
      CM6.history(),
      CM6.drawSelection(),
      CM6.highlightSelectionMatches(),
      tabComp.of(CM6.EditorState.tabSize.of(codeSettings.tabSize)),
      langComp.of(langExtFor(tab)),
      vimComp.of(codeSettings.vim?CM6.vim():[]),
      wrapComp.of(codeSettings.wordWrap?CM6.EditorView.lineWrapping:[]),
      fontComp.of(CM6.fontTheme(codeSettings.fontSize)),
      themeComp.of(themeExt()),
      mmComp.of(codeSettings.minimap?mmExt():[]),
      CM6.keymap.of([
        CM6.indentWithTab,
        ...CM6.defaultKeymap, ...CM6.historyKeymap, ...CM6.foldKeymap, ...CM6.searchKeymap, ...CM6.closeBracketsKeymap,
      ]),
      CM6.Prec.highest(CM6.keymap.of([
        {key:'Mod-s', run:()=>{ menuAct('save'); return true; }},
        {key:'Mod-Enter', run:()=>{ runCurrent(); return true; }},
        {key:'Mod-`', run:()=>{ menuAct('toggletterm'); return true; }},
      ])),
      CM6.EditorView.updateListener.of((u)=>{
        if(u.docChanged){ const t=CODE.tabs[CODE.active]; if(t){ codeEditTab(CODE, view.state.doc.toString()); renderTabs(); } }
        if(u.selectionSet||u.docChanged) renderStatus();
      }),
    ],
  });
  const mountView=(tab)=>{
    if(view){ view.destroy(); view=null; }
    if(!tab){ cmHost.innerHTML='<p class="muted" style="padding:20px">Open a file from the Explorer to start editing.</p>'; return; }
    cmHost.innerHTML='';
    view=new CM6.EditorView({state: buildState(tab), parent: cmHost});
  };
  const syncTabContent=()=>{ const t=CODE.tabs[CODE.active]; if(t&&view){ const txt=view.state.doc.toString(); if(txt!==t.content) codeEditTab(CODE, txt); } };
  const switchToTab=(i)=>{
    syncTabContent();
    const t=codeSwitchTab(CODE, i); if(!t) return;
    mountView(t); renderTabs(); renderCrumb(); renderStatus();
  };
  if(!codeRestoreTabs(CODE) && !CODE.tabs.length) codeOpenFile(CODE, 'campus-meet', 'src/api.js');
  const renderStatus=()=>{
    const st=b.querySelector('#code-status'); if(!st) return;
    const t=CODE.tabs[CODE.active];
    if(!t||!view){ st.innerHTML='<span>Ln 1, Col 1</span><span>Spaces: '+codeSettings.tabSize+'</span><span>UTF-8</span><span>LF</span><span>Text</span><span class="code-status-sp"></span><span>Sample files — demo editor</span>'; return; }
    const head=view.state.selection.main.head;
    const ln=view.state.doc.lineAt(head);
    st.innerHTML='<span>Ln '+ln.number+', Col '+(head-ln.from+1)+'</span><span>Spaces: '+codeSettings.tabSize+'</span><span>UTF-8</span><span>LF</span><span>'+esc(t.lang)+'</span><span class="code-status-sp"></span><span>Sample files — demo editor</span>';
  };
  const renderCrumb=()=>{
    const c=b.querySelector('#code-crumb'); if(!c) return;
    const t=CODE.tabs[CODE.active];
    c.textContent=t? (t.slug+' › '+t.file) : 'No file open';
  };
  const renderToolbar=()=>{
    const tb=b.querySelector('#code-toolbar'); if(!tb) return;
    const set=(act,on)=>{ const el=tb.querySelector('[data-code-tb="'+act+'"]'); if(el) el.classList.toggle('on', !!on); };
    set('vim', codeSettings.vim); set('mm', codeSettings.minimap); set('wrap', codeSettings.wordWrap);
    const fl=b.querySelector('#code-tb-font'); if(fl) fl.textContent=codeSettings.fontSize+'px';
  };
  const renderTabs=()=>{
    const bar=b.querySelector('#code-tabs'); if(!bar) return;
    bar.innerHTML=CODE.tabs.map((t,i)=>{
      const name=t.file.split('/').pop();
      const ext=(t.file.split('.').pop()||'').toLowerCase();
      return '<button class="code-tab'+(i===CODE.active?' on':'')+'" data-code-tab="'+i+'" title="'+esc(t.key)+'"><span class="code-tab-lang">'+esc(ext)+'</span>'+esc(name)+(t.dirty?'<span class="code-dot" title="Unsaved changes"></span>':'')+'<span class="code-tab-x" data-code-x="'+i+'" title="Close">×</span></button>';
    }).join('') || '<span class="code-tabs-empty">No files open</span>';
  };
  const renderSearch=()=>{
    const outEl2=b.querySelector('#code-search-out'); if(!outEl2) return;
    const q=(CODE.searchQ||'').trim();
    if(!q){ outEl2.innerHTML='<p class="muted">Type to search across the workspace files.</p>'; return; }
    const res=codeSearchSamples(q);
    outEl2.innerHTML=res.length? res.map((r,i)=>'<button class="code-search-it" data-code-sr="'+i+'"><b>'+esc(r.slug+'/'+r.file)+'</b><span>Ln '+r.line+': '+esc(r.text)+'</span></button>').join('') : '<p class="muted">No matches for “'+esc(q)+'”.</p>';
    outEl2.querySelectorAll('[data-code-sr]').forEach(el=>el.onclick=()=>{
      const r=res[+el.dataset.codeSr]; if(!r) return;
      codeOpenFile(CODE, r.slug, r.file); mountView(CODE.tabs[CODE.active]); renderTabs(); renderCrumb(); renderStatus();
      const t=CODE.tabs[CODE.active];
      const lines=(t.content||'').split('\n');
      let off=0; for(let i=0;i<r.line-1 && i<lines.length;i++) off+=lines[i].length+1;
      if(view){ view.dispatch({selection:{anchor:off}, effects: CM6.EditorView.scrollIntoView(off, {y:'center'})}); view.focus(); }
    });
  };
  const renderSide=()=>{
    const side=b.querySelector('#code-side'); if(!side) return;
    side.innerHTML=codeSideHTML();
    side.style.display=CODE.sidebar?'':'none';
    wrap.classList.toggle('no-side', !CODE.sidebar);
    const si=b.querySelector('#code-search-in');
    if(si){
      si.addEventListener('input', ()=>{ CODE.searchQ=si.value; renderSearch(); });
      renderSearch();
    }
    const rb=b.querySelector('#code-run-btn');
    if(rb) rb.onclick=()=>runCurrent();
    const nf=b.querySelector('#code-new-file');
    if(nf) nf.onclick=()=>startNewFile();
    const rw=b.querySelector('#code-reset-ws');
    if(rw) rw.onclick=()=>{ CODE=codeResetWorkspace(); codeOpenFile(CODE, 'campus-meet', 'src/api.js'); mountView(CODE.tabs[CODE.active]); renderAll(); toast('Workspace reset — the 21 sample files are restored.'); };
    const fs=b.querySelector('#code-set-font');
    if(fs) fs.onchange=()=>{ codeSettings.fontSize=parseInt(fs.value,10)||13; applyCodeSettings(); renderToolbar(); };
    const ts=b.querySelector('#code-set-tab');
    if(ts) ts.onchange=()=>{ codeSettings.tabSize=parseInt(ts.value,10)||2; applyCodeSettings(); renderStatus(); };
    const ww=b.querySelector('#code-set-wrap');
    if(ww) ww.onchange=()=>{ codeSettings.wordWrap=ww.checked; applyCodeSettings(); renderToolbar(); };
    const mm=b.querySelector('#code-set-mm');
    if(mm) mm.onchange=()=>{ codeSettings.minimap=mm.checked; applyCodeSettings(); renderToolbar(); };
    const vm=b.querySelector('#code-set-vim');
    if(vm) vm.onchange=()=>{ codeSettings.vim=vm.checked; applyCodeSettings(); renderToolbar(); };
    const th=b.querySelector('#code-set-theme');
    if(th) th.onchange=()=>{ codeSettings.theme=th.value==='light'?'light':'dark'; applyCodeSettings(); };
  };
  const renderAll=()=>{ renderTabs(); renderSide(); renderCrumb(); renderStatus(); renderToolbar(); };
  const applyCodeSettings=()=>{
    codeSettingsWrite(codeSettings);
    if(!view) return;
    view.dispatch({effects:[
      vimComp.reconfigure(codeSettings.vim?CM6.vim():[]),
      wrapComp.reconfigure(codeSettings.wordWrap?CM6.EditorView.lineWrapping:[]),
      fontComp.reconfigure(CM6.fontTheme(codeSettings.fontSize)),
      themeComp.reconfigure(themeExt()),
      mmComp.reconfigure(codeSettings.minimap?mmExt():[]),
      tabComp.reconfigure(CM6.EditorState.tabSize.of(codeSettings.tabSize)),
    ]});
  };
  const codeTermPrompt=()=>{ const p=b.querySelector('#code-term-prompt'); if(p) p.textContent='anuj@ciago-os '+(cwd==='/home/anuj'?'~':cwd)+' $ '; };
  const setPanel=(which)=>{
    CODE.panelOpen=which;
    const panel=b.querySelector('#code-panel');
    panel.classList.toggle('open', !!which);
    b.querySelector('#code-panel-term').style.display=which==='term'?'':'none';
    b.querySelector('#code-panel-out').style.display=which==='out'?'':'none';
    b.querySelectorAll('[data-code-ptab]').forEach(x=>x.classList.toggle('on', x.dataset.codePtab===which));
  };
  const showTerm=()=>{
    setPanel('term');
    if(!termOut.dataset.init){ termOut.dataset.init='1'; print(termOut,'<span class="ok">Ciago OS terminal — same session as the Terminal app. Type help.</span>\n'); }
    codeTermPrompt(); termIn.focus();
  };
  const showOutput=()=>{ setPanel('out'); };
  const hidePanel=()=>setPanel(null);
  const printOut=(s)=>{ if(outEl){ outEl.textContent+=(outEl.textContent||'')+s; outEl.scrollTop=outEl.scrollHeight; } };
  const runCurrent=async()=>{
    const t=CODE.tabs[CODE.active];
    if(!t){ toast('Open a file first.'); return; }
    syncTabContent();
    showOutput();
    printOut('// running '+t.file+'\n');
    const route=codeRunFile(t);
    if(!route.ok){ printOut(route.out+'\n'); return; }
    if(route.worker){
      printOut('(JavaScript — isolated worker, 5s limit)\n');
      const r=await codeRunJSWorker(t.content, Worker, URL);
      printOut((r.out||'(no output)')+'\n');
      if(!r.ok) printOut('// run failed\n');
      return;
    }
    if(route.piston){
      printOut('('+route.lang+' — Piston API)\n');
      const r=await codeRunPiston(route.lang, t.content);
      printOut((r.out||'(no output)')+'\n');
      if(r.ms!=null) printOut('// finished in '+r.ms+'ms, exit '+r.code+'\n');
      return;
    }
  };
  const downloadActive=()=>{
    const t=CODE.tabs[CODE.active]; if(!t){ toast('Open a file first.'); return; }
    syncTabContent();
    const blob=new Blob([t.content], {type:'text/plain'});
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob); a.download=t.file.split('/').pop();
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href), 1000);
    toast('Downloaded '+a.download);
  };
  const startRename=(slug, oldFile, rowEl)=>{
    const nm=rowEl.querySelector('.code-file-nm'); if(!nm) return;
    const inp=document.createElement('input');
    inp.className='code-rename-in'; inp.value=oldFile; inp.setAttribute('aria-label','Rename file');
    nm.replaceWith(inp); inp.focus(); inp.select();
    let done=false;
    const commit=(ok)=>{
      if(done) return; done=true;
      const nv=inp.value.trim();
      if(ok && nv && nv!==oldFile){
        const oldKey=slug+'/'+oldFile;
        codeRenameFile(slug, oldFile, nv);
        codeRenameTab(CODE, oldKey, slug, nv);
        const t=CODE.tabs[CODE.active];
        renderAll();
        if(t && t.key===slug+'/'+nv) mountView(t);
        toast('Renamed to '+nv);
      } else renderSide();
    };
    inp.addEventListener('keydown', (e)=>{ if(e.key==='Enter'){ e.preventDefault(); commit(true); } else if(e.key==='Escape'){ e.preventDefault(); commit(false); } e.stopPropagation(); });
    inp.addEventListener('blur', ()=>commit(true));
  };
  const startNewFile=()=>{
    const list=b.querySelector('[data-code-files="local"]');
    if(!list) return;
    list.style.display='';
    const row=document.createElement('div');
    row.className='code-file';
    row.innerHTML='<input class="code-rename-in" placeholder="new-file.js" aria-label="New file name">';
    list.appendChild(row);
    const inp=row.querySelector('input'); inp.focus();
    let done=false;
    const commit=(ok)=>{
      if(done) return; done=true;
      const nv=inp.value.trim();
      if(ok && nv){
        if(nv.indexOf('/')!==-1 || nv.indexOf('\\')!==-1){ toast('Use a plain file name like notes.md — no slashes.'); renderSide(); return; }
        codeCreateFile(CODE_LOCAL_SLUG, nv, '');
        codeOpenFile(CODE, CODE_LOCAL_SLUG, nv);
        renderAll(); mountView(CODE.tabs[CODE.active]);
        toast('Created '+nv+' in Local Files.');
      } else renderSide();
    };
    inp.addEventListener('keydown', (e)=>{ if(e.key==='Enter'){ e.preventDefault(); commit(true); } else if(e.key==='Escape'){ e.preventDefault(); commit(false); } e.stopPropagation(); });
    inp.addEventListener('blur', ()=>commit(true));
  };
  const openPickedFiles=async(files)=>{
    let opened=0, skipped=0;
    for(const f of files){
      const rel=f.webkitRelativePath||f.name;
      if(!/\.(js|jsx|ts|tsx|py|go|rs|json|md|html|css|yaml|yml|txt)$/i.test(rel)){ skipped++; continue; }
      let text='';
      try{ text=await f.text(); if(text.indexOf('\0')!==-1){ skipped++; continue; } }
      catch(e){ skipped++; continue; }
      codeCreateFile(CODE_LOCAL_SLUG, rel, text);
      codeOpenFile(CODE, CODE_LOCAL_SLUG, rel);
      opened++;
    }
    renderAll();
    if(CODE.tabs[CODE.active]) mountView(CODE.tabs[CODE.active]);
    if(opened) toast('Opened '+opened+' file'+(opened>1?'s':'')+' in Local Files'+(skipped?' ('+skipped+' skipped — not a text file)':'')+'.');
    else toast('Nothing opened — only text files (.js, .ts, .py, .go, .rs, .json, .md, .html, .css, .yaml) can be opened here.');
  };
  const lineOp=(op)=>{
    const t=CODE.tabs[CODE.active]; if(!t||!view) return;
    const state=view.state, head=state.selection.main.head;
    const line=state.doc.lineAt(head);
    if(op==='copylineup'){ view.dispatch({changes:{from:line.from, insert:line.text+'\n'}}); }
    else if(op==='movelinedown'){
      if(line.number>=state.doc.lines) return;
      const next=state.doc.line(line.number+1);
      view.dispatch({changes:[
        {from:line.from, to:line.to, insert:next.text},
        {from:next.from, to:next.to, insert:line.text},
      ]});
    }
  };
  const menuOutside=(e)=>{ if(!e.target.closest('.code-menu-pop') && !e.target.closest('[data-code-menu]')) closeMenu(); };
  const closeMenu=()=>{ if(codeMenuPop.parentNode) codeMenuPop.parentNode.removeChild(codeMenuPop); document.removeEventListener('click', menuOutside); };
  const showMenu=(btn, menu)=>{
    closeMenu();
    const items=codeMenuItems(menu);
    codeMenuPop.innerHTML=items.map((it,i)=>'<button data-code-mi="'+i+'"'+(it.disabled?' disabled title="Not available in this demo editor"':'')+'>'+esc(it.label)+'</button>').join('');
    document.body.appendChild(codeMenuPop);
    const r=btn.getBoundingClientRect();
    codeMenuPop.style.left=Math.max(8, Math.min(r.left, innerWidth-220))+'px';
    codeMenuPop.style.top=(r.bottom+4)+'px';
    codeMenuPop.onclick=(e)=>{
      const bi=e.target.closest('[data-code-mi]'); if(!bi) return;
      const it=items[+bi.dataset.codeMi]; closeMenu();
      if(it && !it.disabled) menuAct(it.act);
    };
    setTimeout(()=>document.addEventListener('click', menuOutside),0);
  };
  const menuAct=(act)=>{
    const t=CODE.tabs[CODE.active];
    switch(act){
      case 'new': { CODE.untitledN=(CODE.untitledN||0)+1; const nm='untitled-'+CODE.untitledN+'.js'; codeCreateFile(CODE_LOCAL_SLUG, nm, ''); codeOpenFile(CODE, CODE_LOCAL_SLUG, nm); mountView(CODE.tabs[CODE.active]); renderAll(); if(view) view.focus(); break; }
      case 'open': b.querySelector('#code-file-pick').click(); break;
      case 'openfolder': b.querySelector('#code-folder-pick').click(); break;
      case 'save': if(t){ syncTabContent(); codeSaveTab(CODE); renderTabs(); toast('Saved '+t.file); } break;
      case 'download': downloadActive(); break;
      case 'resetws': { CODE=codeResetWorkspace(); codeOpenFile(CODE, 'campus-meet', 'src/api.js'); mountView(CODE.tabs[CODE.active]); renderAll(); toast('Workspace reset — the 21 sample files are restored.'); break; }
      case 'closetab': if(t){ codeCloseTab(CODE, CODE.active); mountView(CODE.tabs[CODE.active]); renderAll(); } break;
      case 'undo': if(view){ CM6.undo(view); } break;
      case 'redo': if(view){ CM6.redo(view); } break;
      case 'selectall': if(view){ CM6.selectAll(view); view.focus(); } break;
      case 'copylineup': lineOp('copylineup'); break;
      case 'movelinedown': lineOp('movelinedown'); break;
      case 'toggletterm': CODE.panelOpen==='term'? hidePanel() : showTerm(); break;
      case 'toggleout': CODE.panelOpen==='out'? hidePanel() : showOutput(); break;
      case 'togglemm': codeSettings.minimap=!codeSettings.minimap; applyCodeSettings(); renderToolbar(); break;
      case 'toggleside': CODE.sidebar=!CODE.sidebar; renderSide(); break;
      case 'togglevim': codeSettings.vim=!codeSettings.vim; applyCodeSettings(); renderToolbar(); break;
      case 'nexttab': if(CODE.tabs.length){ switchToTab((CODE.active+1)%CODE.tabs.length); if(view) view.focus(); } break;
      case 'prevtab': if(CODE.tabs.length){ switchToTab((CODE.active+CODE.tabs.length-1)%CODE.tabs.length); if(view) view.focus(); } break;
      case 'gotofile': CODE.panel='search'; renderSide(); b.querySelectorAll('.code-act').forEach(a=>a.classList.toggle('on', a.dataset.codePanel==='search')); { const si=b.querySelector('#code-search-in'); if(si) si.focus(); } break;
      case 'run': runCurrent(); break;
      case 'debug': toast('Debugging is not available in this demo editor.'); break;
      case 'newterm': showTerm(); break;
      case 'clearterm': termOut.innerHTML=''; break;
      case 'about': toast('Code — a VS Code-like editor for the Ciago OS projects, powered by CodeMirror 6. Sample files only, no debugging or extensions.'); break;
      case 'shortcuts': toast('Shortcuts: Ctrl+S save · Ctrl+` terminal · Ctrl+Enter run file · Ctrl+F search · Tab indents.'); break;
    }
  };
  /* --- wiring --- */
  b.querySelectorAll('[data-code-menu]').forEach(btn=>btn.onclick=()=>showMenu(btn, btn.dataset.codeMenu));
  b.querySelectorAll('[data-code-panel]').forEach(btn=>btn.onclick=()=>{
    CODE.panel=btn.dataset.codePanel;
    if(!CODE.sidebar){ CODE.sidebar=true; }
    b.querySelectorAll('.code-act[data-code-panel]').forEach(a=>a.classList.toggle('on', a===btn));
    renderSide();
  });
  b.querySelector('[data-code-act="settings"]').onclick=()=>{
    CODE.panel='settings';
    if(!CODE.sidebar){ CODE.sidebar=true; }
    b.querySelectorAll('.code-act[data-code-panel]').forEach(a=>a.classList.remove('on'));
    renderSide();
  };
  b.querySelector('#code-side').addEventListener('click', (e)=>{
    const rn=e.target.closest('[data-code-rename]');
    if(rn){ e.stopPropagation(); const k=rn.dataset.codeRename, s=k.indexOf('/'); startRename(k.slice(0,s), k.slice(s+1), rn.closest('.code-file')); return; }
    const dl=e.target.closest('[data-code-del]');
    if(dl){
      e.stopPropagation();
      const k=dl.dataset.codeDel, s=k.indexOf('/');
      const slug=k.slice(0,s), file=k.slice(s+1);
      codeDeleteFile(slug, file);
      const ti=CODE.tabs.findIndex(t=>t.key===k);
      if(ti>=0){ codeCloseTab(CODE, ti); }
      mountView(CODE.tabs[CODE.active]); renderAll();
      toast('Deleted '+file+' — Reset Workspace restores sample files.');
      return;
    }
    const proj=e.target.closest('[data-code-proj]');
    if(proj){
      const slug=proj.dataset.codeProj;
      const list=b.querySelector('[data-code-files="'+slug+'"]');
      if(list){ const open=list.style.display!=='none'; list.style.display=open?'none':''; proj.querySelector('.code-chev').style.transform=open?'':'rotate(90deg)'; }
      return;
    }
    const f=e.target.closest('[data-code-file]');
    if(f){
      const k=f.dataset.codeFile, s=k.indexOf('/');
      codeOpenFile(CODE, k.slice(0,s), k.slice(s+1));
      mountView(CODE.tabs[CODE.active]); renderTabs(); renderCrumb(); renderStatus();
      if(view) view.focus();
    }
  });
  b.querySelector('#code-tabs').addEventListener('click', (e)=>{
    const x=e.target.closest('[data-code-x]');
    if(x){ e.stopPropagation(); codeCloseTab(CODE, +x.dataset.codeX); mountView(CODE.tabs[CODE.active]); renderAll(); return; }
    const tab=e.target.closest('[data-code-tab]');
    if(tab){ switchToTab(+tab.dataset.codeTab); if(view) view.focus(); }
  });
  b.querySelectorAll('[data-code-tb]').forEach(btn=>btn.onclick=()=>{
    const a=btn.dataset.codeTb;
    if(a==='vim'){ codeSettings.vim=!codeSettings.vim; applyCodeSettings(); renderToolbar(); }
    else if(a==='mm'){ codeSettings.minimap=!codeSettings.minimap; applyCodeSettings(); renderToolbar(); }
    else if(a==='wrap'){ codeSettings.wordWrap=!codeSettings.wordWrap; applyCodeSettings(); renderToolbar(); }
    else if(a==='fontminus'){ codeSettings.fontSize=Math.max(12, codeSettings.fontSize-1); applyCodeSettings(); renderToolbar(); }
    else if(a==='fontplus'){ codeSettings.fontSize=Math.min(18, codeSettings.fontSize+1); applyCodeSettings(); renderToolbar(); }
    else if(a==='run'){ runCurrent(); }
  });
  b.querySelectorAll('[data-code-ptab]').forEach(btn=>btn.onclick=()=>{ const w=btn.dataset.codePtab; if(w==='term') showTerm(); else showOutput(); });
  b.querySelector('#code-panel-x').onclick=()=>hidePanel();
  b.querySelector('#code-out-run').onclick=()=>runCurrent();
  b.querySelector('#code-out-clear').onclick=()=>{ if(outEl) outEl.textContent=''; };
  const pickInput=b.querySelector('#code-file-pick');
  pickInput.addEventListener('change', ()=>{ openPickedFiles(Array.from(pickInput.files||[])); pickInput.value=''; });
  const folderInput=b.querySelector('#code-folder-pick');
  folderInput.addEventListener('change', ()=>{ openPickedFiles(Array.from(folderInput.files||[])); folderInput.value=''; });
  termIn.addEventListener('keydown', (e)=>{
    if(e.key==='Enter'){
      const cmd=termIn.value.trim();
      print(termOut, kaliPromptHTML(cwd,termRoot)+esc(cmd)+'\n');
      if(cmd){ termHist.push(cmd); histIdx=termHist.length; }
      termIn.value='';
      codeTermExec(termOut, cmd);
      termOut.scrollTop=termOut.scrollHeight;
      codeTermPrompt();
    }
    else if(e.key==='ArrowUp'){ e.preventDefault(); if(histIdx>0){ histIdx--; termIn.value=termHist[histIdx]||''; } }
    else if(e.key==='ArrowDown'){ e.preventDefault(); histIdx=Math.min(termHist.length, histIdx+1); termIn.value=termHist[histIdx]||''; }
    else if(e.key==='l'&&e.ctrlKey){ e.preventDefault(); termOut.innerHTML=''; }
  });
  mountView(CODE.tabs[CODE.active]);
  if(CODE.panelOpen==='term') showTerm();
  renderAll();
  if(view) view.focus();
}
