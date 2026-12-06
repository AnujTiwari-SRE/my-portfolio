#!/usr/bin/env python3
"""Iteration 12 — patch scripts/check_proxy_scripts_runtime.js.

Updates the harness for the iteration-12 worker changes:
  * mock HTMLRewriter: meta remove() + script[class="$tsr"] text handler
  * GH_HTML gains a $tsr manifest script
  * logEnv mock gains list() + delete() for the plog: prefix
  * script/modulepreload/Pages assertions expect the signed &_pt= token
  * the log cap test goes 20 -> 50 (latest 50, atomic plog: keys)
  * beacon-body assertions read .entries[0].m (batched body)
  * new iteration-12 test section (batched POST, _pt token, DoH dedupe,
    extension classification, history shim, server-side proxy-err log,
    generalized subresource, $tsr rewrite, clear)
Run: python3 scripts/polish_proxy_harness12.py
Each anchor is asserted to occur exactly once; the file is only written
at the end, so a failed assertion leaves it untouched.
"""
P = 'scripts/check_proxy_scripts_runtime.js'
s = open(P).read()

def rep(old, new, n=1):
    global s
    c = s.count(old)
    assert c == n, 'anchor count %d (want %d) for: %r' % (c, n, old[:100])
    s = s.replace(old, new)
    print('ok:', old[:72].replace('\n', ' '))

# ---------- mock HTMLRewriter: meta remove() ----------
rep(r'''        let content = 'content' in a ? a['content'] : null;
        const el = {
          getAttribute: (k) => { const lk = String(k).toLowerCase(); if (lk === 'content') return content; return lk in a ? a[lk] : null; },
          setAttribute: (k, v) => { if (String(k).toLowerCase() === 'content') content = v; },
        };
        mH.element(el);
        return content === null ? m : '<meta' + attrs.replace(/content="[^"]*"/i, 'content="' + content + '"') + '>';''',
r'''        let content = 'content' in a ? a['content'] : null;
        let removed = false;
        const el = {
          getAttribute: (k) => { const lk = String(k).toLowerCase(); if (lk === 'content') return content; return lk in a ? a[lk] : null; },
          setAttribute: (k, v) => { if (String(k).toLowerCase() === 'content') content = v; },
          remove: () => { removed = true; },
        };
        mH.element(el);
        if (removed) return '';
        return content === null ? m : '<meta' + attrs.replace(/content="[^"]*"/i, 'content="' + content + '"') + '>';''')

# ---------- mock HTMLRewriter: script[class="$tsr"] text handler ----------
rep(r'''    return new Response(html, { status: res.status, headers: res.headers });
  }
}''',
r'''    /* Iteration 12: the $tsr manifest is an inline script whose TEXT the
       worker rewrites (root-relative "/assets/*.js" -> absolute signed
       proxy URLs). The mock delivers the whole text node as one chunk
       (lastInTextNode true), matching the worker's buffer-and-rewrite. */
    const tsrH = this.handlers['script[class="$tsr"]'];
    if (tsrH && tsrH.text) {
      html = html.replace(/<script class="\$tsr">([\s\S]*?)<\/script>/gi, (m, content) => {
        let out = content;
        const t = {
          text: content,
          lastInTextNode: true,
          replace: (newContent) => { out = String(newContent); },
        };
        tsrH.text(t);
        return '<script class="$tsr">' + out + '</script>';
      });
    }
    return new Response(html, { status: res.status, headers: res.headers });
  }
}''')

# ---------- GH_HTML: add a $tsr manifest script ----------
rep(r"""  + '<script src="/assets/classic.js"></script>'
""",
r"""  + '<script src="/assets/classic.js"></script>'
  + '<script class="$tsr">(self.$R=self.$R||{})["tsr"]=[];self.$_TSR={};$_TSR.router=($R=>$R[0]={manifest:$R[1]={routes:$R[2]={__root__:$R[3]={preloads:$R[4]=["/assets/index-B_uKpE9F.js","/assets/useStore-DAs5vFz2.js"]}}}}});</script>'
""")

# ---------- logEnv mock: list() + delete() for the plog: prefix ----------
rep(r'''  const logEnv = { ASSETS: { get: async (k) => (kvStore.has(k) ? kvStore.get(k) : null), put: async (k, v) => { kvStore.set(k, v); } } };''',
r'''  const logEnv = { ASSETS: { get: async (k) => (kvStore.has(k) ? kvStore.get(k) : null), put: async (k, v) => { kvStore.set(k, v); }, list: async (opts) => { const prefix = (opts && opts.prefix) || ''; const keys = [...kvStore.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })); return { keys, list_complete: true }; }, delete: async (k) => { kvStore.delete(k); } } };''')

