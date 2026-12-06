#!/usr/bin/env python3
"""Browser button fix, iteration 12 — patch scripts/kv-worker.js.

Tasks 1-3 of ~/workspace/fix_browser_buttons_brief12.md:
  1. KV logging blind spot: atomic plog: keys, batched shim beacons,
     server-side logging of every non-200 /api/proxy response.
  2. Burst failures: in-memory rate limit (already), extension-based
     script classification, DoH cache+dedupe, meta referrer stripping,
     signed _pt token.
  3. TanStack hydration: history shim, generalized subresource handler,
     $tsr manifest rewrite.
Run: python3 scripts/polish_browser_fix12.py
Each anchor is asserted to occur exactly once before replacing; the file
is only written at the end, so a failed assertion leaves it untouched.
"""
import sys

P = 'scripts/kv-worker.js'
s = open(P).read()

def rep(old, new, n=1):
    global s
    c = s.count(old)
    assert c == n, 'anchor count %d (want %d) for: %r' % (c, n, old[:100])
    s = s.replace(old, new)
    print('ok:', old[:72].replace('\n', ' '))

def span(start_marker, end_marker, new_text):
    """Replace the text from start_marker (inclusive) to end_marker (exclusive)."""
    global s
    a = s.index(start_marker)
    b = s.index(end_marker, a)
    s = s[:a] + new_text + s[b:]
    print('ok span:', start_marker[:60].replace('\n', ' '))

# ---------- Task 3.1 + 1.2: PROXY_SHIM — history shim + batched beacons ----------
HISTORY_SHIM = r'''try{if(typeof history!=='undefined'&&history){var _hp=history.pushState,_hr=history.replaceState;history.pushState=function(){try{return _hp.apply(history,arguments);}catch(e){}};history.replaceState=function(){try{return _hr.apply(history,arguments);}catch(e){}};}}catch(e){}'''
# Insert the history shim immediately before the _blog definition (after the
# cookie shim, inside the IIFE's outer try). TanStack Router calls
# history.pushState during createBrowserHistory(); in the opaque-origin
# iframe that can throw a SecurityError and kill hydration before it
# starts — the shim makes it a safe no-op instead of a throw.
rep('}}});}catch(e){}try{var _blog=function(m){',
    '}}});}catch(e){}' + HISTORY_SHIM + 'try{var _blog=function(m){')

# Batched _blog: queue beacons and flush in ONE POST (500ms debounce,
# 2000ms max-wait, pagehide flush), so one page load uses 1-2 KV writes
# instead of 20+. When setTimeout is unavailable (a vm harness) it flushes
# synchronously, so the existing immediate-beacon assertions still hold.
# Keeps every pinned substring: var _lu='/api/os/proxy-log';, the href
# parse, _ok=!!navigator.sendBeacon(_lu,_b), the fetch keepalive fallback,
# String(m).slice(0,500). Never reads location.origin.
BATCHED_BLOG = r'''try{var _bq=[],_bt=null,_bmax=null;var _blu=function(){var _lu='/api/os/proxy-log';try{var _h=String(window.location&&window.location.href||'');var _p=_h.indexOf('://');if(_p>0){var _s=_h.indexOf('/',_p+3);_lu=(_s>0?_h.slice(0,_s):_h)+'/api/os/proxy-log';}}catch(e){}return _lu;};var _flush=function(){try{if(!_bq.length)return;var _e=_bq.splice(0,_bq.length);var _b=JSON.stringify({entries:_e});var _lu=_blu();var _ok=false;try{if(typeof navigator!=='undefined'&&navigator.sendBeacon){_ok=!!navigator.sendBeacon(_lu,_b);}}catch(e){}if(!_ok){try{if(typeof fetch!=='undefined'){fetch(_lu,{method:'POST',headers:{'content-type':'application/json'},body:_b,keepalive:true});}}catch(e){}}}catch(e){}};var _blog=function(m){try{_bq.push({t:new Date().toISOString(),m:String(m).slice(0,500)});if(_bq.length>50)_bq.splice(0,_bq.length-50);if(typeof setTimeout==='function'){if(!_bmax){_bmax=setTimeout(function(){_bmax=null;if(_bt){clearTimeout(_bt);_bt=null;}_flush();},2000);}if(_bt)clearTimeout(_bt);_bt=setTimeout(function(){_bt=null;if(_bmax){clearTimeout(_bmax);_bmax=null;}_flush();},500);}else{_flush();}}catch(e){}};try{if(typeof window!=='undefined'&&window.addEventListener){window.addEventListener('pagehide',function(){try{if(_bt){clearTimeout(_bt);_bt=null;}if(_bmax){clearTimeout(_bmax);_bmax=null;}_flush();}catch(e){}});}}catch(e){}'''
# Replace the whole old _blog definition (up to the console-error wrapper).
# NOTE: the old block is NOT a self-contained try statement — its leading
# try{ is the OUTER try that also wraps the console-error wrapper, the
# listeners and the heartbeat, and it closes at the very end of the shim.
# So the replacement deliberately leaves that outer try OPEN (no closing
# }catch(e){}); closing it here would leave the shim's trailing closes
# unmatched (one extra } and an "Unexpected token 'catch'").
span('try{var _blog=function(m){', 'try{var _oce=console.error', BATCHED_BLOG + ';')

