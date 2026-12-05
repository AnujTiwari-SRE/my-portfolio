#!/usr/bin/env python3
"""Repair 46 revised — tests.

Updates the Step 5 tests for the deliberate CoveStack -> Project Hub rename,
and appends describe('Repair 46 revised — Project Hub + DB Studio').
Does NOT commit/push. Run: python3 scripts/polish_repair46r_tests.py
"""
import io

P = 'tests/test.js'
s = io.open(P, encoding='utf-8').read()
orig = s

def rep(old, new):
    global s
    assert s.count(old) == 1, 'anchor not found exactly once: %r (found %d)' % (old[:90], s.count(old))
    s = s.replace(old, new)

# --- Step 5 test updates for the deliberate rename (Repair 45 did the same
# for its deliberate changes) ---
rep("[['Ciago Browser', 'browser'], ['DB Studio', 'dbstudio'], ['CoveStack', 'covestack'], ['Anuj_Resume.pdf', 'pdfviewer']]",
    "[['Ciago Browser', 'browser'], ['DB Studio', 'dbstudio'], ['Project Hub', 'projecthub'], ['Anuj_Resume.pdf', 'pdfviewer']]")
rep('assert.ok(js.includes("browser:\'search\',dbstudio:\'chart\',covestack:\'droplet\',pdfviewer:\'doc\'"), \'the four apps use existing icon glyphs (search/chart/droplet/doc)\');',
    'assert.ok(js.includes("browser:\'search\',dbstudio:\'chart\',projecthub:\'code\',pdfviewer:\'doc\'"), \'the four apps use existing icon glyphs (search/chart/code/doc)\');')
rep("""  test('terminal: browser, dbstudio, covestack, pdf commands registered', () => {
    for (const cmd of ['browser', 'dbstudio', 'covestack', 'pdf']) {
      assert.ok(js.includes(`case '${cmd}':`), `terminal has no case '${cmd}'`);
      assert.ok(js.includes(`'${cmd}'`), `COMMANDS missing ${cmd}`);
    }
    assert.ok(js.includes('browser, dbstudio, covestack, pdf'), 'help lists the four new app commands');
    assert.ok(js.includes("Opened Ciago Browser.") && js.includes("Opened DB Studio.") && js.includes("Opened CoveStack.") && js.includes("Opened Anuj_Resume.pdf."), 'each command prints that it opened its app');
  });""",
"""  test('terminal: browser, dbstudio, projecthub, covestack, pdf commands registered', () => {
    for (const cmd of ['browser', 'dbstudio', 'projecthub', 'covestack', 'pdf']) {
      assert.ok(js.includes(`case '${cmd}':`), `terminal has no case '${cmd}'`);
      assert.ok(js.includes(`'${cmd}'`), `COMMANDS missing ${cmd}`);
    }
    assert.ok(js.includes('browser, dbstudio, projecthub, covestack, pdf'), 'help lists the app commands (projecthub first, covestack kept as an alias)');
    assert.ok(js.includes("Opened Ciago Browser.") && js.includes("Opened DB Studio.") && js.includes("Opened Project Hub.") && js.includes("Opened Anuj_Resume.pdf."), 'each command prints that it opened its app');
  });""")

# --- The 1199px breakpoint count: Repair 46 revised adds a second one (its own
# scoped responsive section). The old test guarded the taskbar-label rule,
# which is still gone; only the island + Repair 46 blocks remain. ---
rep("""    const m1199 = css.split('max-width:1199px');
    assert.equal(m1199.length - 1, 1, 'exactly one 1199px breakpoint remains');
    assert.ok(m1199[1].includes('#dyn-island'), 'that 1199px breakpoint is the island tablet sizing, not a taskbar label rule');""",
"""    const m1199 = css.split('max-width:1199px');
    assert.equal(m1199.length - 1, 2, 'exactly two 1199px breakpoints remain (island + Repair 46 revised)');
    assert.ok(m1199[1].includes('#dyn-island'), 'the first 1199px breakpoint is the island tablet sizing, not a taskbar label rule');
    assert.ok(m1199[2].includes('.db-side{display:none}'), 'the second 1199px breakpoint is the Repair 46 revised responsive layout');""")

