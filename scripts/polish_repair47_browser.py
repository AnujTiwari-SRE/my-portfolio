#!/usr/bin/env python3
"""Repair 47, part 4: Browser redesign - Aero Browser layout, our colours
(Item 8).
- LAYOUT from the Aero Browser images: LEFT SIDEBAR (Favorites, Recent
  History, Bookmark Manager, System Downloads, Secure Hub), top tab bar
  (tabs + new-tab +), address bar (lock icon, reload, star), bookmarks bar,
  and a START PAGE with a time-aware greeting (real clock + the user's real
  first name), a search bar, a shortcut grid, and a Feeds & Highlights panel.
- COLOURS from OURS (dark glass #232633, cyan #22d3ee, gradient
  #22d3ee->#8b5cf6). DATA is REAL: the sidebar/bookmarks/shortcuts use the
  existing BROWSER_BOOKMARKS; Secure Hub shows the real protections with NO
  invented blocked count; Feeds shows only real items (latest deploy, the
  two newest projects by id, the real open-source counts) or nothing
  invented. NAME stays "Ciago Browser"; the icon is the Ciago logo (part 1).
- All existing navigation/proxy logic is kept: tabs, URL bar, back/forward
  (part 1), reload, home, bookmarks, HEAD-check + auto-proxy + same-origin
  + preview card + 6s timeout + proxy button.
- Responsive (CSS part): tablet = icon rail, phone = sidebar hidden until
  the toggle shows it as an overlay.
"""
P_JS = '/home/hatch/workspace/ciago-os-portfolio/js/app.js'
js = open(P_JS, encoding='utf-8').read()
orig = js

def rep(old, new, msg):
    global js
    assert js.count(old) == 1, 'anchor not unique/found: ' + msg + ' (count=' + str(js.count(old)) + ')'
    js = js.replace(old, new, 1)

# --- favourites helpers + sidebar refresh, before the BR state ---
rep(
    """let BR={tabs:[], active:0, next:1};""",
    """/* Repair 47: browser favourites (the star in the address bar) + the
   sidebar refresh. Favourites persist in localStorage; the sidebar's
   Favorites section lists them, Recent History lists this session's tab
   history (real URLs only, proxied entries shown as their real URL). */
const BR_STAR_SVG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z"/></svg>';
function brFavs(){ try{ const f=JSON.parse(localStorage.getItem('ciago_browser_favs')||'null'); return Array.isArray(f)?f:[]; }catch(e){ return []; } }
function brFavSave(f){ try{ localStorage.setItem('ciago_browser_favs', JSON.stringify(f)); }catch(e){} }
function brIsFav(url){ return brFavs().includes(browserRealURL(url)); }
function brFavToggle(url){
  const real=browserRealURL(url); if(!real||real==='home') return false;
  const f=brFavs(), i=f.indexOf(real);
  if(i>=0) f.splice(i,1); else f.push(real);
  brFavSave(f); return i<0;
}
function renderBrowserSide(win){
  const b=win.querySelector('.win-body'); if(!b) return;
  const favs=b.querySelector('#br-favs');
  if(favs){
    const f=brFavs();
    favs.innerHTML=f.length? f.map(u=>{ const info=browserHostInfo(u); return '<button class="br-side-it" data-bm="'+esc(u)+'"><span class="br-ico" style="background:hsl('+info.hue+',70%,45%)">'+esc(info.letter)+'</span><span>'+esc(info.host)+'</span></button>'; }).join('') : '<p class="muted">No favourites yet — tap the star in the address bar to save this page.</p>';
  }
  const hist=b.querySelector('#br-hist');
  if(hist){
    const t=BR.tabs.find(x=>x.id===BR.active);
    const seen=[];
    (t?t.hist:[]).filter(u=>u!=='home').slice().reverse().forEach(u=>{ const r=browserRealURL(u); if(!seen.includes(r)) seen.push(r); });
    hist.innerHTML=seen.length? seen.slice(0,8).map(u=>{ const info=browserHostInfo(u); return '<button class="br-side-it" data-bm="'+esc(u)+'"><span class="br-ico" style="background:hsl('+info.hue+',70%,45%)">'+esc(info.letter)+'</span><span>'+esc(info.host)+'</span></button>'; }).join('') : '<p class="muted">No pages yet — navigate to a site.</p>';
  }
  const star=b.querySelector('[data-br="star"]');
  if(star){ const t=BR.tabs.find(x=>x.id===BR.active); const on=!!(t&&t.url!=='home'&&brIsFav(t.url)); star.classList.toggle('on', on); star.setAttribute('title', on?'Remove bookmark':'Bookmark this page'); }
}
let BR={tabs:[], active:0, next:1};""",
    'favourites helpers')

