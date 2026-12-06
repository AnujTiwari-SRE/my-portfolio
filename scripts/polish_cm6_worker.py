#!/usr/bin/env python3
"""Add the secure /api/proxy route to scripts/kv-worker.js (CodeMirror build).
/api/os/proxy is NOT touched. The new route reuses resolvePublic(),
rateLimited(), proxyErrPage() and PROXY_SHIM, and adds the spec's hardening:
Referer/Origin validation, literal private-IP blocking, cf-*/x-forwarded-*
request-header stripping, and framing/CSP response-header stripping.
Idempotent: SKIPs when handleApiProxy already exists.
Run: python3 scripts/polish_cm6_worker.py
"""
import io, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def read(p):
    with io.open(os.path.join(ROOT, p), encoding='utf-8') as f:
        return f.read()

def write(p, s):
    with io.open(os.path.join(ROOT, p), 'w', encoding='utf-8') as f:
        f.write(s)

wk = read('scripts/kv-worker.js')
if 'function handleApiProxy(' in wk:
    print('SKIP worker /api/proxy (already present)')
else:
    assert 'async function handleApiOs(' in wk, 'handleApiOs anchor missing'
    assert 'if (url.pathname.startsWith("/api/os/")) {' in wk, 'fetch router anchor missing'
    assert 'function proxyErrPage(' in wk, 'proxyErrPage missing'
    assert 'const PROXY_SHIM' in wk, 'PROXY_SHIM missing'
    assert 'async function resolvePublic(' in wk, 'resolvePublic missing'
    route = """/* ---------- /api/proxy — secure proxy for the Ciago Browser ----------
   Same core as /api/os/proxy (kept untouched), plus the spec's hardening:
   Referer/Origin must be our own origin (the worker host, or the GitHub
   Pages preview), literal private/loopback IPs are blocked before fetching,
   cf-* and x-forwarded-* request headers are stripped (so
   Cloudflare-to-Cloudflare requests do not trigger Error 1000), and the
   framing/CSP response headers are stripped. Links and forms are rewritten
   to stay inside /api/proxy. GET only, text/html only. */
function isPrivateIPLiteral(host){
  const h=String(host||'').toLowerCase().replace(/\\.$/, '');
  if(!h) return true;
  if(h==='localhost'||h.endsWith('.localhost')) return true;
  if(h.startsWith('[')&&h.endsWith(']')) return isPrivateIp(h.slice(1,-1));
  if(/^[0-9.]+$/.test(h)) return isPrivateIp(h);
  return false;
}
function proxyAllowedReferer(req, url){
  const allowed=new Set([url.origin, 'https://anujtiwari-sre.github.io']);
  const ok=(v)=>{ if(!v) return false; try{ return allowed.has(new URL(v).origin); }catch(e){ return false; } };
  return ok(req.headers.get('referer'))||ok(req.headers.get('origin'));
}
async function handleApiProxy(req, env, url){
  if(req.method!=='GET') return jres({error:'method not allowed'}, 405);
  if(!proxyAllowedReferer(req, url)) return jres({error:'proxy: bad referer — this endpoint only serves the Ciago OS site'}, 403);
  const ip=clientIp(req);
  if(rateLimited(ip, 'apiproxy', 10, 60*1000)) return jres({error:'rate limited — try again in a minute'}, 429);
  const target=url.searchParams.get('url')||'';
  let pageUrl;
  try{ pageUrl=new URL(target); }catch(e){ return jres({error:'bad URL'}, 400); }
  if(pageUrl.protocol!=='http:'&&pageUrl.protocol!=='https:') return jres({error:'only http(s) allowed'}, 403);
  if(pageUrl.username||pageUrl.password) return jres({error:'credentials in URL are not allowed'}, 403);
  if(pageUrl.hostname===url.hostname) return proxyErrPage("proxy: the site's own pages load directly — no proxy needed", pageUrl, 403);
  if(isPrivateIPLiteral(pageUrl.hostname)) return proxyErrPage('proxy: private/loopback targets are not allowed', pageUrl, 403);
  if(blockedHostname(pageUrl.hostname)) return proxyErrPage('proxy: blocked host', pageUrl, 403);
  let cur=pageUrl;
  let r=null;
  for(let hop=0; hop<=5; hop++){
    const res=await resolvePublic(cur.hostname);
    if(!res.ok) return proxyErrPage('proxy: '+res.reason, pageUrl, 403);
    if(isPrivateIPLiteral(cur.hostname)) return proxyErrPage('proxy: private/loopback targets are not allowed', pageUrl, 403);
    /* Strip Cloudflare forwarding headers before the upstream fetch, so
       Cloudflare-to-Cloudflare requests do not trigger Error 1000; no
       cookies or Authorization are forwarded either. */
    const fwd=new Headers();
    req.headers.forEach((v,k)=>{
      const lk=k.toLowerCase();
      if(lk.startsWith('cf-')||lk.startsWith('x-forwarded-')||lk==='cookie'||lk==='authorization') return;
      fwd.set(k, v);
    });
    try{
      r=await fetch(cur.toString(), {method:'GET', headers:fwd, redirect:'manual', signal:AbortSignal.timeout(8000)});
    }catch(e){ return proxyErrPage('proxy: '+e.message, pageUrl, 502); }
    const st=r.status;
    if(st===301||st===302||st===303||st===307||st===308){
      const loc=r.headers.get('location');
      if(!loc||hop===5) return proxyErrPage('proxy: too many redirects', pageUrl, 502);
      try{ cur=new URL(loc, cur); }catch(e){ return proxyErrPage('proxy: bad redirect', pageUrl, 502); }
      if(cur.protocol!=='http:'&&cur.protocol!=='https:') return proxyErrPage('proxy: redirect to a non-http(s) URL', pageUrl, 403);
      if(cur.username||cur.password) return proxyErrPage('proxy: credentials in redirect URL are not allowed', pageUrl, 403);
      if(isPrivateIPLiteral(cur.hostname)) return proxyErrPage('proxy: redirect to a private/loopback target', pageUrl, 403);
      continue;
    }
    break;
  }
  if(!r) return proxyErrPage('proxy: no response', pageUrl, 502);
  if(r.status<200||r.status>599) return proxyErrPage('proxy: the site answered '+r.status+' (the site refused the request)', pageUrl, 502);
  const ct=r.headers.get('content-type')||'';
  if(!ct.toLowerCase().includes('text/html')) return proxyErrPage('proxy: only text/html is proxied (got '+ct.split(';')[0].trim()+')', pageUrl, 415);
  /* Strip the framing/CSP response headers (and any upstream cookies) —
     the page is re-served from our own origin, so it must frame. */
  const outHeaders=new Headers(r.headers);
  ['x-frame-options','content-security-policy','content-security-policy-report-only','cross-origin-opener-policy','cross-origin-embedder-policy','set-cookie'].forEach(h=>outHeaders.delete(h));
  outHeaders.set('content-type', 'text/html; charset=utf-8');
  outHeaders.set('cache-control', 'no-store');
  const escAttr=(s)=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
  const base=escAttr(cur.toString());
  const rw=new HTMLRewriter()
    .on('head', {element(el){ el.prepend('<base href="'+base+'">', {html:true}); el.prepend(PROXY_SHIM, {html:true}); }})
    .on('a', {element(el){
      const href=el.getAttribute('href');
      if(!href||href.startsWith('#')||href.startsWith('javascript:')||href.startsWith('mailto:')||href.startsWith('tel:')) return;
      try{ const abs=new URL(href, cur).toString(); if(/^https?:/.test(abs)) el.setAttribute('href', '/api/proxy?url='+encodeURIComponent(abs)); }catch(e){}
    }})
    .on('form', {element(el){
      const act=el.getAttribute('action');
      if(!act) return;
      try{ const abs=new URL(act, cur).toString(); if(/^https?:/.test(abs)) el.setAttribute('action', '/api/proxy?url='+encodeURIComponent(abs)); }catch(e){}
    }});
  const out=new Response(r.body, {status:r.status, headers:outHeaders});
  return rw.transform(out);
}

"""
    wk = wk.replace('async function handleApiOs(', route + 'async function handleApiOs(', 1)
    router = """    const url = new URL(req.url);
    if (url.pathname === "/api/proxy") {
      try { return await handleApiProxy(req, env, url); }
      catch (e) { return jres({ error: "edge error: " + (e && e.message ? e.message : "unknown") }, 500); }
    }
"""
    wk = wk.replace('    const url = new URL(req.url);\n', router, 1)
    write('scripts/kv-worker.js', wk)
    print('OK worker /api/proxy added (helpers + handler + route)')
print('DONE polish_cm6_worker')
