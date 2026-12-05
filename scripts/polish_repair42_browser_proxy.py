#!/usr/bin/env python3
"""Repair 42: (1) Ciago Browser proxy mode so blocked sites actually render,
(2) taskbar right-click menu (pin/unpin apps) like a real OS.
Worker: new GET /api/os/proxy route — SSRF-guarded (resolvePublic on every
hop), rate-limited, HTML only, no framing headers forwarded, base tag +
link rewriting via HTMLRewriter. Client: the blocked card gains an
"Open via Ciago Proxy" button; proxied tabs show the proxy URL in the bar
but keep the real hostname as the tab title. Taskbar: dynamic pinned list
persisted in localStorage `ciago_pinned`, right-click menu (Open / Pin /
Remove / Close) reusing the #icon-menu element and its existing
click-outside + Escape closers; running-but-unpinned apps appear on the
taskbar so "Pin to taskbar" is reachable. The taskbar default is the CURRENT
taskbar (Home, Terminal, Calculator, Notes, Calendar, Monitor, Music,
Contact) — the user chose those icons explicitly, so AG_PINNED (the app-grid
pinned list) is NOT used as the taskbar default.
"""
P_JS = '/home/hatch/workspace/ciago-os-portfolio/js/app.js'
P_W = '/home/hatch/workspace/ciago-os-portfolio/scripts/kv-worker.js'

js = open(P_JS, encoding='utf-8').read()
orig_js = js

# ================= 1. Browser proxy mode (client) =================
# --- proxy URL helpers (insert before browserNavURL) ---
anchor = "function browserNavURL(raw){"
assert anchor in js
helpers = r"""/* Repair 42: proxy mode — a blocked site is re-served from our own origin
   (which sets no framing headers), so it renders inside the Browser. The tab
   keeps the REAL hostname as its title; the URL bar shows the proxy URL. */
function browserProxyURL(url){
  const origin=(typeof location!=='undefined' && location.origin)?location.origin:'https://ciago-os.anuj-7af.workers.dev';
  return origin+'/api/os/proxy?url='+encodeURIComponent(url);
}
function browserRealURL(url){
  try{
    const base=(typeof location!=='undefined' && location.origin)?location.origin:'https://ciago-os.anuj-7af.workers.dev';
    const u=new URL(url, base);
    if(u.pathname==='/api/os/proxy'){
      const t=u.searchParams.get('url');
      if(t) return t;
    }
  }catch(e){}
  return url;
}
"""
js = js.replace(anchor, helpers + anchor, 1)

# --- tab title: real hostname even while proxied ---
old_title = r"""function browserTabTitle(t){
  if(!t||t.url==='home') return 'Home';
  try{ return new URL(t.url).hostname; }catch(e){ return t.url; }
}"""
new_title = r"""function browserTabTitle(t){
  if(!t||t.url==='home') return 'Home';
  try{ return new URL(browserRealURL(t.url)).hostname; }catch(e){ return t.url; }
}"""
assert old_title in js, 'browserTabTitle not found'
js = js.replace(old_title, new_title, 1)

# --- blocked card: proxy button + honest note ---
old_card = r"""  return '<div class="br-blocked"><span class="br-badge">Blocked</span><h3>'+esc(host)+'</h3><p>'+esc(url)+'</p><p class="br-reason">'+esc(r)+'</p><p class="muted">This site blocks embedding, so it cannot render inside Ciago Browser. Nothing is broken — the site refuses to be framed.</p><a class="btn" href="'+esc(url)+'" target="_blank" rel="noopener">Open Externally</a> <button class="btn ghost" data-br-retry="1">Try again</button></div>';"""
new_card = r"""  return '<div class="br-blocked"><span class="br-badge">Blocked</span><h3>'+esc(host)+'</h3><p>'+esc(url)+'</p><p class="br-reason">'+esc(r)+'</p><p class="muted">This site blocks embedding, so it cannot render inside Ciago Browser. Nothing is broken — the site refuses to be framed.</p><a class="btn" href="'+esc(url)+'" target="_blank" rel="noopener">Open Externally</a> <button class="btn" data-br-proxy="1">Open via Ciago Proxy</button> <button class="btn ghost" data-br-retry="1">Try again</button><p class="muted">Proxy mode renders the page; login and features that call the site\u2019s own API may not work.</p></div>';"""
assert old_card in js, 'browserBlockedHTML not found'
js = js.replace(old_card, new_card, 1)

# --- bind the proxy button ---
old_bind = r"""  pane.querySelectorAll('[data-br-retry]').forEach(x=>x.onclick=()=>{ const t=BR.tabs[BR.active]; if(t) browserNav(win, t.url, true); });"""
new_bind = r"""  pane.querySelectorAll('[data-br-retry]').forEach(x=>x.onclick=()=>{ const t=BR.tabs[BR.active]; if(t) browserNav(win, t.url, true); });
  pane.querySelectorAll('[data-br-proxy]').forEach(x=>x.onclick=()=>{ const t=BR.tabs[BR.active]; if(t) browserNav(win, browserProxyURL(t.url)); });"""
