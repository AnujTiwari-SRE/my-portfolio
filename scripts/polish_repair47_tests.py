#!/usr/bin/env python3
"""Repair 47, part 8: tests.
- Updates the old assertions the Repair 47 changes deliberately break:
  the liquid edge bump (Repair 34/37/41) -> the 8px sliver, the Project Hub
  icon (code -> hub, gradient #0E7490 -> #8B5CF6), the browser auto-proxy
  history replace (the 3-arg calls -> the 4-arg replace form), the
  linux-perf-doctor GitLab link + shopping-app live-only link, the third
  1199px breakpoint (the Repair 47 browser rail), and the Project Hub
  terminal (the 'Local demo' note is gone, the terminal is live).
- Adds a describe('Repair 47 - ...') block asserting all eight items.
Coverage is updated to the new intended state, never deleted.
"""
P_T = '/home/hatch/workspace/ciago-os-portfolio/tests/test.js'
t = open(P_T, encoding='utf-8').read()
orig = t

def rep(old, new, msg):
    global t
    assert t.count(old) == 1, 'anchor not unique/found: ' + msg + ' (count=' + str(t.count(old)) + ')'
    t = t.replace(old, new, 1)

def rep_all(old, new, n, msg):
    global t
    assert t.count(old) == n, 'anchor count wrong: ' + msg + ' (expected ' + str(n) + ', got ' + str(t.count(old)) + ')'
    t = t.replace(old, new)

def rep_line(needle, new_line, msg):
    """Replace the whole line that contains needle (needle must be unique)."""
    global t
    lines = t.split('\n')
    idxs = [i for i, ln in enumerate(lines) if needle in ln]
    assert len(idxs) == 1, 'line needle not unique/found: ' + msg + ' (lines=' + str(idxs) + ')'
    lines[idxs[0]] = new_line
    t = '\n'.join(lines)

def rep_block(start_needle, end_needle, new_text, msg):
    """Replace the span from the start of the line containing start_needle to
    the start of the line containing end_needle."""
    global t
    i0 = t.index(start_needle)
    i0 = t.rfind('\n', 0, i0) + 1
    i1 = t.index(end_needle, i0)
    i1 = t.rfind('\n', 0, i1) + 1
    assert i0 < i1, 'bad block span: ' + msg
    t = t[:i0] + new_text + t[i1:]

# ============ 1. projects.json: linux-perf-doctor (GitLab) + shopping-app (live only) ============
rep(
    """    { slug: 'linux-perf-doctor', githubUrl: 'https://github.com/AnujTiwari-Student/linux-perf-doctor' },""",
    """    { slug: 'linux-perf-doctor', githubUrl: 'https://gitlab.com/ciago-technologies-group/linux-perf-doctor' },""",
    'linux-perf-doctor GitLab link')
rep(
    """    { slug: 'shopping-app', githubUrl: 'https://github.com/AnujTiwari-Student/Shopping-App' },""",
    """    { slug: 'shopping-app', liveUrl: 'https://shopify-shopping-app-react.netlify.app/', githubUrl: null },""",
    'shopping-app live-only link')
rep(
    """    // campus-meet is private, so it links to the live site, not GitHub.
    assert.equal(bySlug['campus-meet'].githubUrl, null);
    assert.equal(bySlug['campus-meet'].liveUrl, 'https://campusmeet.mycloud.works');""",
    """    // campus-meet is private, so it links to the live site, not GitHub.
    assert.equal(bySlug['campus-meet'].githubUrl, null);
    assert.equal(bySlug['campus-meet'].liveUrl, 'https://campusmeet.mycloud.works');
    // shopping-app is live-only (user, 2026-12-05): no repo link.
    assert.equal(bySlug['shopping-app'].githubUrl, null);
    assert.equal(bySlug['shopping-app'].liveUrl, 'https://shopify-shopping-app-react.netlify.app/');""",
    'shopping-app explicit assertions')
