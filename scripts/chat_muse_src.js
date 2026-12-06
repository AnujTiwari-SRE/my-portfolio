/* Chat UI rebuild (Muse shell) — source spliced into js/app.js.
   Replaces the old ChatGPT popover (toggleCopilot/renderCopilot) with the
   user's own chat model UI built as the Muse layout/shell: left icon rail,
   sidebar (Search / Main chat / Side chats / Projects / Artifacts), main
   thread, right panel (Anuj, live status, Activity/Approvals/Identity,
   Today). Layout/shell only — no Muse conversation content, no Bala
   identity, no sign-out anywhere (portfolio, not a real chat AI). Backend unchanged:
   copilotAsk (NVIDIA /api/os/chat, local fallback) + CO_HIST.
   Responsive via CSS container queries on .mu-shell (the window is
   resizable, so viewport media queries would not track it). Animations are
   CSS transform/opacity only — no per-frame JS, no backdrop-filter. */
const CHAT_SPARK='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 1l1.6 7.2L19.8 4l-4 6.2L23 12l-7.2 1.8 4 6.2-6.2-4L12 23l-1.6-7.2L4.2 20l4-6.2L1 12l7.2-1.8-4-6.2 6.2 4z"/></svg>';
const CHAT_MODEL_NAME='Nemotron 3 Ultra';
const CHAT_MODEL_ID='nvidia/nemotron-3-ultra-550b-a55b';
const CHAT_EMAIL='anujtiwaristudent@gmail.com'; /* account email from the user's screenshot */
const CHAT_GOALS=[
  {t:'Ciago CNCP', s:'Cloud OS · Phase 0 MVP'},
  {t:'Bug bounty', s:'First report · Social Deal on Intigriti'},
  {t:'CDAC team project', s:'Dependency Jail with a Beaconing Canary'},
  {t:'Interactive OS Portfolio', s:'Ciago OS · this site'}];
/* The user's real Claude artifacts (from their screenshot, Dec 4) mapped to
   the OS feature each one depicts — clicking one opens that feature. */
const CHAT_ARTIFACTS=[
  {id:'art-dock', title:'Desktop Dock', date:'Dec 4', kind:'Design', act:'dock'},
  {id:'art-taskbar', title:'Ciago OS Futuristic Taskbar', date:'Dec 4', kind:'Design', act:'taskbar'},
  {id:'art-widgets', title:'Ciago OS Widgets', date:'Dec 4', kind:'Design', act:'widgets'}];