assert old_bind in js, 'bindBrowserPane retry not found'
js = js.replace(old_bind, new_bind, 1)

# --- browserFillPane: skip the HEAD check for proxy URLs (always framable) ---
old_load = r"""  pane.innerHTML='<p class="muted">Loading '+esc(url)+'…</p>';"""
new_load = r"""  pane.innerHTML='<p class="muted">Loading '+esc(browserRealURL(url))+'…</p>';"""
assert old_load in js, 'browserFillPane loading text not found'
js = js.replace(old_load, new_load, 1)

old_show = r"""  const timer=setTimeout(()=>{ if(!settled){ settled=true; hideProg(); pane.innerHTML=browserBlockedHTML(url,'no response within 6s — the site may block embedding or be unreachable'); bindBrowserPane(win,pane); } }, 6000);"""
new_show = r"""  /* Repair 42: a proxied page is served from our own origin with no framing
     headers, so it is always framable — skip the HEAD check and frame it. */
  if(browserRealURL(url)!==url){ showFrame(); return; }
  const timer=setTimeout(()=>{ if(!settled){ settled=true; hideProg(); pane.innerHTML=browserBlockedHTML(url,'no response within 6s — the site may block embedding or be unreachable'); bindBrowserPane(win,pane); } }, 6000);"""
assert old_show in js, 'browserFillPane timer not found'
js = js.replace(old_show, new_show, 1)

# ================= 2. Taskbar pins + right-click menu =================
# --- helpers + render + menu (insert before buildDock) ---
anchor2 = "function buildDock(){"
assert anchor2 in js
tb = r"""/* ---------- Repair 42: taskbar pins + right-click menu ---------- */
/* The taskbar default is the CURRENT taskbar (Home, Terminal, Calculator,
   Notes, Calendar, Monitor, Music, Contact) — the user chose those icons
   explicitly, so AG_PINNED (the app-grid pinned list) is not the default.
   ChatGPT + Widgets are fixed taskbar buttons, not apps in AG_APPS: they are
   not pinnable and show no menu. */
const TASKBAR_DEFAULT=['home','terminal','calc','notes','calendar','monitor','music','contact'];
const TASKBAR_LABELS={home:'Home',terminal:'Terminal',calc:'Calculator',notes:'Notes',calendar:'Calendar',monitor:'Monitor',music:'Music',contact:'Contact'};
const TASKBAR_FIXED=['copilot','widgets'];
let TASKBAR_PINS=null;
function getTaskbarPins(){
  if(TASKBAR_PINS) return TASKBAR_PINS;
  try{ const p=JSON.parse(localStorage.getItem('ciago_pinned')||'null'); if(Array.isArray(p) && p.length){ TASKBAR_PINS=p; return p; } }catch(e){}
  TASKBAR_PINS=[...TASKBAR_DEFAULT];
  return TASKBAR_PINS;
}
function setTaskbarPins(list){ TASKBAR_PINS=list; try{ localStorage.setItem('ciago_pinned', JSON.stringify(list)); }catch(e){} }
function taskbarLabelFor(id){ if(TASKBAR_LABELS[id]) return TASKBAR_LABELS[id]; const a=AG_APPS.find(x=>x[1]===id); return a?a[0]:id; }
function taskbarIconFor(id){
  const k=DOCK_ICONS[id] || (AG_APPS.find(x=>x[1]===id)||[])[2] || 'grid';
  if(k==='avatar') return '<img class="dock-avatar" src="icons/adwaita/avatar-anuj.jpg" alt="" draggable="false">';
  return aeroIcon(k);
}
function taskbarWindowId(id){ return {home:'files'}[id]||id; }
function taskbarIdForWindow(wid){ return wid==='files'?'home':wid; }
function taskbarIsApp(id){ return TASKBAR_DEFAULT.includes(id) || AG_APPS.some(a=>a[1]===id); }
function renderTaskbarApps(){
  const dock=$('#taskbar-apps'); if(!dock) return;
  const pins=getTaskbarPins();
  /* Running-but-unpinned apps appear too (like a real OS) — that is what
     makes "Pin to taskbar" reachable for an app that is open but not pinned. */
  const running=[];
  Object.keys(windows).forEach(wid=>{
    const w=windows[wid];
    if(!w || w.style.display==='none' || w.classList.contains('closing')) return;
    const tid=taskbarIdForWindow(wid);
    if(!taskbarIsApp(tid)) return;
    if(!pins.includes(tid) && !running.includes(tid)) running.push(tid);
  });
  const ids=[...pins, ...running, ...TASKBAR_FIXED];
  /* Only touch the DOM when the set of icons changed — updateTaskbar runs on
     every focus change, and re-rendering then would churn the taskbar. */
  const cur=[...dock.querySelectorAll('.dock-item')].map(b=>b.dataset.open);
  if(cur.length===ids.length && cur.every((v,i)=>v===ids[i])) return;
  dock.innerHTML=ids.map(id=>'<button class="dock-item" data-open="'+id+'" aria-label="'+esc(taskbarLabelFor(id))+'"><span class="ico">'+taskbarIconFor(id)+'</span></button>').join('');
  syncDockDots();
}
function pinTaskbarApp(id){ const pins=getTaskbarPins(); if(!pins.includes(id)){ pins.push(id); setTaskbarPins(pins); } renderTaskbarApps(); }
function unpinTaskbarApp(id){ const pins=getTaskbarPins(); const i=pins.indexOf(id); if(i>=0){ pins.splice(i,1); setTaskbarPins(pins); } renderTaskbarApps(); }
function openTaskbarMenu(appId, x, y){
  if(overviewOpen) return; /* never open while the overview is open */
  if(!taskbarIsApp(appId)) return; /* ChatGPT / Widgets / logo: no menu */
  const m=iconMenuEl(); if(!m) return;
  const pins=getTaskbarPins();
  const isPinned=pins.includes(appId);
  const wid=taskbarWindowId(appId);
  const w=windows[wid];
  const hasWin=!!w && w.style.display!=='none' && !w.classList.contains('closing');
  let items='<button data-a="open">'+icon('file')+' Open</button>';
  if(isPinned) items+='<button data-a="unpin">'+icon('grid')+' Remove from taskbar</button>';
  else items+='<button data-a="pin">'+icon('grid')+' Pin to taskbar</button>';
  if(hasWin) items+='<button data-a="close">'+icon('trash')+' Close window</button>';
  m.innerHTML=items; m.classList.add('open');
  m.style.left=Math.min(x, innerWidth-240)+'px'; m.style.top=Math.min(y, innerHeight-220)+'px';
  m.querySelectorAll('button').forEach(b=>b.onclick=()=>{ hideIconMenu(); taskbarMenuAction(b.dataset.a, appId); });
}
function taskbarMenuAction(a, appId){
  if(a==='open') route(appId);
  else if(a==='pin') pinTaskbarApp(appId);
  else if(a==='unpin') unpinTaskbarApp(appId);
  else if(a==='close'){ const wid=taskbarWindowId(appId); if(windows[wid]) closeWin(wid); }
}
"""
js = js.replace(anchor2, tb + anchor2, 1)

