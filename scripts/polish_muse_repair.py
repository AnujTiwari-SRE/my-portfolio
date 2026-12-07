#!/usr/bin/env python3
"""muse.ai replication repair — all 7 fixes + the 4 user clarifications + the
live-status fix. Run once from the repo root: python3 scripts/polish_muse_repair.py
Each replacement asserts it matched exactly once (byte-exact)."""
import sys

def rep(path, old, new, n=1):
    s = open(path).read()
    c = s.count(old)
    if c == 0 and s.count(new) >= 1:
        print("SKIP (already applied)", path, old[:60].replace('\n', ' '))
        return
    assert c == n, f"{path}: expected {n} of {old[:80]!r}, found {c}"
    open(path, 'w').write(s.replace(old, new))
    print("OK", path, old[:60].replace('\n', ' '))

def rep_block(path, start, end, new, skip_if=None):
    s = open(path).read()
    if skip_if and skip_if in s:
        print("SKIP block (already applied)", path, start[:50].replace('\n', ' '))
        return
    a = s.find(start)
    assert a >= 0, f"{path}: start not found: {start[:60]!r}"
    b = s.find(end, a)
    assert b >= 0, f"{path}: end not found: {end[:60]!r}"
    open(path, 'w').write(s[:a] + new + s[b:])
    print("OK block", path, start[:50].replace('\n', ' '))

JS = 'js/app.js'
CSS = 'css/styles.css'
WK = 'scripts/kv-worker.js'
TS = 'tests/test.js'

# ---------- Fix 1: MU.sendTimes never initialised (Settings throw + stuck Thinking...) ----------
rep(JS, r"""let MU={ chats:[], current:null, view:'chat', rightTab:'activity', status:'ready', activity:[], approvals:[], feed:null, feedLoaded:false, feedLikes:[], goalsDone:[], goalsNew:[], spaces:[], attach:null, activityDetailId:null, name:'Anuj' };""",
r"""let MU={ chats:[], current:null, view:'chat', rightTab:'activity', status:'ready', sendTimes:[], activity:[], approvals:[], feed:null, feedLoaded:false, feedLikes:[], goalsDone:[], goalsNew:[], spaces:[], attach:null, activityDetailId:null, name:'Anuj' };""")

rep(JS, r"""const sent=MU.sendTimes.filter(t=>Date.now()-t<60000).length;""",
r"""const sent=(MU.sendTimes||[]).filter(t=>Date.now()-t<60000).length;""")

# ---------- Live status: muSetStatus swaps the icon; muSyncStatus tracks the live activity ----------
rep(JS, r"""function muSetStatus(state, text){
  MU.status=state;
  const s=document.querySelector('#mu-status-txt'); if(s) s.textContent=text;
  const av=document.querySelector('#mu-avatar'); if(av) av.classList.toggle('working', state!=='ready');
  const si=document.querySelector('#mu-status-ico'); if(si) si.classList.toggle('spin', state!=='ready');
  const ps=document.querySelector('#mu-pill-txt'); if(ps) ps.textContent=text;
  const pa=document.querySelector('#mu-pill'); if(pa) pa.classList.toggle('working', state!=='ready');
}""",
r"""function muSetStatus(state, text){
  MU.status=state;
  const s=document.querySelector('#mu-status-txt'); if(s) s.textContent=text;
  const av=document.querySelector('#mu-avatar'); if(av) av.classList.toggle('working', state!=='ready');
  const si=document.querySelector('#mu-status-ico'); if(si){ if(state!=='ready'){ si.classList.add('working'); si.innerHTML=muRailIcon('working'); } else { si.classList.remove('working'); si.innerHTML=muRailIcon('check'); } }
  const ps=document.querySelector('#mu-pill-txt'); if(ps) ps.textContent=text;
  const pa=document.querySelector('#mu-pill'); if(pa) pa.classList.toggle('working', state!=='ready');
}
/* The header status tracks the live activity: while a task is working it
   shows the current step (the subagent step first — that is the real work);
   when nothing is working it returns to Connected. 'Thinking...' is only
   the brief label muSend sets before the activity is logged. */
function muSyncStatus(){
  const act=(MU.activity||[]).find(a=>a.status==='working');
  if(!act){ muSetStatus('ready','Connected'); return; }
  const pick=steps=>{ if(!steps||!steps.length) return null; return steps.find(s=>s.state==='working')||steps.filter(s=>s.state==='done').pop()||steps[steps.length-1]; };
  const cur=pick(act.subagent&&act.subagent.steps)||pick(act.steps);
  muSetStatus('working', cur?cur.label:'Working…');
}
/* The shared modal has two variants: 'top' (search — sits near the top so it
   never covers the composer) and 'act' (activity detail — a narrower card). */
function muModalMode(mode){
  const w=muWin(); if(!w) return;
  const m=w.querySelector('#mu-modal'); if(m) m.classList.toggle('mu-top', mode==='top');
  const c=w.querySelector('.mu-modal-card'); if(c) c.classList.toggle('mu-act-card', mode==='act');
}""")