rep(
    """    // Every public project must have a GitHub or GitLab URL.
    for (const p of projects) {
      if (p.visibility === 'public') {
        assert.ok(
          typeof p.githubUrl === 'string' && (p.githubUrl.startsWith('https://github.com/') || p.githubUrl.startsWith('https://gitlab.com/')),
          `${p.slug}: public project needs a github.com or gitlab.com URL`,
        );
      }
    }""",
    """    // Every public project must have a GitHub/GitLab URL or a live URL
    // (shopping-app is live-only, so a live URL alone is enough).
    for (const p of projects) {
      if (p.visibility === 'public') {
        assert.ok(
          (typeof p.githubUrl === 'string' && (p.githubUrl.startsWith('https://github.com/') || p.githubUrl.startsWith('https://gitlab.com/'))) || typeof p.liveUrl === 'string',
          `${p.slug}: public project needs a github.com/gitlab.com URL or a live URL`,
        );
      }
    }""",
    'public project link rule')

# ============ 2. the third 1199px breakpoint (the Repair 47 browser rail) ============
rep(
    """    // breakpoints left are the island's and Repair 46 revised's (Project Hub /
    // DB Studio responsive layout), and no 1199px rule touches the taskbar.""",
    """    // breakpoints left are the island's, Repair 46 revised's (Project Hub /
    // DB Studio responsive layout) and Repair 47's (the browser icon rail),
    // and no 1199px rule touches the taskbar.""",
    '1199 comment')
rep(
    """    assert.equal(m1199.length - 1, 2, 'exactly two 1199px breakpoints remain (island + Repair 46 revised)');""",
    """    assert.equal(m1199.length - 1, 3, 'exactly three 1199px breakpoints remain (island + Repair 46 revised + Repair 47 browser rail)');""",
    '1199 count')
rep(
    """    assert.ok(m1199[2].includes('.db-side{display:none}'), 'the second 1199px breakpoint is the Repair 46 revised responsive layout');""",
    """    assert.ok(m1199[2].includes('.db-side{display:none}'), 'the second 1199px breakpoint is the Repair 46 revised responsive layout');
    assert.ok(m1199[3].includes('.br-side{width:56px}'), 'the third 1199px breakpoint is the Repair 47 browser icon rail');""",
    '1199 third breakpoint')

# ============ 3. the dock sliver (Repair 34/37/41 -> Repair 47) ============
# the three identical hit-area lines (Repair 7b, Repair 8, Repair 9)
rep_all(
    """    assert.ok(css.includes('#sd-edge-hit{position:fixed;left:0;top:0;width:46px;height:260px'), 'the bump hit area is a 46x260 grab target on the left edge (Repair 34)');""",
    """    assert.ok(css.includes('#sd-edge-hit{position:fixed;left:0;top:50%;width:24px'), 'the sliver hit area is a 24px-wide full-height strip on the left edge (Repair 47)');""",
    3, 'hit-area lines x3')
# Repair 7b: the sliver rule + the label-only line
rep_line(
    "the bump sits on the left edge of the screen, full height (Repair 34)",
    """    assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:50%;width:8px'), 'the sliver sits on the left edge of the screen, full height (Repair 47)');""",
    '7b sliver rule')
rep_line(
    "a real bump element (not a pseudo-element) marks the hidden dock (Repair 34: liquid edge bump)",
    """    assert.ok(html.includes('id="sd-edge"') && html.includes('id="sd-edge-hit"') && css.includes('#sd-edge{'), 'a real sliver element (not a pseudo-element) marks the hidden dock (Repair 47: 8px sliver)');""",
    'Repair 13 label')
# Repair 7b: the bump svg message
rep_line(
    "the bump svg and its hit area exist in the markup (Repair 34)",
    """    assert.ok(html.includes('id="sd-edge"') && html.includes('id="sd-edge-hit"'), 'the sliver and its hit area exist in the markup (Repair 47)');""",
    '7b markup message')