# --- buildDock: delegation + dynamic render (replaces the fixed list) ---
old_build = r"""function buildDock(){
  const items=[['Home','home'],['Terminal','terminal'],['Calculator','calc'],['Notes','notes'],['Calendar','calendar'],['Monitor','monitor'],['Music','music'],['Contact','contact'],['ChatGPT','copilot'],['Widgets','widgets']];
  $('#taskbar-apps').innerHTML = items.map(([l,id])=>{ const k=DOCK_ICONS[id]; const ico=k==='avatar'?'<img class="dock-avatar" src="icons/adwaita/avatar-anuj.jpg" alt="'+l+'" draggable="false">':aeroIcon(k); return '<button class="dock-item" data-open="'+id+'" aria-label="'+l+'"><span class="ico">'+ico+'</span></button>'; }).join('');"""
new_build = r"""function buildDock(){
  renderTaskbarApps(); /* Repair 42: the taskbar is the dynamic pinned list (+ running apps + the fixed ChatGPT/Widgets buttons) */"""
assert old_build in js, 'buildDock items not found'
js = js.replace(old_build, new_build, 1)

old_click = r"""  document.querySelectorAll('#taskbar-apps [data-open]').forEach(b=>b.onclick=()=>route(b.dataset.open));"""
new_click = r"""  /* Repair 42: one delegated click + one delegated right-click, so re-rendering
     the taskbar never drops the handlers. */
  dock.onclick=(e)=>{ const b=e.target.closest('.dock-item'); if(!b) return; route(b.dataset.open); };
  dock.addEventListener('contextmenu', e=>{
    const b=e.target.closest('.dock-item'); if(!b) return;
    e.preventDefault(); /* right-clicking ChatGPT/Widgets shows no menu (and no browser menu) */
    openTaskbarMenu(b.dataset.open, e.clientX, e.clientY);
  });
  const startBtn=document.getElementById('task-start');
  if(startBtn) startBtn.addEventListener('contextmenu', e=>e.preventDefault()); /* the logo shows no menu */"""
assert old_click in js, 'buildDock click binding not found'
js = js.replace(old_click, new_click, 1)

