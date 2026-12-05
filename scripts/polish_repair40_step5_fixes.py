#!/usr/bin/env python3
"""Repair 40: Step 5 follow-ups — PDF jump links, Browser framing race, mobile toolbar.
Root causes (diagnosed from the user's screenshots + code):
1. PDF jump links do nothing: Chrome's built-in PDF viewer ignores same-document
   fragment-only iframe src changes (…#zoom=100 -> …#zoom=100&page=1). The
   viewer only honours #page= / #zoom= on a FRESH load. Fix: force a real
   reload (about:blank, then the target URL) for both jumps and zoom.
2. Browser shows Chrome's raw "refused to connect" page for google.com instead
   of the preview card: TWO causes. (a) RACE: the iframe's load event fires
   even for the blocked error page, so finish() set done=true and the slower
   HEAD check then hit `if(done) return;` and never showed the card. (b)
   REDIRECT: the worker's curl HEAD uses redirect:'manual', so google.com
   returns a 301 whose headers carry NO X-Frame-Options; the real XFO lives
   on www.google.com. Fix: HEAD-check FIRST (follow redirects client-side,
   up to 3 hops, each hop re-validated by the edge), and only create the
   iframe when the site is NOT blocked; the iframe load event no longer
   suppresses the card.
3. Browser toolbar overflows on phones (URL bar + Go cut off): make .br-bar
   wrap on narrow screens so the URL input drops to its own row.
"""
P_JS = '/home/hatch/workspace/ciago-os-portfolio/js/app.js'
P_CSS = '/home/hatch/workspace/ciago-os-portfolio/css/styles.css'

js = open(P_JS, encoding='utf-8').read()
orig_js = js

# ---- 1. PDF viewer: force a real reload for jumps + zoom, highlight active ----
old_apply = """  const frame=b.querySelector('#pdf-frame');
  const lbl=b.querySelector('#pdf-zoom-lbl');
  const apply=()=>{ lbl.textContent=(pdfZoom==='fit'?'Fit':pdfZoom+'%'); frame.src=pdfViewerURL(pdfZoom); };
  b.querySelector('[data-pdf="out"]').onclick=()=>{ if(pdfZoom==='fit') pdfZoom=100; pdfZoom=Math.max(50, pdfZoom-25); apply(); };
  b.querySelector('[data-pdf="in"]').onclick=()=>{ if(pdfZoom==='fit') pdfZoom=100; pdfZoom=Math.min(200, pdfZoom+25); apply(); };
  b.querySelector('[data-pdf="fit"]').onclick=()=>{ pdfZoom='fit'; apply(); };
  b.querySelectorAll('[data-page]').forEach(x=>x.onclick=()=>{ frame.src=pdfViewerURL(pdfZoom, +x.dataset.page); });"""
new_apply = """  const frame=b.querySelector('#pdf-frame');
  const lbl=b.querySelector('#pdf-zoom-lbl');
  /* Repair 40: Chrome's PDF viewer ignores fragment-only iframe src changes,
     so a jump/zoom must force a REAL reload (blank, then the target URL) for
     #page= / #zoom= to be honoured. */
  const pdfLoad=(url)=>{ frame.src='about:blank'; setTimeout(()=>{ frame.src=url; }, 60); };
  const apply=()=>{ lbl.textContent=(pdfZoom==='fit'?'Fit':pdfZoom+'%'); pdfLoad(pdfViewerURL(pdfZoom)); };
  b.querySelector('[data-pdf="out"]').onclick=()=>{ if(pdfZoom==='fit') pdfZoom=100; pdfZoom=Math.max(50, pdfZoom-25); apply(); };
  b.querySelector('[data-pdf="in"]').onclick=()=>{ if(pdfZoom==='fit') pdfZoom=100; pdfZoom=Math.min(200, pdfZoom+25); apply(); };
  b.querySelector('[data-pdf="fit"]').onclick=()=>{ pdfZoom='fit'; apply(); };
  const jumpBtns=b.querySelectorAll('[data-page]');
  jumpBtns.forEach(x=>x.onclick=()=>{ jumpBtns.forEach(y=>y.classList.remove('on')); x.classList.add('on'); pdfLoad(pdfViewerURL(pdfZoom, +x.dataset.page)); });"""
assert old_apply in js, 'PDF viewer handlers not found'
js = js.replace(old_apply, new_apply, 1)