# ---------- New icons: 'working' (sparkles) and 'doc' (file) ----------
rep(JS, r"""    attach:'<path d="m20 11-8.2 8.2a5 5 0 0 1-7-7L13 4a3.5 3.5 0 0 1 5 5l-8.2 8.2a2 2 0 0 1-2.8-2.8L14.5 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'""",
r"""    attach:'<path d="m20 11-8.2 8.2a5 5 0 0 1-7-7L13 4a3.5 3.5 0 0 1 5 5l-8.2 8.2a2 2 0 0 1-2.8-2.8L14.5 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    working:'<path d="M12 3.5c.8 4.2 3.3 6.7 7.5 7.5-4.2.8-6.7 3.3-7.5 7.5-.8-4.2-3.3-6.7-7.5-7.5 4.2-.8 6.7-3.3 7.5-7.5Z" fill="currentColor"/><circle cx="18.6" cy="17.4" r="1.4" fill="currentColor"/><circle cx="5.4" cy="18" r="1.1" fill="currentColor"/>',
    doc:'<path d="M6 3h8l4 4v14H6Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M14 3v4h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 12h6M9 16h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'""")

# ---------- Shell HTML: status icon starts as the green check ----------
rep(JS, r"""<span class="mu-status-ico" id="mu-status-ico"></span><span id="mu-status-txt">""",
r"""<span class="mu-status-ico" id="mu-status-ico">'+muRailIcon('check')+'</span><span id="mu-status-txt">""")

# ---------- Shell HTML: composer + (not paperclip) + the attach-popover container ----------
rep(JS, r"""<div class="mu-attach" id="mu-attach" hidden></div><div class="mu-composer">""",
r"""<div class="mu-attach" id="mu-attach" hidden></div><div class="mu-attach-pop" id="mu-attach-pop" hidden></div><div class="mu-composer">""")

rep(JS, r"""id="mu-attach-btn" title="Upload a file from Ciago OS" aria-label="Upload a file">'+muRailIcon('attach')""",
r"""id="mu-attach-btn" title="Upload a file from Ciago OS" aria-label="Upload a file">'+muRailIcon('plus')""")

# ---------- Shell HTML: the avatar pill moves into .mu-main (centred in the
# main pane, not the whole shell) and stacks name over status text ----------
rep(JS, r"""  +'<button class="mu-pill" id="mu-pill" hidden><span class="mu-pill-av"><img src="assets/MyPic.jpeg" alt=""></span><span class="mu-pill-name">Anuj</span><span class="mu-pill-txt" id="mu-pill-txt">Connected</span></button>'
  +'<div class="mu-pop" id="mu-pop" hidden></div>'""",
r"""  +'<div class="mu-pop" id="mu-pop" hidden></div>'""")

rep(JS, r"""  +'</div>'
  +'</main>'
  +'<aside class="mu-right" id="mu-right">'""",
r"""  +'</div>'
  +'<button class="mu-pill" id="mu-pill" hidden><span class="mu-pill-av"><img src="assets/MyPic.jpeg" alt=""></span><span class="mu-pill-txts"><span class="mu-pill-name" id="mu-pill-name">Anuj</span><span class="mu-pill-txt" id="mu-pill-txt">Connected</span></span></button>'
  +'</main>'
  +'<aside class="mu-right" id="mu-right">'""")