# ---------- script / modulepreload / Pages assertions expect the signed token ----------
rep(r'''  ok(body.indexOf('src="https://ciago-os.anuj-7af.workers.dev/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Findex-B_uKpE9F.js"') !== -1, 'the module entry script src is rewritten to an ABSOLUTE worker-origin proxy URL');''',
r'''  ok(body.indexOf('src="https://ciago-os.anuj-7af.workers.dev/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Findex-B_uKpE9F.js&_pt=') !== -1, 'the module entry script src is rewritten to an ABSOLUTE worker-origin proxy URL (iteration 12: signed with &_pt=)');''')
rep(r'''  ok(body.indexOf('src="https://ciago-os.anuj-7af.workers.dev/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Fclassic.js"') !== -1, 'a classic script src is rewritten to an ABSOLUTE proxy URL too');''',
r'''  ok(body.indexOf('src="https://ciago-os.anuj-7af.workers.dev/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Fclassic.js&_pt=') !== -1, 'a classic script src is rewritten to an ABSOLUTE proxy URL too (signed with &_pt=)');''')
rep(r'''  ok(body.indexOf('href="https://ciago-os.anuj-7af.workers.dev/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Fchunk-1.js"') !== -1, 'a modulepreload link is rewritten to an ABSOLUTE proxy URL');''',
r'''  ok(body.indexOf('href="https://ciago-os.anuj-7af.workers.dev/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Fchunk-1.js&_pt=') !== -1, 'a modulepreload link is rewritten to an ABSOLUTE proxy URL (signed with &_pt=)');''')
rep(r'''  ok(pagesBody.indexOf('src="https://anujtiwari-sre.github.io/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Findex-B_uKpE9F.js"') !== -1, 'on the Pages origin the entry script src is absolute with the Pages origin (no hardcoded worker origin)');''',
r'''  ok(pagesBody.indexOf('src="https://anujtiwari-sre.github.io/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Findex-B_uKpE9F.js&_pt=') !== -1, 'on the Pages origin the entry script src is absolute with the Pages origin (no hardcoded worker origin, signed with &_pt=)');''')
rep(r'''  ok(pagesBody.indexOf('href="https://anujtiwari-sre.github.io/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Fchunk-1.js"') !== -1, 'on the Pages origin the modulepreload link is absolute with the Pages origin too');''',
r'''  ok(pagesBody.indexOf('href="https://anujtiwari-sre.github.io/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Fchunk-1.js&_pt=') !== -1, 'on the Pages origin the modulepreload link is absolute with the Pages origin too (signed with &_pt=)');''')

# ---------- log cap test: 20 -> 50 (atomic plog: keys) ----------
rep(r'''  /* (b) the array caps at 20, newest last */
  for (let i = 2; i <= 22; i++) {
    await handleProxyLog(mkLogReq('POST', JSON.stringify({ m: 'err ' + i }), null), logEnv, mkLogUrl());
  }
  r = await handleProxyLog(mkLogReq('GET', null, OWN), logEnv, mkLogUrl());
  logArr = await r.json();
  ok(logArr.length === 20, 'after 22 posts the log holds 20 entries');
  ok(logArr[0].m === 'err 3' && logArr[19].m === 'err 22', 'the oldest entries are dropped (newest last: err 3 .. err 22)');''',
r'''  /* (b) iteration 12: each write is its own plog: key, so nothing is
     lost to a concurrent read-modify-write; GET returns the latest 50 */
  for (let i = 2; i <= 55; i++) {
    await handleProxyLog(mkLogReq('POST', JSON.stringify({ m: 'err ' + i }), null), logEnv, mkLogUrl());
  }
  r = await handleProxyLog(mkLogReq('GET', null, OWN), logEnv, mkLogUrl());
  logArr = await r.json();
  ok(logArr.length === 50, 'after 55 posts the log holds the latest 50 entries');
  ok(logArr[0].m === 'err 6' && logArr[49].m === 'err 55', 'the oldest entries are dropped (newest last: err 6 .. err 55)');
  ok(logArr.every((e) => typeof e.t === 'string' && typeof e.seq === 'number'), 'every entry carries an ISO timestamp and a sequence number (same-millisecond ordering)');
  ok([...kvStore.keys()].every((k) => k.startsWith('plog:')), 'every stored entry lives under its own plog: key (no single shared array key)');''')

