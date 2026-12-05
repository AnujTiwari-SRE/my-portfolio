#!/usr/bin/env python3
"""Repair 45, part 2: Worker proxy — three fixes in scripts/kv-worker.js.
(a) An upstream status outside 200-599 (LinkedIn answers 999, a bot block)
    must NOT crash new Response (Cloudflare throws for statuses outside
    200-599) — it returns a clean 502 instead. A 4xx/5xx status inside
    200-599 with text/html still serves the site's own error page.
(b) When the proxy cannot serve a page (the 502 cases, the 415 non-HTML
    case, the 403 SSRF/redirect cases), it returns a small readable HTML
    error page with the reason and an "Open Externally" link — not raw JSON
    — so the auto-proxied iframe shows a readable message.
(c) The proxy injects a storage/cookie shim <script> as the FIRST child of
    <head> (prepended after the base tag, so prepend puts it first). A
    proxied page renders in a sandboxed iframe with an opaque origin (no
    allow-same-origin), so touching localStorage / sessionStorage throws a
    SecurityError and can break the site's JS init — GitHub's React/Turbo
    bundles touch all three (verified: 15 localStorage, 18 sessionStorage,
    8 document.cookie refs across its JS). The shim shadows them with
    in-memory stores, so page JS never throws. No persistence.
SSRF guards, rate limit, 5-hop redirect limit, 8s timeout, text/html-only,
base-tag injection and link rewriting are unchanged. No allow-same-origin
is added to the iframe sandbox.
"""
P_WK = '/home/hatch/workspace/ciago-os-portfolio/scripts/kv-worker.js'
wk = open(P_WK, encoding='utf-8').read()
orig = wk

# ---- 1. PROXY_SHIM + proxyErrPage, defined just before handleProxy ----
anchor = "async function handleProxy(req, env, url) {"
assert anchor in wk, 'handleProxy anchor not found'
new_defs = """/* Repair 45: storage/cookie shim for proxied pages. A proxied page renders in a
   sandboxed iframe with an opaque origin (no allow-same-origin), so touching
   localStorage / sessionStorage throws a SecurityError and can break the
   site's JS init (GitHub's React/Turbo bundles touch all three). This tiny
   inline script runs FIRST in <head> and shadows them with in-memory stores,
   so page JS never throws. No persistence, no data leaves the tab. */
const PROXY_SHIM = `<script>(function(){try{function ms(){var s={};return{getItem:function(k){k=String(k);return Object.prototype.hasOwnProperty.call(s,k)?s[k]:null;},setItem:function(k,v){s[String(k)]=String(v);},removeItem:function(k){delete s[String(k)];},clear:function(){for(var k in s){delete s[k];}},key:function(i){var a=Object.keys(s);return i>=0&&i<a.length?a[i]:null;},get length(){return Object.keys(s).length;}};}var _ls=ms(),_ss=ms();try{Object.defineProperty(window,'localStorage',{value:_ls,configurable:true,writable:true});}catch(e){try{window.localStorage=_ls;}catch(e2){}}try{Object.defineProperty(window,'sessionStorage',{value:_ss,configurable:true,writable:true});}catch(e){try{window.sessionStorage=_ss;}catch(e2){}}var _cj={};try{Object.defineProperty(document,'cookie',{configurable:true,get:function(){var a=[];for(var k in _cj){a.push(k+'='+_cj[k]);}return a.join('; ');},set:function(v){try{var f=String(v).split(';')[0];var i=f.indexOf('=');if(i>0){var n=f.slice(0,i).trim();var val=f.slice(i+1).trim();if(val){_cj[n]=val;}else{delete _cj[n];}}}catch(e){}}});}catch(e){}}catch(e){}})();</script>`;

/* Repair 45: readable HTML error page for proxy failures. When the proxy cannot
   serve a page, the client auto-proxies and the iframe shows this page — a
   readable message with an "Open Externally" link — instead of raw JSON. */
function proxyErrPage(reason, realUrl, status) {
  const escH = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const body = '<!doctype html><html><head><meta charset="utf-8"><title>Ciago Proxy — page unavailable</title><style>body{font-family:system-ui,sans-serif;background:#17181f;color:#e8e8ea;margin:0;padding:48px 20px;text-align:center}h1{font-size:18px;margin:0 0 12px}p{color:#9a9aa3;font-size:14px;line-height:1.5}a{color:#22d3ee}</style></head><body><h1>This page could not be loaded through the Ciago Proxy</h1><p>' + escH(reason) + '</p><p><a href="' + escH(realUrl) + '" target="_blank" rel="noopener">Open Externally</a></p></body></html>';
  return new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

"""
wk = wk.replace(anchor, new_defs + anchor, 1)

