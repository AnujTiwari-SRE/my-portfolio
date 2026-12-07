/* Chat UI rebuild (Muse shell) — source spliced into js/app.js.
   Replicates the muse.ai web UI exactly inside the Ciago OS chat app
   (user-approved 2026-12-07 10:11 IST): left icon rail (Chat / Feed /
   Ideas / Goals / Library / +), sidebar (Search box, Main chat, Side chats,
   profile — NO Search/Projects/Artifacts anywhere, NO sign-out anywhere),
   main thread + Feed/Ideas/Goals/Library pages, right panel (Anuj, live
   status, Activity/Approvals/Identity — real activity with a LIVE detail
   popup, approvals that expand, Identity with SOUL/MEMORY cards), avatar
   pill below the Dynamic Island when the panel is closed, composer with
   no model picker and a + file picker, dark (near-black) default, full
   Settings pages from the user's screenshots (no messaging-channels page).
   The new orange chat-bubble logo replaces the Claude spark everywhere.
   Layout/shell only — no Muse conversation content, no Bala identity.
   Backend unchanged: copilotAsk (NVIDIA /api/os/chat, local fallback) +
   CO_HIST. The chat UI writes nothing to KV (localStorage only; the Feed
   page reads the existing /api/os/feed endpoint). Responsive via CSS
   container queries on .mu-shell (the window is resizable, so viewport
   media queries would not track it). Animations are CSS transform/opacity
   only — no per-frame JS, no backdrop-filter. */
const CHAT_LOGO='icons/ai-chat-icon.svg';
const CHAT_MODEL_NAME='Nemotron 3 Ultra';
const CHAT_MODEL_ID='nvidia/nemotron-3-ultra-550b-a55b';
const CHAT_EMAIL='anujtiwaristudent@gmail.com'; /* account email from the user's screenshot */
const CHAT_GOALS=[
  {t:'CDAC five-student team project', s:'Dependency Jail synopsis sent December 5; awaiting the team\u2019s decision on whether to lock it in.'},
  {t:'Bug bounty hunting from scratch', s:'Profile/member ID test is ready to run in Burp Repeater \u2014 no order or voucher needed.'},
  {t:'Ciago CNCP Phase 0', s:'Waiting for your picks on workload, cloud/region/GPU, local specs, and splittability, plus a yes or no on the optional status page.'},
  {t:'Interactive OS Portfolio', s:'Ciago OS \u00b7 this site \u2014 the chat now replicates the muse.ai UI.'}];
/* The user's real ideas, as shown on their Muse Ideas page (2026-12-07).
   Grouped exactly as there; nothing invented. Clicking one starts a chat
   about it. */
const CHAT_IDEAS=[
  {g:'', t:'I can audit your dead GitHub portfolio links', s:'I can check your AnujTiwari-Student account live and audit every Student link in your portfolio data, after its 404 on November 30. You get each dead link listed with its AnujTiwari-SRE repoint, so you can decide whether to confirm the account status or recreate the repos.'},
  {g:'', t:'I can audit your live build against your reference images', s:'I can open the live Ciago OS build in a browser and compare the monitor, quick settings, Start menu, widgets, and File Explorer against your reference images, then list exactly what still differs. I will not start the polish build, so you can approve Phase 4 or point at the gaps in one pass.'},
  {g:'', t:'I can write your Social Deal IDOR run sheet', s:'I can write the exact run sheet for your ready profile test on www.socialdeal.nl, with the one member ID swap, a side-by-side comparison, and a draft Intigriti report that leaves out the known issues from 18 November 2026. You only run it in Burp on port 8081 and paste back the two responses.'},
  {g:'', t:'Decide Phase 0 on one priced pick sheet', s:'I can put your five open Phase 0 picks on one page, with the five-hour-a-week cost recomputed from the GPU prices checked on 2 and 3 December. It will also state what Blender 5.3 and KubeVirt v1.10.0 change for the Blender viewport build, so you can tick the choices in one sitting.'},
  {g:'Financial management', t:'I can cost your Phase 0 choices before you build', s:'I can rebuild your Phase 0 decision sheet with live Mumbai prices for AWS A10G and GCP L4, model five hours a week for on-demand and spot, and wire in your 80% warning and 100% stop billing cap.'},
  {g:'Financial management', t:'Show me your internet bill. I\u2019ll find a better plan and help you get your provider to lower it.', s:'I\u2019ll check every plan and promo at your address. You see the best offer before anything changes.'},
  {g:'Financial management', t:'Set a savings goal. I\u2019ll flag up what to cut when you go off track.', s:'Name a goal and I\u2019ll track your spending against it, then tell you exactly what to cut to catch up.'},
  {g:'Financial management', t:'Tell me your postcode. I\u2019ll check if you can switch electricity plans and find you the best deal.', s:'I\u2019ll compare real plans on your usage, fine print included. Can\u2019t switch? I\u2019ll find other ways to save.'}];
/* The user's real scheduled tasks, as shown in their Muse right panel
   (2026-12-07) — all Paused. Only the three named there are listed. */
const CHAT_SCHED=[
  {t:'Verify final LinkedIn post live at 10:15 IST', s:'Paused'},
  {t:'LinkedIn image reminder - 1:30 PM', s:'Paused'},
  {t:'LinkedIn image reminder - 8:45 PM', s:'Paused'}];
/* The user's real approval history from the deploy work on 2026-12-07
   morning (times are IST, as shown in their Approvals history screenshot).
   Rendered with relative times, so they stay correct. */
const CHAT_APPROVALS_SEED=[
  {t:Date.UTC(2026,11,7,3,59), icon:'globe', title:'Run Cloudflare API code in Cloudflare', desc:'Bala wants to list keys in a Cloudflare KV namespace that start with "plog:". This is for the scheduled task "Chat UI Deploy After Kv Reset".', status:'Denied', tool:'execute', code:'cloudflare.request({method:"GET", path:"/accounts/" + accountId + "/storage/kv/namespaces/" + ns + "/keys?prefix=plog:"})'},
  {t:Date.UTC(2026,11,7,3,57), icon:'globe', title:'Run Cloudflare API code in Cloudflare', desc:'Bala wants to check today\u2019s Cloudflare KV usage to confirm the limit is being managed.', status:'Allowed', tool:'execute', code:'cloudflare.request({method:"POST", path:"/graphql", body:{query:"kvOperationsAdaptiveGroups"}})'},
  {t:Date.UTC(2026,11,7,3,50), icon:'globe', title:'Run Cloudflare API code in Cloudflare', desc:'Bala wants to reorganise the search, products, and artifacts scrollbars into the sidebar so clicking an item opens its content in a new chat page, and update the KV cache handling to prevent it from being exhausted.', status:'Allowed', tool:'execute', code:'Push the sidebar-pages build to GitHub; the GitHub Actions workflow uploads to KV and deploys the worker.'},
  {t:Date.UTC(2026,11,7,3,46), icon:'globe', title:'Run Cloudflare API code in Cloudflare', desc:'Bala wants to list keys in Cloudflare KV storage that start with "plog:". This is for the scheduled task "Chat Ui Deploy After Kv Reset".', status:'Allowed', tool:'execute', code:'cloudflare.request({method:"GET", path:"/accounts/" + accountId + "/storage/kv/namespaces/" + ns + "/keys?prefix=plog:"})'}];
const CHAT_CHIPS=['What projects use Rust?','Show Anuj\u2019s experience','What skills does Anuj have?','How do I hire Anuj?'];
let MU={ chats:[], current:null, view:'chat', rightTab:'activity', status:'ready', activity:[], approvals:[], feed:null, feedLoaded:false, feedLikes:[], goalsDone:[], goalsNew:[], spaces:[], attach:null, activityDetailId:null, name:'Anuj' };
function muLoadChats(){ try{ const a=JSON.parse(localStorage.getItem('ciago_chats')||'[]'); return Array.isArray(a)?a:[]; }catch(e){ return []; } }
function muSaveChats(){ try{ localStorage.setItem('ciago_chats', JSON.stringify((MU.chats||[]).slice(0,20))); }catch(e){} }
function muLoadActivity(){ try{ const a=JSON.parse(localStorage.getItem('ciago_chat_activity')||'[]'); return Array.isArray(a)?a:[]; }catch(e){ return []; } }
function muSaveActivity(){ try{ localStorage.setItem('ciago_chat_activity', JSON.stringify((MU.activity||[]).slice(0,20))); }catch(e){} }
function muLoadApprovals(){ try{ const a=JSON.parse(localStorage.getItem('ciago_chat_approvals')||'null'); return Array.isArray(a)?a:null; }catch(e){ return null; } }
function muSaveApprovals(){ try{ localStorage.setItem('ciago_chat_approvals', JSON.stringify((MU.approvals||[]).slice(0,30))); }catch(e){} }
function muLoadStr(key, def){ try{ const v=localStorage.getItem(key); return v==null?def:v; }catch(e){ return def; } }
function muLoadJson(key, def){ try{ const a=JSON.parse(localStorage.getItem(key)||'null'); return Array.isArray(a)?a:def; }catch(e){ return def; } }
function muSaveJson(key, val){ try{ localStorage.setItem(key, JSON.stringify(val)); }catch(e){} }
/* Log an activity entry. A string makes a simple completed entry; an object
   carries the live detail (steps, subagent, work) for the detail popup. */
