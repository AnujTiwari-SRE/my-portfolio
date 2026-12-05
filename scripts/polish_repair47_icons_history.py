#!/usr/bin/env python3
"""Repair 47, part 1: icons + browser history (Items 4, 7, 8).
- Item 4: Project Hub gets a custom 'hub' SVG glyph (central node + 4
  satellite nodes on spokes) in the Ciago gradient #22d3ee->#8b5cf6.
- Item 8: the Browser app icon becomes the Ciago logo image (same asset as
  the OS launcher, icons/ciago-os-logo.png) via APP_ICON_IMG.
- Item 7: Back/Forward fix — the auto-proxy (and the manual proxy button)
  REPLACE the current history entry instead of pushing the proxy URL as a
  new entry, so Back actually leaves the page; renderBrowser disables
  Back/Forward at the ends of the history.
- Item 2 (UI side): the Projects-app repo button says GitLab when the repo
  URL is on gitlab.com (linux-perf-doctor, wexra), GitHub otherwise.
"""
P_JS = '/home/hatch/workspace/ciago-os-portfolio/js/app.js'
js = open(P_JS, encoding='utf-8').read()
orig = js

def rep(old, new, msg):
    global js
    assert js.count(old) == 1, 'anchor not unique/found: ' + msg + ' (count=' + str(js.count(old)) + ')'
    js = js.replace(old, new, 1)

# --- Item 4: the hub glyph (added after the 'code' glyph) ---
rep(
    """ 'code':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 7-5 5 5 5M16 7l5 5-5 5"/></svg>',""",
    """ 'code':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 7-5 5 5 5M16 7l5 5-5 5"/></svg>',
 'hub':'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><circle cx="5" cy="5" r="2.1"/><circle cx="19" cy="5" r="2.1"/><circle cx="5" cy="19" r="2.1"/><circle cx="19" cy="19" r="2.1"/><path d="M10 10 6.7 6.7M14 10l3.3-3.3M10 14l-3.3 3.3M14 14l3.3 3.3"/></svg>',""",
    'hub glyph')
rep("projecthub:['#22D3EE','#0E7490']", "projecthub:['#22D3EE','#8B5CF6']", 'hub gradient')
rep("projecthub:'code'", "projecthub:'hub'", 'hub glyph wiring')

# --- Item 8: the Browser icon is the Ciago logo (same asset as the launcher) ---
rep("const APP_ICON_IMG={files:", "const APP_ICON_IMG={browser:'icons/ciago-os-logo.png',files:", 'browser logo icon')

# --- Item 7: history replace + disabled state ---
rep(
    """function browserNavTab(win, tabId, url, force){
  const t=BR.tabs.find(x=>x.id===tabId); if(!t) return;
  BR.active=tabId;
  if(!force && t.url===url){ renderBrowser(win); return; }
  t.url=url; t.title=browserTabTitle(t);
  t.hist=t.hist.slice(0,t.hi+1); t.hist.push(url); t.hi=t.hist.length-1;""",
    """function browserNavTab(win, tabId, url, force, replace){
  const t=BR.tabs.find(x=>x.id===tabId); if(!t) return;
  BR.active=tabId;
  if(!force && t.url===url){ renderBrowser(win); return; }
  t.url=url; t.title=browserTabTitle(t);
  /* Repair 47: replace overwrites the current entry instead of pushing.
     The auto-proxy uses it: pushing the proxy URL as a NEW entry meant Back
     stepped to the real URL, which re-proxied and re-pushed, so Back never
     left the page (and Forward had nowhere to go). */
  if(replace){ t.hist[t.hi]=url; }
  else { t.hist=t.hist.slice(0,t.hi+1); t.hist.push(url); t.hi=t.hist.length-1; }""",
    'browserNavTab replace')
rep(
    "function browserNav(win, url, force){ const t=BR.tabs.find(x=>x.id===BR.active); if(t) browserNavTab(win, t.id, url, force); }",
    "function browserNav(win, url, force, replace){ const t=BR.tabs.find(x=>x.id===BR.active); if(t) browserNavTab(win, t.id, url, force, replace); }",
    'browserNav replace passthrough')
rep(
    "hideProg(); browserNavTab(win, tab.id, browserProxyURL(url)); return; }",
    "hideProg(); browserNavTab(win, tab.id, browserProxyURL(url), false, true); return; }",
    'auto-proxy replace')
rep(
    "if(t) browserNav(win, browserProxyURL(t.url));",
    "if(t) browserNav(win, browserProxyURL(t.url), false, true);",
    'manual proxy button replace')
rep(
    """  const t=BR.tabs.find(x=>x.id===BR.active);
  if(urlInp) urlInp.value=(t&&t.url!=='home')?t.url:'';""",
    """  const t=BR.tabs.find(x=>x.id===BR.active);
  /* Repair 47: Back/Forward are disabled at the ends of the tab's history. */
  const backBtn=b.querySelector('[data-br="back"]'), fwdBtn=b.querySelector('[data-br="fwd"]');
  if(backBtn) backBtn.disabled=!(t&&t.hi>0);
  if(fwdBtn) fwdBtn.disabled=!(t&&t.hi<t.hist.length-1);
  if(urlInp) urlInp.value=(t&&t.url!=='home')?t.url:'';""",
    'renderBrowser disabled state')

# --- Item 2 (UI side): GitLab label for gitlab.com repo URLs ---
rep(
    """  if(p.githubUrl) links+='<a class="btn" href="'+p.githubUrl+'" target="_blank" rel="noopener">GitHub ↗</a> ';""",
    """  if(p.githubUrl) links+='<a class="btn" href="'+p.githubUrl+'" target="_blank" rel="noopener">'+(p.githubUrl.indexOf('gitlab.com')>=0?'GitLab':'GitHub')+' ↗</a> ';""",
    'GitLab repo label')

assert js != orig, 'no change made'
open(P_JS, 'w', encoding='utf-8').write(js)
print('Repair 47 part 1 (icons + browser history + GitLab label) applied to js/app.js')