# --- updateTaskbar: re-render the taskbar apps (cheap no-op when unchanged) ---
old_ut = "function updateTaskbar(){ syncDockDots(); if(window._edgeOverlapSync) window._edgeOverlapSync(); }"
new_ut = "function updateTaskbar(){ renderTaskbarApps(); syncDockDots(); if(window._edgeOverlapSync) window._edgeOverlapSync(); }"
assert old_ut in js, 'updateTaskbar not found'
js = js.replace(old_ut, new_ut, 1)

assert js != orig_js
open(P_JS, 'w', encoding='utf-8').write(js)
print('Repair 42 client patch applied')

# ================= 3. Worker proxy route =================
w = open(P_W, encoding='utf-8').read()
orig_w = w

handler = r"""/* ---------- /api/os/proxy — best-effort demo proxy for the Ciago Browser ----------
   Renders a page that blocks embedding by re-serving its HTML from our own
   origin (which sets no framing headers, so the page can be framed). GET
   only, text/html only. No cookies, Authorization, or any request headers
   are forwarded, and no form POSTs are proxied. The hostname is validated
   with resolvePublic() on EVERY hop, so a redirect can never reach a
   private/local host. Links are rewritten to stay inside the proxy. */
async function handleProxy(req, env, url) {
  if (req.method !== "GET") return jres({ error: "method not allowed" }, 405);
  const ip = clientIp(req);
  if (rateLimited(ip, "proxy", 10, 60 * 1000)) return jres({ error: "rate limited — try again in a minute" }, 429);
  const target = url.searchParams.get("url") || "";
  let pageUrl;
  try { pageUrl = new URL(target); } catch (e) { return jres({ error: "bad URL" }, 400); }
  if (pageUrl.protocol !== "http:" && pageUrl.protocol !== "https:") return jres({ error: "only http(s) allowed" }, 403);
  if (pageUrl.username || pageUrl.password) return jres({ error: "credentials in URL are not allowed" }, 403);
  // Follow redirects manually (max 5 hops), re-validating each hop's hostname.
  let cur = pageUrl;
  let r = null;
  for (let hop = 0; hop <= 5; hop++) {
    const res = await resolvePublic(cur.hostname);
    if (!res.ok) return jres({ error: "proxy: " + res.reason }, 403);
    try {
      r = await fetch(cur.toString(), { method: "GET", redirect: "manual", signal: AbortSignal.timeout(8000) });
    } catch (e) { return jres({ error: "proxy: " + e.message }, 502); }
    const st = r.status;
    if (st === 301 || st === 302 || st === 303 || st === 307 || st === 308) {
      const loc = r.headers.get("location");
      if (!loc || hop === 5) return jres({ error: "proxy: too many redirects" }, 502);
      try { cur = new URL(loc, cur); } catch (e) { return jres({ error: "proxy: bad redirect" }, 502); }
      if (cur.protocol !== "http:" && cur.protocol !== "https:") return jres({ error: "proxy: redirect to a non-http(s) URL" }, 403);
      if (cur.username || cur.password) return jres({ error: "proxy: credentials in redirect URL are not allowed" }, 403);
      continue;
    }
    break;
  }
  if (!r) return jres({ error: "proxy: no response" }, 502);
  const ct = r.headers.get("content-type") || "";
  if (!ct.toLowerCase().includes("text/html")) return jres({ error: "proxy: only text/html is proxied (got " + ct.split(";")[0].trim() + ")" }, 415);
  const escAttr = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  const base = escAttr(cur.toString());
  const rw = new HTMLRewriter()
    .on("head", { element(el) { el.prepend('<base href="' + base + '">', { html: true }); } })
    .on("a", { element(el) {
      const href = el.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("javascript:") || href.startsWith("mailto:") || href.startsWith("tel:")) return;
      try {
        const abs = new URL(href, cur).toString();
        if (/^https?:/.test(abs)) el.setAttribute("href", "/api/os/proxy?url=" + encodeURIComponent(abs));
      } catch (e) {}
    } });
  const out = new Response(r.body, { status: r.status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
  return rw.transform(out);
}

async function handleApiOs(req, env, url, ctx) {"""
anchor_w = "async function handleApiOs(req, env, url, ctx) {"
assert anchor_w in w
w = w.replace(anchor_w, handler, 1)

old_route = '  if (p === "/api/os/net") return handleNet(req, env);'
new_route = '  if (p === "/api/os/net") return handleNet(req, env);\n  if (p === "/api/os/proxy") return handleProxy(req, env, url);'
assert old_route in w, 'worker net route not found'
w = w.replace(old_route, new_route, 1)

assert w != orig_w
open(P_W, 'w', encoding='utf-8').write(w)
print('Repair 42 worker patch applied')