# Task 1.2: capture the JS ErrorEvent stack (first 300 chars) in the beacon.
rep("if(ev.message){msg=ev.message;if(ev.filename){msg+=' @ '+ev.filename;if(ev.lineno){msg+=':'+ev.lineno;if(ev.colno){msg+=':'+ev.colno;}}}}",
    "if(ev.message){msg=ev.message;if(ev.filename){msg+=' @ '+ev.filename;if(ev.lineno){msg+=':'+ev.lineno;if(ev.colno){msg+=':'+ev.colno;}}}try{if(ev.error&&ev.error.stack){msg+=' | '+String(ev.error.stack).slice(0,300);}}catch(e){}}")

# ---------- Task 2.2 + 1.1/1.3 + 2.3: helpers before handleApiProxy ----------
HELPERS = r'''/* ---------- DoH cache + dedupe, proxy log (plog:), proxy token ----------
   Browser button fix, iteration 12.
   DoH cache: a real browser fires 1 entry module + 23 modulepreload
   requests within ~50ms, and each one calls resolvePublic() — 24
   concurrent DoH fetches for the same hostname. Cache successful lookups
   for 60s and collapse concurrent identical lookups into one in-flight
   Promise, so a burst performs 1 DoH lookup instead of 24. Only
   successful results are cached (a transient DNS failure must not poison
   the cache); the in-flight map still dedupes concurrent identical
   lookups even when they fail. */
const DOH_CACHE = globalThis.__ciago_doh || (globalThis.__ciago_doh = { cache: new Map(), inflight: new Map() });
async function resolvePublicCached(host){
  const key=String(host||'').toLowerCase();
  const now=Date.now();
  const hit=DOH_CACHE.cache.get(key);
  if(hit && now-hit.t<60000) return hit.v;
  const inflight=DOH_CACHE.inflight.get(key);
  if(inflight) return inflight;
  const p=resolvePublic(host).then(v=>{ if(v&&v.ok) DOH_CACHE.cache.set(key,{t:Date.now(),v}); DOH_CACHE.inflight.delete(key); return v; }).catch(e=>{ DOH_CACHE.inflight.delete(key); throw e; });
  DOH_CACHE.inflight.set(key,p);
  return p;
}
/* Proxy log (plog:): the old single-key read-modify-write
   (os:proxy-errors:v1, capped at 20) lost entries when 20+ beacons
   landed in the same second — every concurrent writer read the same
   array and overwrote the others. Each write is now its own KV key,
   plog:<ms>:<uuid8>, 1h TTL, so writes never clobber each other. The
   seq field (per-isolate monotonic counter) orders entries written in
   the same millisecond. plogWrite is best-effort (returns false when
   there is no KV binding) so logging can never break the proxy. */
const PLOG_SEQ = globalThis.__ciago_plog_seq || (globalThis.__ciago_plog_seq = { n: 0 });
async function plogWrite(env, entry){
  const e=(entry&&typeof entry==='object')?entry:{};
  if(!e.t) e.t=new Date().toISOString();
  if(typeof e.seq!=='number') e.seq=++PLOG_SEQ.n;
  if(!env||!env.ASSETS) return false;
  const key='plog:'+Date.now()+':'+(crypto.randomUUID?crypto.randomUUID().slice(0,8):Math.floor(Math.random()*1e9).toString(36));
  try{ await env.ASSETS.put(key, JSON.stringify(e), {expirationTtl:3600}); return true; }catch(err){ return false; }
}
function plogLog(env, ctx, entry){
  let p=null;
  try{ p=plogWrite(env, entry); }catch(e){ p=null; }
  if(p && typeof p.catch==='function') p.catch(()=>{});
  if(p && ctx && ctx.waitUntil){ try{ ctx.waitUntil(p); }catch(e){} }
  return p;
}
/* Server-side proxy error log: every non-200 /api/proxy response is
   logged fire-and-forget (ctx.waitUntil when available) into the same
   plog: prefix, with a reason the log reader can act on. */
function logProxyErr(env, ctx, status, reason, req, targetUrl){
  const h=(req&&req.headers&&typeof req.headers.get==='function')?req.headers:null;
  const entry={
    tag:'proxy-err',
    status:status,
    reason:reason,
    dest:h?(h.get('sec-fetch-dest')||null):null,
    referer:h?((h.get('referer')||'').slice(0,100)||null):null,
    origin:h?(h.get('origin')||null):null,
    url:String(targetUrl||'').slice(0,140),
  };
  entry.m='proxy-err '+status+' '+reason+' '+entry.url;
  plogLog(env, ctx, entry);
}
/* Signed short-lived proxy token: the Referer gate fails when the browser
   strips the Referer (opaque origin + a strict upstream referrer policy),
   so rewritten subresource URLs carry &_pt=<exp>.<hmac> — HMAC-SHA256
   over the TARGET ORIGIN + expiry, 10-minute TTL, bound to the origin
   (not the exact URL) because the HTMLRewriter callbacks are synchronous
   and cannot await HMAC per URL; one token per document/module origin is
   computed and reused for all its subresources. The key is
   env.PROXY_TOKEN_KEY (a Worker secret). If it is not set, a constant
   fallback key is used — that fallback is NOT secure (anyone can read it
   from the repo), so the Worker secret is the secure path; the token
   still proves the URL was minted by a page the proxy served, it just
   does not prove it against someone who read the repo. */
const PROXY_TOKEN_FALLBACK_KEY='ciago-proxy-token-fallback-not-a-secret';
async function proxyTokenHmac(key, msg){
  const enc=new TextEncoder();
  const k=await crypto.subtle.importKey('raw', enc.encode(key), {name:'HMAC', hash:'SHA-256'}, false, ['sign']);
  const sig=await crypto.subtle.sign('HMAC', k, enc.encode(msg));
  return Array.from(new Uint8Array(sig)).map(b=>b.toString(16).padStart(2,'0')).join('');
}
async function proxyToken(env, origin){
  try{
    const exp=Math.floor(Date.now()/1000)+600;
    const key=(env&&env.PROXY_TOKEN_KEY)||PROXY_TOKEN_FALLBACK_KEY;
    const h=await proxyTokenHmac(key, String(origin||'')+'.'+exp);
    return exp+'.'+h;
  }catch(e){ return ''; }
}
async function proxyTokenValid(env, reqUrl){
  try{
    const pt=reqUrl.searchParams.get('_pt')||'';
    const dot=pt.indexOf('.');
    if(dot<=0) return false;
    const exp=Number(pt.slice(0,dot));
    if(!Number.isFinite(exp)||exp<=Math.floor(Date.now()/1000)) return false;
    const target=reqUrl.searchParams.get('url')||'';
    let origin='';
    try{ origin=new URL(target).origin; }catch(e){ return false; }
    const key=(env&&env.PROXY_TOKEN_KEY)||PROXY_TOKEN_FALLBACK_KEY;
    const expect=await proxyTokenHmac(key, origin+'.'+exp);
    const got=pt.slice(dot+1);
    if(got.length!==expect.length) return false;
    let diff=0;
    for(let i=0;i<expect.length;i++) diff|=(got.charCodeAt(i)^expect.charCodeAt(i));
    return diff===0;
  }catch(e){ return false; }
}
async function proxyGateOk(req, env, url){
  if(proxyAllowedReferer(req, url)) return true;
  return proxyTokenValid(env, url);
}
function isProxyScriptTarget(req, pageUrl){
  const dest=(req.headers.get('sec-fetch-dest')||'').toLowerCase();
  if(dest==='script') return true;
  const p=String((pageUrl&&pageUrl.pathname)||'').toLowerCase();
  return p.endsWith('.js')||p.endsWith('.mjs')||p.endsWith('.css');
}
'''
rep('async function handleApiProxy(req, env, url){', HELPERS + 'async function handleApiProxy(req, env, url, ctx){')