# --- browserHomeHTML: the Aero start page (greeting, search, shortcuts, feeds) ---
rep(
    """function browserHomeHTML(){
  return '<div class="br-home"><h2>Ciago Browser</h2><p class="muted">Local demo browser — pages open in a sandboxed frame. Sites that block embedding show a preview card instead of a blank frame.</p><div class="br-tiles">'+BROWSER_BOOKMARKS.map(b=>{
    const info=browserHostInfo(b[1]);
    return '<button class="br-tile" data-bm="'+esc(b[1])+'"><span class="br-ico" style="background:hsl('+info.hue+',70%,45%)">'+esc(info.letter)+'</span><span class="br-tile-t"><b>'+esc(b[0])+'</b><i>'+esc(info.host)+'</i></span></button>';
  }).join('')+'</div><p class="muted">Type a URL or a search in the address bar — searches go to DuckDuckGo.</p></div>';
}""",
    """function browserHomeHTML(){
  const h=new Date().getHours();
  const greet=h<5?'Good night':h<12?'Good morning':h<17?'Good afternoon':h<22?'Good evening':'Good night';
  const first=(D.profile.name||'Ciago').split(' ')[0];
  const now=new Date();
  const clock=now.toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Kolkata'});
  const date=now.toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Kolkata'});
  const tiles=BROWSER_BOOKMARKS.map(b=>{
    const info=browserHostInfo(b[1]);
    return '<button class="br-tile" data-bm="'+esc(b[1])+'"><span class="br-ico" style="background:hsl('+info.hue+',70%,45%)">'+esc(info.letter)+'</span><span class="br-tile-t"><b>'+esc(b[0])+'</b><i>'+esc(info.host)+'</i></span></button>';
  }).join('')
    +'<button class="br-tile" data-br-app="dbstudio">'+aeroIcon('dbstudio')+'<span class="br-tile-t"><b>DB Studio</b><i>Query the portfolio data</i></span></button>'
    +'<button class="br-tile" data-br-app="files">'+aeroIcon('files')+'<span class="br-tile-t"><b>This PC</b><i>Files · /home/anuj</i></span></button>';
  const newest=(D.projects||[]).slice().sort((a,b)=>(b.id||0)-(a.id||0)).slice(0,2);
  const os=D.opensource||{};
  return '<div class="br-home"><div class="br-hero"><div class="br-greet">'+esc(greet)+', '+esc(first)+'</div>'
    +'<div class="br-clock">'+esc(clock)+' · '+esc(date)+' · '+esc(D.profile.location||'')+'</div>'
    +'<div class="br-search"><input id="br-home-q" placeholder="Search the web or type a URL..." aria-label="Search the web or type a URL"></div></div>'
    +'<div class="br-tiles">'+tiles+'</div>'
    +'<div class="br-feeds"><h3>Feeds &amp; Highlights</h3>'
    +'<div class="br-feed"><b>Latest deploy — Repair 46 revised is live</b><span>Deploy Ciago OS to Cloudflare Workers · run 47535307795 · success</span><button class="btn small ghost" data-bm="https://github.com/AnujTiwari-SRE/my-portfolio/actions/runs/47535307795">Open run</button></div>'
    +newest.map(p=>'<div class="br-feed"><b>Newest project: '+esc(p.name)+'</b><span>'+esc(p.tagline||'')+'</span>'+(p.githubUrl?'<button class="btn small ghost" data-bm="'+esc(p.githubUrl)+'">Open repo</button>':'<span class="muted">Private repo — no public link</span>')+'</div>').join('')
    +'<div class="br-feed"><b>Open source</b><span>'+(os.opened||0)+' PRs opened · '+(os.merged||0)+' merged · goal '+(os.goalMerged||100)+' merged</span><button class="btn small ghost" data-br-app="opensource">Open PR board</button></div>'
    +'</div><p class="muted">Local demo browser — pages open in a sandboxed frame. Sites that block embedding are auto-proxied through the Ciago proxy.</p>'
    +'<p class="muted">Ciago Browser · Privately powered by CIAGO</p></div>';
}""",
    'browserHomeHTML start page')