# Repair 8: the opener is a div, not an svg; no glow
rep_line(
    "the opener is one svg drawing the bump fill + gradient line + chevron, not a text character (Repair 34)",
    """    assert.ok(html.includes('<div id="sd-edge"'), 'the opener is an 8px sliver div, not a text character (Repair 47)');""",
    'Repair 8 opener is a div')
rep_line(
    "the bump glows in the Ciago accent cyan, not copper (Repair 34)",
    """    assert.ok(!css.includes('filter:drop-shadow(0 0 8px rgba(34,211,238,.3))'), 'the sliver has no glow (Repair 47) — the accent cyan is only the gradient and the focus ring');""",
    'Repair 8 no glow')
# Repair 9: the gradient line + chevron are gone
rep_line(
    "the opener is a liquid edge bump with a translucent fill and a cyan->violet gradient line (Repair 34)",
    """    assert.ok(css.includes('background:linear-gradient(180deg,#22d3ee,#8b5cf6)') && !html.includes('id="sdEdgeGrad"') && !html.includes('id="sd-edge-fill"') && !html.includes('id="sd-edge-line"'), 'the opener is an 8px sliver in our cyan->violet gradient, no svg bump (Repair 47)');""",
    'Repair 9 gradient sliver')
rep_line(
    "the bump has a chevron (>) in our cyan, no circles (Repair 34)",
    """    assert.ok(!html.includes('id="sd-edge-cv"'), 'the sliver has no chevron and no grip line (Repair 47)');""",
    'Repair 9 no chevron')
rep_line(
    "the chevron is a single chevron in our cyan #22d3ee (Repair 34)",
    """    assert.ok(!html.includes('sd-grip') && !css.includes('sd-grip') && !js.includes('sd-grip'), 'no grip element anywhere (Repair 47)');""",
    'Repair 9 no grip')
# Repair 11: the search focus ring stays, the bump glow is gone
rep_line(
    "the search focus ring and the bump glow use the accent cyan (Repair 34)",
    """    assert.ok(css.includes('rgba(34,211,238,.65)') && !css.includes('filter:drop-shadow(0 0 8px rgba(34,211,238,.3))'), 'the search focus ring uses the accent cyan; the sliver has no glow (Repair 47)');""",
    'Repair 11 focus ring only')
# Repair 13 (the dock opener is refactored): the three sliver lines
rep_line(
    "the opener is the full-height edge svg with a 46x260 hit area (Repair 34)",
    """      assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:50%;width:8px') && css.includes('#sd-edge-hit{position:fixed;left:0;top:50%;width:24px'), 'the opener is the 8px sliver with a 24px hit area (Repair 47)');""",
    'Repair 13 opener line')
rep_line(
    "the bump is translucent with a cyan glow, pointer-events none (Repair 34)",
    """      assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:50%;width:8px;height:calc(100vh - 32px'), 'the sliver is an 8px gradient strip, pointer-events none (Repair 47)');""",
    'Repair 13 sliver rule')
rep_line(
    "the bump gradient is our cyan->violet and the fill is our dark glass (Repair 34)",
    """      assert.ok(css.includes('background:linear-gradient(180deg,#22d3ee,#8b5cf6)'), 'the sliver gradient is our cyan->violet (Repair 47)');""",
    'Repair 13 gradient line')
# Repair 34 describe: retitle + rewrite the three bump tests as sliver tests
rep(
    """  // ------------------------------------------------ Repair round 34 (2026-12-04)
  describe('Repair round 34: liquid edge bump opener (from the user\\'s Sidebar Dock demo, in our colours)', ()=>{""",
    """  // ------------------------------------------------ Repair round 34 (2026-12-04) — the liquid
  // edge bump was REPLACED by the 8px sliver in Repair 47 (2026-12-05).
  describe('Repair round 34 + Repair 47: the dock opener (liquid bump replaced by the 8px sliver)', ()=>{""",
    'Repair 34 describe title')