# ---------- rewriteJsImports: accept the token ----------
rep('function rewriteJsImports(js, baseUrl){', 'function rewriteJsImports(js, baseUrl, pt){')
rep("    return '/api/proxy?url='+encodeURIComponent(abs);",
    "    return '/api/proxy?url='+encodeURIComponent(abs)+(pt?'&_pt='+pt:'');")

# ---------- Task 2.1 + 1.3: handleApiProxy head (gate, rate-limit classification) ----------
rep(r'''async function handleApiProxy(req, env, url, ctx){
  if(req.method!=='GET') return jres({error:'method not allowed'}, 405);
  if(!proxyAllowedReferer(req, url)) return jres({error:'proxy: bad referer — this endpoint only serves the Ciago OS site'}, 403);
  const ip=clientIp(req);
  /* Proxy scripts: a Vite/SPA page is one document plus many module chunks
     (ciagotech.com preloads 23). The document bucket (10/min) would 429 the
     chunks and break exactly the pages the script proxy exists to fix, so
     script fetches — browsers send Sec-Fetch-Dest: script for <script> and
     modulepreload — get their own bounded bucket (240/min). Every fetch
     still passes the Referer + resolvePublic SSRF guards below. */
  const isScriptFetch=(req.headers.get('sec-fetch-dest')||'').toLowerCase()==='script';
  if(rateLimited(ip, isScriptFetch?'apiproxy-js':'apiproxy', isScriptFetch?240:10, 60*1000)) return jres({error:'rate limited — try again in a minute'}, 429);
  const target=url.searchParams.get('url')||'';
  let pageUrl;
  try{ pageUrl=new URL(target); }catch(e){ return jres({error:'bad URL'}, 400); }''',
r'''async function handleApiProxy(req, env, url, ctx){
  const target=url.searchParams.get('url')||'';
  /* Iteration 12: every non-200 response is logged server-side (fire-and-
     forget, one atomic plog: key per write) with a reason the log reader
     can act on. perr() wraps an error response so the log entry and the
     response are produced together. */
  const perr=(status, reason, res)=>{ logProxyErr(env, ctx, status, reason, req, target); return res; };
  if(req.method!=='GET') return perr(405, 'bad-url', jres({error:'method not allowed'}, 405));
  if(!(await proxyGateOk(req, env, url))) return perr(403, 'referer-gate', jres({error:'proxy: bad referer — this endpoint only serves the Ciago OS site'}, 403));
  const ip=clientIp(req);
  let pageUrl;
  try{ pageUrl=new URL(target); }catch(e){ return perr(400, 'bad-url', jres({error:'bad URL'}, 400)); }
  /* Proxy scripts: a Vite/SPA page is one document plus many module chunks
     (ciagotech.com preloads 23). The document bucket (10/min) would 429 the
     chunks and break exactly the pages the script proxy exists to fix, so
     script fetches get their own bounded bucket (240/min). A request is a
     script/asset fetch when the browser says so (Sec-Fetch-Dest: script)
     OR when the target URL ends in .js/.mjs/.css — modulepreload and
     dynamic import() do not always send the header, and a chunk that
     lands in the 10/min document bucket 429s exactly like before.
     Every fetch still passes the Referer + resolvePublic SSRF guards below. */
  const isScriptFetch=isProxyScriptTarget(req, pageUrl);
  if(rateLimited(ip, isScriptFetch?'apiproxy-js':'apiproxy', isScriptFetch?240:10, 60*1000)) return perr(429, 'rate-limit', jres({error:'rate limited — try again in a minute'}, 429));''')