# ---------- Fix 2: muNewChat adds the blank chat to MU.chats at once ----------
rep(JS, r"""function muNewChat(){
  MU.current={id:'mu-'+Date.now(), title:'New chat', messages:[], created:Date.now(), updated:Date.now()};
  muShowView('chat'); muRenderThread(); muRenderSidebar('');
  const inp=muWin().querySelector('#mu-input'); if(inp) inp.focus();
}""",
r"""function muNewChat(){
  /* The new blank chat joins MU.chats immediately, so a Side chats entry
     appears at once. Clicking + again while the current chat is still a
     blank entry just focuses it instead of piling up blanks. */
  const cur=MU.current;
  if(!(cur && !cur.messages.length && (MU.chats||[]).some(x=>x.id===cur.id))){
    MU.current={id:'mu-'+Date.now(), title:'New chat', messages:[], created:Date.now(), updated:Date.now()};
    MU.chats=[MU.current].concat(MU.chats||[]).slice(0,20); muSaveChats();
  }
  muShowView('chat'); muRenderThread(); muRenderSidebar('');
  const inp=muWin().querySelector('#mu-input'); if(inp) inp.focus();
}""")

# ---------- Fix 3: migrate old-schema activity entries ({t, text}) on load ----------
rep(JS, r"""function muLoadActivity(){ try{ const a=JSON.parse(localStorage.getItem('ciago_chat_activity')||'[]'); return Array.isArray(a)?a:[]; }catch(e){ return []; } }""",
r"""function muLoadActivity(){ try{ const a=JSON.parse(localStorage.getItem('ciago_chat_activity')||'[]'); if(!Array.isArray(a)) return []; return a.map((x,i)=>{
  /* Old schema (before the replication) saved {t, text} with no title or
     id — those rendered as blank Today rows that opened nothing. Migrate
     them to the new schema; drop entries that have no title at all. */
  if(!x||typeof x!=='object') return null;
  const title=x.title||x.text||x.desc||x.summary||'';
  if(!title) return null;
  return {id:x.id||('act-legacy-'+(x.t||Date.now())+'-'+i), t:x.t||Date.now(), title:String(title).slice(0,120), desc:x.desc||'', status:x.status||'done', steps:Array.isArray(x.steps)&&x.steps.length?x.steps:[{label:'Started', state:'done'},{label:'Completed', state:'done'}], subagent:x.subagent||null, work:x.work||null, summary:x.summary||title};
}).filter(Boolean); }catch(e){ return []; } }""")

# ---------- muLogActivity: always a title + sync the live header status ----------
rep(JS, r"""  MU.activity.unshift(ent); MU.activity=MU.activity.slice(0,20); muSaveActivity();
  if(MU.rightTab==='activity') muRenderTabPane();
  return ent;""",
r"""  if(!ent.title) ent.title=ent.desc||ent.summary||'Activity';
  MU.activity.unshift(ent); MU.activity=MU.activity.slice(0,20); muSaveActivity();
  if(MU.rightTab==='activity') muRenderTabPane();
  muSyncStatus();
  return ent;""")

# ---------- muUpdateActivity: sync the live header status when work completes ----------
rep(JS, r"""  if(MU.activityDetailId===id) muActivityDetail(id);
  const w=muWin(); const row=w&&w.querySelector('[data-mu-act="'+id+'"]');""",
r"""  if(MU.activityDetailId===id) muActivityDetail(id);
  muSyncStatus();
  const w=muWin(); const row=w&&w.querySelector('[data-mu-act="'+id+'"]');""")

# ---------- muRefresh: sync the live header status when the chat opens ----------
rep(JS, r"""function muRefresh(){
  const w=muWin(); if(!w) return;
  MU.chats=muLoadChats();
  muRenderSidebar('');
  muRenderThread();
  muSyncPill();
}""",
r"""function muRefresh(){
  const w=muWin(); if(!w) return;
  MU.chats=muLoadChats();
  muRenderSidebar('');
  muRenderThread();
  muSyncPill();
  muSyncStatus();
}""")

# ---------- Fix 3 (render): never render an untitled row; working rows get the sparkles icon ----------
rep(JS, r"""    html+=items.length?items.map(a=>{
      const ico=a.status==='working'?'<span class="mu-act-spin"></span>':'<span class="mu-act-check">'+muRailIcon('check')+'</span>';""",
r"""    const shown=items.filter(a=>a&&a.title);
    html+=shown.length?shown.map(a=>{
      const ico=a.status==='working'?'<span class="mu-act-working">'+muRailIcon('working')+'</span>':'<span class="mu-act-check">'+muRailIcon('check')+'</span>';""")