rep_block(
    "test('the bump markup is the demo",
    "test('the pin button lives in the panel header",
    """    test('the sliver markup is a plain div, in our gradient (Repair 47)', ()=>{
      assert.ok(html.includes('<div id="sd-edge" aria-hidden="true"></div>'), 'the opener is a div, not an svg');
      assert.ok(!html.includes('<svg id="sd-edge"') && !html.includes('id="sdEdgeGrad"') && !html.includes('id="sd-edge-fill"') && !html.includes('id="sd-edge-line"') && !html.includes('id="sd-edge-cv"'), 'no svg bump, no gradient def, no fill/line/chevron elements');
      assert.ok(!html.includes('rgba(12,9,26') && !html.includes('#00e5ff') && !html.includes('#b46bff'), 'none of the demo\\'s colours appear anywhere in the markup');
      assert.ok(!html.includes('linear-gradient(180deg,#1a0b3a'), 'the demo\\'s purple-pink page background is not copied');
      assert.ok(html.includes('<div id="sd-edge-hit" role="button" tabindex="0" aria-label="Open dock"></div>'), 'the invisible hit area exists and is a button');
    });
    test('the sliver styles hide it when the dock is open (Repair 47)', ()=>{
      assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:50%;width:8px;height:calc(100vh - 32px'), 'the sliver is fixed on the left edge, 8px wide, full height');
      assert.ok(css.includes('background:linear-gradient(180deg,#22d3ee,#8b5cf6)'), 'the sliver gradient is our cyan #22d3ee -> violet #8b5cf6');
      assert.ok(!css.includes('filter:drop-shadow(0 0 8px rgba(34,211,238,.3))'), 'the sliver has no glow');
      assert.ok(css.includes('#side-dock.open ~ #sd-edge{opacity:0}'), 'the sliver fades out when the dock is open');
      assert.ok(css.includes('#sd-edge-hit{position:fixed;left:0;top:50%;width:24px'), 'the hit area is a 24px-wide full-height strip');
      assert.ok(css.includes('#side-dock.open ~ #sd-edge-hit{pointer-events:none}'), 'the hit area disables when the dock is open');
      assert.ok(!css.includes('#side-dock-handle') && !css.includes('sd-breathe') && !css.includes('sd-nudge'), 'the old handle rules and its breathe/nudge keyframes are gone');
    });
    test('the sliver has no spring physics and no drag — hover/click opens the dock (Repair 47)', ()=>{
      assert.ok(!js.includes('const EDGE_REST=32, EDGE_HOVER=44, EDGE_ARM=55;'), 'the spring constants are gone');
      assert.ok(!js.includes('function edgeDraw()') && !js.includes('function edgeTick(t)') && !js.includes('function edgeKick()') && !js.includes('edgeDrag'), 'no draw/tick/kick/drag — no animation loop, no per-frame work');
      assert.ok(js.includes('function edgeHide(v){ if(edgeEl) edgeEl.style.opacity='), 'edgeHide sets the sliver opacity directly');
      assert.ok(js.includes('function edgeOverlapSync(){'), 'the overlap sync is kept (Repair 41 behaviour)');
      assert.ok(js.includes('const bx1=8, by0=16, by1=innerHeight-16;'), 'the overlap strip is the sliver geometry: x 0-8, y 16..innerHeight-16');
      assert.ok(js.includes('edgeDockOpen=open; edgeSync();'), 'dockSetOpen hides/shows the sliver from every open/close path (via edgeSync, which also hides it on overlap — Repair 41)');
      assert.ok(js.includes("edgeHit.addEventListener('pointerenter',()=>{ dockOpenNow(); });"), 'hover on the sliver still opens the dock');
      assert.ok(js.includes("edgeHit.addEventListener('click',()=>{ dockOpenNow(); });"), 'a click on the sliver opens the dock too');
      assert.ok(!js.includes("edgeHit.addEventListener('pointerdown'") && !js.includes("edgeHit.addEventListener('pointermove'"), 'no drag handlers on the hit area');
      assert.ok(js.includes('edgeOverlapSync();'), 'the sliver is synced once at startup');
    });
""",
    'Repair 34 bump tests -> sliver tests')
