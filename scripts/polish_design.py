#!/usr/bin/env python3
"""Design polish patch: rewrite muActivityDetail + muRenderLibrary, extend
muModalMode (act/set/top), Settings uses 'set' mode, file picker height cap.
Line-splice replacement (no old-text matching), so backslash escapes can't
mismatch. Run once from the repo root; aborts if any anchor is missing."""
import pathlib
import sys

ROOT = pathlib.Path('/home/hatch/workspace/ciago-os-portfolio')
p = ROOT / 'js' / 'app.js'
src = p.read_text()

def splice(start_marker, end_marker, new_text):
    global src
    a = src.index(start_marker)
    b = src.index(end_marker, a)
    src = src[:a] + new_text + src[b:]

# ---- 1. muActivityDetail: Muse head (badge + title + x), timeline steps,
#    right column = Summary (done) or live step detail (working). ----
NEW_DETAIL = '''function muActivityDetail(id){
  const a=(MU.activity||[]).find(x=>x.id===id); if(!a) return;
  const w=muWin(); if(!w) return;
  MU.activityDetailId=id;
  muModalMode('act');
  const m=w.querySelector('#mu-modal'); const body=w.querySelector('#mu-modal-body');
  w.querySelector('#mu-modal-title').textContent=a.title||'Activity';
  const stepRow=(s,final)=>'<p class="mu-step '+s.state+(final?' mu-step-final':'')+'"><span class="mu-step-ico">'+(s.state==='done'?muRailIcon('check'):s.state==='working'?muRailIcon('working'):'<span class="mu-step-dot"></span>')+'</span><span>'+esc(s.label)+'</span></p>';
  const steps=a.steps||[];
  const cur=steps.find(s=>s.state==='working')||steps.filter(s=>s.state==='done').pop()||steps[steps.length-1];
  let left='<div class="mu-act-steps">'+steps.map((s,i)=>stepRow(s, i===steps.length-1&&s.label==='Completed')).join('')+'</div>';
  if(a.subagent){
    left+='<h4>Subagent — '+esc(a.subagent.name)+'</h4><div class="mu-act-steps">'+(a.subagent.steps||[]).map(s=>stepRow(s,false)).join('')+'</div>';
  }
  let right='';
  if(a.status==='working'){
    right+='<h4 class="mu-act-sec">Current step</h4><h3 class="mu-act-cur-t">'+esc(cur?cur.label:'Started')+'</h3>';
    if(a.work){
      right+='<pre class="mu-work-out">'+esc(a.work.command)+'</pre>';
      right+='<h4 class="mu-act-sec">Result</h4><pre class="mu-work-out">'+esc(a.work.output||'')+'</pre>';
    }
  } else {
    right+='<h4 class="mu-act-sec">Summary</h4><p class="mu-act-sum">'+esc(a.summary||a.title||'')+'</p>';
  }
  body.innerHTML='<div class="mu-act-det"><div class="mu-act-head"><div><span class="mu-act-badge '+(a.status==='working'?'working':'done')+'">'+(a.status==='working'?'In progress':'Complete')+'</span><h3>'+esc(a.title||'Activity')+'</h3></div><button class="mu-ico-btn mu-act-x" id="mu-act-x" aria-label="Close">×</button></div><div class="mu-act-cols"><div class="mu-act-col">'+left+'</div><div class="mu-act-col">'+right+'</div></div></div>';
  const ax=body.querySelector('#mu-act-x'); if(ax) ax.onclick=()=>{ m.hidden=true; MU.activityDetailId=null; };
  m.hidden=false;
}
'''
splice('function muActivityDetail(id){', 'function muRenderAttach(){', NEW_DETAIL)