function muLogActivity(e){
  const now=Date.now();
  const ent=typeof e==='string'
    ? {id:'act-'+now+'-'+Math.floor(Math.random()*1e6), t:now, title:e, desc:'', status:'done', steps:[{label:'Started', state:'done'},{label:'Completed', state:'done'}], subagent:null, work:null, summary:e}
    : Object.assign({id:'act-'+now+'-'+Math.floor(Math.random()*1e6), t:now, status:'working', steps:[{label:'Started', state:'done'}], subagent:null, work:null, summary:''}, e);
  MU.activity.unshift(ent); MU.activity=MU.activity.slice(0,20); muSaveActivity();
  if(MU.rightTab==='activity') muRenderTabPane();
  return ent;
}
function muUpdateActivity(id, patch){
  const a=(MU.activity||[]).find(x=>x.id===id); if(!a) return;
  Object.assign(a, patch); muSaveActivity();
  if(MU.rightTab==='activity') muRenderTabPane();
  if(MU.activityDetailId===id) muActivityDetail(id);
  const w=muWin(); const row=w&&w.querySelector('[data-mu-act="'+id+'"]');
  if(row){ row.classList.add('mu-flash'); setTimeout(()=>row.classList.remove('mu-flash'), 900); }
}
function muRelTime(t){
  const s=Math.max(0, Math.floor((Date.now()-t)/1000));
  if(s<60) return 'just now';
  if(s<3600) return Math.floor(s/60)+'m ago';
  if(s<86400) return Math.floor(s/3600)+'h ago';
  return new Date(t).toLocaleDateString('en-IN',{day:'numeric',month:'short'});
}
function muGreeting(){ const h=new Date().getHours(); return h<5?"It's a late-night jam session, Anuj.":h<12?"Good morning, Anuj.":h<18?"Good afternoon, Anuj.":"Good evening, Anuj."; }
function muShell(){ return document.querySelector('#mu-shell'); }
function muWin(){ return windows['copilot']; }
function muSetStatus(state, text){
  MU.status=state;
  const s=document.querySelector('#mu-status-txt'); if(s) s.textContent=text;
  const av=document.querySelector('#mu-avatar'); if(av) av.classList.toggle('working', state!=='ready');
  const si=document.querySelector('#mu-status-ico'); if(si) si.classList.toggle('spin', state!=='ready');
  const ps=document.querySelector('#mu-pill-txt'); if(ps) ps.textContent=text;
  const pa=document.querySelector('#mu-pill'); if(pa) pa.classList.toggle('working', state!=='ready');
}
function muRailIcon(name){
  const p={
    chat:'<path d="M21 12a8 8 0 0 1-8 8H5l-2 2V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
    search:'<circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m20 20-4-4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    feed:'<rect x="3" y="4" width="18" height="16" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M7 9h10M7 13h10M7 17h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    notes:'<path d="M5 19.5 6.2 15.8 15.5 6.5a2.1 2.1 0 0 1 3 3L9.2 18.8Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M13.5 8.5l3 3" fill="none" stroke="currentColor" stroke-width="1.8"/>',
    ideas:'<path d="M9 18h6M10 21h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.8.6 1.1 1.2 1.1 2.2h5c0-1 .3-1.6 1.1-2.2A6 6 0 0 0 12 3Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
    tasks:'<rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m8.5 12.5 2.5 2.5 4.5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    library:'<path d="M6 4v16M11 4v16M16 4v16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M4 20h16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    spaces:'<rect x="4" y="4" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="13" y="4" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="4" y="13" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="13" y="13" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/>',
    plus:'<path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    download:'<path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 19.5h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    menu:'<path d="M5 7h14M5 12h14M5 17h14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    panel:'<rect x="3" y="4" width="18" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9 4v16" stroke="currentColor" stroke-width="1.8"/>',
    side:'<rect x="3" y="4" width="18" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M15 4v16" stroke="currentColor" stroke-width="1.8"/>',
    globe:'<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3 12h18M12 3c2.6 2.6 4 5.7 4 9s-1.4 6.4-4 9c-2.6-2.6-4-5.7-4-9s1.4-6.4 4-9z" fill="none" stroke="currentColor" stroke-width="1.8"/>',
    cloud:'<path d="M7 18.5a4 4 0 0 1-.9-7.9 5.5 5.5 0 0 1 10.7-1.6A3.5 3.5 0 0 1 17.5 18.5Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
    check:'<path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    list:'<path d="M8.5 6h12M8.5 12h12M8.5 18h12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M4 6h.01M4 12h.01M4 18h.01" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
    shield:'<path d="M12 3l7 2.8v5.4c0 4.4-2.9 7.6-7 9.8-4.1-2.2-7-5.4-7-9.8V5.8Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="m9 11.8 2.2 2.2 4-4.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    finger:'<path d="M12 12.5a1.5 1.5 0 0 1 1.5 1.5c0 1.6-.3 3.2-.9 4.7M12 9.5a4.5 4.5 0 0 1 4.5 4.5c0 2.1-.4 4.2-1.3 6.1M12 6.5a7.5 7.5 0 0 1 7.5 7.5c0 2.7-.6 5.4-1.8 7.8M9.3 14.5a2.7 2.7 0 0 1 2.7-2.7M6.5 15.5A7.5 7.5 0 0 1 9 8.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    heart:'<path d="M12 20.5S3.8 15.6 3.8 9.8A4.4 4.4 0 0 1 12 6.7a4.4 4.4 0 0 1 8.2 3.1c0 5.8-8.2 10.7-8.2 10.7z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
    heartfill:'<path d="M12 20.5S3.8 15.6 3.8 9.8A4.4 4.4 0 0 1 12 6.7a4.4 4.4 0 0 1 8.2 3.1c0 5.8-8.2 10.7-8.2 10.7z" fill="currentColor" stroke="none"/>',
    attach:'<path d="m20 11-8.2 8.2a5 5 0 0 1-7-7L13 4a3.5 3.5 0 0 1 5 5l-8.2 8.2a2 2 0 0 1-2.8-2.8L14.5 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
  }[name]||'';
  return '<svg viewBox="0 0 24 24" aria-hidden="true">'+p+'</svg>';
}