# Repair 37 Part C: the opener test -> the sliver
rep_block(
    "test('Part C: the opener is the NEW demo curve",
    "test('Part C: on coarse pointers",
    """  test('Part C: the opener is the 8px sliver (Repair 47 replaces the NEW demo curve)', ()=>{
    assert.ok(!js.includes('const EDGE_REST=32, EDGE_HOVER=44, EDGE_ARM=55;'), 'the spring constants are gone');
    assert.ok(!js.includes('H=150+d*.9') && !js.includes('N=44') && !js.includes('Math.cos(Math.PI*w)'), 'no cosine polyline, no skew, no drag clamp');
    assert.ok(!js.includes('edgeCyt') && !js.includes('edgeCy') && !js.includes('edgeHov'), 'no pointer-Y tracking state');
    assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:50%;width:8px;height:calc(100vh - 32px'), 'the sliver is 8px wide, full height, in our gradient');
    assert.ok(css.includes('background:linear-gradient(180deg,#22d3ee,#8b5cf6)'), 'our colours, not the demo purple-pink palette');
    assert.ok(!html.includes('rgba(12,9,26') && !html.includes('#00e5ff') && !html.includes('#b46bff'), 'no demo colours in the markup');
    assert.ok(!css.includes('filter:drop-shadow(0 0 8px rgba(34,211,238,.3))'), 'no glow on the sliver');
  });
""",
    'Part C opener -> sliver')
# Part C coarse pointers: the hover line + the bump wording
rep_line(
    "hover on the bump still opens the dock",
    """    assert.ok(js.includes("edgeHit.addEventListener('pointerenter',()=>{ dockOpenNow(); });"), 'hover on the sliver still opens the dock');""",
    'Part C coarse hover')
rep_line(
    "a tap outside the dock (and outside the bump) closes it",
    """    assert.ok(js.includes("document.addEventListener('pointerdown',e=>{ if(!sd.classList.contains('open')) return; if(sd.contains(e.target)||(edgeHit&&edgeHit.contains(e.target))) return; if(!dockBusy()) dockSetOpen(false); });"), 'a tap outside the dock (and outside the sliver) closes it');""",
    'Part C coarse tap message')
rep_line(
    "the bump still hides when the dock is open",
    """    assert.ok(css.includes('#side-dock.open ~ #sd-edge{opacity:0}'), 'the sliver still hides when the dock is open');""",
    'Part C coarse hide message')
# Repair 41 resize handler
rep(
    """    assert.ok(js.includes("addEventListener('resize',()=>{ edgeCyt=edgeMid(); edgeKick(); edgeOverlapSync(); });"), 'viewport resize re-checks');""",
    """    assert.ok(js.includes("addEventListener('resize',()=>{ edgeOverlapSync(); });"), 'viewport resize re-checks');""",
    'Repair 41 resize handler')

# ============ 4. Step 5 icons: projecthub hub glyph + the browser logo icon ============
rep(
    """    assert.ok(js.includes("browser:'search',dbstudio:'chart',projecthub:'code',pdfviewer:'doc'"), 'the four apps use existing icon glyphs (search/chart/code/doc)');""",
    """    assert.ok(js.includes("browser:'search',dbstudio:'chart',projecthub:'hub',pdfviewer:'doc'"), 'the four apps use existing icon glyphs (search/chart/hub/doc) — the hub is a custom inline SVG, not the generic code glyph');
    assert.ok(js.includes("browser:'icons/ciago-os-logo.png'"), 'the browser icon is the Ciago logo, the same asset as the OS launcher');""",
    'Step 5 icons')