# ---- 2. Browser: HEAD-check first (follow redirects), iframe only if allowed ----
old_fill = """function browserFillPane(win, tab){
  const pane=win.querySelector('#br-pane-'+tab.id); if(!pane) return;
  if(tab.url==='home'){ pane.innerHTML=browserHomeHTML(); bindBrowserPane(win,pane); return; }
  const url=tab.url;
  pane.innerHTML='<p class="muted">Loading '+esc(url)+'…</p><iframe sandbox="allow-scripts allow-forms" src="'+esc(url)+'" style="width:100%;height:100%;border:0" title="Browser tab"></iframe>';
  const fr=pane.querySelector('iframe');
  let done=false;
  const finish=()=>{ if(done) return; done=true; const ld=pane.querySelector('.muted'); if(ld) ld.remove(); };
  fr.addEventListener('load',()=>{ setTimeout(finish, 400); });
  setTimeout(()=>{ if(!done){ done=true; pane.innerHTML=browserBlockedHTML(url,'no response within 6s — the site may block embedding or be unreachable'); bindBrowserPane(win,pane); } }, 6000);
  /* Real framing check via the edge HEAD (returns x-frame-options / CSP). */
  fetch('/api/os/net',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tool:'curl',target:url})}).then(r=>r.json()).then(d=>{
    if(done) return;
    if(d && d.headers){ const chk=browserFrameBlocked(d.headers); if(chk.blocked){ done=true; pane.innerHTML=browserBlockedHTML(url, chk.reason); bindBrowserPane(win,pane); } }
  }).catch(()=>{});
}"""
new_fill = """/* Repair 40: HEAD-check the URL FIRST (the edge returns the real headers),
   following redirects client-side (up to 3 hops — each hop is re-validated by
   the edge, so no SSRF shortcut). Only create the iframe when the site does
   NOT block framing. The old code created the iframe immediately and let its
   load event (which fires even for Chrome's "refused to connect" error page)
   suppress the preview card via a done flag — so blocked sites showed the raw
   browser error instead of the card. */
function browserHeadCheck(url, hops){
  return fetch('/api/os/net',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tool:'curl',target:url})}).then(r=>r.json()).then(d=>{
    if(!d || !d.headers) throw new Error('no headers');
    const st=d.status||0;
    if((st===301||st===302||st===307||st===308) && d.headers.location && (hops||0)<3){
      let next=d.headers.location;
      try{ next=new URL(next, url).toString(); }catch(e){ return browserFrameBlocked(d.headers); }
      return browserHeadCheck(next, (hops||0)+1);
    }
    return browserFrameBlocked(d.headers);
  });
}
function browserFillPane(win, tab){
  const pane=win.querySelector('#br-pane-'+tab.id); if(!pane) return;
  if(tab.url==='home'){ pane.innerHTML=browserHomeHTML(); bindBrowserPane(win,pane); return; }
  const url=tab.url;
  pane.innerHTML='<p class="muted">Loading '+esc(url)+'…</p>';
  let settled=false;
  const timer=setTimeout(()=>{ if(!settled){ settled=true; pane.innerHTML=browserBlockedHTML(url,'no response within 6s — the site may block embedding or be unreachable'); bindBrowserPane(win,pane); } }, 6000);
  browserHeadCheck(url, 0).then(chk=>{
    if(settled) return;
    settled=true; clearTimeout(timer);
    if(chk.blocked){ pane.innerHTML=browserBlockedHTML(url, chk.reason); bindBrowserPane(win,pane); return; }
    pane.innerHTML='<iframe sandbox="allow-scripts allow-forms" src="'+esc(url)+'" style="width:100%;height:100%;border:0" title="Browser tab"></iframe>';
  }).catch(()=>{
    if(settled) return;
    settled=true; clearTimeout(timer);
    pane.innerHTML='<iframe sandbox="allow-scripts allow-forms" src="'+esc(url)+'" style="width:100%;height:100%;border:0" title="Browser tab"></iframe>';
  });
}"""
assert old_fill in js, 'browserFillPane not found'
js = js.replace(old_fill, new_fill, 1)

assert js != orig_js
open(P_JS, 'w', encoding='utf-8').write(js)

css = open(P_CSS, encoding='utf-8').read()
orig_css = css
# ---- 3. Browser toolbar: wrap on narrow screens so the URL bar fits ----
anchor = ".br-tabs{display:flex;gap:4px;padding:0 12px 8px;flex-shrink:0;overflow-x:auto}"
assert anchor in css
css = css.replace(anchor, anchor + "\n@media (max-width:700px){.br-bar{flex-wrap:wrap}.br-bar input{flex:1 1 100%;order:9}}", 1)
assert css != orig_css
open(P_CSS, 'w', encoding='utf-8').write(css)
print('Repair 40 patch applied')
