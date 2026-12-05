#!/usr/bin/env python3
"""Repair 44, part 1: Browser — a site that rejects the HEAD embedding check
(LinkedIn answers 405, so the edge returns {"error":...} with NO headers)
must show the preview card, not Chrome's raw "refused to connect" page.
- browserHeadCheck: no-headers OR a non-2xx/3xx status returns
  {blocked:true, reason} (naming the status when known) instead of throwing.
  3xx redirect following (up to 3 hops) and the XFO/CSP reasons are unchanged.
- browserFillPane .catch(): shows the preview card with an honest reason
  instead of framing the site blindly (showFrame).
No worker change; no auto-proxy — the card offers the proxy as the way in.
"""
P_JS = '/home/hatch/workspace/ciago-os-portfolio/js/app.js'
js = open(P_JS, encoding='utf-8').read()
orig = js

# ---- 1. browserHeadCheck: unverifiable => blocked, not a throw ----
old = """function browserHeadCheck(url, hops){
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
}"""
new = """/* Repair 44: some sites (e.g. LinkedIn) reject HEAD with 405/999, so the edge
   returns {"error":...} with NO headers. That used to throw, and the .catch()
   in browserFillPane framed the site anyway — Chrome then showed its raw
   "refused to connect" page. A check that cannot be verified is treated as
   blocked: the preview card is honest about it and offers the proxy, which
   fetches with GET server-side and can render such sites. */
function browserHeadCheck(url, hops){
  return fetch('/api/os/net',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tool:'curl',target:url})}).then(r=>r.json()).then(d=>{
    if(!d || !d.headers){
      const st=(d && d.status)||0;
      return {blocked:true, reason: st ? 'the site answered '+st+' to the embedding check' : 'the site did not answer the embedding check — it may block embedding or reject the check'};
    }
    const st=d.status||0;
    if((st===301||st===302||st===307||st===308) && d.headers.location && (hops||0)<3){
      let next=d.headers.location;
      try{ next=new URL(next, url).toString(); }catch(e){ return browserFrameBlocked(d.headers); }
      return browserHeadCheck(next, (hops||0)+1);
    }
    if(st && (st<200 || st>=400)) return {blocked:true, reason:'the site answered '+st+' to the embedding check'};
    return browserFrameBlocked(d.headers);
  });
}"""
assert old in js, 'browserHeadCheck anchor not found'
js = js.replace(old, new, 1)

# ---- 2. browserFillPane .catch(): preview card, never a blind frame ----
old2 = """  }).catch(()=>{
    if(settled) return;
    settled=true; clearTimeout(timer);
    showFrame();
  });"""
new2 = """  }).catch(()=>{
    /* Repair 44: the check itself failed (no answer from the edge) — do not
       frame the site blindly, or Chrome shows its raw "refused to connect"
       page for sites that block embedding. Show the preview card instead;
       it offers the proxy as the way in. */
    if(settled) return;
    settled=true; clearTimeout(timer);
    hideProg(); pane.innerHTML=browserBlockedHTML(url,'could not verify whether this site allows embedding — the site did not answer the check'); bindBrowserPane(win,pane);
  });"""
assert old2 in js, 'browserFillPane catch anchor not found'
js = js.replace(old2, new2, 1)

assert js != orig
open(P_JS, 'w', encoding='utf-8').write(js)
print('Repair 44 browser patch applied')