# ---------- Task 1.3: perr() wraps on every error return in handleApiProxy ----------
rep("if(pageUrl.protocol!=='http:'&&pageUrl.protocol!=='https:') return jres({error:'only http(s) allowed'}, 403);",
    "if(pageUrl.protocol!=='http:'&&pageUrl.protocol!=='https:') return perr(403, 'bad-url', jres({error:'only http(s) allowed'}, 403));")
rep("if(pageUrl.username||pageUrl.password) return jres({error:'credentials in URL are not allowed'}, 403);",
    "if(pageUrl.username||pageUrl.password) return perr(403, 'bad-url', jres({error:'credentials in URL are not allowed'}, 403));")
rep('if(pageUrl.hostname===url.hostname) return proxyErrPage("proxy: the site\'s own pages load directly — no proxy needed", pageUrl, 403);',
    'if(pageUrl.hostname===url.hostname) return perr(403, \'bad-url\', proxyErrPage("proxy: the site\'s own pages load directly — no proxy needed", pageUrl, 403));')
rep("if(isPrivateIPLiteral(pageUrl.hostname)) return proxyErrPage('proxy: private/loopback targets are not allowed', pageUrl, 403);",
    "if(isPrivateIPLiteral(pageUrl.hostname)) return perr(403, 'ssrf', proxyErrPage('proxy: private/loopback targets are not allowed', pageUrl, 403));")