const CHAT_CHIPS=['What projects use Rust?','Show Anuj\u2019s experience','What skills does Anuj have?','How do I hire Anuj?'];
let MU={ chats:[], current:null, view:'chat', rightTab:'activity', status:'ready', activity:[], artFilter:'all', artQuery:'', projQuery:'', projSort:'default', sendTimes:[] };
function muLoadChats(){ try{ const a=JSON.parse(localStorage.getItem('ciago_chats')||'[]'); return Array.isArray(a)?a:[]; }catch(e){ return []; } }
function muSaveChats(){ try{ localStorage.setItem('ciago_chats', JSON.stringify((MU.chats||[]).slice(0,20))); }catch(e){} }
function muLoadActivity(){ try{ const a=JSON.parse(localStorage.getItem('ciago_chat_activity')||'[]'); return Array.isArray(a)?a:[]; }catch(e){ return []; } }
function muLogActivity(text){ MU.activity.unshift({t:Date.now(), text:String(text||'').slice(0,120)}); MU.activity=MU.activity.slice(0,20); try{ localStorage.setItem('ciago_chat_activity', JSON.stringify(MU.activity)); }catch(e){} if(MU.rightTab==='activity') muRenderTabPane(); }
function muLoadArtifacts(){ try{ const a=JSON.parse(localStorage.getItem('ciago_chat_artifacts')||'[]'); return Array.isArray(a)?a:[]; }catch(e){ return []; } }
function muSaveArtifacts(a){ try{ localStorage.setItem('ciago_chat_artifacts', JSON.stringify((a||[]).slice(0,30))); }catch(e){} }
function muAllArtifacts(){ return CHAT_ARTIFACTS.concat(muLoadArtifacts()); }
function muGreeting(){ const h=new Date().getHours(); return h<5?"It's a late-night jam session, Anuj.":h<12?"Good morning, Anuj.":h<18?"Good afternoon, Anuj.":"Good evening, Anuj."; }
function muShell(){ return document.querySelector('#mu-shell'); }
function muWin(){ return windows['copilot']; }
function muSetStatus(state, text){
  MU.status=state;
  const s=document.querySelector('#mu-status-txt'); if(s) s.textContent=text;
  const av=document.querySelector('#mu-avatar'); if(av) av.classList.toggle('working', state!=='ready');
  const si=document.querySelector('#mu-status-ico'); if(si) si.classList.toggle('spin', state!=='ready');
}
function muRailIcon(name){
  const p={
    chat:'<path d="M21 12a8 8 0 0 1-8 8H5l-2 2V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
    search:'<circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m20 20-4-4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    notes:'<path d="M5 19.5 6.2 15.8 15.5 6.5a2.1 2.1 0 0 1 3 3L9.2 18.8Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M13.5 8.5l3 3" fill="none" stroke="currentColor" stroke-width="1.8"/>',
    ideas:'<path d="M9 18h6M10 21h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.8.6 1.1 1.2 1.1 2.2h5c0-1 .3-1.6 1.1-2.2A6 6 0 0 0 12 3Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
    tasks:'<rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m8.5 12.5 2.5 2.5 4.5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    spaces:'<rect x="4" y="4" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="13" y="4" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="4" y="13" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="13" y="13" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/>',
    plus:'<path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    download:'<path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 19.5h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    menu:'<path d="M5 7h14M5 12h14M5 17h14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    panel:'<rect x="3" y="4" width="18" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9 4v16" stroke="currentColor" stroke-width="1.8"/>',
    side:'<rect x="3" y="4" width="18" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M15 4v16" stroke="currentColor" stroke-width="1.8"/>'
  }[name]||'';
  return '<svg viewBox="0 0 24 24" aria-hidden="true">'+p+'</svg>';
}
function muShellHTML(){
  return '<div class="mu-shell" id="mu-shell">'
  +'<nav class="mu-rail" aria-label="Chat sections">'
  +'<button data-mu-rail="chat" class="on" title="Chat">'+muRailIcon('chat')+'</button>'
  +'<button data-mu-rail="search" title="Search">'+muRailIcon('search')+'</button>'
  +'<button data-mu-rail="notes" title="Notes">'+muRailIcon('notes')+'</button>'
  +'<button data-mu-rail="ideas" title="Ideas">'+muRailIcon('ideas')+'</button>'
  +'<button data-mu-rail="tasks" title="Today">'+muRailIcon('tasks')+'</button>'
  +'<button data-mu-rail="spaces" title="Overview">'+muRailIcon('spaces')+'</button>'
  +'<button data-mu-rail="new" title="New chat">'+muRailIcon('plus')+'</button>'
  +'<span class="mu-rail-sp"></span>'
  +'<button data-mu-rail="download" title="Download resume">'+muRailIcon('download')+'</button>'
  +'<button data-mu-rail="menu" title="Menu">'+muRailIcon('menu')+'</button>'
  +'</nav>'
  +'<aside class="mu-side" id="mu-side">'
  +'<div class="mu-search">'+muRailIcon('search')+'<input id="mu-q" placeholder="Search chats" aria-label="Search chats"></div>'
  +'<button class="mu-mainchat on" data-mu-view="chat">Main chat</button>'
  +'<div class="mu-sec-h">Side chats</div>'
  +'<div class="mu-chats" id="mu-chats"></div>'
  +'<div class="mu-sec-h">Workspace</div>'
  +'<button class="mu-nav" data-mu-view="projects">Projects</button>'
  +'<button class="mu-nav" data-mu-view="artifacts">Artifacts</button>'
  +'<div class="mu-profile" id="mu-profile" role="button" tabindex="0" aria-label="Account menu"><span class="mu-avatar-sm"><img src="assets/MyPic.jpeg" alt=""></span><span class="mu-profile-name">Anuj Tiwari <small>· Free</small></span><span class="mu-profile-caret">▾</span></div>'
  +'</aside>'
  +'<div class="mu-backdrop" id="mu-backdrop"></div>'
  +'<main class="mu-main" id="mu-main">'
  +'<header class="mu-top"><button class="mu-ico-btn" id="mu-side-toggle" title="Toggle sidebar" aria-label="Toggle sidebar">'+muRailIcon('side')+'</button><span class="mu-top-title">Chat</span><span class="mu-top-sp"></span><button class="mu-ico-btn" id="mu-right-toggle" title="Toggle panel" aria-label="Toggle panel">'+muRailIcon('panel')+'</button></header>'
  +'<div class="mu-stage" id="mu-stage">'
  +'<section class="mu-view mu-view-chat" id="mu-view-chat">'
  +'<div class="mu-hello" id="mu-hello"><h2><span class="mu-spark">'+CHAT_SPARK+'</span><span id="mu-greeting">'+esc(muGreeting())+'</span></h2><div class="mu-composer-slot" id="mu-hello-slot"></div><div class="mu-chips" id="mu-chips">'+CHAT_CHIPS.map(c=>'<button class="mu-chip" data-q="'+esc(c)+'">'+esc(c)+'</button>').join('')+'</div></div>'
  +'<div class="mu-messages" id="mu-messages" hidden><div class="mu-thread" id="mu-thread"></div></div>'
  +'<div class="mu-composer-wrap" id="mu-composer-wrap"><div class="mu-composer"><textarea id="mu-input" rows="1" placeholder="How can I help you today?" aria-label="Message"></textarea><div class="mu-tools"><button class="mu-model" id="mu-model">'+esc(CHAT_MODEL_NAME)+' ▾</button><span class="mu-spacer"></span><button class="mu-send" id="mu-send" aria-label="Send" disabled><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg></button></div></div><div class="mu-foot" id="mu-foot" hidden>AI can make mistakes. Please double-check responses.</div></div>'
  +'</section>'
  +'<section class="mu-view" id="mu-view-search" hidden><div class="mu-page"><h2>Search</h2><input id="mu-search-input" class="mu-page-input" placeholder="Search saved chats and projects" aria-label="Search saved chats and projects"><div id="mu-search-results" class="mu-results"></div></div></section>'
  +'<section class="mu-view" id="mu-view-projects" hidden><div class="mu-page"><div class="mu-page-head"><h2>Projects</h2><span class="mu-page-tools"><button class="mu-ico-btn" id="mu-proj-search-btn" title="Search projects" aria-label="Search projects">'+muRailIcon('search')+'</button><button class="mu-ico-btn" id="mu-proj-sort" title="Sort projects" aria-label="Sort projects">⇅</button><button class="mu-btn" id="mu-proj-new">New project</button></span></div><input id="mu-proj-q" class="mu-page-input" placeholder="Search projects" aria-label="Search projects" hidden><div id="mu-proj-list" class="mu-cards"></div></div></section>'
  +'<section class="mu-view" id="mu-view-artifacts" hidden><div class="mu-page"><div class="mu-page-head"><h2>Artifacts</h2><span class="mu-page-tools"><button class="mu-ico-btn" id="mu-art-search-btn" title="Search artifacts" aria-label="Search artifacts">'+muRailIcon('search')+'</button><button class="mu-ico-btn" id="mu-art-new" title="New artifact" aria-label="New artifact">+</button></span></div><input id="mu-art-q" class="mu-page-input" placeholder="Search artifacts" aria-label="Search artifacts" hidden><div class="mu-tabs-row" id="mu-art-tabs"><button data-mu-arttab="all" class="on">All</button><button data-mu-arttab="yours">Yours</button><button data-mu-arttab="shared">Shared with you</button></div><h3 class="mu-sub-h">Make something new</h3><div class="mu-make" id="mu-make"><button data-mu-make="Docs"><span class="mu-make-ico docs">▤</span>Docs</button><button data-mu-make="Slides"><span class="mu-make-ico slides">▦</span>Slides</button><button data-mu-make="Design"><span class="mu-make-ico design">◐</span>Design</button></div><div id="mu-art-list" class="mu-cards"></div></div></section>'
  +'</div>'
  +'</main>'
  +'<aside class="mu-right" id="mu-right">'
  +'<div class="mu-who"><span class="mu-avatar" id="mu-avatar"><img src="assets/MyPic.jpeg" alt="Anuj Tiwari"></span><b>Anuj</b><span class="mu-status" id="mu-status"><span class="mu-status-ico" id="mu-status-ico"></span><span id="mu-status-txt">Ready</span></span></div>'
  +'<div class="mu-tabs" role="tablist"><button data-mu-tab="activity" class="on">Activity</button><button data-mu-tab="approvals">Approvals</button><button data-mu-tab="identity">Identity</button></div>'
  +'<div class="mu-tabpane" id="mu-tabpane"></div>'
  +'<div class="mu-today"><div class="mu-today-h">Today</div><div id="mu-today-list">'+CHAT_GOALS.map(g=>'<div class="mu-goal"><span class="mu-goal-dot"></span><div><b>'+esc(g.t)+'</b><small>'+esc(g.s)+'</small></div></div>').join('')+'</div></div>'
  +'</aside>'
  +'<div class="mu-pop" id="mu-pop" hidden></div>'
  +'<div class="mu-modal" id="mu-modal" hidden><div class="mu-modal-card" role="dialog" aria-label="Chat settings"><div class="mu-modal-head"><b id="mu-modal-title">Settings</b><button class="mu-ico-btn" id="mu-modal-x" aria-label="Close">×</button></div><div class="mu-modal-body" id="mu-modal-body"></div></div></div>'
  +'</div>';
}
function openChat(){
  const w=openWindow('copilot','Chat', muShellHTML());
  if(!w) return;
  const body=w.querySelector('.win-body'); if(body){ body.style.padding='0'; body.style.overflow='hidden'; body.style.position='relative'; }
  if(!w._muWired){ w._muWired=true; muWire(w); }
  muRefresh();
  const inp=w.querySelector('#mu-input'); if(inp && !muShell().classList.contains('mu-side-open')) inp.focus();
}
function muWire(w){
  MU.chats=muLoadChats(); MU.activity=muLoadActivity();
  if(!MU.current) MU.current={id:'mu-'+Date.now(), title:'New chat', messages:[], created:Date.now(), updated:Date.now()};
  /* Rail */
  w.querySelectorAll('[data-mu-rail]').forEach(b=>b.onclick=()=>muRail(b.dataset.muRail));
  /* Sidebar */
  w.querySelector('#mu-q').addEventListener('input',e=>muRenderSidebar(e.target.value));
  w.querySelectorAll('[data-mu-view]').forEach(b=>b.onclick=()=>muShowView(b.dataset.muView));
  const prof=w.querySelector('#mu-profile'); prof.onclick=()=>muProfileMenu(); prof.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); muProfileMenu(); } });
  /* Topbar */
  w.querySelector('#mu-side-toggle').onclick=()=>{ const s=muShell(); s.classList.toggle('mu-side-open'); muSyncBackdrop(); };
  w.querySelector('#mu-right-toggle').onclick=()=>{ const s=muShell(); s.classList.toggle('mu-right-open'); muSyncBackdrop(); };
  w.querySelector('#mu-backdrop').onclick=()=>{ const s=muShell(); s.classList.remove('mu-side-open'); s.classList.remove('mu-right-open'); muSyncBackdrop(); };
  /* Composer */
  const inp=w.querySelector('#mu-input'), send=w.querySelector('#mu-send');
  inp.addEventListener('input',()=>{ inp.style.height='auto'; inp.style.height=Math.min(inp.scrollHeight,200)+'px'; send.disabled=!inp.value.trim(); });
  inp.addEventListener('keydown',e=>{ if(e.key==='Enter'&&!e.shiftKey){ e.preventDefault(); muSend(); } e.stopPropagation(); });
  send.onclick=()=>muSend();
  w.querySelector('#mu-model').onclick=()=>muModelPop();
  w.querySelectorAll('.mu-chip').forEach(c=>c.onclick=()=>muSend(c.dataset.q));
  /* Views */
  w.querySelector('#mu-search-input').addEventListener('input',e=>muRenderSearch(e.target.value));
  const pq=w.querySelector('#mu-proj-q'); pq.addEventListener('input',()=>muRenderProjects());
  w.querySelector('#mu-proj-search-btn').onclick=()=>{ pq.hidden=!pq.hidden; if(!pq.hidden) pq.focus(); };
  w.querySelector('#mu-proj-sort').onclick=()=>{ MU.projSort=MU.projSort==='az'?'default':'az'; muRenderProjects(); };
  w.querySelector('#mu-proj-new').onclick=()=>route('projecthub');
  const aq=w.querySelector('#mu-art-q'); aq.addEventListener('input',()=>muRenderArtifacts());
  w.querySelector('#mu-art-search-btn').onclick=()=>{ aq.hidden=!aq.hidden; if(!aq.hidden) aq.focus(); };
  w.querySelector('#mu-art-new').onclick=()=>muNewArtifact('Design');
  w.querySelectorAll('#mu-art-tabs button').forEach(b=>b.onclick=()=>{ MU.artFilter=b.dataset.muArttab; w.querySelectorAll('#mu-art-tabs button').forEach(x=>x.classList.toggle('on',x===b)); muRenderArtifacts(); });
  w.querySelectorAll('#mu-make button').forEach(b=>b.onclick=()=>muMakeArtifact(b.dataset.muMake));
  /* Right panel tabs */
  w.querySelectorAll('[data-mu-tab]').forEach(b=>b.onclick=()=>{ MU.rightTab=b.dataset.muTab; w.querySelectorAll('[data-mu-tab]').forEach(x=>x.classList.toggle('on',x===b)); muRenderTabPane(); });
  /* Modal close button (shared by Settings and Shortcuts) */
  w.querySelector('#mu-modal-x').onclick=()=>{ w.querySelector('#mu-modal').hidden=true; };
  /* Chat shortcuts: Ctrl+, opens Settings, Ctrl+/ opens Shortcuts (inside the chat window only) */
  w.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&e.key===','){ e.preventDefault(); muOpenSettings('general'); }
    if((e.ctrlKey||e.metaKey)&&e.key==='/'){ e.preventDefault(); muOpenShortcuts(); }
    if(e.key==='Escape'){ muClosePop(); const m=w.querySelector('#mu-modal'); if(m) m.hidden=true; }
  });
  /* Clicking anywhere else in the window closes the small popovers */
  w.addEventListener('click',e=>{ const pop=w.querySelector('#mu-pop'); if(pop && !pop.hidden && !pop.contains(e.target) && !e.target.closest('#mu-profile') && !e.target.closest('[data-mu-rail="menu"]') && !e.target.closest('#mu-model')) muClosePop(); });
  muRenderSidebar(''); muRenderTabPane(); muRenderProjects(); muRenderArtifacts(); muRenderSearch('');
}
function muSyncBackdrop(){ const s=muShell(); if(!s) return; const w=s.clientWidth||0; const open=(s.classList.contains('mu-side-open')&&w<=760)||(s.classList.contains('mu-right-open')&&w<=1100); const b=s.querySelector('#mu-backdrop'); if(b) b.style.display=open?'block':'none'; }
function muRefresh(){
  const w=muWin(); if(!w) return;
  MU.chats=muLoadChats();
  muRenderSidebar((w.querySelector('#mu-q')||{value:''}).value);
  muRenderThread();
}