# --- bindBrowserPane: app shortcuts + the start-page search box ---
rep(
    """function bindBrowserPane(win, pane){
  pane.querySelectorAll('[data-bm]').forEach(x=>x.onclick=()=>browserNav(win, x.dataset.bm));""",
    """function bindBrowserPane(win, pane){
  pane.querySelectorAll('[data-bm]').forEach(x=>x.onclick=()=>browserNav(win, x.dataset.bm));
  pane.querySelectorAll('[data-br-app]').forEach(x=>x.onclick=()=>{ const a=x.dataset.brApp; if(a==='dbstudio') openDBStudio(); else if(a==='files') openFiles('/home/anuj'); else if(a==='opensource') route('opensource'); });
  const hq=pane.querySelector('#br-home-q');
  if(hq) hq.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); browserNav(win, browserNavURL(hq.value)); } });""",
    'bindBrowserPane app + search')

# --- openBrowser chrome: sidebar + tab bar on top + bookmarks bar (slice
#     replace, so the \\u2190/\\u2192/\\u21bb/\\u2302 arrow escapes in the old
#     bar never need to be anchored on) ---
i0 = js.index("  b.innerHTML='<div class=\"br-bar\">'")
i1 = js.index("show a preview card.</p>';", i0) + len("show a preview card.</p>';")
new_chrome = """  b.innerHTML='<div class="br-layout">'
    +'<aside class="br-side" id="br-side">'
    +'<div class="br-side-sec"><h3><span class="br-side-ico">'+BR_STAR_SVG+'</span><span class="br-side-lbl">Favorites</span></h3><div id="br-favs"></div></div>'
    +'<div class="br-side-sec"><h3><span class="br-side-ico">'+icon('clock')+'</span><span class="br-side-lbl">Recent History</span></h3><div id="br-hist"></div></div>'
    +'<div class="br-side-sec"><h3><span class="br-side-ico">'+icon('file')+'</span><span class="br-side-lbl">Bookmark Manager</span></h3><div class="br-bmarks-list">'+BROWSER_BOOKMARKS.map(bm=>{ const info=browserHostInfo(bm[1]); return '<button class="br-side-it" data-bm="'+esc(bm[1])+'"><span class="br-ico" style="background:hsl('+info.hue+',70%,45%)">'+esc(info.letter)+'</span><span>'+esc(bm[0])+'</span></button>'; }).join('')+'</div></div>'
    +'<div class="br-side-sec"><h3><span class="br-side-ico">'+icon('panDown')+'</span><span class="br-side-lbl">System Downloads</span></h3><p class="muted">No downloads in this session. Files you download (Export CSV in DB Studio, the Resume PDF) go to your device\\u2019s Downloads folder.</p></div>'
    +'<div class="br-side-sec"><h3><span class="br-side-ico">'+icon('shield')+'</span><span class="br-side-lbl">Secure Hub</span></h3><p class="br-secure-on">Shield on</p><p class="muted">Framing check (HEAD) before every page · blocked sites auto-proxy · sandboxed frame (scripts + forms only, no same-origin). No blocked count is kept.</p></div>'
    +'</aside>'
    +'<div class="br-main">'
    +'<div class="br-tabs" id="br-tabs"></div>'
    +'<div class="br-bar">'
    +'<button class="btn small" data-br="side" title="Toggle sidebar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>'
    +'<button class="btn small" data-br="back" title="Back">\\u2190</button>'
    +'<button class="btn small" data-br="fwd" title="Forward">\\u2192</button>'
    +'<button class="btn small" data-br="reload" title="Reload">\\u21bb</button>'
    +'<button class="btn small" data-br="home" title="Home">\\u2302</button>'
    +'<span class="br-lock" title="Connection">'+icon('lock')+'</span>'
    +'<input id="br-url" placeholder="Search or type a URL\\u2026" aria-label="Address bar">'
    +'<button class="btn small br-star" data-br="star" title="Bookmark this page">'+BR_STAR_SVG+'</button>'
    +'<button class="btn small" data-br="go">Go</button>'
    +'</div>'
    +'<div class="br-bmarks" id="br-bmarks">'+BROWSER_BOOKMARKS.map(bm=>{ const info=browserHostInfo(bm[1]); return '<button class="br-bmark" data-bm="'+esc(bm[1])+'"><span class="br-ico" style="background:hsl('+info.hue+',70%,45%)">'+esc(info.letter)+'</span>'+esc(bm[0])+'</button>'; }).join('')+'</div>'
    +'<div class="br-progress" id="br-progress" style="display:none"><i></i></div>'
    +'<div class="br-body" id="br-body"></div>'
    +'<p class="muted br-note">Local demo browser — not a full browser. Pages render in a sandboxed frame; sites that block embedding are auto-proxied.</p>'
    +'</div></div>';"""