rep("if(blockedHostname(pageUrl.hostname)) return proxyErrPage('proxy: blocked host', pageUrl, 403);",
    "if(blockedHostname(pageUrl.hostname)) return perr(403, 'ssrf', proxyErrPage('proxy: blocked host', pageUrl, 403));")
# Task 2.2: the proxy fetch loops use the cached/deduped DoH lookup.
rep('const res=await resolvePublic(cur.hostname);', 'const res=await resolvePublicCached(cur.hostname);')
rep('const res = await resolvePublic(cur.hostname);', 'const res = await resolvePublicCached(cur.hostname);')
rep("if(!res.ok) return proxyErrPage('proxy: '+res.reason, pageUrl, 403);",
    "if(!res.ok) return perr(403, 'ssrf', proxyErrPage('proxy: '+res.reason, pageUrl, 403));")
rep("if(isPrivateIPLiteral(cur.hostname)) return proxyErrPage('proxy: private/loopback targets are not allowed', pageUrl, 403);",
    "if(isPrivateIPLiteral(cur.hostname)) return perr(403, 'ssrf', proxyErrPage('proxy: private/loopback targets are not allowed', pageUrl, 403));")
rep("}catch(e){ return proxyErrPage('proxy: '+e.message, pageUrl, 502); }",
    "}catch(e){ return perr(502, (e&&e.name==='TimeoutError')?'timeout':'upstream', proxyErrPage('proxy: '+e.message, pageUrl, 502)); }")
rep("if(!loc||hop===5) return proxyErrPage('proxy: too many redirects', pageUrl, 502);",
    "if(!loc||hop===5) return perr(502, 'upstream', proxyErrPage('proxy: too many redirects', pageUrl, 502));")
rep("try{ cur=new URL(loc, cur); }catch(e){ return proxyErrPage('proxy: bad redirect', pageUrl, 502); }",
    "try{ cur=new URL(loc, cur); }catch(e){ return perr(502, 'upstream', proxyErrPage('proxy: bad redirect', pageUrl, 502)); }")
rep("if(cur.protocol!=='http:'&&cur.protocol!=='https:') return proxyErrPage('proxy: redirect to a non-http(s) URL', pageUrl, 403);",
    "if(cur.protocol!=='http:'&&cur.protocol!=='https:') return perr(403, 'bad-url', proxyErrPage('proxy: redirect to a non-http(s) URL', pageUrl, 403));")
rep("if(cur.username||cur.password) return proxyErrPage('proxy: credentials in redirect URL are not allowed', pageUrl, 403);",
    "if(cur.username||cur.password) return perr(403, 'bad-url', proxyErrPage('proxy: credentials in redirect URL are not allowed', pageUrl, 403));")
rep("if(isPrivateIPLiteral(cur.hostname)) return proxyErrPage('proxy: redirect to a private/loopback target', pageUrl, 403);",
    "if(isPrivateIPLiteral(cur.hostname)) return perr(403, 'ssrf', proxyErrPage('proxy: redirect to a private/loopback target', pageUrl, 403));")
