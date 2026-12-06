#!/usr/bin/env python3
"""Iteration 12: fix tests/test.js for the new kv-worker.js behaviour + bump the
deploy labels to "Browser fix 11 / run 47682139944" (the PREVIOUS deploy's run,
per the standing convention: the name is the new build, the run is the last
deploy that actually landed — Build 3, run 47682139944).

1. Label bumps (global replace) in js/app.js, tests/test.js, and the 5
   harnesses that pin the labels.
2. The 8 failing assertions (resolvePublicCached, &_pt= on script srcs,
   4-arg handleProxySubresource, 3-arg rewriteJsImports, plog: log storage,
   meta-referrer remove+inject).
3. New iteration-12 tests 14-19 in the "Browser proxy scripts" describe.

Each anchored replacement asserts count==1. Labels are global replaces with
a count report. Run: python3 scripts/polish_browser_fix12_tests.py
"""
import sys

ROOT = '/home/hatch/workspace/ciago-os-portfolio/'

def load(p):
    with open(ROOT + p) as f:
        return f.read()

def save(p, s):
    with open(ROOT + p, 'w') as f:
        f.write(s)

def rep(s, old, new, note):
    n = s.count(old)
    assert n == 1, f'{note}: expected 1 occurrence, got {n}: {old[:90]!r}'
    return s.replace(old, new)

def greplace(s, old, new, note):
    n = s.count(old)
    assert n >= 1, f'{note}: expected >=1 occurrence, got 0: {old!r}'
    print(f'  {note}: {n} x {old!r} -> {new!r}')
    return s.replace(old, new)

# ---------- 1. deploy-label bumps ----------
print('Label bumps:')
app = load('js/app.js')
app = greplace(app, 'Build 3 NVIDIA Chat', 'Browser fix 11', 'js/app.js name')
assert app.count('Build 3 NVIDIA Chat') == 0
n = app.count('47679826742')
assert n == 5, f'js/app.js run occurrences: expected 5, got {n}'
app = app.replace('47679826742', '47682139944')
print('  js/app.js run: 5 x 47679826742 -> 47682139944')
save('js/app.js', app)

t = load('tests/test.js')
t = greplace(t, 'Build 3 NVIDIA Chat', 'Browser fix 11', 'tests/test.js name')
t = greplace(t, '47679826742', '47682139944', 'tests/test.js run')
save('tests/test.js', t)

for h in ['scripts/check_browser_proxy_mode_runtime.js',
          'scripts/check_build2_runtime.js',
          'scripts/check_repair46r_runtime.js',
          'scripts/check_repair51_runtime.js',
          'scripts/check_repair52_runtime.js']:
    s = load(h)
    s = greplace(s, 'Build 3 NVIDIA Chat', 'Browser fix 11', h + ' name')
    s = greplace(s, '47679826742', '47682139944', h + ' run')
    save(h, s)

# ---------- 2. the 8 failing assertions ----------
t = load('tests/test.js')

# (a) Repair 42 — old /api/os/proxy loop now uses resolvePublicCached.
t = rep(t,
  "    assert.ok(wk.includes('const res = await resolvePublic(cur.hostname);'), 'every hop is validated with resolvePublic (SSRF guard, incl. redirects)');",
  "    assert.ok(wk.includes('const res = await resolvePublicCached(cur.hostname);'), 'every hop is validated with the cached/deduped resolvePublic (SSRF guard, incl. redirects)');\n    assert.ok(wk.includes('async function resolvePublicCached(host)') && wk.includes('const p=resolvePublic(host).then'), 'the cached lookup still calls resolvePublic (the SSRF guard) on a cache miss');",
  'repair42 resolvePublicCached')
# (b) Repair 45 — same line, different message.
t = rep(t,
  "    assert.ok(wk.includes('const res = await resolvePublic(cur.hostname);'), 'every hop is still validated with resolvePublic (SSRF guard)');",
  "    assert.ok(wk.includes('const res = await resolvePublicCached(cur.hostname);'), 'every hop is still validated with the cached/deduped resolvePublic (SSRF guard)');",
  'repair45 resolvePublicCached')