# ============ 5. the browser auto-proxy history replace (3-arg -> 4-arg) ============
rep_all(
    "browserNavTab(win, tab.id, browserProxyURL(url))",
    "browserNavTab(win, tab.id, browserProxyURL(url), false, true)",
    4, 'auto-proxy replace form')
rep_all(
    "browserNav(win, browserProxyURL(t.url))",
    "browserNav(win, browserProxyURL(t.url), false, true)",
    2, 'proxy button replace form')

# ============ 6. Repair 46: the hub gradient/glyph + the live terminal ============
rep(
    """    assert.ok(js.includes("projecthub:['#22D3EE','#0E7490']"), 'the hub keeps the CoveStack cyan gradient');""",
    """    assert.ok(js.includes("projecthub:['#22D3EE','#8B5CF6']"), 'the hub uses the Ciago gradient (cyan -> violet), not the old CoveStack cyan');""",
    'hub gradient')
rep(
    """    assert.ok(js.includes("projecthub:'code'"), 'the hub reuses the existing code glyph');""",
    """    assert.ok(js.includes("projecthub:'hub'"), 'the hub uses the custom hub glyph');
    assert.ok(js.includes("'hub':'<svg"), 'the hub glyph is a custom inline SVG (central node + spokes)');""",
    'hub glyph')
rep(
    """    assert.ok(js.includes('Local demo — builds run in your Terminal, not here.'), 'Run/Build/Debug append the honest note, never a fake result');""",
    """    assert.ok(!js.includes('Local demo — builds run in your Terminal, not here.'), 'the dead Local demo note is gone — Run/Build/Debug do real work now');
    assert.ok(js.includes('class="ph-term-in"') && js.includes('phExec('), 'the Integrated Build Terminal is a live input wired to runCmd');""",
    'live terminal, no Local demo note')
rep(
    """    assert.ok(js.includes('— no public repo link'), 'projects without a repo show —, never an invented link');""",
    """    assert.ok(!js.includes('— no public repo link'), 'the no-repo note is gone — projects without a repo show only the Live link (no Repo button, no note)');""",
    'no-repo note gone')