# ---------- Fix 4: Feed posts show the real post image ----------
rep(JS, r"""    return '<article class="mu-post"><div class="mu-post-top"><span class="mu-post-ico">'+muRailIcon('feed')+'</span><div><b>'+esc(c.repo||'ciago-os')+'</b><small>'+esc(muRelTime(new Date(c.date||Date.now()).getTime()))+'</small></div></div>'""",
r"""    const owner=String(c.repo||'').split('/')[0]||'';
    const img=c.avatar||(owner?'https://github.com/'+owner+'.png':'');
    return '<article class="mu-post"><div class="mu-post-top"><span class="mu-post-img"><img class="mu-post-gh" src="icons/mac/github.png" alt="">'+(img?'<img class="mu-post-av" src="'+esc(img)+'" alt="" loading="lazy">':'')+'</span><div><b>'+esc(c.repo||'ciago-os')+'</b><small>'+esc(muRelTime(new Date(c.date||Date.now()).getTime()))+'</small></div></div>'""")

rep(JS, r"""  }).join('');
  box.querySelectorAll('[data-mu-like]').forEach(b=>b.onclick=()=>{""",
r"""  }).join('');
  /* A post image that fails to load is dropped, revealing the real GitHub
     source icon underneath — never a broken image. */
  box.querySelectorAll('.mu-post-img .mu-post-av').forEach(im=>im.addEventListener('error',()=>im.remove()));
  box.querySelectorAll('[data-mu-like]').forEach(b=>b.onclick=()=>{""")

# ---------- Fix 3 + clarification (1): activity detail is two columns ----------
rep_block(JS, r"""function muActivityDetail(id){""", r"""function muRenderAttach(){""", r"""function muActivityDetail(id){
  const a=(MU.activity||[]).find(x=>x.id===id); if(!a) return;
  const w=muWin(); if(!w) return;
  MU.activityDetailId=id;
  muModalMode('act');
  const m=w.querySelector('#mu-modal'); const body=w.querySelector('#mu-modal-body');
  w.querySelector('#mu-modal-title').textContent=a.title||'Activity';
  const stepRow=s=>'<p class="mu-step '+s.state+'"><span class="mu-step-ico">'+(s.state==='done'?muRailIcon('check'):s.state==='working'?'<span class="mu-act-working">'+muRailIcon('working')+'</span>':'<span class="mu-step-dot"></span>')+'</span><span>'+esc(s.label)+'</span></p>';
  const steps=a.steps||[];
  const cur=steps.find(s=>s.state==='working')||steps.filter(s=>s.state==='done').pop()||steps[steps.length-1];
  let left='<div class="mu-act-badge '+(a.status==='working'?'working':'done')+'">'+(a.status==='working'?'In progress':'Complete')+'</div>';
  left+='<div class="mu-act-steps">'+steps.map(stepRow).join('')+'</div>';
  if(a.subagent){
    left+='<h4>Subagent \u2014 '+esc(a.subagent.name)+'</h4><div class="mu-act-steps">'+(a.subagent.steps||[]).map(stepRow).join('')+'</div>';
  }
  let right='<h4>Current step</h4><p class="mu-act-cur"><b>'+esc(cur?cur.label:'Started')+'</b></p>';
  if(a.subagent) right+='<p class="mu-act-kv"><span>Tool</span><b>'+esc(a.subagent.name)+'</b></p>';
  if(a.work){
    right+='<p class="mu-act-kv"><span>Path / arguments</span><b>'+esc(a.work.command)+'</b></p>';
    if(a.summary) right+='<p class="mu-act-args">'+esc(a.summary)+'</p>';
    right+='<h4>Result</h4><pre class="mu-work-out">'+esc(a.work.output||'')+'</pre>';
  }
  right+='<h4>Summary</h4><p class="mu-act-sum">'+esc(a.summary||a.title||'')+'</p>';
  body.innerHTML='<div class="mu-act-cols"><div class="mu-act-col">'+left+'</div><div class="mu-act-col">'+right+'</div></div>';
  m.hidden=false;
}
""", 'mu-act-cols')