# (c) test 1 — script src now carries &_pt=.
t = rep(t,
  """    assert.ok(wk.includes("el.setAttribute('src', url.origin+'/api/proxy?url='+encodeURIComponent(abs))"), 'script src is rewritten to /api/proxy');""",
  """    assert.ok(wk.includes("el.setAttribute('src', url.origin+'/api/proxy?url='+encodeURIComponent(abs)+(pt?'&_pt='+pt:''))"), 'script src is rewritten to /api/proxy (signed with &_pt=)');""",
  'test1 script src _pt')
# (d) test 13 — script srcs absolute + &_pt=, and rewriteJsImports return + &_pt=.
t = rep(t,
  """    assert.ok(wk.includes("el.setAttribute('src', url.origin+'/api/proxy?url='+encodeURIComponent(abs));"), 'script srcs are rewritten to absolute proxy URLs');""",
  """    assert.ok(wk.includes("el.setAttribute('src', url.origin+'/api/proxy?url='+encodeURIComponent(abs)+(pt?'&_pt='+pt:''));"), 'script srcs are rewritten to absolute proxy URLs (signed with &_pt=)');""",
  'test13 script srcs _pt')
t = rep(t,
  """    assert.ok(wk.includes("return '/api/proxy?url='+encodeURIComponent(abs);"), 'rewriteJsImports stays relative — module specifiers resolve against the referring module URL, not <base>');""",
  """    assert.ok(wk.includes("return '/api/proxy?url='+encodeURIComponent(abs)+(pt?'&_pt='+pt:'');"), 'rewriteJsImports stays relative — module specifiers resolve against the referring module URL, not <base> (signed with &_pt= when a token is passed)');""",
  'test13 rewriteJsImports return _pt')

# (e) test 7 — handleProxySubresource now takes ctx; the Referer gate also
#     accepts /api/os/proxy (generalized subresource handler, iteration 12).
t = rep(t,
  "    assert.ok(wk.includes('function handleProxySubresource(req, env, url)'), 'handleProxySubresource exists');",
  "    assert.ok(wk.includes('function handleProxySubresource(req, env, url, ctx)'), 'handleProxySubresource exists (ctx threaded for server-side logging)');",
  'test7 handleProxySubresource sig')
t = rep(t,
  "    assert.ok(wk.includes('const proxied = await handleProxySubresource(req, env, url);'), 'the fetch handler tries the subresource proxy on a KV miss');",
  "    assert.ok(wk.includes('const proxied = await handleProxySubresource(req, env, url, ctx);'), 'the fetch handler tries the subresource proxy on a KV miss (ctx threaded)');",
  'test7 handleProxySubresource call')
t = rep(t,
  """    assert.ok(wk.includes("if(refUrl.pathname!=='/api/proxy') return null;"), 'only a Referer that is our own proxy URL is proxied');""",
  """    assert.ok(wk.includes("if(refUrl.pathname!=='/api/proxy'&&refUrl.pathname!=='/api/os/proxy') return null;"), 'a Referer that is our own proxy URL is proxied — /api/proxy or /api/os/proxy (generalized, iteration 12)');""",
  'test7 referer gate generalized')

# (f) test 8 — rewriteJsImports now takes pt; the call site passes it.
t = rep(t,
  "    assert.ok(wk.includes('function rewriteJsImports(js, baseUrl)'), 'rewriteJsImports exists');",
  "    assert.ok(wk.includes('function rewriteJsImports(js, baseUrl, pt)'), 'rewriteJsImports exists (pt token param)');",
  'test8 rewriteJsImports sig')
t = rep(t,
  "    assert.ok(wk.includes('const rewritten=rewriteJsImports(jsText, cur);'), 'proxied JavaScript is rewritten against the upstream module URL before serving');",
  "    assert.ok(wk.includes('const rewritten=rewriteJsImports(jsText, cur, pt);'), 'proxied JavaScript is rewritten against the upstream module URL before serving (signed with the origin token)');",
  'test8 rewriteJsImports call')