function muShellHTML(){
  return '<div class="mu-shell" id="mu-shell">'
  +'<nav class="mu-rail" aria-label="Chat sections"><div class="mu-rail-main">'
  +'<button data-mu-rail="chat" class="on" title="Chat">'+muRailIcon('chat')+'</button>'
  +'<button data-mu-rail="feed" title="Feed">'+muRailIcon('feed')+'</button>'
  +'<button data-mu-rail="ideas" title="Ideas">'+muRailIcon('ideas')+'</button>'
  +'<button data-mu-rail="goals" title="Goals">'+muRailIcon('tasks')+'</button>'
  +'<button data-mu-rail="library" title="Library">'+muRailIcon('library')+'</button>'
  +'<button data-mu-rail="new" title="New workspace">'+muRailIcon('plus')+'</button>'
  +'</div><span class="mu-rail-sp"></span><div class="mu-rail-bottom">'
  +'<button data-mu-rail="download" title="Download resume">'+muRailIcon('download')+'</button>'
  +'<button data-mu-rail="menu" title="Menu">'+muRailIcon('menu')+'</button>'
  +'</div></nav>'
  +'<aside class="mu-side" id="mu-side">'
  +'<div class="mu-search">'+muRailIcon('search')+'<input id="mu-q" placeholder="Search chats" aria-label="Search chats" readonly></div>'
  +'<button class="mu-mainchat on" data-mu-view="chat">Main chat</button>'
  +'<div class="mu-sec-h">Side chats <button class="mu-sec-plus" id="mu-new-side" title="New side chat" aria-label="New side chat">+</button></div>'
  +'<div class="mu-chats" id="mu-chats"></div>'
  +'<div class="mu-profile" id="mu-profile" role="button" tabindex="0" aria-label="Account menu"><span class="mu-avatar-sm"><img src="assets/MyPic.jpeg" alt=""></span><span class="mu-profile-name">Anuj Tiwari <small>\u00b7 Free</small></span><span class="mu-profile-caret">\u25be</span></div>'
  +'</aside>'
  +'<div class="mu-backdrop" id="mu-backdrop"></div>'
  +'<main class="mu-main" id="mu-main">'
  +'<header class="mu-top"><button class="mu-ico-btn" id="mu-side-toggle" title="Toggle sidebar" aria-label="Toggle sidebar">'+muRailIcon('side')+'</button><span class="mu-top-title">Chat</span><span class="mu-top-sp"></span><button class="mu-ico-btn" id="mu-right-toggle" title="Toggle panel" aria-label="Toggle panel">'+muRailIcon('panel')+'</button></header>'
  +'<div class="mu-stage" id="mu-stage">'
  +'<section class="mu-view mu-view-chat" id="mu-view-chat">'
  +'<div class="mu-hello" id="mu-hello"><h2><span class="mu-logo"><img src="'+CHAT_LOGO+'" alt=""></span><span id="mu-greeting">'+esc(muGreeting())+'</span></h2><div class="mu-composer-slot" id="mu-hello-slot"></div><div class="mu-chips" id="mu-chips">'+CHAT_CHIPS.map(c=>'<button class="mu-chip" data-q="'+esc(c)+'">'+esc(c)+'</button>').join('')+'</div></div>'
  +'<div class="mu-messages" id="mu-messages" hidden><div class="mu-thread" id="mu-thread"></div></div>'
  +'<div class="mu-composer-wrap" id="mu-composer-wrap"><div class="mu-attach" id="mu-attach" hidden></div><div class="mu-composer"><textarea id="mu-input" rows="1" placeholder="How can I help you today?" aria-label="Message"></textarea><div class="mu-tools"><button class="mu-ico-btn mu-attach-btn" id="mu-attach-btn" title="Upload a file from Ciago OS" aria-label="Upload a file">'+muRailIcon('attach')+'</button><span class="mu-spacer"></span><button class="mu-send" id="mu-send" aria-label="Send" disabled><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg></button></div></div><div class="mu-foot" id="mu-foot" hidden>AI can make mistakes. Please double-check responses.</div></div>'
  +'</section>'
  +'<section class="mu-view" id="mu-view-feed" hidden><div class="mu-page"><h2>Feed</h2><p class="mu-page-sub">Latest commits + edge health \u2014 from /api/os/feed</p><div id="mu-feed-list" class="mu-feed"></div></div></section>'
  +'<section class="mu-view" id="mu-view-ideas" hidden><div class="mu-page"><h2>Ideas</h2><p class="mu-page-sub">I\u2019m always thinking about new and different ways to help you. I\u2019ll surface my favourite ideas here.</p><div id="mu-ideas-list"></div></div></section>'
  +'<section class="mu-view" id="mu-view-goals" hidden><div class="mu-page"><h2>Goals</h2><div class="mu-goals-track"><span class="mu-track-dot"></span><b>Tracking</b></div><div id="mu-goals-list"></div><h3 class="mu-sub-h">Create a goal</h3><div id="mu-goals-new"></div></div></section>'
  +'<section class="mu-view" id="mu-view-library" hidden><div class="mu-page"><h2>Library</h2><div id="mu-lib-list"></div></div></section>'
  +'</div>'
  +'</main>'
  +'<aside class="mu-right" id="mu-right">'
  +'<div class="mu-who"><span class="mu-avatar" id="mu-avatar"><img src="assets/MyPic.jpeg" alt="Anuj Tiwari"></span><b id="mu-who-name">Anuj</b><span class="mu-status" id="mu-status"><span class="mu-status-ico" id="mu-status-ico"></span><span id="mu-status-txt">Connected</span></span></div>'
  +'<div class="mu-tabs" role="tablist"><button data-mu-tab="activity" class="on" title="Activity">'+muRailIcon('list')+'</button><button data-mu-tab="approvals" title="Approvals">'+muRailIcon('shield')+'</button><button data-mu-tab="identity" title="Identity">'+muRailIcon('finger')+'</button></div>'
  +'<div class="mu-tabpane" id="mu-tabpane"></div>'
  +'</aside>'
  +'<button class="mu-pill" id="mu-pill" hidden><span class="mu-pill-av"><img src="assets/MyPic.jpeg" alt=""></span><span class="mu-pill-name">Anuj</span><span class="mu-pill-txt" id="mu-pill-txt">Connected</span></button>'
  +'<div class="mu-pop" id="mu-pop" hidden></div>'
  +'<div class="mu-modal" id="mu-modal" hidden><div class="mu-modal-card" role="dialog" aria-label="Chat settings"><div class="mu-modal-head"><b id="mu-modal-title">Settings</b><button class="mu-ico-btn" id="mu-modal-x" aria-label="Close">\u00d7</button></div><div class="mu-modal-body" id="mu-modal-body"></div></div></div>'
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
  MU.approvals=muLoadApprovals()||CHAT_APPROVALS_SEED.slice(); muSaveApprovals();
  MU.feedLikes=muLoadJson('ciago_feed_likes', []);
  MU.goalsDone=muLoadJson('ciago_goals_done', []);
  MU.goalsNew=muLoadJson('ciago_goals_new', []);
  MU.spaces=muLoadJson('ciago_spaces', []);
  MU.name=muLoadStr('ciago_chat_name', 'Anuj');
  if(!MU.current) MU.current={id:'mu-'+Date.now(), title:'New chat', messages:[], created:Date.now(), updated:Date.now()};
  /* Rail */
  w.querySelectorAll('[data-mu-rail]').forEach(b=>b.onclick=()=>muRail(b.dataset.muRail));
  /* Sidebar */
  const qbox=w.querySelector('#mu-q');
  qbox.addEventListener('click',()=>muSearchOverlay(''));
  qbox.addEventListener('focus',()=>muSearchOverlay(''));
  w.querySelector('#mu-new-side').onclick=()=>muNewChat();
  w.querySelectorAll('[data-mu-view]').forEach(b=>b.onclick=()=>muShowView(b.dataset.muView));
  const prof=w.querySelector('#mu-profile'); prof.onclick=()=>muProfileMenu(); prof.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); muProfileMenu(); } });
  /* Topbar */
  w.querySelector('#mu-side-toggle').onclick=()=>{ const s=muShell(); s.classList.toggle('mu-side-open'); muSyncBackdrop(); };
  w.querySelector('#mu-right-toggle').onclick=()=>muToggleRight();
  w.querySelector('#mu-backdrop').onclick=()=>{ const s=muShell(); s.classList.remove('mu-side-open'); s.classList.remove('mu-right-open'); muSyncBackdrop(); muSyncPill(); };
  w.querySelector('#mu-pill').onclick=()=>{ const s=muShell(); s.classList.remove('mu-right-hidden'); s.classList.add('mu-right-open'); muSyncBackdrop(); muSyncPill(); };
  /* Composer */
  const inp=w.querySelector('#mu-input'), send=w.querySelector('#mu-send');
  inp.addEventListener('input',()=>{ inp.style.height='auto'; inp.style.height=Math.min(inp.scrollHeight,200)+'px'; send.disabled=!inp.value.trim(); });
  inp.addEventListener('keydown',e=>{ if(e.key==='Enter'&&!e.shiftKey){ e.preventDefault(); muSend(); } e.stopPropagation(); });
  send.onclick=()=>muSend();
  w.querySelector('#mu-attach-btn').onclick=()=>muFilePicker();
  w.querySelectorAll('.mu-chip').forEach(c=>c.onclick=()=>muSend(c.dataset.q));
  /* Right panel tabs */
  w.querySelectorAll('[data-mu-tab]').forEach(b=>b.onclick=()=>{ MU.rightTab=b.dataset.muTab; w.querySelectorAll('[data-mu-tab]').forEach(x=>x.classList.toggle('on',x===b)); muRenderTabPane(); });
  /* Modal close button (shared by Settings, Shortcuts, activity detail, file picker) */
  w.querySelector('#mu-modal-x').onclick=()=>{ w.querySelector('#mu-modal').hidden=true; MU.activityDetailId=null; };
  /* Chat shortcuts: Ctrl+, opens Settings, Ctrl+/ opens Shortcuts (inside the chat window only) */
  w.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&e.key===','){ e.preventDefault(); muOpenSettings('general'); }
    if((e.ctrlKey||e.metaKey)&&e.key==='/'){ e.preventDefault(); muOpenShortcuts(); }
    if(e.key==='Escape'){ muClosePop(); const m=w.querySelector('#mu-modal'); if(m) m.hidden=true; MU.activityDetailId=null; }
  });
  /* Clicking anywhere else in the window closes the small popovers */
  w.addEventListener('click',e=>{ const pop=w.querySelector('#mu-pop'); if(pop && !pop.hidden && !pop.contains(e.target) && !e.target.closest('#mu-profile') && !e.target.closest('[data-mu-rail="menu"]')) muClosePop(); });
  const wn=w.querySelector('#mu-who-name'); if(wn) wn.textContent=MU.name;
  muRenderSidebar(''); muRenderTabPane(); muSyncPill();
}
function muSyncBackdrop(){ const s=muShell(); if(!s) return; const w=s.clientWidth||0; const open=(s.classList.contains('mu-side-open')&&w<=760)||(s.classList.contains('mu-right-open')&&w<=1100); const b=s.querySelector('#mu-backdrop'); if(b) b.style.display=open?'block':'none'; }
/* The avatar pill shows when the right panel is closed: at phone/tablet
   widths the panel is hidden by default, and on desktop the toggle hides it.
   It sits top-centre of the chat window, below the Dynamic Island. */
function muRightVisible(){
  const s=muShell(); if(!s) return true;
  if(s.classList.contains('mu-right-hidden')) return false;
  return (s.clientWidth||0)>1100 || s.classList.contains('mu-right-open');
}
function muSyncPill(){
  const s=muShell(); if(!s) return;
  const pill=s.querySelector('#mu-pill'); if(!pill) return;
  pill.hidden=muRightVisible();
}
function muToggleRight(){
  const s=muShell(); if(!s) return;
  const w=s.clientWidth||0;
  if(w<=1100){ s.classList.toggle('mu-right-open'); }
  else { s.classList.toggle('mu-right-hidden'); s.classList.remove('mu-right-open'); }
  muSyncBackdrop(); muSyncPill();
}
function muRefresh(){
  const w=muWin(); if(!w) return;
  MU.chats=muLoadChats();
  muRenderSidebar('');
  muRenderThread();
  muSyncPill();
}

