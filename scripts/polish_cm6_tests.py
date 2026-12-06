#!/usr/bin/env python3
"""Update tests/test.js for the CodeMirror 6 rebuild + /api/proxy rewire.
- Browser assertions: sandbox now includes allow-popups; DuckDuckGo uses
  the HTML endpoint; the proxy URL is /api/proxy.
- Repair 45 auto-proxy test: Direct mode shows the card instead.
- Deploy labels: Repair 51/52 + run 47626515665 -> Build 2 + 47629134651.
- Build 2 tests 3 + 5: replaced with CodeMirror 6 / Worker + Piston tests.
- Runtime harnesses R46r/R51/R52: pinned deploy strings -> Build 2.
Idempotent: every step SKIPs when already applied.
Run: python3 scripts/polish_cm6_tests.py
"""
import io, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def read(p):
    with io.open(os.path.join(ROOT, p), encoding='utf-8') as f:
        return f.read()

def write(p, s):
    with io.open(os.path.join(ROOT, p), 'w', encoding='utf-8') as f:
        f.write(s)

def rep(s, old, new, what, count=1):
    if new in s and old not in s:
        print('SKIP ' + what + ' (already applied)')
        return s
    assert s.count(old) >= 1, what + ': anchor missing: ' + old[:90]
    return s.replace(old, new, count)

t = read('tests/test.js')

# --- browser: sandbox now includes allow-popups ---
t = rep(t, """assert.ok(js.includes('<iframe sandbox="allow-scripts allow-forms"'), 'pages render in a sandboxed iframe (no allow-same-origin)');""",
        """assert.ok(js.includes('<iframe sandbox="allow-scripts allow-forms allow-popups"'), 'pages render in a sandboxed iframe (no allow-same-origin; popups allowed)');""", 'Step 5 sandbox')
t = rep(t, """assert.ok(js.includes("pane.innerHTML='<iframe sandbox=\\"allow-scripts allow-forms\\" src=\\"'+esc(url)+'\\"\"), 'a framable site gets the iframe only after the check');""",
        """assert.ok(js.includes("pane.innerHTML='<iframe sandbox=\\"allow-scripts allow-forms allow-popups\\" src=\\"'+esc(url)+'\\""), 'a framable site gets the iframe only after the check');""", 'Repair 40 sandbox')
t = rep(t, """assert.ok(js.includes('sandbox="allow-scripts allow-forms"'), 'the iframe keeps its sandbox');""",
        """assert.ok(js.includes('sandbox="allow-scripts allow-forms allow-popups"'), 'the iframe keeps its sandbox (scripts + forms + popups, no same-origin)');""", 'Repair 45 sandbox')
# --- browser: DuckDuckGo HTML endpoint ---
t = rep(t, """assert.ok(js.includes('https://duckduckgo.com/?q='), 'bare words search via DuckDuckGo');""",
        """assert.ok(js.includes('https://html.duckduckgo.com/html/?q='), 'bare words search via DuckDuckGo HTML');""", 'DuckDuckGo HTML endpoint')
# --- browser: proxy URL is /api/proxy ---
t = rep(t, """assert.ok(js.includes("return origin+'/api/os/proxy?url='+encodeURIComponent(url);"), 'the proxy URL builder encodes the target');""",
        """assert.ok(js.includes("return origin+'/api/proxy?url='+encodeURIComponent(url);"), 'the proxy URL builder encodes the target (/api/proxy)');""", 'proxy URL builder')
t = rep(t, """assert.ok(js.includes("if(u.pathname==='/api/os/proxy')"), 'the real URL is recovered from a proxy URL');""",
        """assert.ok(js.includes("if(u.pathname==='/api/proxy'||u.pathname==='/api/os/proxy'){"), 'the real URL is recovered from a proxy URL (both routes)');""", 'browserRealURL')
t = rep(t, """fn.indexOf("return origin+'/api/os/proxy?url='"), 'the guard runs before the proxy URL is built');""",
        """fn.indexOf("return origin+'/api/proxy?url='"), 'the guard runs before the proxy URL is built');""", 'Repair 46 guard order')