# (g) test 9 — the log is now one atomic plog: key per write, batched POST,
#     latest 50, 1h TTL. (The proxyAllowedReferer-count, POST/GET, proxyLogRes
#     and ACAO assertions in the same test are unchanged — verified they still
#     hold against the new handleProxyLog.)
t = rep(t,
  """    assert.ok(wk.includes("const PROXY_LOG_KEY = 'os:proxy-errors:v1'"), 'the log lives in KV key os:proxy-errors:v1');
    assert.ok(wk.includes('const PROXY_LOG_MAX = 20'), 'the log is capped at 20 entries');
    assert.ok(wk.includes('arr.slice(arr.length - PROXY_LOG_MAX)'), 'old entries are dropped once the cap is hit (newest last)');
    assert.ok(wk.includes("body.m.slice(0, 500)"), 'the posted message is capped at 500 chars');""",
  """    assert.ok(wk.includes("const PROXY_LOG_PREFIX = 'plog:'"), 'the log lives under the plog: prefix (one atomic key per write — the old single-key read-modify-write lost entries under a burst)');
    assert.ok(wk.includes('const PROXY_LOG_MAX = 50'), 'the log returns the latest 50 entries');
    assert.ok(wk.includes('arr.slice(-PROXY_LOG_MAX)'), 'old entries are dropped once the cap is hit (newest last)');
    assert.ok(wk.includes("en.m.slice(0, 500)"), 'the posted message is capped at 500 chars');
    assert.ok(wk.includes("const key='plog:'+Date.now()+':'"), 'each write gets a unique timestamp:uuid key (no read-modify-write race)');
    assert.ok(wk.includes('{expirationTtl:3600}'), 'each plog: key expires after 1h');
    assert.ok(wk.includes('Array.isArray(body && body.entries)'), 'a batched POST {entries:[...]} is accepted (one POST per page load)');
    assert.ok(wk.includes("url.searchParams.get('clear') === '1'"), 'GET ?clear=1 wipes the prefix');
    assert.ok(wk.includes('function plogWrite(env, entry)'), 'plogWrite writes one atomic plog: key per entry');""",
  'test9 plog storage')

# (h) test 10 — a <meta name="referrer"> is now REMOVED and the policy meta is
#     injected by the head handler (rewriting it in place was not enough: the
#     injected meta must be the only referrer meta in the document).
t = rep(t,
  """    assert.ok(wk.includes("if((el.getAttribute('name')||'').toLowerCase()==='referrer') el.setAttribute('content','no-referrer-when-downgrade');"), 'a <meta name="referrer"> in the page is forced to the same policy (it would otherwise override the header)');""",
  """    assert.ok(wk.includes("el.prepend('<meta name=\\"referrer\\" content=\\"no-referrer-when-downgrade\\">', {html:true});"), 'the head handler injects a <meta name="referrer"> with the policy we want');
    assert.ok(wk.includes("!=='no-referrer-when-downgrade') el.remove();"), 'an existing <meta name="referrer"> is removed (it would otherwise override the header) unless it already says no-referrer-when-downgrade');""",
  'test10 meta referrer remove+inject')