# ---- 2. muRenderLibrary: sidebar + main (Muse Spaces page). ----
NEW_LIB = '''function muRenderLibrary(){
  const w=muWin(); if(!w) return;
  const box=w.querySelector('#mu-lib-list'); if(!box) return;
  const spaces=MU.spaces||[];
  const docs=[{n:'Anuj_Resume.pdf', s:'Resume · PDF', go:()=>openResume()},{n:'README.md', s:'How to use Ciago OS', go:()=>openWindow('readme','README.txt', readmeHTML())}];
  const homeFiles=(typeof VFS!=='undefined'&&(VFS['/home/anuj']||[])).filter(f=>f.charAt(0)!=='.'&&f!=='projects'&&f!=='experience'&&f!=='skills');
  const imgs=(typeof BG_LIST!=='undefined'?BG_LIST:[]).filter(b=>b&&b.img).map(b=>b.label||b.style);
  const vids=(typeof BG_ORDER!=='undefined'?BG_ORDER:[]).filter(s=>s&&String(s).indexOf('video')===0).map(s=>(typeof BG_LABELS!=='undefined'&&BG_LABELS[s])||s);
  let sec='spaces', q='', selecting=false;
  const match=(n)=>!q||String(n||'').toLowerCase().indexOf(q)!==-1;
  const renderPane=()=>{
    const pane=box.querySelector('#mu-lib-pane'); if(!pane) return;
    const title=box.querySelector('#mu-lib-title'); if(title) title.textContent={spaces:'Spaces',docs:'Documents',images:'Images',videos:'Videos',podcasts:'Podcasts',system:'System files'}[sec]||'Spaces';
    const tools=box.querySelector('#mu-lib-tools'); if(tools) tools.style.display=sec==='spaces'?'flex':'none';
    if(sec==='spaces'){
      const list=spaces.filter(match);
      pane.innerHTML=list.length?list.map(s=>'<label class="mu-space">'+(selecting?'<input type="checkbox" data-mu-space="'+esc(s)+'">':'')+'<span><b>'+esc(s)+'</b><small>Space · created in this browser</small></span></label>').join(''):'<p class="mu-empty">'+(spaces.length?'Nothing matches “'+esc(q)+'”.':'No spaces yet.')+'</p>';
      return;
    }
    if(sec==='docs'){
      const list=docs.filter(d=>match(d.n));
      pane.innerHTML=list.length?list.map((d,i)=>'<button class="mu-res" data-mu-lib-doc="'+i+'"><b>'+esc(d.n)+'</b><small>'+esc(d.s)+'</small></button>').join(''):'<p class="mu-empty">No documents match.</p>';
      pane.querySelectorAll('[data-mu-lib-doc]').forEach(b=>b.onclick=()=>list[+b.dataset.muLibDoc].go());
      return;
    }
    if(sec==='images'||sec==='videos'){
      const list=(sec==='images'?imgs:vids).filter(match);
      pane.innerHTML=list.length?list.map(n=>'<button class="mu-res" data-mu-lib-media="1"><b>'+esc(n)+'</b><small>'+(sec==='images'?'Wallpaper':'Live wallpaper')+'</small></button>').join(''):'<p class="mu-empty">Nothing here yet.</p>';
      pane.querySelectorAll('[data-mu-lib-media]').forEach(b=>b.onclick=()=>route('files'));
      return;
    }
    if(sec==='podcasts'){ pane.innerHTML='<p class="mu-empty">No podcasts — nothing saved here yet.</p>'; return; }
    const list=homeFiles.filter(match);
    pane.innerHTML=list.length?list.map(f=>'<button class="mu-res" data-mu-lib-file="'+esc(f)+'"><b>'+esc(f)+'</b><small>/home/anuj</small></button>').join(''):'<p class="mu-empty">No files match.</p>';
    pane.querySelectorAll('[data-mu-lib-file]').forEach(b=>b.onclick=()=>openFiles('/home/anuj'));
  };
  box.innerHTML='<div class="mu-lib"><aside class="mu-lib-side"><input id="mu-lib-q" class="mu-page-input" placeholder="Search" aria-label="Search library"><h4>Files</h4><button data-mu-lib-nav="spaces" class="on">Spaces</button><button data-mu-lib-nav="docs">Documents</button><h4>Media</h4><button data-mu-lib-nav="images">Images</button><button data-mu-lib-nav="videos">Videos</button><button data-mu-lib-nav="podcasts">Podcasts</button><div class="mu-lib-sys"><button data-mu-lib-nav="system">System files</button></div></aside><div class="mu-lib-main"><div class="mu-page-head"><h2 id="mu-lib-title">Spaces</h2><div class="mu-page-tools" id="mu-lib-tools"><button class="mu-btn" id="mu-lib-select">Select</button><button class="mu-btn primary" id="mu-lib-new-space">+ Create a space</button></div></div><div id="mu-lib-pane"></div></div></div>';
  renderPane();
  box.querySelector('#mu-lib-q').addEventListener('input',e=>{ q=e.target.value.toLowerCase().trim(); renderPane(); });
  box.querySelectorAll('[data-mu-lib-nav]').forEach(b=>b.onclick=()=>{
    sec=b.dataset.muLibNav; selecting=false;
    box.querySelectorAll('[data-mu-lib-nav]').forEach(x=>x.classList.toggle('on',x===b));
    const sel=box.querySelector('#mu-lib-select'); if(sel) sel.textContent='Select';
    renderPane();
  });
  box.querySelector('#mu-lib-select').onclick=()=>{
    if(sec!=='spaces'||!spaces.length){ toast(sec==='spaces'?'No spaces yet — create one first.':'Select is only for spaces.'); return; }
    selecting=!selecting;
    box.querySelector('#mu-lib-select').textContent=selecting?'Done':'Select';
    renderPane();
  };
  box.querySelector('#mu-lib-new-space').onclick=()=>{
    const name='Space '+(MU.spaces.length+1);
    MU.spaces.push(name); muSaveJson('ciago_spaces', MU.spaces); renderPane();
    muLogActivity('Created a space: '+name); toast('Space created: '+name);
  };
}
'''
splice('function muRenderLibrary(){', 'function muRail(name){', NEW_LIB)