# ---------- Fix 5 + clarification (2): the file picker is a Finder-style popover ----------
rep_block(JS, r"""function muFilePicker(){""", r"""function muClosePop(){""", r"""/* The + in the composer opens a file picker: a macOS-style open dialog
   anchored above the composer — a sidebar of locations, a file grid with
   icons + names, and an Open button — listing the real Ciago OS files, or
   a file from this device. */
function muFilePicker(){
  const w=muWin(); if(!w) return;
  const pop=w.querySelector('#mu-attach-pop'); if(!pop) return;
  if(!pop.hidden){ pop.hidden=true; return; }
  let loc='home';
  const homeFiles=(typeof VFS!=='undefined'&&(VFS['/home/anuj']||[])).filter(f=>f.charAt(0)!=='.'&&f!=='projects'&&f!=='experience'&&f!=='skills');
  const docFiles=homeFiles.filter(f=>/\.(pdf|md|txt|log|json)$/i.test(f));
  const projFiles=(D.projects||[]).map(p=>p.name);
  const pics=(typeof BG_ORDER!=='undefined'?BG_ORDER:[]).filter(s=>s&&String(s).indexOf('video')!==0).map(s=>({name:(typeof BG_LABELS!=='undefined'&&BG_LABELS[s])||s, sub:'Wallpaper'}));
  const vids=(typeof BG_ORDER!=='undefined'?BG_ORDER:[]).filter(s=>s&&String(s).indexOf('video')===0).map(s=>({name:(typeof BG_LABELS!=='undefined'&&BG_LABELS[s])||s, sub:'Live wallpaper'}));
  const music=[{name:DEFAULT_TRACK.trackName+' \u2014 '+DEFAULT_TRACK.artistName, sub:'Music'}];
  const locs={
    home:{label:'Home', items:homeFiles.map(f=>({name:f, sub:'/home/anuj'})).concat(projFiles.map(f=>({name:f, sub:'Project'})))},
    recent:{label:'Recent', items:[]},
    starred:{label:'Starred', items:[]},
    network:{label:'Network', items:[]},
    documents:{label:'Documents', items:docFiles.map(f=>({name:f, sub:'/home/anuj'}))},
    music:{label:'Music', items:music},
    pictures:{label:'Pictures', items:pics},
    videos:{label:'Videos', items:vids},
    downloads:{label:'Downloads', items:[]}
  };
  const side=['home','recent','starred','network','documents','music','pictures','videos','downloads'];
  const empty={recent:'No recent files.', starred:'No starred files.', network:'No network locations.', downloads:'No downloads in Ciago OS yet.'};
  let sel=null;
  const render=()=>{
    const items=locs[loc].items;
    pop.innerHTML='<div class="mu-fp"><div class="mu-fp-head"><b>Open</b><button class="mu-ico-btn" id="mu-fp-x" aria-label="Close">\u00d7</button></div>'
      +'<div class="mu-fp-body"><nav class="mu-fp-side">'+side.map(k=>'<button data-mu-fp-loc="'+k+'" class="'+(k===loc?'on':'')+'">'+esc(locs[k].label)+'</button>').join('')+'</nav>'
      +'<div class="mu-fp-main"><div class="mu-fp-grid">'+(items.length?items.map((f,i)=>'<button class="mu-fp-file'+(sel===i?' on':'')+'" data-mu-fp-file="'+i+'"><span class="mu-fp-ico">'+muRailIcon('doc')+'</span><span class="mu-fp-name">'+esc(f.name)+'</span><small>'+esc(f.sub||'')+'</small></button>').join(''):'<p class="mu-empty">'+esc(empty[loc]||'No files here yet.')+'</p>')+'</div>'
      +'<div class="mu-fp-foot"><label class="mu-btn" for="mu-file-input">Choose a file\u2026</label><input type="file" id="mu-file-input" hidden><span class="mu-fp-sel" id="mu-fp-sel">'+(sel!=null?esc(items[sel].name):'No file selected')+'</span><button class="mu-btn" id="mu-fp-open"'+(sel!=null?'':' disabled')+'>Open</button></div>'
      +'</div></div></div>';
    pop.querySelector('#mu-fp-x').onclick=()=>{ pop.hidden=true; };
    pop.querySelectorAll('[data-mu-fp-loc]').forEach(b=>b.onclick=()=>{ loc=b.dataset.muFpLoc; sel=null; render(); });
    pop.querySelectorAll('[data-mu-fp-file]').forEach(b=>{
      b.onclick=()=>{ sel=+b.dataset.muFpFile; render(); };
      b.ondblclick=()=>{ MU.attach={name:locs[loc].items[+b.dataset.muFpFile].name}; pop.hidden=true; muRenderAttach(); const inp=w.querySelector('#mu-input'); if(inp) inp.focus(); };
    });
    pop.querySelector('#mu-fp-open').onclick=()=>{
      if(sel==null) return;
      MU.attach={name:locs[loc].items[sel].name}; pop.hidden=true; muRenderAttach();
      const inp=w.querySelector('#mu-input'); if(inp) inp.focus();
    };
    pop.querySelector('#mu-file-input').onchange=e=>{
      const f=e.target.files&&e.target.files[0]; if(!f) return;
      MU.attach={name:f.name}; pop.hidden=true; muRenderAttach();
      const inp=w.querySelector('#mu-input'); if(inp) inp.focus();
    };
  };
  render();
  pop.hidden=false;
}
""", 'mu-fp-side')