# --- Repair 42: the new route rewrites links to /api/proxy too ---
t = rep(t, """assert.ok(wk.includes('el.setAttribute("href", "/api/os/proxy?url=" + encodeURIComponent(abs));'), 'links are rewritten to stay inside the proxy');""",
        """assert.ok(wk.includes('el.setAttribute("href", "/api/os/proxy?url=" + encodeURIComponent(abs));'), 'links are rewritten to stay inside the proxy');
    assert.ok(wk.includes('function handleApiProxy(') && wk.includes("el.setAttribute('href', '/api/proxy?url='+encodeURIComponent(abs));"), 'the new /api/proxy route rewrites links to stay inside /api/proxy');""", 'new route link rewrite')
# --- Repair 45 auto-proxy test: Direct mode shows the card ---
t = rep(t, """    assert.ok(!thenFn.includes('browserBlockedHTML'), 'the blocked path never renders the preview card');""",
        """    assert.ok(thenFn.includes("if(win._brProxyMode==='direct'){ pane.innerHTML=browserBlockedHTML(url,"), 'Direct mode shows the preview card instead of auto-proxying');
    assert.ok(thenFn.indexOf("win._brProxyMode==='direct'") < thenFn.indexOf('browserNavTab(win, tab.id, browserProxyURL(url), false, true)'), 'the Direct check gates the auto-proxy');""", 'Repair 45 Direct mode')
# --- deploy labels: Repair 46r CI/CD run ---
t = rep(t, """assert.ok(js.includes('47626515665'), 'CI/CD names the real last deploy run (Repair 52)');""",
        """assert.ok(js.includes('47629134651'), 'CI/CD names the real last deploy run (Build 2)');""", 'R46r CI/CD run')
t = rep(t, """assert.ok(js.includes('https://github.com/AnujTiwari-SRE/my-portfolio/actions/runs/47626515665'), 'the run link is the real GitHub Actions run');""",
        """assert.ok(js.includes('https://github.com/AnujTiwari-SRE/my-portfolio/actions/runs/47629134651'), 'the run link is the real GitHub Actions run');""", 'R46r run link')
# --- Repair 52 describe test 4: deploy labels name Build 2 ---
t = rep(t, """  test('4. the deploy labels name Repair 51', () => {
    assert.ok(js.includes('47626515665'), 'Feeds + CI/CD name the Repair 52 deploy run');
    assert.ok(js.includes('Latest deploy — Repair 52 is live'), 'the Feeds card names Repair 51');
    assert.ok(js.includes('Last known deploy: <b>Repair 52</b>'), 'the Project Hub CI/CD tab names Repair 51');
  });""",
        """  test('4. the deploy labels name Build 2', () => {
    assert.ok(js.includes('47629134651'), 'Feeds + CI/CD name the Build 2 deploy run');
    assert.ok(js.includes('Latest deploy — Build 2 is live'), 'the Feeds card names Build 2');
    assert.ok(js.includes('Last known deploy: <b>Build 2</b>'), 'the Project Hub CI/CD tab names Build 2');
  });""", 'R52 describe deploy labels')
# --- Build 2 test 3: CodeMirror 6 editor ---
old_t3 = """  test('3. the editor renders tabs, breadcrumb, gutter, minimap, status bar, Dark+ colours', () => {
    assert.ok(js.includes('code-tabs') && js.includes('code-crumb') && js.includes('code-gutter') && js.includes('code-mm') && js.includes('code-status'), 'tabs, breadcrumb, gutter, minimap and status bar exist');
    assert.ok(js.includes('function codeHighlight('), 'the Dark+ highlighter exists');
    assert.ok(css.includes('.cd-kw{color:#569CD6}') && css.includes('.cd-str{color:#CE9178}') && css.includes('.cd-num{color:#B5CEA8}') && css.includes('.cd-com{color:#6A9955'), 'Dark+ token colours (keyword/string/number/comment)');
    assert.ok(css.includes('.cd-fn{color:#DCDCAA}') && css.includes('.cd-type{color:#4EC9B0}'), 'Dark+ function/type colours');
    assert.ok(js.includes('(\\\\/\\\\/.*$)') && js.includes('(#.*$)'), 'the highlighter captures comments as a group (cd-com), not a string');
    assert.ok(css.includes('background:#1E1E1E'), 'editor background is the Dark+ #1E1E1E');
    assert.ok(css.includes('background:#007ACC'), 'status bar uses the VS Code blue');
    assert.ok(js.includes('Spaces: 2') && js.includes('UTF-8') && js.includes('LF'), 'status bar shows real editor state (Spaces, UTF-8, LF)');
    assert.ok(js.includes('codeCursorPos'), 'line/column come from the real cursor position');
  });"""