function muAddMsgEl(role, text){
  const thread=document.querySelector('#mu-thread'); if(!thread) return null;
  const el=document.createElement('div');
  if(role==='user'){ el.className='mu-msg mu-user'; el.textContent=text; }
  else { el.className='mu-msg mu-bot'; const s=document.createElement('span'); s.className='mu-bot-logo'; const im=document.createElement('img'); im.src=CHAT_LOGO; im.alt=''; s.appendChild(im); const b=document.createElement('div'); b.textContent=text; el.appendChild(s); el.appendChild(b); }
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
  muShowView('chat'); muRenderThread(); muRenderSidebar('');
  const inp=muWin().querySelector('#mu-input'); if(inp) inp.focus();
}
function muNewWorkspace(){
  muNewChat();
  muLogActivity({title:'Created a new workspace', desc:'A fresh chat workspace', status:'done', steps:[{label:'Started', state:'done'},{label:'Opened a new workspace', state:'done'},{label:'Completed', state:'done'}], subagent:null, work:null, summary:'A new workspace was created — a fresh chat thread.'});
  toast('New workspace created');
}
function muOpenChat(id){
  const c=(MU.chats||[]).find(x=>x.id===id); if(!c) return;
  MU.current=c; muShowView('chat'); muRenderThread(); muRenderSidebar('');
}
function muDeleteChat(id, ev){
  if(ev) ev.stopPropagation();
  MU.chats=(MU.chats||[]).filter(x=>x.id!==id); muSaveChats();
  if(MU.current&&MU.current.id===id) MU.current={id:'mu-'+Date.now(), title:'New chat', messages:[], created:Date.now(), updated:Date.now()};
  muRenderSidebar(''); muRenderThread();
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
  let q=(preset||(inp?inp.value:'')||'').trim(); if(!q) return;
  if(MU.attach){ q=q+'\n[Attached: '+MU.attach.name+']'; MU.attach=null; muRenderAttach(); }
  if(inp){ inp.value=''; inp.style.height='auto'; send.disabled=true; }
  if(!MU.current) MU.current={id:'mu-'+Date.now(), title:'New chat', messages:[], created:Date.now(), updated:Date.now()};
  if(!MU.current.messages.length) MU.current.title=q.slice(0,40);
  muShowView('chat');
  const first=!MU.current.messages.length;
  MU.current.messages.push({role:'user', content:q});
  muAddMsgEl('user', q);
  if(first) muRenderThread();
  muSetStatus('thinking','Thinking\u2026');
  const thinking=muAddMsgEl('bot','\u2026');
  /* Live activity: the entry starts In progress with its steps and the
     model subagent working; it completes when the answer lands. If the
     detail popup is open on this entry it re-renders live. */
  const act=muLogActivity({title:'Asked: '+q.slice(0,60), desc:'Chat \u00b7 '+CHAT_MODEL_NAME, status:'working',
    steps:[{label:'Started', state:'done'},{label:'Sent the question', state:'done'},{label:'Waiting for the answer', state:'working'},{label:'Received the answer', state:'pending'},{label:'Completed', state:'pending'}],
    subagent:{name:CHAT_MODEL_NAME, steps:[{label:'Started', state:'done'},{label:'Received the question', state:'done'},{label:'Generating the answer', state:'working'},{label:'Answered', state:'pending'}]},
    work:{command:'POST /api/os/chat', output:'Waiting for the answer\u2026'}, summary:q});
  const ans=await copilotAsk(q,'ask');
  if(thinking) thinking.querySelector('div').textContent=ans;
  MU.current.messages.push({role:'assistant', content:ans});
  muPersistCurrent(); muRenderSidebar('');
  muUpdateActivity(act.id, {status:'done',
    steps:[{label:'Started', state:'done'},{label:'Sent the question', state:'done'},{label:'Waiting for the answer', state:'done'},{label:'Received the answer', state:'done'},{label:'Completed', state:'done'}],
    subagent:{name:CHAT_MODEL_NAME, steps:[{label:'Started', state:'done'},{label:'Received the question', state:'done'},{label:'Generating the answer', state:'done'},{label:'Answered', state:'done'}]},
    work:{command:'POST /api/os/chat', output:ans}, summary:q+' \u2192 '+ans.slice(0,200)});
  MU.sendTimes.push(Date.now()); MU.sendTimes=MU.sendTimes.filter(t=>Date.now()-t<60000);
  muSetStatus('ready','Connected');
  const m=w.querySelector('#mu-messages'); if(m) m.scrollTop=m.scrollHeight;
}
function muRenderSidebar(){
  const w=muWin(); if(!w) return;
  const list=w.querySelector('#mu-chats'); if(!list) return;
  const chats=(MU.chats||[]);
  list.innerHTML=chats.length?chats.map(c=>'<div class="mu-chat-item'+(MU.current&&MU.current.id===c.id?' on':'')+'" data-mu-chat="'+esc(c.id)+'" role="button" tabindex="0"><span class="mu-chat-title">'+esc(c.title||'New chat')+'</span><button class="mu-chat-del" data-mu-del="'+esc(c.id)+'" aria-label="Delete chat">\u00d7</button></div>').join(''):'<div class="mu-empty">No saved chats yet \u2014 send a message and it will show up here.</div>';
  list.querySelectorAll('[data-mu-chat]').forEach(el=>{ el.onclick=()=>muOpenChat(el.dataset.muChat); });
  list.querySelectorAll('[data-mu-del]').forEach(el=>{ el.onclick=e=>muDeleteChat(el.dataset.muDel, e); });
  w.querySelectorAll('.mu-mainchat').forEach(b=>b.classList.toggle('on', MU.view==='chat'));
}
function muShowView(name){
  const w=muWin(); if(!w) return;
  MU.view=name;
  ['chat','feed','ideas','goals','library'].forEach(v=>{ const el=w.querySelector('#mu-view-'+v); if(el) el.hidden=v!==name; });
  w.querySelectorAll('.mu-mainchat').forEach(b=>b.classList.toggle('on', name==='chat'));
  w.querySelectorAll('[data-mu-rail]').forEach(b=>b.classList.toggle('on', b.dataset.muRail===name));
  const s=muShell(); if(s) s.classList.remove('mu-side-open');
  muSyncBackdrop();
  const titles={chat:'Chat', feed:'Feed', ideas:'Ideas', goals:'Goals', library:'Library'};
  const tt=w.querySelector('.mu-top-title'); if(tt) tt.textContent=titles[name]||'Chat';
  if(name==='chat'){ const inp=w.querySelector('#mu-input'); if(inp) inp.focus(); }
  if(name==='feed') muRenderFeed();
  if(name==='ideas') muRenderIdeas();
  if(name==='goals') muRenderGoals();
  if(name==='library') muRenderLibrary();
}
/* The Muse-style search overlay: recents + matching chats and projects.
   No dedicated Search page — Search was removed from the chat entirely. */