# ---------- Modal variants: search is top-aligned; Settings/Shortcuts use the default card ----------
rep(JS, r"""function muSearchOverlay(q){
  const w=muWin(); if(!w) return;
  const m=w.querySelector('#mu-modal'); const body=w.querySelector('#mu-modal-body');
  w.querySelector('#mu-modal-title').textContent='Search';""",
r"""function muSearchOverlay(q){
  const w=muWin(); if(!w) return;
  const m=w.querySelector('#mu-modal'); const body=w.querySelector('#mu-modal-body');
  muModalMode('top');
  w.querySelector('#mu-modal-title').textContent='Search';""")

rep(JS, r"""function muOpenShortcuts(){
  const w=muWin(); if(!w) return;
  const m=w.querySelector('#mu-modal'); const body=w.querySelector('#mu-modal-body');
  w.querySelector('#mu-modal-title').textContent='Keyboard shortcuts';""",
r"""function muOpenShortcuts(){
  const w=muWin(); if(!w) return;
  const m=w.querySelector('#mu-modal'); const body=w.querySelector('#mu-modal-body');
  muModalMode('');
  w.querySelector('#mu-modal-title').textContent='Keyboard shortcuts';""")

rep(JS, r"""function muOpenSettings(sec){
  const w=muWin(); if(!w) return;
  const m=w.querySelector('#mu-modal'); const body=w.querySelector('#mu-modal-body');
  w.querySelector('#mu-modal-title').textContent='Settings';""",
r"""function muOpenSettings(sec){
  const w=muWin(); if(!w) return;
  const m=w.querySelector('#mu-modal'); const body=w.querySelector('#mu-modal-body');
  muModalMode('');
  w.querySelector('#mu-modal-title').textContent='Settings';""")

# ---------- Escape and click-outside also close the attach popover ----------
rep(JS, r"""    if(e.key==='Escape'){ muClosePop(); const m=w.querySelector('#mu-modal'); if(m) m.hidden=true; MU.activityDetailId=null; }""",
r"""    if(e.key==='Escape'){ muClosePop(); const m=w.querySelector('#mu-modal'); if(m) m.hidden=true; MU.activityDetailId=null; const ap=w.querySelector('#mu-attach-pop'); if(ap) ap.hidden=true; }""")

rep(JS, r"""  w.addEventListener('click',e=>{ const pop=w.querySelector('#mu-pop'); if(pop && !pop.hidden && !pop.contains(e.target) && !e.target.closest('#mu-profile') && !e.target.closest('[data-mu-rail="menu"]')) muClosePop(); });""",
r"""  w.addEventListener('click',e=>{ const pop=w.querySelector('#mu-pop'); if(pop && !pop.hidden && !pop.contains(e.target) && !e.target.closest('#mu-profile') && !e.target.closest('[data-mu-rail="menu"]')) muClosePop(); const ap=w.querySelector('#mu-attach-pop'); if(ap && !ap.hidden && !ap.contains(e.target) && !e.target.closest('#mu-attach-btn')) ap.hidden=true; });""")

# ---------- Deploy labels: name the PREVIOUS deploy (Muse.ai replication / run 47753685925) ----------
rep(JS, r"""Latest deploy — Chat sidebar pages is live""",
r"""Latest deploy — Muse.ai replication is live""")
rep(JS, r"""run 47746366552 · success</span><button class="btn small ghost" data-bm="https://github.com/AnujTiwari-SRE/my-portfolio/actions/runs/47746366552">""",
r"""run 47753685925 · success</span><button class="btn small ghost" data-bm="https://github.com/AnujTiwari-SRE/my-portfolio/actions/runs/47753685925">""")
rep(JS, r"""Last known deploy: <b>Chat sidebar pages</b> · run <b>47746366552</b> · <b>success</b>""",
r"""Last known deploy: <b>Muse.ai replication</b> · run <b>47753685925</b> · <b>success</b>""")