assert i0 >= 0 and i1 > i0, 'browser chrome slice anchors not found'
js = js[:i0] + new_chrome + js[i1:]

# --- openBrowser bindings: sidebar toggle + star + bookmarks bar + sidebar
#     delegation (the new-tab button moves into the tab bar, bound in
#     renderBrowser) ---
rep(
    """  b.querySelector('[data-br="go"]').onclick=go;
  b.querySelector('[data-br="back"]').onclick=()=>browserHist(win,-1);
  b.querySelector('[data-br="fwd"]').onclick=()=>browserHist(win,1);
  b.querySelector('[data-br="reload"]').onclick=()=>{ const t=BR.tabs.find(x=>x.id===BR.active); if(t) browserNav(win,t.url,true); };
  b.querySelector('[data-br="home"]').onclick=()=>browserNav(win,'home');
  b.querySelector('[data-br="newtab"]').onclick=()=>browserNewTab(win);""",
    """  b.querySelector('[data-br="go"]').onclick=go;
  b.querySelector('[data-br="back"]').onclick=()=>browserHist(win,-1);
  b.querySelector('[data-br="fwd"]').onclick=()=>browserHist(win,1);
  b.querySelector('[data-br="reload"]').onclick=()=>{ const t=BR.tabs.find(x=>x.id===BR.active); if(t) browserNav(win,t.url,true); };
  b.querySelector('[data-br="home"]').onclick=()=>browserNav(win,'home');
  b.querySelector('[data-br="side"]').onclick=()=>{
    if(window.matchMedia('(max-width: 479px)').matches){ win.classList.toggle('br-side-open'); }
    else { win.classList.toggle('br-side-collapsed'); }
  };
  b.querySelector('[data-br="star"]').onclick=()=>{ const t=BR.tabs.find(x=>x.id===BR.active); if(!t||t.url==='home'){ toast('Navigate to a page first, then tap the star to bookmark it.'); return; } const added=brFavToggle(t.url); renderBrowserSide(win); toast(added?'Bookmarked '+browserRealURL(t.url):'Removed bookmark.'); };
  b.querySelectorAll('#br-bmarks [data-bm]').forEach(x=>x.onclick=()=>browserNav(win, x.dataset.bm));
  const sideEl=b.querySelector('#br-side');
  if(sideEl) sideEl.addEventListener('click',e=>{ const bm=e.target.closest('[data-bm]'); if(bm){ browserNav(win, bm.dataset.bm); if(win.classList.contains('br-side-open')) win.classList.remove('br-side-open'); } });""",
    'openBrowser bindings')

# --- renderBrowser: new-tab "+" lives in the tab bar; refresh the sidebar ---
rep(
    """    return '<button class="br-tab'+(t.id===BR.active?' on':'')+'" data-tab="'+t.id+'">'+ico+'<span class="br-tab-t">'+esc(browserTabTitle(t))+'</span>'+(BR.tabs.length>1?' <span data-close="'+t.id+'" title="Close tab">×</span>':'')+'</button>';
  }).join('');""",
    """    return '<button class="br-tab'+(t.id===BR.active?' on':'')+'" data-tab="'+t.id+'">'+ico+'<span class="br-tab-t">'+esc(browserTabTitle(t))+'</span>'+(BR.tabs.length>1?' <span data-close="'+t.id+'" title="Close tab">×</span>':'')+'</button>';
  }).join('')+'<button class="btn small br-newtab" data-br="newtab" title="New tab">+</button>';""",
    'tab bar new-tab button')
rep(
    """  if(fwdBtn) fwdBtn.disabled=!(t&&t.hi<t.hist.length-1);""",
    """  if(fwdBtn) fwdBtn.disabled=!(t&&t.hi<t.hist.length-1);
  const nt=tabsEl.querySelector('[data-br="newtab"]');
  if(nt) nt.onclick=()=>browserNewTab(win);
  renderBrowserSide(win);""",
    'renderBrowser newtab + sidebar refresh')

assert js != orig, 'no change made'
open(P_JS, 'w', encoding='utf-8').write(js)
print('Repair 47 part 4 (Browser redesign) applied to js/app.js')