function muSearchOverlay(q){
  const w=muWin(); if(!w) return;
  const m=w.querySelector('#mu-modal'); const body=w.querySelector('#mu-modal-body');
  w.querySelector('#mu-modal-title').textContent='Search';
  const render=(needle)=>{
    const n=String(needle||'').toLowerCase().trim();
    const chats=(MU.chats||[]).filter(c=>!n||(c.title+' '+c.messages.map(x=>x.content).join(' ')).toLowerCase().indexOf(n)!==-1);
    const projs=(D.projects||[]).filter(p=>!n||((p.name||'')+' '+(p.tagline||'')+' '+((p.tags||[]).join(' '))).toLowerCase().indexOf(n)!==-1);
    let html='<input id="mu-ov-q" class="mu-page-input" placeholder="Search" aria-label="Search" value="'+esc(needle||'')+'">';
    html+='<div class="mu-res-h">Recents</div>';
    const recents=chats.slice(0,6);
    html+=recents.length?recents.map(c=>'<button class="mu-res" data-mu-open-chat="'+esc(c.id)+'"><b>'+esc(c.title||'New chat')+'</b><small>'+esc((c.messages[0]||{content:''}).content.slice(0,80))+'</small></button>').join(''):'<p class="mu-empty">No saved chats yet.</p>';
    if(n){
      html+='<div class="mu-res-h">Chats</div>'+(chats.length?chats.map(c=>'<button class="mu-res" data-mu-open-chat="'+esc(c.id)+'"><b>'+esc(c.title||'New chat')+'</b><small>'+esc((c.messages[0]||{content:''}).content.slice(0,80))+'</small></button>').join(''):'<p class="mu-empty">Nothing matches \u201c'+esc(needle)+'\u201d.</p>');
      if(projs.length) html+='<div class="mu-res-h">Projects</div>'+projs.map(p=>'<button class="mu-res" data-mu-open-proj="'+esc(p.slug)+'"><b>'+esc(p.name)+'</b><small>'+esc(p.tagline||'')+'</small></button>').join('');
    }
    body.innerHTML=html;
    const inp=body.querySelector('#mu-ov-q');
    inp.addEventListener('input',()=>render(inp.value));
    inp.addEventListener('keydown',e=>{ if(e.key==='Escape'){ m.hidden=true; } e.stopPropagation(); });
    body.querySelectorAll('[data-mu-open-chat]').forEach(b=>b.onclick=()=>{ m.hidden=true; muOpenChat(b.dataset.muOpenChat); });
    body.querySelectorAll('[data-mu-open-proj]').forEach(b=>b.onclick=()=>{ m.hidden=true; openProject(b.dataset.muOpenProj); });
  };
  render(q||'');
  m.hidden=false;
  const inp=body.querySelector('#mu-ov-q'); if(inp) inp.focus();
}
/* ---- Rail pages: Feed, Ideas, Goals, Library ---- */
async function muRenderFeed(){
  const w=muWin(); if(!w) return;
  const box=w.querySelector('#mu-feed-list'); if(!box) return;
  if(!MU.feedLoaded){
    box.innerHTML='<p class="mu-empty">Loading the feed\u2026</p>';
    try{
      const r=await fetch('/api/os/feed'); const d=await r.json();
      MU.feed=(d&&d.ok)?d:null;
    }catch(e){ MU.feed=null; }
    MU.feedLoaded=true;
  }
  const commits=(MU.feed&&MU.feed.commits)||[];
  if(!commits.length){ box.innerHTML='<p class="mu-empty">No feed items yet \u2014 the OS feed updates from Anuj\u2019s GitHub repos.</p>'; return; }
  box.innerHTML=commits.map((c,i)=>{
    const liked=(MU.feedLikes||[]).indexOf(c.url||c.msg)!==-1;
    return '<article class="mu-post"><div class="mu-post-top"><span class="mu-post-ico">'+muRailIcon('feed')+'</span><div><b>'+esc(c.repo||'ciago-os')+'</b><small>'+esc(muRelTime(new Date(c.date||Date.now()).getTime()))+'</small></div></div>'
    +'<p>'+esc(c.msg||'')+'</p>'
    +'<div class="mu-post-actions"><button class="mu-like'+(liked?' on':'')+'" data-mu-like="'+i+'" aria-label="Like">'+(liked?'\u2764\ufe0f':'\u2661')+' Like</button>'
    +'<button class="mu-discuss" data-mu-discuss="'+i+'">Discuss</button>'
    +(c.url?'<a class="mu-open" href="'+esc(c.url)+'" target="_blank" rel="noopener">Open \u2197</a>':'')
    +'</div></article>';
  }).join('');
  box.querySelectorAll('[data-mu-like]').forEach(b=>b.onclick=()=>{
    const c=commits[+b.dataset.muLike]; const key=c.url||c.msg;
    const i=(MU.feedLikes||[]).indexOf(key);
    if(i>=0) MU.feedLikes.splice(i,1); else MU.feedLikes.push(key);
    muSaveJson('ciago_feed_likes', MU.feedLikes); muRenderFeed();
  });
  box.querySelectorAll('[data-mu-discuss]').forEach(b=>b.onclick=()=>{
    const c=commits[+b.dataset.muDiscuss];
    muShowView('chat'); muSend('Tell me more about the commit "'+(c.msg||'').slice(0,80)+'" in '+(c.repo||'')+'.');
  });
}
function muRenderIdeas(){
  const w=muWin(); if(!w) return;
  const box=w.querySelector('#mu-ideas-list'); if(!box) return;
  let html=''; let lastG=null;
  CHAT_IDEAS.forEach((it,i)=>{
    if(it.g!==lastG){ if(it.g) html+='<h3 class="mu-sub-h">'+esc(it.g)+'</h3>'; lastG=it.g; }
    html+='<button class="mu-idea" data-mu-idea="'+i+'"><span class="mu-idea-ico">'+muRailIcon('ideas')+'</span><span><b>'+esc(it.t)+'</b><small>'+esc(it.s)+'</small></span><span class="mu-idea-go">\u203a</span></button>';
  });
  box.innerHTML=html;
  box.querySelectorAll('[data-mu-idea]').forEach(b=>b.onclick=()=>{
    const it=CHAT_IDEAS[+b.dataset.muIdea]; if(!it) return;
    muShowView('chat'); muSend(it.t+'.');
  });
}
function muRenderGoals(){
  const w=muWin(); if(!w) return;
  const box=w.querySelector('#mu-goals-list'); if(!box) return;
  const all=CHAT_GOALS.concat(MU.goalsNew||[]);
  box.innerHTML=all.map((g,i)=>{
    const done=(MU.goalsDone||[]).indexOf(g.t)!==-1;
    return '<label class="mu-goal-row'+(done?' done':'')+'"><input type="checkbox" data-mu-goal="'+esc(g.t)+'"'+(done?' checked':'')+'><span><b>'+esc(g.t)+'</b><small>'+esc(g.s||'')+'</small></span></label>';
  }).join('');
  box.querySelectorAll('[data-mu-goal]').forEach(cb=>cb.onchange=()=>{
    const t=cb.dataset.muGoal;
    if(cb.checked){ if(MU.goalsDone.indexOf(t)===-1) MU.goalsDone.push(t); }
    else MU.goalsDone=MU.goalsDone.filter(x=>x!==t);
    muSaveJson('ciago_goals_done', MU.goalsDone); muRenderGoals();
  });
  const nw=w.querySelector('#mu-goals-new'); if(!nw) return;
  const cats=['Health','Relationships','Finance','Career','Interests','Productivity','Something else'];
  nw.innerHTML=cats.map(c=>'<button class="mu-cat" data-mu-cat="'+esc(c)+'">'+esc(c)+' <span>\u203a</span></button>').join('')
    +'<div class="mu-goal-form" id="mu-goal-form" hidden><input id="mu-goal-name" class="mu-page-input" placeholder="Name your goal" aria-label="Goal name"><button class="mu-btn" id="mu-goal-add">Add goal</button></div>';
  let cat='';
  nw.querySelectorAll('[data-mu-cat]').forEach(b=>b.onclick=()=>{
    cat=b.dataset.muCat;
    const f=nw.querySelector('#mu-goal-form'); f.hidden=false;
    const inp=nw.querySelector('#mu-goal-name'); inp.placeholder='Name your '+cat.toLowerCase()+' goal'; inp.focus();
  });
  nw.querySelector('#mu-goal-add').onclick=()=>{
    const inp=nw.querySelector('#mu-goal-name');
    const name=(inp.value||'').trim(); if(!name){ inp.focus(); return; }
    MU.goalsNew.push({t:name, s:cat}); muSaveJson('ciago_goals_new', MU.goalsNew);
    muLogActivity('Created a goal: '+name);
    muRenderGoals(); toast('Goal added: '+name);
  };
}
function muRenderLibrary(){
  const w=muWin(); if(!w) return;
  const box=w.querySelector('#mu-lib-list'); if(!box) return;
  const spaces=MU.spaces||[];
  const docs=[{n:'Anuj_Resume.pdf', s:'Resume \u00b7 PDF', go:()=>openResume()},{n:'README.md', s:'How to use Ciago OS', go:()=>openWindow('readme','README.txt', readmeHTML())}];
  const homeFiles=(typeof VFS!=='undefined'&&(VFS['/home/anuj']||[])).filter(f=>f.charAt(0)!=='.'&&f!=='projects'&&f!=='experience'&&f!=='skills');
  const imgs=(typeof BG_LIST!=='undefined'?BG_LIST:[]).filter(b=>b&&b.img).map(b=>b.label||b.style);
  let html='<h3 class="mu-sub-h">Files</h3><div class="mu-lib-row"><button class="mu-lib-item" data-mu-lib="spaces"><b>Spaces</b><small>'+(spaces.length?spaces.length+' space'+(spaces.length>1?'s':''):'No spaces yet')+'</small></button><button class="mu-lib-item" data-mu-lib="docs"><b>Documents</b><small>'+docs.length+' documents</small></button></div>';
  html+='<div class="mu-lib-actions"><button class="mu-btn" id="mu-lib-new-space">+ Create a space</button></div><div id="mu-lib-spaces"></div>';
  html+='<h3 class="mu-sub-h">Media</h3><div class="mu-lib-row">'
    +'<button class="mu-lib-item" data-mu-lib="images"><b>Images</b><small>'+(imgs.length||'Wallpapers')+'</small></button>'
    +'<button class="mu-lib-item" data-mu-lib="videos"><b>Videos</b><small>Video wallpapers</small></button>'
    +'<button class="mu-lib-item" data-mu-lib="podcasts"><b>Podcasts</b><small>No podcasts</small></button></div>';
  html+='<h3 class="mu-sub-h">System files</h3><div class="mu-lib-files">'+homeFiles.map(f=>'<button class="mu-res" data-mu-lib-file="'+esc(f)+'"><b>'+esc(f)+'</b><small>/home/anuj</small></button>').join('')+'</div>';
  box.innerHTML=html;
  const sp=box.querySelector('#mu-lib-spaces');
  const renderSpaces=()=>{
    sp.innerHTML=(MU.spaces||[]).length?MU.spaces.map(s=>'<div class="mu-space"><b>'+esc(s)+'</b><small>Space \u00b7 created in this browser</small></div>').join(''):'<p class="mu-empty">No spaces yet.</p>';
  };
  renderSpaces();
  box.querySelector('#mu-lib-new-space').onclick=()=>{
    const name='Space '+(MU.spaces.length+1);
    MU.spaces.push(name); muSaveJson('ciago_spaces', MU.spaces); renderSpaces();
    muLogActivity('Created a space: '+name); toast('Space created: '+name);
  };
  box.querySelectorAll('[data-mu-lib]').forEach(b=>b.onclick=()=>{
    const k=b.dataset.muLib;
    if(k==='spaces'){ const el=box.querySelector('#mu-lib-spaces'); if(el) el.scrollIntoView({block:'nearest'}); }
    if(k==='docs'){ openResume(); }
    if(k==='images'){ route('files'); }
    if(k==='videos'){ route('files'); }
    if(k==='podcasts'){ toast('No podcasts \u2014 nothing saved here yet.'); }
  });
  box.querySelectorAll('[data-mu-lib-file]').forEach(b=>b.onclick=()=>openFiles('/home/anuj'));
}
function muRail(name){
  const w=muWin(); if(!w) return;
  if(name==='chat'){ muShowView('chat'); return; }
  if(name==='feed'){ muShowView('feed'); return; }
  if(name==='ideas'){ muShowView('ideas'); return; }
  if(name==='goals'){ muShowView('goals'); return; }
  if(name==='library'){ muShowView('library'); return; }
  if(name==='new'){ muNewWorkspace(); return; }
  if(name==='download'){ muDownloadResume(); return; }
  if(name==='menu'){ muHamMenu(); return; }
}
function muDownloadResume(){
  const a=document.createElement('a'); a.href='Anuj_Resume.pdf'; a.download='Anuj_Resume.pdf'; document.body.appendChild(a); a.click(); a.remove();
  toast('Downloading Anuj_Resume.pdf');
}