function muAddMsgEl(role, text){
  const thread=document.querySelector('#mu-thread'); if(!thread) return null;
  const el=document.createElement('div');
  if(role==='user'){ el.className='mu-msg mu-user'; el.textContent=text; }
  else { el.className='mu-msg mu-bot'; const s=document.createElement('span'); s.className='mu-bot-spark'; s.innerHTML=CHAT_SPARK; const b=document.createElement('div'); b.textContent=text; el.appendChild(s); el.appendChild(b); }
  thread.appendChild(el);
  const m=document.querySelector('#mu-messages'); if(m) m.scrollTop=m.scrollHeight;
  return el;
}
function muRenderThread(){
  const w=muWin(); if(!w) return;
  const hello=w.querySelector('#mu-hello'), msgs=w.querySelector('#mu-messages'), thread=w.querySelector('#mu-thread'), wrap=w.querySelector('#mu-composer-wrap'), slot=w.querySelector('#mu-hello-slot'), foot=w.querySelector('#mu-foot'), view=w.querySelector('#mu-view-chat');
  if(!hello||!msgs||!thread||!wrap) return;
  const c=MU.current||{messages:[]};
  thread.innerHTML='';
  const chatting=c.messages.length>0;
  hello.style.display=chatting?'none':'flex';
  msgs.hidden=!chatting;
  if(chatting){ view.appendChild(wrap); if(foot) foot.hidden=false; }
  else { slot.appendChild(wrap); if(foot) foot.hidden=true; }
  c.messages.forEach(m=>muAddMsgEl(m.role, m.content));
  msgs.scrollTop=msgs.scrollHeight;
}
function muNewChat(){
  MU.current={id:'mu-'+Date.now(), title:'New chat', messages:[], created:Date.now(), updated:Date.now()};
  muShowView('chat'); muRenderThread(); muRenderSidebar((muWin().querySelector('#mu-q')||{value:''}).value);
  const inp=muWin().querySelector('#mu-input'); if(inp) inp.focus();
}
function muOpenChat(id){
  const c=(MU.chats||[]).find(x=>x.id===id); if(!c) return;
  MU.current=c; muShowView('chat'); muRenderThread(); muRenderSidebar((muWin().querySelector('#mu-q')||{value:''}).value);
}
function muDeleteChat(id, ev){
  if(ev) ev.stopPropagation();
  MU.chats=(MU.chats||[]).filter(x=>x.id!==id); muSaveChats();
  if(MU.current&&MU.current.id===id) MU.current={id:'mu-'+Date.now(), title:'New chat', messages:[], created:Date.now(), updated:Date.now()};
  muRenderSidebar((muWin().querySelector('#mu-q')||{value:''}).value); muRenderThread();
}
function muPersistCurrent(){
  if(!MU.current||!MU.current.messages.length) return;
  MU.current.updated=Date.now();
  const i=(MU.chats||[]).findIndex(x=>x.id===MU.current.id);
  if(i>=0) MU.chats[i]=MU.current; else MU.chats.unshift(MU.current);
  MU.chats=MU.chats.slice(0,20); muSaveChats();
}
async function muSend(preset){
  const w=muWin(); if(!w) return;
  const inp=w.querySelector('#mu-input'), send=w.querySelector('#mu-send');
  const q=(preset||(inp?inp.value:'')||'').trim(); if(!q) return;
  if(inp){ inp.value=''; inp.style.height='auto'; send.disabled=true; }
  if(!MU.current) MU.current={id:'mu-'+Date.now(), title:'New chat', messages:[], created:Date.now(), updated:Date.now()};
  if(!MU.current.messages.length) MU.current.title=q.slice(0,40);
  muShowView('chat');
  const first=!MU.current.messages.length;
  MU.current.messages.push({role:'user', content:q});
  muAddMsgEl('user', q);
  if(first) muRenderThread();
  muSetStatus('thinking','Thinking…');
  const thinking=muAddMsgEl('bot','…');
  const ans=await copilotAsk(q,'ask');
  if(thinking) thinking.querySelector('div').textContent=ans;
  MU.current.messages.push({role:'assistant', content:ans});
  muPersistCurrent(); muRenderSidebar((w.querySelector('#mu-q')||{value:''}).value);
  muLogActivity('Asked: '+q.slice(0,60));
  MU.sendTimes.push(Date.now()); MU.sendTimes=MU.sendTimes.filter(t=>Date.now()-t<60000);
  muSetStatus('ready','Ready');
  const m=w.querySelector('#mu-messages'); if(m) m.scrollTop=m.scrollHeight;
}
function muRenderSidebar(q){
  const w=muWin(); if(!w) return;
  const list=w.querySelector('#mu-chats'); if(!list) return;
  const needle=String(q||'').toLowerCase().trim();
  const chats=(MU.chats||[]).filter(c=>!needle||(c.title+' '+c.messages.map(m=>m.content).join(' ')).toLowerCase().indexOf(needle)!==-1);
  list.innerHTML=chats.length?chats.map(c=>'<div class="mu-chat-item'+(MU.current&&MU.current.id===c.id?' on':'')+'" data-mu-chat="'+esc(c.id)+'" role="button" tabindex="0"><span class="mu-chat-title">'+esc(c.title||'New chat')+'</span><button class="mu-chat-del" data-mu-del="'+esc(c.id)+'" aria-label="Delete chat">×</button></div>').join(''):'<div class="mu-empty">'+(needle?'No chats match “'+esc(q)+'”.':'No saved chats yet — send a message and it will show up here.')+'</div>';
  list.querySelectorAll('[data-mu-chat]').forEach(el=>{ el.onclick=()=>muOpenChat(el.dataset.muChat); });
  list.querySelectorAll('[data-mu-del]').forEach(el=>{ el.onclick=e=>muDeleteChat(el.dataset.muDel, e); });
  w.querySelectorAll('.mu-mainchat, .mu-nav').forEach(b=>b.classList.toggle('on', (b.dataset.muView||'')===MU.view));
}
function muShowView(name){
  const w=muWin(); if(!w) return;
  MU.view=name;
  ['chat','search','projects','artifacts'].forEach(v=>{ const el=w.querySelector('#mu-view-'+v); if(el) el.hidden=v!==name; });
  w.querySelectorAll('.mu-mainchat, .mu-nav').forEach(b=>b.classList.toggle('on', (b.dataset.muView||'')===name));
  w.querySelectorAll('[data-mu-rail]').forEach(b=>b.classList.toggle('on', (b.dataset.muRail==='chat'&&name==='chat')||(b.dataset.muRail==='search'&&name==='search')));
  const s=muShell(); if(s) s.classList.remove('mu-side-open');
  muSyncBackdrop();
  if(name==='chat'){ const inp=w.querySelector('#mu-input'); if(inp) inp.focus(); }
  if(name==='search'){ const si=w.querySelector('#mu-search-input'); if(si) si.focus(); }
}
function muRenderSearch(q){
  const w=muWin(); if(!w) return;
  const box=w.querySelector('#mu-search-results'); if(!box) return;
  const needle=String(q||'').toLowerCase().trim();
  if(!needle){ box.innerHTML='<p class="mu-empty">Search your saved chats and Anuj\u2019s projects.</p>'; return; }
  const chats=(MU.chats||[]).filter(c=>(c.title+' '+c.messages.map(m=>m.content).join(' ')).toLowerCase().indexOf(needle)!==-1);
  const projs=(D.projects||[]).filter(p=>((p.name||'')+' '+(p.tagline||'')+' '+((p.tags||[]).join(' '))).toLowerCase().indexOf(needle)!==-1);
  let html='';
  if(chats.length) html+='<div class="mu-res-h">Chats</div>'+chats.map(c=>'<button class="mu-res" data-mu-open-chat="'+esc(c.id)+'"><b>'+esc(c.title||'New chat')+'</b><small>'+esc((c.messages[0]||{content:''}).content.slice(0,80))+'</small></button>').join('');
  if(projs.length) html+='<div class="mu-res-h">Projects</div>'+projs.map(p=>'<button class="mu-res" data-mu-open-proj="'+esc(p.slug)+'"><b>'+esc(p.name)+'</b><small>'+esc(p.tagline||'')+'</small></button>').join('');
  box.innerHTML=html||'<p class="mu-empty">Nothing matches “'+esc(q)+'”.</p>';
  box.querySelectorAll('[data-mu-open-chat]').forEach(b=>b.onclick=()=>muOpenChat(b.dataset.muOpenChat));
  box.querySelectorAll('[data-mu-open-proj]').forEach(b=>b.onclick=()=>openProject(b.dataset.muOpenProj));
}
function muRenderProjects(){
  const w=muWin(); if(!w) return;
  const list=w.querySelector('#mu-proj-list'); if(!list) return;
  let projs=(D.projects||[]).slice();
  const needle=String(MU.projQuery||'').toLowerCase().trim();
  if(needle) projs=projs.filter(p=>((p.name||'')+' '+(p.tagline||'')+' '+((p.tags||[]).join(' '))).toLowerCase().indexOf(needle)!==-1);
  if(MU.projSort==='az') projs.sort((a,b)=>(a.name||'').localeCompare(b.name||''));
  list.innerHTML=projs.length?projs.map(p=>'<div class="mu-card"><div class="mu-card-top"><b>'+esc(p.name)+'</b><span class="mu-badge'+(p.visibility==='private'?' private':'')+'">'+esc(p.visibility||'—')+'</span></div><p>'+esc(p.tagline||'')+'</p><p class="mu-muted">'+esc((p.stack||[]).join(' · '))+'</p><button class="mu-btn" data-mu-proj="'+esc(p.slug)+'">Open →</button></div>').join(''):'<p class="mu-empty">No projects match.</p>';
  list.querySelectorAll('[data-mu-proj]').forEach(b=>b.onclick=()=>openProject(b.dataset.muProj));
}
function muArtifactDate(d){ const dt=d instanceof Date?d:new Date(d); return dt.toLocaleDateString('en-US',{month:'short',day:'numeric'}); }
function muRenderArtifacts(){
  const w=muWin(); if(!w) return;
  const list=w.querySelector('#mu-art-list'); if(!list) return;
  const needle=String(MU.artQuery||'').toLowerCase().trim();
  let arts=muAllArtifacts();
  if(MU.artFilter==='shared'){ list.innerHTML='<p class="mu-empty">Nothing shared with you — this is a personal portfolio.</p>'; return; }
  if(needle) arts=arts.filter(a=>(a.title+' '+a.kind).toLowerCase().indexOf(needle)!==-1);
  list.innerHTML=arts.length?arts.map(a=>'<div class="mu-card mu-art"><div class="mu-art-thumb '+esc(a.kind.toLowerCase())+'">'+esc(a.kind==='Docs'?'▤':a.kind==='Slides'?'▦':'◐')+'</div><div class="mu-card-top"><b>'+esc(a.title)+'</b>'+(a.id.indexOf('art-u')===0?'<button class="mu-chat-del" data-mu-art-del="'+esc(a.id)+'" aria-label="Delete artifact">×</button>':'')+'</div><p class="mu-muted">'+esc(a.kind)+' · '+esc(a.date)+'</p><button class="mu-btn" data-mu-art="'+esc(a.id)+'">Open →</button></div>').join(''):'<p class="mu-empty">No artifacts match.</p>';
  list.querySelectorAll('[data-mu-art]').forEach(b=>b.onclick=()=>muOpenArtifact(b.dataset.muArt));
  list.querySelectorAll('[data-mu-art-del]').forEach(b=>b.onclick=e=>{ e.stopPropagation(); const a=muLoadArtifacts().filter(x=>x.id!==b.dataset.muArtDel); muSaveArtifacts(a); muRenderArtifacts(); });
}
function muOpenArtifact(id){
  const a=muAllArtifacts().find(x=>x.id===id); if(!a) return;
  if(a.act==='dock'){ const sd=document.getElementById('side-dock'); if(sd){ if(sd._dockOpenNow) sd._dockOpenNow(); else sd.classList.add('open'); } toast('Desktop Dock — the side dock is open.'); return; }
  if(a.act==='taskbar'){ toggleAppGrid(); return; }
  if(a.act==='widgets'){ toggleWidgets(); return; }
  muArtifactDetail(a);
}
function muArtifactDetail(a){
  const go=a.kind==='Docs'?['Open in Notes',()=>route('notes')]:a.kind==='Slides'?['Open Projects',()=>route('projects')]:['Open in Code',()=>route('code')];
  openWindow('artifact-'+a.id, a.title, '<p class="muted">'+esc(a.kind)+' artifact · created '+esc(a.date)+'</p><p>'+esc(a.title)+' is one of Anuj\u2019s saved outputs. Content for it lives in the app below.</p><button class="btn" id="art-go">'+esc(go[0])+'</button>');
  const b=document.querySelector('#art-go'); if(b) b.onclick=()=>{ go[1](); };
}
function muMakeArtifact(kind){
  const a={id:'art-u'+Date.now(), title:'Untitled '+kind.toLowerCase(), date:muArtifactDate(new Date()), kind:kind, act:null};
  const all=muLoadArtifacts(); all.unshift(a); muSaveArtifacts(all);
  muLogActivity('Created a '+kind.toLowerCase()+' artifact');
  muRenderArtifacts(); muArtifactDetail(a);
}
function muRail(name){
  const w=muWin(); if(!w) return;
  if(name==='chat'){ muShowView('chat'); return; }
  if(name==='search'){ muShowView('search'); return; }
  if(name==='notes'){ route('notes'); return; }
  if(name==='ideas'){ route('projects'); return; }
  if(name==='tasks'){ const s=muShell(); if(s){ s.classList.add('mu-right-open'); muSyncBackdrop(); const t=w.querySelector('#mu-today-list'); if(t){ t.scrollIntoView({block:'nearest'}); t.classList.add('mu-flash'); setTimeout(()=>t.classList.remove('mu-flash'), 900); } } return; }
  if(name==='spaces'){ toggleOverview(); return; }
  if(name==='new'){ muNewChat(); return; }
  if(name==='download'){ muDownloadResume(); return; }
  if(name==='menu'){ muHamMenu(); return; }
}
function muDownloadResume(){
  const a=document.createElement('a'); a.href='Anuj_Resume.pdf'; a.download='Anuj_Resume.pdf'; document.body.appendChild(a); a.click(); a.remove();
  toast('Downloading Anuj_Resume.pdf');
}