# ---------- Worker: the feed payload carries the committer avatar ----------
rep(WK, r"""d.forEach(c => commits.push({ repo: owner + "/" + repo, msg: ((c.commit && c.commit.message) || "").split("\n")[0].slice(0, 120), date: (c.commit && c.commit.author && c.commit.author.date) || null, url: c.html_url || null }));""",
r"""d.forEach(c => commits.push({ repo: owner + "/" + repo, msg: ((c.commit && c.commit.message) || "").split("\n")[0].slice(0, 120), date: (c.commit && c.commit.author && c.commit.author.date) || null, url: c.html_url || null, avatar: (c.author && c.author.avatar_url) || (c.committer && c.committer.avatar_url) || null }));""")

# ================= CSS =================
# Fix the modal card class mismatch: the HTML uses mu-modal-card, the CSS defined mu-modal-box.
s = open(CSS).read()
c = s.count('.mu-modal-box')
assert c == 4, f"css: expected 4 .mu-modal-box, found {c}"
open(CSS, 'w').write(s.replace('.mu-modal-box', '.mu-modal-card'))
print("OK css modal-card rename (4)")

# Status icon: green check when Connected, pulsing cyan sparkles while working.
rep(CSS, r""".mu-status-ico{width:12px;height:12px;border-radius:50%;background:#22c55e;flex:none}
.mu-status-ico.spin{background:transparent;border:2px solid rgba(34,211,238,.35);border-top-color:#22d3ee;animation:mu-spin .8s linear infinite}""",
r""".mu-status-ico{width:16px;height:16px;border-radius:50%;background:rgba(34,197,94,.16);color:#4ade80;display:grid;place-items:center;flex:none}
.mu-status-ico svg{width:10px;height:10px}
.mu-status-ico.working{background:rgba(34,211,238,.14);color:#22d3ee;animation:mu-pulse 1.2s ease-in-out infinite}
@keyframes mu-pulse{0%,100%{opacity:1}50%{opacity:.45}}""")

# Working activity icon: sparkles, not a spinner ring.
rep(CSS, r""".mu-act-spin{width:16px;height:16px;border-radius:50%;border:2px solid rgba(34,211,238,.3);border-top-color:#22d3ee;animation:mu-spin .8s linear infinite;flex:none;margin-top:3px}""",
r""".mu-act-working{width:20px;height:20px;border-radius:50%;background:rgba(34,211,238,.14);color:#22d3ee;display:grid;place-items:center;flex:none;margin-top:1px}
.mu-act-working svg{width:12px;height:12px}""")

# Feed post image (real avatar over the GitHub source icon).
rep(CSS, r""".mu-post-ico{width:32px;height:32px;border-radius:9px;background:rgba(255,255,255,.08);display:grid;place-items:center;color:#9a9a95;flex:none}
.mu-post-ico svg{width:17px;height:17px}""",
r""".mu-post-img{width:40px;height:40px;border-radius:10px;overflow:hidden;position:relative;flex:none;background:rgba(255,255,255,.08);display:grid;place-items:center}
.mu-post-img img{width:100%;height:100%;object-fit:cover;display:block}
.mu-post-img .mu-post-av{position:absolute;inset:0}""")

# Activity detail: two columns + narrower card + top-aligned search modal.
rep(CSS, r""".mu-act-det{padding:4px 2px}""",
r""".mu-act-det{padding:4px 2px}
.mu-act-cols{display:grid;grid-template-columns:1fr 1.15fr;gap:24px}
.mu-act-cur{font-size:14px;margin:2px 0 10px}
.mu-act-kv{display:flex;gap:10px;font-size:13px;margin:6px 0}
.mu-act-kv span{color:#9a9a95;flex:none;width:110px}
.mu-act-kv b{font-weight:500;word-break:break-all}
.mu-act-args{font-size:13px;color:#cfcfc9;white-space:pre-wrap;word-break:break-word;margin:4px 0 10px}""")

rep(CSS, r""".mu-modal-card{width:min(920px,94%);max-height:88%;overflow-y:auto;background:#1a1a1a;border:1px solid rgba(255,255,255,.14);border-radius:16px;padding:20px 22px}""",
r""".mu-modal-card{width:min(920px,94%);max-height:88%;overflow-y:auto;background:#1a1a1a;border:1px solid rgba(255,255,255,.14);border-radius:16px;padding:20px 22px}
.mu-modal.mu-top{place-items:start center;padding-top:7vh}
.mu-modal-card.mu-act-card{width:min(780px,94%)}
@container (max-width:639px){
  .mu-shell .mu-act-cols{grid-template-columns:1fr}
  .mu-shell .mu-act-kv{flex-direction:column;gap:2px}
}""")