/* ---- Right panel ---- */
function muRenderTabPane(){
  const w=muWin(); if(!w) return;
  const pane=w.querySelector('#mu-tabpane'); if(!pane) return;
  if(MU.rightTab==='activity'){
    const items=(MU.activity||[]);
    let html='<div class="mu-sched-h">'+CHAT_SCHED.length+' scheduled tasks</div>'
      +CHAT_SCHED.map(t=>'<div class="mu-sched"><span class="mu-sched-ico">\u23f0</span><div><b>'+esc(t.t)+'</b><small>'+esc(t.s)+'</small></div></div>').join('')
      +'<button class="mu-link" id="mu-sched-all">See all scheduled tasks</button>';
    html+='<div class="mu-today-h">Today</div>';
    html+=items.length?items.map(a=>{
      const ico=a.status==='working'?'<span class="mu-act-spin"></span>':'<span class="mu-act-check">'+muRailIcon('check')+'</span>';
      return '<button class="mu-act" data-mu-act="'+esc(a.id)+'">'+ico+'<span class="mu-act-txt"><b>'+esc(a.title)+'</b><small>'+esc(a.desc||'')+(a.desc?' \u00b7 ':'')+esc(muRelTime(a.t))+'</small></span></button>';
    }).join(''):'<p class="mu-empty">No activity yet \u2014 send a message and it will show up here.</p>';
    pane.innerHTML=html;
    const sa=pane.querySelector('#mu-sched-all'); if(sa) sa.onclick=()=>toast('Scheduled tasks live in the Muse app \u2014 the three paused ones are listed above.');
    pane.querySelectorAll('[data-mu-act]').forEach(b=>b.onclick=()=>muActivityDetail(b.dataset.muAct));
    return;
  }
  if(MU.rightTab==='approvals'){
    const list=MU.approvals||[];
    pane.innerHTML='<div class="mu-today-h">Approvals history</div>'+(list.length?list.map((a,i)=>{
      return '<div class="mu-appr" data-mu-appr="'+i+'"><span class="mu-appr-ico">'+muRailIcon(a.icon==='globe'?'globe':'cloud')+'</span><div class="mu-appr-body"><b>'+esc(a.title)+'</b><small>'+esc(a.desc)+'</small><small class="mu-appr-st">'+esc(a.status)+' \u00b7 '+esc(muRelTime(a.t))+'</small><div class="mu-appr-det" hidden><p><span>MCP tool name</span><b>'+esc(a.tool||'execute')+'</b></p><p class="mu-appr-code">'+esc(a.code||'')+'</p></div></div><span class="mu-appr-chev">\u203a</span></div>';
    }).join(''):'<p class="mu-empty">No approvals yet.</p>');
    pane.querySelectorAll('[data-mu-appr]').forEach(el=>el.onclick=()=>{
      const d=el.querySelector('.mu-appr-det'); if(d) d.hidden=!d.hidden;
      el.classList.toggle('open');
    });
    return;
  }
  /* Identity */
  const favSoul=muLoadStr('ciago_fav_soul','')==='1', favMem=muLoadStr('ciago_fav_memory','')==='1';
  pane.innerHTML='<div class="mu-ident-card"><b>'+esc(MU.name)+'</b><button class="mu-btn" id="mu-ident-edit">\u270e Edit</button></div>'
  +'<div class="mu-ident-form" id="mu-ident-form" hidden><input id="mu-ident-name" class="mu-page-input" value="'+esc(MU.name)+'" aria-label="Display name"><button class="mu-btn" id="mu-ident-save">Save</button></div>'
  +'<div class="mu-id-cards"><button class="mu-id-card soul" data-mu-fav="soul"><b>SOUL</b><small>ACCESS WITH CARE</small><span class="mu-id-date">11.15.26</span><span class="mu-id-heart">'+muRailIcon(favSoul?'heartfill':'heart')+'</span></button>'
  +'<button class="mu-id-card memory" data-mu-fav="memory"><b>MEMORY</b><small>ACCESS WITH CARE</small><span class="mu-id-date">12.07.26</span><span class="mu-id-heart">'+muRailIcon(favMem?'heartfill':'heart')+'</span></button></div>'
  +'<p class="mu-empty">SOUL is how the chat presents itself; MEMORY is what it remembers about Anuj. Both live in this browser only.</p>';
  const ed=pane.querySelector('#mu-ident-edit');
  if(ed) ed.onclick=()=>{ const f=pane.querySelector('#mu-ident-form'); f.hidden=!f.hidden; const i=pane.querySelector('#mu-ident-name'); if(i) i.focus(); };
  const sv=pane.querySelector('#mu-ident-save');
  if(sv) sv.onclick=()=>{
    const i=pane.querySelector('#mu-ident-name'); const n=(i.value||'').trim()||'Anuj';
    MU.name=n; try{ localStorage.setItem('ciago_chat_name', n); }catch(e){}
    const wn=muWin().querySelector('#mu-who-name'); if(wn) wn.textContent=n;
    const pn=muWin().querySelector('#mu-pill-name'); if(pn) pn.textContent=n;
    muRenderTabPane(); toast('Name updated to '+n);
  };
  pane.querySelectorAll('[data-mu-fav]').forEach(b=>b.onclick=()=>{
    const k=b.dataset.muFav;
    const cur=muLoadStr('ciago_fav_'+k,'')==='1';
    try{ localStorage.setItem('ciago_fav_'+k, cur?'':'1'); }catch(e){}
    muRenderTabPane();
  });
}
/* Activity detail popup — a LIVE view of the task: title + In progress /
   Complete badge, the steps/checklist updating as the work progresses, the
   SUBAGENT section (only when the task really has one — the model call),
   and the actual command + its real output. Re-renders live while open. */
function muActivityDetail(id){
  const a=(MU.activity||[]).find(x=>x.id===id); if(!a) return;
  const w=muWin(); if(!w) return;
  MU.activityDetailId=id;
  const m=w.querySelector('#mu-modal'); const body=w.querySelector('#mu-modal-body');
  w.querySelector('#mu-modal-title').textContent=a.title;
  const stepRow=s=>'<p class="mu-step '+s.state+'"><span class="mu-step-ico">'+(s.state==='done'?muRailIcon('check'):s.state==='working'?'<span class="mu-act-spin"></span>':'<span class="mu-step-dot"></span>')+'</span><span>'+esc(s.label)+'</span></p>';
  let html='<div class="mu-act-det"><div class="mu-act-badge '+(a.status==='working'?'working':'done')+'">'+(a.status==='working'?'In progress':'Complete')+'</div>';
  html+='<div class="mu-act-steps">'+(a.steps||[]).map(stepRow).join('')+'</div>';
  if(a.subagent){
    html+='<h4>Subagent \u2014 '+esc(a.subagent.name)+'</h4><div class="mu-act-steps">'+(a.subagent.steps||[]).map(stepRow).join('')+'</div>';
  }
  if(a.work){
    html+='<h4>Work</h4><p class="mu-appr-code">'+esc(a.work.command)+'</p><pre class="mu-work-out">'+esc(a.work.output||'')+'</pre>';
  }
  html+='<h4>Summary</h4><p class="mu-act-sum">'+esc(a.summary||a.title)+'</p></div>';
  body.innerHTML=html;
  m.hidden=false;
}
function muRenderAttach(){
  const w=muWin(); if(!w) return;
  const box=w.querySelector('#mu-attach'); if(!box) return;
  if(!MU.attach){ box.hidden=true; box.innerHTML=''; return; }
  box.hidden=false;
  box.innerHTML='<span class="mu-attach-chip">'+muRailIcon('attach')+' '+esc(MU.attach.name)+' <button id="mu-attach-x" aria-label="Remove attachment">\u00d7</button></span>';
  box.querySelector('#mu-attach-x').onclick=()=>{ MU.attach=null; muRenderAttach(); };
}
/* The + in the composer opens a file picker: the Ciago OS files to attach,
   or a file from this device. */
function muFilePicker(){
  const w=muWin(); if(!w) return;
  const m=w.querySelector('#mu-modal'); const body=w.querySelector('#mu-modal-body');
  w.querySelector('#mu-modal-title').textContent='Upload a file';
  const homeFiles=(typeof VFS!=='undefined'&&(VFS['/home/anuj']||[])).filter(f=>f.charAt(0)!=='.'&&f!=='projects'&&f!=='experience'&&f!=='skills');
  const projFiles=(D.projects||[]).map(p=>p.name);
  body.innerHTML='<p class="mu-empty">Pick a file from Ciago OS to attach to your message.</p>'
    +'<h4>Home</h4>'+homeFiles.map(f=>'<button class="mu-res" data-mu-pick="'+esc(f)+'"><b>'+esc(f)+'</b><small>/home/anuj</small></button>').join('')
    +'<h4>Projects</h4>'+projFiles.map(f=>'<button class="mu-res" data-mu-pick="'+esc(f)+'"><b>'+esc(f)+'</b><small>Project</small></button>').join('')
    +'<h4>From this device</h4><label class="mu-btn" for="mu-file-input">Choose a file\u2026</label><input type="file" id="mu-file-input" hidden>';
  m.hidden=false;
  body.querySelectorAll('[data-mu-pick]').forEach(b=>b.onclick=()=>{
    MU.attach={name:b.dataset.muPick}; m.hidden=true; muRenderAttach();
    const inp=w.querySelector('#mu-input'); if(inp) inp.focus();
  });
  body.querySelector('#mu-file-input').onchange=e=>{
    const f=e.target.files&&e.target.files[0]; if(!f) return;
    MU.attach={name:f.name}; m.hidden=true; muRenderAttach();
    const inp=w.querySelector('#mu-input'); if(inp) inp.focus();
  };
}
function muClosePop(){ const p=document.querySelector('#mu-pop'); if(p) p.hidden=true; }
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
    else if(a==='upgrade') notify({title:'Free plan', body:'This portfolio chat is free \u2014 there is nothing to upgrade.', icon:'info', category:'system'});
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

/* ---- Settings: full content from the user's screenshots. No Messaging
   channels (the user did not provide it) and no sign-out anywhere. ---- */
const MU_SETTINGS=[
  ['general','General'],['browser','Browser'],['connectors','Connectors'],['wallet','Wallet'],['secure','Secure Store'],['permissions','Permissions'],['devices','Devices'],['data','Data controls'],['voice','Voice and avatar'],['help','Help and support'],['legal','Legal info']];