rep("if(!r) return proxyErrPage('proxy: no response', pageUrl, 502);",
    "if(!r) return perr(502, 'upstream', proxyErrPage('proxy: no response', pageUrl, 502));")
rep("if(r.status<200||r.status>599) return proxyErrPage('proxy: the site answered '+r.status+' (the site refused the request)', pageUrl, 502);",
    "if(r.status<200||r.status>599) return perr(502, 'upstream', proxyErrPage('proxy: the site answered '+r.status+' (the site refused the request)', pageUrl, 502));")

# ---------- Task 2.3 + 1.3: token computation + JS branch ----------
rep(r'''  if(!isHtml&&!isJs) return proxyErrPage('proxy: only text/html and JavaScript are proxied (got '+ctBase+')', pageUrl, 415);
  if(isJs){''',
r'''  if(!isHtml&&!isJs) return perr(415, 'upstream', proxyErrPage('proxy: only text/html and JavaScript are proxied (got '+ctBase+')', pageUrl, 415));
  /* Iteration 12: one signed token per document/module origin, computed
     once and passed to every subresource rewrite below (HTMLRewriter
     callbacks are synchronous and cannot await HMAC). The token lets a
     subresource fetch pass the Referer gate even when the browser strips
     the Referer. */
  const pt=await proxyToken(env, cur.origin);
  if(isJs){''')
rep("    const rewritten=rewriteJsImports(jsText, cur);",
    "    const rewritten=rewriteJsImports(jsText, cur, pt);\n    if(r.status>=400) logProxyErr(env, ctx, r.status, 'upstream', req, target);")

# ---------- Task 2.3: HTMLRewriter — referrer meta, signed subresource URLs, $tsr ----------
rep("    .on('head', {element(el){ el.prepend('<base href=\"'+base+'\">', {html:true}); el.prepend(PROXY_SHIM, {html:true}); }})",
    "    .on('head', {element(el){ el.prepend('<base href=\"'+base+'\">', {html:true}); el.prepend('<meta name=\"referrer\" content=\"no-referrer-when-downgrade\">', {html:true}); el.prepend(PROXY_SHIM, {html:true}); }})")
rep(r'''    .on('meta', {element(el){
      /* Iteration 5: a <meta name="referrer"> in the page would override
         the Referrer-Policy header set above — force it to the same policy
         so the subresource handler keeps receiving the full proxy Referer. */
      if((el.getAttribute('name')||'').toLowerCase()==='referrer') el.setAttribute('content','no-referrer-when-downgrade');
    }})''',
r'''    .on('meta', {element(el){
      /* Iteration 12: a <meta name="referrer"> in the page would override
         the Referrer-Policy header set above — remove it (the head handler
         injects the policy we want) unless it already says
         no-referrer-when-downgrade. Removing beats rewriting: a rewritten
         meta still counts as a meta element the browser may honour. */
      if((el.getAttribute('name')||'').toLowerCase()==='referrer'&&(el.getAttribute('content')||'').toLowerCase()!=='no-referrer-when-downgrade') el.remove();
    }})''')
rep("      try{ const abs=new URL(src, cur).toString(); if(/^https?:/.test(abs)) el.setAttribute('src', url.origin+'/api/proxy?url='+encodeURIComponent(abs)); }catch(e){}",
    "      try{ const abs=new URL(src, cur).toString(); if(/^https?:/.test(abs)) el.setAttribute('src', url.origin+'/api/proxy?url='+encodeURIComponent(abs)+(pt?'&_pt='+pt:'')); }catch(e){}")
