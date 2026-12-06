#!/usr/bin/env python3
"""Ciago Browser rewire to /api/proxy (CodeMirror build).
- browserProxyURL + browserRealURL move from /api/os/proxy to /api/proxy
  (/api/os/proxy stays in the worker as a fallback; old proxied tab URLs
  still decode).
- DuckDuckGo fallback becomes the HTML endpoint (html.duckduckgo.com).
- Iframe sandbox gains allow-popups (still NO allow-same-origin).
- Toolbar gains a Proxy ON / Direct toggle pill + an Open Externally button.
  Direct mode never auto-proxies: blocked sites show the card instead.
Idempotent: every step SKIPs when already applied.
Run: python3 scripts/polish_cm6_browser.py
"""
import io, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def read(p):
    with io.open(os.path.join(ROOT, p), encoding='utf-8') as f:
        return f.read()

def write(p, s):
    with io.open(os.path.join(ROOT, p), 'w', encoding='utf-8') as f:
        f.write(s)

def rep_once(s, old, new, what):
    assert old in s, what + ': anchor missing: ' + old[:80]
    assert s.count(old) == 1, what + ': anchor not unique: ' + old[:80]
    return s.replace(old, new, 1)

js = read('js/app.js')

# 1. proxy URL builder -> /api/proxy
if "origin+'/api/proxy?url='+encodeURIComponent(url)" in js:
    print('SKIP browserProxyURL (already /api/proxy)')
else:
    js = rep_once(js, "return origin+'/api/os/proxy?url='+encodeURIComponent(url);",
                  "return origin+'/api/proxy?url='+encodeURIComponent(url);", 'browserProxyURL')
    print('OK browserProxyURL -> /api/proxy')

# 2. real-URL decode accepts both proxy paths (old tabs keep working)
if "if(u.pathname==='/api/proxy'||u.pathname==='/api/os/proxy'){" in js:
    print('SKIP browserRealURL (already accepts both)')
else:
    js = rep_once(js, "if(u.pathname==='/api/os/proxy'){",
                  "if(u.pathname==='/api/proxy'||u.pathname==='/api/os/proxy'){", 'browserRealURL')
    print('OK browserRealURL accepts /api/proxy + /api/os/proxy')

# 3. DuckDuckGo HTML search endpoint
if "https://html.duckduckgo.com/html/?q=" in js:
    print('SKIP DuckDuckGo HTML endpoint (already set)')
else:
    js = rep_once(js, "return 'https://duckduckgo.com/?q='+encodeURIComponent(q);",
                  "return 'https://html.duckduckgo.com/html/?q='+encodeURIComponent(q);", 'browserNavURL')
    print('OK DuckDuckGo fallback -> html.duckduckgo.com/html/')

# 4. iframe sandbox gains allow-popups (still no allow-same-origin)
if 'sandbox="allow-scripts allow-forms allow-popups"' in js:
    print('SKIP iframe sandbox (already allow-popups)')
else:
    js = rep_once(js, '<iframe sandbox="allow-scripts allow-forms" src="',
                  '<iframe sandbox="allow-scripts allow-forms allow-popups" src="', 'browserFillPane iframe')
    print('OK iframe sandbox + allow-popups')

# 5. Direct mode: blocked sites show the card instead of auto-proxying
old_auto = """    if(chk.blocked){ /* Repair 45: the proxy is the DEFAULT — a site that blocks framing (or cannot be verified) goes straight through the proxy; do not ask via the card. browserNavTab re-fills the pane for the proxy URL, which skips the HEAD check and frames it; the tab title stays the real hostname and the URL bar shows the proxy URL. */ hideProg(); browserNavTab(win, tab.id, browserProxyURL(url), false, true); return; }"""
new_auto = """    if(chk.blocked){ /* Repair 45: the proxy is the DEFAULT — a site that blocks framing (or cannot be verified) goes straight through the proxy; do not ask via the card. browserNavTab re-fills the pane for the proxy URL, which skips the HEAD check and frames it; the tab title stays the real hostname and the URL bar shows the proxy URL. Direct mode (toolbar pill) never auto-proxies — it shows the card instead. */ hideProg(); if(win._brProxyMode==='direct'){ pane.innerHTML=browserBlockedHTML(url, chk.reason||'this site blocks embedding'); bindBrowserPane(win,pane); return; } browserNavTab(win, tab.id, browserProxyURL(url), false, true); return; }"""
if "win._brProxyMode==='direct'" in js:
    print('SKIP Direct-mode gate (already present)')