# ---------- 3. new iteration-12 tests 14-19 ----------
NEW_TESTS = r'''
  test('14. iteration 12: the proxy log is one atomic KV key per write (plog:) and the shim batches its beacons', () => {
    assert.ok(wk.includes("const PROXY_LOG_PREFIX = 'plog:'"), 'the log prefix is plog:');
    assert.ok(wk.includes('function plogWrite(env, entry)'), 'plogWrite exists');
    assert.ok(wk.includes("const key='plog:'+Date.now()+':'"), 'each write gets a unique timestamp:uuid key (no read-modify-write race)');
    assert.ok(wk.includes('{expirationTtl:3600}'), 'each plog: key expires after 1h');
    assert.ok(wk.includes('const PROXY_LOG_MAX = 50'), 'GET returns the latest 50');
    assert.ok(wk.includes('Array.isArray(body && body.entries)'), 'a batched POST {entries:[...]} is accepted (one POST per page load)');
    assert.ok(wk.includes("url.searchParams.get('clear') === '1'"), 'GET ?clear=1 wipes the prefix');
    const shim = wk.slice(wk.indexOf('const PROXY_SHIM'), wk.indexOf('`;', wk.indexOf('const PROXY_SHIM')));
    assert.ok(shim.includes('var _bq=[],_bt=null,_bmax=null;'), 'the shim queues beacons instead of sending one POST each');
    assert.ok(shim.includes('_bmax=setTimeout(function(){_bmax=null;if(_bt){clearTimeout(_bt);_bt=null;}_flush();},2000);'), 'the flush has a 2000ms max wait');
    assert.ok(shim.includes('_bt=setTimeout(function(){_bt=null;if(_bmax){clearTimeout(_bmax);_bmax=null;}_flush();},500);'), 'the flush debounces 500ms');
    assert.ok(shim.includes("window.addEventListener('pagehide'"), 'the queue flushes on pagehide');
    assert.ok(shim.includes('JSON.stringify({entries:_e})'), 'the flush sends {"entries":[...]} in one POST');
    assert.ok(shim.includes('}else{_flush();}'), 'the flush is synchronous when setTimeout is unavailable (node vm harness)');
    assert.ok(shim.includes('String(ev.error.stack).slice(0,300)'), 'JS ErrorEvents capture the stack (first 300 chars)');
  });
  test('15. iteration 12: the rate limit is isolate-local memory (not KV), stays 240/min for scripts, and classifies by extension too', () => {
    assert.ok(wk.includes('function rateLimited(ip, route, max, windowMs)'), 'rateLimited exists');
    assert.ok(wk.includes('const rec = MEM.rl[k]'), 'the rate limit is isolate-local memory (MEM.rl), not KV — 24 parallel chunk requests do not serialize on one KV key');
    assert.ok(wk.includes('isScriptFetch?240:10'), 'scripts keep 240/min, documents keep 10/min (iteration 11 raised it; iteration 12 does not lower it)');
    assert.ok(wk.includes('function isProxyScriptTarget(req, pageUrl)'), 'isProxyScriptTarget exists');
    assert.ok(wk.includes("if(dest==='script') return true;"), 'Sec-Fetch-Dest: script is a script fetch');
    assert.ok(wk.includes("return p.endsWith('.js')||p.endsWith('.mjs')||p.endsWith('.css');"), 'a .js/.mjs/.css target is a script/asset fetch even without Sec-Fetch-Dest');
    assert.ok(wk.includes('const isScriptFetch=isProxyScriptTarget(req, pageUrl);'), 'the proxy classifies with isProxyScriptTarget');
  });
  test('16. iteration 12: resolvePublic DoH lookups are cached (60s) and deduped in-flight', () => {
    assert.ok(wk.includes('async function resolvePublicCached(host)'), 'resolvePublicCached exists');
    assert.ok(wk.includes('if(hit && now-hit.t<60000) return hit.v;'), 'a hit younger than 60s is returned from the cache');
    assert.ok(wk.includes('DOH_CACHE.inflight.get(key)'), 'concurrent lookups for the same host share one in-flight promise');
    assert.ok(wk.includes('const p=resolvePublic(host).then'), 'the underlying lookup still calls resolvePublic (the SSRF guard)');
    assert.ok(wk.includes('if(v&&v.ok) DOH_CACHE.cache.set(key,{t:Date.now(),v});'), 'only successful lookups are cached (a failure is retried next time)');
    assert.ok(wk.includes('const res=await resolvePublicCached(cur.hostname);'), 'the proxy uses the cached/deduped lookup on every hop');
  });
  test('17. iteration 12: rewritten subresource URLs carry a signed short-lived &_pt token, and the gate accepts it', () => {
    assert.ok(wk.includes('async function proxyToken(env, origin)'), 'proxyToken mints a token');
    assert.ok(wk.includes('async function proxyTokenValid(env, reqUrl)'), 'proxyTokenValid validates a token');
    assert.ok(wk.includes('const exp=Math.floor(Date.now()/1000)+600;'), 'the token lives 10 minutes');
    assert.ok(wk.includes("const key=(env&&env.PROXY_TOKEN_KEY)||PROXY_TOKEN_FALLBACK_KEY;"), 'the HMAC key is env.PROXY_TOKEN_KEY (a Worker secret) with a documented fallback constant');
    assert.ok(wk.includes('async function proxyGateOk(req, env, url)'), 'proxyGateOk exists');
    assert.ok(wk.includes('return proxyTokenValid(env, url);'), 'the gate accepts a valid _pt token as well as a matching Referer/Origin');
    assert.ok(wk.includes("if(!(await proxyGateOk(req, env, url))) return perr(403, 'referer-gate'"), 'the proxy is gated by proxyGateOk');
    assert.ok(wk.includes("if(!Number.isFinite(exp)||exp<=Math.floor(Date.now()/1000)) return false;"), 'an expired token is rejected');
    assert.ok(wk.includes('return diff===0;'), 'the HMAC is compared in constant time');
  });
  test('18. iteration 12: PROXY_SHIM wraps history.pushState/replaceState so TanStack Router createBrowserHistory() cannot throw in the opaque-origin iframe', () => {
    const shim = wk.slice(wk.indexOf('const PROXY_SHIM'), wk.indexOf('`;', wk.indexOf('const PROXY_SHIM')));
    assert.ok(shim.includes("history.pushState=function(){try{return _hp.apply(history,arguments);}catch(e){}};"), 'pushState is wrapped in try/catch (a SecurityError becomes a silent no-op)');
    assert.ok(shim.includes("history.replaceState=function(){try{return _hr.apply(history,arguments);}catch(e){}};"), 'replaceState is wrapped the same way');
  });
  test('19. iteration 12: the subresource handler is generalized and the $tsr manifest asset strings are rewritten to absolute signed proxy URLs; every non-200 proxy response is logged server-side', () => {
    assert.ok(wk.includes("if(refUrl.pathname!=='/api/proxy'&&refUrl.pathname!=='/api/os/proxy') return null;"), 'a Referer that is our own proxy URL is proxied — /api/proxy or /api/os/proxy');
    assert.ok(wk.includes(".on('script[class=\"$tsr\"]'"), 'the $tsr manifest script is rewritten');
    assert.ok(wk.includes("url.origin+'/api/proxy?url='+encodeURIComponent(cur.origin+'/assets/'+name)"), 'a $tsr "/assets/<chunk>.js" string becomes an absolute signed proxy URL');
    assert.ok(wk.includes('function logProxyErr(env, ctx, status, reason, req, targetUrl)'), 'logProxyErr exists');
    assert.ok(wk.includes("tag:'proxy-err'"), 'server-side proxy errors are tagged proxy-err');
    assert.ok(wk.includes("const perr=(status, reason, res)=>{ logProxyErr(env, ctx, status, reason, req, target); return res; };"), 'every error return in handleApiProxy logs server-side with its reason');
    assert.ok(wk.includes("perr(403, 'referer-gate'"), 'a referer-gate 403 is logged as referer-gate');
    assert.ok(wk.includes("perr(429, 'rate-limit'"), 'a rate-limit 429 is logged as rate-limit');
    assert.ok(wk.includes("(e&&e.name==='TimeoutError')?'timeout':'upstream'"), 'a fetch throw is logged as timeout or upstream');
  });
'''

ANCHOR = """    assert.ok(!shim.includes('location.origin'), 'the shim never reads location.origin — it is the string "null" in the opaque-origin sandboxed iframe, so origin + path would rebuild a relative URL and the beacon would again be lost against <base>');
  });
});"""
t = rep(t, ANCHOR, ANCHOR[:-4] + NEW_TESTS + '});', 'insert iteration-12 tests 14-19')
save('tests/test.js', t)
print('tests/test.js patched: 8 assertion fixes + tests 14-19 added')
print('DONE')