function muRenderTabPane(){
  const w=muWin(); if(!w) return;
  const pane=w.querySelector('#mu-tabpane'); if(!pane) return;
  if(MU.rightTab==='activity'){
    const items=(MU.activity||[]);
    pane.innerHTML=items.length?items.map(a=>'<div class="mu-act"><span class="mu-act-dot"></span><div><b>'+esc(a.text)+'</b><small>'+esc(new Date(a.t).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'}))+'</small></div></div>').join(''):'<p class="mu-empty">No activity yet — send a message and it will show up here.</p>';
    return;
  }
  if(MU.rightTab==='approvals'){
    pane.innerHTML='<p class="mu-empty">No approvals pending. The chat answers directly from Anuj\u2019s portfolio data — it never takes an action that needs your approval.</p>';
    return;
  }
  const li=(D.socials||[]).find(x=>/linkedin/i.test(x.label||''));
  pane.innerHTML='<div class="mu-ident"><span class="mu-ident-spark">'+CHAT_SPARK+'</span><div><b>Chat</b><small>Anuj\u2019s portfolio assistant</small></div></div>'
  +'<p class="mu-ident-row"><span>Model</span><b>'+esc(CHAT_MODEL_ID)+'</b></p>'
  +'<p class="mu-ident-row"><span>Provider</span><b>NVIDIA</b></p>'
  +'<p class="mu-ident-row"><span>Account</span><b>Anuj Kumar Tiwari · Free</b></p>'
  +'<p class="mu-empty">Answers only from the portfolio data files (data/*.json). No web, no guessing.'+(li?'':'')+'</p>';
}
function muClosePop(){ const p=document.querySelector('#mu-pop'); if(p) p.hidden=true; const mp=document.querySelector('#mu-model-pop'); if(mp) mp.remove(); }
function muShowPop(cls, html){
  const w=muWin(); if(!w) return;
  const pop=w.querySelector('#mu-pop'); pop.className='mu-pop '+cls; pop.innerHTML=html; pop.hidden=false;
}
function muProfileMenu(){
  muShowPop('profile',
    '<div class="mu-acc-mail">'+esc(CHAT_EMAIL)+'</div>'
    +'<button data-mu-acc="settings">Settings</button>'
    +'<button data-mu-acc="language">Language</button>'
    +'<button data-mu-acc="help">Help</button>'
    +'<button data-mu-acc="upgrade">Upgrade plan</button>'
    +'<button data-mu-acc="apps">Get apps and extensions</button>');
  const pop=muWin().querySelector('#mu-pop');
  pop.querySelectorAll('[data-mu-acc]').forEach(b=>b.onclick=()=>{
    const a=b.dataset.muAcc; muClosePop();
    if(a==='settings') muOpenSettings('general');
    else if(a==='language') muOpenSettings('language');
    else if(a==='help') muOpenSettings('help');
    else if(a==='upgrade') notify({title:'Free plan', body:'This portfolio chat is free — there is nothing to upgrade.', icon:'info', category:'system'});
    else if(a==='apps'){ toggleAppGrid(); }
  });
}
function muHamMenu(){
  muShowPop('ham',
    '<button data-mu-ham="shortcuts">Keyboard shortcuts <span>Ctrl+/</span></button>'
    +'<button data-mu-ham="download">Download apps</button>'
    +'<button data-mu-ham="report">Report an issue</button>'
    +'<button data-mu-ham="settings">Settings <span>Ctrl+,</span></button>');
  const pop=muWin().querySelector('#mu-pop');
  pop.querySelectorAll('[data-mu-ham]').forEach(b=>b.onclick=()=>{
    const a=b.dataset.muHam; muClosePop();
    if(a==='shortcuts') muOpenShortcuts();
    else if(a==='download') muDownloadResume();
    else if(a==='report') route('contact');
    else if(a==='settings') muOpenSettings('general');
  });
}
function muOpenShortcuts(){
  const w=muWin(); if(!w) return;
  const m=w.querySelector('#mu-modal'); const body=w.querySelector('#mu-modal-body');
  w.querySelector('#mu-modal-title').textContent='Keyboard shortcuts';
  body.innerHTML='<div class="mu-kbd-list">'
  +[['Ctrl+K','Open Spotlight search'],['Esc','Close panels and overlays'],['W','Toggle widgets'],['Enter','Send the message'],['Shift+Enter','New line in the message'],['Ctrl+,','Open Chat settings'],['Ctrl+/','Open this list']].map(([k,d])=>'<p class="mu-kbd-row"><kbd>'+esc(k)+'</kbd><span>'+esc(d)+'</span></p>').join('')
  +'</div><p class="mu-empty">Shortcuts work while the Chat window is open. Ctrl+K works anywhere in Ciago OS.</p>';
  m.hidden=false;
}
function muModelPop(){
  const w=muWin(); if(!w) return;
  muClosePop();
  const wrap=w.querySelector('#mu-composer-wrap'); if(!wrap) return;
  const d=document.createElement('div'); d.className='mu-model-pop'; d.id='mu-model-pop';
  d.innerHTML='<b>'+esc(CHAT_MODEL_NAME)+'</b><p class="mu-muted">'+esc(CHAT_MODEL_ID)+'</p><p>Nemotron 3 Ultra — 550B total / 55B active per token, up to 1M context. Served by NVIDIA. Temperature 0.7, max 512 tokens.</p><p class="mu-muted">Answers only from Anuj\u2019s portfolio data. No web, no guessing.</p>';
  wrap.appendChild(d);
}
const MU_SETTINGS=[
  ['general','General'],['browser','Browser'],['connectors','Connectors'],['wallet','Wallet'],['secure','Secure Store'],['permissions','Permissions'],['messaging','Messaging channels'],['devices','Devices'],['data','Data controls'],['voice','Voice and avatar'],['help','Help and support'],['legal','Legal info']];
function muOpenSettings(sec){
  const w=muWin(); if(!w) return;
  const m=w.querySelector('#mu-modal'); const body=w.querySelector('#mu-modal-body');
  w.querySelector('#mu-modal-title').textContent='Settings';
  const render=(s)=>{
    const nav=MU_SETTINGS.map(([k,l])=>'<button data-mu-set="'+k+'" class="'+(k===s?'on':'')+'">'+esc(l)+'</button>').join('');
    body.innerHTML='<div class="mu-set-layout"><nav class="mu-set-nav">'+nav+'</nav><div class="mu-set-content">'+muSettingsHTML(s)+'</div></div>';
    body.querySelectorAll('[data-mu-set]').forEach(b=>b.onclick=()=>render(b.dataset.muSet));
    muSettingsWire(s, body);
  };
  render(sec||'general');
  m.hidden=false;
}
function muSettingsHTML(s){
  const p=D.profile||{};
  if(s==='general'){
    const sent=MU.sendTimes.filter(t=>Date.now()-t<60000).length;
    return '<h3>General</h3><div class="mu-set-card"><b>'+esc(p.name||'Anuj Kumar Tiwari')+'</b><span class="mu-muted">'+esc(CHAT_EMAIL)+' · Free plan</span></div>'
    +'<h4>Usage</h4><p>Plan: <b>Free</b> — this portfolio chat is free, there is nothing to upgrade.</p><p>Edge rate limit: <b>10 messages a minute</b> per visitor.</p><p>Sent in the last minute: <b>'+sent+' / 10</b></p>'
    +'<h4>Language</h4><button class="mu-set-row" data-mu-setgo="language">Language <span>English ›</span></button>'
    +'<h4>Appearance</h4><label>Theme</label><select id="mu-set-theme"><option value="aero">Aero Glass (default)</option><option value="fedora">Fedora Dark</option><option value="parrot">Parrot Green</option><option value="matrix">Matrix</option><option value="amber">Amber Terminal</option><option value="macos">macOS (optional)</option></select>'
    +'<label>Background</label><select id="mu-set-bg"><option value="moonlit">Moonlit Mountains — blossom tree (default)</option><option value="mountains">Mountains — lake sunset</option><option value="valley">Valley — sunset road</option><option value="aurora">Aurora — glass waves</option><option value="assassin">Cyber Assassin</option><option value="hacker">Faceless Hacker</option><option value="anime">Pink-Haired Hacker</option><option value="skull">Red Data Skull</option><option value="mystic">Mystic Hacker</option><option value="itachi">Itachi Wallpaper</option></select>';
  }
  if(s==='language') return '<h3>Language</h3><p class="mu-set-row">English <span>✓</span></p><p class="mu-empty">Only English is available in this portfolio.</p><button class="mu-btn" data-mu-setgo="general">‹ Back to General</button>';
  if(s==='browser') return '<h3>Browser</h3><p>Links from the chat open in the Ciago Browser, the portfolio\u2019s own browser with the Ciago proxy.</p><button class="mu-btn" id="mu-set-browser">Open Ciago Browser</button>';
  if(s==='connectors') return '<h3>Connectors</h3><p class="mu-set-row">NVIDIA — chat model <span class="mu-dot-ok">Connected</span></p><p class="mu-set-row">YouTube Data API — music search <span class="mu-dot-ok">Connected</span></p><p class="mu-empty">The chat answers through NVIDIA; nothing else leaves the browser.</p>';
  if(s==='wallet') return '<h3>Wallet</h3><p class="mu-empty">No wallet in this portfolio — nothing is sold here.</p>';
  if(s==='secure') return '<h3>Secure Store</h3><p class="mu-empty">No secrets are stored in this browser. The chat key lives only on the Cloudflare edge as a Worker secret.</p>';
  if(s==='permissions') return '<h3>Permissions</h3><p class="mu-set-row">Notifications <span>'+esc(Notification.permission)+'</span></p><p class="mu-set-row">Microphone / Camera <span>Not requested</span></p><button class="mu-btn" id="mu-set-notif">Send a test notification</button>';
  if(s==='messaging') return '<h3>Messaging channels</h3><p class="mu-empty">This chat lives here only — no WhatsApp, Messenger or email channel.</p>';
  if(s==='devices') return '<h3>Devices</h3><p class="mu-set-row">This device <span>'+esc(navigator.platform||'—')+'</span></p><p class="mu-set-row">CPU cores <span>'+esc(String(navigator.hardwareConcurrency||'—'))+'</span></p><p class="mu-set-row">Device memory <span>'+esc(navigator.deviceMemory?navigator.deviceMemory+' GB':'—')+'</span></p><p class="mu-set-row">Screen <span>'+esc(innerWidth+'×'+innerHeight)+'</span></p>';
  if(s==='data') return '<h3>Data controls</h3><p>Saved chats in this browser: <b>'+(MU.chats||[]).length+'</b> — stored only here, in localStorage.</p><button class="mu-btn" id="mu-set-clear">Clear chat history</button><p class="mu-empty">Clearing removes every saved chat and the activity log from this browser.</p>';
  if(s==='voice') return '<h3>Voice and avatar</h3><p><img src="assets/MyPic.jpeg" alt="Anuj Tiwari" style="width:56px;height:56px;border-radius:50%;object-fit:cover;display:block;margin-bottom:8px"></p><p class="mu-empty">Voice input is not available in this portfolio.</p>';
  if(s==='help') return '<h3>Help and support</h3><p>How to use Ciago OS, and how to reach Anuj.</p><button class="mu-btn" id="mu-set-how">How to use Ciago OS</button> <button class="mu-btn" id="mu-set-contact">Contact Anuj</button>';
  return '<h3>Legal info</h3><p class="mu-empty">Personal portfolio of Anuj Kumar Tiwari. The chat answers only from the portfolio data files. No account, no tracking beyond this browser.</p>';
}
function muSettingsWire(s, body){
  if(s==='general'){
    const th=body.querySelector('#mu-set-theme'); if(th){ th.value=document.body.dataset.theme||'aero'; th.onchange=()=>{ document.body.dataset.theme=th.value; try{ localStorage.setItem('ciago_theme', th.value); }catch(e){} }; }
    const bg=body.querySelector('#mu-set-bg'); if(bg){ bg.value=(typeof bgSettings!=='undefined'&&bgSettings.style)||'moonlit'; bg.onchange=()=>{ setWallpaper(bg.value); }; }
  }
  body.querySelectorAll('[data-mu-setgo]').forEach(b=>b.onclick=()=>muOpenSettings(b.dataset.muSetgo));
  const br=body.querySelector('#mu-set-browser'); if(br) br.onclick=()=>{ muWin().querySelector('#mu-modal').hidden=true; route('browser'); };
  const nt=body.querySelector('#mu-set-notif'); if(nt) nt.onclick=()=>notify({title:'Test notification', body:'Notifications are working.', icon:'info', category:'system'});
  const cl=body.querySelector('#mu-set-clear');
  if(cl) cl.onclick=()=>{ if(cl.dataset.arm){ MU.chats=[]; MU.activity=[]; muSaveChats(); try{ localStorage.removeItem('ciago_chat_activity'); }catch(e){} MU.current={id:'mu-'+Date.now(), title:'New chat', messages:[], created:Date.now(), updated:Date.now()}; muRenderSidebar(''); muRenderThread(); muRenderTabPane(); muOpenSettings('data'); toast('Chat history cleared.'); } else { cl.dataset.arm='1'; cl.textContent='Click again to confirm'; } };
  const hw=body.querySelector('#mu-set-how'); if(hw) hw.onclick=()=>{ muWin().querySelector('#mu-modal').hidden=true; openWindow('readme','README.txt', readmeHTML()); };
  const ct=body.querySelector('#mu-set-contact'); if(ct) ct.onclick=()=>{ muWin().querySelector('#mu-modal').hidden=true; route('contact'); };
}