else:
    js = rep_once(js, old_auto, new_auto, 'Direct-mode gate')
    print('OK Direct mode gate in browserFillPane')

# 6. toolbar: Proxy pill + Open Externally button
if 'data-br="proxy"' in js and 'data-br="external"' in js:
    print('SKIP toolbar buttons (already present)')
else:
    old_bar = """    +'<button class="btn small" data-br="go">Go</button>'
    +'</div>'"""
    new_bar = """    +'<button class="btn small" data-br="go">Go</button>'
    +'<button class="btn small br-proxy-pill" data-br="proxy" title="Proxy mode — ON auto-proxies blocked sites, Direct never proxies">Proxy: ON</button>'
    +'<button class="btn small" data-br="external" title="Open this page in a real browser tab">Open Externally</button>'
    +'</div>'"""
    js = rep_once(js, old_bar, new_bar, 'toolbar buttons')
    print('OK toolbar Proxy pill + Open Externally button')

# 7. toolbar wiring (proxy toggle + open externally)
if "win._brProxyMode" in js and "data-br=\"external\"" in js and "window.open(browserRealURL" in js:
    print('SKIP toolbar wiring (already present)')
else:
    old_wire = """  b.querySelector('[data-br="star"]').onclick=()=>{ const t=BR.tabs.find(x=>x.id===BR.active); if(!t||t.url==='home'){ toast('Navigate to a page first, then tap the star to bookmark it.'); return; } const added=brFavToggle(t.url); browserSideRefresh(win); toast(added?'Bookmarked '+browserRealURL(t.url):'Removed bookmark.'); };"""
    new_wire = """  b.querySelector('[data-br="star"]').onclick=()=>{ const t=BR.tabs.find(x=>x.id===BR.active); if(!t||t.url==='home'){ toast('Navigate to a page first, then tap the star to bookmark it.'); return; } const added=brFavToggle(t.url); browserSideRefresh(win); toast(added?'Bookmarked '+browserRealURL(t.url):'Removed bookmark.'); };
  /* Proxy pill: ON (default) auto-proxies blocked sites; Direct never
     auto-proxies — blocked sites show the card instead. The card's own
     "Open via Ciago Proxy" button still proxies that one navigation. */
  win._brProxyMode=win._brProxyMode||'on';
  const proxyBtn=b.querySelector('[data-br="proxy"]');
  const setProxyPill=()=>{ if(proxyBtn){ proxyBtn.textContent=win._brProxyMode==='direct'?'Direct':'Proxy: ON'; proxyBtn.classList.toggle('direct', win._brProxyMode==='direct'); } };
  setProxyPill();
  if(proxyBtn) proxyBtn.onclick=()=>{ win._brProxyMode=win._brProxyMode==='direct'?'on':'direct'; setProxyPill(); toast(win._brProxyMode==='direct'?'Direct mode — blocked sites will show the card instead of auto-proxying.':'Proxy mode ON — blocked sites auto-proxy.'); };
  b.querySelector('[data-br="external"]').onclick=()=>{ const t=BR.tabs.find(x=>x.id===BR.active); if(!t||t.url==='home'){ toast('Navigate to a page first.'); return; } window.open(browserRealURL(t.url), '_blank', 'noopener'); };"""
    js = rep_once(js, old_wire, new_wire, 'toolbar wiring')
    print('OK toolbar wiring (proxy toggle + open externally)')

write('js/app.js', js)

# 8. CSS: pill state
css = read('css/styles.css')
if '.br-proxy-pill' in css:
    print('SKIP browser pill CSS (already present)')
else:
    anchor = ".br-progress{height:3px;overflow:hidden;flex-shrink:0;background:rgba(255,255,255,.08)}\n"
    assert anchor in css, 'br-progress CSS anchor missing'
    css = css.replace(anchor, anchor + ".br-proxy-pill{white-space:nowrap}\n.br-proxy-pill.direct{color:#FFB86B}\n", 1)
    write('css/styles.css', css)
    print('OK browser pill CSS')
print('DONE polish_cm6_browser')