# ============ 7. the Repair 47 describe block (appended at the end) ============
t += """
describe('Repair 47 — Project Hub terminal, DB Studio sidebar + graph, browser redesign, 8px dock sliver', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const html = read('index.html');
  const projects = readJson('data/projects.json');
  const bySlug = Object.fromEntries(projects.map((p) => [p.slug, p]));

  test('1. the Project Hub terminal is live: an input wired to runCmd, Run/Build/Debug do real work', () => {
    assert.ok(js.includes('function phExec(cmd)'), 'phExec runs a command through runCmd');
    assert.ok(js.includes('runCmd(phTermOut, raw)'), 'the integrated terminal uses the same runner as the Terminal app');
    assert.ok(js.includes('class="ph-term-in"'), 'there is a live input line in the terminal card');
    assert.ok(js.includes('phTermPrompt()'), 'the prompt shows the project folder (anuj@ciago-os ~/projects/<slug> $)');
    assert.ok(js.includes('function phRunAction(p, action)'), 'Run/Build/Debug go through one real action');
    assert.ok(js.includes("dbOpenUrlInBrowser(p.liveUrl)"), 'Run opens the live URL in the Ciago Browser when the project has one');
    assert.ok(js.includes("phExec('cd '+phProjectDir(p)"), 'Run/Build cd to the real project folder and show its real state');
    assert.ok(js.includes('function phBuildTool(p)'), 'Build names the real build tool for the project stack');
    assert.ok(js.includes('run it in your local terminal'), 'Build is honest about what the demo terminal cannot do');
    assert.ok(js.includes('openTerminal()'), 'Debug opens the real Terminal app at the project folder');
    assert.ok(!js.includes('Local demo — builds run in your Terminal, not here.'), 'the dead note is gone');
    assert.ok(!js.includes('anuj@ciago-os ~/projects/'), 'no dead prompt text remains');
  });

  test('2. linux-perf-doctor links to GitLab, and the Projects app labels it GitLab', () => {
    assert.equal(bySlug['linux-perf-doctor'].githubUrl, 'https://gitlab.com/ciago-technologies-group/linux-perf-doctor');
    assert.ok(js.includes("(p.githubUrl.indexOf('gitlab.com')>=0?'GitLab':'GitHub')"), 'the repo button label follows the host (GitLab for GitLab URLs)');
  });

  test('3. the DB Studio sidebar matches the image layout with real data, and the plan panel has a real SVG tree', () => {
    assert.ok(js.includes('Search schemas, tables, queries...'), 'the search box is first, with the image placeholder');
    assert.ok(js.includes('Connections'), 'the Connections section exists');
    assert.ok(js.includes('db-ind5') && js.includes('db-ind6'), 'the tree has the deeper indents (Tables / Views / Functions / Relational Views)');
    assert.ok(js.includes('Relational Views'), 'Relational Views is in the tree');
    assert.ok(js.includes('class="db-side-foot"') && js.includes('class="db-pill"'), 'the bottom icon buttons and the pill exist');
    assert.ok(js.includes('In-memory · Real portfolio data'), 'the pill is honest about the local demo');
    assert.ok(js.includes('function dbPlanSVG(info)'), 'the query-plan SVG builder exists');
    assert.ok(js.includes('dbPlanSVG(info)'), 'the plan panel renders the SVG tree');
    assert.ok(js.includes('no server cost model'), 'the Cost analysis text is kept (real row count + exec ms)');
    assert.ok(css.includes('.db-side{width:200px;flex-shrink:0;display:flex;flex-direction:column;overflow:hidden;padding:12px;border-right:1px solid var(--border);background:rgba(35,38,51,.72)}'), 'the sidebar background is translucent dark glass');
    const r47 = css.slice(css.indexOf('Repair 47 - Browser Aero layout'));
    assert.ok(!r47.includes('backdrop-filter'), 'the new Repair 47 CSS has no backdrop-filter blur');
    assert.ok(!r47.includes('@keyframes'), 'the new Repair 47 CSS adds no animations');
  });

  test('4. the Project Hub has a custom hub icon in the Ciago gradient', () => {
    assert.ok(js.includes("projecthub:'hub'"), 'AG_APPS uses the hub glyph');
    assert.ok(js.includes("'hub':'<svg"), 'the hub mark is a custom inline SVG (central node + spokes)');
    assert.ok(js.includes("projecthub:['#22D3EE','#8B5CF6']"), 'the hub gradient is the Ciago gradient');
    assert.ok(!js.includes("projecthub:'code'"), 'the generic code glyph is gone from the hub');
  });

  test('5. campus-meet and shopping-app have live links only (no repo link in data or UI)', () => {
    assert.equal(bySlug['campus-meet'].githubUrl, null);
    assert.equal(bySlug['campus-meet'].liveUrl, 'https://campusmeet.mycloud.works');
    assert.equal(bySlug['shopping-app'].githubUrl, null);
    assert.equal(bySlug['shopping-app'].liveUrl, 'https://shopify-shopping-app-react.netlify.app/');
    assert.ok(!js.includes('— no public repo link'), 'the UI never shows a no-repo note');
    assert.ok(js.includes("(repo?' \u00b7 Repo:"), 'the Project Hub links line only shows a Repo link when a repo exists');
  });

  test('6. browser Back/Forward step through a tab history and disable at the ends', () => {
    assert.ok(js.includes('function browserNavTab(win, tabId, url, force, replace)'), 'browserNavTab takes a replace flag');
    assert.ok(js.includes('t.hist[t.hi]=url;'), 'a replace navigation overwrites the current history entry instead of pushing');
    assert.ok(js.includes('browserNavTab(win, tab.id, browserProxyURL(url), false, true)'), 'the auto-proxy replaces the entry, so Back lands on the real URL');
    assert.ok(js.includes('function browserHist(win, dir)'), 'browserHist steps the history index');
    assert.ok(js.includes('backBtn.disabled=!(t&&t.hi>0)'), 'Back disables at the first entry');
    assert.ok(js.includes('fwdBtn.disabled=!(t&&t.hi<t.hist.length-1)'), 'Forward disables at the last entry');
  });

  test('7. the browser has the Aero layout (sidebar, tab bar, bookmarks bar, start page) and the Ciago logo icon', () => {
    assert.ok(js.includes("['Ciago Browser','browser','browser']"), 'the name stays Ciago Browser');
    assert.ok(js.includes("browser:'icons/ciago-os-logo.png'"), 'the browser icon is the Ciago logo (same asset as the OS launcher)');
    assert.ok(js.includes('id="br-side"') && js.includes('Favorites') && js.includes('Recent History') && js.includes('Bookmark Manager') && js.includes('System Downloads') && js.includes('Secure Hub'), 'the left sidebar has all five sections');
    assert.ok(js.includes('Shield on') && js.includes('No blocked count is kept'), 'Secure Hub shows the real state with no invented blocked count');
    assert.ok(js.includes('id="br-bmarks"'), 'the bookmarks bar exists');
    assert.ok(js.includes('class="br-greet"') && js.includes('Good evening') && js.includes('Good morning'), 'the start page greets by the real time of day');
    assert.ok(js.includes('id="br-home-q"'), 'the start page has a search bar');
    assert.ok(js.includes('Feeds &amp; Highlights'), 'the start page has a Feeds & Highlights panel');
    assert.ok(js.includes('data-br="side"') && js.includes('br-side-collapsed') && js.includes('br-side-open'), 'the sidebar collapses to a rail on tablet and an overlay on phones');
    assert.ok(css.includes('.br-layout{display:flex;flex:1;min-height:0;position:relative}'), 'the browser layout styles exist');
    assert.ok(css.includes('.br-side{width:220px'), 'the sidebar is 220px on desktop');
    assert.ok(js.includes('Local demo browser'), 'the browser is still labelled as a local demo');
  });

  test('8. the dock opener is an 8px sliver in our gradient, no glow, no grip, and it hides on overlap', () => {
    assert.ok(html.includes('<div id="sd-edge" aria-hidden="true"></div>'), 'the opener is a plain div');
    assert.ok(!html.includes('<svg id="sd-edge"'), 'the svg bump is gone');
    assert.ok(css.includes('#sd-edge{position:fixed;left:0;top:50%;width:8px'), 'the sliver is 8px wide, full height');
    assert.ok(css.includes('background:linear-gradient(180deg,#22d3ee,#8b5cf6)'), 'the sliver gradient is ours (cyan -> violet)');
    assert.ok(!css.includes('filter:drop-shadow(0 0 8px rgba(34,211,238,.3))'), 'no glow on the sliver');
    assert.ok(!html.includes('sd-grip') && !css.includes('sd-grip'), 'no grip line');
    assert.ok(css.includes('#side-dock.open ~ #sd-edge{opacity:0}'), 'the sliver hides when the dock is open');
    assert.ok(js.includes('const bx1=8, by0=16, by1=innerHeight-16;'), 'the overlap strip matches the sliver geometry');
    assert.ok(js.includes("edgeHit.addEventListener('pointerenter',()=>{ dockOpenNow(); });"), 'hover opens the dock, exactly like before');
    assert.ok(js.includes('function edgeOverlapSync(){') && js.includes('function edgeSync(){ edgeHide(edgeDockOpen || edgeOverlap); }'), 'the Repair 41 hide rules are kept');
  });
});
"""

assert t != orig, 'no change made'
open(P_T, 'w', encoding='utf-8').write(t)
print('Repair 47 part 8 (tests) applied to tests/test.js')