new_t3 = """  test('3. the editor is CodeMirror 6: bundle, toolbar, minimap, status bar, Dark+ colours', () => {
    assert.ok(exists('public/vendor/codemirror-6.bundle.js'), 'the vendored CodeMirror 6 bundle exists');
    assert.ok(read('public/vendor/codemirror-6.bundle.js').includes('window.CM6'), 'the bundle exposes window.CM6');
    assert.ok(html.includes('<script src="vendor/codemirror-6.bundle.js"></script>'), 'index.html loads the bundle before js/app.js');
    assert.ok(js.includes('function openCodeEditor()') && js.includes('new CM6.EditorView('), 'the editor mounts a real CodeMirror EditorView');
    assert.ok(!js.includes('function codeHighlight(') && !js.includes('codeHiCLine'), 'the hand-rolled highlighter is gone — CodeMirror owns rendering (the cd-type glitch cannot recur)');
    assert.ok(js.includes('code-tabs') && js.includes('code-crumb') && js.includes('code-cm') && js.includes('code-status'), 'tabs, breadcrumb, editor host and status bar exist');
    assert.ok(js.includes('code-toolbar') && js.includes('data-code-tb="vim"') && js.includes('data-code-tb="mm"') && js.includes('data-code-tb="wrap"'), 'toolbar toggles for Vim, Minimap, Word Wrap');
    assert.ok(js.includes('showMinimap.compute'), 'the minimap is the @replit/codemirror-minimap facet');
    assert.ok(js.includes('CM6.searchKeymap'), 'Ctrl/Cmd+F search comes from @codemirror/search');
    assert.ok(css.includes('background:#1E1E1E'), 'editor background is the Dark+ #1E1E1E');
    assert.ok(css.includes('background:#007ACC'), 'status bar uses the VS Code blue');
    assert.ok(js.includes('Spaces: ') && js.includes('UTF-8') && js.includes('LF'), 'status bar shows real editor state (Spaces, UTF-8, LF)');
    assert.ok(js.includes('doc.lineAt(head)'), 'line/column come from the real CodeMirror cursor position');
    assert.ok(js.includes('The editor bundle did not load (vendor/codemirror-6.bundle.js)'), 'a missing bundle shows an honest error, never a fake editor');
  });"""
t = rep(t, old_t3, new_t3, 'Build 2 test 3 (CodeMirror 6)')
# --- Build 2 test 5: Worker + Piston run ---
old_t5 = """  test('5. no debugging, no extensions; Run executes JavaScript for real', () => {
    assert.ok(js.includes('No extensions in this demo editor'), 'Extensions panel is an honest empty state');
    assert.ok(js.includes('Debugging is not available in this demo editor'), 'Run and Debug offers Run only');
    assert.ok(js.includes("label:'Start Debugging',act:'debug',disabled:true"), 'the Debug menu item is disabled');
    assert.ok(js.includes('function codeRunJS(') && js.includes("new Function('console', code)"), 'JavaScript files run for real in the browser with captured console output');
    assert.ok(js.includes('TypeScript needs a compiler'), 'TypeScript files get an honest cannot-run note');
  });"""
new_t5 = """  test('5. no debugging, no extensions; Run uses a Worker for JS and Piston for TS/Go/Rust/Python', () => {
    assert.ok(js.includes('No extensions in this demo editor'), 'Extensions panel is an honest empty state');
    assert.ok(js.includes('Debugging is not available in this demo editor'), 'Run and Debug offers Run only');
    assert.ok(js.includes("label:'Start Debugging',act:'debug',disabled:true"), 'the Debug menu item is disabled');
    assert.ok(!js.includes("new Function('console', code)"), 'the in-page new Function run path is gone');
    assert.ok(js.includes('function codeRunJSSource(') && js.includes('postMessage({type:"done"'), 'JavaScript runs in an isolated Web Worker with captured console');
    assert.ok(js.includes('timed out after 5s'), 'the Worker has a 5-second kill switch for infinite loops');
    assert.ok(js.includes('function codePistonPayload(') && js.includes('https://emkc.org/api/v2/piston/execute'), 'TypeScript, Go, Rust and Python run on the Piston API');
    assert.ok(js.includes("typescript:'5.0.3'") && js.includes("go:'1.16.2'") && js.includes("python:'3.10.0'") && js.includes("rust:'1.68.2'"), 'Piston versions are pinned');
    assert.ok(js.includes('Piston is unreachable'), 'an unreachable Piston shows an honest error, never fake output');
  });"""