# ---- 3. muModalMode: four variants (top / act / set). ----
OLD_MODE_COMMENT = "/* The shared modal has two variants: 'top' (search — sits near the top so it\n   never covers the composer) and 'act' (activity detail — a narrower card). */"
NEW_MODE = """/* The shared modal has four variants: 'top' (search — a narrower card near
   the top so it never covers the composer), 'act' (activity detail — a
   narrower card whose own head replaces the generic modal head), and 'set'
   (Settings — one fixed size on every tab, content scrolling inside). */
function muModalMode(mode){
  const w=muWin(); if(!w) return;
  const m=w.querySelector('#mu-modal'); if(m){ m.classList.toggle('mu-top', mode==='top'); m.classList.toggle('mu-act-mode', mode==='act'); }
  const c=w.querySelector('.mu-modal-card'); if(c){ c.classList.toggle('mu-act-card', mode==='act'); c.classList.toggle('mu-settings-card', mode==='set'); c.classList.toggle('mu-search-card', mode==='top'); }
}
"""
a = src.index(OLD_MODE_COMMENT)
b = src.index('function muRailIcon(name){', a)
src = src[:a] + NEW_MODE + src[b:]

# ---- 4. Settings opens in 'set' mode (fixed size). ----
OLD_SET = """function muOpenSettings(sec){
  const w=muWin(); if(!w) return;
  const m=w.querySelector('#mu-modal'); const body=w.querySelector('#mu-modal-body');
  muModalMode('');"""
NEW_SET = """function muOpenSettings(sec){
  const w=muWin(); if(!w) return;
  const m=w.querySelector('#mu-modal'); const body=w.querySelector('#mu-modal-body');
  muModalMode('set');"""
assert OLD_SET in src, 'muOpenSettings anchor missing'
src = src.replace(OLD_SET, NEW_SET, 1)

# ---- 5. File picker: cap its height to the space above the composer. ----
OLD_PICK = """  render();
  pop.hidden=false;
}
function muClosePop(){ const p=document.querySelector('#mu-pop'); if(p) p.hidden=true; }"""
NEW_PICK = """  render();
  /* The popover must fit inside the chat window: cap its height to the space
     above the composer (the CSS 62vh cap is viewport-based and overflows a
     short chat window). The file grid scrolls inside the popover. */
  const shell=w.querySelector('.mu-shell'), wrap=w.querySelector('#mu-composer-wrap');
  if(shell&&wrap&&typeof wrap.getBoundingClientRect==='function'&&typeof shell.getBoundingClientRect==='function'){
    const avail=wrap.getBoundingClientRect().top-shell.getBoundingClientRect().top-22;
    pop.style.maxHeight=Math.max(200,Math.min(440,avail))+'px';
  }
  pop.hidden=false;
}
function muClosePop(){ const p=document.querySelector('#mu-pop'); if(p) p.hidden=true; }"""
assert OLD_PICK in src, 'file picker anchor missing'
src = src.replace(OLD_PICK, NEW_PICK, 1)

p.write_text(src)
print('patched js/app.js OK')