# ---- 2. Error returns inside handleProxy become the HTML error page ----
subs = [
  ('if (!res.ok) return jres({ error: "proxy: " + res.reason }, 403);',
   'if (!res.ok) return proxyErrPage("proxy: " + res.reason, pageUrl, 403);'),
  ('} catch (e) { return jres({ error: "proxy: " + e.message }, 502); }',
   '} catch (e) { return proxyErrPage("proxy: " + e.message, pageUrl, 502); }'),
  ('if (!loc || hop === 5) return jres({ error: "proxy: too many redirects" }, 502);',
   'if (!loc || hop === 5) return proxyErrPage("proxy: too many redirects", pageUrl, 502);'),
  ('} catch (e) { return jres({ error: "proxy: bad redirect" }, 502); }',
   '} catch (e) { return proxyErrPage("proxy: bad redirect", pageUrl, 502); }'),
  ('if (cur.protocol !== "http:" && cur.protocol !== "https:") return jres({ error: "proxy: redirect to a non-http(s) URL" }, 403);',
   'if (cur.protocol !== "http:" && cur.protocol !== "https:") return proxyErrPage("proxy: redirect to a non-http(s) URL", pageUrl, 403);'),
  ('if (cur.username || cur.password) return jres({ error: "proxy: credentials in redirect URL are not allowed" }, 403);',
   'if (cur.username || cur.password) return proxyErrPage("proxy: credentials in redirect URL are not allowed", pageUrl, 403);'),
  ('if (!r) return jres({ error: "proxy: no response" }, 502);',
   'if (!r) return proxyErrPage("proxy: no response", pageUrl, 502);'),
  ('if (!ct.toLowerCase().includes("text/html")) return jres({ error: "proxy: only text/html is proxied (got " + ct.split(";")[0].trim() + ")" }, 415);',
   'if (!ct.toLowerCase().includes("text/html")) return proxyErrPage("proxy: only text/html is proxied (got " + ct.split(";")[0].trim() + ")", pageUrl, 415);'),
]
for old, new in subs:
    assert old in wk, 'handleProxy error anchor not found: ' + old[:60]
    wk = wk.replace(old, new, 1)

# ---- 3. Status-range guard: a status outside 200-599 (LinkedIn 999) must not
# reach new Response — it throws in Cloudflare Workers. Clean 502 instead. ----
old = '  if (!r) return proxyErrPage("proxy: no response", pageUrl, 502);\n  const ct = r.headers.get("content-type") || "";'
new = """  if (!r) return proxyErrPage("proxy: no response", pageUrl, 502);
  /* Repair 45: an upstream status outside 200-599 (LinkedIn answers 999, a bot
     block) cannot be passed to new Response — Cloudflare throws. Treat it as
     a clean 502 with a clear message, not a 500 crash. A 4xx/5xx status
     inside 200-599 with text/html still serves the site's own error page
     (status preserved) via the Response below. */
  if (r.status < 200 || r.status > 599) return proxyErrPage("proxy: the site answered " + r.status + " (the site refused the request)", pageUrl, 502);
  const ct = r.headers.get("content-type") || "";"""
assert old in wk, 'status-guard anchor not found'
wk = wk.replace(old, new, 1)

# ---- 4. Head handler: prepend the shim AFTER the base tag, so prepend puts
# the shim FIRST in <head> (it must run before the site's own scripts). ----
old = """.on("head", { element(el) { el.prepend('<base href="' + base + '">', { html: true }); } })"""
new = """.on("head", { element(el) { el.prepend('<base href="' + base + '">', { html: true }); /* Repair 45: the shim goes in after the base tag, so prepend puts it FIRST in <head> — it must run before the site's own scripts. */ el.prepend(PROXY_SHIM, { html: true }); } })"""
assert old in wk, 'head handler anchor not found'
wk = wk.replace(old, new, 1)

assert wk != orig, 'no change made'
open(P_WK, 'w', encoding='utf-8').write(wk)
print('Repair 45 part 2 (worker proxy) applied to scripts/kv-worker.js')