t = rep(t, old_t5, new_t5, 'Build 2 test 5 (Worker + Piston)')
# --- Build 2 test 7: deploy labels name Build 2 ---
t = rep(t, """  test('7. the deploy labels name Repair 52', () => {
    assert.ok(js.includes('47626515665'), 'Feeds + CI/CD name the Repair 52 deploy run');
    assert.ok(js.includes('Latest deploy — Repair 52 is live'), 'the Feeds card names Repair 52');
    assert.ok(js.includes('Last known deploy: <b>Repair 52</b>'), 'the Project Hub CI/CD tab names Repair 52');
  });""",
        """  test('7. the deploy labels name Build 2', () => {
    assert.ok(js.includes('47629134651'), 'Feeds + CI/CD name the Build 2 deploy run');
    assert.ok(js.includes('Latest deploy — Build 2 is live'), 'the Feeds card names Build 2');
    assert.ok(js.includes('Last known deploy: <b>Build 2</b>'), 'the Project Hub CI/CD tab names Build 2');
  });""", 'Build 2 test 7 (deploy labels)')
write('tests/test.js', t)
print('DONE tests/test.js')

# --- runtime harnesses: pinned deploy strings -> Build 2 ---
for path, pairs in [
    ('scripts/check_repair46r_runtime.js', [
        ("'CI/CD names the real last deploy run (Repair 52)'", "'CI/CD names the real last deploy run (Build 2)'"),
        ('47626515665', '47629134651'),
    ]),
    ('scripts/check_repair51_runtime.js', [
        ('Repair 52 / run 47626515665', 'Build 2 / run 47629134651'),
        ('Latest deploy — Repair 52 is live', 'Latest deploy — Build 2 is live'),
        ('Last known deploy: <b>Repair 52</b>', 'Last known deploy: <b>Build 2</b>'),
        ('run 47626515665', 'run 47629134651'),
        ('actions/runs/47626515665', 'actions/runs/47629134651'),
    ]),
    ('scripts/check_repair52_runtime.js', [
        ('the deploy labels name Repair 52', 'the deploy labels name Build 2'),
        ('Latest deploy — Repair 52 is live', 'Latest deploy — Build 2 is live'),
        ('Last known deploy: <b>Repair 52</b>', 'Last known deploy: <b>Build 2</b>'),
        ('47626515665', '47629134651'),
    ]),
]:
    s = read(path)
    for old, new in pairs:
        if old in s:
            s = s.replace(old, new)
    write(path, s)
    print('OK ' + path + ' deploy strings -> Build 2')
# Step 6b (route-registration fix): the worker registers /api/proxy in the
# fetch handler before the /api/os/ branch (the first registration landed
# inside handleWall, which only serves /api/os/wall, so the route was dead).
rep(t, """    assert.ok(wk.includes('function proxyErrPage(reason, realUrl, status)'), 'the error page helper is reused (HTML, not JSON)');
  });
});""", """    assert.ok(wk.includes('function proxyErrPage(reason, realUrl, status)'), 'the error page helper is reused (HTML, not JSON)');
  });
  test('the worker registers /api/proxy in the fetch handler before the /api/os/ branch', () => {
    const fetchFn = wk.slice(wk.indexOf('async fetch(req, env, ctx) {'));
    const route = fetchFn.indexOf('if (url.pathname === "/api/proxy") {');
    const osBranch = fetchFn.indexOf('if (url.pathname.startsWith("/api/os/")) {');
    assert.ok(route !== -1 && osBranch !== -1, 'both the /api/proxy route and the /api/os/ branch exist in the fetch handler');
    assert.ok(route < osBranch, 'the /api/proxy route runs before the /api/os/ branch');
    assert.ok(fetchFn.indexOf('return await handleApiProxy(req, env, url);') !== -1, 'the route calls handleApiProxy');
    const wallFn = wk.slice(wk.indexOf('async function handleWall'), wk.indexOf('async function handleProxy'));
    assert.ok(!wallFn.includes('handleApiProxy'), 'handleWall does not route /api/proxy (it only serves /api/os/wall)');
  });
});""", 'R46 route-registration test')
write('tests/test.js', t)
print('DONE polish_cm6_tests')