# Avatar pill: name over status text (two-line column).
rep(CSS, r""".mu-pill-name{font-weight:600}
.mu-pill-txt{color:#9a9a95}""",
r""".mu-pill-txts{display:flex;flex-direction:column;line-height:1.25;min-width:0;text-align:left}
.mu-pill-name{font-weight:600}
.mu-pill-txt{color:#9a9a95;font-size:12px}""")

# File picker popover (Finder layout) anchored above the composer.
rep(CSS, r""".mu-pop{position:absolute;z-index:9;background:#1a1a1a;border:1px solid rgba(255,255,255,.14);border-radius:12px;min-width:250px;padding:6px}""",
r""".mu-pop{position:absolute;z-index:9;background:#1a1a1a;border:1px solid rgba(255,255,255,.14);border-radius:12px;min-width:250px;padding:6px}
.mu-attach-pop{position:absolute;left:0;right:0;bottom:calc(100% + 10px);z-index:8;background:#1a1a1a;border:1px solid rgba(255,255,255,.14);border-radius:14px;box-shadow:0 20px 50px rgba(0,0,0,.6);max-height:min(440px,62vh);display:flex;flex-direction:column;overflow:hidden}
.mu-attach-pop[hidden]{display:none}
.mu-fp{display:flex;flex-direction:column;min-height:0;flex:1}
.mu-fp-head{display:flex;align-items:center;justify-content:space-between;padding:12px 14px;border-bottom:1px solid rgba(255,255,255,.08);font-size:14px}
.mu-fp-body{display:flex;min-height:0;flex:1}
.mu-fp-side{width:150px;flex:none;border-right:1px solid rgba(255,255,255,.08);padding:8px;overflow-y:auto}
.mu-fp-side button{display:block;width:100%;text-align:left;padding:7px 10px;border-radius:8px;font-size:13px;color:#cfcfc9}
.mu-fp-side button:hover{background:rgba(255,255,255,.07)}
.mu-fp-side button.on{background:rgba(255,255,255,.1);color:#ececea;font-weight:600}
.mu-fp-main{flex:1;min-width:0;display:flex;flex-direction:column}
.mu-fp-grid{flex:1;overflow-y:auto;padding:10px;display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px;align-content:start}
.mu-fp-file{display:flex;flex-direction:column;align-items:center;gap:6px;padding:12px 6px;border-radius:10px;border:1px solid transparent;text-align:center}
.mu-fp-file:hover{background:rgba(255,255,255,.06)}
.mu-fp-file.on{background:rgba(34,211,238,.12);border-color:rgba(34,211,238,.5)}
.mu-fp-ico{width:32px;height:32px;color:#9a9a95;display:grid;place-items:center}
.mu-fp-ico svg{width:26px;height:26px}
.mu-fp-name{font-size:12.5px;word-break:break-word;line-height:1.3}
.mu-fp-file small{color:#9a9a95;font-size:11px}
.mu-fp-foot{display:flex;align-items:center;gap:10px;padding:10px 14px;border-top:1px solid rgba(255,255,255,.08)}
.mu-fp-sel{flex:1;min-width:0;font-size:12.5px;color:#9a9a95;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}""")

# Fix 6 root cause: the closed sidebar (translateX(-110%)) still covered the
# rail's left ~30px at <=839px because its left offset (56px/48px) was not
# cleared. Move it fully off-screen.
rep(CSS, r"""  .mu-shell .mu-side{position:absolute;left:56px;top:0;bottom:0;background:#0a0a0a;z-index:7;transform:translateX(-110%);transition:transform .18s ease-out;width:260px}""",
r"""  .mu-shell .mu-side{position:absolute;left:56px;top:0;bottom:0;background:#0a0a0a;z-index:7;transform:translateX(calc(-100% - 60px));transition:transform .18s ease-out;width:260px}""")

# Phone rail keeps its full width; the file picker stacks on phone.
rep(CSS, r"""  .mu-shell .mu-rail{width:48px}
  .mu-shell .mu-rail button{width:34px;height:34px}""",
r"""  .mu-shell .mu-rail{width:48px;min-width:48px;flex:none}
  .mu-shell .mu-rail button{width:34px;height:34px}
  .mu-shell .mu-fp-body{flex-direction:column}
  .mu-shell .mu-fp-side{width:100%;border-right:0;border-bottom:1px solid rgba(255,255,255,.08);display:flex;flex-wrap:wrap}
  .mu-shell .mu-fp-side button{width:auto}""")

print("ALL PATCHES APPLIED")