# ---------- beacon-body assertions read the batched body ----------
rep(r'''  ok(JSON.parse(hb.fetchCalls[0].init.body).m.indexOf('shim-loaded: https://ciagotech.com/') !== -1, 'the fallback body carries the same shim-loaded message');''',
r'''  ok(JSON.parse(hb.fetchCalls[0].init.body).entries[0].m.indexOf('shim-loaded: https://ciagotech.com/') !== -1, 'the fallback body carries the same shim-loaded message (batched: entries[0].m)');''')
rep(r'''  ok(hb.fetchCalls.length === 1 && JSON.parse(hb.fetchCalls[0].init.body).m.indexOf('shim-loaded: ') !== -1, 'when sendBeacon returns false the heartbeat also falls back to fetch (the mock records the failed sendBeacon attempt, so only the fallback delivery is asserted)');''',
r'''  ok(hb.fetchCalls.length === 1 && JSON.parse(hb.fetchCalls[0].init.body).entries[0].m.indexOf('shim-loaded: ') !== -1, 'when sendBeacon returns false the heartbeat also falls back to fetch (the mock records the failed sendBeacon attempt, so only the fallback delivery is asserted)');''')


# ---------- new iteration-12 test section (before section 2) ----------
NEW_TESTS = r'''
  /* ================= iteration 12: batched log, _pt token, DoH dedupe,
     extension classification, history shim, server-side proxy-err log,
     generalized subresource, $tsr rewrite ================= */
  /* (a) batched POST {entries:[...]} stores every entry; a single {m}
     still works (old clients / direct posts). Uses its own KV so the
     earlier 55-entry log is untouched. */
  const kvStore12 = new Map();
  const logEnv12 = { ASSETS: { get: async (k) => (kvStore12.has(k) ? kvStore12.get(k) : null), put: async (k, v) => { kvStore12.set(k, v); }, list: async (opts) => { const prefix = (opts && opts.prefix) || ''; const keys = [...kvStore12.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })); return { keys, list_complete: true }; }, delete: async (k) => { kvStore12.delete(k); } } };
  const nowIso = () => new Date().toISOString();
  r = await handleProxyLog(mkLogReq('POST', JSON.stringify({ entries: [{ t: nowIso(), m: 'batch one' }, { t: nowIso(), m: 'batch two' }, { t: nowIso(), m: 'batch three' }] }), null), logEnv12, mkLogUrl());
  ok(r.status === 200 && (await r.json()).stored === 3, 'a batched POST {entries:[...]} stores all 3 entries and reports stored:3');
  r = await handleProxyLog(mkLogReq('GET', null, OWN), logEnv12, mkLogUrl());
  let log12 = await r.json();
  ok(log12.length === 3 && log12[0].m === 'batch one' && log12[2].m === 'batch three', 'the batched entries are readable via GET, in order');
  r = await handleProxyLog(mkLogReq('POST', JSON.stringify({ m: 'single still works' }), null), logEnv12, mkLogUrl());
  ok(r.status === 200 && (await r.json()).stored === 1, 'a single {m} POST still stores (backward compatible)');
  /* (b) GET ?clear=1 deletes the whole prefix */
  r = await handleProxyLog(mkLogReq('GET', null, OWN), logEnv12, new URL('https://ciago-os.anuj-7af.workers.dev/api/os/proxy-log?clear=1'));
  ok(r.status === 200 && (await r.json()).cleared === true, 'GET ?clear=1 reports cleared:true');
  r = await handleProxyLog(mkLogReq('GET', null, OWN), logEnv12, mkLogUrl());
  ok((await r.json()).length === 0, 'the log is empty after clear');
  /* (c) the _pt token: mint, validate, gate */
  const pt = await proxyToken({}, 'https://example.com');
  ok(typeof pt === 'string' && pt.split('.').length === 2 && pt.split('.')[0].length > 0, 'proxyToken mints an exp.hmac token for the origin');
  const ptUrl = (target, token) => 'https://ciago-os.anuj-7af.workers.dev/api/proxy?url=' + encodeURIComponent(target) + (token ? '&_pt=' + encodeURIComponent(token) : '');
  const mkPtReq = (target, token) => ({ method: 'GET', headers: new Headers(), url: ptUrl(target, token) });
  ok(await proxyTokenValid({}, new URL(ptUrl('https://example.com/', pt))), 'a minted token validates for its own origin');
  ok(!(await proxyTokenValid({}, new URL(ptUrl('https://example.com/', pt + 'x')))), 'a tampered token does not validate');
  ok(!(await proxyTokenValid({}, new URL(ptUrl('https://other.example/', pt)))), 'a token minted for one origin does not validate for another origin');
  const expiredPt = (Math.floor(Date.now() / 1000) - 10) + '.' + pt.split('.')[1];
  ok(!(await proxyTokenValid({}, new URL(ptUrl('https://example.com/', expiredPt)))), 'an expired token does not validate');
  r = await handleApiProxy(mkPtReq('https://example.com/', pt), {}, new URL(ptUrl('https://example.com/', pt)));
  ok(r.status === 200, 'a request with a valid _pt and NO Referer passes the gate (200)');
  r = await handleApiProxy(mkPtReq('https://example.com/', '1.deadbeef'), {}, new URL(ptUrl('https://example.com/', '1.deadbeef')));
  ok(r.status === 403, 'a request with a bad _pt and no Referer is refused with 403');
  /* (d) DoH dedupe + cache: 5 concurrent calls to the same host perform
     1 underlying resolvePublic; a 6th sequential call is a cache hit. */
  const origResolvePublic = resolvePublic;
  let dohCalls = 0;
  resolvePublic = async (host) => { dohCalls++; await new Promise((res) => setTimeout(res, 20)); return origResolvePublic(host); };
  globalThis.__ciago_doh.cache.clear();
  globalThis.__ciago_doh.inflight.clear();
  const burstReqs = ['https://example.com/', 'https://example.com/assets/chunk-1.js', 'https://example.com/assets/classic.js', 'https://example.com/assets/useStore-DAs5vFz2.js', 'https://example.com/assets/about-D-Tq3Hqx.js'].map((t) => handleApiProxy(mkReq(t, OWN, { 'sec-fetch-dest': 'script' }), {}, mkUrl(t)));
  const burstRes = await Promise.all(burstReqs);
  ok(burstRes.every((x) => x.status === 200), '5 concurrent proxy calls to the same host all return 200');
  ok(dohCalls === 1, 'the 5 concurrent calls performed exactly 1 underlying resolvePublic (in-flight dedupe)');
  await handleApiProxy(mkReq('https://example.com/assets/nested-D123.js', OWN, { 'sec-fetch-dest': 'script' }), {}, mkUrl('https://example.com/assets/nested-D123.js'));
  ok(dohCalls === 1, 'a 6th sequential call is a cache hit (still 1 underlying resolvePublic)');
  resolvePublic = origResolvePublic;
  /* (e) extension classification: a .js/.css URL with NO Sec-Fetch-Dest
     still uses the script bucket; a document URL keeps the document bucket. */
  rateCalls.length = 0;
  await handleApiProxy(mkReq('https://example.com/assets/chunk-1.js', OWN), {}, mkUrl('https://example.com/assets/chunk-1.js'));
  ok(rateCalls.length === 1 && rateCalls[0].route === 'apiproxy-js' && rateCalls[0].max === 240, 'a .js URL with NO Sec-Fetch-Dest still uses the apiproxy-js bucket (extension classification)');
  rateCalls.length = 0;
  await handleApiProxy(mkReq('https://example.com/assets/styles.css', OWN), {}, mkUrl('https://example.com/assets/styles.css'));
  ok(rateCalls.length === 1 && rateCalls[0].route === 'apiproxy-js' && rateCalls[0].max === 240, 'a .css URL with no Sec-Fetch-Dest uses the apiproxy-js bucket too');
  rateCalls.length = 0;
  await handleApiProxy(mkReq('https://example.com/', OWN), {}, mkUrl('https://example.com/'));
  ok(rateCalls.length === 1 && rateCalls[0].route === 'apiproxy' && rateCalls[0].max === 10, 'a document URL (no extension, no header) keeps the apiproxy bucket at 10/min');
  /* (f) the $tsr manifest is rewritten to absolute signed proxy URLs */
  r = await handleApiProxy(mkReq('https://example.com/', OWN), {}, mkUrl('https://example.com/'));
  const tsrBody = await r.text();
  ok(tsrBody.indexOf('"/assets/index-B_uKpE9F.js"') === -1, 'the $tsr manifest asset string "/assets/index-B_uKpE9F.js" is rewritten (not left raw)');
  ok(tsrBody.indexOf('/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2Findex-B_uKpE9F.js&_pt=') !== -1, 'the $tsr manifest asset is rewritten to an absolute signed proxy URL');
  ok(tsrBody.indexOf('/api/proxy?url=https%3A%2F%2Fexample.com%2Fassets%2FuseStore-DAs5vFz2.js&_pt=') !== -1, 'the $tsr manifest second asset is rewritten too');
  ok(tsrBody.indexOf('href="/assets/styles.css"') !== -1, 'the stylesheet link is still NOT rewritten (only .js manifest assets are)');
  /* (g) the history shim: served + functional (a throwing pushState is swallowed) */
  ok(tsrBody.indexOf('history.pushState=function') !== -1 && tsrBody.indexOf('history.replaceState=function') !== -1, 'the served shim wraps history.pushState/replaceState (TanStack createBrowserHistory no-throw)');
  const histBeacons = [];
  const histSandbox = {
    window: { addEventListener() {}, location: { href: 'https://ciago-os.anuj-7af.workers.dev/api/proxy?url=https%3A%2F%2Fexample.com%2F' } },
    document: { readyState: 'loading' },
    navigator: { sendBeacon(url, b) { histBeacons.push({ url, body: String(b) }); return true; } },
    console: { error() {}, warn() {}, log() {}, info() {}, debug() {} },
    history: { pushState() { throw new Error('SecurityError'); }, replaceState() { throw new Error('SecurityError'); } },
  };
  vm.createContext(histSandbox);
  let histThrew = false;
  try { vm.runInContext(shimJs, histSandbox); } catch (e) { histThrew = true; }
  ok(!histThrew, 'the shim does not throw when history.pushState throws (opaque origin)');
  ok(histBeacons.length >= 1 && histBeacons[0].body.indexOf('shim-loaded: ') !== -1, 'the shim still beacons shim-loaded after wrapping a throwing history');
  let pushThrew = false;
  try { histSandbox.history.pushState({}, '', '/x'); } catch (e) { pushThrew = true; }
  ok(!pushThrew, 'the wrapped history.pushState swallows the SecurityError (no-throw)');
  /* (h) server-side proxy-err logging: a Referer-gate 403 writes a plog:
     entry with tag proxy-err and reason referer-gate. */
  const errBefore = [...kvStore12.keys()].filter((k) => k.startsWith('plog:')).length;
  r = await handleApiProxy(mkReq('https://example.com/', null), logEnv12, mkUrl('https://example.com/'));
  ok(r.status === 403, 'a request with no Referer and no token is refused with 403');
  await new Promise((res) => setTimeout(res, 5));
  const errKeys = [...kvStore12.keys()].filter((k) => k.startsWith('plog:'));
  ok(errKeys.length === errBefore + 1, 'the 403 wrote exactly one plog: entry');
  let errEntry = null;
  for (const k of errKeys) { const v = JSON.parse(kvStore12.get(k)); if (v && v.tag === 'proxy-err') errEntry = v; }
  ok(errEntry && errEntry.reason === 'referer-gate' && errEntry.status === 403 && typeof errEntry.url === 'string', 'the logged entry has tag proxy-err, reason referer-gate, status 403 and the target URL');
  /* (i) generalized subresource: an /api/os/proxy Referer proxies too,
     and an /assets/* path resolves against the upstream origin. */
  const OS_REF = 'https://ciago-os.anuj-7af.workers.dev/api/os/proxy?url=' + encodeURIComponent('https://example.com/assets/index-B_uKpE9F.js');
  r = await handleProxySubresource(mkSubReq('/assets/routes-DsahHUTw.js', OS_REF, { 'sec-fetch-dest': 'script' }), {}, mkSubUrl('/assets/routes-DsahHUTw.js'));
  ok(r !== null && r.status === 200 && (await r.text()).indexOf('routes') !== -1, 'a manifest chunk with an /api/os/proxy Referer is proxied too (generalized subresource handler)');
  ok(proxyRefererUpstream(mkSubReq('/assets/x.js', OS_REF, {}), mkSubUrl('/assets/x.js')) !== null, 'proxyRefererUpstream accepts an /api/os/proxy Referer');

'''
rep('/* ================= (2) the browser external-profile helpers ================= */',
    NEW_TESTS + '/* ================= (2) the browser external-profile helpers ================= */')


open(P, 'w').write(s)
print('patched', P, '(%d bytes)' % len(s))