const MU_CONNECTORS=[
  {n:'NVIDIA', d:'Chat model \u2014 Nemotron 3 Ultra', s:'connected'},
  {n:'YouTube Data API', d:'Music search', s:'connected'},
  {n:'Gmail', d:'You can give read-only or read and write access', s:'available', g:'Featured'},
  {n:'Instagram', d:'Catch up on friends and the creators that you love', s:'available', g:'Featured'},
  {n:'Google Calendar', d:'Manage calendar events and scheduling', s:'available', g:'Featured'},
  {n:'Google Drive', d:'Files and documents', s:'available', g:'Productivity'},
  {n:'Finances (Plaid)', d:'Bank and card accounts', s:'available', g:'Productivity'},
  {n:'Google Sheets', d:'Spreadsheets', s:'available', g:'Productivity'},
  {n:'Google Docs', d:'Documents', s:'available', g:'Productivity'}];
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
    return '<h3>General</h3><div class="mu-set-card"><b>'+esc(p.name||'Anuj Kumar Tiwari')+'</b><span class="mu-muted">'+esc(CHAT_EMAIL)+' \u00b7 Free plan</span></div>'
    +'<h4>Usage</h4><div class="mu-set-card"><p>Free plan \u2014 this portfolio chat is free, there is nothing to upgrade.</p><p>Edge rate limit: <b>10 messages a minute</b> per visitor.</p><p>Sent in the last minute: <b>'+sent+' / 10</b></p><p><button class="mu-link" id="mu-set-upgrade">Upgrade</button></p></div>'
    +'<h4>Language</h4><button class="mu-set-row" data-mu-setgo="language">Language <span>English \u203a</span></button>'
    +'<h4>Appearance</h4><label>Mode</label><select id="mu-set-mode"><option value="system">System</option><option value="dark">Dark</option><option value="light">Light</option></select>'
    +'<label>Theme</label><select id="mu-set-theme"><option value="aero">Aero Glass (default)</option><option value="fedora">Fedora Dark</option><option value="parrot">Parrot Green</option><option value="matrix">Matrix</option><option value="amber">Amber Terminal</option><option value="macos">macOS (optional)</option></select>'
    +'<label>Background</label><select id="mu-set-bg"><option value="moonlit">Moonlit Mountains \u2014 blossom tree (default)</option><option value="mountains">Mountains \u2014 lake sunset</option><option value="valley">Valley \u2014 sunset road</option><option value="aurora">Aurora \u2014 glass waves</option><option value="assassin">Cyber Assassin</option><option value="hacker">Faceless Hacker</option><option value="anime">Pink-Haired Hacker</option><option value="skull">Red Data Skull</option><option value="mystic">Mystic Hacker</option><option value="itachi">Itachi Wallpaper</option></select>';
  }
  if(s==='language') return '<h3>Language</h3><p class="mu-set-row">English <span>\u2713</span></p><p class="mu-empty">Only English is available in this portfolio.</p><button class="mu-btn" data-mu-setgo="general">\u2039 Back to General</button>';
  if(s==='browser'){
    const perm=muLoadJson('ciago_chat_browser_perms', {});
    const sel=(k,def)=>'<select data-mu-perm="'+k+'"><option'+( (perm[k]||def)==='Ask'?' selected':'')+'>Ask</option><option'+( (perm[k]||def)==='Allow'?' selected':'')+'>Allow</option><option'+( (perm[k]||def)==='Block'?' selected':'')+'>Block</option></select>';
    return '<h3>Browser</h3><p class="mu-muted">Your browsers on other devices</p>'
    +'<div class="mu-set-card"><div class="mu-set-line"><span>Use your browsers on your other devices</span>'+sel('other','Ask')+'</div></div>'
    +'<h4>Read permissions</h4><div class="mu-set-card"><div class="mu-set-line"><span>Visit websites<br><small class="mu-muted">Custom</small></span>'+sel('visit','Allow')+'</div></div>'
    +'<h4>Write and delete permissions</h4><div class="mu-set-card">'
    +'<div class="mu-set-line"><span>Fill saved credentials</span>'+sel('creds','Ask')+'</div>'
    +'<div class="mu-set-line"><span>Download files</span>'+sel('download','Ask')+'</div>'
    +'<div class="mu-set-line"><span>Upload files</span>'+sel('upload','Ask')+'</div></div>'
    +'<h4>Background actions</h4><div class="mu-set-card"><div class="mu-set-line"><span>Background sync</span>'+sel('sync','Allow')+'</div></div>'
    +'<button class="mu-btn" id="mu-set-browser">Open Ciago Browser</button>';
  }
  if(s==='connectors'){
    const feat=MU_CONNECTORS.filter(c=>c.g==='Featured'), prod=MU_CONNECTORS.filter(c=>c.g==='Productivity'), conn=MU_CONNECTORS.filter(c=>c.s==='connected');
    const row=c=>'<div class="mu-conn"><span class="mu-conn-ico">'+esc(c.n.charAt(0))+'</span><div><b>'+esc(c.n)+'</b><small>'+esc(c.d)+'</small></div>'+(c.s==='connected'?'<span class="mu-dot-ok">Connected</span>':'<button class="mu-link" data-mu-conn="'+esc(c.n)+'">Connect</button>')+'</div>';
    return '<h3>Connectors</h3><input id="mu-conn-q" class="mu-page-input" placeholder="Search" aria-label="Search connectors"><div class="mu-conn-tabs"><button data-mu-conntab="available" class="on">Available</button><button data-mu-conntab="connected">Connected</button></div><div id="mu-conn-list">'
    +'<h4>Connected</h4>'+conn.map(row).join('')
    +'<h4>Featured</h4>'+feat.map(row).join('')
    +'<h4>Productivity</h4>'+prod.map(row).join('')+'</div>';
  }
  if(s==='wallet') return '<h3>Wallet</h3><p>Add payment methods to allow the chat to make secure purchases and transactions for you.</p><h4>Payment methods</h4><div class="mu-set-card"><div class="mu-set-line"><span><b>Link</b></span><button class="mu-link" data-mu-wallet="Link">Add</button></div><div class="mu-set-line"><span><b>Shop Pay</b></span><button class="mu-link" data-mu-wallet="Shop Pay">Add</button></div></div><p class="mu-empty">Nothing is sold in this portfolio, so no payment method is needed.</p>';
  if(s==='secure') return '<h3>Secure credentials store</h3><p>Securely store passwords for your agent to use.</p><button class="mu-btn" id="mu-secure-add">Add</button><h4>Passwords</h4><div class="mu-set-card"><button class="mu-set-line mu-secure-row" id="mu-secure-google"><span><b>google.com</b><br><small class="mu-muted">a***@c***ch.com</small></span><span>\u203a</span></button></div><p class="mu-empty">The chat key lives only on the Cloudflare edge as a Worker secret \u2014 no secrets are stored in this browser.</p>';
  if(s==='permissions'){
    const pref=muLoadJson('ciago_chat_perm_prefs', {conn:'some', web:'some'});
    const radio=(grp,val,label,sub)=>'<label class="mu-radio"><input type="radio" name="'+grp+'" value="'+val+'"'+(pref[grp]===val?' checked':'')+'><span><b>'+label+'</b><small>'+sub+'</small></span></label>';
    return '<h3>Permissions</h3><h4>Connector defaults</h4><div class="mu-set-card">'
    +radio('conn','some','Ask for some actions','Before actions that may share your information or make important changes')
    +radio('conn','always','Always ask','Before any action')+'</div>'
    +'<h4>Web access defaults</h4><div class="mu-set-card">'
    +radio('web','some','Ask for some actions','When your information may be shared or the website is unfamiliar')
    +radio('web','always','Always ask','Ask before accessing any website')+'</div>'
    +'<h4>Manage permissions</h4><div class="mu-set-card">'
    +'<div class="mu-set-line"><span>Connectors</span><span>11 \u203a</span></div>'
    +'<div class="mu-set-line"><span>Websites</span><span>14 \u203a</span></div>'
    +'<div class="mu-set-line"><span>Spaces</span><span>0 \u203a</span></div>'
    +'<div class="mu-set-line"><span>Scheduled tasks</span><span>0 \u203a</span></div></div>';
  }
  if(s==='devices') return '<h3>Devices</h3><div class="mu-dev-empty"><span class="mu-dev-ico">'+muRailIcon('panel')+'</span><p>No devices found.</p></div><h4>This device</h4><div class="mu-set-card"><div class="mu-set-line"><span>Platform</span><span>'+esc(navigator.platform||'\u2014')+'</span></div><div class="mu-set-line"><span>CPU cores</span><span>'+esc(String(navigator.hardwareConcurrency||'\u2014'))+'</span></div><div class="mu-set-line"><span>Device memory</span><span>'+esc(navigator.deviceMemory?navigator.deviceMemory+' GB':'\u2014')+'</span></div><div class="mu-set-line"><span>Screen</span><span>'+esc(innerWidth+'\u00d7'+innerHeight)+'</span></div></div>';
  if(s==='data'){
    const improve=muLoadStr('ciago_improve_models','1')==='1';
    return '<h3>Data controls</h3><div class="mu-set-card"><b>Your privacy is important to us</b><p>Learn about the steps we take to keep your information private and secure.</p><button class="mu-link" id="mu-data-learn">Learn more</button></div>'
    +'<div class="mu-set-card"><div class="mu-set-line"><span>Help improve our AI models</span><button class="mu-toggle'+(improve?' on':'')+'" id="mu-improve" role="switch" aria-checked="'+improve+'"></button></div><p class="mu-muted">Allow us to use your interactions with the chat to develop and improve it.</p></div>'
    +'<div class="mu-set-card"><button class="mu-set-line" id="mu-import"><span>Import memory</span><span>\u203a</span></button><button class="mu-set-line" id="mu-export"><span>Export your information</span><span>\u203a</span></button></div>'
    +'<div class="mu-set-card"><button class="mu-danger" id="mu-set-clear">Reset chat</button><p class="mu-muted">Permanently deletes all of this chat\u2019s data in this browser, including chat history, files and activity.</p></div>';
  }
  if(s==='voice'){
    const live=muLoadStr('ciago_live_avatar','1')==='1';
    return '<h3>Voice and avatar</h3><div class="mu-set-card"><div class="mu-set-line"><span>Voice</span><span>Jaunty Banjo \u203a</span></div></div>'
    +'<div class="mu-set-card"><div class="mu-set-line"><span>Live avatar</span><button class="mu-toggle'+(live?' on':'')+'" id="mu-live-av" role="switch" aria-checked="'+live+'"></button></div><p class="mu-muted">See your avatar speak to you in real time during calls.</p></div>'
    +'<p><img src="assets/MyPic.jpeg" alt="Anuj Tiwari" style="width:56px;height:56px;border-radius:50%;object-fit:cover;display:block;margin-bottom:8px"></p><p class="mu-empty">Voice input is not available in this portfolio.</p>';
  }
  if(s==='help') return '<h3>Help and support</h3><div class="mu-set-card"><button class="mu-set-line" id="mu-set-how"><span>Help Centre</span><span>\u2197</span></button><button class="mu-set-line" id="mu-set-feedback"><span>Submit feedback</span><span>\u203a</span></button></div><div class="mu-set-card"><button class="mu-set-line" id="mu-set-contact"><span>Report an issue</span><span>\u203a</span></button></div>';
  return '<h3>Legal info</h3><p>Responses are generated by AI. Some may be inaccurate or inappropriate. <button class="mu-link" id="mu-legal-more">Learn more</button></p><div class="mu-set-card">'
  +'<a class="mu-set-line" href="https://muse.ai/privacy" target="_blank" rel="noopener"><span>Muse Privacy Policy</span><span>\u2197</span></a>'
  +'<a class="mu-set-line" href="https://muse.ai/terms" target="_blank" rel="noopener"><span>Muse Supplemental Terms</span><span>\u2197</span></a>'
  +'<a class="mu-set-line" href="https://www.meta.com/legal/terms/" target="_blank" rel="noopener"><span>Meta Terms of Service</span><span>\u2197</span></a>'
  +'<a class="mu-set-line" href="https://www.meta.com/legal/privacy-policy/" target="_blank" rel="noopener"><span>Meta Privacy Policy</span><span>\u2197</span></a>'
  +'<a class="mu-set-line" href="https://www.meta.com/legal/ai-terms/" target="_blank" rel="noopener"><span>Meta AI Terms of Service</span><span>\u2197</span></a></div>'
  +'<p class="mu-empty">Personal portfolio of Anuj Kumar Tiwari. The chat answers only from the portfolio data files. No account, no tracking beyond this browser.</p>';
}
function muSettingsWire(s, body){
  if(s==='general'){
    const th=body.querySelector('#mu-set-theme'); if(th){ th.value=document.body.dataset.theme||'aero'; th.onchange=()=>{ document.body.dataset.theme=th.value; try{ localStorage.setItem('ciago_theme', th.value); }catch(e){} }; }
    const bg=body.querySelector('#mu-set-bg'); if(bg){ bg.value=(typeof bgSettings!=='undefined'&&bgSettings.style)||'moonlit'; bg.onchange=()=>{ setWallpaper(bg.value); }; }
    const md=body.querySelector('#mu-set-mode'); if(md){ md.value=muLoadStr('ciago_chat_mode','system'); md.onchange=()=>{ try{ localStorage.setItem('ciago_chat_mode', md.value); }catch(e){} toast('Chat mode: '+md.value); }; }
    const up=body.querySelector('#mu-set-upgrade'); if(up) up.onclick=()=>notify({title:'Free plan', body:'This portfolio chat is free \u2014 there is nothing to upgrade.', icon:'info', category:'system'});
  }
  if(s==='browser'){
    body.querySelectorAll('[data-mu-perm]').forEach(sel=>sel.onchange=()=>{
      const perm=muLoadJson('ciago_chat_browser_perms', {}); perm[sel.dataset.muPerm]=sel.value; muSaveJson('ciago_chat_browser_perms', perm);
    });
  }
  if(s==='connectors'){
    const q=body.querySelector('#mu-conn-q');
    const apply=(tab, needle)=>{
      const n=String(needle||'').toLowerCase();
      body.querySelectorAll('#mu-conn-list .mu-conn').forEach(row=>{
        const name=row.querySelector('b').textContent.toLowerCase();
        const isConn=row.querySelector('.mu-dot-ok')!==null;
        row.style.display=(!n||name.indexOf(n)!==-1)&&((tab==='connected')===isConn||tab==='available')?'':'none';
      });
      body.querySelectorAll('#mu-conn-list h4').forEach(h=>{
        let next=h.nextElementSibling, any=false;
        while(next&&next.tagName!=='H4'){ if(next.style.display!=='none') any=true; next=next.nextElementSibling; }
        h.style.display=any?'':'none';
      });
    };
    if(q) q.addEventListener('input',()=>apply(body.querySelector('[data-mu-conntab].on').dataset.muConntab, q.value));
    body.querySelectorAll('[data-mu-conntab]').forEach(b=>b.onclick=()=>{
      body.querySelectorAll('[data-mu-conntab]').forEach(x=>x.classList.toggle('on',x===b));
      apply(b.dataset.muConntab, q?q.value:'');
    });
    body.querySelectorAll('[data-mu-conn]').forEach(b=>b.onclick=()=>toast(b.dataset.muConn+' isn\u2019t connected in this portfolio \u2014 it lives in the Muse app.'));
  }
  if(s==='wallet'){
    body.querySelectorAll('[data-mu-wallet]').forEach(b=>b.onclick=()=>toast('Nothing is sold in this portfolio \u2014 no payment method is needed.'));
  }
  if(s==='secure'){
    const ad=body.querySelector('#mu-secure-add'); if(ad) ad.onclick=()=>toast('The portfolio doesn\u2019t store passwords \u2014 credentials live in the Muse Secure Store.');
    const g=body.querySelector('#mu-secure-google'); if(g) g.onclick=()=>toast('google.com \u2014 a***@c***ch.com (masked; the real login lives in the Muse Secure Store).');
  }
  if(s==='permissions'){
    body.querySelectorAll('input[type="radio"]').forEach(r=>r.onchange=()=>{
      const pref=muLoadJson('ciago_chat_perm_prefs', {conn:'some', web:'some'}); pref[r.name]=r.value; muSaveJson('ciago_chat_perm_prefs', pref);
    });
  }
  if(s==='data'){
    const lm=body.querySelector('#mu-data-learn'); if(lm) lm.onclick=()=>notify({title:'Your privacy', body:'Chats stay in this browser (localStorage). The chat key lives only on the Cloudflare edge. Nothing is sold or shared.', icon:'info', category:'system'});
    const im=body.querySelector('#mu-improve'); if(im) im.onclick=()=>{ const on=!im.classList.contains('on'); im.classList.toggle('on', on); im.setAttribute('aria-checked', String(on)); try{ localStorage.setItem('ciago_improve_models', on?'1':'0'); }catch(e){} };
    const ip=body.querySelector('#mu-import'); if(ip) ip.onclick=()=>toast('Import isn\u2019t available in this portfolio \u2014 memory lives in the Muse app.');
    const ex=body.querySelector('#mu-export'); if(ex) ex.onclick=()=>{
      const data={chats:MU.chats, activity:MU.activity, exported:new Date().toISOString()};
      const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
      const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='ciago-chat-export.json'; document.body.appendChild(a); a.click(); a.remove();
      toast('Chat data exported.');
    };
    const cl=body.querySelector('#mu-set-clear');
    if(cl) cl.onclick=()=>{ if(cl.dataset.arm){ MU.chats=[]; MU.activity=[]; MU.approvals=CHAT_APPROVALS_SEED.slice(); muSaveChats(); muSaveApprovals(); try{ localStorage.removeItem('ciago_chat_activity'); }catch(e){} MU.current={id:'mu-'+Date.now(), title:'New chat', messages:[], created:Date.now(), updated:Date.now()}; muRenderSidebar(''); muRenderThread(); muRenderTabPane(); muOpenSettings('data'); toast('Chat history cleared.'); } else { cl.dataset.arm='1'; cl.textContent='Click again to confirm'; } };
  }
  if(s==='voice'){
    const lv=body.querySelector('#mu-live-av'); if(lv) lv.onclick=()=>{
      const on=!lv.classList.contains('on'); lv.classList.toggle('on', on); lv.setAttribute('aria-checked', String(on));
      try{ localStorage.setItem('ciago_live_avatar', on?'1':'0'); }catch(e){}
      const av=muWin().querySelector('#mu-avatar'); if(av) av.style.animation=on?'':'none';
    };
  }
  body.querySelectorAll('[data-mu-setgo]').forEach(b=>b.onclick=()=>muOpenSettings(b.dataset.muSetgo));
  const br=body.querySelector('#mu-set-browser'); if(br) br.onclick=()=>{ muWin().querySelector('#mu-modal').hidden=true; route('browser'); };
  const nt=body.querySelector('#mu-set-notif'); if(nt) nt.onclick=()=>notify({title:'Test notification', body:'Notifications are working.', icon:'info', category:'system'});
  const hw=body.querySelector('#mu-set-how'); if(hw) hw.onclick=()=>{ muWin().querySelector('#mu-modal').hidden=true; openWindow('readme','README.txt', readmeHTML()); };
  const fb=body.querySelector('#mu-set-feedback'); if(fb) fb.onclick=()=>{ muWin().querySelector('#mu-modal').hidden=true; route('contact'); };
  const ct=body.querySelector('#mu-set-contact'); if(ct) ct.onclick=()=>{ muWin().querySelector('#mu-modal').hidden=true; route('contact'); };
  const lm2=body.querySelector('#mu-legal-more'); if(lm2) lm2.onclick=()=>notify({title:'AI answers', body:'Responses are generated by AI from the portfolio data files. Some may be inaccurate \u2014 please double-check.', icon:'info', category:'system'});
}