NEW = r'''
describe('Repair 46 revised — Project Hub + DB Studio', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const projects = readJson('data/projects.json');
  const slugs = projects.map(p => p.slug);

  test('Part 1 still holds: own origin frames directly, external blocked still auto-proxies, worker rejects own origin', () => {
    const fillFn = js.slice(js.indexOf('function browserFillPane'), js.indexOf('function renderBrowser'));
    const own = fillFn.indexOf('if(browserIsOwnOrigin(url)){ showFrame(); return; }');
    assert.ok(own !== -1 && own < fillFn.indexOf('browserHeadCheck(url, 0)'), 'own-origin frames before the HEAD check');
    assert.ok(fillFn.indexOf('browserHeadCheck(url, 0)') < fillFn.indexOf('browserNavTab(win, tab.id, browserProxyURL(url))'), 'external blocked still auto-proxies after the HEAD check');
    assert.ok(js.includes('if(browserIsOwnOrigin(url)) return url;'), 'browserProxyURL still guards own-origin targets');
    const wk = read('scripts/kv-worker.js');
    assert.ok(wk.includes('if (pageUrl.hostname === url.hostname) return proxyErrPage('), 'the worker still refuses its own hostname');
  });

  test('Project Hub is registered as app id projecthub (route, gradient, glyph)', () => {
    assert.ok(js.includes("['Project Hub','projecthub','projecthub']"), 'AG_APPS lists Project Hub as projecthub');
    assert.ok(js.includes("if(id==='projecthub') return openProjectHub();"), 'route opens the Project Hub');
    assert.ok(js.includes("projecthub:['#22D3EE','#0E7490']"), 'the hub keeps the CoveStack cyan gradient');
    assert.ok(js.includes("projecthub:'code'"), 'the hub reuses the existing code glyph');
    assert.ok(js.includes('function openProjectHub('), 'openProjectHub exists');
    assert.ok(!js.includes("['CoveStack','covestack','covestack']"), 'the old CoveStack app registration is gone');
    assert.ok(js.includes('function openProjectHub(tab)'), 'openProjectHub takes an optional starting tab');
  });

  test('terminal: projecthub opens the hub, covestack stays a working alias', () => {
    assert.ok(js.includes("case 'projecthub': case 'covestack': openProjectHub();"), 'both commands open the Project Hub');
    assert.ok(js.includes("'projecthub','covestack'"), 'COMMANDS keeps covestack next to projecthub');
    assert.ok(js.includes("print(out,'Opened Project Hub.\\n')"), 'the command prints that it opened the Project Hub');
    assert.ok(js.includes("function openCoveStack(){ openProjectHub('env'); }"), 'openCoveStack stays as an alias to the Environments tab');
  });

  test('Project Hub sidebar lists the REAL projects (all 10 slugs), no fictional ones', () => {
    assert.strictEqual(slugs.length, 10, 'there are 10 real projects in data/projects.json');
    assert.ok(js.includes('function projectHubHTML(tab, sel, filter)'), 'the hub renders from a pure function of its state');
    assert.ok(js.includes('data-ph-proj='), 'the sidebar lists projects as clickable buttons');
    assert.ok(js.includes('id="ph-proj-sel"'), 'the phone dropdown exists');
    assert.ok(js.includes("list.map(x=>'<option value="), 'the dropdown options are built from the real projects');
    for (const fake of ['aero-desktop-ui', 'aero-desktop', 'neural-inference-hub', 'Alex Mercer', 'web-api-service', 'linux-kernel-module']) {
      assert.ok(!js.includes(fake), 'no fictional project/person from the reference images: ' + fake);
    }
  });

  test('clicking a project shows ITS interaction section (real name, stack, links, honest —)', () => {
    assert.ok(js.includes('function phProjectHTML(p)'), 'each project has its own interaction section');
    assert.ok(js.includes("Project: '+esc(p.name)+'"), 'the section title is that project\'s real name');
    assert.ok(js.includes("esc(p.visibility||'—')"), 'the visibility badge comes from real data');
    assert.ok(js.includes('data-ph-run='), 'Run / Build / Debug buttons exist');
    assert.ok(js.includes('Local demo — builds run in your Terminal, not here.'), 'Run/Build/Debug append the honest note, never a fake result');
    assert.ok(js.includes('— no public repo link'), 'projects without a repo show —, never an invented link');
    assert.ok(js.includes('Last Build:</span> —'), 'Last Build shows — (no invented build time)');
    assert.ok(js.includes('Port:</span> —'), 'Port shows — (no invented port)');
    assert.ok(js.includes('CPU / RAM:</span> —'), 'CPU/RAM show — (no invented metrics)');
    assert.ok(js.includes('Commit history lives in the repository'), 'the Git panel is honest about commit history');
    assert.ok(js.includes('data-ph-asset='), 'project assets are real VFS files');
    assert.ok(js.includes('openFiles(as.dataset.phAsset)'), 'clicking an asset opens Files at that path');
    assert.ok(js.includes("kaliPromptHTML(cwd,termRoot)+'cd /home/anuj/projects"), 'Open in Terminal really runs cd /home/anuj/projects');
    assert.ok(js.includes('VS Code is not part of Ciago OS'), 'Open in VS Code is honest and falls back to Files');
  });

  test('Environments & Docker preserves CoveStack: droplets, k3d/KIRI sync, real demo rates', () => {
    assert.ok(js.includes('function covestackMount(b)'), 'the control plane mounts into the hub tab');
    assert.ok(js.includes('function covestackCreate(') && js.includes('function covestackSetStatus(') && js.includes('function covestackDelete(') && js.includes('function covestackNodes('), 'the CoveStack state helpers are reused unchanged');
    assert.ok(js.includes('COVESTACK_RATES={small:{vcpu:1,ram:1,rate:0.02},medium:{vcpu:2,ram:4,rate:0.05},large:{vcpu:4,ram:8,rate:0.10}}'), 'the real demo rates are unchanged');
    assert.ok(js.includes("localStorage.getItem('ciago_kiri')"), 'k3d nodes still read kiri state');
    assert.ok(js.includes('hourly*730'), 'the monthly estimate still uses 730 hours');
    assert.ok(js.includes("if(phTab==='env'){ const env=b.querySelector('#ph-env'); if(env) covestackMount(env); }"), 'the Environments tab mounts the control plane');
    assert.ok(js.includes('data-cs-view=') && js.includes('id="cs-back"'), 'droplet detail view is preserved');
    assert.ok(js.includes('estimated, demo rates'), 'costs are still labelled estimated demo rates');
  });

  test('Package Management / Git & Repos / CI-CD show real stacks, repos and the real pipeline', () => {
    assert.ok(js.includes('function phPackagesHTML()') && js.includes('function phGitHTML()') && js.includes('function phCicdHTML()'), 'the three tabs exist');
    assert.ok(js.includes("phProjects().map(p=>'<div class=\"ph-card\"><b>'+esc(p.name)"), 'packages lists every project with its real stack');
    assert.ok(js.includes('Deploy Ciago OS to Cloudflare Workers'), 'CI/CD names the real deploy workflow');
    assert.ok(js.includes('47530768825'), 'CI/CD names the real last deploy run (Repair 45)');
    assert.ok(js.includes('AnujTiwari-SRE/my-portfolio'), 'CI/CD names the real repo');
    assert.ok(js.includes('https://github.com/AnujTiwari-SRE/my-portfolio/actions/runs/47530768825'), 'the run link is the real GitHub Actions run');
  });

  test('toolbar actions are honest: New Project, Import, Sync All, Terminal Shell', () => {
    assert.ok(js.includes('data-ph-act="new"') && js.includes('Projects are defined in data/projects.json'), 'New Project points at data/projects.json');
    assert.ok(js.includes('Type git clone <repo> in the Terminal'), 'Import Git Repo opens the Terminal for a real clone');
    assert.ok(js.includes('Project Hub synced from data/projects.json.'), 'Sync All re-renders from D');
    assert.ok(js.includes('id="ph-search"'), 'the search box filters the sidebar list');
  });

  test('DB Studio has the new layout: connections tree, query tab, toolbar, breadcrumb, editor, plan panel, terminal log', () => {
    assert.ok(js.includes('ciago_local (in-memory)'), 'the local node is honestly labelled in-memory');
    assert.ok(!js.includes('local_prod'), 'no fictional PostgreSQL local_prod database');
    assert.ok(js.includes('— none in this local demo'), 'Views / Functions honestly show none');
    assert.ok(js.includes('class="db-qtab on">query.sql'), 'one real query tab for the current query');
    assert.ok(js.includes('id="db-run">Run Selected (Ctrl+Enter)'), 'Run Selected (Ctrl+Enter) is in the toolbar');
    assert.ok(js.includes('id="db-explain"') && js.includes('Explain Plan'), 'Explain Plan is in the toolbar');
    assert.ok(js.includes('id="db-crumb"'), 'the breadcrumb exists');
    assert.ok(js.includes('ciago_local &gt; portfolio &gt; projects'), 'the breadcrumb names ciago_local > portfolio > the current table');
    assert.ok(js.includes('Ready • in-memory'), 'the status is Ready, in-memory');
    assert.ok(js.includes('id="db-gutter"') && js.includes('id="db-hl"'), 'the editor has a line-number gutter and a highlight layer');
    assert.ok(js.includes('function dbHighlightSQL(sql)'), 'the SQL highlighter exists');
    assert.ok(js.includes('id="db-plan"') && js.includes('Query Plan &amp; Stats'), 'the Query Plan & Stats panel exists');
    assert.ok(js.includes('id="db-term"') && js.includes('Terminal log'), 'the terminal log exists');
    assert.ok(js.includes('[ciago_local] query executed successfully. '), 'runs append a real log line');
  });

  test('syntax highlighting reuses the File Explorer preview token colours', () => {
    assert.ok(js.includes("'<span class=\"syn-kw\">$1</span>'"), 'keywords use .syn-kw');
    assert.ok(js.includes("'<span class=\"syn-str\">'+m[0]+'</span>'"), 'strings use .syn-str');
    assert.ok(js.includes("'<span class=\"syn-const\">$1</span>'"), 'numbers use .syn-const');
    assert.ok(css.includes('.syn-kw{color:#b46bff}') && css.includes('.syn-str{color:#7fe3c0}') && css.includes('.syn-const{color:#ffb86b}'), 'the token colours are the existing preview colours');
    assert.ok(js.includes("qBox.addEventListener('keydown'"), 'the editor has a key handler');
    assert.ok(js.includes("(e.ctrlKey||e.metaKey)&&e.key==='Enter'"), 'Ctrl+Enter runs the query');
  });

  test('results show TEXT types, 15/page pagination, and the real tables only', () => {
    assert.ok(js.includes('function dbResultsHTML(r, ms, page)'), 'results render through one helper');
    assert.ok(js.includes('<span class="db-type">TEXT</span>'), 'every column header shows its TEXT type');
    assert.ok(js.includes('const per=15'), 'pagination is 15 rows per page');
    assert.ok(js.includes("Page '+(p+1)+' of '+pages+' (Show '+a+'-'+z+')"), 'the pager reads Page X of Y (Show A-B)');
    assert.ok(js.includes('data-db-page="prev"') && js.includes('data-db-page="next"'), 'Prev / Next buttons exist');
    const dbFn = js.slice(js.indexOf('function dbTables(){'), js.indexOf('function dbQuery('));
    assert.ok(dbFn.includes('projects:') && dbFn.includes('experience:') && dbFn.includes('skills:'), 'the tables are projects, experience, skills');
    assert.ok(!dbFn.includes('orders') && !dbFn.includes('users') && !dbFn.includes('transactions'), 'no fictional orders/users/transactions tables');
    assert.ok(js.includes('SELECT * FROM projects LIMIT 5</textarea>'), 'the default query is unchanged');
  });

  test('Explain Plan shows real parse info; Import / Migrate / Transactions are honestly unavailable', () => {
    assert.ok(js.includes('function dbExplainInfo(sql)'), 'the explain helper exists');
    assert.ok(js.includes('Rows in table'), 'the plan shows the real row count');
    assert.ok(js.includes('no server cost model'), 'the plan admits there is no server cost model');
    assert.ok(js.includes('Import is not available in this in-memory demo'), 'Import toasts honestly');
    assert.ok(js.includes('Database Migrate is not available in this in-memory demo.'), 'Migrate toasts honestly');
    assert.ok(js.includes('Transactions are not available in this in-memory demo.'), 'Transactions toasts honestly');
    assert.ok(js.includes('Sync Schema') && js.includes('el.innerHTML=dbTreeHTML();'), 'Sync Schema re-renders the tree from dbTables');
  });

  test('existing DB Studio behaviour still works: schema/column click, history, benchmark, CSV, row count + exec time', () => {
    assert.ok(js.includes("qBox.value='SELECT * FROM '+x.dataset.dbt"), 'clicking a table still builds SELECT * FROM it');
    assert.ok(js.includes('function dbInsertColumn(box, table, col)'), 'column click still inserts the column');
    assert.ok(js.includes('id="db-hist"') && js.includes('class="db-hist-it"'), 'history is still listed and clickable');
    assert.ok(js.includes('id="db-bench"') && js.includes('ops/sec'), 'Benchmark 200x still shows real ops/sec');
    assert.ok(js.includes('id="db-csv"') && js.includes('dbstudio-result.csv'), 'Export CSV still downloads a real CSV');
    assert.ok(js.includes("r.rows.length+' row(s)</b>") && js.includes("ms.toFixed(2)+' ms</div>"), 'results still show row count + measured exec time');
    assert.ok(js.includes('class="db-examples"'), 'example queries are still there');
  });

  test('responsive structures exist: phone dropdown, DB tablet tab bar, breakpoints, no blur in the new CSS', () => {
    assert.ok(js.includes('id="ph-proj-sel"'), 'Project Hub phone dropdown exists');
    assert.ok(js.includes('class="db-mtabs"'), 'the DB Studio tablet tab bar exists');
    for (const label of ['Query Editor', 'Tables &amp; Views', 'Schema Config', 'Console Logs']) {
      assert.ok(js.includes(label), 'the tablet tab bar has ' + label);
    }
    assert.ok(js.includes('data-db-mtab="editor"') && js.includes('data-db-mtab="tree"') && js.includes('data-db-mtab="schema"') && js.includes('data-db-mtab="logs"'), 'all four tablet panels are wired');
    assert.ok(css.includes('@media (max-width:479px)') && css.includes('@media (max-width:839px)') && css.includes('@media (max-width:1199px)'), 'the three breakpoints exist');
    const r46 = css.slice(css.indexOf('Repair 46 revised'));
    assert.ok(!r46.includes('backdrop-filter'), 'the new CSS has no backdrop-filter');
    assert.ok(!r46.includes('@keyframes'), 'the new CSS adds no animations');
    assert.ok(css.includes('.ph-proj-sel{display:block}'), 'the phone dropdown shows at phone width');
    assert.ok(css.includes('.ph-side{display:none}'), 'the Project Hub sidebar hides on phones');
    assert.ok(css.includes('.db-side{display:none}'), 'the DB Studio tree hides on tablets');
  });
});
'''

assert s != orig, 'no Step 5 updates made'
s = s.rstrip('\n') + '\n' + NEW
io.open(P, 'w', encoding='utf-8').write(s)
print('tests: updated Step 5 + appended Repair 46 revised describe')