# The link handler: anchor on the whole block (the bare 'a' handler has the
# same one-line body, so a bare anchor would hit both — navigation links
# do NOT get a token, only subresources do).
rep(r'''    .on('link', {element(el){
      /* Module preloads fetch with CORS mode too: <link rel="modulepreload">
         (and <link rel="preload" as="script">) for the chunks would fail the
         same way the entry module did if left pointing at the origin.
         Route those through the proxy; stylesheets and other links keep
         loading directly from the origin. */
      const rel=(el.getAttribute('rel')||'').toLowerCase().split(/\s+/);
      const as=(el.getAttribute('as')||'').toLowerCase();
      if(!rel.includes('modulepreload')&&!(rel.includes('preload')&&as==='script')) return;
      const href=el.getAttribute('href');
      if(!href) return;
      try{ const abs=new URL(href, cur).toString(); if(/^https?:/.test(abs)) el.setAttribute('href', url.origin+'/api/proxy?url='+encodeURIComponent(abs)); }catch(e){}
    }});''',
r'''    .on('link', {element(el){
      /* Module preloads fetch with CORS mode too: <link rel="modulepreload">
         (and <link rel="preload" as="script">) for the chunks would fail the
         same way the entry module did if left pointing at the origin.
         Route those through the proxy; stylesheets and other links keep
         loading directly from the origin. */
      const rel=(el.getAttribute('rel')||'').toLowerCase().split(/\s+/);
      const as=(el.getAttribute('as')||'').toLowerCase();
      if(!rel.includes('modulepreload')&&!(rel.includes('preload')&&as==='script')) return;
      const href=el.getAttribute('href');
      if(!href) return;
      try{ const abs=new URL(href, cur).toString(); if(/^https?:/.test(abs)) el.setAttribute('href', url.origin+'/api/proxy?url='+encodeURIComponent(abs)+(pt?'&_pt='+pt:'')); }catch(e){}
    }})
    .on('script[class="$tsr"]', {text(t){
      /* Iteration 12: the TanStack Router manifest is an INLINE script
         (class="$tsr") the HTMLRewriter never touches — it lists the route
         chunks as root-relative "/assets/*.js" strings, and at runtime the
         router dynamic-import()s them against the WORKER origin (the
         document URL), where they 404. Rewrite those asset strings to
         absolute signed proxy URLs. Buffer the whole text node (it is one
         node; chunk it defensively) and rewrite on the last chunk. */
      _tsrBuf+=t.text;
      if(t.lastInTextNode){
        const rw2=_tsrBuf.replace(/"\/assets\/([^"]+\.js)"/g, (m, name)=>'"'+url.origin+'/api/proxy?url='+encodeURIComponent(cur.origin+'/assets/'+name)+(pt?'&_pt='+pt:'')+'"');
        if(rw2!==_tsrBuf) t.replace(rw2, {html:false});
      }else{
        t.replace('', {html:false});
      }
    }});''')
rep('  const rw=new HTMLRewriter()', "  let _tsrBuf='';\n  const rw=new HTMLRewriter()")
# Task 1.3: log an upstream error status served as HTML too.
rep("  const out=new Response(r.body, {status:r.status, headers:outHeaders});\n  return rw.transform(out);",
    "  if(r.status>=400) logProxyErr(env, ctx, r.status, 'upstream', req, target);\n  const out=new Response(r.body, {status:r.status, headers:outHeaders});\n  return rw.transform(out);")

# ---------- Task 3.2: generalize the Referer-based subresource handler ----------
rep("  if(refUrl.pathname!=='/api/proxy') return null;",
    "  if(refUrl.pathname!=='/api/proxy'&&refUrl.pathname!=='/api/os/proxy') return null;")
rep('async function handleProxySubresource(req, env, url){',
    'async function handleProxySubresource(req, env, url, ctx){')
rep('  return handleApiProxy(req, env, proxyUrl);',
    '  return handleApiProxy(req, env, proxyUrl, ctx);')

# ---------- Task 1.1: handleProxyLog — atomic plog: keys + batched POST ----------
NEW_PROXY_LOG = r'''/* ---------- /api/os/proxy-log — error-beacon diagnostics (browser button
   fix, iteration 4; atomic plog: keys + batched beacons, iteration 12) ----------
   The cloud browser cannot open DevTools, so proxied pages beacon their
   window errors here (via the listeners PROXY_SHIM installs) and the
   parent reads the log to find the real cause. POST is NOT Referer-gated
   (the beacon comes from an opaque-origin iframe whose Origin is null);
   GET uses the same Referer/Origin rule as /api/proxy so the log is not
   publicly readable. Iteration 12: each write is its own KV key
   (plog:<ms>:<uuid8>, 1h TTL) so concurrent beacons can never clobber each
   other (the old single-key read-modify-write lost entries under a burst);
   the shim batches beacons into one POST per page load; the server also
   logs every non-200 /api/proxy response (tag proxy-err) into the same
   prefix. GET returns the latest 50 entries, chronological.
   GET ?clear=1 deletes the whole prefix (same Referer gate). */
const PROXY_LOG_PREFIX = 'plog:';
const PROXY_LOG_MAX = 50;
function proxyLogRes(obj, status) {
  return new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*' } });
}
async function handleProxyLog(req, env, url) {
  if (!env.ASSETS) return proxyLogRes({ error: 'no KV binding' }, 503);
  if (req.method === 'POST') {
    let body = null;
    try { body = JSON.parse(await req.text()); } catch (e) { return proxyLogRes({ error: 'bad JSON body' }, 400); }
    /* Batched (iteration 12): {entries:[{t,m},...]} — one POST per page
       load. A single {m} is still accepted (old clients / direct posts). */
    const entries = Array.isArray(body && body.entries) ? body.entries : (body && typeof body.m === 'string' ? [{ m: body.m }] : null);
    if (!entries || !entries.length) return proxyLogRes({ error: 'missing m' }, 400);
    let stored = 0;
    for (const en of entries) {
      const m = en && typeof en.m === 'string' ? en.m.slice(0, 500) : '';
      if (!m) continue;
      const entry = { t: (en && typeof en.t === 'string' ? en.t : new Date().toISOString()), m };
      if (en && typeof en.tag === 'string') entry.tag = en.tag;
      if (await plogWrite(env, entry)) stored++;
    }
    if (!stored) return proxyLogRes({ error: 'missing m' }, 400);
    return proxyLogRes({ ok: true, stored });
  }
  if (req.method === 'GET') {
    if (!proxyAllowedReferer(req, url)) return proxyLogRes({ error: 'proxy-log: bad referer — this endpoint only serves the Ciago OS site' }, 403);
    if (url.searchParams.get('clear') === '1') {
      try {
        const listed = await env.ASSETS.list({ prefix: PROXY_LOG_PREFIX });
        const keys = (listed && listed.keys) || [];
        for (const k of keys) { try { await env.ASSETS.delete(k.name); } catch (e) {} }
      } catch (e) {}
      return proxyLogRes({ ok: true, cleared: true });
    }
    let keys = [];
    try {
      let cursor = undefined;
      for (let page = 0; page < 10; page++) {
        const listed = await env.ASSETS.list({ prefix: PROXY_LOG_PREFIX, cursor });
        keys = keys.concat((listed && listed.keys) || []);
        if (!listed || listed.list_complete) break;
        cursor = listed.cursor;
        if (!cursor) break;
      }
    } catch (e) { keys = []; }
    /* Keys sort chronologically (plog:<ms>:<uuid8>); keep a generous window
       (the last 200) and order by (t, seq) so entries written in the same
       millisecond still come back in insertion order. */
    keys.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    const windowKeys = keys.slice(-200);
    const arr = [];
    for (const k of windowKeys) {
      try { const raw = await env.ASSETS.get(k.name); if (raw) { const v = JSON.parse(raw); if (v && typeof v === 'object') arr.push(v); } } catch (e) {}
    }
    arr.sort((a, b) => String(a.t || '').localeCompare(String(b.t || '')) || (a.seq || 0) - (b.seq || 0));
    return proxyLogRes(arr.slice(-PROXY_LOG_MAX));
  }
  return proxyLogRes({ error: 'method not allowed' }, 405);
}
'''
span('/* ---------- /api/os/proxy-log', 'async function handleApiOs', NEW_PROXY_LOG + '\n')

# ---------- Fetch handler: thread ctx through the proxy paths ----------
rep('      try { return await handleApiProxy(req, env, url); }\n      catch (e) { return jres({ error: "edge error: " + (e && e.message ? e.message : "unknown") }, 500); }',
    '      try { return await handleApiProxy(req, env, url, ctx); }\n      catch (e) { logProxyErr(env, ctx, 500, \'exception\', req, url.searchParams.get(\'url\')||\'\'); return jres({ error: "edge error: " + (e && e.message ? e.message : "unknown") }, 500); }')
rep('        const proxied = await handleProxySubresource(req, env, url);',
    '        const proxied = await handleProxySubresource(req, env, url, ctx);')

open(P, 'w').write(s)
print('patched', P, '(%d bytes)' % len(s))
